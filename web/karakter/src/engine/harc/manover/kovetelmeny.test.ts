import { describe, it, expect } from 'vitest';
import {
  követelményTeljesül, követelményÁllapot, helyzetKövetelményHiány, követelményJelölés, követelményCimke, type AktívFegyverInfo,
} from '.';
import type { ManoverKövetelmény } from '../../data-types';
import type { Karakter, Session } from '../../types';
import type { GameData } from '../../data-loader';
import { loadGameDataSync } from '../../../__tests__/load-gamedata';

const data = loadGameDataSync();

const karakter = {
  képzettségek: [
    { id: 'harcmodor', elem: 'kardvívás', szint: 6 },
    { id: 'harcmodor', elem: 'közelharc', szint: 3 },
    { id: 'harcmodor', elem: 'lándzsavívás', szint: 2 },
  ],
  fortélyok: [{ id: 'mesterfegyver', fok: 1, elem: ''}],
} as unknown as Karakter;

const sessionWith = (helyzetek: string[]) => ({ aktív_helyzetek: helyzetek } as unknown as Session);

describe('követelményTeljesül', () => {
  it('"Harcmodor" = az aktuálisan HASZNÁLT harcmodor szintje (md/066_03); aktív fegyver nélkül manuális', () => {
    const köv: ManoverKövetelmény = { erősség: 'normál', típus: 'képzettség', név: 'harcmodor', érték: 5 };
    const kard = { kategória: 'kardvívó', sebzésMódja: 'vágó-egyenes', harcmodorSzint: 6 };
    const lándzsa = { kategória: 'lándzsavívó', sebzésMódja: 'szúró', harcmodorSzint: 2 };
    expect(követelményTeljesül(köv, karakter, data, undefined, kard)).toBe(true);
    expect(követelményTeljesül(köv, karakter, data, undefined, lándzsa)).toBe(false);
    expect(követelményTeljesül(köv, karakter, data)).toBeNull();
  });
  it('konkrét képzettség szint alatt → false', () => {
    const köv: ManoverKövetelmény = { erősség: 'normál', típus: 'képzettség', név: 'harcmodor/lándzsavívás', érték: 6 };
    expect(követelményTeljesül(köv, karakter, data)).toBe(false);
  });
  it('fortély fok teljesül', () => {
    const köv: ManoverKövetelmény = { erősség: 'normál', típus: 'fortély', név: 'mesterfegyver', érték: 1 };
    expect(követelményTeljesül(köv, karakter, data)).toBe(true);
  });
  it('hiányzó fortély → false', () => {
    const köv: ManoverKövetelmény = { erősség: 'normál', típus: 'fortély', név: 'pajzshasználat', érték: 2 };
    expect(követelményTeljesül(köv, karakter, data)).toBe(false);
  });
  it('informatív (egyéb) → null (nem gépi)', () => {
    const köv: ManoverKövetelmény = { erősség: 'erős', típus: 'egyéb', leírás: 'Fegyverelőny' };
    expect(követelményTeljesül(köv, karakter, data)).toBeNull();
  });

  describe('fegyver_sebzéstípus (jelleg kezdőbetű → S/V/Z)', () => {
    const kövV: ManoverKövetelmény = { erősség: 'erős', típus: 'fegyver_sebzéstípus', érték: 'V' };
    it('vágó-egyenes jelleg teljesíti a V követelményt (bug: korábban false volt)', () => {
      const af = { kategória: 'kardvívó', sebzésMódja: 'vágó-egyenes', harcmodorSzint: 0 };
      expect(követelményTeljesül(kövV, karakter, data, undefined, af)).toBe(true);
    });
    it('vágó-íves jelleg is V', () => {
      const af = { kategória: 'kardvívó', sebzésMódja: 'vágó-íves', harcmodorSzint: 0 };
      expect(követelményTeljesül(kövV, karakter, data, undefined, af)).toBe(true);
    });
    it('szúró jelleg NEM V', () => {
      const af = { kategória: 'kardvívó', sebzésMódja: 'szúró', harcmodorSzint: 0 };
      expect(követelményTeljesül(kövV, karakter, data, undefined, af)).toBe(false);
    });
    it('szúró jelleg teljesíti az S követelményt', () => {
      const kövS: ManoverKövetelmény = { erősség: 'erős', típus: 'fegyver_sebzéstípus', érték: 'S' };
      const af = { kategória: 'tőrvívó', sebzésMódja: 'szúró', harcmodorSzint: 0 };
      expect(követelményTeljesül(kövS, karakter, data, undefined, af)).toBe(true);
    });
    it('zúzó jelleg teljesíti a Z követelményt', () => {
      const kövZ: ManoverKövetelmény = { erősség: 'erős', típus: 'fegyver_sebzéstípus', érték: 'Z' };
      const af = { kategória: 'romboló', sebzésMódja: 'zúzó', harcmodorSzint: 0 };
      expect(követelményTeljesül(kövZ, karakter, data, undefined, af)).toBe(true);
    });
    it('nincs aktív fegyver → null (manuális)', () => {
      expect(követelményTeljesül(kövV, karakter, data, undefined, null)).toBeNull();
    });
  });
});

