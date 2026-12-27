import { describe, it, expect } from 'vitest';
import { aktívTávfegyverÉrtékek, távfegyverStatok, választhatóTávfegyverek } from './tavfegyver-ertekek';
import { loadGameDataSync } from '../../__tests__/load-gamedata';
import type { Karakter, Session } from '../types';

const data = loadGameDataSync();
const alap = data.testKarakter;
/** The sample fighter (Íjászat 5, Mesterfegyver: Rövid íj 1) with these ranged weapons, the first one active. */
function karakter(alapok: string[], patch: Partial<Karakter> = {}): Karakter {
  return { ...alap, távfegyverek: alapok.map((név, i) => ({ id: `t${i}`, alap: név, idea: 0 })), session: { ...alap.session, aktív_távfegyver: 't0' }, ...patch };
}
const statok = (k: Karakter, index = 0) => távfegyverStatok(k, k.session, data, index);

describe('távfegyverStatok (kártya, választó)', () => {
  it('a Mesterfegyver a CÉ-be és az SP-be is beszámít', () => {
    const k = karakter(['Rövid íj']);
    const nélküle = { ...k, fortélyok: k.fortélyok.filter(f => f.elem !== 'Rövid íj') };
    expect(statok(k)).toMatchObject({ mfFok: 1, mfHiány: null, isMágikus: false });
    expect(statok(nélküle).mfFok).toBe(0);
    expect([statok(k).cé - statok(nélküle).cé, Number(statok(k).sp) - Number(statok(nélküle).sp)]).toEqual([1, 1]);
  });
  it('sebzés nélküli fegyver: SP "-"; mágikus: nincs támadásszám', () => {
    expect(statok(karakter(['Bola'])).sp).toBe('-');
    expect(statok(karakter(['Mágiatáv I']))).toMatchObject({ isMágikus: true, támadás: '-' });
    expect(statok(karakter(['Rövid íj'])).támadás).toMatch(/^\d+x$/);
  });
});

describe('választhatóTávfegyverek', () => {
  const fortéllyal = (id: string, elem = '') => karakter(['Rövid íj'], { fortélyok: [...alap.fortélyok, { id, elem, fok: 1 }] });
  it('a felvett fegyverek; a hajítható alkalmatlanok zárolva mögöttük', () => {
    expect(választhatóTávfegyverek(karakter(['Rövid íj', 'Dárda']), data).filter(f => !f.locked).map(f => f.alap)).toEqual(['Rövid íj', 'Dárda']);
    const alkalmatlan = választhatóTávfegyverek(fortéllyal('alkalmatlan_fegyver_hajítása', 'Kard, lovag'), data);
    expect(alkalmatlan.filter(f => f.locked).map(f => f.alap)).toContain('Kard, lovag');
    expect(new Set(alkalmatlan.map(f => f.id)).size).toBe(alkalmatlan.length);
  });
});

describe('aktívTávfegyverÉrtékek (Távharc fül)', () => {
  const értékek = (k: Karakter, távolság = 10, session: Partial<Session> = {}) => aktívTávfegyverÉrtékek(k, { ...k.session, ...session }, data, távolság);
  it('ugyanazt a CÉ-t, SP-t és támadásszámot adja, mint a kártya', () => {
    const k = karakter(['Rövid íj']);
    const { cé, extraCÉ, támadás, távSP, mfFok } = értékek(k);
    expect({ cé: cé - extraCÉ, támadás, sp: távSP.sp, mfFok }).toEqual({ cé: statok(k).cé, támadás: statok(k).támadás, sp: statok(k).sp, mfFok: 1 });
  });
  it('Cella = távolság / Osztó, felfelé', () => {
    const k = karakter(['Rövid íj']);
    const { osztó } = értékek(k).bontás;
    expect([osztó, osztó + 1].map(m => értékek(k, m).cella)).toEqual([1, 2]);
  });
  it('nincs aktív távfegyver: nincs def, Idea, Mesterfegyver', () => {
    expect(értékek(karakter([]), 10, { aktív_távfegyver: '' })).toMatchObject({ def: undefined, idea: 0, mfFok: 0 });
  });
});
