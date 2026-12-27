import { it, expect } from 'vitest';
import { kiterjesztésCsoportok } from './kiterjesztes-csoport';
import type { KiterjesztesEntry } from '../engine/data-loader';

it('a közös előtagú tételek egy csoportban, az eredeti sorrendben; az egyedüli megtartja a teljes nevét', () => {
  const nevek = ['Tájtípus - erdős', 'Kézműves: Asztalos', 'Futás', 'Tájtípus - hegyi'];
  const csoportok = kiterjesztésCsoportok(nevek.map(név => ({ név })) as KiterjesztesEntry[]);
  expect(csoportok.map(cs => [cs.előtag, cs.tételek.map(t => t.név)])).toEqual([
    ['Tájtípus', ['erdős', 'hegyi']], [null, ['Kézműves: Asztalos']], [null, ['Futás']],
  ]);
  expect(csoportok[0].tételek[1].kiterjesztés.név).toBe('Tájtípus - hegyi');
});
