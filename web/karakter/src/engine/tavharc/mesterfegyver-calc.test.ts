import { describe, it, expect } from 'vitest';
import { getMfFok, távMfKövetelményHiány } from './mesterfegyver-calc';
import { loadGameDataSync } from '../../__tests__/load-gamedata';
import { validKarakter } from '../../__tests__/karakter-fixture';
import type { Karakter } from '../types';

describe('getMfFok (távharc) - közös egyezés a közelharccal (§25)', () => {
  it('kis- / nagybetűtől független alapnév-egyezés', () => {
    const k = { fortélyok: [{ id: 'mesterfegyver', fok: 2, elem: 'hosszú íj' }] } as unknown as Karakter;
    expect(getMfFok(k, 'Hosszú íj')).toBe(2);
    expect(getMfFok(k, 'Rövid íj')).toBe(0);
  });
});

describe('távMfKövetelményHiány', () => {
  const data = loadGameDataSync();
  const hiány = (szint: number, alap = 'Rövid íj') => távMfKövetelményHiány(validKarakter({
    fortélyok: [{ id: 'mesterfegyver', elem: alap, fok: 1 }], képzettségek: [{ id: 'távolsági_harcmodor', elem: 'íjászat', szint }],
  }), data, alap);
  it('a távfegyver saját harcmodora kell hozzá', () => {
    expect(hiány(4)).toBeNull();
    expect(hiány(3)).toBe('⚠ Íjászat ≥ 4');
    expect(hiány(10, 'Dárda')).toBe('⚠ Hajítás ≥ 4');
  });
});
