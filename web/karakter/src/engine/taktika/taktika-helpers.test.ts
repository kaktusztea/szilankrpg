import { describe, it, expect } from 'vitest';
import { formatFokMods, getExtraFokok, getTaktikaMods } from './taktika-helpers';
import { loadGameDataSync } from '../../__tests__/load-gamedata';
import { interpolateFokDef } from '../utils';
import type { Karakter } from '../types';
import type { GameData } from '../data-loader';

describe('interpolateFokDef', () => {
  const fokok = [
    { fok: 1, TÉ: -5, VÉ: 5 },
    { fok: 2, TÉ: -10, VÉ: 10 },
  ];

  it('returns existing fok', () => {
    expect(interpolateFokDef(fokok, 1, false)).toEqual({ fok: 1, TÉ: -5, VÉ: 5 });
  });
  it('interpolates when fortély_bővítés', () => {
    const result = interpolateFokDef(fokok, 3, true);
    expect(result?.fok).toBe(3);
    expect(result?.TÉ).toBe(-15);
    expect(result?.VÉ).toBe(15);
  });
  it('returns undefined without bővítés for missing fok', () => {
    expect(interpolateFokDef(fokok, 3, false)).toBeUndefined();
  });
});

describe('formatFokMods', () => {
  it('formats non-zero mods', () => {
    expect(formatFokMods({ fok: 2, TÉ: -10, VÉ: 5, hatások: 'x' })).toBe('TÉ: -10, VÉ: +5');
  });
  it('skips zero values', () => {
    expect(formatFokMods({ fok: 1, TÉ: 0, VÉ: 3 })).toBe('VÉ: +3');
  });
});

describe('getExtraFokok', () => {
  it('returns base fokok without bővítés', () => {
    const def = { fokok: [{ fok: 1, TÉ: -5 }] };
    const karakter = { fortélyok: [] } as Partial<Karakter> as Karakter;
    expect(getExtraFokok(def, karakter)).toHaveLength(1);
  });
  it('adds extra fokok from fortély_bővítés', () => {
    const def = {
      fokok: [{ fok: 1, TÉ: -5 }, { fok: 2, TÉ: -10 }],
      fortély_bővítés: { fortély: 'harcos', extra_fokok_per_fok: 1 },
    };
    const karakter = { fortélyok: [{ id: 'harcos', fok: 2, elem: '' }] } as Partial<Karakter> as Karakter;
    const result = getExtraFokok(def, karakter);
    expect(result).toHaveLength(4); // 2 base + 2 extra
    expect(result[3].fok).toBe(4);
    expect(result[3].TÉ).toBe(-20);
  });
  it('skálázható: a legmagasabb Harcmodor szint dönt, a kézben lévő fegyvertől függetlenül (md/065_02)', () => {
    const def = { fokok: [{ fok: 1, TÉ: 1 }, { fok: 2, TÉ: 2 }, { fok: 3, TÉ: 3 }], skálázható: true };
    const data = { konstansok: { skálázható_taktika_max_fok: [{ szint: 6, max_fok: 4 }, { szint: 9, max_fok: 5 }] } } as unknown as GameData;
    const karakter = {
      fortélyok: [], fegyverek: [],
      képzettségek: [{ id: 'harcmodor', elem: 'kardvívás', szint: 9 }, { id: 'harcmodor', elem: 'közelharc', szint: 2 }],
    } as unknown as Karakter;
    expect(getExtraFokok(def, karakter, data)).toHaveLength(5);
  });
  it('alap_max: csak az alap és a MAX fok választható (Támadó/Védő, md/065_02)', () => {
    const def = { fokok: [{ fok: 3, TÉ: 3, VÉ: -6 }], skálázható: true, fokválasztás: 'alap_max' as const };
    const data = { konstansok: { skálázható_taktika_max_fok: [{ szint: 6, max_fok: 4 }, { szint: 9, max_fok: 5 }] } } as unknown as GameData;
    const k = (szint: number) => ({ fortélyok: [], fegyverek: [], képzettségek: [{ id: 'harcmodor', elem: 'kardvívás', szint }] }) as unknown as Karakter;
    expect(getExtraFokok(def, k(9), data).map(f => [f.fok, f.TÉ, f.VÉ])).toEqual([[3, 3, -6], [5, 5, -10]]);
    expect(getExtraFokok(def, k(2), data).map(f => f.fok)).toEqual([3]);
  });
});

describe('getTaktikaMods: az aktív taktika számai a fokhoz', () => {
  const data = loadGameDataSync();
  it('fokozatos taktika: a fok sora, a felett arányosan; ismeretlen: semmi', () => {
    expect(getTaktikaMods({ név: 'Támadó', fok: 3 }, data)).toEqual(expect.arrayContaining(['VÉ:-6']));
    expect(getTaktikaMods({ név: 'Támadó', fok: 6 }, data)).toEqual(expect.arrayContaining(['VÉ:-12']));
    expect(getTaktikaMods({ név: 'nincs ilyen' }, data)).toEqual([]);
  });
  it('nem fokozatos taktika: a módosítói', () => {
    expect(getTaktikaMods({ név: 'Kezdeményező' }, data)).toEqual(expect.arrayContaining(['VÉ:-3']));
  });
});
