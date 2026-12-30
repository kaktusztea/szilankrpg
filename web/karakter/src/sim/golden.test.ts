import { calcHarcComputed } from '../engine/harc/harc-computed';
import { describe, it, expect } from 'vitest';
import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join, resolve } from 'path';
import { loadGameDataSync } from '../__tests__/load-gamedata';
import { forgatókönyvFájl, harcos, kezdőVilág, type Világ } from './vilag';
import { jelenet } from './strategia';
import { cserél, párFegyverviszony } from './harc';
import { manőverMaxMP } from '../engine/harc/manover';
import { futtat, végrehajt, visszajátszik, type Lépés, type NaplóBejegyzés } from './feloldas';
import { SimHiba } from './kocka';
import { autoFuttat, autoHarc } from './auto';
import { monteCarlo, tisztaVilág } from './montecarlo';
import { clampEHSzint } from '../engine/dice';
import { harcFejlécÉrtékek } from '../engine/harc/harc-fejlec-calc';
import { collectCéDobásInfo, netElőnySzint } from '../engine/harc/combat-roll-info';
import { távTámadások } from './tavharc';

/**
 * Golden journals (__golden__/<név>.naplo.json): the current rules must give the same result for every step.
 * A failure means the webapp's behaviour changed: check it, then regenerate (`node dist-sim/sim.mjs run
 * <forgatókönyv> <lépések> --naplo <napló>`, see data/docs/sim_spec.md).
 */
const data = loadGameDataSync();
const DIR = resolve(__dirname, '__golden__');
const nevek = readdirSync(DIR).filter(f => f.endsWith('.naplo.json')).map(f => f.replace('.naplo.json', ''));

describe('sim golden naplók', () => {
  it('van legalább egy', () => expect(nevek.length).toBeGreaterThan(0));
  for (const név of nevek) {
    it(név, () => {
      const kezdő = forgatókönyvFájl(resolve(DIR, `${név}.forgatokonyv.json`), data);
      const napló = JSON.parse(readFileSync(resolve(DIR, `${név}.naplo.json`), 'utf-8')) as NaplóBejegyzés[];
      expect(visszajátszik(kezdő, napló, data)).toEqual([]);
      // The steps file is the source of the journal: running it again gives the same journal (seeded dice).
      const lépések = JSON.parse(readFileSync(resolve(DIR, `${név}.lepesek.json`), 'utf-8')) as Lépés[];
      expect(futtat(kezdő, lépések, data).napló).toEqual(napló);
    });
  }
});

describe('sim bemenet-ellenőrzés', () => {
  const világ = kezdőVilág({ seed: 1, kör: 0, környezet: {}, harcosok: [{ id: 'a', oldal: 0, karakter: data.testKarakter }] }, data);
  const hiba = (l: unknown, kényszer?: number[]) => () => végrehajt(világ, l as Lépés, 0, data, kényszer);

  it('elgépelt mező', () => expect(hiba({ lépés: 'tulajdonságpróba', ki: 'a', tulajdonság: 'erő', nehézság: 8 })).toThrow(SimHiba));
  it('ismeretlen lépés / harcos / tulajdonság / képzettség', () => {
    expect(hiba({ lépés: 'repül' })).toThrow(SimHiba);
    expect(hiba({ lépés: 'tulajdonságpróba', ki: 'b', tulajdonság: 'erő', nehézség: 8 })).toThrow(SimHiba);
    expect(hiba({ lépés: 'tulajdonságpróba', ki: 'a', tulajdonság: 'szépség', nehézség: 8 })).toThrow(SimHiba);
    expect(hiba({ lépés: 'képzettségpróba', ki: 'a', képzettség: 'nincs_ilyen', tulajdonság: 'erő', nehézség: 8 })).toThrow(SimHiba);
  });
  it('célszám és ellenpróba: pontosan egy', () => {
    expect(hiba({ lépés: 'tulajdonságpróba', ki: 'a', tulajdonság: 'erő' })).toThrow(SimHiba);
    expect(hiba({ lépés: 'tulajdonságpróba', ki: 'a', tulajdonság: 'erő', nehézség: 8, ellenpróba: true })).toThrow(SimHiba);
  });
  it('kényszerített dobás a kocka tartományán kívül', () => {
    expect(hiba({ lépés: 'tulajdonságpróba', ki: 'a', tulajdonság: 'erő', nehézség: 8 }, [7])).toThrow(SimHiba);
  });
  it('taktika beállítása: fok, kombó, ismeretlen név (mint a webapp picker)', () => {
    const t = (érték: unknown) => hiba({ lépés: 'beállít', ki: 'a', mező: 'session.aktív_taktikák', érték });
    expect(t([{ név: 'Védő', fok: 1 }])).toThrow(/elérhető: 3/);
    expect(t([{ név: 'Támadó', fok: 3 }, { név: 'Védő', fok: 3 }])).toThrow(/nem kombinálható/);
    expect(t([{ név: 'Nincs ilyen' }])).toThrow(/ismeretlen taktika/);
    expect(t([{ név: 'Kezdeményező' }, { név: 'Támadó', fok: 3 }])).not.toThrow();
    expect(t([])).not.toThrow();
  });
  it('taktika beállítása: VÉ-plafon ±12 (Harcmodor 12 → Támadó MAX 6)', () => {
    const k = structuredClone(data.testKarakter);
    for (const x of k.képzettségek) if (x.id === 'harcmodor') x.szint = 12;
    const v = kezdőVilág({ seed: 1, kör: 0, környezet: {}, harcosok: [{ id: 'a', oldal: 0, karakter: k }] }, data);
    const t = (érték: unknown) => () => végrehajt(v, { lépés: 'beállít', ki: 'a', mező: 'session.aktív_taktikák', érték } as Lépés, 0, data);
    expect(t([{ név: 'Támadó', fok: 6 }])).not.toThrow();
    expect(t([{ név: 'Kezdeményező' }, { név: 'Támadó', fok: 6 }])).toThrow(/±12/);
    expect(t([{ név: 'Kezdeményező' }, { név: 'Támadó', fok: 3 }])).not.toThrow();
  });
  it('Kiváró: átengedett KÉ, TÉ +3 csak seb nélkül, több ellenfél ellen tiltott', () => {
    const k = structuredClone(data.testKarakter);
    k.session.aktív_taktikák = [{ név: 'Kiváró' }];
    const harcosok = [{ id: 'a', oldal: 0, karakter: k }, { id: 'b', oldal: 1, karakter: data.testKarakter }];
    const eleje: Lépés[] = [{ lépés: 'kör_eleje' }, { lépés: 'kezdeményezés' }, { lépés: 'passz', ki: 'b' }] as Lépés[];
    const tám = { lépés: 'támadás', ki: 'a', cél: 'b' } as Lépés;
    const té = (seb: Lépés[], seed: number) => {
      const { napló } = futtat(kezdőVilág({ seed, kör: 0, környezet: {}, harcosok }, data), [...eleje, ...seb, tám], data);
      const sorrend = (napló[1].eredmény as { sorrend: { id: string }[] }).sorrend.map(s => s.id);
      return { sorrend, té: (napló[napló.length - 1].eredmény as { té: number }).té };
    };
    for (const seed of [1, 2, 3, 4, 5]) expect(té([], seed).sorrend).toEqual(['b', 'a']);
    // Control: the same blow with the Kiváró taken off just before it.
    const le = { lépés: 'beállít', ki: 'a', mező: 'session.aktív_taktikák', érték: [] } as Lépés;
    const seb = { lépés: 'seb', ki: 'a', érték: 3, típus: 'Z' } as Lépés;
    expect(té([], 1).té - té([le], 1).té).toBe(3);
    expect(té([seb], 1).té).toBe(té([seb, le], 1).té);
    const hármas = kezdőVilág({ seed: 1, kör: 0, környezet: {}, harcosok: [...harcosok, { id: 'c', oldal: 1, karakter: data.testKarakter }] }, data);
    expect(() => végrehajt(hármas, { lépés: 'beállít', ki: 'a', mező: 'session.aktív_taktikák', érték: [{ név: 'Kiváró' }] } as Lépés, 0, data))
      .toThrow(/több ellenfél/);
  });
  it('Plusz támadás: +1 hely a támadási sorban, azonnali VÉ csökkenés', () => {
    const k = structuredClone(data.testKarakter);
    k.session.aktív_taktikák = [{ név: 'Plusz támadás' }];
    const b = structuredClone(data.testKarakter);
    b.session.aktív_taktikák = [];
    const v = kezdőVilág({ seed: 1, kör: 0, környezet: {}, harcosok: [{ id: 'a', oldal: 0, karakter: k }, { id: 'b', oldal: 1, karakter: b }] }, data);
    const { világ, napló } = futtat(v, [{ lépés: 'kör_eleje' }, { lépés: 'kezdeményezés' }] as Lépés[], data);
    const sor = világ.harc!.sor;
    expect(sor.filter(s => s.ki === 'a').length).toBe(sor.filter(s => s.ki === 'b').length + 1);
    const vé = (napló[1].eredmény as { pluszTámadásVéCsökkenés: Record<string, number> }).pluszTámadásVéCsökkenés.a;
    expect(vé).toBeGreaterThan(0);
    expect(harcos(világ, 'a').karakter.session.vé_csökkenés - harcos(v, 'a').karakter.session.vé_csökkenés).toBe(vé);
  });
  it('automatikus státusz: úton alapból nem, bekapcsolva felkerül, kézi törlés megmarad, forrás-változásra újra', () => {
    // Missing úton = not travelling in the sim → no Akadály status on load.
    expect(világ.harcosok[0].karakter.session.aktív_státuszok).not.toContain('fizikai (1)');
    // test_karakter2: metal armour + úton → Akadály → Fizikai (1), like the app's useAkadalyStatusz.
    const felsz = { ...data.testKarakter.felszerelés, úton: true };
    const úton = végrehajt(világ, { lépés: 'beállít', ki: 'a', mező: 'felszerelés', érték: felsz }, 0, data);
    expect(úton.világ.harcosok[0].karakter.session.aktív_státuszok).toContain('fizikai (1)');
    const kézi = végrehajt(úton.világ, { lépés: 'beállít', ki: 'a', mező: 'session.aktív_státuszok', érték: [] }, 1, data);
    expect(kézi.világ.harcosok[0].karakter.session.aktív_státuszok).toEqual([]);
    const nyugton = végrehajt(kézi.világ, { lépés: 'beállít', ki: 'a', mező: 'felszerelés', érték: { ...felsz, úton: false } }, 2, data);
    const vissza = végrehajt(nyugton.világ, { lépés: 'beállít', ki: 'a', mező: 'felszerelés', érték: felsz }, 3, data);
    expect(vissza.világ.harcosok[0].karakter.session.aktív_státuszok).toContain('fizikai (1)');
    expect(vissza.bejegyzés.változás.at(-1)?.ok).toBe('auto: fizikai');
  });
  it('beállít: csak létező mező', () => {
    expect(hiba({ lépés: 'beállít', ki: 'a', mező: 'session.nincs', érték: 1 })).toThrow(SimHiba);
    const r = végrehajt(világ, { lépés: 'beállít', ki: 'a', mező: 'tulajdonságok.erő', érték: 5 }, 0, data);
    expect(r.világ.harcosok[0].karakter.tulajdonságok.erő).toBe(5);
    expect(világ.harcosok[0].karakter.tulajdonságok.erő).toBe(data.testKarakter.tulajdonságok.erő); // input not mutated
  });
});

