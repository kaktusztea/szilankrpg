import { describe, it, expect } from 'vitest';
import { véVáltozás, véRegeneráció, túldobásSP, aktuálisSFÉ, sebTípus, fegyverviszony, beszorítvaFegyverviszony, lényRegeneráció } from './talalat';
import { DEFAULT_SESSION } from '../types';
import { applySebFpCserével, buildRubrikák } from './ep-logic';

const k = { fegyverviszony_küszöb: 2, túldobás_lépcső: 5, túldobás_SP: 3, győzelmi_vé_visszanyerés: 3,
  s4_próba: { képzettség: 'fájdalomtűrés', tulajdonság: 'edzettség', nehézség: 12, kudarc_státusz: 'eszmélet (3)' },
  haldoklás_próba: { tulajdonság: 'edzettség', nehézség: 4 } };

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
  it('Elpusztíthatatlan: legfeljebb N ÉP → FP, csak ≥ min ÉP-s sebnél; a valós rész kerül fel előbb', () => {
    const üres = buildRubrikák([], 12);
    const r = applySebFpCserével(üres, 'V', 5, 2, 3);
    expect(r.csere).toBe(2);
    expect(r.rubrikák.map(x => x.típus).join('')).toBe('VVVFPFP');
    expect(applySebFpCserével(üres, 'V', 2, 2, 3).csere).toBe(0);    // 1-2 ÉP-s seb: valós
    expect(applySebFpCserével(üres, 'FP', 5, 2, 3).csere).toBe(0);   // FP sebnél nincs mit átalakítani
  });
});

describe('lényRegeneráció (md/064_02_09)', () => {
  const seb = [{ típus: 'S' as const, sorszám: 1 }, { típus: 'V' as const, sorszám: 2 }, { típus: 'FP' as const, sorszám: 3 }];
  const s = { ...DEFAULT_SESSION, vé_csökkenés: 12, sebzések: seb };
  it('nincs regeneráció: változatlan', () => {
    expect(lényRegeneráció(s, undefined, 40)).toEqual({ session: s, vé: 0, ép: 0, fp: 0 });
  });
  it('élőholt: a teljes VÉ visszaáll, a sebek maradnak', () => {
    const r = lényRegeneráció(s, { vé_teljes: true, ép: 0 }, 40);
    expect([r.session.vé_csökkenés, r.vé, r.ép, r.session.sebzések]).toEqual([0, 12, 0, seb]);
  });
  it('ÉP / kör: előbb az ÉP sebek, a maradék az FP-ből', () => {
    const egy = lényRegeneráció(s, { vé_teljes: false, ép: 1 }, 40);
    expect([egy.ép, egy.fp]).toEqual([1, 0]);
    expect(buildRubrikák(egy.session.sebzések, 40).filter(x => x.típus !== '').map(x => x.típus)).toEqual(['S', 'FP']);
    const sok = lényRegeneráció(s, { vé_teljes: false, ép: 5 }, 40);
    expect([sok.vé, sok.ép, sok.fp, sok.session.vé_csökkenés]).toEqual([0, 2, 1, 12]);
    expect(buildRubrikák(sok.session.sebzések, 40).filter(x => x.típus !== '')).toEqual([]);
  });
});

describe('beszorítvaFegyverviszony (md/065_03_03)', () => {
  it('a Beszorítható fegyveres Fegyverhátrányban van, az ellenfele Fegyverelőnyben, a hossztól függetlenül', () => {
    expect(beszorítvaFegyverviszony('fegyverelőny', true, false)).toBe('fegyverhátrány');
    expect(beszorítvaFegyverviszony('fegyverazonosság', true, false)).toBe('fegyverhátrány');
    expect(beszorítvaFegyverviszony('fegyverhátrány', false, true)).toBe('fegyverelőny');
  });
  it('mindkét fél Beszorítható: Fegyverazonosság', () => {
    expect(beszorítvaFegyverviszony('fegyverelőny', true, true)).toBe('fegyverazonosság');
    expect(beszorítvaFegyverviszony('fegyverhátrány', true, true)).toBe('fegyverazonosság');
  });
  it('egyik sem Beszorítható: a hossz szerinti viszony marad', () => {
    for (const fv of ['fegyverelőny', 'fegyverazonosság', 'fegyverhátrány'] as const) expect(beszorítvaFegyverviszony(fv, false, false)).toBe(fv);
  });
});
