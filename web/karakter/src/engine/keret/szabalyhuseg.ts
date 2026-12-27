import type { GameData } from '../data-loader';
import type { Karakter, Tulajdonsagok } from '../types';
import { evaluate, buildContext } from '../reactive';
import { calcMaxAszimmetria, calcMaxCM, calcMaxHM } from '../harc/harcertekek-helpers';
import { calcKpDetails } from './kp-calc';
import { képzettségLimitek } from './kepzettseg-limit';
import { checkKövetelmények } from './fortely-kovetelmeny';
import { EGYEDI_FORTÉLY_ID, fortélyNév, isHarcmodorId, képzKulcs } from '../azonosito';
import { fortélyDef, képzettségDef } from '../lookup';
import type { FortelySummary } from '../data-loader';

/** Szintenként ingyenes fortély (ingyenes_perszint): az eddig járó ingyenes darabszám TSz-ig (1. TSz-től minden n.). */
export function ingyenesFortélyDb(def: Pick<FortelySummary, 'ingyenes_perszint'>, tsz: number): number {
  return def.ingyenes_perszint > 0 ? Math.floor((tsz + 1) / def.ingyenes_perszint) : 0;
}

/**
 * Character creation limits (the editor's red warnings in one place): KP / primer keret, tulajdonság pont, tulajdonság
 * range (faj + absolute), képzettség max szint, CM, HM összeg (max HM), HM aszimmetria, fortély max fok és felvételi
 * követelmények (as the Fortélyok fül row warning; equipment / usage conditions are not felvételi - checked on the Harc fül). Formulas from rules.json / konstansok, not recomputed.
 * Used by the editor (tulajdonság pont bar) and the sim (`ellenoriz`, generated teams).
 */

/** Tulajdonság pont: spent (konstansok.tulajdonság_pontok per value) / keret (rules.json `tulajdonság_pont_keret`). */
export function tulajdonságPontok(data: GameData, tulajdonságok: Tulajdonsagok, tsz: number): { elköltött: number; keret: number } {
  const tábla = data.konstansok.tulajdonság_pontok as Record<string, number>;
  const nevek = data.konstansok.tulajdonság_sorrend as (keyof Tulajdonsagok)[];
  const rules = data.rules.filter(r => r.id === 'tulajdonság_pont_keret');
  return {
    elköltött: nevek.reduce((s, n) => s + (tábla[String(tulajdonságok[n])] ?? 0), 0),
    keret: evaluate(rules, buildContext({}, tsz, data.konstansok)).get('tulajdonság_pont_keret') ?? 0,
  };
}

/** One broken limit: `érték` is over `határ` (or under, for a tulajdonság minimum); a fortély requirement has `hiány` text instead. */
export interface KeretHiba { keret: string; érték?: number; határ?: number; hiány?: string }

/** One line for warnings / errors. */
export function keretHibaSzöveg(h: KeretHiba): string {
  return h.hiány ? `${h.keret}: ${h.hiány}` : `${h.keret} ${h.érték} (határ ${h.határ})`;
}

const túllépés = (keret: string, érték: number, határ: number): KeretHiba[] => (érték > határ ? [{ keret, érték, határ }] : []);

function kpHibák(data: GameData, k: Karakter): KeretHiba[] {
  const kp = calcKpDetails(data, k);
  return [
    ...túllépés('KP', kp.elköltöttKp, kp.elköltöttKp + kp.maradékKp),
    ...túllépés('primer KP', kp.primerKöltés, kp.primerKöltés + kp.primerMaradt),
  ];
}

function tulajdonságHibák(data: GameData, k: Karakter): KeretHiba[] {
  const pont = tulajdonságPontok(data, k.tulajdonságok, k.tsz);
  const abszolút = data.konstansok.tulajdonság_érték;
  const faj = data.fajKeretek[k.hátterek?.faj ?? ''] ?? {};
  return [
    ...túllépés('tulajdonság pont', pont.elköltött, pont.keret),
    ...Object.entries(k.tulajdonságok).flatMap(([név, érték]) => {
      const [fajMin, fajMax] = faj[név] ?? [abszolút.min, abszolút.max];
      const min = Math.max(fajMin, abszolút.min);
      return [...túllépés(`${név} max`, érték, Math.min(fajMax, abszolút.max)), ...(érték < min ? [{ keret: `${név} min`, érték, határ: min }] : [])];
    }),
  ];
}

function képzettségHibák(data: GameData, k: Karakter): KeretHiba[] {
  const limit = képzettségLimitek(data, k.tsz);
  return k.képzettségek.flatMap(kép => {
    const primer = isHarcmodorId(kép.id) || !!képzettségDef(data, kép.id)?.primer;
    return túllépés(`képzettség ${képzKulcs(kép)}`, kép.szint, primer ? limit.primer : limit.szekunder);
  });
}

function harcértékHibák(data: GameData, k: Karakter): KeretHiba[] {
  return [
    ...túllépés('CM', k.CM, calcMaxCM(data, k.tsz)),
    ...túllépés('HM', k.HM_TÉ + k.HM_VÉ, calcMaxHM(data, k)),
    ...túllépés('HM aszimmetria', Math.abs(k.HM_TÉ - k.HM_VÉ), calcMaxAszimmetria(data, k.tsz)),
  ];
}

/** Kultúrkör / Helyismeret: over the free quota only kiérdemelt (KM-given), not bought with KP. */
function ingyenesFortélyHibák(data: GameData, k: Karakter): KeretHiba[] {
  return data.fortelySummaries.filter(def => def.ingyenes_perszint > 0).flatMap(def => {
    const db = k.fortélyok.filter(f => f.id === def.id && !f.kiérdemelt).length;
    return túllépés(`${def.név} ingyenes keret`, db, ingyenesFortélyDb(def, k.tsz));
  });
}

function fortélyHibák(data: GameData, k: Karakter): KeretHiba[] {
  const fajFortélyok = data.fajFortélyok[k.hátterek?.faj ?? ''] ?? {};
  return k.fortélyok.flatMap(f => {
    const def = f.id === EGYEDI_FORTÉLY_ID ? undefined : fortélyDef(data, f.id);
    if (!def) return [];
    const keret = `fortély ${fortélyNév(f.id, data)}${f.elem ? ` - ${f.elem}` : ''}`;
    const fokDef = def.fokok.find(x => x.fok === f.fok);
    const hiányok = checkKövetelmények(fokDef, k.képzettségek, k.fortélyok, data, undefined, fajFortélyok, f.id);
    return [...túllépés(`${keret} fok`, f.fok, def.maxfok), ...hiányok.map(hiány => ({ keret, hiány }))];
  });
}

const KERETEK = [kpHibák, tulajdonságHibák, képzettségHibák, harcértékHibák, ingyenesFortélyHibák, fortélyHibák];

export const keretHibák = (data: GameData, k: Karakter): KeretHiba[] => KERETEK.flatMap(keret => keret(data, k));
