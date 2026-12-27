import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import { loadGameDataSync } from '../__tests__/load-gamedata';
import { calcHarcComputed } from './harc/harc-computed';
import type { Karakter, Session } from './types';
import { gyűjtStátuszEffektek } from './effekt';
import { collectDobásInfo, netElőnySzint } from './harc/combat-roll-info';
import { getMinFegyverhosszWarning } from './taktika/helyzet-helpers';

/** Helyzet-hatások saját oldali alkalmazása (§42 4a) - valós adat, teszt-karakter. */
describe('helyzet-effektek: VÉ a harcértékbe, vé_csökkentés a popup-bővítésbe', () => {
  const data = loadGameDataSync();
  const k: Karakter = JSON.parse(readFileSync(resolve(__dirname, '../../../../data/karakter/test_karakter2.json'), 'utf-8'));
  const hc = (helyzetek: string[]) => {
    const session = { ...k.session, aktív_helyzetek: helyzetek } as Session;
    return calcHarcComputed(data, { ...k, session }, session);
  };

  it('Láthatatlan - teljesen: VÉ +10, VÉ-csökkentés +2; a max VÉ-csökkenés is 10-zel nő', () => {
    const ki = hc([]), be = hc(['Láthatatlan - teljesen']);
    expect(be.helyzetMods.VÉ).toBe(10);
    expect(be.helyzetVéCsökkentés).toEqual([{ forrás: 'Láthatatlan - teljesen', érték: 2 }]);
    expect(be.maxVéCsökk - ki.maxVéCsökk).toBe(10);
  });

  it('Lovas / Léglovas harc: a fegyverhossz +2 képzetlenül is jár (md/067_01)', () => {
    const hossz = (helyzetek: string[]) => {
      const session = { ...k.session, aktív_helyzetek: helyzetek } as Session;
      return calcHarcComputed(data, { ...k, session, fortélyok: [] }, session).fortelyMods['fegyverhossz'] ?? 0;
    };
    expect([[], ['Lovas harc'], ['Léglovas harc']].map(hossz)).toEqual([0, 2, 2]);
  });

  it('Lovas / Léglovas harc: a minimum fegyverméret (3) képzetlenül is figyelmeztet', () => {
    const jelez = (hid: string, alap: string, fok: number) => {
      const fegyver = { ...k.fegyverek[0], id: 'próba', alap };
      const kk = { ...k, fegyverek: [fegyver], fortélyok: fok ? [{ id: hid, fok, elem: '' }] : [] } as Karakter;
      return getMinFegyverhosszWarning(`harci_helyzet:${hid}`, kk, { ...k.session, aktív_fegyver: 'próba' } as Session, data) !== '';
    };
    for (const hid of ['lovas_harc', 'léglovas_harc'])
      for (const fok of [0, 1]) expect([jelez(hid, 'Tőr', fok), jelez(hid, 'Kard, hosszú', fok)]).toEqual([true, false]);
    expect(jelez('magasabbról', 'Tőr', 0)).toBe(false);
  });

  it('VÉ csökkentés bónusz max +3: Láthatatlan - teljesen + Meglepetés (2 + 2) → vágó sor -1', () => {
    expect(hc(['Láthatatlan - teljesen', 'Meglepetés']).helyzetVéCsökkentés).toEqual([
      { forrás: 'Láthatatlan - teljesen', érték: 2 }, { forrás: 'Meglepetés', érték: 2 }, { forrás: 'Bónusz max +3', érték: -1 }]);
    expect(hc(['Láthatatlan - részlegesen', 'Meglepetés']).helyzetVéCsökkentés.reduce((s, h) => s + h.érték, 0)).toBe(3);
  });

  it('Vakharc nullázza a Láthatatlant (md/065_03_01): sötétben mindkettőt, félhomályban csak a részlegeset; a Hátrány marad', () => {
    const té = (helyzetek: string[], fok = 0) => {
      const session = { ...k.session, fegyverfogás: 'egyfegyveres', aktív_taktikák: [], aktív_státuszok: [], aktív_helyzetek: helyzetek } as Session;
      const kf = { ...k, session, fortélyok: fok ? [{ id: 'vakharc_fejlesztése', fok }] : [] } as Karakter;
      return netElőnySzint(collectDobásInfo(session, kf, data).téHatások);
    };
    const R = 'Láthatatlan - részlegesen', T = 'Láthatatlan - teljesen', F = 'Vakharc - félhomályban', S = 'Vakharc - sötétben';
    const kép = (h: string[]) => [té(h), hc(h).helyzetMods.VÉ, hc(h).helyzetVéCsökkentés.length];
    expect([[R], [T], [R, F], [T, F], [R, S], [S, T]].map(kép)).toEqual([[1, 5, 1], [2, 10, 1], [-1, 0, 0], [1, 10, 1], [-2, 0, 0], [-2, 0, 0]]);
    // Vakharc fejlesztése: never turns the Hátrány into Előny.
    expect([0, 1, 2, 3].map(fok => [té([F], fok), té([S], fok), té([], fok)])).toEqual([[-1, -2, 0], [0, -1, 0], [0, 0, 0], [0, 0, 0]]);
  });

  it('Takarásban: VÉ +5; Meglepetés: csak VÉ-csökkentés +2; helyzet nélkül semmi', () => {
    expect(hc(['Takarásban harcolás']).helyzetMods.VÉ).toBe(5);
    expect([hc(['Meglepetés']).helyzetMods.VÉ, hc(['Meglepetés']).helyzetVéCsökkentés]).toEqual([0, [{ forrás: 'Meglepetés', érték: 2 }]]);
    expect([hc([]).helyzetMods.VÉ, hc([]).helyzetVéCsökkentés]).toEqual([0, []]);
  });
});