describe('sim szituáció / ellenpróba', () => {
  const világ = kezdőVilág({ seed: 1, kör: 0, környezet: {}, harcosok: [
    { id: 'a', oldal: 0, karakter: data.testKarakter }, { id: 'b', oldal: 1, karakter: data.testKarakter }] }, data);
  const fut = (l: unknown, kényszer?: number[]) => végrehajt(világ, l as Lépés, 0, data, kényszer);
  const hiba = (l: unknown) => () => fut(l);

  it('hibás bemenet', () => {
    expect(hiba({ lépés: 'szituáció', szituáció: 'nincs', ki: 'a' })).toThrow(SimHiba);
    expect(hiba({ lépés: 'szituáció', szituáció: 'eses_magasbol', ki: 'a', sor: 0 })).toThrow(/tulajdonság kell/);
    expect(hiba({ lépés: 'szituáció', szituáció: 'eses_magasbol', ki: 'a', tulajdonság: 'ügyesség' })).toThrow(/sor kell/);
    expect(hiba({ lépés: 'szituáció', szituáció: 'eses_magasbol', ki: 'a', tulajdonság: 'ügyesség', sor: 0, módosítók: ['kő', 'susnya'] })).toThrow(/talaj/);
    expect(hiba({ lépés: 'szituáció', szituáció: 'pialas', ki: 'a' })).toThrow(/ág kell/);
    expect(hiba({ lépés: 'szituáció', szituáció: 'pialas', ág: 'asztal_alá', ki: 'a' })).toThrow(/ellenfél kell/);
    expect(hiba({ lépés: 'szituáció', szituáció: 'ajtostul_tamadni', ki: 'a' })).toThrow(/nincs gépi próbája/);
    expect(hiba({ lépés: 'szituáció', szituáció: 'koteltanc', ki: 'a', tulajdonság: 'ügyesség', sor: 0, nehézég: 3 })).toThrow(SimHiba);
    expect(hiba({ lépés: 'ellenpróba', próbázó: { lépés: 'tulajdonságpróba', ki: 'a', tulajdonság: 'erő' },
      ellenfél: { lépés: 'tulajdonságpróba', ki: 'b', tulajdonság: 'erő' }, darab: 2 })).toThrow(/páratlan/);
  });
  it('a módosító a bázisba kerül, a táblából jön a célszám', () => {
    const alap = fut({ lépés: 'szituáció', szituáció: 'eses_magasbol', ki: 'a', tulajdonság: 'ügyesség', sor: 4 }, [5]).bejegyzés.eredmény as Record<string, number>;
    const kő = fut({ lépés: 'szituáció', szituáció: 'eses_magasbol', ki: 'a', tulajdonság: 'ügyesség', sor: 4, módosítók: ['kő'] }, [5]).bejegyzés.eredmény as Record<string, number>;
    expect(alap.célszám).toBe(12);
    expect(kő.bázis).toBe(alap.bázis - 3);
  });
  it('ellenpróba: döntetlen = győztes null (a hatás is döntetlen)', () => {
    const l = { lépés: 'ellenpróba', próbázó: { lépés: 'tulajdonságpróba', ki: 'a', tulajdonság: 'erő' },
      ellenfél: { lépés: 'tulajdonságpróba', ki: 'b', tulajdonság: 'erő' } };
    expect((fut(l, [3, 3]).bejegyzés.eredmény as { győztes: unknown }).győztes).toBeNull();
    expect((fut(l, [4, 3]).bejegyzés.eredmény as { győztes: unknown }).győztes).toBe('próbázó');
  });
});

describe('sim manőver', () => {
  const világ = kezdőVilág({ seed: 3, kör: 0, környezet: {}, harcosok: [
    { id: 'a', oldal: 0, karakter: data.testKarakter }, { id: 'b', oldal: 1, karakter: data.testKarakter }] }, data);
  const lép = (v: typeof világ, ls: unknown[]) => futtat(v, ls as Lépés[], data).világ;
  const indít = { lépés: 'manőver', ki: 'a', cél: 'b', manőver: 'lefegyverzés', követelmény: 'mind' };

  it('folyamatban lévő manőver mellett más harci lépés hiba; max 1 manőver / kör', () => {
    const v = lép(világ, [indít]);
    expect(() => lép(v, [{ lépés: 'támadás', ki: 'b', cél: 'a' }])).toThrow(/manőver_fázis/);
    expect(() => lép(v, [{ lépés: 'kör_vége' }])).toThrow(/manőver_fázis/);
    const kész = lép(v, [{ lépés: 'manőver_fázis', eh: 0, dobások: [1] }]);   // V misses → over
    expect(kész.harc?.manőver).toBeUndefined();
    expect(() => lép(kész, [indít])).toThrow(/max 1/);
  });
  it('MP keret, Meglepetésben nincs ellen-MP, a pending követelmény KM-döntést kér', () => {
    expect(() => lép(világ, [{ ...indít, mp: 9 }])).toThrow(/mp: 0\.\./);
    const meglepett = lép(világ, [{ lépés: 'beállít', ki: 'a', mező: 'session.aktív_helyzetek', érték: ['Meglepetés'] }]);
    expect(() => lép(meglepett, [{ ...indít, ellenMp: 1 }])).toThrow(/nincs ellen-MP/);
    const { követelmény: _, ...kérdés } = indít;
    expect(() => lép(világ, [kérdés])).toThrow(/követelmény kell/);
  });
  it('Erős követelmény hiánya: azonnal sikertelen, nincs dobás, a támadás elhasználódik', () => {
    const r = végrehajt(világ, { ...indít, követelmény: 'erős' } as unknown as Lépés, 0, data);
    expect((r.bejegyzés.eredmény as { végeredmény: string }).végeredmény).toBe('sikertelen');
    expect(r.bejegyzés.dobások).toEqual([]);
  });
});

describe('sim manőver: MP csak a végigvitt manővernél fogy', () => {
  const világ = kezdőVilág({ seed: 5, kör: 0, környezet: {}, harcosok: [
    { id: 'a', oldal: 0, karakter: data.testKarakter }, { id: 'b', oldal: 1, karakter: data.testKarakter }] }, data);
  const mp = (v: typeof világ, id: string) => v.harcosok.find(h => h.id === id)!.karakter.session.manőver_pont_használt;
  const indít = { lépés: 'manőver', ki: 'a', cél: 'b', manőver: 'lefegyverzés', követelmény: 'mind', mp: 2, ellenMp: 1 };
  it('megszakítva: megmarad', () => {
    const v = futtat(világ, [indít, { lépés: 'manőver_megszakít' }] as Lépés[], data).világ;
    expect([mp(v, 'a'), mp(v, 'b')]).toEqual([0, 0]);
    expect(v.harc?.manőver).toBeUndefined();
  });
  it('a Végrehajtáson elbukva is levonódik (végigvitt flow)', () => {
    const v = futtat(világ, [indít, { lépés: 'manőver_fázis', eh: 0, dobások: [1] }] as Lépés[], data).világ;
    expect([mp(v, 'a'), mp(v, 'b')]).toEqual([2, 1]);
  });
});

