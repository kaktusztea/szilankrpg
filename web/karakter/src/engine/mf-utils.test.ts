import { describe, it, expect } from 'vitest';
import { findMfFok, findMfFokByName, getMfBónusz, mfKövetelményHiány } from './mf-utils';
import { loadGameDataSync } from '../__tests__/load-gamedata';
import { validKarakter } from '../__tests__/karakter-fixture';
import type { Karakter } from './types';
import type { FegyverAlap } from './data-types';

const karakter = {
  fortélyok: [
    { id: 'mesterfegyver', fok: 2, elem: 'Hosszúkard' },
    { id: 'mesterfegyver', fok: 1, elem: 'Rövidkard' },
  ],
} as unknown as Karakter;

const fegyverek: FegyverAlap[] = [
  { név: 'Hosszúkard' } as unknown as FegyverAlap,
  { név: 'Rövidkard' } as unknown as FegyverAlap,
];

describe('findMfFok', () => {
  it('finds by fegyver name', () => {
    expect(findMfFok(karakter, fegyverek, 'Hosszúkard')).toBe(2);
  });
  it('finds by second fegyver name', () => {
    expect(findMfFok(karakter, fegyverek, 'Rövidkard')).toBe(1);
  });
  it('returns 0 if not found', () => {
    expect(findMfFok(karakter, fegyverek, 'Buzogány')).toBe(0);
  });
});

describe('findMfFokByName', () => {
  it('egyezik a megjelenített névvel', () => {
    expect(findMfFokByName(karakter, 'Hosszúkard', 'hosszúkard')).toBe(2);
  });
  it('egyezik az alapnévvel is (case-insensitive)', () => {
    expect(findMfFokByName(karakter, 'Bármi más', 'RÖVIDKARD')).toBe(1);
  });
  it('0, ha egyik név sem egyezik', () => {
    expect(findMfFokByName(karakter, 'Buzogány', 'buzogány')).toBe(0);
  });
});

describe('getMfBónusz', () => {
  const konstansok = {
    mesterfegyver_bónuszok: [
      { fok: 1, TÉ: 3, VÉ: 3, SP: 0 },
      { fok: 2, TÉ: 5, VÉ: 5, SP: 1 },
      { fok: 3, TÉ: 8, VÉ: 8, SP: 2 },
    ],
  };

  it('returns matching fok bonuses', () => {
    const result = getMfBónusz(konstansok, 2);
    expect(result.TÉ).toBe(5);
    expect(result.VÉ).toBe(5);
    expect(result.SP).toBe(1);
  });
  it('returns zeros for unknown fok', () => {
    expect(getMfBónusz(konstansok, 0)).toEqual({ TÉ: 0, VÉ: 0, SP: 0 });
  });
});

describe('mfKövetelményHiány: ismeretlen fegyvernél bármelyik harcmodor elég', () => {
  const data = loadGameDataSync();
  const k = (szint: number) => validKarakter({ képzettségek: [{ id: 'harcmodor', elem: 'rombolás', szint }] });
  it('a fok szerinti szint kell', () => {
    expect(mfKövetelményHiány(data, k(8), 2, undefined)).toBeNull();
    expect(mfKövetelményHiány(data, k(7), 2, undefined)).toBe('⚠ Közelharc / Kardvívás / Rombolás / Lándzsavívás / Ostorharc ≥ 8');
    expect(mfKövetelményHiány(data, k(0), 0, undefined)).toBeNull();
  });
});
