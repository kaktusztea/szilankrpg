import type { GameData } from '../engine/data-loader';
import type { AktívTaktika, Session } from '../engine/types';
import { PUSZTA_KÉZ_ID } from '../engine/fegyver-id';
import { tiltók } from '../engine/harc/combat-roll-info';
import { EGYFEGYVERES } from '../engine/taktika/helyzet-helpers';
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
 * attack queue (a planned manőver on the first own attack, its phases automatically; `letilt té_dobás`: bare hands if those may attack, else passz) → kör_vége.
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

/** Rounds before an undecided fight stops. */
export const MAX_KÖR = 40;
/** The seed of the AI's own decisions: apart from the dice of the steps (sim/kocka.ts), so it does not shift them. */
const DÖNTÉS_SEED = 0x5eed5eed;
/** What an external controller may do at the round start. */
const KÖR_ELEJI_LÉPÉSEK: Lépés['lépés'][] = ['beállít', 'tulajdonságpróba', 'képzettségpróba', 'szituáció'];

type Kérdező<T> = Generator<Kérdés, T, Válasz>;

/** One automatic fight: the world, its journal and the controllers' memory. */
class AutoHarc {
  világ: Világ;
  readonly napló: NaplóBejegyzés[] = [];
  private readonly emlék: AiEmlék = { rohamHasznált: new Set() };
  private readonly rnd: () => number;
  /** Manőver planned at the round start per harcos, for its first own attack. */
  private tervek: Record<string, ManőverLépés | undefined> = {};

  constructor(private readonly kezdő: Világ, private readonly data: GameData, private readonly o: AutoOpció) {
    this.világ = kezdő;
    this.rnd = mulberry32((kezdő.seed ^ DÖNTÉS_SEED) >>> 0);
  }

  private irányító(id: string): Irányító { return this.o.irányítás?.[id] ?? 'taktikai_ai'; }
  private get elteltKör(): number { return this.világ.kör - this.kezdő.kör; }
  private get talponOldalak(): number[] {
    return [...new Set(this.világ.harcosok.filter(h => !harcképtelen(h, this.data)).map(h => h.oldal))];
  }
  private get vége(): boolean { return this.talponOldalak.length <= 1; }
  private taktikaAktív(id: string, taktikaId: string): boolean {
    return harcos(this.világ, id).karakter.session.aktív_taktikák.some(t => taktikaDef(this.data, t.név)?.id === taktikaId);
  }

  private lép = (l: Lépés) => {
    const r = végrehajt(this.világ, l, (this.o.kezdőN ?? 0) + this.napló.length, this.data);
    this.világ = r.világ;
    this.napló.push(r.bejegyzés);
  };

  private taktikátBeállít(ki: string, érték: AktívTaktika[], kombóSzabad = false) {
    this.lép({ lépés: 'beállít', ki, mező: 'session.aktív_taktikák', érték, ...(kombóSzabad ? { kombóSzabad } : {}) });
  }

  private haldoklásPróbák() {
    for (const h of this.világ.harcosok) if (!h.halott && !h.stabilizált && haldoklik(h.karakter, this.data)) this.lép({ lépés: 'haldoklás_próba', ki: h.id });
  }

  /** Ask until the answer runs without a rule error. */
  private *kérdez(k: Kérdés, futtat: (v: Válasz) => void): Kérdező<void> {
    let hiba: string | undefined;
    for (;;) {
      const v: Válasz = yield { ...k, jelenet: jelenet(this.világ, this.data), ...(hiba ? { hiba } : {}) };
      try { futtat(v); return; } catch (e) {
        if (!(e instanceof SimHiba)) throw e;
        hiba = e.message;
      }
    }
  }

  /** The defender's counter MP: by its controller (the agent gets asked). */
  private *ellenMp(l: ManőverLépés): Kérdező<number> {
    if (l.ellenMp !== undefined) return l.ellenMp;
    const védő = this.irányító(l.cél);
    if (védő === 'egyszeru') return 0;
    if (védő === 'taktikai_ai') return aiEllenMp(this.világ, l.cél, l.manőver, l.ki, this.data, this.rnd);
    let mp = 0;
    yield* this.kérdez({ fajta: 'ellenMp', ki: l.cél, manőver: l.manőver, támadó: l.ki, jelenet: jelenet(this.világ, this.data) }, v => {
      if (typeof v !== 'number' || !Number.isInteger(v) || v < 0) throw new SimHiba('ellenMp: nem negatív egész');
      mp = v;
    });
    return mp;
  }

