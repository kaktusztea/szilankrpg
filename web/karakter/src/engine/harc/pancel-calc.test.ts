import { describe, it, expect } from 'vitest';
import { calcFtEnyhítés, calcFogás, calcPancelValues, pajzsBénítás, számítóPajzsméret } from './pancel-calc';
import { validKarakter } from '../../__tests__/karakter-fixture';
import type { Karakter, Session } from '../types';
import { loadGameDataSync } from '../../__tests__/load-gamedata';

const ftTable = [
  { szint: 1, enyhítés: 1 },
  { szint: 3, enyhítés: 2 },
  { szint: 5, enyhítés: 3 },
];

describe('calcFtEnyhítés', () => {
  it('returns 0 when the character has no Fájdalomtűrés', () => {
    expect(calcFtEnyhítés([], ftTable)).toBe(0);
  });

  it('returns 0 when below the first threshold', () => {
    // ftTable starts at szint 1; szint 0 → nothing applies
    expect(calcFtEnyhítés([{ id: 'fájdalomtűrés', elem: '', szint: 0 }], ftTable)).toBe(0);
  });

  it('picks the highest row whose szint <= the character szint', () => {
    expect(calcFtEnyhítés([{ id: 'fájdalomtűrés', elem: '', szint: 4 }], ftTable)).toBe(2);
  });

  it('applies the top row at or above the last threshold', () => {
    expect(calcFtEnyhítés([{ id: 'fájdalomtűrés', elem: '', szint: 9 }], ftTable)).toBe(3);
  });

  it('ignores unrelated képzettségek', () => {
    expect(calcFtEnyhítés([{ id: 'úszás', elem: '', szint: 9 }], ftTable)).toBe(0);
  });
});

describe('calcFogás - pajzs (md/064_02_10, fortelyok.harci/pajzshasznalat.md), valós adat', () => {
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
    const { pajzsVÉ, fogásResult } = calcFogás(k, s, data, {});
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
    const ve = (...fortélyok: object[]) => calcFogás(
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

describe('számítóPajzsméret (harci_helyzetek.yaml pajzs_max_méret)', () => {
  const méret = (m: string, helyzetek: string[]) => számítóPajzsméret(m, { aktív_helyzetek: helyzetek }, loadGameDataSync());
  it('Belharcban minden pajzs legfeljebb Kis Pajzs', () => {
    expect(['kis', 'közepes', 'nagy'].map(m => méret(m, ['Belharci helyzet']))).toEqual(['kis', 'kis', 'kis']);
  });
  it('más helyzetben a saját mérete számít; pajzs nélkül nincs méret', () => {
    expect(['kis', 'közepes', 'nagy'].map(m => méret(m, ['Fegyverelőny']))).toEqual(['kis', 'közepes', 'nagy']);
    expect(méret('', ['Belharci helyzet'])).toBe('');
  });
});

describe('calcPancelValues (Harcértékek fül)', () => {
  const data = loadGameDataSync();
  const alap = { alap: 'posztó', név: '', fémalapanyag: 'acél', idea: 0, kidolgozottság: 'átlagos', sisak: false, végtagvédettség: 0, méret_illeszkedés: 'passzol', rongálódás: 0 };
  const értékek = (patch: object) => calcPancelValues(validKarakter({ páncél: { ...alap, ...patch } as unknown as Karakter['páncél'] }), data);
  const struktúra = (név: string) => data.konstansok.páncél_struktúrák.find(s => s.struktúra === név)!;

  it('nincs páncél: minden 0', () => expect(értékek({ alap: '' })).toEqual({ sfé_fizikai: 0, sfé_energia: 0, mgt: 0, ár: 0 }));
  it('a struktúra alapértékei; a rongálódás az SFÉ-t csökkenti', () => {
    for (const név of ['posztó', 'bőr']) {
      const { sfé_fizikai, sfé_energia } = struktúra(név);
      expect(értékek({ alap: név })).toMatchObject({ sfé_fizikai, sfé_energia });
    }
    expect(értékek({ alap: 'bőr', rongálódás: 2 }).sfé_fizikai).toBe(struktúra('bőr').sfé_fizikai - 2);
    expect(értékek({ alap: 'lemez' }).ár).toBeGreaterThan(értékek({ alap: 'bőr' }).ár);
  });
});
