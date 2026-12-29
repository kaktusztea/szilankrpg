import { describe, it, expect } from 'vitest';
import {
  képzettségPróbaKontextus, képzettségPróbaÁllapot, próbaDobás, próbaKimenet, tulajdonságPróbaKontextus, tulajdonságPróbaÁllapot,
  type KépzettségPróbaVálasztás, type PróbaDobásParam, type TulajdonságPróbaVálasztás,
} from './proba-allapot';
import { loadGameDataSync } from '../../__tests__/load-gamedata';
import type { Karakter, Session } from '../types';

const data = loadGameDataSync();
const kocka = (...értékek: number[]) => () => értékek.shift()!;

const KÉPZETTSÉG: KépzettségPróbaVálasztás = {
  tulajdonság: 'erő', nehézség: 12, ellenpróba: false, kiterjesztések: [], szitMods: {}, multiMods: {}, helyettesítés: null,
  vállalás: 0, összetettDb: 0, ehKézi: null, érzék: null, szitBe: new Set(), fizikaiKépzetlen: false,
};
const TULAJDONSÁG: TulajdonságPróbaVálasztás = {
  bónuszBe: [], nehézség: 5, ellenpróba: false, összetettDb: 0, ehKézi: null, érzék: null, szitBe: new Set(),
};
const karakter = (session: Partial<Session> = {}): Karakter => ({ ...data.testKarakter, session: { ...data.testKarakter.session, ...session } });

/** A skill check of the sample fighter (Erő 3, Mászás 5, Etikett 5). */
function képzettség(kulcs: string, v: Partial<KépzettségPróbaVálasztás> = {}, { szint = 5, képzetlen = false, k = karakter() } = {}) {
  return képzettségPróbaÁllapot(képzettségPróbaKontextus(k, data, kulcs, szint, képzetlen)!, { ...KÉPZETTSÉG, ...v });
}
const tulajdonság = (név: string, v: Partial<TulajdonságPróbaVálasztás> = {}, k = karakter()) =>
  tulajdonságPróbaÁllapot(tulajdonságPróbaKontextus(k, data, név), { ...TULAJDONSÁG, ...v });

describe('képzettségPróbaÁllapot', () => {
  it('bázis = Tulajdonság + szint + módosító; a célszám csak nyílt nehézségnél él', () => {
    expect(képzettség('mászás')).toMatchObject({ bázis: 8, vanCélszám: true, kész: true, lehetetlen: false, biztosSiker: false });
    expect(képzettség('mászás', { módosító: -2 }).bázis).toBe(6);
    expect(képzettség('mászás', { nehézség: -1 })).toMatchObject({ ismeretlen: true, vanCélszám: false, kész: true });
    expect(képzettség('mászás', { ellenpróba: true, nehézség: null })).toMatchObject({ vanCélszám: false, kész: true });
    expect(képzettség('mászás', { nehézség: null }).kész).toBe(false);
    expect(képzettség('mászás', { tulajdonság: null }).kész).toBe(false);
  });

  it('lehetetlen: a legnagyobb dobás sem elég; biztos siker: a legkisebb is', () => {
    expect(képzettség('mászás', { nehézség: 18 }).lehetetlen).toBe(false);
    expect(képzettség('mászás', { nehézség: 21 }).lehetetlen).toBe(true);
    expect(képzettség('mászás', { nehézség: 9 }).biztosSiker).toBe(true);
    expect(képzettség('mászás', { nehézség: 10 }).biztosSiker).toBe(false);
  });

  it('képzetlen próba: -3 a dobásra (ellenpróbánál is), fizikai képzettségnél nincs (md/030_06_01)', () => {
    const képzetlen = { szint: 0, képzetlen: true };
    expect(képzettség('etikett', {}, képzetlen)).toMatchObject({ képzetlenBüntetés: 3, bázis: 0 });
    expect(képzettség('etikett', { nehézség: null, ellenpróba: true }, képzetlen).bázis).toBe(0);
    expect(képzettség('mászás', {}, képzetlen)).toMatchObject({ képzetlenBüntetés: 0, bázis: 3 });
    // The general untrained roll names no skill: the player tells whether it is fizikai.
    expect(képzettség('', {}, képzetlen).képzetlenBüntetés).toBe(3);
    expect(képzettség('', { fizikaiKépzetlen: true }, képzetlen).képzetlenBüntetés).toBe(0);
  });

  it('Vállalás: legfeljebb a képzettség szintje; ismeretlen képzettség: nincs kontextus', () => {
    expect(képzettség('mászás').maxVállalás).toBe(3);
    expect(képzettség('mászás', {}, { szint: 2 }).maxVállalás).toBe(2);
    expect(képzettségPróbaKontextus(karakter(), data, 'nincs_ilyen', 5, false)).toBeNull();
  });

  it('a kézzel állított Előny / Hátrány felülírja a forrásokét', () => {
    const k = karakter({ aktív_státuszok: ['sérült (2)'] });
    const forrásból = képzettség('mászás', {}, { k });
    expect(forrásból.ehSzint).toBe(-2);
    expect(forrásból.ehForrások).toHaveLength(1);
    expect(képzettség('mászás', { ehKézi: 1 }, { k })).toMatchObject({ ehSzint: 1, ehForrásSzint: -2 });
  });
});

