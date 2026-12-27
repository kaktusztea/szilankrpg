import { describe, it, expect } from 'vitest';
import { bontOpció, buildDefsByGroup, getAvailableNames } from './helpers';
import { TRADÍCIÓ_ID } from '../../engine/azonosito';
import { loadGameDataSync } from '../../__tests__/load-gamedata';

const defs = loadGameDataSync().kepzettsegDefs;

describe('bontOpció (Új képzettség picker: which képzettség an option stands for)', () => {
  it('the four option shapes', () => {
    expect(bontOpció('úszás')).toEqual({ id: 'úszás', alnévKell: false });
    expect(bontOpció('harcmodor/kardvívás')).toEqual({ id: 'harcmodor', alnévKell: false });
    expect(bontOpció('__prompt:művészet')).toEqual({ id: 'művészet', alnévKell: true });
    expect(bontOpció('__tradicio')).toEqual({ id: TRADÍCIÓ_ID, alnévKell: false });
  });

  it('every option offered by getAvailableNames has a def (guards against a silent id/name mismatch)', () => {
    const byGroup = buildDefsByGroup(defs);
    const opciók = [...byGroup.keys()].flatMap(csoport => getAvailableNames(csoport, [], byGroup));
    expect(opciók.length).toBeGreaterThan(defs.length / 2);
    for (const { value } of opciók) {
      expect(defs.some(d => d.id === bontOpció(value).id), value).toBe(true);
    }
  });
});
