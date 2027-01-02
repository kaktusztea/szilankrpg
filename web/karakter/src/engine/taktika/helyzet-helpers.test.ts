import { describe, it, expect } from 'vitest';
import {
  fegyverviszonyBeállít, getHelyzetInfoText, getTiltásWarnings, helyzetFelvéve, isHelyzetAvailable, lekerülők, lekerülőkLe,
  sessionFegyverviszony, státuszFogásSzinkron,
} from './helyzet-helpers';
import { helyzetDef } from '../lookup';
import { loadGameDataSync } from '../../__tests__/load-gamedata';
import { tiltók } from '../harc/combat-roll-info';
import type { Session } from '../types';

describe('helyzetFelvéve (helyzet switched on from the picker)', () => {
  const data = loadGameDataSync();
  const alap = data.testKarakter.session;
  const s = (patch: Partial<Session>): Session => ({ ...alap, aktív_helyzetek: [], aktív_taktikák: [], ...patch });

  it('adds the helyzet and drops the helyzetek it excludes (kizár_helyzetek: id → név)', () => {
    const ki = helyzetFelvéve(s({ aktív_helyzetek: ['Meglepetés', 'Belharci helyzet'] }), 'Orvtámadás', data, []);
    expect(ki.aktív_helyzetek).toEqual(['Belharci helyzet', 'Orvtámadás']);
  });
  it('an already active one stays single, its rival goes off (pajzsba akadás: Blokkolt)', () => {
    const ki = helyzetFelvéve(s({ aktív_helyzetek: ['Blokkolt - közepesen', 'Blokkolt - erősen'] }), 'Blokkolt - erősen', data, []);
    expect(ki.aktív_helyzetek).toEqual(['Blokkolt - erősen']);
  });
  it('tiltja_taktikákat clears the taktikák, otherwise they stay', () => {
    const taktikák = [{ név: 'Roham' }];
    expect(helyzetFelvéve(s({ aktív_taktikák: taktikák }), 'Orvtámadás', data, []).aktív_taktikák).toEqual([]);
    expect(helyzetFelvéve(s({ aktív_taktikák: taktikák }), 'Belharci helyzet', data, []).aktív_taktikák).toBe(taktikák);
  });
  it('a forbidden fegyverfogás falls back to egyfegyveres (Lovas harc: no kétkezes)', () => {
    const ki = helyzetFelvéve(s({ fegyverfogás: 'kétkezes', aktív_fegyver_bal: 'tőr_1' }), 'Lovas harc', data, []);
    expect(ki).toMatchObject({ fegyverfogás: 'egyfegyveres', aktív_fegyver_bal: '' });
  });
  it('Fegyver lánccsapdában: the weapon in hand is captured - only that one is banned', () => {
    const k = data.testKarakter;
    const csapdában = helyzetFelvéve(s({ aktív_fegyver: 'kard_lovag_1' }), 'Fegyver lánccsapdában', data, k.fegyverek);
    const tiltás = (aktív_fegyver: string, session = csapdában) => tiltók('té_dobás', { ...session, fegyverfogás: 'egyfegyveres', aktív_fegyver }, k, data)[0]?.forrás;
    expect(['kard_lovag_1', 'tőr_1', 'puszta_kéz'].map(id => tiltás(id))).toEqual(['Fegyver lánccsapdában', undefined, undefined]);
    // Switched on by hand, without the captured weapon: whatever is held.
    expect(tiltás('tőr_1', s({ aktív_helyzetek: ['Fegyver lánccsapdában'] }))).toBe('Fegyver lánccsapdában');
  });
});

describe('státuszFogásSzinkron (Kéz (1): csak egyfegyveres fogás)', () => {
  const data = loadGameDataSync();
  const s = (patch: Partial<Session>): Session => ({ ...data.testKarakter.session, ...patch });
  const kétkezes = { fegyverfogás: 'kétkezes', aktív_fegyver_bal: 'tőr_1' } as const;
  it('Kéz (1) → egyfegyveres, bal kéz / pajzs ürül', () => {
    expect(státuszFogásSzinkron(s({ ...kétkezes, aktív_státuszok: ['kéz (1)'] }), data))
      .toMatchObject({ fegyverfogás: 'egyfegyveres', aktív_fegyver_bal: '' });
  });
  it('tiltó státusz nélkül / már egyfegyveresen: ugyanaz a session', () => {
    const a = s({ ...kétkezes, aktív_státuszok: ['láb (1)'] });
    expect(státuszFogásSzinkron(a, data)).toBe(a);
    const b = s({ fegyverfogás: 'egyfegyveres', aktív_fegyver_bal: '', aktív_státuszok: ['kéz (1)'] });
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

describe('helyzetválasztó', () => {
  const data = loadGameDataSync();
  const k = data.testKarakter;
  const elérhető = (név: string, ...aktív_helyzetek: string[]) => isHelyzetAvailable(helyzetDef(data, név)!, { ...k.session, aktív_helyzetek }, data);

  it('nem választható: rejtett, már aktív, vagy egy aktív helyzet kizárja', () => {
    expect(elérhető('Lovas harc')).toBe(true);
    expect(elérhető('Pusztakezes harc')).toBe(false);
    expect(elérhető('Lovas harc', 'Lovas harc')).toBe(false);
    expect(elérhető('Lovas harc', 'Belharci helyzet')).toBe(false);
    expect(elérhető('Lovas harc', 'Meglepetés')).toBe(true);
  });
  it('figyelmeztetés: Belharcban a nem belharcos fegyver tiltott, a Tőr nem; csak a saját helyzete sorában', () => {
    const session = { ...k.session, aktív_helyzetek: ['Belharci helyzet', 'Meglepetés'] };
    const figyelmeztetés = (helyzet: string, alap: string) =>
      getTiltásWarnings(helyzet, { ...k, fegyverek: [{ ...k.fegyverek[0], alap }] }, { ...session, aktív_fegyver: k.fegyverek[0].id, fegyverfogás: 'egyfegyveres' }, data);
    expect(figyelmeztetés('Belharci helyzet', 'Alabárd')).toEqual(['⚠ Belharcos fegyver extra kell', '⚠ Közelharc harcmodor kötelező']);
    expect(figyelmeztetés('Belharci helyzet', 'Tőr')).toEqual([]);
    expect(figyelmeztetés('Meglepetés', 'Alabárd')).toEqual([]);
  });
  it('infó: a helyzet szövege, utána a fortély nélküli alapeset', () => {
    const def = helyzetDef(data, 'Lovas harc')!;
    const szöveg = getHelyzetInfoText('Lovas harc', data);
    expect(szöveg.startsWith(def.infó ?? '')).toBe(true);
    expect(szöveg).toContain('Alapeset: ');
    expect(getHelyzetInfoText('nincs ilyen', data)).toBe('');
  });
});
