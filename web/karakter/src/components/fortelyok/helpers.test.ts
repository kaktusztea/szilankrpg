import { describe, it, expect } from 'vitest';
import { checkKövetelmények } from '../../engine/keret/fortely-kovetelmeny';
import type { FortelyFokSummary, FortelySummary } from '../../engine/data-loader';
import {
  ajándékKp, buildDefsByGroup, calcNyelvPontKeret, calcNyelvTúllépés, calcSzabadFelvettKp, displayName, fegyverPótolva, getFortelyokForCsoport,
  ingyenesFortélyDb, ingyenesKeretFigyelmeztetés, isSlotIngyenes, nyelvPontHasznált,
} from './helpers';
import { loadGameDataSync } from '../../__tests__/load-gamedata';
import type { Fortely } from '../../engine/types';

// Minimál fok-def gyártó a követelmények teszteléséhez.
function fok(követelmények: FortelyFokSummary['követelmények']): FortelyFokSummary {
  return { fok: 1, hatás: [], követelmény: [], követelmények, módosítók: [], próba_enyhítések: [] };
}

// A hiány-feliratok neveihez (a követelmények id-vel hivatkoznak).
const data = {
  kepzettsegDefs: [{ id: 'akrobatika', név: 'Akrobatika', többszörös: [] }],
  fortelySummaries: [{ id: 'kultúrkör', név: 'Kultúrkör' }, { id: 'analfabéta', név: 'Analfabéta' }],
} as never;

describe('checkKövetelmények', () => {
  it('üres/undefined követelménynél nincs hiány', () => {
    expect(checkKövetelmények(undefined, [], [], data)).toEqual([]);
    expect(checkKövetelmények(fok([]), [], [], data)).toEqual([]);
  });

  it('képzettség-követelmény: teljesül ha a szint elég', () => {
    const def = fok([{ név: 'akrobatika', érték: 6, típus: 'képzettség' }]);
    expect(checkKövetelmények(def, [{ id: 'akrobatika', elem: '', szint: 6 }], [], data)).toEqual([]);
    expect(checkKövetelmények(def, [{ id: 'akrobatika', elem: '', szint: 5 }], [], data)).toHaveLength(1);
  });

  it('fortély-követelmény: teljesül ha a fok elég', () => {
    const def = fok([{ név: 'kultúrkör', érték: 1, típus: 'fortély' }]);
    expect(checkKövetelmények(def, [], [{ id: 'kultúrkör', fok: 1, elem: ''}], data)).toEqual([]);
    expect(checkKövetelmények(def, [], [], data)).toHaveLength(1);
  });

  it('tiltó_fortély: a tiltott fortély megléte KIZÁRÓ ok', () => {
    const def = fok([{ név: 'analfabéta', érték: 1, típus: 'tiltó_fortély' }]);
    // nincs Analfabéta -> teljesül (nincs hiány)
    expect(checkKövetelmények(def, [], [], data)).toEqual([]);
    // van Analfabéta -> sértés
    const sértés = checkKövetelmények(def, [], [{ id: 'analfabéta', fok: 1, elem: ''}], data);
    expect(sértés).toHaveLength(1);
    expect(sértés[0]).toContain('Analfabéta');
  });
});

describe('ingyenesKeretFigyelmeztetés', () => {
  const summaries = [
    { id: 'kultúrkör', ingyenes_perszint: 2 },
    { id: 'hátas', ingyenes_perszint: 0 },
  ] as unknown as FortelySummary[];
  const kk = (elem: string, kiérdemelt = false) => ({ id: 'kultúrkör', elem, fok: 1, ...(kiérdemelt ? { kiérdemelt } : {}) });

  it('warns only when the next non-kiérdemelt one would be over floor((TSz+1)/2)', () => {
    // TSz 3 → 2 free; the kiérdemelt one does not count
    expect(ingyenesKeretFigyelmeztetés('kultúrkör', [kk('a'), kk('b', true)], summaries, 3)).toBeUndefined();
    expect(ingyenesKeretFigyelmeztetés('kultúrkör', [kk('a'), kk('b')], summaries, 3)).toMatch(/2 db/);
    expect(ingyenesKeretFigyelmeztetés('hátas', [], summaries, 3)).toBeUndefined();
  });
});

