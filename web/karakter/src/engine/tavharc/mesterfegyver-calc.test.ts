import { describe, it, expect } from 'vitest';
import { getMfFok } from './mesterfegyver-calc';
import type { Karakter } from '../types';

describe('getMfFok (távharc) - közös egyezés a közelharccal (§25)', () => {
  it('kis- / nagybetűtől független alapnév-egyezés', () => {
    const k = { fortélyok: [{ id: 'mesterfegyver', fok: 2, elem: 'hosszú íj' }] } as unknown as Karakter;
    expect(getMfFok(k, 'Hosszú íj')).toBe(2);
    expect(getMfFok(k, 'Rövid íj')).toBe(0);
  });
});
