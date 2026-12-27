import { describe, it, expect } from 'vitest';
import type { Karakter, Session } from '../types';
import {
  calcCÉ, calcCÉBontás, getFortélyCÉ, calcVÉ, calcSzorzóÖsszeg, calcÚjratöltésEnyhítés, calcTámadásLabel,
  type SzorzóState,
} from './tavharc-calc';
import type { TavharcSzorzok } from '../data-types';
import { lookupTávfegyver } from '../lookup';
import { collectCéDobásInfo, netElőnySzint } from '../harc/combat-roll-info';
import { loadGameDataSync } from '../../__tests__/load-gamedata';

describe('calcCÉ', () => {
  it('sums every input component', () => {
    expect(calcCÉ({
      céAlap: 10, önuralom: 3, CM: 2, harcmodorCÉ: -1,
      fegyverCÉ: 4, mfCÉ: 1, idea: 2, fortélyCÉ: 5,
    })).toBe(26);
  });
});

describe('calcCÉBontás - Idea (md/068_01_02: CÉ moves like TÉ)', () => {
  const data = loadGameDataSync();
  const k = data.testKarakter;
  const ideaCÉ = (név: string, idea?: number) => calcCÉBontás(k, data, k.session, lookupTávfegyver(data.tavfegyverek, név), idea, 0, név).idea;

  it('follows the Idea table, not the raw Idea', () => {
    expect([-5, -3, -1, 0, 1, 3, 5].map(i => ideaCÉ('Nyílpuska', i))).toEqual([-3, -2, -1, 0, 1, 2, 3]);
  });

  it('no weapon instance → factory Idea, no change; mágikus: Idea never counts', () => {
    expect(ideaCÉ('Nyílpuska')).toBe(0);
    const mágikus = data.tavfegyverek.find(f => f.kategória === 'mágikus')!;
    expect(ideaCÉ(mágikus.név, 5)).toBe(0);
  });
});

describe('Távharci fortélyok a szabálykönyv szerint', () => {
  const data = loadGameDataSync();
  const kar = (id: string, fok: number): Karakter => ({
    ...data.testKarakter, fortélyok: [...data.testKarakter.fortélyok.filter(f => f.id !== id), ...(fok ? [{ id, fok, elem: '' }] : [])],
  });
  const ses = (...aktív_helyzetek: string[]): Session => ({ ...data.testKarakter.session, aktív_taktikák: [], aktív_státuszok: [], aktív_helyzetek });

  it('Gyors lövés / Gyors hajítás: Sebesség -1, only for its own harcmodor; nyílpuska has none', () => {
    const seb = (id: string, fok: number, név: string) =>
      calcCÉBontás(kar(id, fok), data, ses(), lookupTávfegyver(data.tavfegyverek, név), undefined, 0, név).sebesség;
    const [íj, kő] = ['Rövid íj', 'Kő'].map(n => lookupTávfegyver(data.tavfegyverek, n)!.Sebesség);
    expect([seb('gyors_lövés', 0, 'Rövid íj'), seb('gyors_lövés', 1, 'Rövid íj'), seb('gyors_lövés', 1, 'Kő')]).toEqual([íj, íj - 1, kő]);
    expect([seb('gyors_hajítás', 1, 'Kő'), seb('gyors_hajítás', 1, 'Rövid íj')]).toEqual([kő - 1, íj]);
    expect(seb('gyors_lövés', 1, 'Nyílpuska')).toBe(-1);
  });

  it('Lövés reflexből: Hátrány-1 without a CÉ penalty, cancelled by the fortély', () => {
    const s = ses('Lövés reflexből');
    const mér = (fok: number) => {
      const k = kar('lövés_reflexből_fejlesztése', fok);
      return [getFortélyCÉ(k, data, s, 'Nyílpuska'), netElőnySzint(collectCéDobásInfo(s, k, data).céHatások)];
    };
    expect([mér(0), mér(1)]).toEqual([[0, -1], [0, 0]]);
  });

  it('Lövés hátasról: no automatic CÉ penalty (the pace is unknown), only a reminder', () => {
    for (const h of ['Lovas harc', 'Léglovas harc']) {
      const k = kar('lövés_hátasról', 0);
      expect(getFortélyCÉ(k, data, ses(h), 'Nyílpuska')).toBe(0);
      expect(collectCéDobásInfo(ses(h), k, data).céMegjegyzések.map(m => m.forrás)).toEqual([h]);
    }
  });
});