describe('sim lövés', () => {
  const világ = kezdőVilág({ seed: 2, kör: 0, környezet: {}, harcosok: [
    { id: 'a', oldal: 0, karakter: data.testKarakter }, { id: 'b', oldal: 1, karakter: data.testKarakter }] }, data);
  const hiba = (l: unknown) => () => végrehajt(világ, l as Lépés, 0, data);
  const alap = { lépés: 'lövés', ki: 'a', cél: 'b', távolság: 10 };
  it('hibás bemenet', () => {
    expect(hiba({ ...alap, távolság: 0 })).toThrow(/távolság/);
    expect(hiba({ ...alap, szorzók: { szél: 42 } })).toThrow(/szorzók\.szél/);
    expect(hiba({ ...alap, szorzók: { hold: 1 } })).toThrow(/ismeretlen csoport/);
    expect(hiba({ ...alap, kitérés: 'kövek' })).toThrow(/kitérés/);
  });
  it('cél VÉ = szorzók összege × cella (md/072), elhibázott lövés: nincs VÉ csökkentés', () => {
    const r = végrehajt(világ, { ...alap, távolság: 9, szorzók: { célpont_mozgás: 3 }, eh: 0 } as unknown as Lépés, 0, data, [1]);
    const e = r.bejegyzés.eredmény as { cella: number; szorzóÖsszeg: number; vé: number; kimenet: string; osztó: number };
    expect(e.cella).toBe(Math.ceil(9 / e.osztó));
    expect(e.vé).toBe(e.szorzóÖsszeg * e.cella);
    expect(e.kimenet).toBe('nem_talált');
    expect(r.bejegyzés.változás).toEqual([]);
  });
  it('alkalmatlan fegyver hajítása fortély nélkül: a helyzet Hátránya magától hat, a session nem változik (md/074)', () => {
    const k = { ...data.testKarakter, fortélyok: [], session: { ...data.testKarakter.session, aktív_távfegyver: 'alkalmatlan:Kard, lovag' } };
    const v = kezdőVilág({ seed: 2, kör: 0, környezet: {}, harcosok: [{ id: 'a', oldal: 0, karakter: k }, { id: 'b', oldal: 1, karakter: data.testKarakter }] }, data);
    const r = végrehajt(v, alap as unknown as Lépés, 0, data, [1]);
    const e = r.bejegyzés.eredmény as { fegyver: string; céHatások: string[] };
    expect(e.céHatások.some(h => h.startsWith('Hajítás alkalmatlan fegyverrel'))).toBe(true);
    expect(harcos(r.világ, 'a').karakter.session.aktív_helyzetek).not.toContain('Hajítás alkalmatlan fegyverrel');
  });
  it('fegyver-extrák: Hajítótőr CÉ +3 csak az 1. Cellában (3 m); Dobócsillag: a páncél SFÉ-je duplán számít', () => {
    const lő = (alap: string, távolság: number) => {
      const k = { ...data.testKarakter, távfegyverek: [{ id: 't', alap, idea: 0 }], session: { ...data.testKarakter.session, aktív_távfegyver: 't' } };
      const v = kezdőVilág({ seed: 2, kör: 0, környezet: {}, harcosok: [{ id: 'a', oldal: 0, karakter: k }, { id: 'b', oldal: 1, karakter: data.testKarakter }] }, data);
      return végrehajt(v, { lépés: 'lövés', ki: 'a', cél: 'b', távolság, eh: 0, kézi: 20 } as Lépés, 0, data, [20, 20]).bejegyzés.eredmény as { cé: number; sfé: number };
    };
    expect(lő('Hajítótőr', 3).cé - lő('Hajítótőr', 4).cé).toBe(3);
    const sfé = lő('Hajítótőr', 3).sfé;
    expect(sfé).toBeGreaterThan(0);
    expect(lő('Dobócsillag', 2).sfé).toBe(2 * sfé);
  });
});

describe('sim SFÉ dupla ellene', () => {
  it.each(['egyfegyveres', 'kétkezes'] as const)('közelharc, %s: Meneth ellen a páncélos cél SFÉ-je duplán számít', fegyverfogás => {
    const k = { ...data.testKarakter, fegyverek: data.testKarakter.fegyverek.map((f, i) => i ? f : { ...f, alap: 'Meneth' }), session: { ...data.testKarakter.session, aktív_fegyver: data.testKarakter.fegyverek[0].id, fegyverfogás, ...(fegyverfogás === 'egyfegyveres' && { aktív_fegyver_bal: '' }) } };
    const v = kezdőVilág({ seed: 2, kör: 0, környezet: {}, harcosok: [{ id: 'a', oldal: 0, karakter: k }, { id: 'b', oldal: 1, karakter: data.testKarakter }] }, data);
    const sfé = calcHarcComputed(data, data.testKarakter, data.testKarakter.session).sfé_fizikai;
    const e = végrehajt(v, { lépés: 'támadás', ki: 'a', cél: 'b', eh: 0, kézi: 50 } as Lépés, 0, data, [20, 20]).bejegyzés.eredmény as { sfé: number; átütés: number };
    expect(sfé).toBeGreaterThan(0);
    expect(e.sfé).toBe(2 * sfé - e.átütés);
  });
});

describe('sim Láncos / Pajzs megkerülése: TÉ bónusz a cél pajzsa szerint (md/068_01_03)', () => {
  const té = (alap: string, méret: string, támadóH: string[] = [], célH: string[] = []) => {
    const t = data.testKarakter;
    const a = { ...t, fegyverek: t.fegyverek.map((f, i) => i ? f : { ...f, alap }), session: { ...t.session, aktív_fegyver: t.fegyverek[0].id, fegyverfogás: 'egyfegyveres' as const, aktív_fegyver_bal: '', aktív_taktikák: [], aktív_helyzetek: támadóH } };
    const b = { ...t, pajzs: { méret }, session: { ...t.session, fegyverfogás: 'fegyver_pajzs' as const, aktív_helyzetek: célH } };
    const v = kezdőVilág({ seed: 2, kör: 0, környezet: {}, harcosok: [{ id: 'a', oldal: 0, karakter: a }, { id: 'b', oldal: 1, karakter: b }] }, data);
    return (végrehajt(v, { lépés: 'támadás', ki: 'a', cél: 'b', eh: 0 } as Lépés, 0, data, [10, 10]).bejegyzés.eredmény as { pajzsTÉ?: number }).pajzsTÉ ?? 0;
  };
  it.each([['Buzogány, láncos', 0.5], ['Ostor', 1]] as const)('%s: a bónusz a pajzs VÉ-jének megfelelő része', (fegyver, arány) => {
    for (const [méret, név] of [['kis', 'Kis Pajzs'], ['közepes', 'Közepes Pajzs'], ['nagy', 'Nagy Pajzs']]) {
      expect(té(fegyver, méret)).toBe(Math.ceil(data.fegyverek.find(f => f.név === név)!.módok[0].VÉ * arány));
    }
  });
  it('belharcban Kis Pajzs; Hátulról támadás, Orvtámadás, pajzs nélkül és más fegyverrel nincs bónusz', () => {
    expect(té('Ostor', 'nagy', [], ['Belharci helyzet'])).toBe(3);
    expect(té('Ostor', 'nagy', ['Hátulról támadás'])).toBe(0);
    expect(té('Ostor', 'nagy', ['Orvtámadás'])).toBe(0);
    expect(té('Ostor', '')).toBe(0);
    expect(té('Kard, lovag', 'nagy')).toBe(0);
  });
});

