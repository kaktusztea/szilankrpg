import type { GameData } from '../data-loader';
import { TÁVOLSÁGI_HARCMODOR_ID } from '../azonosito';
import type { Karakter } from '../types';
import { lookupTávfegyver } from '../lookup';
import { findMfFokByName, mfKövetelményHiány } from '../mf-utils';

/** Mesterfegyver on ranged weapons: fok and its requirement. */

export function getMfFok(k: Karakter, alap: string): number {
  return findMfFokByName(k, alap, alap);  // same matching as közelharc (§25)
}

export function távMfKövetelményHiány(k: Karakter, data: GameData, alap: string): string | null {
  const harcmodor = lookupTávfegyver(data.tavfegyverek, alap)?.harcmodor;
  return mfKövetelményHiány(data, k, getMfFok(k, alap),
    harcmodor ? { kulcs: `${TÁVOLSÁGI_HARCMODOR_ID}/${harcmodor.toLowerCase()}`, név: harcmodor } : undefined);
}