describe('követelményÁllapot (gépi hiányok)', () => {
  it('minden gépi teljesül → nincs hiány', () => {
    const k: ManoverKövetelmény[] = [{ erősség: 'normál', típus: 'képzettség', név: 'harcmodor/kardvívás', érték: 6 }];
    expect(követelményÁllapot(k, karakter, data)).toMatchObject({ erősHiány: false, normálHiány: false });
  });
  it('gépi Normál hiány', () => {
    const k: ManoverKövetelmény[] = [{ erősség: 'normál', típus: 'képzettség', név: 'harcmodor/lándzsavívás', érték: 6 }];
    expect(követelményÁllapot(k, karakter, data)).toMatchObject({ erősHiány: false, normálHiány: true });
  });
  it('gépi Erős hiány', () => {
    const k: ManoverKövetelmény[] = [{ erősség: 'erős', típus: 'fortély', név: 'pajzshasználat', érték: 2 }];
    expect(követelményÁllapot(k, karakter, data)).toMatchObject({ erősHiány: true, normálHiány: false });
  });
  it('informatív követelmény nem befolyásol (null)', () => {
    const k: ManoverKövetelmény[] = [{ erősség: 'erős', típus: 'egyéb', leírás: 'Fegyverelőny' }];
    expect(követelményÁllapot(k, karakter, data)).toMatchObject({ erősHiány: false, normálHiány: false });
  });
});

describe('követelményÁllapot (kezdő döntés, hiány-gombok)', () => {
  const kardOk: ManoverKövetelmény = { erősség: 'normál', típus: 'képzettség', név: 'harcmodor/kardvívás', érték: 6 };
  const lándzsaHiány: ManoverKövetelmény = { erősség: 'normál', típus: 'képzettség', név: 'harcmodor/lándzsavívás', érték: 6 };
  const pajzsHiány: ManoverKövetelmény = { erősség: 'erős', típus: 'fortély', név: 'pajzshasználat', érték: 2 };
  const info: ManoverKövetelmény = { erősség: 'erős', típus: 'egyéb', leírás: 'Fegyverelőny' };
  it('minden gépi teljesül → "mind" (nincs KM-döntés), nincs hiány-gomb', () => {
    expect(követelményÁllapot([kardOk], karakter, data)).toMatchObject({ kezdőDöntés: 'mind', vanNormál: false, vanErős: false, teljesülések: [true] });
  });
  it('gépi Erős hiány → "erős" (auto-kudarc)', () => {
    expect(követelményÁllapot([kardOk, pajzsHiány], karakter, data).kezdőDöntés).toBe('erős');
  });
  it('informatív (?) sor → "pending", Erős hiány gomb kell', () => {
    expect(követelményÁllapot([kardOk, info], karakter, data)).toMatchObject({ kezdőDöntés: 'pending', vanErős: true, vanNormál: false, teljesülések: [true, null] });
  });
  it('gépi Normál hiány → "pending" + Normál hiány gomb', () => {
    expect(követelményÁllapot([lándzsaHiány], karakter, data)).toMatchObject({ kezdőDöntés: 'pending', vanNormál: true, normálHiány: true });
  });
  it('nincs követelmény → "pending" (a popup ilyenkor nem mutat 0. lépést)', () => {
    expect(követelményÁllapot([], karakter, data).kezdőDöntés).toBe('pending');
  });
  it('a HASZNÁLT harcmodor szintje dönt; aktív fegyver nélkül a KM jelölheti a hiányt (null → hiány-gomb)', () => {
    const köv: ManoverKövetelmény = { erősség: 'erős', típus: 'képzettség', név: 'harcmodor', érték: 3 };
    const af = (harcmodorSzint: number) => ({ kategória: 'kard', sebzésMódja: 'szúró', harcmodorSzint });
    expect(követelményÁllapot([köv], karakter, data, undefined, af(2)).kezdőDöntés).toBe('erős');
    expect(követelményÁllapot([köv], karakter, data, undefined, af(3)).kezdőDöntés).toBe('mind');
    expect(követelményÁllapot([köv], karakter, data, undefined, null)).toMatchObject({ kezdőDöntés: 'pending', vanErős: true });
  });
});

