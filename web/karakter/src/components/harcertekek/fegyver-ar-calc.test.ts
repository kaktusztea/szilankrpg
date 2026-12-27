import { describe, it, expect } from 'vitest';
import { fegyverÁr, fegyverKártyaÉrtékek, isFémFegyver, típusNév } from './fegyver-ar-calc';
import { loadGameDataSync } from '../../__tests__/load-gamedata';
import { elsődlegesMód } from '../../engine/harc/fegyver-helpers';
import { lookupFegyver } from '../../engine/lookup';
import type { FegyverPeldany } from '../../engine/types';

// A md/068_01_05 alapanyag + idea szorzó-táblái (a chip ezeket teszi az ár_alap-ra).
const K = {
  alapanyag_ár_szorzó: { fa: 0.1, kő: 0.1, acél: 1, bronz: 0.5, abbitacél: 10, mithrill: 100, feketeacél: 100, lunír: 100000 },
  ár_szorzó_idea: [
    { idea: -5, ár_szorzó: 0.05 },
    { idea: 0, ár_szorzó: 1 },
    { idea: 1, ár_szorzó: 2 },
    { idea: 3, ár_szorzó: 7 },
    { idea: 5, ár_szorzó: 13 },
  ],
};

describe('fegyverÁr', () => {
  it('hosszúkard: ár_alap 1 × acél × idea(0) = 1x (md kalibráció)', () => {
    expect(fegyverÁr(1, 'acél', 0, K)).toBe(1);
  });

  it('fa bot: ár_alap 2 × fa(0.1) × idea(0) = 0.2x', () => {
    expect(fegyverÁr(2, 'fa', 0, K)).toBeCloseTo(0.2);
  });

  it('mithrill kard: ár_alap 1 × mithrill(100) × idea(0) = 100x', () => {
    expect(fegyverÁr(1, 'mithrill', 0, K)).toBe(100);
  });

  it('Mara-sequor: ár_alap 1 × feketeacél(100) × idea(3→7) = 700x', () => {
    expect(fegyverÁr(1, 'feketeacél', 3, K)).toBe(700);
  });

  it('ár_alap null (fixed fegyver, nincs ár-modell) → null', () => {
    expect(fegyverÁr(null, 'acél', 0, K)).toBeNull();
  });

  it('ismeretlen anyag/idea → semleges 1 szorzó (elavult localStorage érték)', () => {
    expect(fegyverÁr(1, 'ismeretlen', 42, K)).toBe(1);
  });
});

describe('fegyverKártyaÉrtékek', () => {
  const data = loadGameDataSync();
  const kártya = (alap: string, patch: object = {}) => {
    const def = lookupFegyver(data.fegyverek, alap)!;
    return { mód: elsődlegesMód(def), értékek: fegyverKártyaÉrtékek(data.testKarakter, { id: 'x', alap, név: '', anyag: 'acél', idea: def.idea_default, ...patch }, def, data) };
  };
  it('az elsődleges mód + a Mesterfegyver bónusza (lovagkard: 2. fok)', () => {
    const { mód, értékek } = kártya('Kard, lovag');
    expect(értékek).toMatchObject({ TÉ: mód.TÉ + 2, VÉ: mód.VÉ + 2, SP: mód.SP + 2, Sebesség: mód.Sebesség, ideaHatás: { TÉ: 0, VÉ: 0, SP: 0 }, ár: 1 });
    expect(kártya('Kard, hosszú').értékek.TÉ).toBe(kártya('Kard, hosszú').mód.TÉ);
  });
  it('az Idea a harcértékre és az árra is hat', () => {
    const { mód, értékek } = kártya('Kard, lovag', { idea: 1 });
    expect(értékek.TÉ).toBe(mód.TÉ + 2 + értékek.ideaHatás.TÉ);
    expect(értékek.ár).toBeGreaterThan(1);
  });
  it('nem fém fegyver: a példány anyaga nem számít az árba', () => {
    expect(isFémFegyver('fa', data.konstansok)).toBe(false);
    expect(kártya('Vívóbot', { anyag: 'mithrill' }).értékek.ár).toBe(kártya('Vívóbot').értékek.ár);
    expect(kártya('Kard, lovag', { anyag: 'mithrill' }).értékek.ár).toBe(100);
  });
  it('típusNév: a másfélkezes jelölés nélkül', () => {
    expect(['Kard (1K)', 'Kard 1K', 'Kard, lovag'].map(alap => típusNév({ alap } as FegyverPeldany))).toEqual(['Kard', 'Kard', 'Kard, lovag']);
  });
});
