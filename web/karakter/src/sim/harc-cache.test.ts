import { describe, it, expect } from 'vitest';
import { loadGameDataSync } from '../__tests__/load-gamedata';
import { harcFejlécÉrtékek as számol, fortélyCélérték as célSzámol } from '../engine/harc/harc-fejlec-calc';
import { harcFejlécÉrtékek, fortélyCélérték } from './harc-cache';

const data = loadGameDataSync();
const k = data.testKarakter;

describe('sim harc-cache', () => {
  it('azonos karakter + session: ugyanaz az objektum, az eredmény egyezik a számolttal', () => {
    const a = harcFejlécÉrtékek(data, k);
    expect(harcFejlécÉrtékek(data, k)).toBe(a);
    const b = számol(data, k);
    expect([a.ké, a.aktívTÉ, a.aktívVÉ, a.aktívSP, a.téLevonás]).toEqual([b.ké, b.aktívTÉ, b.aktívVÉ, b.aktívSP, b.téLevonás]);
  });
  it('új session (spread): újraszámol', () => {
    const s = { ...k.session, vé_csökkenés: k.session.vé_csökkenés + 5 };
    const b = harcFejlécÉrtékek(data, k, s);
    expect(b).not.toBe(harcFejlécÉrtékek(data, k));
    expect(b.aktívVÉ).toEqual(számol(data, k, s).aktívVÉ);
  });
  it('sebCount megadva: nincs tárolás', () => {
    expect(harcFejlécÉrtékek(data, k, k.session, 0)).not.toBe(harcFejlécÉrtékek(data, k, k.session, 0));
  });
  it('fortélyCélérték célonként tárol', () => {
    expect(fortélyCélérték(data, k, 'vé_regeneráció')).toBe(célSzámol(data, k, 'vé_regeneráció'));
    expect(fortélyCélérték(data, k, 'seb_fp_csere')).toBe(célSzámol(data, k, 'seb_fp_csere'));
  });
});