  /** A step of `ki` on its turn; a manőver gets the defender's counter MP and its phases run to the end. */
  private *akció(l: Lépés): Kérdező<void> {
    this.lép(l.lépés === 'manőver' ? { ...l, ellenMp: yield* this.ellenMp(l) } : l);
    while (this.világ.harc?.manőver) this.lép({ lépés: 'manőver_fázis' });
  }

  /** The combo declared at the round start: a state-dependent strategy or a fixed one; none: the controller decides. */
  private körKombó(id: string): AktívTaktika[] | undefined {
    const rögzített = this.o.rögzítettTaktika?.[id];
    // taktikai_ai: its taktika comes from AI_STRATÉGIA (state-dependent), its weighted roll only picks the manőver.
    const alap = this.irányító(id) === 'taktikai_ai' && !rögzített ? AI_STRATÉGIA : undefined;
    const stratégia = this.o.stratégia?.[id] ?? alap;
    return stratégia ? stratégiaKombó(stratégia, this.világ, id, this.data) : rögzített;
  }

  /** The taktika may still be declared in this fight (`per_küzdelem` limit, nekifutás). */
  private bejelenthető(id: string, név: string): boolean {
    const max = taktikaDef(this.data, név)?.megkötések?.find(m => m.típus === 'per_küzdelem' && m.mód === 'max')?.érték;
    const eddig = this.világ.harc?.küzdelemTaktikák?.[id]?.[név] ?? 0;
    return (typeof max !== 'number' || eddig < max) && !nekifutásHiányzik(this.világ, id, név, this.data);
  }

  /** A combo the rules refuse this round → no taktika. */
  private kombótBeállít(id: string, kombó: AktívTaktika[]) {
    try { this.taktikátBeállít(id, kombó.filter(t => this.bejelenthető(id, t.név)), this.o.rögzítettSzabad); } catch (e) {
      if (!(e instanceof SimHiba)) throw e;
      this.taktikátBeállít(id, []);
    }
  }

  /** Round-start decision of an external controller; returns whether it fights with its ranged weapon this round. */
  private *külsőKörDöntés(id: string): Kérdező<boolean> {
    let távharc = false;
    yield* this.kérdez({ fajta: 'kör', ki: id, jelenet: jelenet(this.világ, this.data) }, v => {
      if (typeof v !== 'object' || v === null || 'lépés' in v) throw new SimHiba('kör: { lépések?: [...], távharc?: true } kell');
      for (const l of v.lépések ?? []) {
        if (!KÖR_ELEJI_LÉPÉSEK.includes(l.lépés)) throw new SimHiba(`kör: ${l.lépés} itt nem (csak beállít / próba)`);
        if ('ki' in l && l.ki !== id) throw new SimHiba(`kör: csak a saját harcosod (${id})`);
      }
      (v.lépések ?? []).forEach(this.lép);
      távharc = !!v.távharc;
    });
    return távharc;
  }

  private *körEleje(): Kérdező<void> {
    this.lép({ lépés: 'kör_eleje' });
    this.tervek = {};
    const távharc: string[] = [];
    for (const h of this.világ.harcosok) {
      if (harcképtelen(h, this.data)) continue;
      const kombó = this.körKombó(h.id);
      if (kombó) this.kombótBeállít(h.id, kombó);
      if (this.irányító(h.id) === 'taktikai_ai') {
        const d = aiKörDöntés(this.világ, h.id, this.data, this.rnd, this.emlék);
        d.lépések.forEach(this.lép);
        this.tervek[h.id] = d.manőver;
      } else if (this.irányító(h.id) === 'kulso' && (yield* this.külsőKörDöntés(h.id))) {
        távharc.push(h.id);
      }
    }
    this.lép({ lépés: 'kezdeményezés', ...(távharc.length ? { távharc } : {}) });
  }

  private *külsőTámadás(ki: string): Kérdező<void> {
    yield* this.kérdez({ fajta: 'támadás', ki, jelenet: jelenet(this.világ, this.data) }, v => {
      if (typeof v !== 'object' || v === null || !('lépés' in v)) throw new SimHiba('támadás: egy lépés kell');
      if (!('ki' in v) || v.ki !== ki) throw new SimHiba(`támadás: "${ki}" lépése kell`);
      // The counter-MP of an AI defender needs no question; an external one's must be in the step.
      if (!this.akció(v).next().done) throw new SimHiba('a védő ellen-MP-jét a lépésben add meg (ellenMp)');
    });
  }

