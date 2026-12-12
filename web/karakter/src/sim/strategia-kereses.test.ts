import { describe, it, expect } from 'vitest';
import { readdirSync } from 'fs';
import { resolve } from 'path';
import { loadGameDataSync } from '../__tests__/load-gamedata';
import { forgatókönyvFájl, harcos, kezdőVilág } from './vilag';
import { autoFuttat } from './auto';
import { SimHiba } from './kocka';
import { AI_STRATÉGIA, stratégiaEllenőrzés, stratégiaKombó, type Stratégia } from './szabaly-strategia';
import { stratégiaKeresés } from './strategia-kereses';

const data = loadGameDataSync();
const k = data.testKarakter;
const DIR = resolve(__dirname, 'helyzetkeszlet');

describe('állapotfüggő stratégia', () => {
  const v = kezdőVilág({ seed: 1, kör: 0, környezet: {}, harcosok: [{ id: 'a', oldal: 0, karakter: k }, { id: 'b', oldal: 1, karakter: k }] }, data);
  const s: Stratégia = [
    { ha: { célVéCsökkenés: ['>=', 100] }, akkor: [{ név: 'Védő', fok: 3 }] },
    { ha: { ellenfélSzám: ['=', 1], fegyverviszony: ['=', 'fegyverazonosság'] }, akkor: [{ név: 'Kiváró' }] },
    { ha: {}, akkor: [] },
  ];
  it('az első teljesülő szabály kombója', () => expect(stratégiaKombó(s, v, 'a', data)).toEqual([{ név: 'Kiváró' }]));
  it('bemenet-ellenőrzés', () => {
    expect(() => stratégiaEllenőrzés({})).toThrow(SimHiba);
    expect(() => stratégiaEllenőrzés([{ ha: { nincsIlyen: ['<', 1] }, akkor: [] }])).toThrow(/ismeretlen mező/);
    expect(() => stratégiaEllenőrzés([{ ha: { kör: ['~', 1] }, akkor: [] }])).toThrow(SimHiba);
    expect(stratégiaEllenőrzés(s)).toBe(s);
  });
  it('a harcban körönként felkerül', () => {
    const r = autoFuttat(v, data, { irányítás: { a: 'egyszeru', b: 'egyszeru' }, maxKör: 2, stratégia: { a: s } });
    const be = r.napló.filter(b => b.lépés.lépés === 'beállít' && b.lépés.ki === 'a');
    expect(be.length).toBeGreaterThan(0);
    expect((be[0].lépés as { érték: unknown }).érték).toEqual([{ név: 'Kiváró' }]);
  });
});

describe('taktikai_ai: AI_STRATÉGIA', () => {
  const v = kezdőVilág({ seed: 1, kör: 0, környezet: {}, harcosok: [{ id: 'a', oldal: 0, karakter: k }, { id: 'b', oldal: 1, karakter: k }] }, data);
  it('"max" fok: a karakter legmagasabb elérhető foka', () => {
    const s: Stratégia = [{ ha: {}, akkor: [{ név: 'Támadó', fok: 'max' }] }];
    expect(stratégiaKombó(s, v, 'a', data)).toEqual([{ név: 'Támadó', fok: 4 }]); // test karakter: Harcmodor 8 → MAX 4
  });
  it('a taktikai_ai körönként az AI_STRATÉGIA kombóját jelenti be', () => {
    const r = autoFuttat(v, data, { irányítás: { a: 'taktikai_ai', b: 'egyszeru' }, maxKör: 1 });
    const be = r.napló.find(b => b.lépés.lépés === 'beállít' && b.lépés.ki === 'a');
    expect((be?.lépés as { érték: unknown }).érték).toEqual(stratégiaKombó(AI_STRATÉGIA, v, 'a', data));
  });
});

describe('helyzetkészlet és stratégia-keresés', () => {
  const fájlok = readdirSync(DIR).filter(f => f.endsWith('.forgatokonyv.json'));
  it('minden helyzet betölthető, tiszta "a" tesztalannyal', () => {
    expect(fájlok.length).toBeGreaterThanOrEqual(8);
    for (const f of fájlok) {
      const a = harcos(forgatókönyvFájl(resolve(DIR, f), data), 'a').karakter.session;
      expect(a.sebzések).toEqual([]);
      expect(a.aktív_taktikák).toEqual([]);
    }
  });
  it('kis keresés: kimenet-szerkezet', () => {
    const helyzetek = [{ név: 'h1', világ: forgatókönyvFájl(resolve(DIR, 'h1_semleges.forgatokonyv.json'), data) }];
    const r = stratégiaKeresés(data, { helyzetek, ki: 'a', szabály: 'mai', n: 1, jelölt: 2, nVégső: 1, maxKör: 3 });
    expect(Object.keys(r.stratégia)).toHaveLength(4);
    expect(r.helyzetek).toHaveLength(1);
    expect(r.jelöltek.length).toBeGreaterThanOrEqual(2);
  });
});
