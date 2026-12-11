import { describe, it, expect } from 'vitest';
import { loadGameDataSync } from '../__tests__/load-gamedata';
import { kezdőVilág } from './vilag';
import { taktikaHiba } from './feloldas';
import { kombók, kombóKeresés, kombóNév } from './kombo';
import { autoFuttat } from './auto';

const data = loadGameDataSync();
const k = data.testKarakter;

describe('taktika kombók', () => {
  it('mai: mind átmegy a beállít ellenőrzésén, az üres az első', () => {
    const l = kombók(k, data, 'mai');
    expect(l[0]).toEqual([]);
    for (const c of l) expect(taktikaHiba({ ...k, session: { ...k.session, aktív_taktikák: c } }, 1, data)).toBeNull();
    expect(l.map(kombóNév)).toContain('Kiváró + Támadó 3');
    expect(l.map(kombóNév).some(n => n.includes('Támadó') && n.includes('Védő'))).toBe(false);
  });
  it('negy_kerdes: kérdésenként egy, csak magában taktika egyedül; szabad: bővebb', () => {
    const négy = kombók(k, data, 'negy_kerdes').map(kombóNév);
    expect(négy).toContain('Kiváró + Védő 3');
    expect(négy.some(n => n.includes('Kezdeményező') && n.includes('Kiváró'))).toBe(false);
    expect(négy.some(n => n.includes('Roham') && n.includes(' + '))).toBe(false);
    expect(kombók(k, data, 'szabad').length).toBeGreaterThan(négy.length);
  });
  it('rögzített kombó: körönként felkerül; a mai szabályon kívüli csak rögzítettSzabad-dal', () => {
    const v = kezdőVilág({ seed: 1, kör: 0, környezet: {}, harcosok: [{ id: 'a', oldal: 0, karakter: k }, { id: 'b', oldal: 1, karakter: k }] }, data);
    const kombó = [{ név: 'Érintő' }, { név: 'Kezdeményező' }, { név: 'Kiváró' }];
    const fel = (szabad: boolean) => autoFuttat(v, data, { irányítás: { a: 'egyszeru', b: 'egyszeru' }, maxKör: 2, rögzítettTaktika: { a: kombó }, rögzítettSzabad: szabad })
      .napló.filter(b => b.lépés.lépés === 'beállít' && b.lépés.ki === 'a').map(b => (b.lépés as { érték: unknown }).érték);
    expect(fel(true)[0]).toEqual(kombó);
    expect(fel(false)[0]).toEqual([]);
  });
  it('keresés: szűrés minden kombóra, körmérkőzés mátrix', () => {
    const v = kezdőVilág({ seed: 1, kör: 0, környezet: {}, harcosok: [{ id: 'a', oldal: 0, karakter: k }, { id: 'b', oldal: 1, karakter: k }] }, data);
    const r = kombóKeresés(v, data, { ki: 'a', szabály: 'mai', n: 1, top: 3, nDöntő: 1, maxKör: 5 });
    expect(r.szűrés).toHaveLength(r.kombóSzám);
    expect(r.döntő?.mátrix).toHaveLength(3);
    expect(r.döntő?.mátrix[0][0]).toBeNull();
  });
});
