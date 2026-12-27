import { describe, it, expect } from 'vitest';
import type { KepzettsegDef } from '../../engine/data-loader';
import type { KepzettsegSlot } from './types';
import { sortKepzettsegSlotok, buildDefsByGroup, getAvailableNames, getKepzettsegekForCsoport, képzettségBeszúrva } from './helpers';

// A képzettségeket hivatkozási KULCS azonosítja ("úszás", "nyelvtudás/aszisz", "tradíció/Dzsad") - 2026-10-17.
const defs = [
  { id: 'úszás', név: 'Úszás', csoport: 'fizikai', többszörös: [] },
  { id: 'nyelvtudás', név: 'Nyelvtudás', csoport: 'szellemi', többszörös: ['Aszisz', 'Pyar'] },
  { id: 'művészet', név: 'Művészet', csoport: 'szellemi', többszörös: ['*'] },
  { id: 'tradíció', név: 'Tradíció', csoport: 'misztikus', többszörös: [] },
  { id: 'arkánum_y', név: 'Arkánum: Y', csoport: 'misztikus', többszörös: [] },
  { id: 'harcmodor', név: 'Harcmodor', csoport: 'harci', többszörös: ['Kardvívás'] },
] as unknown as KepzettsegDef[];

describe('sortKepzettsegSlotok', () => {
  const slot = (id: string, elem = '') => ({ id, elem, szint: 1 }) as KepzettsegSlot;
  it('Tradíció, Arkánum, Harcmodor, majd név szerint', () => {
    const slots = [slot('úszás'), slot('harcmodor', 'kardvívás'), slot('tradíció', 'X'), slot('arkánum_y')];
    expect(sortKepzettsegSlotok(slots, defs).map(s => s.id)).toEqual(['tradíció', 'arkánum_y', 'harcmodor', 'úszás']);
  });
  it('does not mutate the input array', () => {
    const slots = [slot('úszás'), slot('nyelvtudás', 'Aszisz')];
    sortKepzettsegSlotok(slots, defs);
    expect(slots.map(s => s.id)).toEqual(['úszás', 'nyelvtudás']);
  });
});

describe('buildDefsByGroup', () => {
  it('groups defs by their csoport', () => {
    const map = buildDefsByGroup(defs);
    expect(map.get('szellemi')?.map(d => d.név)).toEqual(['Nyelvtudás', 'Művészet']);
    expect(map.get('fizikai')?.map(d => d.név)).toEqual(['Úszás']);
  });
});

describe('getAvailableNames', () => {
  it('a felvett elemek kimaradnak, szabad szöveges → prompt; a value hivatkozási kulcs', () => {
    const opts = getAvailableNames('szellemi', ['nyelvtudás/Aszisz'], buildDefsByGroup(defs));
    const values = opts.map(o => o.value);
    expect(values).toContain('nyelvtudás/Pyar');
    expect(values).not.toContain('nyelvtudás/Aszisz');
    expect(values).toContain('__prompt:művészet');
    expect(opts.find(o => o.value === 'nyelvtudás/Pyar')?.label).toBe('Nyelvtudás: Pyar');
  });
});

describe('felvett képzettségek', () => {
  it('a felvett képzettségek közül a csoportéi', () => {
    const slotok = [{ id: 'úszás', elem: '', szint: 1 }, { id: 'harcmodor', elem: 'kardvívás', szint: 2 }, { id: 'nyelvtudás', elem: 'Pyar', szint: 3 }] as KepzettsegSlot[];
    expect(getKepzettsegekForCsoport('szellemi', slotok, buildDefsByGroup(defs))).toEqual([slotok[2]]);
    expect(getKepzettsegekForCsoport('nincs', slotok, buildDefsByGroup(defs))).toEqual([]);
  });
  it('új elem: a testvérei után, testvér nélkül a végére', () => {
    const slotok = [{ id: 'nyelvtudás', elem: 'Pyar', szint: 3 }, { id: 'úszás', elem: '', szint: 1 }] as KepzettsegSlot[];
    expect(képzettségBeszúrva(slotok, 'nyelvtudás/Aszisz', 2)).toEqual([slotok[0], { id: 'nyelvtudás', elem: 'Aszisz', szint: 2 }, slotok[1]]);
    expect(képzettségBeszúrva(slotok, 'mászás', 4).at(-1)).toEqual({ id: 'mászás', elem: '', szint: 4 });
  });
});
