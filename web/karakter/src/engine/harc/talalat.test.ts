import { describe, it, expect } from 'vitest';
import { véVáltozás, véRegeneráció, túldobásSP, aktuálisSFÉ, sebTípus, fegyverviszony } from './talalat';
import { DEFAULT_SESSION } from '../types';

const k = { fegyverviszony_küszöb: 2, túldobás_lépcső: 5, túldobás_SP: 3, győzelmi_vé: 3,
  s4_próba: { képzettség: 'fájdalomtűrés', tulajdonság: 'edzettség', nehézség: 12, kudarc_státusz: 'eszmélet (3)' },
  haldoklás_próba: { tulajdonság: 'edzettség', nehézség: 5 } };

describe('talalat', () => {
  it('md/064_02_04 többszörös találat: 60 vs 49 → +6 SP; 0..4 túldobás → 0; elhibázott → 0', () => {
    expect(túldobásSP(60, 49, k)).toBe(6);
    expect(túldobásSP(53, 49, k)).toBe(0);
    expect(túldobásSP(54, 49, k)).toBe(3);
    expect(túldobásSP(40, 49, k)).toBe(0);
  });
  it('VÉ könyvelés: egy számláló (a találaté is ideiglenes), szorzó, plafon, regeneráció 0-ig', () => {
    let s = véVáltozás(DEFAULT_SESSION, 4, 1, 99).session;
    s = véVáltozás(s, 3, 2, 99).session;                                // találat ×2 szorzóval
    expect(s.vé_csökkenés).toBe(10);
    expect(véRegeneráció(s, 2).session.vé_csökkenés).toBe(8);
    expect(véRegeneráció(s, 99)).toMatchObject({ session: { vé_csökkenés: 0 }, visszanyert: 10 });
    expect(véVáltozás(s, -8, 1, 99).session.vé_csökkenés).toBe(2);       // kézi visszanyerés: nincs szorzó
    expect(véVáltozás(s, 50, 1, 12).session.vé_csökkenés).toBe(12);      // max
    expect(véVáltozás(s, 0, 1, 99, true).session.vé_csökkenés).toBe(0);  // reset
  });
  it('SFÉ - Átütés, sebzésjelleg, fegyverviszony', () => {
    expect([aktuálisSFÉ(8, 3), aktuálisSFÉ(2, 4)]).toEqual([5, 0]);
    expect(['zúzó', 'szúró', 'vágó-íves', undefined].map(sebTípus)).toEqual(['Z', 'S', 'V', 'V']);
    expect([fegyverviszony(5, 3, 2), fegyverviszony(4, 3, 2), fegyverviszony(1, 3, 2)]).toEqual(['fegyverelőny', 'fegyverazonosság', 'fegyverhátrány']);
  });
});
