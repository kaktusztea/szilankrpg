import { describe, it, expect } from 'vitest';
import { fegyverviszonyBeállít, helyzetFelvéve, státuszFogásSzinkron, lekerülők, lekerülőkLe, sessionFegyverviszony } from './helyzet-helpers';
import { loadGameDataSync } from '../../__tests__/load-gamedata';
import type { Session } from '../types';

describe('helyzetFelvéve (helyzet switched on from the picker)', () => {
  const data = loadGameDataSync();
  const alap = data.testKarakter.session;
  const s = (patch: Partial<Session>): Session => ({ ...alap, aktív_helyzetek: [], aktív_taktikák: [], ...patch });

  it('adds the helyzet and drops the helyzetek it excludes (kizár_helyzetek: id → név)', () => {
    const ki = helyzetFelvéve(s({ aktív_helyzetek: ['Meglepetés', 'Belharci helyzet'] }), 'Orvtámadás', data);
    expect(ki.aktív_helyzetek).toEqual(['Belharci helyzet', 'Orvtámadás']);
  });
  it('tiltja_taktikákat clears the taktikák, otherwise they stay', () => {
    const taktikák = [{ név: 'Roham' }];
    expect(helyzetFelvéve(s({ aktív_taktikák: taktikák }), 'Orvtámadás', data).aktív_taktikák).toEqual([]);
    expect(helyzetFelvéve(s({ aktív_taktikák: taktikák }), 'Belharci helyzet', data).aktív_taktikák).toBe(taktikák);
  });
  it('a forbidden fegyverfogás falls back to egyfegyveres (Lovas harc: no kétkezes)', () => {
    const ki = helyzetFelvéve(s({ fegyverfogás: 'kétkezes', kétkezes_harc: true, aktív_pajzs: true, aktív_fegyver_bal_index: 1 }), 'Lovas harc', data);
    expect(ki).toMatchObject({ fegyverfogás: 'egyfegyveres', kétkezes_harc: false, aktív_pajzs: false, aktív_fegyver_bal_index: -1 });
    expect(helyzetFelvéve(s({ fegyverfogás: 'egyfegyveres', aktív_pajzs: true }), 'Lovas harc', data).aktív_pajzs).toBe(true);
  });
});

describe('státuszFogásSzinkron (Kéz (1): csak egyfegyveres fogás)', () => {
  const data = loadGameDataSync();
  const s = (patch: Partial<Session>): Session => ({ ...data.testKarakter.session, ...patch });
  const kétkezes = { fegyverfogás: 'kétkezes', kétkezes_harc: true, aktív_pajzs: false, aktív_fegyver_bal_index: 1 } as const;
  it('Kéz (1) → egyfegyveres, bal kéz / pajzs ürül', () => {
    expect(státuszFogásSzinkron(s({ ...kétkezes, aktív_státuszok: ['kéz (1)'] }), data))
      .toMatchObject({ fegyverfogás: 'egyfegyveres', kétkezes_harc: false, aktív_pajzs: false, aktív_fegyver_bal_index: -1 });
  });
  it('tiltó státusz nélkül / már egyfegyveresen: ugyanaz a session', () => {
    const a = s({ ...kétkezes, aktív_státuszok: ['láb (1)'] });
    expect(státuszFogásSzinkron(a, data)).toBe(a);
    const b = s({ fegyverfogás: 'egyfegyveres', kétkezes_harc: false, aktív_pajzs: false, aktív_fegyver_bal_index: -1, aktív_státuszok: ['kéz (1)'] });
    expect(státuszFogásSzinkron(b, data)).toBe(b);
  });
});

describe('Fegyverviszony (Harc fül gomb / Harci helyzet választó)', () => {
  const data = loadGameDataSync();
  const s = { ...data.testKarakter.session, aktív_helyzetek: ['Magasabbról'] } as Session;
  it('pontosan egy a háromból; Fegyverazonosság = egyik helyzet sincs; a többi helyzet marad', () => {
    expect(sessionFegyverviszony(s, data)).toBe('fegyverazonosság');
    const e = fegyverviszonyBeállít(s, 'fegyverelőny', data);
    expect([sessionFegyverviszony(e, data), e.aktív_helyzetek]).toEqual(['fegyverelőny', ['Magasabbról', 'Fegyverelőny']]);
    const h = fegyverviszonyBeállít(e, 'fegyverhátrány', data);
    expect(h.aktív_helyzetek).toEqual(['Magasabbról', 'Fegyverhátrány']);
    expect(fegyverviszonyBeállít(h, 'fegyverazonosság', data).aktív_helyzetek).toEqual(['Magasabbról']);
  });
});

describe('lekerülők (yaml `lekerül`: off after an action of the owner)', () => {
  const data = loadGameDataSync();
  const s = { ...data.testKarakter.session, aktív_helyzetek: ['Orvtámadás', 'Magasabbról'], aktív_státuszok: ['eszmélet (1)'] };
  it('Orvtámadás: támadás és manőver után, más nem', () => {
    expect(lekerülők(s, data, 'manőver')).toEqual({ helyzetek: ['Orvtámadás'], státuszok: [] });
    expect(lekerülőkLe(s, data, 'támadás').aktív_helyzetek).toEqual(['Magasabbról']);
  });
  it('státusz is (id a session-bejegyzésből)', () => {
    const d = { ...data, statuszok: data.statuszok.map(x => x.id === 'eszmélet' ? { ...x, lekerül: ['támadás' as const] } : x) };
    expect(lekerülők(s, d, 'támadás').státuszok).toEqual(['eszmélet (1)']);
    const csakStátusz = { ...s, aktív_helyzetek: ['Magasabbról'] };
    expect(lekerülőkLe(csakStátusz, d, 'manőver')).toBe(csakStátusz);
  });
});
