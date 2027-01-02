import { describe, it, expect } from 'vitest';
import { loadGameDataSync } from '../__tests__/load-gamedata';
import type { Karakter, Session } from '../engine/types';
import type { ModositoTabla } from '../engine/data-types';
import { autoFuttat } from './auto';
import { taktikaHiba } from './beallit';
import { futtat, végrehajt, visszajátszik, type Lépés } from './feloldas';
import { jelenet } from './strategia';
import { stratégiaKombó, type Stratégia } from './szabaly-strategia';
import { táblaVálasztás, type TáblaÁllapot } from './tabla-valasztas';
import { harcos, kezdőVilág, type Világ } from './vilag';

/** What a step refuses and why, and the rarely hit branches - on the sample fighter against himself. */
const data = loadGameDataSync();
const világ = (a: Partial<Session> = {}, b: Partial<Session> = {}): Világ => kezdőVilág({
  seed: 1, kör: 0, környezet: {},
  harcosok: ([['a', 0, a], ['b', 1, b]] as const).map(([id, oldal, patch]) => (
    { id, oldal, karakter: { ...data.testKarakter, session: { ...data.testKarakter.session, ...patch } } })),
}, data);
const lép = (v: Világ, ...lépések: unknown[]) => futtat(v, lépések as Lépés[], data).világ;
const egy = (v: Világ, l: unknown, dobások?: number[]) => végrehajt(v, l as Lépés, 0, data, dobások);

const kezdeményezés = { lépés: 'kezdeményezés' };
/** The round has begun; `első` is the next to attack, `másik` the other one. */
function körben(v = világ()) {
  const kör = lép(v, kezdeményezés);
  const első = kör.harc!.sor[0].ki;
  return { kör, első, másik: első === 'a' ? 'b' : 'a' };
}

describe('támadási sor', () => {
  it('csak a soron következő támadhat, élő ellenfélre', () => {
    const { kör, első, másik } = körben();
    expect(() => lép(kör, { lépés: 'támadás', ki: másik, cél: első })).toThrow(`most "${első}" következik (1. támadás)`);
    expect(() => lép(kör, { lépés: 'támadás', ki: első, cél: első })).toThrow(/önmaga/);
    const holttal = { ...kör, harcosok: kör.harcosok.map(h => (h.id === másik ? { ...h, halott: true } : h)) };
    expect(() => lép(holttal, { lépés: 'támadás', ki: első, cél: másik })).toThrow(`${másik} halott`);
  });
  it('passz: egy támadást visz el; sor nélkül hiba, a sor végén a kör lezárását kéri', () => {
    expect(() => lép(világ(), { lépés: 'passz', ki: 'a' })).toThrow(/nincs támadási sor/);
    let { kör } = körben();
    const hossz = kör.harc!.sor.length;
    kör = lép(kör, { lépés: 'passz', ki: kör.harc!.sor[0].ki });
    expect(kör.harc!.sor).toHaveLength(hossz - 1);
  });
  it('a harcképtelen kimarad a sorból', () => {
    const { kör, első, másik } = körben();
    const holttal = { ...kör, harcosok: kör.harcosok.map(h => (h.id === első ? { ...h, halott: true } : h)) };
    const r = egy(holttal, { lépés: 'passz', ki: másik }).bejegyzés.eredmény as { kimaradt: string[] };
    expect(new Set(r.kimaradt)).toEqual(new Set([első]));
    const mindHalott = { ...kör, harcosok: kör.harcosok.map(h => ({ ...h, halott: true })) };
    expect(() => lép(mindHalott, { lépés: 'passz', ki: első })).toThrow(/elfogytak/);
  });
});

describe('Teljes Védekezés: nincs támadás (md/065_02)', () => {
  const védekező = () => világ({ aktív_taktikák: [{ név: 'Teljes Védekezés' }] });
  it('a támadás hiba', () => expect(() => lép(védekező(), { lépés: 'támadás', ki: 'a', cél: 'b' })).toThrow(/a: Teljes Védekezés: Nem támadsz.* - nem támad/));
  it('a manőver Megakasztása elmarad, a manőver megy tovább', () => {
    const v = lép(világ({}, { aktív_taktikák: [{ név: 'Teljes Védekezés' }] }), { lépés: 'manőver', ki: 'a', cél: 'b', manőver: 'áttörés', követelmény: 'mind' });
    expect(v.harc!.manőver!.fázisok[0]).toBe('M');
    const r = egy(v, { lépés: 'manőver_fázis', eh: 0 });
    expect(r.bejegyzés).toMatchObject({ dobások: [], eredmény: { fázis: 'M', kimenet: 'nem_támad', végeredmény: 'folyamatban' } });
  });
});

