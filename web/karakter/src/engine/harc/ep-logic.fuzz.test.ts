import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { buildRubrikák, applySeb, applyGyógy, calcSérültFok } from './ep-logic';
import type { SebTípus } from './ep-logic';

const sebTípus = fc.constantFrom<SebTípus>('S', 'V', 'Z', 'FP');

const kitöltve = (rubrikák: ReturnType<typeof buildRubrikák>) => rubrikák.filter(r => r.típus !== '').length;

describe('applySeb / applyGyógy fuzz', () => {
  it('an empty table takes exactly the wound, up to its size', () => {
    fc.assert(fc.property(fc.integer({ min: 1, max: 40 }), sebTípus, fc.integer({ min: 1, max: 60 }), (size, típus, érték) => {
      const result = applySeb(buildRubrikák([], size), típus, érték);
      expect(result).toHaveLength(size);
      expect(kitöltve(result)).toBe(Math.min(érték, size));
    }), { numRuns: 200 });
  });

  it('healing takes off exactly the healed boxes of its kind and leaves no gap', () => {
    fc.assert(fc.property(
      fc.integer({ min: 3, max: 20 }), fc.integer({ min: 1, max: 25 }), fc.constantFrom<'FP' | 'ÉP'>('FP', 'ÉP'), fc.integer({ min: 1, max: 25 }),
      (size, seb, kör, gyógy) => {
        const sebzett = applySeb(buildRubrikák([], size), kör === 'FP' ? 'FP' : 'S', Math.min(seb, size));
        const result = applyGyógy(sebzett, kör, gyógy);
        const marad = Math.max(0, Math.min(seb, size) - gyógy);
        expect(result.map(r => r.típus !== '')).toEqual(result.map((_, i) => i < marad));
        // The other kind of healing changes nothing.
        expect(kitöltve(applyGyógy(sebzett, kör === 'FP' ? 'ÉP' : 'FP', gyógy))).toBe(kitöltve(sebzett));
      }), { numRuns: 200 });
  });
});

describe('calcSérültFok fuzz', () => {
  it('always returns 0 … 3', () => {
    fc.assert(fc.property(
      fc.integer({ min: 0, max: 100 }),
      fc.integer({ min: 1, max: 20 }),
      (sebCount, oszlopMéret) => {
        const result = calcSérültFok(sebCount, oszlopMéret, 4);
        expect([0, 1, 2, 3]).toContain(result);
      }
    ), { numRuns: 200 });
  });

  it('is monotonically non-decreasing with sebCount', () => {
    fc.assert(fc.property(
      fc.integer({ min: 1, max: 10 }),
      fc.array(fc.integer({ min: 0, max: 50 }), { minLength: 2, maxLength: 10 }),
      (oszlopMéret, counts) => {
        const sorted = [...counts].sort((a, b) => a - b);
        for (let i = 1; i < sorted.length; i++) {
          expect(calcSérültFok(sorted[i], oszlopMéret, 4))
            .toBeGreaterThanOrEqual(calcSérültFok(sorted[i - 1], oszlopMéret, 4));
        }
      }
    ), { numRuns: 100 });
  });
});