describe('árak és feliratok', () => {
  const data = loadGameDataSync();
  const f = (id: string, patch: Partial<Fortely> = {}): Fortely => ({ id, elem: '', fok: 1, ...patch });

  it('ajándékKp: a hátrány-fortély visszaad KP-t, de a KM adta nem', () => {
    const def = data.fortelySummaries.find(d => d.kp_perfok < 0)!;
    expect(ajándékKp(f(def.id, { fok: 2 }), def)).toBe(-2 * def.kp_perfok);
    expect(ajándékKp(f(def.id, { kiérdemelt: true }), def)).toBe(0);
    expect(ajándékKp(f('mesterfegyver'), data.fortelySummaries.find(d => d.id === 'mesterfegyver'))).toBe(0);
    expect(ajándékKp(f('nincs_ilyen'), undefined)).toBe(0);
  });
  it('displayName: elem és a KM adta jelölés', () => {
    expect(displayName(f('mesterfegyver', { elem: 'Tőr' }), data)).toBe('Mesterfegyver - Tőr');
    expect(displayName(f('kultúrkör', { elem: 'erv', kiérdemelt: true }), data)).toBe('Kultúrkör - erv ⭐');
    expect(displayName(f('nyelvismeret', { elem: 'Erv', kiérdemelt: true, fok: 2 }), data)).toBe('Nyelvismeret - Erv ⭐➕');
  });
  it('fegyverPótolva: csak a hiányzó fegyvert veszi fel', () => {
    const k = data.testKarakter;
    expect(fegyverPótolva(k, 'tőr', data)).toBe(k);
    expect(fegyverPótolva(k, '', data)).toBe(k);
    expect(fegyverPótolva(k, 'Balta', data).fegyverek.at(-1)).toMatchObject({ alap: 'Balta', anyag: data.konstansok.fegyver_anyagok[0], idea: 0 });
  });
  it('getFortelyokForCsoport: név, azon belül fok szerint; az egyedi a szabadok közt', () => {
    const csoportok = buildDefsByGroup(data.fortelySummaries);
    const lista = [f('pajzshasználat'), f('mesterfegyver', { elem: 'Tőr' }), f('mesterfegyver', { elem: 'Balta', fok: 3 }), f('egyedi', { elem: 'Saját' })];
    expect(getFortelyokForCsoport('harci', lista, csoportok).map(x => `${x.id} ${x.fok}`)).toEqual(['mesterfegyver 3', 'mesterfegyver 1', 'pajzshasználat 1']);
    expect(getFortelyokForCsoport('szabad', lista, csoportok).map(x => x.elem)).toEqual(['Saját']);
  });
  it('buildDefsByGroup: a távharci fortélyok külön csoport', () => {
    const csoportok = buildDefsByGroup(data.fortelySummaries);
    expect(csoportok.get('távharc')!.every(d => d.alcsoport === 'tavharc')).toBe(true);
    expect(csoportok.get('harci')!.some(d => d.alcsoport === 'tavharc')).toBe(false);
  });
});

describe('ingyenes keretek', () => {
  const data = loadGameDataSync();
  const szabad = data.fortelySummaries.filter(d => d.csoport === 'szabad' && d.kp_perfok > 0);
  const felvett = (db: number, patch: Partial<Fortely> = {}): Fortely[] => Array.from({ length: db }, (_, i) => ({ id: szabad[i].id, elem: '', fok: 1, ...patch }));

  it('szabad fortély: szintenként egy ingyenes, a következő KP-ba kerül; a KM adta nem számít', () => {
    const következő = szabad[5];
    expect(calcSzabadFelvettKp(következő.id, felvett(2), data, 3)).toBe(0);
    expect(calcSzabadFelvettKp(következő.id, felvett(3), data, 3)).toBe(következő.kp_perfok);
    expect(calcSzabadFelvettKp(következő.id, felvett(3, { kiérdemelt: true }), data, 3)).toBe(0);
    expect(calcSzabadFelvettKp('egyedi', felvett(3), data, 3)).toBe(data.konstansok.kp.egyedi_fortély_perfok);
  });
  it('isSlotIngyenes: szabadnál a szint, Kultúrkörnél a saját kerete dönt', () => {
    const slotok = [...felvett(2), { ...felvett(1)[0], kiérdemelt: true }];
    expect(slotok.map(s => isSlotIngyenes(s, 'szabad', slotok, 1))).toEqual([true, false, true]);
    const def = data.fortelySummaries.find(d => d.id === 'kultúrkör')!;
    const kultúrkörök: Fortely[] = ['erv', 'pyar', 'toron'].map(elem => ({ id: 'kultúrkör', elem, fok: 1 }));
    const keret = ingyenesFortélyDb(def, 1);
    expect(kultúrkörök.map(s => isSlotIngyenes(s, 'kiemelt', kultúrkörök, 1, def))).toEqual([0, 1, 2].map(i => i < keret));
    expect(isSlotIngyenes({ id: 'mesterfegyver', elem: 'Tőr', fok: 1 }, 'harci', [], 1)).toBe(false);
  });
  it('nyelv-pont: a Nyelvtanulás alapozó szintjei fölött', () => {
    const np = data.konstansok.nyelv_pont;
    expect([0, np.alapozó_szintek, np.alapozó_szintek + 2].map(szint => calcNyelvPontKeret(szint, np))).toEqual([0, 0, 2 * np.pont_perszint]);
  });
  it('nyelv-pont túllépés: hátulról jelöli meg a felesleget; a KM adta nyelv 1. foka ingyenes', () => {
    const nyelv = (elem: string, fok: number, kiérdemelt?: boolean): Fortely => ({ id: 'nyelvismeret', elem, fok, kiérdemelt });
    const slotok = [nyelv('a', 1, true), nyelv('b', 2, true), nyelv('c', 2), nyelv('d', 1)];
    expect(nyelvPontHasznált(slotok, data)).toBe(4);
    expect(calcNyelvTúllépés(slotok, 4, data)).toEqual({ túllépés: 0, overSet: new Set() });
    expect(calcNyelvTúllépés(slotok, 3, data)).toEqual({ túllépés: 1, overSet: new Set([slotok[3]]) });
    expect(calcNyelvTúllépés(slotok, 2, data)).toEqual({ túllépés: 2, overSet: new Set([slotok[3], slotok[2]]) });
  });
});