describe('Teljes Védekezés: manőver és VÉ csökkentés (md/065_02)', () => {
  it('manőver közül csak a két kibontakozás megy', () => {
    const védekező = világ({ aktív_taktikák: [{ név: 'Teljes Védekezés' }], aktív_helyzetek: ['Belharci helyzet'], aktív_fegyver: 'tőr_1' });
    const próbál = (manőver: string) => lép(védekező, { lépés: 'manőver', ki: 'a', cél: 'b', manőver, követelmény: 'mind' });
    expect(() => próbál('áttörés')).toThrow(/Áttörés nem választható - Tiltja: Teljes Védekezés/);
    expect(próbál('kibontakozás').harc!.manőver!.manőver).toBe('kibontakozás');
    expect(próbál('belharcból_kibontakozás').harc!.manőver!.manőver).toBe('belharcból_kibontakozás');
  });
  /** `a` misses with a k20 of 3 (k20P 0): what is left is the base of the Fegyverviszony. */
  it.each([['Tőr', 'Kard, hosszú', 0, 1], ['Kard, hosszú', 'Kard, hosszú', 1, 1], ['Kard, hosszú', 'Tőr', 2, 1]])(
    '%s a(z) %s ellen: normál %i, Teljes Védekezésben %i', (támadó, védő, normál, védekezve) => {
      const csökkentés = (taktikák: Session['aktív_taktikák']) => {
        const v = világ({}, { aktív_taktikák: taktikák });
        [támadó, védő].forEach((alap, i) => {
          const k = v.harcosok[i].karakter;
          v.harcosok[i].karakter = { ...k, fegyverek: k.fegyverek.map(f => (f.id === k.session.aktív_fegyver ? { ...f, alap } : f)) };
        });
        const r = egy(v, { lépés: 'támadás', ki: 'a', cél: 'b', eh: 0, kézi: -100 }, [3]).bejegyzés.eredmény as { véCsökkentés: { végső: number } };
        return r.véCsökkentés.végső;
      };
      expect([csökkentés([]), csökkentés([{ név: 'Teljes Védekezés' }])]).toEqual([normál, védekezve]);
    });
});

