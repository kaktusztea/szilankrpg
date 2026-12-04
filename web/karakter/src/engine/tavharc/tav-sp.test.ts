import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import { loadGameDataSync } from '../../__tests__/load-gamedata';
import { calcTávSP, getAktívTfDef, getAlkalmatlanInfo } from './tavharc-calc';
import { type Karakter } from '../types';
import { SP_NINCS } from '../data-types';

// Távharci SP (engine_spec §17.6, 2026-10-18): alap + Erőbónusz (hajító: mindig; íj: csak kapcsolva) + Mesterfegyver.
const data = loadGameDataSync();
const alap: Karakter = JSON.parse(readFileSync(resolve(__dirname, '../../../../../data/karakter/test_karakter2.json'), 'utf-8'));
const def = (név: string) => data.tavfegyverek.find(f => f.név === név)!;
const k = (erő: number, mf?: { elem: string; fok: number }) => ({
  ...alap, tulajdonságok: { ...alap.tulajdonságok, erő },
  fortélyok: mf ? [{ id: 'mesterfegyver', elem: mf.elem, fok: mf.fok }] : [],
}) as Karakter;

describe('calcTávSP', () => {
  it('hajítófegyver: Erőbónusz a limitig (Hajítótőr limit 1, Dárda limit 99)', () => {
    expect(calcTávSP(k(3), data, def('Hajítótőr'), 'Hajítótőr')).toEqual(
      { sp: def('Hajítótőr').SP + 1, bónuszok: [{ forrás: 'Erőbónusz', érték: 1 }] });
    expect(calcTávSP(k(3), data, def('Dárda'), 'Dárda').sp).toBe(def('Dárda').SP + 3);
    expect(calcTávSP(k(-1), data, def('Dárda'), 'Dárda').sp).toBe(def('Dárda').SP); // negatív Erő nem von le
  });

  it('íj: az Erőbónusz mindig az SP-ben, a limitig (Hosszú íj limit 3)', () => {
    expect(calcTávSP(k(5), data, def('Hosszú íj'), 'Hosszú íj')).toEqual(
      { sp: def('Hosszú íj').SP + 3, bónuszok: [{ forrás: 'Erőbónusz', érték: 3 }] });
    expect(calcTávSP(k(2), data, def('Hosszú íj'), 'Hosszú íj').sp).toBe(def('Hosszú íj').SP + 2);
  });

  it('nyílpuska: nincs Erőbónusz (limit 0)', () => {
    expect(calcTávSP(k(5), data, def('Nyílpuska'), 'Nyílpuska')).toEqual({ sp: def('Nyílpuska').SP, bónuszok: [] });
  });

  it('Mesterfegyver SP csak a megjelölt távfegyverre', () => {
    const mf = data.konstansok.mesterfegyver_bónuszok.find(b => b.fok === 2)!.SP;
    expect(calcTávSP(k(0, { elem: 'Nyílpuska', fok: 2 }), data, def('Nyílpuska'), 'Nyílpuska').bónuszok)
      .toEqual([{ forrás: 'Mesterfegyver - Nyílpuska', érték: mf }]);
    expect(calcTávSP(k(0, { elem: 'Rövid íj', fok: 2 }), data, def('Nyílpuska'), 'Nyílpuska').bónuszok).toEqual([]);
  });

  it('nem sebző (SP_NINCS) és mágikus: változatlan nyers érték, bontás nélkül', () => {
    expect(calcTávSP(k(5), data, def('Bola'), 'Bola').sp).toBe(SP_NINCS);
    expect(calcTávSP(k(5), data, def('Mágiatáv I'), 'Mágiatáv I')).toEqual({ sp: 0, bónuszok: [] });
  });
});

describe('getAktívTfDef - hajítás alkalmatlan fegyverrel / tárggyal (md/074)', () => {
  const sp = (elem: string, eltolás = 0) => {
    const x = { ...alap, fortélyok: [
      { id: 'alkalmatlan_fegyver_hajítása', elem, fok: 1 }, { id: 'alkalmatlan_tárgyak_hajítása', elem: '', fok: 1 },
    ] } as Karakter;
    return getAktívTfDef(x, { ...x.session, aktív_távfegyver_index: x.távfegyverek.length + eltolás }, data, getAlkalmatlanInfo(x, data))?.SP;
  };

  it('a fegyver elsődleges módjának SP-je - 5', () => {
    for (const név of ['Kard, lovag', 'Kard, hosszú']) {
      expect(sp(név)).toBe(data.fegyverek.find(f => f.név === név)!.módok[0].SP - 5);
    }
  });
  it('alkalmi tárgy és ismeretlen fegyver: -5', () => {
    expect(sp('Kard, lovag', 1)).toBe(-5);
    expect(sp('Nincs ilyen')).toBe(-5);
  });
});
