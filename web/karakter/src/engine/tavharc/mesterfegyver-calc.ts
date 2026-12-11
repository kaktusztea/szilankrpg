import type { GameData } from '../data-loader';
import { képzettségSzint, képzettségNév, TÁVOLSÁGI_HARCMODOR_ID } from '../azonosito';
import type { Karakter } from '../types';
import { fortélyDef, lookupTávfegyver } from '../lookup';
import { findMfFokByName } from '../mf-utils';

// Távharc Mesterfegyver logika (fok + követelmény-ellenőrzés/-szöveg).
// Kiemelve a tavharc/helpers.ts-ből (2026-09-30 refaktor, modularizáció).

export function getMfFok(k: Karakter, alap: string): number {
  return findMfFokByName(k, alap, alap);  // same matching as közelharc (§25)
}

export function mfKövetelményHiba(k: Karakter, data: GameData, alap: string): boolean {
  const fok = getMfFok(k, alap);
  if (fok === 0) return false;
  const fokDef = fortélyDef(data, 'mesterfegyver')?.fokok.find(f => f.fok === fok);
  if (!fokDef?.követelmények?.length) return false;
  const harcmodor = lookupTávfegyver(data.tavfegyverek, alap)?.harcmodor;
  for (const kov of fokDef.követelmények) {
    if (kov.típus === 'képzettség') {
      const refek = harcmodor ? [`${TÁVOLSÁGI_HARCMODOR_ID}/${harcmodor.toLowerCase()}`] : (Array.isArray(kov.név) ? kov.név : [kov.név]);
      if (!refek.some(r => képzettségSzint(k.képzettségek, r) >= Number(kov.érték))) return true;
    }
  }
  return false;
}

export function mfKövetelményText(k: Karakter, data: GameData, alap: string): string {
  const fok = getMfFok(k, alap);
  if (fok === 0) return '';
  const fokDef = fortélyDef(data, 'mesterfegyver')?.fokok.find(f => f.fok === fok);
  if (!fokDef?.követelmények?.length) return '';
  const harcmodor = lookupTávfegyver(data.tavfegyverek, alap)?.harcmodor;
  const kov = fokDef.követelmények[0];
  if (kov.típus !== 'képzettség') return '';
  const név = harcmodor ?? (Array.isArray(kov.név) ? kov.név : [kov.név]).map(r => képzettségNév(r, data)).join(' / ');
  return `⚠ ${név} ≥ ${kov.érték}`;
}