describe('sim Pajzsrongáló / Pajzsbénító (md/068_01_03)', () => {
  const pajzsos = { ...data.testKarakter, pajzs: { méret: 'közepes' }, session: { ...data.testKarakter.session, fegyverfogás: 'fegyver_pajzs' as const } };
  const világ = kezdőVilág({ seed: 3, kör: 0, környezet: {}, harcosok: [{ id: 'a', oldal: 0, karakter: data.testKarakter }, { id: 'b', oldal: 1, karakter: pajzsos }] }, data);
  const fut = (v: Világ, ls: unknown[]) => futtat(v, ls as Lépés[], data).világ;
  const pajzs = (v: Világ) => harcos(v, 'b').karakter;
  it('rongáló fegyver: Támadó k20 11-20 → tartós Pajzs-VÉ -1, 1-10 → nincs', () => {
    const v = fut(világ, [{ lépés: 'beállít', ki: 'a', mező: 'fegyverek', érték: [{ ...data.testKarakter.fegyverek[0], alap: 'Balta' }] },
      { lépés: 'beállít', ki: 'a', mező: 'session.aktív_fegyver', érték: 'kard_lovag_1' }]);
    const r11 = végrehajt(v, { lépés: 'támadás', ki: 'a', cél: 'b', eh: 0 } as Lépés, 0, data, [11, 1]);
    expect(pajzs(r11.világ).pajzs.vé_levonás).toBe(1);
    expect((r11.bejegyzés.eredmény as { pajzsRongálás?: number }).pajzsRongálás).toBe(-1);
    const r10 = végrehajt(v, { lépés: 'támadás', ki: 'a', cél: 'b', eh: 0 } as Lépés, 0, data, [10, 1]);
    expect(pajzs(r10.világ).pajzs.vé_levonás).toBeUndefined();
  });
  it('pajzsba lövés: seb helyett Pajzs-VÉ levonás + Blokkolt; kihúzás: leveszi, a kör hátralévő támadásai elvesznek', () => {
    const v = fut(világ, [{ lépés: 'beállít', ki: 'a', mező: 'távfegyverek', érték: [{ id: 'rövid_íj_1', alap: 'Dárda', idea: 0 }] },
      { lépés: 'beállít', ki: 'a', mező: 'session.aktív_távfegyver', érték: 'rövid_íj_1' }]);
    expect(() => végrehajt(v, { lépés: 'lövés', ki: 'b', cél: 'a', távolság: 5, pajzsba: true } as Lépés, 0, data)).toThrow(/pajzsba/);
    const r = végrehajt(v, { lépés: 'lövés', ki: 'a', cél: 'b', távolság: 1, eh: 0, pajzsba: true } as Lépés, 0, data, [20]);
    expect((r.bejegyzés.eredmény as { kimenet: string }).kimenet).toBe('pajzsba');
    const s = pajzs(r.világ).session;
    expect(s.pajzs_bénítás).toBe('pajzsbénító_szálfegyver');
    expect(s.aktív_helyzetek).toContain('Blokkolt - erősen');
    expect(s.sebzések).toEqual(pajzsos.session.sebzések);
    const sorral: Világ = { ...r.világ, harc: { sorrend: [], bónuszHasznált: {}, körVeszteség: {}, előzőKörVeszteség: {}, csere: {},
      sor: [{ ki: 'b', index: 1 }, { ki: 'a', index: 1 }, { ki: 'b', index: 2 }] } };
    expect(() => végrehajt(sorral, { lépés: 'kihúzás', ki: 'a' } as Lépés, 0, data)).toThrow();
    const k = végrehajt(sorral, { lépés: 'kihúzás', ki: 'b' } as Lépés, 0, data);
    expect(pajzs(k.világ).session.pajzs_bénítás).toBeUndefined();
    expect(pajzs(k.világ).session.aktív_helyzetek).not.toContain('Blokkolt - erősen');
    expect(k.világ.harc!.sor).toEqual([{ ki: 'a', index: 1 }]);
    // md/063_01 Akció elvesztése: no attack left → not free, waits for the next round's turn (after its kezdeményezés).
    const kezdett = fut(r.világ, [{ lépés: 'kör_eleje' }, { lépés: 'kezdeményezés', résztvevők: ['b'] }]);
    const elfogyott: Világ = { ...kezdett, harc: { ...kezdett.harc!, sor: [] } };
    expect(() => végrehajt(elfogyott, { lépés: 'kihúzás', ki: 'b' } as Lépés, 0, data)).toThrow(/elfogytak/);
    const újKör = fut(elfogyott, [{ lépés: 'kör_vége' }, { lépés: 'kör_eleje' }]);
    expect(() => végrehajt(újKör, { lépés: 'kihúzás', ki: 'b' } as Lépés, 0, data)).toThrow(/saját sorhelyén/);
    const saját = fut(újKör, [{ lépés: 'kezdeményezés', résztvevők: ['b'] }, { lépés: 'kihúzás', ki: 'b' }]);
    expect(pajzs(saját).session.pajzs_bénítás).toBeUndefined();
    expect(saját.harc!.sor).toEqual([]);
    // Neither is any other attack free once the round's attacks are gone.
    for (const l of [{ lépés: 'támadás', ki: 'b', cél: 'a' }, { lépés: 'lövés', ki: 'b', cél: 'a', távolság: 5 },
      { lépés: 'területlövés', lövészek: ['b'], célpontok: ['a'], fegyver: 'Rövid íj', távolság: 30 }]) {
      expect(() => végrehajt(elfogyott, l as Lépés, 0, data)).toThrow(/elfogytak|nincs távharci támadása/);
    }
    // Outside a fight there is no Akció to pay, not even after a nyílpuska shot (its reload is remembered).
    const nyíl = fut(r.világ, [{ lépés: 'beállít', ki: 'a', mező: 'távfegyverek', érték: [{ id: 'rövid_íj_1', alap: 'Nyílpuska', idea: 0 }] }, { lépés: 'lövés', ki: 'a', cél: 'b', távolság: 5 }]);
    expect(nyíl.harc?.újratöltés).toEqual({ a: 0 });
    expect(pajzs(fut(nyíl, [{ lépés: 'kihúzás', ki: 'b' }])).session.pajzs_bénítás).toBeUndefined();
    expect(pajzs(fut({ ...sorral, harc: undefined }, [{ lépés: 'kihúzás', ki: 'b' }])).session.pajzs_bénítás).toBeUndefined();
  });
});

describe('sim távharc kör: lövések száma (md/078), nyílpuska újratöltés (md/075)', () => {
  const világ = kezdőVilág({ seed: 4, kör: 0, környezet: {}, harcosok: [
    { id: 'a', oldal: 0, karakter: data.testKarakter }, { id: 'b', oldal: 1, karakter: data.testKarakter }] }, data);
  const fut = (v: typeof világ, ls: unknown[]) => futtat(v, ls as Lépés[], data).világ;
  const lő = { lépés: 'lövés', ki: 'a', cél: 'b', távolság: 10, eh: 0, dobások: [1] };
  it('a távharcos sorhelyei a távfegyver ütemét követik; közelharci támadás / lövés a rossz helyen hiba', () => {
    const v = fut(világ, [{ lépés: 'kör_eleje' }, { lépés: 'kezdeményezés', résztvevők: ['a'], távharc: ['a'] }]);
    expect(v.harc!.sor.length).toBe(távTámadások(v.harcosok[0].karakter, data).szám);
    expect(v.harc!.sor.every(t => t.táv)).toBe(true);
    expect(() => fut(v, [{ lépés: 'támadás', ki: 'a', cél: 'b' }])).toThrow(/lövés/);
    const közel = fut(világ, [{ lépés: 'kör_eleje' }, { lépés: 'kezdeményezés', résztvevők: ['a'] }]);
    expect(() => fut(közel, [lő])).toThrow(/távharc/);
  });
  it('nyílpuska: lövés után a következő kör újratöltés (0 támadás)', () => {
    const nyp = fut(világ, [{ lépés: 'beállít', ki: 'a', mező: 'távfegyverek', érték: [{ id: 'rövid_íj_1', alap: 'Nyílpuska', idea: 0 }] }]);
    expect(távTámadások(nyp.harcosok[0].karakter, data)).toEqual({ szám: 1, újratöltés: true });
    const k1 = fut(nyp, [{ lépés: 'kör_eleje' }, { lépés: 'kezdeményezés', résztvevők: ['a'], távharc: ['a'] }, lő, { lépés: 'kör_vége' },
      { lépés: 'kör_eleje' }, { lépés: 'kezdeményezés', résztvevők: ['a'], távharc: ['a'] }]);
    expect(k1.harc!.sor).toEqual([]);
    const k2 = fut(k1, [{ lépés: 'kör_vége' }, { lépés: 'kör_eleje' }, { lépés: 'kezdeményezés', résztvevők: ['a'], távharc: ['a'] }]);
    expect(k2.harc!.sor.length).toBe(1);
  });
  it('táras nyílpuska (Kharei): 5 kör lövés, a 6. kör újratöltés, a 7.-ben újra lő', () => {
    let v = fut(világ, [{ lépés: 'beállít', ki: 'a', mező: 'távfegyverek', érték: [{ id: 'rövid_íj_1', alap: 'Kharei nyílpuska', idea: 0 }] }]);
    const lövések = [1, 2, 3, 4, 5, 6, 7].map(() => {
      v = fut(v, [{ lépés: 'kör_eleje' }, { lépés: 'kezdeményezés', résztvevők: ['a'], távharc: ['a'] }]);
      const n = v.harc!.sor.length;
      v = fut(v, [...(n ? [lő] : []), { lépés: 'kör_vége' }]);
      return n;
    });
    expect(lövések).toEqual([1, 1, 1, 1, 1, 0, 1]);
  });
});