describe('calcVÉ', () => {
  it('multiplies cell by the multiplier when szorzóÖsszeg >= 1', () => {
    expect(calcVÉ(3, 5)).toBe(15);
    expect(calcVÉ(1, 5)).toBe(5); // boundary: exactly 1 → multiply
  });

  it('subtracts |szorzóÖsszeg| from cell when below 1', () => {
    expect(calcVÉ(0, 5)).toBe(5);
    expect(calcVÉ(-2, 5)).toBe(3);
    expect(calcVÉ(0.5, 5)).toBe(4.5);
  });
});

describe('calcSzorzóÖsszeg', () => {
  const szorzok = {
    célpont_mozgás: [{ id: 1, szorzó: 2 }],
    lövész_mozgás: [{ id: 1, szorzó: -1 }],
    célpont_méret: [{ id: 1, szorzó: 1 }],
    észlelhetőség: [{ id: 1, szorzó: 3 }],
    szél: [{ id: 1, szorzó: -2 }],
  } as unknown as TavharcSzorzok;

  it('adds the matching entry from each category', () => {
    const state: SzorzóState = { célMozgásId: 1, lövészMozgásId: 1, méretId: 1, észlelhetőségId: 1, szélId: 1 };
    expect(calcSzorzóÖsszeg(szorzok, state)).toBe(2 - 1 + 1 + 3 - 2);
  });

  it('treats an unmatched id as 0', () => {
    const state: SzorzóState = { célMozgásId: 99, lövészMozgásId: 99, méretId: 99, észlelhetőségId: 99, szélId: 99 };
    expect(calcSzorzóÖsszeg(szorzok, state)).toBe(0);
  });
});

describe('calcÚjratöltésEnyhítés', () => {
  const withFortély = (fok: number) => ({ fortélyok: [{ id: 'nyílpuska_újratöltés_fejlesztése', fok, elem: ''}] }) as unknown as Karakter;

  it('is 0 when the reload situation is not active', () => {
    const session = { aktív_helyzetek: [] } as unknown as Session;
    expect(calcÚjratöltésEnyhítés(session, withFortély(3))).toBe(0);
  });

  it('returns the fortély fok when the reload situation is active', () => {
    const session = { aktív_helyzetek: ['Nyílpuska újratöltés'] } as unknown as Session;
    expect(calcÚjratöltésEnyhítés(session, withFortély(3))).toBe(3);
  });

  it('is 0 when active but the fortély is missing', () => {
    const session = { aktív_helyzetek: ['Nyílpuska újratöltés'] } as unknown as Session;
    expect(calcÚjratöltésEnyhítés(session, { fortélyok: [] } as unknown as Karakter)).toBe(0);
  });
});

describe('calcTámadásLabel', () => {
  const base = { harcmodorSzint: 4, gyorsaság: 2, sebesség: 3, újratöltésEnyhítés: 0, alapTámadás: '1/2x' };

  it('normal case: 1 + floor(harckeret / sebesség)', () => {
    // harckeret = 4 + 2 = 6, sebesség 3 → 1 + 2 = 3
    expect(calcTámadásLabel(base)).toBe('3x');
  });

  it('harckeret <= 0 → 1x', () => {
    expect(calcTámadásLabel({ ...base, harcmodorSzint: 0, gyorsaság: 0 })).toBe('1x');
  });

  it('sebesség <= 0 without reload help → falls back to alapTámadás', () => {
    expect(calcTámadásLabel({ ...base, sebesség: 0, újratöltésEnyhítés: 0 })).toBe('1/2x');
  });

  it('sebesség <= 0 with a magazine (Kharei) → 1x', () => {
    expect(calcTámadásLabel({ ...base, sebesség: -1, tár: 5 })).toBe('1x');
  });

  it('sebesség <= 0 with reload help (>=1) → 1x', () => {
    expect(calcTámadásLabel({ ...base, sebesség: 0, újratöltésEnyhítés: 1 })).toBe('1x');
  });
});
