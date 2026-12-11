import { describe, it, expect, beforeAll } from 'vitest';
import type { GameData } from '../data-loader';
import { calcKpDetails, type KpDetails } from './kp-calc';
import { loadGameDataSync } from '../../__tests__/load-gamedata';
import type { Karakter } from '../types';

let data: GameData;
beforeAll(() => { data = loadGameDataSync(); });

describe('calcKpDetails (real game data)', () => {
  it('produces finite numbers for every field with the empty character', () => {
    const r = calcKpDetails(data, data.emptyKarakter);
    for (const [k, v] of Object.entries(r)) {
      expect(Number.isFinite(v), `${k} should be finite`).toBe(true);
    }
    // An empty character has spent no KP.
    expect(r.elköltöttKp).toBe(0);
  });

  it('produces a positive budget and non-zero spend for the test character', () => {
    const r: KpDetails = calcKpDetails(data, data.testKarakter);
    for (const [k, v] of Object.entries(r)) {
      expect(Number.isFinite(v), `${k} should be finite`).toBe(true);
    }
    expect(r.összesKp).toBeGreaterThan(0);
    expect(r.elköltöttKp).toBeGreaterThan(0);
  });
});

describe('calcKpDetails - fortély KP szabályok', () => {
  // TSz 3, Int 0, Eml 0 → 150 KP + 60 szekunder KP
  const k = (fortélyok: Karakter['fortélyok']): Karakter => ({
    ...data.emptyKarakter, tsz: 3,
    tulajdonságok: { ...data.emptyKarakter.tulajdonságok, intelligencia: 0, emlékezet: 0 },
    képzettségek: [], fortélyok, HM_TÉ: 0, HM_VÉ: 0, CM: 0,
  });

  it('the egyedi szabad fortély uses the free szabad quota (TSz db)', () => {
    const egyedi = (elem: string) => ({ id: 'egyedi', elem, fok: 1 });
    expect(calcKpDetails(data, k([egyedi('a'), egyedi('b'), egyedi('c')])).kpFortélyok).toBe(0);
    expect(calcKpDetails(data, k([egyedi('a'), egyedi('b'), egyedi('c'), egyedi('d')])).kpFortélyok).toBe(6);
  });

  it('a KP-giving fortély gives the bonus only when not kiérdemelt', () => {
    expect(calcKpDetails(data, k([{ id: 'vakság', fok: 1 }])).specKp).toBe(18);
    expect(calcKpDetails(data, k([{ id: 'vakság', fok: 1, kiérdemelt: true }])).specKp).toBe(0);
  });

  it('Kultúrkör over the free quota costs no KP (it is a szabályhűség error instead)', () => {
    const kk = (elem: string) => ({ id: 'kultúrkör', elem, fok: 1 });
    const r = calcKpDetails(data, k([kk('a'), kk('b'), kk('c')]));
    expect(r.elköltöttKp).toBe(0);
    expect(r.maradékKp).toBe(210);
  });
});
