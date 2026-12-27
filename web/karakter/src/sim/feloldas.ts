import type { GameData } from '../engine/data-loader';
import type { Kocka } from '../engine/dice';
import { SimHiba, lépésKocka, type NaplóDobás } from './kocka';
import { autoStátuszCélok, autoStátuszok, type Változás, type Világ } from './vilag';
import { képzettségpróba, PRÓBA_KULCSOK, tulajdonságpróba, type KépzettségpróbaLépés, type TulajdonságpróbaLépés } from './proba';
import { beállít, type BeállítLépés } from './beallit';
import { SZITUÁCIÓ_KULCSOK, ellenpróba, szituáció, type EllenpróbaLépés, type PróbaEredmény, type PróbaLépés, type SzituációLépés } from './szituacio';
import { MANŐVER_KULCSOK, manőver, manőverFázis, manőverMegszakít, type ManőverFázisLépés, type ManőverLépés, type ManőverMegszakítLépés } from './manover';
import { TÁVHARC_KULCSOK, lövés, területlövés, type LövésLépés, type TerületlövésLépés } from './tavharc';
import { függőManőverHiba, HARC_KULCSOK, győzelmi, haldoklásPróba, kezdeményezés, kihúzás, körEleje, passz, rohamLejár, sebLépés, stabilizál, támadás, type HarcLépés } from './harc';

/**
 * Lépések (one action of the tester) and their resolution: (világ, lépés, kocka) → új világ + napló-bejegyzés.
 * The rules come from the engine (the same functions the popups use); here: input check + wiring + journal.
 */

export interface KörVégeLépés { lépés: 'kör_vége' }

export type Lépés = TulajdonságpróbaLépés | KépzettségpróbaLépés | SzituációLépés | EllenpróbaLépés | ManőverLépés | ManőverFázisLépés | ManőverMegszakítLépés | LövésLépés | TerületlövésLépés | BeállítLépés | KörVégeLépés | HarcLépés;

export interface NaplóBejegyzés {
  n: number;
  kör: number;
  lépés: Lépés;
  dobások: NaplóDobás[];
  eredmény: unknown;
  változás: Változás[];
}

/** Allowed keys per step type: a typo in a tester's step must fail loudly, not be ignored. */
const KULCSOK: Record<Lépés['lépés'], string[]> = {
  beállít: ['lépés', 'ki', 'mező', 'érték', 'kombóSzabad'],
  kör_vége: ['lépés'],
  ...PRÓBA_KULCSOK,
  ...SZITUÁCIÓ_KULCSOK,
  ...MANŐVER_KULCSOK,
  ...TÁVHARC_KULCSOK,
  ...HARC_KULCSOK,
};

/** `változás`: only where it is not simply the difference of the two worlds. */
interface Feloldás { világ: Világ; eredmény: unknown; változás?: Változás[] }
type Feloldó<L> = (v: Világ, l: L, data: GameData, kocka: Kocka) => Feloldás;

/** A próba changes nothing in the world. */
const csakEredmény = <L>(próba: (v: Világ, l: L, data: GameData, kocka: Kocka) => unknown): Feloldó<L> =>
  (v, l, data, kocka) => ({ világ: v, eredmény: próba(v, l, data, kocka) });

/** Sub-próbák of the szituáció / ellenpróba: the same key check and logic as a plain próba step. */
const alPróba = (v: Világ, data: GameData, kocka: Kocka) => (p: PróbaLépés): PróbaEredmény => {
  kulcsEllenőrzés(p as unknown as Lépés);
  return (p.lépés === 'tulajdonságpróba'
    ? tulajdonságpróba(v, p as unknown as TulajdonságpróbaLépés, data, kocka)
    : képzettségpróba(v, p as unknown as KépzettségpróbaLépés, data, kocka)) as PróbaEredmény;
};

function körVége(v: Világ, data: GameData): Feloldás {
  függőManőverHiba(v);
  // Attacks not taken are lost (md/063_01: one Akció per round); the losses stay for the next kör_eleje.
  const kimaradtTámadások = v.harc?.sor ?? [];
  const lezárt: Világ = { ...v, kör: v.kör + 1, ...(v.harc ? { harc: { ...v.harc, sor: [] } } : {}) };
  const új = rohamLejár(lezárt, data);
  return {
    világ: új, eredmény: kimaradtTámadások.length ? { kimaradtTámadások } : null,
    változás: [{ mező: 'kör', előtte: v.kör, utána: új.kör }, ...különbség(v, új)],
  };
}

const FELOLDÓK: { [K in Lépés['lépés']]: Feloldó<Extract<Lépés, { lépés: K }>> } = {
  tulajdonságpróba: csakEredmény(tulajdonságpróba),
  képzettségpróba: csakEredmény(képzettségpróba),
  szituáció: csakEredmény((v, l: SzituációLépés, data, kocka) => szituáció(l, data, alPróba(v, data, kocka))),
  ellenpróba: csakEredmény((v, l: EllenpróbaLépés, data, kocka) => ellenpróba(l, alPróba(v, data, kocka))),
  beállít,
  manőver,
  manőver_fázis: manőverFázis,
  manőver_megszakít: (v, _l, data) => manőverMegszakít(v, data),
  lövés,
  területlövés,
  kör_vége: (v, _l, data) => körVége(v, data),
  kör_eleje: (v, _l, data) => körEleje(v, data),
  kezdeményezés,
  támadás,
  seb: sebLépés,
  passz,
  kihúzás,
  győzelmi_szabály: győzelmi,
  haldoklás_próba: haldoklásPróba,
  stabilizál,
};

