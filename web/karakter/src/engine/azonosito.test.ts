import { describe, it, expect } from 'vitest';
import type { KepzettsegDef } from './data-types';
import { findDef, fortélyFok, fortélyFokkal, képzettségNév, képzettségTeljesNév } from './azonosito';

const kepzettsegDefs = [
  { id: 'úszás', név: 'Úszás', többszörös: [] },
  { id: 'nyelvtudás', név: 'Nyelvtudás', többszörös: ['Aszisz', 'Pyar'] },
  { id: 'művészet', név: 'Művészet', többszörös: ['*'] },
  { id: 'tradíció', név: 'Tradíció', többszörös: [] },
  { id: 'harcmodor', név: 'Harcmodor', többszörös: ['Kardvívás'] },
] as unknown as KepzettsegDef[];
const data = { kepzettsegDefs };

describe('képzettségNév / képzettségTeljesNév', () => {
  it.each([
    ['úszás', 'Úszás', 'Úszás'],
    ['nyelvtudás/Aszisz', 'Nyelvtudás: Aszisz', 'Nyelvtudás: Aszisz'],
    ['tradíció/Dzsad', 'Tradíció: Dzsad', 'Tradíció: Dzsad'],
    // A harcmodor stands on the sheet by its own name; lists and titles show the base name too.
    ['harcmodor/kardvívás', 'Kardvívás', 'Harcmodor: Kardvívás'],
    ['nincsilyen', 'nincsilyen', 'nincsilyen'],
  ])('%s → "%s" / "%s"', (kulcs, név, teljes) => {
    expect(képzettségNév(kulcs, data)).toBe(név);
    expect(képzettségTeljesNév(kulcs, data)).toBe(teljes);
  });
});

describe('findDef', () => {
  it('többszörös / Tradíció: the base def', () => {
    expect(findDef('tradíció/Dzsad', kepzettsegDefs)?.név).toBe('Tradíció');
    expect(findDef('nyelvtudás/Aszisz', kepzettsegDefs)?.név).toBe('Nyelvtudás');
    expect(findDef('művészet/Festészet', kepzettsegDefs)?.név).toBe('Művészet');
  });
  it('single: by id; unknown → undefined', () => {
    expect(findDef('úszás', kepzettsegDefs)?.név).toBe('Úszás');
    expect(findDef('nincsilyen', kepzettsegDefs)).toBeUndefined();
  });
});

describe('fortélyFokkal', () => {
  const kezdő = [{ id: 'mesterfegyver', fok: 1, elem: 'Tőr' }, { id: 'mesterfegyver', fok: 2, elem: 'Kard (1K)' }, { id: 'pajzshasználat', fok: 1 }];

  it('without instances: replaces the fok, also when the saved one has no elem', () => {
    const új = fortélyFokkal(kezdő, 'pajzshasználat', 3);
    expect(fortélyFok(új, 'pajzshasználat')).toBe(3);
    expect(új).toHaveLength(3);
  });
  it('touches only the named instance, under any of its names, and saves the first one', () => {
    const új = fortélyFokkal(kezdő, 'mesterfegyver', 3, ['Kard', 'Kard (1K)']);
    expect(új.filter(f => f.id === 'mesterfegyver')).toEqual([{ id: 'mesterfegyver', fok: 3, elem: 'Kard' }, { id: 'mesterfegyver', fok: 1, elem: 'Tőr' }]);
  });
  it('fok 0 takes it off; the input list is untouched', () => {
    expect(fortélyFokkal(kezdő, 'mesterfegyver', 0, ['Tőr'])).toEqual([kezdő[1], kezdő[2]]);
    expect(kezdő).toHaveLength(3);
  });
});