describe('vagy + bármely_mód (Precíz támadás - pontra: Szúró / ostor)', () => {
  const köv: ManoverKövetelmény = { erősség: 'erős', típus: 'vagy', feltételek: [
    { típus: 'fegyver_sebzéstípus', érték: 'S', bármely_mód: true }, { típus: 'fegyver_kategória', érték: 'ostorharc' }] };
  const af = (kategória: string, ...sebzésMódok: string[]) => ({ kategória, sebzésMódja: sebzésMódok[0], sebzésMódok, harcmodorSzint: 0 });
  const t = (a: ReturnType<typeof af> | null) => követelményTeljesül(köv, {} as Karakter, {} as GameData, undefined, a);
  it('szúró másodlagos móddal, ostor, egyik sem, nincs fegyver', () => {
    expect([t(af('kardvívó', 'vágó-egyenes', 'szúró')), t(af('ostorharc', 'zúzó')), t(af('romboló', 'zúzó')), t(null)])
      .toEqual([true, true, false, null]);
  });
  it('bármely_mód nélkül csak az elsődleges mód számít', () => {
    const k: ManoverKövetelmény = { erősség: 'erős', típus: 'fegyver_sebzéstípus', érték: 'S' };
    expect(követelményTeljesül(k, {} as Karakter, {} as GameData, undefined, af('kardvívó', 'vágó-egyenes', 'szúró'))).toBe(false);
  });
});

describe('fegyver_kategória: a kézben lévő fegyver kategóriája', () => {
  const köv: ManoverKövetelmény = { erősség: 'erős', típus: 'fegyver_kategória', érték: 'kardvívó' };
  const kard: AktívFegyverInfo = { kategória: 'kardvívó', sebzésMódja: 'vágó-egyenes', harcmodorSzint: 0 };
  const buzogány: AktívFegyverInfo = { kategória: 'romboló', sebzésMódja: 'zúzó', harcmodorSzint: 0 };
  it('egyezik / eltér / nincs fegyver', () => {
    expect([kard, buzogány, null].map(f => követelményTeljesül(köv, karakter, data, undefined, f))).toEqual([true, false, null]);
  });
  it('rossz fegyver: Erős hiány', () => {
    expect(követelményÁllapot([köv], karakter, data, undefined, buzogány)).toMatchObject({ erősHiány: true, normálHiány: false });
    expect(követelményÁllapot([köv], karakter, data, undefined, kard)).toMatchObject({ erősHiány: false, normálHiány: false });
  });
});

describe('követelményTeljesül - harci_helyzet típus', () => {
  const orvKöv: ManoverKövetelmény = { erősség: 'erős', típus: 'harci_helyzet', kire: 'alkalmazó', érték: ['orvtámadás'] };
  const orvVagyKöv: ManoverKövetelmény = { erősség: 'erős', típus: 'harci_helyzet', kire: 'alkalmazó', érték: ['orvtámadás', 'hátulról'] };
  const nincsKöv: ManoverKövetelmény = { erősség: 'erős', típus: 'harci_helyzet', kire: 'alkalmazó', érték: ['belharci_helyzet'], nincs: true };
  const célKöv: ManoverKövetelmény = { erősség: 'erős', típus: 'harci_helyzet', kire: 'cél', érték: ['földön_fekve'] };
  const egyébKöv: ManoverKövetelmény = { erősség: 'erős', típus: 'egyéb', leírás: 'Orvtámadás harci helyzet' };

  it('aktív helyzet → true, bármelyik a listából elég', () => {
    expect(követelményTeljesül(orvKöv, karakter, data, sessionWith(['Orvtámadás']))).toBe(true);
    expect(követelményTeljesül(orvVagyKöv, karakter, data, sessionWith(['Hátulról támadás']))).toBe(true);
  });
  it('nincs a helyzet → false', () => {
    expect(követelményTeljesül(orvKöv, karakter, data, sessionWith(['Meglepetés']))).toBe(false);
  });
  it('nincs: true → tagadás', () => {
    expect(követelményTeljesül(nincsKöv, karakter, data, sessionWith([]))).toBe(true);
    expect(követelményTeljesül(nincsKöv, karakter, data, sessionWith(['Belharci helyzet']))).toBe(false);
  });
  it('kire: cél → az ellenfél sessionje; nélküle null', () => {
    expect(követelményTeljesül(célKöv, karakter, data, sessionWith([]), undefined, sessionWith(['Földön fekve']))).toBe(true);
    expect(követelményTeljesül(célKöv, karakter, data, sessionWith(['Földön fekve']))).toBeNull();
  });
  it('session nélkül null; egyéb típusnál nincs szövegillesztés', () => {
    expect(követelményTeljesül(orvKöv, karakter, data)).toBeNull();
    expect(követelményTeljesül(egyébKöv, karakter, data, sessionWith(['Orvtámadás']))).toBeNull();
  });
  it('követelményÁllapot / helyzetKövetelményHiány: Erős hiány', () => {
    expect(követelményÁllapot([orvKöv], karakter, data, sessionWith([]))).toMatchObject({ erősHiány: true, normálHiány: false });
    expect(követelményÁllapot([orvKöv], karakter, data, sessionWith(['Orvtámadás']))).toMatchObject({ erősHiány: false });
    expect(helyzetKövetelményHiány([egyébKöv, { ...orvKöv, leírás: 'X' }], karakter, data, sessionWith([]))).toBe('X');
    expect(helyzetKövetelményHiány([orvKöv], karakter, data, sessionWith(['Orvtámadás']))).toBeNull();
  });
});