describe('sim páros hajítás (md/073), területlövés (md/077)', () => {
  const világ = kezdőVilág({ seed: 6, kör: 0, környezet: {}, harcosok: [
    { id: 'a', oldal: 0, karakter: data.testKarakter }, { id: 'b', oldal: 1, karakter: data.testKarakter },
    { id: 'c', oldal: 1, karakter: data.testKarakter }, { id: 'd', oldal: 1, karakter: data.testKarakter }] }, data);
  const fut = (v: typeof világ, l: unknown, kényszer?: number[]) => végrehajt(v, l as Lépés, 0, data, kényszer);
  it('páros: csak hajítófegyverrel; két Célzó dobás, mindkettő Hátrány-1', () => {
    expect(() => fut(világ, { lépés: 'lövés', ki: 'a', cél: 'b', távolság: 5, páros: true })).toThrow(/hajítófegyver/);
    const v = futtat(világ, [{ lépés: 'beállít', ki: 'a', mező: 'távfegyverek', érték: [{ id: 'rövid_íj_1', alap: 'Hajítótőr', idea: 0 }] }] as Lépés[], data).világ;
    const e = fut(v, { lépés: 'lövés', ki: 'a', cél: 'b', távolság: 5, páros: true }).bejegyzés.eredmény as { lövések: { céEh: number }[] };
    expect(e.lövések.length).toBe(2);
    const alapEh = clampEHSzint(netElőnySzint(collectCéDobásInfo(v.harcosok[0].karakter.session, v.harcosok[0].karakter, data).céHatások) - 1);
    expect(e.lövések.map(x => x.céEh)).toEqual([alapEh, alapEh]);
  });
  it('területlövés: a célpont dob, Alap + k20 + pajzs; 10+ megúszta, 0-9: 1, 0 alatt: 2 találat', () => {
    const lő = (lövészek: string[], célpontok: string[], dobások: number[], több: object = {}, v = világ) =>
      fut(v, { lépés: 'területlövés', lövészek, célpontok, fegyver: 'Rövid íj', távolság: 45, ...több }, dobások).bejegyzés.eredmény as
        { K: number; arány: number; parancsnok: number; alap: number; sp: number; célpontok: { végeredmény: number; találat: number; sebek: unknown[] }[] };
    expect(() => lő(['a'], ['a'], [])).toThrow(/célpont is/);
    expect(() => lő(['a'], ['c'], [], { fegyver: 'Fúvócső, vadász' })).toThrow(/íj vagy nyílpuska/);
    const e = lő(['a', 'b'], ['d', 'c'], [10, 10], { pajzs: { d: 'kicsi' } });
    expect(e.alap).toBe(4 - e.K);
    expect(e.célpontok.map(c => c.végeredmény)).toEqual([17 - e.K, 14 - e.K]);
    expect(e.sp).toBe(data.tavfegyverek.find(f => f.név === 'Rövid íj')!.SP);
    // 1 archer vs 1 target at 5 m: only K modifies the roll.
    for (const [végeredmény, találat] of [[10, 0], [9, 1], [0, 1], [-1, 2]]) {
      const c = lő(['a'], ['c'], [végeredmény + e.K], { távolság: 5 }).célpontok[0];
      expect([c.végeredmény, c.találat, c.sebek.length]).toEqual([végeredmény, találat, találat]);
    }
  });
  it('területlövés nyílpuskával: Lövészet szint, a fegyver SP-je; a lövés utáni körben újratöltés', () => {
    const lő = { lépés: 'területlövés', lövészek: ['a'], célpontok: ['c'], fegyver: 'Nyílpuska', távolság: 30 };
    const t = data.testKarakter;
    const lövész = { ...t, képzettségek: [...t.képzettségek.filter(k => k.elem !== 'lövészet'), { id: 'távolsági_harcmodor', elem: 'lövészet', szint: 7 }] };
    const v = kezdőVilág({ seed: 6, kör: 1, környezet: {}, harcosok: [{ id: 'a', oldal: 0, karakter: lövész }, { id: 'c', oldal: 1, karakter: data.testKarakter }] }, data);
    const r = fut(v, lő, [20]);
    expect(r.bejegyzés.eredmény).toMatchObject({ fegyver: 'Nyílpuska', sp: 6, K: 7 });
    expect(() => fut({ ...r.világ, kör: 2 }, lő, [20])).toThrow(/újratölt/);
    expect(() => fut({ ...r.világ, kör: 3 }, lő, [20])).not.toThrow();
  });
  it('területlövés: lövészek aránya (+6 / +3 / 0 / -3 / -6), Íjászparancsnok 2 / fok', () => {
    const sok = kezdőVilág({ seed: 6, kör: 0, környezet: {}, harcosok: [...'abcdefgh'].map((id, i) => ({ id, oldal: i < 4 ? 0 : 1, karakter: data.testKarakter })) }, data);
    const e = (l: string, c: string, v = sok) => fut(v, { lépés: 'területlövés', lövészek: [...l], célpontok: [...c], fegyver: 'Rövid íj', távolság: 200 }, [...c].map(() => 20))
      .bejegyzés.eredmény as { arány: number; parancsnok: number };
    expect([e('a', 'efg'), e('a', 'ef'), e('ab', 'efg'), e('ab', 'ef'), e('abc', 'ef'), e('ab', 'e'), e('abcd', 'e')].map(x => x.arány)).toEqual([6, 3, 3, 0, -3, -6, -6]);
    const vezetővel = { ...sok, harcosok: sok.harcosok.map(h => h.id === 'b' ? { ...h, karakter: { ...h.karakter, fortélyok: [...h.karakter.fortélyok, { id: 'vezető_íjászparancsnok', fok: 2, elem: '' }] } } : h) };
    expect([e('ab', 'ef').parancsnok, e('ab', 'ef', vezetővel).parancsnok]).toEqual([0, 4]);
  });
});

describe('sim auto (F4c): taktikai_ai (a Python taktikai_ai.py portja) + külső irányító', () => {
  /** A clean fighter: no wounds / situations / tactics, one weapon. */
  const harcosK = (fegyver: string) => {
    const k = structuredClone(data.testKarakter);
    k.fegyverek = [{ ...k.fegyverek[0], alap: fegyver, név: '' }];
    k.session = { ...k.session, sebzések: [], aktív_helyzetek: [], aktív_taktikák: [], vé_csökkenés: 0, fegyverfogás: 'egyfegyveres', aktív_fegyver: 'kard_lovag_1', aktív_fegyver_bal: '' };
    return k;
  };
  const világ = (seed: number) => kezdőVilág({ seed, kör: 0, környezet: {}, harcosok: [
    { id: 'kés', oldal: 0, karakter: harcosK('Kés') }, { id: 'pika', oldal: 1, karakter: harcosK('Pika, keskeny hegyű') }] }, data);

  it('determinisztikus és visszajátszható; egy oldal marad (vagy max kör)', () => {
    const a = autoFuttat(világ(42), data, { maxKör: 30 });
    const b = autoFuttat(világ(42), data, { maxKör: 30 });
    expect(a.napló).toEqual(b.napló);
    expect(visszajátszik(világ(42), a.napló, data)).toEqual([]);
    expect(a.győztes === null || [0, 1].includes(a.győztes)).toBe(true);
  });
  it('Python selftest mintája: a rövid, belharcos fegyveres pika ellen Belharcba kerülést próbál', () => {
    const próbált = [1, 2, 3, 4, 5, 6, 7, 8].some(seed => autoFuttat(világ(seed), data, { maxKör: 10 }).napló
      .some(b => b.lépés.lépés === 'manőver' && (b.lépés as { manőver: string; ki: string }).manőver === 'belharcba_kerülés' && (b.lépés as { ki: string }).ki === 'kés'));
    expect(próbált).toBe(true);
  });
  it('egyszeru: nincs döntés (taktika, manőver), csak támadás / passz', () => {
    const r = autoFuttat(világ(3), data, { irányítás: { kés: 'egyszeru', pika: 'egyszeru' }, maxKör: 10 });
    expect(r.napló.some(b => ['beállít', 'manőver'].includes(b.lépés.lépés))).toBe(false);
    expect(r.napló.some(b => b.lépés.lépés === 'támadás')).toBe(true);
  });
  it('külső irányító: kérdések (kör, támadás), hibás válasz → ugyanaz a kérdés hibával', () => {
    const it = autoHarc(világ(9), data, { irányítás: { kés: 'kulso' }, maxKör: 2 });
    let r = it.next();
    expect(r.done).toBe(false);
    const fajták: string[] = [];
    let hibásVolt = false;
    while (!r.done) {
      const k = r.value;
      fajták.push(k.fajta);
      if (k.fajta === 'kör') r = it.next({ lépések: [] });
      else if (k.fajta === 'támadás' && !hibásVolt) { hibásVolt = true; r = it.next({ lépés: 'támadás', ki: 'pika', cél: 'kés' } as Lépés); expect(r.done || r.value.hiba).toBeTruthy(); }
      else if (k.fajta === 'támadás') r = it.next({ lépés: 'támadás', ki: 'kés', cél: 'pika' } as Lépés);
      else r = it.next(0);
    }
    expect(fajták).toContain('kör');
    expect(fajták).toContain('támadás');
    expect(r.value.kör).toBeGreaterThan(0);
  });
});

describe('sim Láthatatlan ellenfél (md/065_02, 065_03_01)', () => {
  const T = 'Láthatatlan - teljesen', S = 'Vakharc - sötétben';
  const világ = (a: { helyzet?: string[]; taktika?: string }, b: { helyzet?: string[]; fok?: number }) => {
    const alap = (helyzet: string[] = [], taktika?: string) => {
      const k = structuredClone(data.testKarakter);
      k.session = { ...k.session, sebzések: [], vé_csökkenés: 0, aktív_helyzetek: helyzet, aktív_taktikák: taktika ? [{ név: taktika }] : [] };
      return k;
    };
    const bk = alap(b.helyzet);
    if (b.fok) bk.fortélyok = [...bk.fortélyok, { ...bk.fortélyok[0], id: 'vakharc_fejlesztése', fok: b.fok, elem: undefined }];
    return kezdőVilág({ seed: 5, kör: 0, környezet: {}, harcosok: [{ id: 'a', oldal: 0, karakter: alap(a.helyzet, a.taktika) }, { id: 'b', oldal: 1, karakter: bk }] }, data);
  };
  const csap = (v: Világ) => végrehajt(v, { lépés: 'támadás', ki: 'a', cél: 'b' }, 0, data).bejegyzés.eredmény as { téEh: number; kimenet: string };

  it('Vakharc fejlesztése 3 a védőn: a láthatatlan támadó Előnyéből -1; 2. fok és nem látható ok nélkül semmi', () => {
    expect([2, 3].map(fok => csap(világ({ helyzet: [T] }, { fok })).téEh)).toEqual([2, 1]);
    expect(csap(világ({}, { fok: 3 })).téEh).toBe(0);
    expect(csap(világ({ helyzet: [T, S] }, { fok: 3 })).téEh).toBe(-2);
  });
  it('Fárasztó taktika láthatatlan célra tiltott, a Vakharc által nullázottra nem; a beépített AI leveszi', () => {
    const név = data.taktikak.find(t => t.id === 'fárasztás')!.név;
    expect(() => csap(világ({ taktika: név }, { helyzet: [T] }))).toThrow(SimHiba);
    expect(csap(világ({ taktika: név }, { helyzet: [T, S] })).kimenet).toBe('fárasztás');
    const r = autoFuttat(világ({ taktika: név }, { helyzet: [T] }), data, { irányítás: { a: 'egyszeru', b: 'egyszeru' }, maxKör: 2 });
    expect(r.napló.some(b => b.lépés.lépés === 'támadás' && b.lépés.ki === 'a')).toBe(true);
  });
});

