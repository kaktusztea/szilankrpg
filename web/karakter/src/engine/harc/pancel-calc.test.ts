import { describe, it, expect } from 'vitest';
import { calcFtEnyhites, calcFogas, pajzsBénítás } from './pancel-calc';
import type { Karakter, Session } from '../types';
import { loadGameDataSync } from '../../__tests__/load-gamedata';

const ftTable = [
  { szint: 1, enyhítés: 1 },
  { szint: 3, enyhítés: 2 },
  { szint: 5, enyhítés: 3 },
];

describe('calcFtEnyhites', () => {
  it('returns 0 when the character has no Fájdalomtűrés', () => {
    expect(calcFtEnyhites([], ftTable)).toBe(0);
  });

  it('returns 0 when below the first threshold', () => {
    // ftTable starts at szint 1; szint 0 → nothing applies
    expect(calcFtEnyhites([{ id: 'fájdalomtűrés', elem: '', szint: 0 }], ftTable)).toBe(0);
  });

  it('picks the highest row whose szint <= the character szint', () => {
    expect(calcFtEnyhites([{ id: 'fájdalomtűrés', elem: '', szint: 4 }], ftTable)).toBe(2);
  });

  it('applies the top row at or above the last threshold', () => {
    expect(calcFtEnyhites([{ id: 'fájdalomtűrés', elem: '', szint: 9 }], ftTable)).toBe(3);
  });

  it('ignores unrelated képzettségek', () => {
    expect(calcFtEnyhites([{ id: 'úszás', elem: '', szint: 9 }], ftTable)).toBe(0);
  });
});

describe('calcFogas - pajzs (md/064_02_10, fortelyok.harci/pajzshasznalat.md), valós adat', () => {
  const data = loadGameDataSync();
  const session = {
    fegyverfogás: 'fegyver_pajzs', aktív_fegyver: 'puszta_kéz',
    aktív_fegyver_bal: '', aktív_helyzetek: [] as string[],
  } as Partial<Session> as Session;
  const belharc = { ...session, aktív_helyzetek: ['Belharci helyzet'] };
  const kar = (méret: string, fok: number, vé_levonás = 0) => ({
    fortélyok: fok ? [{ id: 'pajzshasználat', fok, elem: '' }] : [], képzettségek: [], fegyverek: [], tulajdonságok: { erő: 0 }, pajzs: { méret, vé_levonás },
  }) as unknown as Karakter;
  const véTé = (k: Karakter, s = session) => {
    const { pajzsVÉ, fogásResult } = calcFogas(k, s, data, {});
    return [pajzsVÉ, fogásResult?.TÉ_büntetés];
  };
  const fokok = (méret: string, s = session) => [0, 1, 2, 3].map(f => véTé(kar(méret, f), s));

  it('VÉ és TÉ levonás méret × Pajzshasználat fok szerint (fok nélkül a VÉ fele, lefelé)', () => {
    expect(fokok('kis')).toEqual([[1, -3], [3, 0], [3, 0], [5, 0]]);
    expect(fokok('közepes')).toEqual([[5, -6], [10, -3], [10, 0], [12, 0]]);
    expect(fokok('nagy')).toEqual([[8, -9], [16, -6], [16, -3], [18, 0]]);
  });

  it('belharcban minden pajzs kis pajzsnak számít', () => {
    for (const méret of ['kis', 'közepes', 'nagy']) expect(fokok(méret, belharc)).toEqual(fokok('kis'));
  });

  it('nincs pajzs vagy nem használja: 0', () => {
    expect(véTé(kar('', 3))).toEqual([0, undefined]);
    expect(véTé(kar('nagy', 3), { ...session, fegyverfogás: 'egyfegyveres' })).toEqual([0, undefined]);
  });

  it('a rongálás és a beakadt fegyver levonódik, 0 alá nem megy', () => {
    const beakadt = { ...session, pajzs_bénítás: 'pajzsbénító_kisebb' };
    expect(véTé(kar('közepes', 1, 2))[0]).toBe(8);
    expect(véTé(kar('közepes', 1, 2), beakadt)[0]).toBe(5);
    expect(véTé(kar('közepes', 0, 2))[0]).toBe(4);
    expect(véTé(kar('közepes', 1, 20))).toEqual([0, -3]);  // a TÉ levonás 0 VÉ-nél is marad
  });

  it('hárítófegyver VÉ-je (+ Mesterfegyver) csak a fortéllyal jár', () => {
    const ve = (...fortélyok: object[]) => calcFogas(
      { ...kar('', 0), fortélyok, fegyverek: [{ id: 'f0', alap: 'Hárító: Köpeny' }] } as unknown as Karakter,
      { ...session, fegyverfogás: 'fegyver_hárító', aktív_fegyver_bal: 'f0' }, data, {}).fogásResult?.VÉ_bónusz;
    const mf = { id: 'mesterfegyver', elem: 'Hárító: Köpeny', fok: 1 }, h = { id: 'hárítófegyver_használat', elem: '', fok: 1 };
    expect(ve()).toBeUndefined();
    expect(ve(mf)).toBeUndefined();
    expect(ve(h)).toBe(3);
    expect(ve(h, mf)).toBeGreaterThan(3);
  });

  it('pajzsBénítás: levonás és helyzet név az adatból', () => {
    expect(pajzsBénítás(data, 'pajzsbénító_kisebb')).toEqual({ levonás: 3, helyzet: 'Blokkolt - közepesen' });
    expect(pajzsBénítás(data, undefined)).toBeNull();
  });
});
