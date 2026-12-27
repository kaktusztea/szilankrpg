import { describe, it, expect } from 'vitest';
import { fegyverMódosítva, fegyverNélkül, mesterfegyverrel, pajzsBénítással } from './karakter-modositok';
import { loadGameDataSync } from '../../__tests__/load-gamedata';
import { pajzsBénítás } from '../../engine/harc/pancel-calc';
import type { Karakter } from '../../engine/types';

const data = loadGameDataSync();
/** Hajnalpenge (Kard, lovag, Mesterfegyver 2) and a Tőr (Mesterfegyver 1). */
const k = data.testKarakter;
const mf = (x: Karakter, elem: string) => x.fortélyok.filter(f => f.id === 'mesterfegyver' && f.elem === elem).map(f => f.fok);

describe('Harcértékek fül karakter-módosítói', () => {
  it('mesterfegyverrel: átírja, felveszi, 0-nál leveszi; a többi fegyveré marad', () => {
    expect([1, 0].map(fok => mf(mesterfegyverrel(k, 'Kard, lovag', fok, data), 'Kard, lovag'))).toEqual([[1], []]);
    const újjal = mesterfegyverrel(k, 'Balta', 3, data);
    expect([mf(újjal, 'Balta'), mf(újjal, 'Tőr')]).toEqual([[3], [1]]);
  });
  it('fegyverMódosítva: csak az adott fegyver változik', () => {
    const r = fegyverMódosítva(k, 1, { név: 'Fog' });
    expect(r.fegyverek.map(f => f.név)).toEqual([k.fegyverek[0].név, 'Fog']);
    expect(r.fegyverek[0]).toBe(k.fegyverek[0]);
  });
  it('fegyverNélkül: a Mesterfegyvere is eltűnik, a kézből is kikerül', () => {
    const kézben = { ...k, session: { ...k.session, aktív_fegyver: k.fegyverek[0].id } };
    const r = fegyverNélkül(kézben, 0, data);
    expect(r.fegyverek.map(f => f.alap)).toEqual(['Tőr']);
    expect([mf(r, 'Kard, lovag'), mf(r, 'Tőr')]).toEqual([[], [1]]);
    expect(r.session.aktív_fegyver).toBe('puszta_kéz');
  });
  it('pajzsBénítással: a beakadt fegyver a Blokkolt helyzetét is hozza, kihúzva elviszi', () => {
    const bénítók = Object.values(data.fegyverExtrák).map(x => x.id).filter(id => pajzsBénítás(data, id));
    expect(bénítók.length).toBeGreaterThanOrEqual(2);
    const tiszta = { ...k, session: { ...k.session, aktív_helyzetek: ['Meglepetés'] } };
    const egyik = pajzsBénítással(tiszta, bénítók[0], data);
    expect(egyik.session.pajzs_bénítás).toBe(bénítók[0]);
    expect(egyik.session.aktív_helyzetek).toEqual(['Meglepetés', expect.stringMatching(/^Blokkolt/)]);
    const másik = pajzsBénítással(egyik, bénítók[1], data);
    expect(másik.session.aktív_helyzetek).toHaveLength(2);
    expect(pajzsBénítással(másik, '', data).session).toEqual({ ...tiszta.session, pajzs_bénítás: undefined });
  });
});
