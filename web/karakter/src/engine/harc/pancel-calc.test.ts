import { describe, it, expect } from 'vitest';
import { calcFtEnyhites, calcFogas, pajzsBénítás } from './pancel-calc';
import type { Karakter, Session } from '../types';
import type { GameData, KonstansokRaw } from '../data-types';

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

describe('calcFogas - belharc pajzs degradáció', () => {
  const konstansok = {
    belharc_pajzs_max_méret: 'kis',
    pajzs_hatások: {
      kis: [{ fok: 0, VÉ: 3, TÉ: -3 }],
      közepes: [{ fok: 0, VÉ: 10, TÉ: -6 }],
      nagy: [{ fok: 0, VÉ: 16, TÉ: -9 }],
    },
  };
  const baseK = { fortélyok: [], pajzs: { méret: 'nagy' }, fegyverek: [] } as Partial<Karakter> as Karakter;
  const baseSession = {
    aktív_pajzs: true, fegyverfogás: 'egyfegyveres', aktív_fegyver_index: 0,
    aktív_fegyver_bal_index: -1, aktív_helyzetek: [] as string[],
  } as Partial<Session> as Session;
  const data = { konstansok: konstansok as Partial<KonstansokRaw> as KonstansokRaw, fegyverek: [] } as Partial<GameData> as GameData;

  it('nagy pajzs teljes VÉ-t ad belharcon kívül', () => {
    const { pajzsVÉ } = calcFogas(baseK, baseSession, data, {});
    expect(pajzsVÉ).toBe(16);
  });

  it('nagy pajzs belharcban kis pajzsra degradálódik', () => {
    const session = { ...baseSession, aktív_helyzetek: ['Belharci helyzet'] };
    const { pajzsVÉ } = calcFogas(baseK, session, data, {});
    expect(pajzsVÉ).toBe(3);
  });

  it('kis pajzs belharcban nem változik', () => {
    const k = { ...baseK, pajzs: { méret: 'kis' } };
    const session = { ...baseSession, aktív_helyzetek: ['Belharci helyzet'] };
    const { pajzsVÉ } = calcFogas(k, session, data, {});
    expect(pajzsVÉ).toBe(3);
  });
});

describe('calcFogas - Pajzsrongáló / Pajzsbénító (md/068_01_03)', () => {
  const data = {
    konstansok: { pajzs_hatások: { közepes: [{ fok: 0, VÉ: 10, TÉ: -6 }] } } as Partial<KonstansokRaw> as KonstansokRaw,
    fegyverek: [],
    fegyverExtrák: { pb: { id: 'pb', név: 'PB', hatás: [{ cél: 'pajzs-VÉ', mód: 'flat', érték: -3 }, { cél: 'ellenfél_harci_helyzet:blk', mód: 'szöveges' }] } },
    harciHelyzetek: [{ id: 'blk', név: 'Blokkolt' }],
  } as unknown as GameData;
  const k = { fortélyok: [], pajzs: { méret: 'közepes', vé_levonás: 2 }, fegyverek: [] } as Partial<Karakter> as Karakter;
  const session = { aktív_pajzs: true, fegyverfogás: 'egyfegyveres', aktív_fegyver_index: 0, aktív_fegyver_bal_index: -1, aktív_helyzetek: [] as string[] } as Partial<Session> as Session;

  it('a rongálás és a beakadt fegyver levonódik, 0 alá nem megy', () => {
    expect(calcFogas(k, session, data, {}).pajzsVÉ).toBe(8);
    expect(calcFogas(k, { ...session, pajzs_bénítás: 'pb' }, data, {}).pajzsVÉ).toBe(5);
    expect(calcFogas({ ...k, pajzs: { méret: 'közepes', vé_levonás: 20 } }, session, data, {}).pajzsVÉ).toBe(0);
  });
  it('pajzsBénítás: levonás és helyzet név az adatból', () => {
    expect(pajzsBénítás(data, 'pb')).toEqual({ levonás: 3, helyzet: 'Blokkolt' });
    expect(pajzsBénítás(data, undefined)).toBeNull();
  });
});