describe('manőver gépi hatásai', () => {
  /** Carried through with sure rolls: hits with +100 TÉ, the Ellenpróba won. */
  function végigvitt(v: Világ, manőver: string) {
    let r = egy(v, { lépés: 'manőver', ki: 'a', cél: 'b', manőver, követelmény: 'mind', mp: 2 });
    while (r.világ.harc?.manőver) {
      const { fázisok, eredmények } = r.világ.harc.manőver;
      const ellenpróba = fázisok[eredmények.indexOf('pending')] === 'E';
      r = egy(r.világ, { lépés: 'manőver_fázis', eh: 0, kézi: ellenpróba ? undefined : 100 }, ellenpróba ? [10] : undefined);
    }
    return r;
  }
  it('Nyaktörés: a cél meghal', () => {
    const r = végigvitt(világ({ aktív_helyzetek: ['Belharci helyzet'], aktív_fegyver: 'tőr_1' }, { aktív_helyzetek: ['Leszorítva - harcol'] }), 'nyaktörés');
    expect(r.bejegyzés.eredmény).toMatchObject({ végeredmény: 'sikeres', gépiHatás: ['b: meghal'] });
    expect([harcos(r.világ, 'a').halott, harcos(r.világ, 'b').halott]).toEqual([undefined, true]);
  });
  it('Feszítés, Leszorítás 2. → kijövetel: a tehetetlen csak kijöhet (-3), egy támadása van rá a körben', () => {
    const helyzetek = (v: Világ) => ['a', 'b'].map(id => harcos(v, id).karakter.session.aktív_helyzetek);
    const leszorítva = világ({ aktív_helyzetek: ['Belharci helyzet', 'Helyhez kötve'], aktív_fegyver: 'tőr_1' },
      { aktív_helyzetek: ['Belharci helyzet', 'Leszorítva - harcol'], aktív_fegyver: 'tőr_1' });
    const lefogva = { ...végigvitt(leszorítva, 'feszítés_leszorítás_2').világ, harc: null };
    expect(helyzetek(lefogva)).toEqual([['Belharci helyzet', 'Helyhez kötve'], ['Belharci helyzet', 'Leszorítva - tehetetlen']]);
    expect(() => lép(lefogva, { lépés: 'támadás', ki: 'b', cél: 'a' })).toThrow('b: Leszorítva - tehetetlen: Csak a Leszorításból kijövetel manőver végezhető - nem támad');
    for (const l of [{ lépés: 'lövés', ki: 'b', cél: 'a', távolság: 1 },
      { lépés: 'területlövés', lövészek: ['b'], célpontok: ['a'], fegyver: 'Rövid íj', távolság: 30 }]) {
      expect(() => lép(lefogva, l)).toThrow('b: Leszorítva - tehetetlen: Csak a Leszorításból kijövetel manőver végezhető - nem lő');
    }

    let kör = lép(lefogva, kezdeményezés);
    expect(kör.harc!.sor.filter(t => t.ki === 'b')).toHaveLength(1);
    while (kör.harc!.sor[0].ki !== 'b') kör = lép(kör, { lépés: 'passz', ki: 'a' });
    const próba = egy(kör, { lépés: 'manőver', ki: 'b', cél: 'a', manőver: 'leszorításból_kijövetel', követelmény: 'mind', mp: 2 });
    expect(próba.bejegyzés.eredmény).toMatchObject({ fázisok: ['E'], szitMod: { aktív: -3 } });
    const kint = egy(próba.világ, { lépés: 'manőver_fázis', kézi: 10 }, [10]).világ;
    expect(helyzetek(kint)).toEqual([['Belharci helyzet'], ['Belharci helyzet']]);

    // The automatic fight passes for him; the holder leaving lets him go.
    const auto = autoFuttat(lefogva, data, { irányítás: { a: 'egyszeru', b: 'egyszeru' }, maxKör: 1 }).napló.map(n => n.lépés);
    expect(auto).toContainEqual({ lépés: 'passz', ki: 'b' });
    const kilép = lép(lefogva, { lépés: 'manőver', ki: 'a', cél: 'b', manőver: 'belharcból_kibontakozás', követelmény: 'mind' }, { lépés: 'manőver_fázis' });
    expect(kilép.harc!.manőver!.eredmények[0]).toBe('nem');  // no Megakasztás from him
    expect(helyzetek(egy(kilép, { lépés: 'manőver_fázis', kézi: 20 }, [10]).világ)).toEqual([[], []]);
  });
  it('Belharcból kibontakozás: a rávetődő Hátulról támadása is megszűnik', () => {
    const v = világ({ aktív_helyzetek: ['Belharci helyzet'], aktív_fegyver: 'tőr_1' }, { aktív_helyzetek: ['Belharci helyzet', 'Hátulról támadás'] });
    const M = lép(v, { lépés: 'manőver', ki: 'a', cél: 'b', manőver: 'belharcból_kibontakozás', követelmény: 'mind' }, { lépés: 'manőver_fázis', eh: 0, kézi: -100 });
    const r = egy(M, { lépés: 'manőver_fázis', kézi: 20 }, [10]);
    expect(harcos(r.világ, 'b').karakter.session.aktív_helyzetek).toEqual([]);
  });
  it('Távoltartás: a cél elveszti a következő támadását; ha nincs több, a KM-re hagyja', () => {
    // Fegyverelőny comes from the weapon lengths: a two-handed sword against a one-handed one.
    function fölényben(): Világ {
      const v = világ({ aktív_fegyver: 'kard_lovag_1', aktív_fegyver_bal: '', fegyverfogás: 'egyfegyveres' });
      const [a, b] = v.harcosok;
      const fegyverek = a.karakter.fegyverek.map(f => (f.id === 'kard_lovag_1' ? { ...f, alap: 'Kard, kétkezes' } : f));
      return { ...v, harcosok: [{ ...a, karakter: { ...a.karakter, fegyverek } }, b] };
    }
    const sorNélkül = végigvitt(fölényben(), 'távoltartás');
    expect(sorNélkül.bejegyzés.eredmény).toMatchObject({ gépiHatás: [expect.stringMatching(/^b: nincs több támadása/)] });

    const kör = lép(fölényben(), { ...kezdeményezés, kézi: { a: 50 } });
    const támadásai = (v: Világ) => v.harc!.sor.filter(t => t.ki === 'b').length;
    const r = végigvitt(kör, 'távoltartás');
    expect(r.bejegyzés.eredmény).toMatchObject({ gépiHatás: ['b: elveszti a következő támadását'] });
    expect(támadásai(r.világ)).toBe(támadásai(kör) - 1);
  });
});