describe('sim Orvtámadás (md/065_03_01)', () => {
  const O = 'Orvtámadás';
  const világ = (taktikák: { név: string }[] = []) => {
    const k = structuredClone(data.testKarakter);
    k.session = { ...k.session, sebzések: [], vé_csökkenés: 0, aktív_helyzetek: [], aktív_taktikák: taktikák, aktív_fegyver: 'kard_lovag_1', aktív_fegyver_bal: '', fegyverfogás: 'fegyver_pajzs' };
    return kezdőVilág({ seed: 5, kör: 0, környezet: {}, harcosok: [
      { id: 'a', oldal: 0, karakter: { ...k, session: { ...k.session, aktív_helyzetek: [O, 'Magasabbról'] } } }, { id: 'b', oldal: 1, karakter: k }] }, data);
  };
  const helyzetek = (v: Világ) => harcos(v, 'a').karakter.session.aktív_helyzetek;
  type E = { védőVÉ: number; fegyveresVÉ?: number; fegyverviszony: string; téEh: number };

  it('az áldozat VÉ-je puszta kézzel, pajzs nélkül; csak az 1. támadásra; az áldozat felszerelése nem változik', () => {
    const v = világ();
    const e1 = végrehajt(v, { lépés: 'támadás', ki: 'a', cél: 'b' }, 0, data, [1, 1]);
    const e2 = végrehajt(v, { lépés: 'beállít', ki: 'a', mező: 'session.aktív_helyzetek', érték: [] }, 0, data);
    const normál = végrehajt(e2.világ, { lépés: 'támadás', ki: 'a', cél: 'b' }, 1, data, [1]).bejegyzés.eredmény as unknown as E;
    const orv = e1.bejegyzés.eredmény as unknown as E;
    // Same result as taking the victim's weapon and shield away by hand.
    const kézi = structuredClone(harcos(v, 'b').karakter);
    kézi.session = { ...kézi.session, aktív_fegyver: 'puszta_kéz', fegyverfogás: 'egyfegyveres' };
    expect(orv.védőVÉ).toBe(harcFejlécÉrtékek(data, kézi).aktívVÉ);
    expect(orv.védőVÉ).toBeLessThan(normál.védőVÉ);
    expect([orv.fegyveresVÉ, orv.fegyverviszony, normál.fegyveresVÉ]).toEqual([normál.védőVÉ, normál.fegyverviszony, undefined]);
    expect(helyzetek(e1.világ)).toEqual(['Magasabbról']);
    expect(harcos(e1.világ, 'b').karakter.session.aktív_fegyver).toBe('kard_lovag_1');
  });
  it('manőver: a végéig él, utána (sikertelenül, megszakítva is) lekerül', () => {
    const indul = végrehajt(világ(), { lépés: 'manőver', ki: 'a', cél: 'b', manőver: 'precíz_támadás_páncéltalan', követelmény: 'mind' }, 0, data).világ;
    expect(helyzetek(indul)).toContain(O);
    expect(helyzetek(végrehajt(indul, { lépés: 'manőver_fázis' }, 1, data, [1]).világ)).not.toContain(O);
    expect(helyzetek(végrehajt(indul, { lépés: 'manőver_megszakít' }, 1, data).világ)).not.toContain(O);
  });
  it('harci taktika Orvtámadás alatt: SimHiba (támadás, manőver)', () => {
    const v = világ([{ név: 'Védő' }]);
    expect(() => végrehajt(v, { lépés: 'támadás', ki: 'a', cél: 'b' }, 0, data, [1, 1])).toThrow(/taktika/);
    expect(() => végrehajt(v, { lépés: 'manőver', ki: 'a', cél: 'b', manőver: 'precíz_támadás_páncéltalan', követelmény: 'mind' }, 0, data)).toThrow(/taktika/);
  });
  it('Erős harci_helyzet követelmény hiánya: a manőver nem választható (SimHiba)', () => {
    const felállás = { lépés: 'manőver', ki: 'a', cél: 'b', manőver: 'felállás_földről' } as const;
    expect(() => végrehajt(világ(), felállás, 0, data)).toThrow(/nem választható.*Földön fekve/);
    const fekve = végrehajt(világ(), { lépés: 'beállít', ki: 'a', mező: 'session.aktív_helyzetek', érték: [O, 'Földön fekve'] }, 0, data).világ;
    expect(végrehajt(fekve, felállás, 1, data).bejegyzés.eredmény).toMatchObject({ manőver: 'felállás_földről' });
  });
});

describe('sim Precíz támadás sebzése (md/066_05)', () => {
  type S = { sebzés?: { végrehajtás: unknown; túldobásSP: number; sebzésEh: number; sfé: number; épBónusz?: number; végsőSP: number; sp: number; páncélosztály: string } };
  const világ = (helyzetek: string[]) => {
    const k = structuredClone(data.testKarakter);
    // One Kard, lovag (modes: 0 = vágó, 1 = szúró).
    k.session = { ...k.session, sebzések: [], vé_csökkenés: 0, aktív_helyzetek: [], aktív_taktikák: [], fegyverfogás: 'egyfegyveres' };
    return kezdőVilág({ seed: 5, kör: 0, környezet: {}, harcosok: [
      { id: 'a', oldal: 0, karakter: { ...k, session: { ...k.session, aktív_helyzetek: helyzetek } } }, { id: 'b', oldal: 1, karakter: k }] }, data);
  };
  const indít = (v: Világ, manőver = 'precíz_támadás_pontra') => végrehajt(v, { lépés: 'manőver', ki: 'a', cél: 'b', manőver, követelmény: 'mind' }, 0, data).világ;
  const sebek = (v: Világ) => harcos(v, 'b').karakter.session.sebzések.length;

  it('pontra, Orvtámadásból csak E: túldobás és k20 Előny nélkül, SFÉ nélkül, +5 ÉP; az Orvtámadás utána kerül le', () => {
    const v = indít(világ(['Orvtámadás']));
    expect(v.harc?.manőver?.fázisok).toEqual(['E']);
    const r = végrehajt(v, { lépés: 'manőver_fázis', mód: 1, dobások: [10, 14] }, 1, data); // Kard, lovag: 1 = szúró
    const s = (r.bejegyzés.eredmény as unknown as S).sebzés!;
    expect([s.végrehajtás, s.túldobásSP, s.sfé, s.épBónusz, s.páncélosztály]).toEqual([null, 0, 0, 5, 'csupasz']);
    expect(s.végsőSP).toBe(Math.max(0, s.sp) + 5);
    expect(sebek(r.világ)).toBeGreaterThan(0);
    expect(harcos(r.világ, 'a').karakter.session.aktív_helyzetek).not.toContain('Orvtámadás');
  });
  it('harc közben (V, E): a V dobásából túldobás; a mód a V-é; sikertelen E: nincs sebzés', () => {
    const v = indít(világ([]), 'precíz_támadás_páncéltalan');
    const vv = végrehajt(v, { lépés: 'manőver_fázis', dobások: [20] }, 1, data).világ;
    expect(vv.harc?.manőver?.végrehajtás?.k20).toBe(20);
    expect(() => végrehajt(vv, { lépés: 'manőver_fázis', mód: 0 }, 2, data, [10])).toThrow(/V lépés/);
    const ok = végrehajt(vv, { lépés: 'manőver_fázis', dobások: [10, 14] }, 2, data);
    const s = (ok.bejegyzés.eredmény as unknown as S).sebzés!;
    expect(s.végrehajtás).toMatchObject({ k20: 20 });
    expect(s.páncélosztály).toBe('csupasz'); // uncovered area: the csupasz column (md/066_05)
    expect(s.sebzésEh).toBeGreaterThan(0);
    const nem = végrehajt(vv, { lépés: 'manőver_fázis', dobások: [1] }, 2, data);
    expect([(nem.bejegyzés.eredmény as unknown as S).sebzés, sebek(nem.világ)]).toEqual([undefined, 0]);
  });
  it('pontra: a használt fegyvermód Szúró kell (V lépés, ill. V nélkül az E-é), a vágó mód SimHiba', () => {
    expect(() => végrehajt(indít(világ([])), { lépés: 'manőver_fázis', mód: 0 }, 1, data, [20])).toThrow(/fegyvermód \(vágó-egyenes\).*Szúró/);
    expect(végrehajt(indít(világ([])), { lépés: 'manőver_fázis', mód: 1 }, 1, data, [20]).bejegyzés.eredmény).toMatchObject({ mód: { jelleg: 'szúró' } });
    expect(() => végrehajt(indít(világ(['Orvtámadás'])), { lépés: 'manőver_fázis' }, 1, data, [10, 14])).toThrow(/fegyvermód/);
  });
  it('a célpont páncél lefedettsége választja a sort (70%: -2; 100%: nem kísérelhető meg); a szituációs felülbírálja', () => {
    const fedés = (vt: number) => { const w = világ([]); return { ...w, harcosok: w.harcosok.map(h => (h.id === 'b'
      ? { ...h, karakter: { ...h.karakter, páncél: { ...h.karakter.páncél, végtagvédettség: vt } } as never } : h)) }; };
    const start = (vt: number, manőver: string, szituációs?: object) =>
      végrehajt(fedés(vt), { lépés: 'manőver', ki: 'a', cél: 'b', manőver, követelmény: 'mind', ...(szituációs ? { szituációs } : {}) } as never, 0, data);
    // Other tables (e.g. global modifiers) add their own part: compare with the 50% row chosen by hand.
    const akt = (sz?: object) => (start(1, 'precíz_támadás_páncéltalan', sz).bejegyzés.eredmény as { szitMod: { aktív: number } }).szitMod.aktív;
    expect(akt() - akt({ aktív: { 'Célpont páncél lefedettsége': 0 } })).toBe(-2); // 50 + sisak 10 + végtag 1×10 = 70%
    // Kard, másfélkezes carries "Rések között" (half-swording): even 100% coverage can be attempted (the 0 row matches first).
    const félkardStart = (vt: number) => { const w = fedés(vt); return végrehajt({ ...w, harcosok: w.harcosok.map(h => (h.id === 'a'
      ? { ...h, karakter: { ...h.karakter, fegyverek: h.karakter.fegyverek.map((f, i) => (i === 0 ? { ...f, alap: 'Kard, másfélkezes' } : f)) } } : h)) },
    { lépés: 'manőver', ki: 'a', cél: 'b', manőver: 'precíz_támadás_pontra', követelmény: 'mind' } as never, 0, data); };
    expect(félkardStart(4).világ.harc?.manőver?.szitMod.lehetetlen).toBe(false);
    expect(félkardStart(3).világ.harc?.manőver?.szitMod.lehetetlen).toBe(false);
    // Without the extra (the Tőr) 100% coverage is impossible.
    const tőrrel = (vt: number) => { const w = fedés(vt); return { ...w, harcosok: w.harcosok.map(h => (h.id === 'a'
      ? { ...h, karakter: { ...h.karakter, session: { ...h.karakter.session, aktív_fegyver: 'tőr_1' } } } : h)) }; };
    const tőrStart = (vt: number) => végrehajt(tőrrel(vt), { lépés: 'manőver', ki: 'a', cél: 'b', manőver: 'precíz_támadás_pontra', követelmény: 'mind' } as never, 0, data);
    expect(tőrStart(4).világ.harc?.manőver?.szitMod.lehetetlen).toBe(true);
    expect(tőrStart(3).világ.harc?.manőver?.szitMod.lehetetlen).toBe(false);
  });
  it('páncéltalan: SFÉ nélkül, ÉP bónusz nélkül; az sfé már nem lépés-mező', () => {
    const r = végrehajt(indít(világ(['Orvtámadás']), 'precíz_támadás_páncéltalan'), { lépés: 'manőver_fázis', dobások: [10, 14] }, 1, data);
    const s = (r.bejegyzés.eredmény as unknown as S).sebzés!;
    expect([s.sfé, s.épBónusz, s.végsőSP]).toEqual([0, undefined, Math.max(0, s.sp)]);
    expect(() => végrehajt(indít(világ([])), { lépés: 'manőver_fázis', sfé: false } as never, 1, data, [1])).toThrow(/sfé/);
  });
});

