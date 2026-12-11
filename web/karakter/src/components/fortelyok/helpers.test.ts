import { describe, it, expect } from 'vitest';
import { checkKövetelmények } from '../../engine/keret/fortely-kovetelmeny';
import type { FortelyFokSummary, FortelySummary } from '../../engine/data-loader';
import { ingyenesKeretFigyelmeztetés } from './helpers';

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