describe('harci helyzet tiltásai (harci_helyzetek.yaml `tiltások`, `letilt`)', () => {
  const ütés = { lépés: 'támadás', ki: 'a', cél: 'b' };
  const egykézben = { fegyverfogás: 'egyfegyveres', aktív_fegyver_bal: '' } as const;
  const leszorítva = { ...egykézben, aktív_helyzetek: ['Belharci helyzet', 'Leszorítva - harcol'] };
  it('leszorítva csak Puszta kézzel harcol, nem lő; az automata harc puszta kézre vált', () => {
    const karddal = világ({ ...leszorítva, aktív_fegyver: 'kard_lovag_1' });
    expect(() => lép(karddal, ütés)).toThrow('a: Leszorítva - harcol: Csak Puszta kézzel harcolhatsz - nem támad');
    expect(() => lép(karddal, { lépés: 'lövés', ki: 'a', cél: 'b', távolság: 1 })).toThrow('a: Leszorítva - harcol: Csak Puszta kézzel harcolhatsz - nem lő');
    expect(() => lép(világ({ ...leszorítva, aktív_fegyver: 'puszta_kéz' }), ütés)).not.toThrow();
    const ellen = { aktív_helyzetek: ['Leszorítva - tehetetlen'] };  // passes, so `a` surely gets his turn
    const auto = autoFuttat(világ({ ...leszorítva, aktív_fegyver: 'kard_lovag_1' }, ellen), data, { irányítás: { a: 'egyszeru', b: 'egyszeru' }, maxKör: 1 });
    expect(auto.napló.map(n => n.lépés)).toContainEqual({ lépés: 'beállít', ki: 'a', mező: 'session.aktív_fegyver', érték: 'puszta_kéz' });
  });
  it('tiltott fegyverrel Végrehajtásos manőver el sem indul; Végrehajtás nélküli igen', () => {
    const próbál = (aktív_fegyver: string, manőver: string) => () => lép(világ({ ...leszorítva, aktív_fegyver }), { lépés: 'manőver', ki: 'a', cél: 'b', manőver, követelmény: 'mind' });
    expect(próbál('tőr_1', 'átdobás_gáncsolás')).toThrow('nem választható - Tiltja: Leszorítva - harcol: Csak Puszta kézzel harcolhatsz');
    expect(próbál('puszta_kéz', 'átdobás_gáncsolás')).not.toThrow();
    expect(próbál('tőr_1', 'leszorításból_kijövetel')).not.toThrow();
  });
  it('az AI-nak felkínált manőverek közt nincs tiltott; a célpont helyzetéhez kötött marad', () => {
    const kínált = (a: Partial<Session>) => jelenet(világ(a), data).harcosok[0].manőverek.map(m => m.id);
    expect(kínált({ aktív_helyzetek: [] })).toContain('mögékerülés');
    expect(kínált({ aktív_helyzetek: ['Helyhez kötve'] })).not.toContain('mögékerülés');
    expect(kínált({ aktív_helyzetek: ['Belharci helyzet'], aktív_fegyver: 'puszta_kéz' })).toContain('feszítés_leszorítás_2');
  });
  it('hátasról kétkezes fegyverrel nem támad', () => {
    const v = világ({ ...egykézben, aktív_helyzetek: ['Lovas harc'], aktív_fegyver: 'kard_lovag_1' });
    expect(() => lép(v, ütés)).not.toThrow();
    const k = v.harcosok[0].karakter;
    v.harcosok[0].karakter = { ...k, fegyverek: k.fegyverek.map(f => (f.id === 'kard_lovag_1' ? { ...f, alap: 'Kard, kétkezes' } : f)) };
    expect(() => lép(v, ütés)).toThrow('a: Lovas harc: Kétkezes kézifegyver hátasról nem forgatható - nem támad');
  });
  it('helyhez kötve / leszorítva nincs Lövéskitérés', () => {
    const lövés = { lépés: 'lövés', ki: 'a', cél: 'b', távolság: 30, kitérés: Object.keys(data.konstansok.lövéskitérés)[0] };
    for (const h of ['Helyhez kötve', 'Leszorítva - harcol', 'Leszorítva - tehetetlen']) {
      expect(() => lép(világ({}, { aktív_helyzetek: [h] }), lövés)).toThrow(`kitérés: a célpont nem tud helyet változtatni (${h})`);
    }
    expect(() => lép(világ(), lövés)).not.toThrow();
  });
  it('manőver követelmények: lovas, lánccsapda, belharcos fegyver', () => {
    const próbál = (manőver: string, a: Partial<Session>, b: Partial<Session> = {}) => () => lép(világ(a, b), { lépés: 'manőver', ki: 'a', cél: 'b', manőver, követelmény: 'mind' });
    const lovas = { aktív_helyzetek: ['Lovas harc'] };
    expect(próbál('lovas_áttörés', {})).toThrow(/nem választható - Hiányzó követelmény: Lovas/);
    expect(próbál('lovas_áttörés', lovas)).not.toThrow();
    expect(próbál('lóhátról_lerántás', {})).toThrow(/nem választható - Hiányzó követelmény: Ellenfél: lovas/);
    expect(próbál('lóhátról_lerántás', {}, lovas)).not.toThrow();
    expect(próbál('lánccsapdából_szabadítás', {})).toThrow(/nem választható - Hiányzó követelmény: Fegyver lánccsapdában/);
    expect(próbál('lánccsapdából_szabadítás', { aktív_helyzetek: ['Fegyver lánccsapdában'] })).not.toThrow();
    const belharc = (aktív_fegyver: string) => ({ ...egykézben, aktív_helyzetek: ['Belharci helyzet'], aktív_fegyver });
    expect(próbál('kéztörés', belharc('kard_lovag_1'))).toThrow(/Erős követelmény gépileg hiányzik/);
    for (const f of ['tőr_1', 'puszta_kéz']) expect(próbál('kéztörés', belharc(f))).not.toThrow();
  });
});

