import type { GameData } from '../engine/data-loader';
import type { AktívTaktika } from '../engine/types';
import { taktikaDef } from '../engine/lookup';
import { SimHiba, mulberry32 } from './kocka';
import { harcos, type Világ } from './vilag';
import { végrehajt, type Lépés, type NaplóBejegyzés } from './feloldas';
import { fárasztásTiltott, haldoklik, harcképtelen, nekifutásHiányzik, taktikaTiltóHelyzet } from './harc';
import type { ManőverLépés } from './manover';
import { aiEllenMp, aiKörDöntés, célválasztás, jelenet, type AiEmlék } from './strategia';
import { AI_STRATÉGIA, stratégiaKombó, type Stratégia } from './szabaly-strategia';

/**
 * Automatic fight runner (F4c): plays rounds until one side remains (or `maxKör`), every decision by the harcos'
 * controller - the built-in `taktikai_ai` (sim/strategia.ts) or `kulso` (an AI agent / script: the generator stops with a
 * question and continues with the answer). Everything happens through ordinary steps, so the journal is replayable.
 * Round: kör_eleje → decisions (taktika / planned manőver; the agent may also declare távharc) → kezdeményezés → the
 * attack queue (a planned manőver on the first own attack, its phases automatically; Teljes Védekezés → passz) → kör_vége.
 * Dying: a Haldoklás-próba every `haldoklásKör` rounds (0: only at the end of the fight; md/061_03 "2 percenként" has no
 * fixed round count, md/063_01).
 */

/** `egyszeru`: no decisions - always attacks the chosen target (like the Python `harcszimulator.kuzdelem`, for F4e). */
export type Irányító = 'taktikai_ai' | 'egyszeru' | 'kulso';

export interface AutoOpció {
  /** Controller per harcos id; missing = taktikai_ai. */
  irányítás?: Record<string, Irányító>;
  maxKör?: number;
  haldoklásKör?: number;
  /** Taktikák declared again at every round start (combo search, sim/kombo.ts). A taktika over its per_küzdelem limit
   *  is left out; a combo the rules refuse that round → no taktika. */
  rögzítettTaktika?: Record<string, AktívTaktika[]>;
  /** The rögzített combos skip the kombó check (`beállít kombóSzabad`): what-if rules. */
  rögzítettSzabad?: boolean;
  /** State-dependent combo per harcos, chosen at every round start (sim/szabaly-strategia.ts); declared like rögzítettTaktika. */
  stratégia?: Record<string, Stratégia>;
  /** Journal index of the first step (a fight continuing an existing journal, e.g. an MCP session). */
  kezdőN?: number;
}

type Jelenet = ReturnType<typeof jelenet>;

/** A question to an external controller. `hiba`: the previous answer was rejected (same question again). */
export type Kérdés =
  | { fajta: 'kör'; ki: string; jelenet: Jelenet; hiba?: string }
  | { fajta: 'támadás'; ki: string; jelenet: Jelenet; hiba?: string }
  | { fajta: 'ellenMp'; ki: string; manőver: string; támadó: string; jelenet: Jelenet; hiba?: string };

/**
 * Answers: `kör` → `{ lépések?: Lépés[] (e.g. beállít taktika), távharc?: boolean }`; `támadás` → one step of `ki`
 * (támadás / lövés / manőver / passz / területlövés; a manőver's phases run automatically); `ellenMp` → a number.
 */
export type Válasz = { lépések?: Lépés[]; távharc?: boolean } | Lépés | number;

export interface AutoEredmény {
  világ: Világ;
  napló: NaplóBejegyzés[];
  /** The winning side, or null: draw / max rounds. */
  győztes: number | null;
  kör: number;
}

const TELJES_VÉDEKEZÉS = 'teljes_védekezés';
const FÁRASZTÁS = 'fárasztás';

