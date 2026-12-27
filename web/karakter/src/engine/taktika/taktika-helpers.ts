import type { GameData } from '../data-loader';
import type { TaktikaEntry } from '../data-types';
import type { Karakter } from '../types';
import { előjeles, interpolateFokDef } from '../utils';
import { HARCMODOR_ID, fortélyFok } from '../azonosito';
import { helyzetDef, taktikaDef } from '../lookup';

/** Harci terület szűrő a taktika / helyzet pickerekhez: a dobó popup csak a saját területét mutatja. */
export type HarcTerület = 'közelharc' | 'távharc';

/** A `csoport` (taktika / harci helyzet) illik-e a területhez; terület nélkül (Aktív fül) mindig. */
export function területIllik(csoport: string | undefined, terület?: HarcTerület): boolean {
  return !terület || (terület === 'távharc') === (csoport === 'távharc');
}

/** Az aktív taktikák / helyzetek száma az adott területen (a dobó popup chipjeinek feliratához). */
export function aktívTerületen(
  session: { aktív_taktikák: { név: string }[]; aktív_helyzetek: string[] }, data: GameData, terület: HarcTerület,
): { taktika: number; helyzet: number } {
  return {
    taktika: session.aktív_taktikák.filter(a => területIllik(taktikaDef(data, a.név)?.csoport, terület)).length,
    helyzet: session.aktív_helyzetek.filter(n => területIllik(helyzetDef(data, n)?.csoport, terület)).length,
  };
}

/** The shown numbers of a fok / módosító row (not its fok and hatások). */
const számMezők = (sor: object): [string, number][] =>
  Object.entries(sor).filter((x): x is [string, number] => x[0] !== 'fok' && x[0] !== 'hatások' && typeof x[1] === 'number' && x[1] !== 0);

/** Taktika módosítók szöveges kijelzése */
export function getTaktikaMods(t: { név: string; fok?: number }, data: GameData): string[] {
  const def = taktikaDef(data, t.név);
  if (!def) return [];
  const sor = def.fokozatos && def.fokok && t.fok != null
    ? interpolateFokDef(def.fokok, t.fok, !!def.fortély_bővítés || !!def.skálázható)
    : def.módosítók;
  return számMezők(sor ?? {}).map(([k, v]) => `${k}:${előjeles(v)}`);
}

type TaktikaFokDef = NonNullable<TaktikaEntry['fokok']>[number];

/** Numeric fields of the last defined fok, per fok (linear extrapolation base). */
const fokonkéntiLépés = (utolsó: TaktikaFokDef): Record<string, number> =>
  Object.fromEntries(számMezők(utolsó).map(([k, v]) => [k, v / utolsó.fok]));

function extrapoláltFok(perFok: Record<string, number>, fok: number): TaktikaFokDef {
  const entry: Record<string, unknown> = { fok };
  for (const [k, step] of Object.entries(perFok)) entry[k] = Math.round(step * fok);
  return entry as TaktikaFokDef;
}

/** The highest fok a `skálázható` taktika may have at the character's best Harcmodor level (md/065_02 "Skálázható taktikák"); 0: no limit row applies. */
function skálázottMaxFok(karakter: Karakter, data: GameData): number {
  const szint = Math.max(0, ...karakter.képzettségek.filter(k => k.id === HARCMODOR_ID).map(k => k.szint));
  return data.konstansok.skálázható_taktika_max_fok?.filter(sor => szint >= sor.szint).at(-1)?.max_fok ?? 0;
}

/** Get taktika fokok including fortély bővítés extra fokok and harcmodor-level scaling. */
export function getExtraFokok(def: Pick<TaktikaEntry, 'fokok' | 'fortély_bővítés' | 'skálázható' | 'fokválasztás'>, karakter: Karakter, data?: GameData): TaktikaFokDef[] {
  if (!def.fokok?.length) return [];
  const utolsó = def.fokok[def.fokok.length - 1];
  const lépés = fokonkéntiLépés(utolsó);
  let maxFok = utolsó.fok;
  if (def.fortély_bővítés) maxFok += fortélyFok(karakter.fortélyok, def.fortély_bővítés.fortély) * def.fortély_bővítés.extra_fokok_per_fok;
  if (def.skálázható && data) maxFok = skálázottMaxFok(karakter, data) || maxFok;

  const fokok = def.fokok.filter(f => f.fok <= maxFok);
  for (let fok = utolsó.fok + 1; fok <= maxFok; fok++) fokok.push(extrapoláltFok(lépés, fok));
  return def.fokválasztás === 'alap_max' && fokok.length > 2 ? [fokok[0], fokok[fokok.length - 1]] : fokok;
}

/** The VÉ shift of one tactic at the given fok (fokozatos: fok interpolation, else `módosítók`). */
export function taktikaVÉ(def: TaktikaEntry, fok: number | undefined): number {
  if (def.fokozatos && def.fokok) return (fok != null ? interpolateFokDef(def.fokok, fok, !!def.fortély_bővítés || !!def.skálázható)?.VÉ : undefined) ?? 0;
  return def.módosítók?.VÉ ?? 0;
}

/** Format fok modifier values as display string. */
export const formatFokMods = (f: Record<string, unknown>): string => számMezők(f).map(([k, v]) => `${k}: ${előjeles(v)}`).join(', ');