describe('táblaVálasztás', () => {
  const táblák = [
    { kategória: 'talaj', mód: 'single', sorok: [{}, {}] }, { kategória: 'egyéb', mód: 'multi', sorok: [{}, {}, {}] },
  ] as unknown as ModositoTabla[];
  const kezdő: TáblaÁllapot = { single: { talaj: 0 }, multi: { egyéb: [true, false, false] } };
  const választ = (v: Record<string, number | number[]>, üres = false) => táblaVálasztás(táblák, v, kezdő, 'szituációs', üres);

  it('a lépés választása felülírja a kezdőt, a többi marad', () => {
    expect(választ({ talaj: 1 })).toEqual({ single: { talaj: 1 }, multi: kezdő.multi });
    expect(választ({ egyéb: [1, 2] })).toEqual({ single: kezdő.single, multi: { egyéb: [false, true, true] } });
    expect(választ({ egyéb: 2 }).multi).toEqual({ egyéb: [false, false, true] });
    expect(táblaVálasztás(táblák, undefined, kezdő, 'x')).toEqual(kezdő);
  });
  it('hibás választás: megnevezi a mezőt és a lehetőségeket', () => {
    expect(() => választ({ szél: 0 })).toThrow('szituációs: ismeretlen kategória "szél" (talaj, egyéb)');
    expect(() => választ({ talaj: 2 })).toThrow('szituációs.talaj: sorindex 0..1');
    expect(() => választ({ talaj: [0] })).toThrow(/egyválasztós/);
    expect(() => választ({ talaj: -1 })).toThrow(/sorindex/);
    expect(választ({ talaj: -1 }, true).single).toEqual({ talaj: -1 });
  });
});