describe('státusz-effektek (§42 4b-2)', () => {
  const data = loadGameDataSync();
  // teszt3: a Meneth 2 támadás/kör (a korlát-teszt így nem teljesülhet üresen)
  const k: Karakter = JSON.parse(readFileSync(resolve(__dirname, '../../../../data/karakter/test_karakter3.json'), 'utf-8'));
  const hc = (státuszok: string[]) => {
    const session = { ...k.session, aktív_státuszok: státuszok, aktív_helyzetek: [] } as Session;
    return calcHarcComputed(data, { ...k, session }, session);
  };

  it('gyűjtStátuszEffektek: fok-hatások, alkategóriás cél-kiegészítéssel; ismeretlen bejegyzés kimarad', () => {
    const eff = gyűjtStátuszEffektek({ aktív_státuszok: ['fizikai (2)', 'nincs ilyen'] } as Session, data);
    expect(eff.some(e => e.cél === 'vé_veszteség' && e.mód === 'szorzó' && e.érték === 2 && e.forrás.név === 'Fizikai (2)')).toBe(true);
  });

  it('Zavar (1): max 1 támadás minden fegyversoron; a VÉ-veszteség szorzó a Fizikai (2)-ből jön', () => {
    const ki = hc([]), be = hc(['zavar (1)']);
    const meneth = (h: ReturnType<typeof hc>) => h.fegyverResults.find(r => r.fegyver_név === 'Meneth')!.támadások;
    expect([meneth(ki), meneth(be)]).toEqual([2, 1]);
    expect(be.fegyverResults.every(r => r.támadások <= 1 && r.módok.every(m => m.támadások <= 1))).toBe(true);
    expect([hc(['fizikai (2)']).véVeszSzorzó, hc(['fizikai (2)']).véVeszSzorzóForrás]).toEqual([2, 'Fizikai (2)']);
  });

  it('Eszmélet (1): 1 támadás elvesztése (-1, minimum 1) minden fegyversoron', () => {
    const ki = hc([]), be = hc(['eszmélet (1)']);
    const sorok = (h: ReturnType<typeof hc>) => h.fegyverResults.map(r => r.támadások);
    expect(sorok(be)).toEqual(sorok(ki).map(t => Math.max(1, t - 1)));
  });
});

describe('fortély-módosítók soronként (§42 4b-3)', () => {
  const data = loadGameDataSync();
  const k: Karakter = JSON.parse(readFileSync(resolve(__dirname, '../../../../data/karakter/test_karakter2.json'), 'utf-8'));
  // fegyverek: Kard, lovag (hossz 3, Kardvívás), Tőr (hossz 1, Közelharc); pajzs: közepes
  const sorok = (fortély: string, fok: number, session: Partial<Session>) => {
    const s = { ...k.session, fegyverfogás: 'egyfegyveres', aktív_fegyver_bal: '', aktív_taktikák: [], aktív_státuszok: [], aktív_helyzetek: [], ...session } as Session;
    const kar = { ...k, session: s, fortélyok: [...k.fortélyok.filter(f => f.id !== fortély), { id: fortély, fok, elem: '' }] } as Karakter;
    return Object.fromEntries(calcHarcComputed(data, kar, s).fegyverResults.map(r => [r.fegyver_név, r.fortély]));
  };

  it('Belharcos 1: a bónusz csak a nem tiltott sorokon - a kézben lévő fegyvertől függetlenül', () => {
    for (const aktív of ['kard_lovag_1', 'tőr_1']) {
      const r = sorok('belharcos', 1, { aktív_helyzetek: ['Belharci helyzet'], aktív_fegyver: aktív });
      expect([r['Tőr']?.TÉ, r['Tőr']?.VÉ, r['Puszta kéz']?.TÉ]).toEqual([2, 2, 2]);
      expect([r['Kard, lovag']?.TÉ, r['Kard, lovag']?.VÉ]).toEqual([0, 0]);
    }
  });

  it('Pajzshasználat 2: a +2 TÉ/VÉ/SP csak a pajzs saját során (a kézben lévő fegyvertől függetlenül)', () => {
    for (const aktív of ['pajzs', 'kard_lovag_1']) {
      const r = sorok('pajzshasználat', 2, { aktív_fegyver: aktív });
      const pajzs = Object.keys(r).find(n => n.includes('Pajzs'))!;
      expect([r[pajzs]?.TÉ, r[pajzs]?.VÉ, r[pajzs]?.SP]).toEqual([2, 2, 2]);
      expect([r['Kard, lovag']?.TÉ, r['Tőr']?.SP]).toEqual([0, 0]);
    }
  });
});