describe('sim Monte Carlo (F4d)', () => {
  const világ = kezdőVilág({ seed: 1, kör: 0, környezet: {}, harcosok: [
    { id: 'a', oldal: 0, karakter: data.testKarakter }, { id: 'b', oldal: 1, karakter: data.testKarakter }] }, data);
  it('tiszta: seb, helyzet, taktika, VÉ-csökkenés nélkül indul, a fegyverválasztás marad', () => {
    const t = tisztaVilág(világ, data);
    const s = t.harcosok[0].karakter.session;
    expect([s.sebzések, s.aktív_helyzetek, s.aktív_taktikák, s.vé_csökkenés]).toEqual([[], [], [], 0]);
    expect(s.fegyverfogás).toBe(data.testKarakter.session.fegyverfogás);
  });
  it('determinisztikus; az arányok összege 1', () => {
    const o = { n: 3, seedTól: 5, maxKör: 15 };
    const a = monteCarlo(tisztaVilág(világ, data), data, o);
    expect(monteCarlo(tisztaVilág(világ, data), data, o)).toEqual(a);
    expect(Object.values(a.győzelem).reduce((x, y) => x + y, 0)).toBeCloseTo(1);
    const h = a.harcosok.a;
    expect(h.túlélt + h.harcképtelen + h.haldoklik + h.halott).toBeCloseTo(1);
  });
});

describe('sim heterogén csapat (F4g): sablon + módosít, átlag NJK, automatikus Közrefogás, oldalstatisztika', () => {
  const kétkezes = { 'fegyverek.0.alap': 'Kard, kétkezes' };
  const világ = kezdőVilág({ seed: 1, kör: 0, környezet: {}, harcosok: [
    { id: 'a', oldal: 0, karakter: data.testKarakter }, { id: 'b', oldal: 0, karakter: data.testKarakter, njk: 'átlag' },
    { id: 'x', oldal: 1, karakter: data.testKarakter, módosít: kétkezes }] }, data);
  it('módosít: csak létező mező, a sablon nem változik', () => {
    expect(világ.harcosok[2].karakter.fegyverek[0].alap).toBe('Kard, kétkezes');
    expect(data.testKarakter.fegyverek[0].alap).toBe('Kard, lovag');
    expect(() => kezdőVilág({ seed: 1, kör: 0, környezet: {}, harcosok: [
      { id: 'a', oldal: 0, karakter: data.testKarakter, módosít: { 'tulajdonságok.szépség': 3 } }] }, data)).toThrow(SimHiba);
  });
  it('átlag NJK: 0 MP, a tiszta világban is', () => {
    const b = (v: Világ) => v.harcosok[1].karakter;
    expect(manőverMaxMP(b(világ), b(világ).session, data, 'aktív')).toBe(0);
    expect(manőverMaxMP(világ.harcosok[0].karakter, világ.harcosok[0].karakter.session, data, 'aktív')).toBeGreaterThan(0);
    const t = tisztaVilág(világ, data);
    expect(manőverMaxMP(b(t), b(t).session, data, 'aktív')).toBe(0);
  });
  it('Közrefogás: a második támadótól semleges a közrefogott Fegyverelőnye (támad / támadják), a kör után is', () => {
    const r = futtat(tisztaVilág(világ, data), [
      { lépés: 'kör_eleje' },
      // dobások [1]: misses - no Kaszabolás bonus attack in between
      { lépés: 'támadás', ki: 'a', cél: 'x', dobások: [1] }, { lépés: 'támadás', ki: 'b', cél: 'x', dobások: [1] },
      { lépés: 'támadás', ki: 'x', cél: 'a', dobások: [1] },
      { lépés: 'kör_vége' }, { lépés: 'kör_eleje' }, { lépés: 'támadás', ki: 'x', cél: 'b', dobások: [1] },
    ] as Lépés[], data);
    const fv = r.napló.filter(b => b.lépés.lépés === 'támadás').map(b => (b.eredmény as { fegyverviszony: string }).fegyverviszony);
    expect(fv).toEqual(['fegyverhátrány', 'fegyverazonosság', 'fegyverazonosság', 'fegyverazonosság']);
    expect(jelenet(r.világ, data).harcosok.find(h => h.id === 'x')?.közrefogva).toBe(true);
  });
  it('monte: oldalankénti összesítés', () => {
    const m = monteCarlo(tisztaVilág(világ, data), data, { n: 3, maxKör: 15 });
    expect(m.oldalak['0'].létszám).toBe(2);
    expect(m.oldalak['1'].átlagTalpon + m.oldalak['1'].átlagKiesett).toBeCloseTo(1);
  });
});