describe('szituáció: mi kell hozzá', () => {
  const hiba = (l: object) => () => egy(világ(), { lépés: 'szituáció', ki: 'a', ...l });
  it('táblás ághoz sor, tábla nélkülihez nehézség, ellenpróbához ellenfél', () => {
    const étel = { szituáció: 'etelt_kesziteni' };
    expect(hiba(étel)).toThrow(/nehézség kell/);
    expect(hiba({ ...étel, sor: 0 })).toThrow(/nehézség kell/);
    expect(hiba({ ...étel, nehézség: 12 })).not.toThrow();
    expect(hiba({ ...étel, nehézség: 12, ellenfél: { ki: 'b' } })).toThrow(/nem ellenpróba/);
    expect(hiba({ szituáció: 'ki_mozdul_elsonek', ellenfél: { ki: 'b' }, nehézség: 5 })).toThrow(/nincs nehézség/);
  });
  it('ismeretlen módosító, idegen képzettség', () => {
    const lopás = { szituáció: 'lopas_kirablas', ellenfél: { ki: 'b' } };
    expect(hiba({ ...lopás, módosítók: ['nincs ilyen'] })).toThrow(/ismeretlen módosító/);
    expect(hiba({ ...lopás, képzettség: 'harcmodor/kardvívás' })).toThrow(/képzettség csak a "lopás" eleme lehet/);
  });
});

describe('napló és stratégia', () => {
  it('visszajátszik: az eltérő bejegyzést megnevezi', () => {
    const v = világ();
    const { napló } = futtat(v, [kezdeményezés] as Lépés[], data);
    expect(visszajátszik(v, napló, data)).toEqual([]);
    const [eltérés, ...többi] = visszajátszik(v, [{ ...napló[0], eredmény: { más: 1 } }], data);
    expect(többi).toEqual([]);
    expect(eltérés).toMatchObject({ n: 0, várt: { eredmény: { más: 1 } }, kapott: napló[0] });
  });
  it('a szabályok minden összevetése a határon és mellette', () => {
    const v = { ...világ(), kör: 3 };
    const illik = (op: string) => [2, 3, 4].map(n => stratégiaKombó([{ ha: { kör: [op, n] }, akkor: [{ név: 'Kiváró' }] }] as Stratégia, v, 'a', data).length === 1);
    expect(Object.fromEntries(['<', '<=', '=', '!=', '>=', '>'].map(op => [op, illik(op)]))).toEqual({
      '<': [false, false, true], '<=': [false, true, true], '=': [false, true, false],
      '!=': [true, false, true], '>=': [true, true, false], '>': [true, false, false],
    });
  });
});

it('1 támadás (md/065_02): one place in the támadási sor, although the weapon allows more', () => {
  const k = { ...data.testKarakter, tulajdonságok: { ...data.testKarakter.tulajdonságok, gyorsaság: 20 } };
  const helyek = (név?: string) => {
    const v = világ({ aktív_taktikák: név ? [{ név }] : [] });
    v.harcosok[0].karakter = { ...k, session: v.harcosok[0].karakter.session };
    return lép(v, kezdeményezés).harc!.sor.filter(x => x.ki === 'a').length;
  };
  expect(helyek()).toBeGreaterThanOrEqual(2);
  expect(helyek('1 támadás')).toBe(1);
});

it('Megakasztás: no multi-attack penalty, and the 1 támadás does not give the +3 on top of that', () => {
  const té = (név?: string) => {
    const v = világ({}, { aktív_taktikák: név ? [{ név }] : [] });
    for (const h of v.harcosok) h.karakter = { ...h.karakter, tulajdonságok: { ...h.karakter.tulajdonságok, gyorsaság: 20 } };
    const m = lép(v, { lépés: 'manőver', ki: 'a', cél: 'b', manőver: 'áttörés', követelmény: 'mind' });
    return (egy(m, { lépés: 'manőver_fázis' }, [2]).bejegyzés.eredmény as { té: number }).té;
  };
  expect(té('1 támadás')).toBe(té());
});

describe('beállít: kötelező társ-taktika (md/067_03)', () => {
  const k = data.testKarakter;
  const hiba = (gyorsaság: number, ...nevek: string[]) => taktikaHiba({
    ...k, tulajdonságok: { ...k.tulajdonságok, gyorsaság }, fortélyok: [...k.fortélyok, { id: 'lovas_harc', fok: 1 }],
    session: { ...k.session, aktív_helyzetek: ['Lovas harc'], aktív_taktikák: nevek.map(név => ({ név })) },
  } as Karakter, 1, data);
  it('Lovas roham with 2+ attacks: refused without the 1 támadás; with one attack it stands alone', () => {
    expect(hiba(20, '(Lég)Lovas roham')).toBe('(Lég)Lovas roham: kötelező mellé: 1 támadás');
    expect(hiba(20, '(Lég)Lovas roham', '1 támadás')).toBeNull();
    expect(hiba(-5, '(Lég)Lovas roham')).toBeNull();
  });
});