export function* autoHarc(kezdő: Világ, data: GameData, o: AutoOpció = {}): Generator<Kérdés, AutoEredmény, Válasz> {
  let világ = kezdő;
  const napló: NaplóBejegyzés[] = [];
  const rnd = mulberry32((kezdő.seed ^ 0x5eed5eed) >>> 0);
  const emlék: AiEmlék = { rohamHasznált: new Set() };
  const irányító = (id: string): Irányító => o.irányítás?.[id] ?? 'taktikai_ai';
  const maxKör = o.maxKör ?? 40;
  const tvNév = data.taktikak.find(t => t.id === TELJES_VÉDEKEZÉS)?.név;
  const fárasztóNév = data.taktikak.find(t => t.id === FÁRASZTÁS)?.név;

  const lép = (l: Lépés) => {
    const r = végrehajt(világ, l, (o.kezdőN ?? 0) + napló.length, data);
    világ = r.világ;
    napló.push(r.bejegyzés);
  };
  const oldalak = () => [...new Set(világ.harcosok.filter(h => !harcképtelen(h, data)).map(h => h.oldal))];
  const vége = () => oldalak().length <= 1;
  const haldoklásPróbák = () => {
    for (const h of világ.harcosok) if (!h.halott && !h.stabilizált && haldoklik(h.karakter, data)) lép({ lépés: 'haldoklás_próba', ki: h.id });
  };

  /** Ask until the answer runs without a rule error. */
  function* kérdez(k: Kérdés, futtat: (v: Válasz) => void): Generator<Kérdés, void, Válasz> {
    let hiba: string | undefined;
    for (;;) {
      const v: Válasz = yield { ...k, jelenet: jelenet(világ, data), ...(hiba ? { hiba } : {}) };
      try { futtat(v); return; } catch (e) {
        if (!(e instanceof SimHiba)) throw e;
        hiba = e.message;
      }
    }
  }

  /** The defender's counter MP: by its controller (the agent gets asked). */
  function* ellenMp(l: ManőverLépés): Generator<Kérdés, number, Válasz> {
    if (l.ellenMp !== undefined) return l.ellenMp;
    if (irányító(l.cél) === 'egyszeru') return 0;
    if (irányító(l.cél) === 'taktikai_ai') return aiEllenMp(világ, l.cél, l.manőver, l.ki, data, rnd);
    let mp = 0;
    yield* kérdez({ fajta: 'ellenMp', ki: l.cél, manőver: l.manőver, támadó: l.ki, jelenet: jelenet(világ, data) }, v => {
      if (typeof v !== 'number' || !Number.isInteger(v) || v < 0) throw new SimHiba('ellenMp: nem negatív egész');
      mp = v;
    });
    return mp;
  }

  /** A step of `ki` on its turn; a manőver gets the defender's counter MP and its phases run to the end. */
  function* akció(l: Lépés): Generator<Kérdés, void, Válasz> {
    if (l.lépés === 'manőver') l = { ...l, ellenMp: yield* ellenMp(l) };
    lép(l);
    while (világ.harc?.manőver) lép({ lépés: 'manőver_fázis' });
  }

  while (világ.kör - kezdő.kör < maxKör && !vége()) {
    lép({ lépés: 'kör_eleje' });
    const tervek: Record<string, ManőverLépés | undefined> = {};
    const távharc: string[] = [];
    for (const h of világ.harcosok) {
      if (harcképtelen(h, data)) continue;
      // taktikai_ai: its taktika comes from AI_STRATÉGIA (state-dependent), its weighted roll only picks the manőver.
      const st = o.stratégia?.[h.id] ?? (irányító(h.id) === 'taktikai_ai' && !o.rögzítettTaktika?.[h.id] ? AI_STRATÉGIA : undefined);
      const rögzített = st ? stratégiaKombó(st, világ, h.id, data) : o.rögzítettTaktika?.[h.id];
      if (rögzített) {
        const érték = rögzített.filter(t => {
          const max = taktikaDef(data, t.név)?.megkötések?.find(m => m.típus === 'per_küzdelem' && m.mód === 'max')?.érték;
          return (typeof max !== 'number' || (világ.harc?.küzdelemTaktikák?.[h.id]?.[t.név] ?? 0) < max) && !nekifutásHiányzik(világ, h.id, t.név, data);
        });
        try { lép({ lépés: 'beállít', ki: h.id, mező: 'session.aktív_taktikák', érték, ...(o.rögzítettSzabad ? { kombóSzabad: true } : {}) }); } catch (e) {
          if (!(e instanceof SimHiba)) throw e;
          lép({ lépés: 'beállít', ki: h.id, mező: 'session.aktív_taktikák', érték: [] });
        }
      }
      if (irányító(h.id) === 'egyszeru') continue;
      if (irányító(h.id) === 'taktikai_ai') {
        const d = aiKörDöntés(világ, h.id, data, rnd, emlék);
        d.lépések.forEach(lép);
        tervek[h.id] = d.manőver;
      } else {
        yield* kérdez({ fajta: 'kör', ki: h.id, jelenet: jelenet(világ, data) }, v => {
          if (typeof v !== 'object' || v === null || 'lépés' in v) throw new SimHiba('kör: { lépések?: [...], távharc?: true } kell');
          for (const l of v.lépések ?? []) {
            if (!['beállít', 'tulajdonságpróba', 'képzettségpróba', 'szituáció'].includes(l.lépés)) throw new SimHiba(`kör: ${l.lépés} itt nem (csak beállít / próba)`);
            if ('ki' in l && l.ki !== h.id) throw new SimHiba(`kör: csak a saját harcosod (${h.id})`);
          }
          (v.lépések ?? []).forEach(lép);
          if (v.távharc) távharc.push(h.id);
        });
      }
    }
    lép({ lépés: 'kezdeményezés', ...(távharc.length ? { távharc } : {}) });

    while (!vége()) {
      // The queue head that can act (the sim drops harcképtelen heads the same way).
      const tétel = világ.harc?.sor.find(t => !harcképtelen(harcos(világ, t.ki), data));
      if (!tétel) break;
      const ki = tétel.ki;
      if (irányító(ki) === 'kulso') {
        yield* kérdez({ fajta: 'támadás', ki, jelenet: jelenet(világ, data) }, v => {
          if (typeof v !== 'object' || v === null || !('lépés' in v)) throw new SimHiba('támadás: egy lépés kell');
          if (!('ki' in v) || v.ki !== ki) throw new SimHiba(`támadás: "${ki}" lépése kell`);
          const it = akció(v);
          // the counter-MP of an AI defender needs no question: run the inner generator to its end
          for (let r = it.next(); !r.done; r = it.next()) throw new SimHiba('a védő ellen-MP-jét a lépésben add meg (ellenMp)');
        });
        continue;
      }
      // Orvtámadás (`tiltja_taktikákat`): no harci taktika while it holds.
      if (taktikaTiltóHelyzet(harcos(világ, ki).karakter.session, data) && harcos(világ, ki).karakter.session.aktív_taktikák.length) {
        lép({ lépés: 'beállít', ki, mező: 'session.aktív_taktikák', érték: [] });
      }
      const k = harcos(világ, ki).karakter;
      const terv = tervek[ki];
      tervek[ki] = undefined;
      const cél = célválasztás(világ, ki, data);
      if (tvNév && k.session.aktív_taktikák.some(t => t.név === tvNév)) { lép({ lépés: 'passz', ki }); continue; }
      if (terv && !harcképtelen(harcos(világ, terv.cél), data)) {
        try { yield* akció(terv); continue; } catch (e) { if (!(e instanceof SimHiba)) throw e; }
      }
      // Fárasztó (the only taktika then, changeable mid-round) is not allowed against a Láthatatlan target.
      if (cél && k.session.aktív_taktikák.some(t => t.név === fárasztóNév) && fárasztásTiltott(harcos(világ, cél).karakter, data)) {
        lép({ lépés: 'beállít', ki, mező: 'session.aktív_taktikák', érték: [] });
      }
      lép(cél ? { lépés: 'támadás', ki, cél } : { lépés: 'passz', ki });
    }
    lép({ lépés: 'kör_vége' });
    if (o.haldoklásKör && (világ.kör - kezdő.kör) % o.haldoklásKör === 0) haldoklásPróbák();
  }
  haldoklásPróbák();
  const maradt = oldalak();
  return { világ, napló, győztes: maradt.length === 1 ? maradt[0] : null, kör: világ.kör - kezdő.kör };
}

/** Run a fight where every controller is the built-in AI (no questions). */
export function autoFuttat(kezdő: Világ, data: GameData, o: AutoOpció = {}): AutoEredmény {
  const it = autoHarc(kezdő, data, o);
  const r = it.next();
  if (!r.done) throw new SimHiba(`külső irányító kérdez (${r.value.fajta} - ${r.value.ki}): az autoFuttat csak taktikai_ai-val megy`);
  return r.value;
}
