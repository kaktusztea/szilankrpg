import type { GameData } from '../data-loader';
import type { Karakter, Tulajdonsagok } from '../types';
import { evaluate, buildContext } from '../reactive';
import { HARCMODOR_ID, TÁVOLSÁGI_HARCMODOR_ID } from '../azonosito';
import { calcMaxAszimmetria, calcMaxHM } from '../harc/harcertekek-helpers';
import { calcKpDetails } from './kp-calc';
import { képzettségLimitek } from './kepzettseg-limit';
import { checkKövetelmények } from './fortely-kovetelmeny';
import { EGYEDI_FORTÉLY_ID, fortélyNév } from '../azonosito';
import { fortélyDef } from '../lookup';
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

export function keretHibák(data: GameData, k: Karakter): KeretHiba[] {
  const hibák: KeretHiba[] = [];
  const kp = calcKpDetails(data, k);
  if (kp.maradékKp < 0) hibák.push({ keret: 'KP', érték: kp.elköltöttKp, határ: kp.elköltöttKp + kp.maradékKp });
  if (kp.primerMaradt < 0) hibák.push({ keret: 'primer KP', érték: kp.primerKöltés, határ: kp.primerKöltés + kp.primerMaradt });
  const tp = tulajdonságPontok(data, k.tulajdonságok, k.tsz);
  if (tp.elköltött > tp.keret) hibák.push({ keret: 'tulajdonság pont', érték: tp.elköltött, határ: tp.keret });
  const abs = data.konstansok.tulajdonság_érték;
  const faj = data.fajKeretek[k.hátterek?.faj ?? ''] ?? {};
  for (const [n, v] of Object.entries(k.tulajdonságok)) {
    const [min, max] = faj[n] ?? [abs.min, abs.max];
    if (v > Math.min(max, abs.max)) hibák.push({ keret: `${n} max`, érték: v, határ: Math.min(max, abs.max) });
    if (v < Math.max(min, abs.min)) hibák.push({ keret: `${n} min`, érték: v, határ: Math.max(min, abs.min) });
  }
  const lim = képzettségLimitek(data, k.tsz);
  for (const kép of k.képzettségek) {
    const primer = kép.id === HARCMODOR_ID || kép.id === TÁVOLSÁGI_HARCMODOR_ID || !!data.kepzettsegDefs.find(d => d.id === kép.id)?.primer;
    const max = primer ? lim.primer : lim.szekunder;
    if (kép.szint > max) hibák.push({ keret: `képzettség ${kép.elem ? `${kép.id}/${kép.elem}` : kép.id}`, érték: kép.szint, határ: max });
  }
  const cmMax = k.tsz * data.konstansok.arányok.max_cm_perszint;
  if (k.CM > cmMax) hibák.push({ keret: 'CM', érték: k.CM, határ: cmMax });
  const maxHM = calcMaxHM(data, k);
  if (k.HM_TÉ + k.HM_VÉ > maxHM) hibák.push({ keret: 'HM', érték: k.HM_TÉ + k.HM_VÉ, határ: maxHM });
  const aszim = calcMaxAszimmetria(data, k.tsz);
  if (Math.abs(k.HM_TÉ - k.HM_VÉ) > aszim) hibák.push({ keret: 'HM aszimmetria', érték: Math.abs(k.HM_TÉ - k.HM_VÉ), határ: aszim });
  // Kultúrkör / Helyismeret: over the free quota only kiérdemelt (KM-given), not bought with KP.
  for (const d of data.fortelySummaries.filter(x => x.ingyenes_perszint > 0)) {
    const db = k.fortélyok.filter(f => f.id === d.id && !f.kiérdemelt).length;
    const keret = ingyenesFortélyDb(d, k.tsz);
    if (db > keret) hibák.push({ keret: `${d.név} ingyenes keret`, érték: db, határ: keret });
  }
  const fajFortélyok = data.fajFortélyok[k.hátterek?.faj ?? ''] ?? {};
  for (const f of k.fortélyok) {
    const def = f.id === EGYEDI_FORTÉLY_ID ? undefined : fortélyDef(data, f.id);
    if (!def) continue;
    const név = `fortély ${fortélyNév(f.id, data)}${f.elem ? ` - ${f.elem}` : ''}`;
    if (f.fok > def.maxfok) hibák.push({ keret: `${név} fok`, érték: f.fok, határ: def.maxfok });
    for (const hiány of checkKövetelmények(def.fokok.find(x => x.fok === f.fok), k.képzettségek, k.fortélyok, data, undefined, fajFortélyok, f.id)) {
      hibák.push({ keret: név, hiány });
    }
  }
  return hibák;
}
