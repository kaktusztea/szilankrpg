import type { Karakter } from './types';
import type { KonstansokRaw, FegyverAlap } from './data-types';
import type { GameData } from './data-loader';
import { képzettségNév, képzettségSzint } from './azonosito';
import { fortélyDef, lookupFegyver } from './lookup';

/**
 * Mesterfegyver fok keresés név alapján (case-insensitive).
 * A `Mesterfegyver` fortély `spec_elem`-je vagy a megjelenített névvel, vagy a
 * fegyver alapnevével egyezik - mindkettő elfogadott.
 */
export function findMfFokByName(karakter: Karakter, fegyverNév: string, alap: string): number {
  const entry = karakter.fortélyok.find(f => f.id === 'mesterfegyver' && (
    f.elem?.toLowerCase() === fegyverNév.toLowerCase() ||
    f.elem?.toLowerCase() === alap.toLowerCase()
  ));
  return entry?.fok ?? 0;
}

/**
 * Mesterfegyver fok keresés fegyver alapnévből: a fegyvertáblából a `név` mezőt oldja fel.
 * (A régi rendszerben az "Alapnév" a másfélkezes-pár közös megjelenítendő nevét adta -
 * az új generátor-modellben egy fegyvernek nincs külön 1K/2K rekordja, a `módok[]` tömb
 * tartja mindkét variánst egy `név` alatt, tehát a lookup mindig a fegyver saját nevét adja.)
 */
export function findMfFok(karakter: Karakter, fegyverek: FegyverAlap[], alap: string): number {
  const fDef = lookupFegyver(fegyverek, alap);
  return findMfFokByName(karakter, fDef?.név || alap, alap);
}

/** MF bónusz lookup fokszám alapján. */
export function getMfBónusz(konstansok: Pick<KonstansokRaw, 'mesterfegyver_bónuszok'>, fok: number): { TÉ: number; VÉ: number; SP: number } {
  return konstansok.mesterfegyver_bónuszok.find(b => b.fok === fok) ?? { TÉ: 0, VÉ: 0, SP: 0 };
}

/**
 * The unmet requirement of the taken Mesterfegyver fok on this weapon as a warning text; null = fine. `harcmodor`: the
 * weapon's own one (key + label); without it (unknown weapon) any harcmodor listed in the data counts.
 */
export function mfKövetelményHiány(
  data: Pick<GameData, 'fortelySummaries' | 'kepzettsegDefs'>, k: Karakter, fok: number, harcmodor: { kulcs: string; név: string } | undefined,
): string | null {
  const követelmény = fortélyDef(data, 'mesterfegyver')?.fokok.find(f => f.fok === fok)?.követelmények?.find(x => x.típus === 'képzettség');
  if (!követelmény) return null;
  const refek = harcmodor ? [harcmodor.kulcs] : [követelmény.név].flat();
  if (refek.some(r => képzettségSzint(k.képzettségek, r) >= Number(követelmény.érték))) return null;
  const név = harcmodor?.név ?? refek.map(r => képzettségNév(r, data)).join(' / ');
  return `⚠ ${név} ≥ ${követelmény.érték}`;
}