describe('követelményJelölés', () => {
  it('gépi eredmény mindig nyer (döntéstől függetlenül)', () => {
    expect(követelményJelölés(true, 'erős', 'pending')).toBe('✓');
    expect(követelményJelölés(false, 'normál', 'mind')).toBe('✗');
  });
  it('null + pending → ?', () => {
    expect(követelményJelölés(null, 'erős', 'pending')).toBe('?');
  });
  it('null + "mind" döntés → ✓', () => {
    expect(követelményJelölés(null, 'erős', 'mind')).toBe('✓');
    expect(követelményJelölés(null, 'normál', 'mind')).toBe('✓');
  });
  it('null + "erős" hiány → az Erős sor ✗, a Normál sor ✓', () => {
    expect(követelményJelölés(null, 'erős', 'erős')).toBe('✗');
    expect(követelményJelölés(null, 'normál', 'erős')).toBe('✓');
  });
  it('null + "normál" hiány → a Normál sor ✗, az Erős sor ✓', () => {
    expect(követelményJelölés(null, 'normál', 'normál')).toBe('✗');
    expect(követelményJelölés(null, 'erős', 'normál')).toBe('✓');
  });
});

describe('követelményCimke', () => {
  it('fegyver_kategória → "<kulcs> harcmodor"', () => {
    expect(követelményCimke({ erősség: 'erős', típus: 'fegyver_kategória', érték: 'kardvívó' }, data)).toBe('kardvívó harcmodor');
  });
  it('fegyver_sebzéstípus → "<Név>fegyver"', () => {
    expect(követelményCimke({ erősség: 'erős', típus: 'fegyver_sebzéstípus', érték: 'V' }, data)).toBe('Vágófegyver');
    expect(követelményCimke({ erősség: 'erős', típus: 'fegyver_sebzéstípus', érték: 'Z' }, data)).toBe('Zúzófegyver');
    expect(követelményCimke({ erősség: 'erős', típus: 'fegyver_sebzéstípus', érték: 'V', bármely_mód: true }, data)).toBe('Vágó aktor');
  });
  it('képzettség / fortély → displayed name (not the id) + szint / fok', () => {
    expect(követelményCimke({ erősség: 'normál', típus: 'képzettség', név: 'harcmodor/kardvívás', érték: 6 }, data)).toBe('Kardvívás 6.szint');
    expect(követelményCimke({ erősség: 'normál', típus: 'képzettség', név: 'harcmodor', érték: 5 }, data)).toBe('Harcmodor 5.szint');
    expect(követelményCimke({ erősség: 'normál', típus: 'fortély', név: 'lovas_harc', érték: 2 }, data)).toBe('Lovas harc 2.fok');
  });
});

it('követelményCimke: every requirement of the manőverek has a readable label (no raw id)', () => {
  const cimkék = data.manoverek.flatMap(m => m.követelmények.map(k => követelményCimke(k, data)));
  expect(cimkék.filter(c => !c.trim() || /_|undefined/.test(c))).toEqual([]);
  expect(cimkék).toContain('Közelharc harcmodor kötelező, Belharcos fegyver extra kell');
});
