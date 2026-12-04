import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'fs';
import { resolve } from 'path';
import { loadGameDataSync } from '../__tests__/load-gamedata';
import { forgatókönyvFájl, kezdőVilág } from './vilag';
import { futtat, végrehajt, visszajátszik, type Lépés, type NaplóBejegyzés } from './feloldas';
import { SimHiba } from './kocka';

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
  it('automatikus státusz: betöltéskor felkerül, kézi törlés megmarad, forrás-változásra újra', () => {
    // test_karakter2: metal armour → Akadály → Fizikai (1), like the app's useAkadalyStatusz.
    expect(világ.harcosok[0].karakter.session.aktív_státuszok).toContain('fizikai (1)');
    const kézi = végrehajt(világ, { lépés: 'beállít', ki: 'a', mező: 'session.aktív_státuszok', érték: [] }, 0, data);
    expect(kézi.világ.harcosok[0].karakter.session.aktív_státuszok).toEqual([]);
    // Akadály off (not travelling, md/010_03_07) → source 0, then on again → re-applied.
    const felsz = data.testKarakter.felszerelés;
    const nyugton = végrehajt(kézi.világ, { lépés: 'beállít', ki: 'a', mező: 'felszerelés', érték: { ...felsz, úton: false } }, 1, data);
    const vissza = végrehajt(nyugton.világ, { lépés: 'beállít', ki: 'a', mező: 'felszerelés', érték: felsz }, 2, data);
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
    const alap = fut({ lépés: 'szituáció', szituáció: 'eses_magasbol', ki: 'a', tulajdonság: 'ügyesség', sor: 5 }, [5]).bejegyzés.eredmény as Record<string, number>;
    const kő = fut({ lépés: 'szituáció', szituáció: 'eses_magasbol', ki: 'a', tulajdonság: 'ügyesség', sor: 5, módosítók: ['kő'] }, [5]).bejegyzés.eredmény as Record<string, number>;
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
});