/**
 * Execute step number `n` (0-based). Pure: the input világ is not mutated.
 * `kényszer`: forced die values (replay); default = the step's own `dobások`.
 */
export function végrehajt(
  világ: Világ, lépés: Lépés, n: number, data: GameData, kényszer?: number[],
): { világ: Világ; bejegyzés: NaplóBejegyzés } {
  kulcsEllenőrzés(lépés);
  const { dobások: sajátKényszer, ...naplóLépés } = lépés as Lépés & { dobások?: number[] };
  const { kocka, dobások } = lépésKocka(világ.seed, n, kényszer ?? sajátKényszer);
  const feloldó = FELOLDÓK[lépés.lépés] as Feloldó<Lépés>;
  const r = feloldó(világ, lépés, data, kocka);
  const saját = r.változás ?? különbség(világ, r.világ);
  const { világ: új, változás } = autoStátuszLépés(világ, r.világ, saját, data);
  return { világ: új, bejegyzés: { n, kör: világ.kör, lépés: naplóLépés as Lépés, dobások, eredmény: r.eredmény, változás } };
}

/** A typo in a tester's step must fail loudly, not be ignored. */
function kulcsEllenőrzés(lépés: Lépés) {
  const engedett = KULCSOK[lépés?.lépés];
  if (!engedett) throw new SimHiba(`ismeretlen lépés: "${(lépés as { lépés?: unknown } | null)?.lépés}" (${Object.keys(KULCSOK).join(', ')})`);
  const idegen = Object.keys(lépés).filter(k => !engedett.includes(k));
  if (idegen.length) throw new SimHiba(`${lépés.lépés}: ismeretlen mező: ${idegen.join(', ')} (lehet: ${engedett.join(', ')})`);
}

/** Changed session fields and halott / stabilizált flags of every harcos (combat steps touch several). */
function különbség(régi: Világ, új: Világ): Változás[] {
  const ki: Változás[] = [];
  for (const h of új.harcosok) {
    const r = régi.harcosok.find(x => x.id === h.id);
    if (!r || r === h) continue;
    for (const k of new Set([...Object.keys(r.karakter.session), ...Object.keys(h.karakter.session)])) {
      const a = (r.karakter.session as unknown as Record<string, unknown>)[k];
      const b = (h.karakter.session as unknown as Record<string, unknown>)[k];
      if (JSON.stringify(a) !== JSON.stringify(b)) ki.push({ harcos: h.id, mező: `session.${k}`, előtte: a, utána: b });
    }
    for (const k of ['halott', 'stabilizált'] as const) if (!!r[k] !== !!h[k]) ki.push({ harcos: h.id, mező: k, előtte: !!r[k], utána: !!h[k] });
  }
  return ki;
}

/** After a step: the automatic státuszok of every changed harcos whose source level moved (the app's hooks). */
function autoStátuszLépés(régi: Világ, új: Világ, változás: Változás[], data: GameData): { világ: Világ; változás: Változás[] } {
  const auto: Változás[] = [];
  const harcosok = új.harcosok.map(h => {
    const előző = régi.harcosok.find(x => x.id === h.id);
    if (!előző || előző.karakter === h.karakter) return h;
    const r = autoStátuszok(h.karakter, data, autoStátuszCélok(előző.karakter, data));
    if (!r.források.length) return h;
    auto.push({ harcos: h.id, mező: 'session.aktív_státuszok', előtte: h.karakter.session.aktív_státuszok,
      utána: r.karakter.session.aktív_státuszok, ok: `auto: ${r.források.join(', ')}` });
    return { ...h, karakter: r.karakter };
  });
  return auto.length ? { világ: { ...új, harcosok }, változás: [...változás, ...auto] } : { világ: új, változás };
}

/** Run steps from a világ; returns the end state and the journal. Stops at the first bad step (SimHiba). */
export function futtat(világ: Világ, lépések: Lépés[], data: GameData, kezdőN = 0): { világ: Világ; napló: NaplóBejegyzés[] } {
  const napló: NaplóBejegyzés[] = [];
  lépések.forEach((l, i) => {
    try {
      const r = végrehajt(világ, l, kezdőN + i, data);
      világ = r.világ;
      napló.push(r.bejegyzés);
    } catch (e) {
      if (e instanceof SimHiba) throw new SimHiba(`${kezdőN + i}. lépés: ${e.message}`);
      throw e;
    }
  });
  return { világ, napló };
}

/** Replay a journal (dice forced from it): every entry whose result / changes differ. */
export function visszajátszik(kezdő: Világ, napló: NaplóBejegyzés[], data: GameData): { n: number; várt: NaplóBejegyzés; kapott: NaplóBejegyzés | string }[] {
  const eltérések: { n: number; várt: NaplóBejegyzés; kapott: NaplóBejegyzés | string }[] = [];
  let világ = kezdő;
  for (const b of napló) {
    try {
      const r = végrehajt(világ, b.lépés, b.n, data, b.dobások.map(d => d.érték));
      világ = r.világ;
      if (JSON.stringify(r.bejegyzés) !== JSON.stringify(b)) eltérések.push({ n: b.n, várt: b, kapott: r.bejegyzés });
    } catch (e) {
      eltérések.push({ n: b.n, várt: b, kapott: String(e) });
      break;
    }
  }
  return eltérések;
}