describe('tulajdonságPróbaÁllapot', () => {
  it('bázis = érték + bekapcsolt fortély-bónusz + módosító', () => {
    const c = { ...tulajdonságPróbaKontextus(karakter(), data, 'erő'), fortélyBónuszok: [{ érték: 2, leírás: 'a' }, { érték: 4, leírás: 'b' }] };
    expect(tulajdonságPróbaÁllapot(c, TULAJDONSÁG).bázis).toBe(3);
    expect(tulajdonságPróbaÁllapot(c, { ...TULAJDONSÁG, bónuszBe: [true, false], módosító: -1 })).toMatchObject({ bónusz: 2, bázis: 4 });
  });
  it('lehetetlen / biztos siker a k6 határain', () => {
    expect([9, 10].map(nehézség => tulajdonság('erő', { nehézség }).lehetetlen)).toEqual([false, true]);
    expect([4, 5].map(nehézség => tulajdonság('erő', { nehézség }).biztosSiker)).toEqual([true, false]);
  });
  it('túlterhelt Felszerelés: a fizikai Tulajdonság próbája automatikus kudarc, a szellemié nem', () => {
    const k: Karakter = { ...karakter(), felszerelés: { tárgyak: Array.from({ length: 40 }, () => ({ név: 'Láda', méret: 'nagy' })) } };
    expect(tulajdonság('erő', {}, k).tiltásOk).toBe('Automatikus kudarc (felszerelés túlterhelés)');
    expect(tulajdonság('önuralom', {}, k).tiltásOk).toBeNull();
    expect(képzettség('mászás', {}, { k }).tiltásOk).toBe('Automatikus kudarc (felszerelés túlterhelés)');
  });
});

describe('próbaKimenet: a tiltás a legerősebb', () => {
  it.each([
    [{ tiltásOk: 'ok', lehetetlen: true, biztosSiker: true }, 'tiltott'],
    [{ tiltásOk: null, lehetetlen: true, biztosSiker: false }, 'lehetetlen'],
    [{ tiltásOk: null, lehetetlen: false, biztosSiker: true }, 'biztos_siker'],
    [{ tiltásOk: null, lehetetlen: false, biztosSiker: false }, 'dobás'],
  ])('%o → %s', (állapot, kimenet) => expect(próbaKimenet(állapot)).toBe(kimenet));
});

describe('próbaDobás', () => {
  const alap: PróbaDobásParam = {
    bázis: 8, ehSzint: 0, kocka: 10, célszám: 12, csakÖsszeg: false, összetettDb: 0, másodlagosLevonás: 3, kiemeltKülönbség: 6,
    vállalás: 0, vállalásKocka: 6,
  };

  it('siker a célszám elérésekor, felirattal', () => {
    expect(próbaDobás(alap, kocka(4))).toMatchObject({ összeg: 12, siker: true, felirat: 'Siker', összetett: null, vállalás: null });
    expect(próbaDobás(alap, kocka(3))).toMatchObject({ összeg: 11, siker: false, felirat: 'Sikertelen' });
    expect(próbaDobás(alap, kocka(10)).felirat).toBe('⚜️ Kiemelt siker');
  });
  it('ellenpróba / rejtett nehézség: csak az összeg', () => {
    expect(próbaDobás({ ...alap, célszám: null }, kocka(4))).toMatchObject({ összeg: 12, siker: null, felirat: null });
    expect(próbaDobás({ ...alap, csakÖsszeg: true }, kocka(4))).toMatchObject({ összeg: 12, siker: null, felirat: null });
  });
  it('Előny: két kocka, a nagyobb számít', () => {
    expect(próbaDobás({ ...alap, ehSzint: 1 }, kocka(2, 7))).toMatchObject({ dobás: { rolls: [2, 7], eredmény: 7 }, összeg: 15 });
  });
  it('összetett próba: minden célszámhoz külön dobás, a siker az egészé', () => {
    const r = próbaDobás({ ...alap, összetettDb: 2 }, kocka(4, 1, 1));
    expect(r.összetett).not.toBeNull();
    expect(r).toMatchObject({ siker: r.összetett!.összSiker, felirat: null });
  });
  it('Vállalás: a próba kockái után dobott k6 legfeljebb a vállalás értékéig Kritikus hiba', () => {
    expect(próbaDobás({ ...alap, vállalás: 2 }, kocka(4, 2)).vállalás).toEqual({ k6: 2, kritikusHiba: true });
    expect(próbaDobás({ ...alap, vállalás: 2 }, kocka(4, 3)).vállalás).toEqual({ k6: 3, kritikusHiba: false });
  });
});
