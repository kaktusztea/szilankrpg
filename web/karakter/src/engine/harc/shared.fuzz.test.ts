import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { computeTÉ, computeVÉ } from './shared';

describe('computeTÉ fuzz', () => {
  it('többtám only applies when attacks > 1', () => {
    fc.assert(fc.property(
      fc.integer({ min: 0, max: 200 }),
      fc.integer({ min: -30, max: 0 }),
      (base, többTám) => {
        const with1 = computeTÉ(base, 0, 0, 0, 1, többTám);
        const with2 = computeTÉ(base, 0, 0, 0, 2, többTám);
        expect(with1).toBe(base);
        expect(with2).toBe(base + többTám);
      }
    ), { numRuns: 50 });
  });
});

describe('computeVÉ fuzz', () => {
  it('result is always >= 0', () => {
    fc.assert(fc.property(
      fc.integer({ min: -100, max: 300 }),
      fc.integer({ min: -50, max: 50 }),
      fc.integer({ min: -100, max: 100 }),
      fc.integer({ min: 0, max: 200 }),
      (base, bónusz, taktika, csökkenés) => {
        const result = computeVÉ(base, bónusz, taktika, csökkenés);
        expect(result).toBeGreaterThanOrEqual(0);
      }
    ), { numRuns: 200 });
  });
});
