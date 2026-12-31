import { describe, it, expect } from 'vitest';
import { isTaktikaAllowed, taktikaTiltásOka, véTúllép } from './taktika-megkotes';
import { harcFejlécÉrtékek } from '../harc/harc-fejlec-calc';
import { loadGameDataSync } from '../../__tests__/load-gamedata';
import type { AktívTaktika, Karakter, Session } from '../types';

const data = loadGameDataSync();
const k = data.testKarakter;
const session = (aktív_taktikák: AktívTaktika[] = [], aktív_helyzetek: string[] = []): Session => ({ ...k.session, aktív_taktikák, aktív_helyzetek });
const oka = (név: string, s: Session = session(), karakter: Karakter = k) => taktikaTiltásOka(név, s, karakter, data);

/** „1 támadás": `támadások min 2` - a Harc fül aktív fegyverének támadásszáma dönt (rules.json fegyver_támadások). */
describe('megkötés: támadások min', () => {
  const gyorsasággal = (gyorsaság: number) => {
    const karakter = { ...k, tulajdonságok: { ...k.tulajdonságok, gyorsaság } };
    return { karakter, támadások: harcFejlécÉrtékek(data, karakter, session()).ctx!.result.támadások };
  };
  it('a Gyorsaság (harckeret) is számít: egy támadással tiltott, kettővel nem', () => {
    const lassú = gyorsasággal(-5), gyors = gyorsasággal(20);
    expect([lassú.támadások, gyors.támadások >= 2]).toEqual([1, true]);
    expect(oka('1 támadás', session(), lassú.karakter)).toBe('min. 2 támadás kell (most 1)');
    expect(oka('1 támadás', session(), gyors.karakter)).toBeNull();
  });
});

describe('megkötés: harci helyzet, harcmodor', () => {
  it('tiltott / szükséges helyzet', () => {
    expect(oka('Védő', session([], ['Meglepetés']))).toBe('Meglepetés helyzetben tiltott');
    expect(oka('(Lég)Lovas roham')).toBe('Lovas harc / Léglovas harc helyzet szükséges');
    expect(oka('(Lég)Lovas roham', session([], ['Lovas harc']))).toBe('Lovas harc fortély szükséges');
    const fortéllyal = (id: string) => ({ ...k, fortélyok: [...k.fortélyok, { id, fok: 1 }] }) as Karakter;
    expect(oka('(Lég)Lovas roham', session([], ['Lovas harc']), fortéllyal('lovas_harc'))).toBeNull();
    expect(oka('(Lég)Lovas roham', session([], ['Lovas harc']), fortéllyal('léglovas_harc'))).toBe('Lovas harc fortély szükséges');
  });
  it('minden taktikát tiltó helyzet (Orvtámadás)', () => {
    expect(oka('Visszafogott', session([], ['Orvtámadás']))).toBe('Orvtámadás helyzet minden taktikát tilt');
  });
  it('tiltott harcmodor: a kézben lévő fegyveré', () => {
    const ostorral = { ...k, fegyverek: k.fegyverek.map(f => (f.id === k.session.aktív_fegyver ? { ...f, alap: 'Ostor' } : f)) };
    expect(oka('Roham', session(), ostorral)).toBe('ostorharc harcmodorral tiltott');
    expect(oka('Roham')).toBeNull();
  });
  it('ismeretlen taktika tiltott; az isTaktikaAllowed ugyanezt a listát nézi', () => {
    expect(oka('Nincs ilyen')).toBe('ismeretlen taktika');
    expect([isTaktikaAllowed('Nincs ilyen', session(), k, data), isTaktikaAllowed('Támadó', session(), k, data)]).toEqual([false, true]);
  });
});

/** Kitartott célzás `szűrő_harcmodorok: [íjászat, lövészet]` - csak íj / lőfegyverrel. */
describe('megkötés: távfegyver', () => {
  const távfegyverrel = (alap: string): Karakter => ({ ...k, távfegyverek: [{ id: 't0', alap, idea: 0 }] });
  const s = (taktikák: AktívTaktika[] = []): Session => ({ ...session(taktikák), aktív_távfegyver: 't0' });

  it('szűrő_harcmodorok: íjjal szabad, hajító fegyverrel vagy fegyver nélkül nem', () => {
    expect(oka('Kitartott célzás', s(), távfegyverrel('Rövid íj'))).toBeNull();
    expect(oka('Kitartott célzás', s(), távfegyverrel('Dárda'))).toBe('íjászat / lövészet harcmodorú távfegyver kell');
    expect(oka('Kitartott célzás', s(), { ...k, távfegyverek: [] })).toMatch(/harcmodorú távfegyver kell/);
  });

  // Regresszió: kombó_mód=whitelist, üres listával. A már aktív taktikára is hívjuk (useTaktikaInvalidation): önmaga
  // jelenléte nem buktathatja, különben betöltéskor kiesne.
  it('a már aktív, mással nem kombinálható taktika önmaga mellett engedélyezett', () => {
    expect(oka('Kitartott célzás', s([{ név: 'Kitartott célzás' }]), távfegyverrel('Rövid íj'))).toBeNull();
  });

  it('távfegyver_kategória (az adatban most egy taktika sem használja): injektált megkötés', () => {
    const taktika = { ...data.taktikak.find(t => t.név === 'Visszafogott')!, név: 'Teszt', megkötések: [{ típus: 'távfegyver_kategória', mód: 'szükséges', érték: ['hajító'] }] };
    const bővített = { ...data, taktikak: [...data.taktikak, taktika] } as typeof data;
    expect(taktikaTiltásOka('Teszt', s(), távfegyverrel('Dárda'), bővített)).toBeNull();
    expect(taktikaTiltásOka('Teszt', s(), távfegyverrel('Rövid íj'), bővített)).toBe('hajító kategóriájú távfegyver kell');
  });
});

describe('kombó-listák', () => {
  it('a másik listája, a saját üres lista és a saját lista is kizárhat', () => {
    expect(oka('Támadó', session([{ név: 'Roham' }]))).toBe('nem kombinálható ezzel: Roham');
    expect(oka('Lövéskitérés', session([{ név: '1 támadás' }]))).toBe('nem kombinálható ezzel: 1 támadás');
    expect(oka('Kezdeményező', session([{ név: 'Támadó', fok: 3 }]))).toBeNull();
  });
});

describe('VÉ-eltolás ökölszabály ±12 (md/010_11): túllépő kombináció nem választható', () => {
  it('Kezdeményező (-3) + Támadó MAX 5 (-10) = -13: tiltott; Támadó 3 (-6) mellé szabad', () => {
    expect(véTúllép([{ név: 'Támadó', fok: 5 }], 'Kezdeményező', undefined, data)).toBe(true);
    expect(véTúllép([{ név: 'Támadó', fok: 3 }], 'Kezdeményező', undefined, data)).toBe(false);
    expect(véTúllép([{ név: 'Támadó', fok: 4 }], 'Kezdeményező', undefined, data)).toBe(false);
    expect(oka('Kezdeményező', session([{ név: 'Támadó', fok: 5 }]))).toBe('VÉ-eltolás ±12 fölé menne');
  });
  it('Támadó MAX 6 egyedül (-12) belefér', () => {
    expect(véTúllép([], 'Támadó', 6, data)).toBe(false);
  });
});
