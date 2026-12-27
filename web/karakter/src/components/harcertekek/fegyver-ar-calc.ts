import type { GameData } from '../../engine/data-loader';
import type { KonstansokRaw } from '../../engine/data-types';
import { elsődlegesMód } from '../../engine/harc/fegyver-helpers';
import { getMfFok } from '../../engine/harc/harcertekek-helpers';
import { lookupFegyver } from '../../engine/lookup';
import { getMfBónusz } from '../../engine/mf-utils';
import type { FegyverPeldany, Karakter } from '../../engine/types';
import { ideaDelta } from '../../engine/utils';

type ÁrKonstansok = Pick<KonstansokRaw, 'alapanyag_ár_szorzó' | 'ár_szorzó_idea'>;

/**
 * Fegyver példány ár-szorzó (md/068_01_05_fegyverek_ara.md):
 *   ár = ár_alap × alapanyag_ár_szorzó[anyag] × idea_szorzó
 * Az `ár_alap` a fegyver fix felépítésének alapára (ár-osztály × fejdarab × hossz), amit a
 * generátor számol a v2 JSON-ba. A webapp csak a hangolható tengelyeket (anyag, idea) teszi rá -
 * nem ismeri az ár-osztály/fejdarab logikát. Ismeretlen anyag/idea → 1 (semleges), hogy a chip ne
 * dobjon NaN-t (trust boundary: a karakter localStorage-ból jöhet elavult értékkel). `ár_alap` null
 * (fixed fegyver, nincs ár-modell) → null (a chip nem jelenít árat).
 */
export function fegyverÁr(árAlap: number | null, anyag: string, idea: number, k: ÁrKonstansok): number | null {
  if (árAlap == null) return null;
  const anyagSzorzó = k.alapanyag_ár_szorzó[anyag] ?? 1;
  const ideaSzorzó = k.ár_szorzó_idea.find(r => r.idea === idea)?.ár_szorzó ?? 1;
  return árAlap * anyagSzorzó * ideaSzorzó;
}

/** Fém fegyver-e: a gyári alapanyag a fém-enumban (`fegyver_anyagok`). Nem-fém (fa / kő) anyaga nem hangolható, az ár a gyári anyaggal számol. */
export function isFémFegyver(alapanyag: string, k: Pick<KonstansokRaw, 'fegyver_anyagok'>): boolean {
  return k.fegyver_anyagok.includes(alapanyag);
}

/** The weapon type's name without the one-handed variant mark. */
export const típusNév = (fegyver: FegyverPeldany): string => fegyver.alap.replace(/ \(1K\)$| 1K$/, '');

/** What a taken weapon's card shows: the primary mode with the Mesterfegyver and Idea bonuses, and the price multiplier. */
export function fegyverKártyaÉrtékek(k: Karakter, fegyver: FegyverPeldany, def: NonNullable<ReturnType<typeof lookupFegyver>>, data: GameData) {
  const { konstansok } = data;
  const mód = elsődlegesMód(def);
  const mf = getMfBónusz(konstansok, getMfFok(data, k, fegyver.alap));
  const ideaHatás = ideaDelta(fegyver.idea, def.idea_default, data.fegyverIdeaTabla);
  // Nem-fém fegyver (fa/kő) anyaga fix → az ár is a gyári anyaggal számol, nem a példány `anyag`-jával.
  const anyag = isFémFegyver(def.alapanyag, konstansok) ? fegyver.anyag : def.alapanyag;
  return {
    TÉ: mód.TÉ + mf.TÉ + ideaHatás.TÉ,
    VÉ: mód.VÉ + mf.VÉ + ideaHatás.VÉ,
    SP: mód.SP + mf.SP + ideaHatás.SP,
    Sebesség: mód.Sebesség,
    ideaHatás,
    /** null: the weapon has no price model. */
    ár: fegyverÁr(def.ár_alap, anyag, fegyver.idea, konstansok),
  };
}
