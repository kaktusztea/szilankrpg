import type { Kocka } from '../engine/dice';

/** One die rolled during a step, as it goes into the journal. */
export interface NaplóDobás { kocka: number; érték: number }

/** mulberry32: small, fast seeded PRNG → [0, 1). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Die source of one step: first the forced values (`kényszer`, in roll order), then a PRNG seeded by
 * (scenario seed, step number) - so every step is reproducible on its own. Records every roll.
 */
export function lépésKocka(seed: number, n: number, kényszer: number[] = []): { kocka: Kocka; dobások: NaplóDobás[] } {
  const rnd = mulberry32((seed ^ Math.imul(n + 1, 0x9e3779b9)) >>> 0);
  const dobások: NaplóDobás[] = [];
  const kocka: Kocka = sides => {
    const i = dobások.length;
    const érték = i < kényszer.length ? kényszer[i] : Math.floor(rnd() * sides) + 1;
    if (!Number.isInteger(érték) || érték < 1 || érték > sides) throw new SimHiba(`${i + 1}. dobás: ${érték} nem k${sides} érték`);
    dobások.push({ kocka: sides, érték });
    return érték;
  };
  return { kocka, dobások };
}

/** A caller error (bad scenario / step input): the CLI reports it instead of crashing. */
export class SimHiba extends Error {}
