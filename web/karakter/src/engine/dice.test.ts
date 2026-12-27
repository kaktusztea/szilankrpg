import { describe, it, expect } from 'vitest';
import { rollDie, rollK20, rollK10, clampEHSzint, k20P, rollElőnyHátrányDie, kockaBontás, előnyHátrányLabel } from './dice';

describe('dice', () => {
  it('rollDie stays within [1, sides]', () => {
    for (let i = 0; i < 1000; i++) {
      const r = rollDie(6);
      expect(r).toBeGreaterThanOrEqual(1);
      expect(r).toBeLessThanOrEqual(6);
      expect(Number.isInteger(r)).toBe(true);
    }
  });

  it('rollK20 in [1, 20], rollK10 in [1, 10]', () => {
    for (let i = 0; i < 1000; i++) {
      const a = rollK20();
      const b = rollK10();
      expect(a).toBeGreaterThanOrEqual(1);
      expect(a).toBeLessThanOrEqual(20);
      expect(b).toBeGreaterThanOrEqual(1);
      expect(b).toBeLessThanOrEqual(10);
    }
  });

  it('clampEHSzint a [-2, +2] tartományra szorít', () => {
    expect(clampEHSzint(0)).toBe(0);
    expect(clampEHSzint(2)).toBe(2);
    expect(clampEHSzint(-2)).toBe(-2);
    expect(clampEHSzint(5)).toBe(2);
    expect(clampEHSzint(-7)).toBe(-2);
  });

  it('k20P: 10/20 → 2, páratlan → 0, páros → 1 (harcszimulacio.spec.md §4)', () => {
    expect(k20P(10)).toBe(2);
    expect(k20P(20)).toBe(2);
    expect(k20P(5)).toBe(0);
    expect(k20P(19)).toBe(0);
    expect(k20P(16)).toBe(1);
    expect(k20P(2)).toBe(1);
  });
});

describe('Előny / Hátrány dobás (md/030_08_01)', () => {
  /** A die giving the listed values in order. */
  const kocka = (...értékek: number[]) => () => értékek.shift()!;

  it('Előny+N: N+1 kocka, a legnagyobb; Hátrány-N: a legkisebb; sima dobás: egy kocka', () => {
    expect(rollElőnyHátrányDie(2, 20, kocka(4, 17, 9, 20))).toEqual({ rolls: [4, 17, 9], eredmény: 17 });
    expect(rollElőnyHátrányDie(-1, 20, kocka(4, 17, 1))).toEqual({ rolls: [4, 17], eredmény: 4 });
    expect(rollElőnyHátrányDie(0, 20, kocka(4, 17))).toEqual({ rolls: [4], eredmény: 4 });
  });
  it('kockabontás és címke', () => {
    expect(kockaBontás({ rolls: [7, 12], eredmény: 12 })).toBe(' [7, 12] → 12');
    expect(kockaBontás({ rolls: [12], eredmény: 12 })).toBe(' (12)');
    expect([2, -1, 0].map(előnyHátrányLabel)).toEqual(['Előny+2', 'Hátrány-1', '']);
  });
});
