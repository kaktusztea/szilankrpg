import { fortélyFok } from '../../azonosito';
import type { Karakter, Session } from '../../types';
import type { GameData } from '../../data-loader';
import { harcmodorÖsszeg } from '../../utils';
import { evalRule } from '../../reactive';
import type { DobásHatás } from '../combat-roll-info';
import type { Mód } from './tipusok';
import type { KövetelményDöntés } from './kovetelmeny';

/**
 * Manőver Pont and the numbers of the Ellenpróba.
 */

export function calcManőverPont(karakter: Karakter, data: GameData): number {
  const { tsz } = karakter;
  const harcmodorNevek = [...new Set(Object.values(data.konstansok.fegyver_kategória_harcmodor) as string[])];
  const összeg = harcmodorÖsszeg(karakter, harcmodorNevek);
  return evalRule(data.rules, 'manőver_pont', { harcmodor_összeg: összeg, tsz }, data.konstansok);
}

/** Spendable MP (md/066_02): the remaining pool, max 4 (applier) / 2 (defender); 0 for a Meglepett / Orvtámadott victim. */
export function manőverMaxMP(
  karakter: Karakter, session: Session, data: GameData, mód: Mód, nincsEllenMP = false,
): number {
  const mk = data.konstansok.manőver;
  const akt = Math.max(0, calcManőverPont(karakter, data) - session.manőver_pont_használt);
  if (mód === 'aktív') return Math.min(akt, mk.max_mp_támadó);
  return nincsEllenMP ? 0 : Math.min(akt, mk.max_mp_védő);
}

export function getBelharcFok(karakter: Karakter): number {
  return fortélyFok(karakter.fortélyok, 'belharcos');
}

/** The applier's Ellenpróba E/H sources: Normál requirement miss + the own `manőver_ellenpróba` sources (popup + sim). */
export function manőverEllenpróbaForrások(döntés: KövetelményDöntés, hatások: DobásHatás[], mk: GameData['konstansok']['manőver']): DobásHatás[] {
  return [
    ...(döntés === 'normál'
      ? [{ forrás: 'Követelmény hiány (Normál)', cél: 'manőver_ellenpróba' as const, operátor: 'hátrány' as const, érték: mk.ellenpróba_normál_hiány_eh }]
      : []),
    ...hatások,
  ];
}

/**
 * One side's Ellenpróba modifier (md/066_04): MP + Belharcos fok × szorzó (belharcos manővernél) + helyzetfüggő.
 * The applier adds it to its roll (Manőver Alap + k10), the defender to the Célszám (its Manőver Alap + Nehézség).
 */
export function manőverEllenpróbaMódosító(
  mp: number, belharcFok: number, szitModÖsszeg: number, belharcos: boolean, mk: GameData['konstansok']['manőver'],
): number {
  return mp + (belharcos ? belharcFok * mk.belharc_fok_szorzó : 0) + szitModÖsszeg;
}

/**
 * Ellenpróba auto-kudarc (aktív mód): a célszám = ellen MA + Nehézség, ahol az ellen MA >= 0
 * (HM/10 ↑), a KM [-5;+5] módosítója pedig a dobás előtt dől el. Ha a dobás végső értéke
 * (Manőver Alap + módosítók + k10) a Nehézséget sem éri el, a célszám semmiképp nem teljesül.
 */
export function ellenpróbaBiztosKudarc(dobásVégső: number, nehézség: number): boolean {
  return dobásVégső < nehézség;
}