describe('sim Fegyverviszony: Beszorítva + Beszorítható fegyver (md/065_03_03)', () => {
  // a: Kard, lovag (nem Beszorítható), k / x: Kard, kétkezes (hossz 7, Beszorítható nagyon)
  const kétkezes = { 'fegyverek.0.alap': 'Kard, kétkezes' };
  const alap = kezdőVilág({ seed: 1, kör: 0, környezet: {}, harcosok: [
    { id: 'a', oldal: 0, karakter: data.testKarakter }, { id: 'k', oldal: 0, karakter: data.testKarakter, módosít: kétkezes },
    { id: 'x', oldal: 1, karakter: data.testKarakter, módosít: kétkezes }] }, data);
  const beszorít = (v: Világ, ...ids: string[]) => ids.reduce((w, id) => cserél(w, id, h => ({ ...h,
    karakter: { ...h.karakter, session: { ...h.karakter.session, aktív_helyzetek: ['Beszorítva'] } } })), v);
  const fv = (v: Világ, ki: string, cél: string) => párFegyverviszony(v, ki, cél, data).fv;
  it('hossz szerint: a kétkezes (7) Fegyverelőnyben a lovagkard ellen; azonos hossznál Fegyverazonosság', () => {
    expect(fv(alap, 'x', 'a')).toBe('fegyverelőny');
    expect(fv(alap, 'x', 'k')).toBe('fegyverazonosság');
  });
  it('a beszorított Beszorítható fegyveres Fegyverhátrányban, az ellenfele Fegyverelőnyben, a hossztól függetlenül', () => {
    const v = beszorít(alap, 'x');
    expect(fv(v, 'x', 'a')).toBe('fegyverhátrány');
    expect(fv(v, 'a', 'x')).toBe('fegyverelőny');
    expect(fv(v, 'x', 'k')).toBe('fegyverhátrány');
  });
  it('mindkét fél beszorított Beszorítható fegyverrel: Fegyverazonosság mindkét irányban', () => {
    const v = beszorít(alap, 'x', 'k');
    expect([fv(v, 'x', 'k'), fv(v, 'k', 'x')]).toEqual(['fegyverazonosság', 'fegyverazonosság']);
  });
  it('rövid fegyver beszorítva sem változtat a viszonyon', () => {
    expect(fv(beszorít(alap, 'a'), 'x', 'a')).toBe('fegyverelőny');
  });
});

describe('sim csapatfájl (data/schemas/csapat.yaml)', () => {
  it('forgatókönyv csapatok + harcosok: oldal, szerep, njk; átlag NJK 0 MP', () => {
    const v = forgatókönyvFájl(resolve(DIR, 'csapat-pelda.forgatokonyv.json'), data);
    expect(v.harcosok.map(h => [h.id, h.oldal, h.szerep ?? null, h.njk ?? null])).toEqual([
      ['betolakodó', 0, null, null], ['őrmester', 1, 'parancsnok', 'erős'], ['őr', 1, 'közlegény', 'átlag']]);
    const mp = (id: string) => { const k = harcos(v, id).karakter; return manőverMaxMP(k, k.session, data, 'aktív'); };
    expect(mp('őr')).toBe(0);
    expect(mp('őrmester')).toBeGreaterThan(0);
  });
  it('a csapatfájl magában is betölthető (oldal 0)', () => {
    expect(forgatókönyvFájl(resolve(DIR, 'pelda.csapat.json'), data).harcosok.map(h => h.oldal)).toEqual([0, 0]);
  });
  it('hibás csapatfájl: elgépelt mező, rossz njk, ismétlődő id', () => {
    const dir = mkdtempSync(join(tmpdir(), 'csapat-'));
    const k = resolve(__dirname, '../../../../data/karakter/test_karakter2.json');
    const próba = (cs: unknown) => { const p = join(dir, 'x.csapat.json'); writeFileSync(p, JSON.stringify(cs)); return () => forgatókönyvFájl(p, data); };
    const alap = { schema_version: 1, név: 'x', tagok: [{ id: 'a', karakter: k }] };
    expect(próba(alap)).not.toThrow();
    expect(próba({ ...alap, tagokk: [] })).toThrow(SimHiba);
    expect(próba({ ...alap, tagok: [{ id: 'a', karakter: k, szerepp: 'x' }] })).toThrow(SimHiba);
    expect(próba({ ...alap, tagok: [{ id: 'a', karakter: k, njk: 'gyenge' }] })).toThrow(SimHiba);
    expect(próba({ ...alap, tagok: [{ id: 'a', karakter: k }, { id: 'a', karakter: k }] })).toThrow(SimHiba);
  });
});

describe('sim lény-regeneráció (md/064_02_09, karakter.lény_regeneráció)', () => {
  const lény = (r: Record<string, unknown>) => kezdőVilág({ seed: 1, kör: 0, környezet: {}, harcosok: [
    { id: 'z', oldal: 0, karakter: data.testKarakter, módosít: { 'lény_regeneráció': r, 'session.vé_csökkenés': 14 } }] }, data);
  it('élőholt: kör elején a VÉ teljesen visszaáll; vámpír: ÉP / kör is', () => {
    const élőholt = végrehajt(lény({ vé_teljes: true, ép: 0 }), { lépés: 'kör_eleje' }, 0, data);
    expect(harcos(élőholt.világ, 'z').karakter.session.vé_csökkenés).toBe(0);
    expect((élőholt.bejegyzés.eredmény as { regeneráció: Record<string, number> }).regeneráció.z).toBe(14);
    const vámpír = lény({ vé_teljes: true, ép: 2 });
    const sebek = (v: Világ) => harcos(v, 'z').karakter.session.sebzések.length;
    const r = végrehajt(vámpír, { lépés: 'kör_eleje' }, 0, data);
    expect((r.bejegyzés.eredmény as { épRegeneráció: Record<string, number> }).épRegeneráció.z).toBe(2);
    expect(sebek(r.világ)).toBe(sebek(vámpír) - 2);
  });
  it('hibás érték: betöltési hiba', () => {
    expect(() => lény({ vé_teljes: 'igen', ép: 0 })).toThrow(SimHiba);
  });
});

describe('sim kezdeményezés: per_küzdelem taktika-korlát, „Lövész nyúl a fegyveréért” (md/065_02, md/150)', () => {
  const világ = kezdőVilág({ seed: 3, kör: 0, környezet: {}, harcosok: [
    { id: 'a', oldal: 0, karakter: data.testKarakter }, { id: 'b', oldal: 1, karakter: data.testKarakter }] }, data);
  const öngyilkos = { lépés: 'beállít', ki: 'a', mező: 'session.aktív_taktikák', érték: [{ név: 'Öngyilkos roham' }] } as Lépés;
  it('Öngyilkos roham: egyszer mehet, a második bejelentés (másik körben) hiba', () => {
    const egyszer = futtat(tisztaVilág(világ, data), [öngyilkos, { lépés: 'kezdeményezés' }, { lépés: 'kör_vége' }, { lépés: 'kör_eleje' }], data).világ;
    expect(egyszer.harc?.küzdelemTaktikák?.a?.['Öngyilkos roham']).toBe(1);
    expect(() => futtat(egyszer, [öngyilkos, { lépés: 'kezdeményezés' }], data)).toThrow(/max 1x \/ küzdelem/);
  });
  it('Öngyilkos roham: csere nélkül átvitt (újra be nem jelentett) taktika a következő körben nem számít újra', () => {
    const egyszer = futtat(tisztaVilág(világ, data), [öngyilkos, { lépés: 'kezdeményezés' }, { lépés: 'kör_vége' }, { lépés: 'kör_eleje' }], data).világ;
    const tovább = futtat(egyszer, [{ lépés: 'kezdeményezés' }], data).világ;
    expect(tovább.harc?.küzdelemTaktikák?.a?.['Öngyilkos roham']).toBe(1);
    expect(harcos(tovább, 'a').karakter.session.aktív_taktikák.map(t => t.név)).toEqual(['Öngyilkos roham']);
  });
  it('Roham (nekifutás): közelharci csere után hiba, Kibontakozás után újra mehet', () => {
    const roham = { lépés: 'beállít', ki: 'a', mező: 'session.aktív_taktikák', érték: [{ név: 'Roham' }] } as Lépés;
    const csere = futtat(tisztaVilág(világ, data), [roham, { lépés: 'kezdeményezés' }, { lépés: 'támadás', ki: 'a', cél: 'b' } as Lépés,
      { lépés: 'kör_vége' }, { lépés: 'kör_eleje' }], data).világ;
    expect(csere.harc?.közelharcban).toEqual(expect.arrayContaining(['a', 'b']));
    expect(() => futtat(csere, [roham, { lépés: 'kezdeményezés' }], data)).toThrow(/nekifutás/);
    const ki = futtat(csere, [{ lépés: 'manőver', ki: 'a', cél: 'b', manőver: 'kibontakozás', követelmény: 'mind' } as Lépés,
      { lépés: 'manőver_fázis', eh: 0, dobások: [1] } as Lépés], data).világ;
    expect(ki.harc?.közelharcban).toEqual(['b']);
    expect(() => futtat(ki, [roham, { lépés: 'kezdeményezés' }], data)).not.toThrow();
  });
  it('fegyverért: a támadó KÉ-je − távolság, a lövész KÉ dobása Hátrány', () => {
    const r = végrehajt(tisztaVilág(világ, data), { lépés: 'kezdeményezés', fegyverért: [{ lövész: 'b', támadó: 'a', távolság: 6, hátrány: 2 }] } as Lépés, 0, data);
    const d = (r.bejegyzés.eredmény as { dobások: { id: string; kézi: number; eh: number }[] }).dobások;
    const alap = végrehajt(tisztaVilág(világ, data), { lépés: 'kezdeményezés' }, 0, data);
    const da = (alap.bejegyzés.eredmény as { dobások: { id: string; kézi: number; eh: number }[] }).dobások;
    expect(d.find(x => x.id === 'a')!.kézi).toBe(da.find(x => x.id === 'a')!.kézi - 6);
    expect(d.find(x => x.id === 'b')!.eh).toBe(Math.max(-2, da.find(x => x.id === 'b')!.eh - 2));
    expect(() => végrehajt(világ, { lépés: 'kezdeményezés', fegyverért: [{ lövész: 'b', támadó: 'a', távolság: 6, hátrány: 3 }] } as Lépés, 0, data)).toThrow(SimHiba);
  });
});