  private *aiTámadás(ki: string): Kérdező<void> {
    const aktívTaktika = () => harcos(this.világ, ki).karakter.session.aktív_taktikák.length > 0;
    // Orvtámadás (`tiltja_taktikákat`): no harci taktika while it holds.
    if (aktívTaktika() && taktikaTiltóHelyzet(harcos(this.világ, ki).karakter.session, this.data)) this.taktikátBeállít(ki, []);
    const terv = this.tervek[ki];
    this.tervek[ki] = undefined;
    const cél = célválasztás(this.világ, ki, this.data);
    const { karakter } = harcos(this.világ, ki);
    const nemTámadhat = (session: Session) => tiltók('té_dobás', session, karakter, this.data).length > 0;
    if (nemTámadhat(karakter.session)) {
      const pusztaKéz = { ...EGYFEGYVERES, aktív_fegyver: PUSZTA_KÉZ_ID };
      if (nemTámadhat({ ...karakter.session, ...pusztaKéz })) { this.lép({ lépés: 'passz', ki }); return; }
      // shortcut: drops to bare hands for the rest of the fight; pick the left hand's / another weapon if a strategy needs it
      for (const [mező, érték] of Object.entries(pusztaKéz)) this.lép({ lépés: 'beállít', ki, mező: `session.${mező}`, érték });
    }
    if (terv && !harcképtelen(harcos(this.világ, terv.cél), this.data)) {
      try { yield* this.akció(terv); return; } catch (e) { if (!(e instanceof SimHiba)) throw e; }
    }
    // Fárasztó (the only taktika then, changeable mid-round) is not allowed against a Láthatatlan target.
    if (cél && this.taktikaAktív(ki, 'fárasztás') && fárasztásTiltott(harcos(this.világ, cél).karakter, this.data)) this.taktikátBeállít(ki, []);
    this.lép(cél ? { lépés: 'támadás', ki, cél } : { lépés: 'passz', ki });
  }

  private *támadásiSor(): Kérdező<void> {
    while (!this.vége) {
      // The queue head that can act (the sim drops harcképtelen heads the same way).
      const tétel = this.világ.harc?.sor.find(t => !harcképtelen(harcos(this.világ, t.ki), this.data));
      if (!tétel) return;
      yield* this.irányító(tétel.ki) === 'kulso' ? this.külsőTámadás(tétel.ki) : this.aiTámadás(tétel.ki);
    }
  }

  *futtat(): Kérdező<AutoEredmény> {
    const maxKör = this.o.maxKör ?? MAX_KÖR;
    while (this.elteltKör < maxKör && !this.vége) {
      yield* this.körEleje();
      yield* this.támadásiSor();
      this.lép({ lépés: 'kör_vége' });
      if (this.o.haldoklásKör && this.elteltKör % this.o.haldoklásKör === 0) this.haldoklásPróbák();
    }
    this.haldoklásPróbák();
    const maradt = this.talponOldalak;
    return { világ: this.világ, napló: this.napló, győztes: maradt.length === 1 ? maradt[0] : null, kör: this.elteltKör };
  }
}

export function autoHarc(kezdő: Világ, data: GameData, o: AutoOpció = {}): Kérdező<AutoEredmény> {
  return new AutoHarc(kezdő, data, o).futtat();
}

/** Run a fight where every controller is the built-in AI (no questions). */
export function autoFuttat(kezdő: Világ, data: GameData, o: AutoOpció = {}): AutoEredmény {
  const it = autoHarc(kezdő, data, o);
  const r = it.next();
  if (!r.done) throw new SimHiba(`külső irányító kérdez (${r.value.fajta} - ${r.value.ki}): az autoFuttat csak taktikai_ai-val megy`);
  return r.value;
}

/** The end of a fight for the CLI / MCP answer: winner, rounds, every harcos' state. */
export function harcÖsszegzés({ világ, napló, győztes, kör }: AutoEredmény, data: GameData) {
  const harcosok = jelenet(világ, data).harcosok.map(h => ({ id: h.id, oldal: h.oldal, halott: h.halott, harcképtelen: h.harcképtelen, ÉP: h.ÉP }));
  return { győztes, kör, lépések: napló.length, harcosok };
}
