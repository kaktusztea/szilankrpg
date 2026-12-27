import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { interpolateFokDef } from '../utils';

describe('interpolateFokDef fuzz', () => {
  it('a missing fok scales linearly from the last defined one', () => {
    fc.assert(fc.property(
      fc.integer({ min: 1, max: 5 }),
      fc.integer({ min: -20, max: -1 }),
      fc.integer({ min: 1, max: 20 }),
      fc.integer({ min: 1, max: 10 }),
      (baseFok, téPerFok, véPerFok, lépés) => {
        const fokok = [{ fok: baseFok, TÉ: téPerFok * baseFok, VÉ: véPerFok * baseFok }];
        const fok = baseFok + lépés;
        expect(interpolateFokDef(fokok, fok, true)).toEqual({ fok, TÉ: téPerFok * fok, VÉ: véPerFok * fok });
        expect(interpolateFokDef(fokok, fok, false)).toBeUndefined();
      }
    ), { numRuns: 100 });
  });

  it('never throws on empty fokok', () => {
    fc.assert(fc.property(
      fc.integer({ min: 1, max: 20 }),
      fc.boolean(),
      (fok, hasBővítés) => {
        const result = interpolateFokDef([], fok, hasBővítés);
        expect(result).toBeUndefined();
      }
    ), { numRuns: 50 });
  });
});
