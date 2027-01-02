import { describe, it, expect } from 'vitest';
import { loadGameDataSync, loadTestKarakter } from '../../__tests__/load-gamedata';
import { calcHarcComputed } from './harc-computed';
import { elsődlegesMód } from './fegyver-helpers';
import { collectDobásInfo, collectCéDobásInfo, collectKéDobásInfo, collectManőverEllenpróbaHatások, harcképtelenForrások, tiltók, manőverTiltásOka, helyzetDobásMegjegyzések, fegyverSpBónuszok, netElőnySzint, sebzésPáncélDelta, távjellegMátrixKulcs, type DobásHatás } from './combat-roll-info';
import type { Session, Karakter } from '../types';
import type { GameData } from '../data-loader';
import type { SebzésjellegPáncélMátrix, FegyverAlap } from '../data-types';
import { fortélyDef, taktikaDef } from '../lookup';
import { státuszKulcs } from '../statusz';

const data = loadGameDataSync();
const alap = loadTestKarakter(2);

// Minimal fixtures - only the fields collectDobásInfo touches for the taktika path.
function makeData(): GameData {
  return {
    harciHelyzetek: [],
    fegyverek: [],
    statuszok: [],
    fortelySummaries: [],
    konstansok: {},
    taktikak: [
      {
        // Non-fokozatos taktika with structured Hátrány-2 on sebzésdobás (Visszafogott shape).
        név: 'Visszafogott',
        feltétel_kulcs: 'taktika:visszafogott',
        fokozatos: false,
        módosítók: { TÉ: -10 },
        hatások: [{ mód: 'hátrány', érték: -2, cél: 'sebzésdobás', megjegyzés: 'Sebzésdobás: Hátrány-2' }],
        kombó_mód: 'whitelist',
        kombó_lista: [],
      },
    ],
  } as unknown as GameData;
}

const session = {
  aktív_helyzetek: [],
  aktív_taktikák: [{ név: 'Visszafogott' }],
  aktív_státuszok: [],
  fegyverfogás: 'egykezes',
} as unknown as Session;

const karakter = { fortélyok: [], fegyverek: [] } as unknown as Karakter;

describe('collectDobásInfo - nem-fokozatos taktika strukturált hatás', () => {
  it('a Visszafogott Hátrány-2 eljut a sebzésHatások közé', () => {
    const info = collectDobásInfo(session, karakter, makeData());
    const h = info.sebzésHatások.find(x => x.forrás === 'Visszafogott');
    expect(h).toBeDefined();
    expect(h!.operátor).toBe('hátrány');
    expect(h!.érték).toBe(-2);
    expect(h!.cél).toBe('sebzésdobás');
  });

  it('a nettó előny/hátrány szint -2 (Hátrány-2)', () => {
    const info = collectDobásInfo(session, karakter, makeData());
    expect(netElőnySzint(info.sebzésHatások)).toBe(-2);
  });
});

describe('collectDobásInfo - Erő-követelmény (md/064_02_06)', () => {
  const karakterGyenge = { fortélyok: [], fegyverek: [], tulajdonságok: { erő: 1 } } as unknown as Karakter;
  const karakterErős = { fortélyok: [], fegyverek: [], tulajdonságok: { erő: 3 } } as unknown as Karakter;
  const nehézFegyver = data.fegyverek.find(f => f.név === 'Alabárd')!;   // nehéz: Erő 2
  const sessionNincsTaktika = { aktív_helyzetek: [], aktív_taktikák: [], aktív_státuszok: [], fegyverfogás: 'egykezes' } as unknown as Session;

  it('Hátrány-1 a Támadó dobásra, ha a karakter Ereje a követelmény alatt van', () => {
    const info = collectDobásInfo(sessionNincsTaktika, karakterGyenge, makeData(), nehézFegyver);
    const h = info.téHatások.find(x => x.forrás.includes('hiányzik: Erő'));
    expect(h).toBeDefined();
    expect(h!.forrás).toBe('Alabárd\n(hiányzik: Erő 2)');
    expect(h!.operátor).toBe('hátrány');
    expect(h!.érték).toBe(-1);
  });

  it('nincs büntetés, ha a karakter Ereje eléri a követelményt', () => {
    const info = collectDobásInfo(sessionNincsTaktika, karakterErős, makeData(), nehézFegyver);
    expect(info.téHatások.find(x => x.forrás.includes('hiányzik: Erő'))).toBeUndefined();
  });

  it('pajzs mint fegyver (valódi adat): Kis nincs, Közepes Erő 1, Nagy Erő 2', () => {
    const { fegyverek } = data;
    const hiány = (név: string, k: Karakter) => collectDobásInfo(sessionNincsTaktika, k, makeData(), fegyverek.find(f => f.név === név))
      .téHatások.filter(x => x.forrás.includes('hiányzik: Erő')).map(x => x.érték);
    const erőNélkül = { fortélyok: [], fegyverek: [], tulajdonságok: { erő: 0 } } as unknown as Karakter;
    expect(['Kis Pajzs', 'Közepes Pajzs', 'Nagy Pajzs'].map(n => hiány(n, erőNélkül))).toEqual([[], [-1], [-1]]);
    expect(['Közepes Pajzs', 'Nagy Pajzs'].map(n => hiány(n, karakterGyenge))).toEqual([[], [-1]]);
  });

  it('nincs büntetés, ha nincs átadva aktív fegyver', () => {
    const info = collectDobásInfo(sessionNincsTaktika, karakterGyenge, makeData());
    expect(info.téHatások.find(x => x.forrás.includes('hiányzik: Erő'))).toBeUndefined();
  });
});

describe('netElőnySzint - előjeles összegzés (Math.abs nélkül)', () => {
  it('előny (+), hátrány (−), enyhít (+) előjeles értékei nettósítva', () => {
    const hatások: DobásHatás[] = [
      { forrás: 'a', cél: 'té_dobás', operátor: 'előny', érték: 2 },
      { forrás: 'b', cél: 'té_dobás', operátor: 'hátrány', érték: -1 },
      { forrás: 'c', cél: 'té_dobás', operátor: 'enyhít', érték: 1 },
    ];
    expect(netElőnySzint(hatások)).toBe(2); // 2 + (−1) + 1 = 2
  });

  it('clamp [-2,+2]: három Hátrány−1 → −2', () => {
    const hatások: DobásHatás[] = [
      { forrás: 'a', cél: 'té_dobás', operátor: 'hátrány', érték: -1 },
      { forrás: 'b', cél: 'té_dobás', operátor: 'hátrány', érték: -1 },
      { forrás: 'c', cél: 'té_dobás', operátor: 'hátrány', érték: -1 },
    ];
    expect(netElőnySzint(hatások)).toBe(-2);
  });
});

describe('sebzésPáncélDelta', () => {
  const mátrix: SebzésjellegPáncélMátrix = {
    matrix: {
      'vágó-íves': { csupasz: 3, puha: 2, bor: 0, lanc: -2, merev: -4 },
    },
    struktúra_osztály: { lemez: 'merev' },
  };

  it('lookup: jelleg × osztály → SP delta', () => {
    expect(sebzésPáncélDelta(mátrix, 'vágó-íves', 'merev')).toBe(-4);
    expect(sebzésPáncélDelta(mátrix, 'vágó-íves', 'csupasz')).toBe(3);
  });

  it('ismeretlen jelleg vagy hiányzó jelleg → 0', () => {
    expect(sebzésPáncélDelta(mátrix, 'zúzó', 'merev')).toBe(0);
    expect(sebzésPáncélDelta(mátrix, undefined, 'merev')).toBe(0);
  });
});

describe('távjellegMátrixKulcs', () => {
  const m: SebzésjellegPáncélMátrix = {
    matrix: {
      'szúró': { csupasz: 2, puha: 3, bor: 1, lanc: 0, merev: -3 },
      'vágó-egyenes': { csupasz: 1, puha: 1, bor: 0, lanc: -2, merev: -4 },
      'zúzó': { csupasz: 0, puha: 0, bor: 1, lanc: 3, merev: 3 },
    },
    struktúra_osztály: { lemez: 'merev' },
  };

  it('kanonikus betűk (extrak.schema.yaml S/V/Z) → mátrix teljes-szavas kulcs', () => {
    expect(távjellegMátrixKulcs('S')).toBe('szúró');
    expect(távjellegMátrixKulcs('V')).toBe('vágó-egyenes');
    expect(távjellegMátrixKulcs('Z')).toBe('zúzó');
  });

  it('a kulcsok ténylegesen léteznek a mátrixban (lookup nem 0-ra esik vissza)', () => {
    // szúró a merev páncélon −3 (a mátrix szúró sora) - bizonyítja, hogy a kulcs stimmel
    expect(sebzésPáncélDelta(m, távjellegMátrixKulcs('S'), 'merev')).toBe(-3);
    expect(sebzésPáncélDelta(m, távjellegMátrixKulcs('Z'), 'lanc')).toBe(3);
  });

  it('spec vagy ismeretlen → undefined (nincs páncélmátrix-interakció → nincs választó)', () => {
    expect(távjellegMátrixKulcs('spec')).toBeUndefined();
    expect(távjellegMátrixKulcs('')).toBeUndefined();
  });
});
// Fegyverfüggő SP-bónuszok a bontásban (2026-10-18): a kézben lévő fegyver kulcsaival, valódi adaton.
describe('collectDobásInfo - Pajzshasználat / Mesterfegyver SP a bontásban', () => {
  const session = { ...alap.session, aktív_taktikák: [], aktív_helyzetek: [], aktív_státuszok: [] } as Session;
  const sp = (fortély: { id: string; fok: number; elem: string }, fegyverNév: string) => {
    const k = { ...alap, fortélyok: [fortély], session } as Karakter;
    return collectDobásInfo(session, k, data, data.fegyverek.find(f => f.név === fegyverNév)).spBónuszok;
  };
  const pajzs = data.fegyverek.find(f => f.kategória === 'pajzs')!;
  const kard = data.fegyverek.find(f => f.kategória !== 'pajzs')!;

  it('Pajzshasználat (2): +2 csak pajzzsal', () => {
    expect(sp({ id: 'pajzshasználat', fok: 2, elem: '' }, pajzs.név)).toEqual([{ forrás: 'Pajzshasználat', érték: 2 }]);
    expect(sp({ id: 'pajzshasználat', fok: 2, elem: '' }, kard.név)).toEqual([]);
  });

  it('Mesterfegyver + Erőbónusz: a fegyver-mód saját SP-tagjaiból (fegyverSpBónuszok), csak a megjelölt fegyverre', () => {
    const mf = data.konstansok.mesterfegyver_bónuszok.find(b => b.fok === 2)!.SP;
    const k = { ...alap, fortélyok: [{ id: 'mesterfegyver', fok: 2, elem: kard.név }], fegyverek: [{ ...alap.fegyverek[0], alap: kard.név }], session } as Karakter;
    const r = calcHarcComputed(data, k, session).fegyverResults.find(x => x.fegyver_név === kard.név)!;
    const erő = Math.min(k.tulajdonságok.erő, elsődlegesMód(kard).Erőlimit);
    expect(fegyverSpBónuszok(r, kard.név)).toEqual([
      ...(erő ? [{ forrás: 'Erőbónusz', érték: erő }] : []),
      { forrás: `Mesterfegyver - ${kard.név}`, érték: mf },
    ]);
    // Minden mód SP-je tartalmazza a tagokat: SP − erő − mf = a mód nélkülük számolt SP-je
    const k0 = { ...k, fortélyok: [], tulajdonságok: { ...k.tulajdonságok, erő: 0 } } as Karakter;
    const r0 = calcHarcComputed(data, k0, session).fegyverResults.find(x => x.fegyver_név === kard.név)!;
    r.módok.forEach((m, i) => expect(m.SP - m.sp_erőbónusz - m.sp_mf).toBe(r0.módok[i].SP));
  });
});

// A korábbi 3 rejtett eltérés (DEVSTATE, 2026-10-18) - ma egyik sem fordul elő az adatban, ezért szintetikus
// adat-kiegészítéssel (a valódi GameData klónján) rögzítve, hogy a közös gyűjtőn mindhárom helyesen működik.
describe('collectDobásInfo - a korábbi rejtett eltérések', () => {
  const üres = { ...alap.session, aktív_taktikák: [], aktív_helyzetek: [], aktív_státuszok: [], fegyverfogás: 'egyfegyveres' } as Session;
  const klón = () => structuredClone(data);
  const té = (data: GameData, s: Partial<Session>, k: Karakter = alap, f?: (x: unknown) => boolean) => {
    const session = { ...üres, ...s } as Session;
    return collectDobásInfo(session, { ...k, session }, data, undefined, f).téHatások;
  };

  it('1. strukturált feltételű fortély kocka-hatás: session-forrás magától, computed-forrás a harc-kiértékelővel', () => {
    const data = klón();
    const def = fortélyDef(data, 'kétkezesség')!;
    const fok = def.fokok.find(f => f.fok === 1)!;
    fok.módosítók = [
      { cél: 'té_dobás', mód: 'előny', érték: 1, feltétel: [{ forrás: 'fegyverfogás:kétkezes', operátor: '==', érték: true }] },
      { cél: 'té_dobás', mód: 'hátrány', érték: -1, feltétel: [{ forrás: 'páncél_merev', operátor: '==', érték: true }] },
    ] as typeof fok.módosítók;
    const k = { ...alap, fortélyok: [{ id: 'kétkezesség', fok: 1, elem: '' }, { id: 'kétkezes_harc', fok: 1, elem: '' }] } as Karakter;
    expect(té(data, {}, k)).toEqual([]);
    expect(té(data, { fegyverfogás: 'kétkezes' }, k).map(h => h.érték)).toEqual([1]);
    // computed-forrás (páncél_merev): a hívó harc-kiértékelője dönti el
    const páncélMerev = (f: unknown) => Array.isArray(f) && f.every(p => p.forrás === 'páncél_merev');
    expect(té(data, {}, k, páncélMerev).map(h => h.érték)).toEqual([-1]);
  });

  it('kétkezes harc képzetlenül: Hátrány-1 a TÉ dobásra (md Alapeset), a fortéllyal nincs', () => {
    const k = (fok: number) => ({ ...alap, fortélyok: fok ? [{ id: 'kétkezes_harc', fok, elem: '' }] : [] }) as Karakter;
    const eh = (fok: number, fegyverfogás: string) => té(klón(), { fegyverfogás } as Partial<Session>, k(fok)).map(h => h.érték);
    expect([eh(0, 'kétkezes'), eh(1, 'kétkezes'), eh(0, 'egyfegyveres')]).toEqual([[-1], [], []]);
  });

  it('2. taktika hatás feltétele: csak teljesült feltétellel', () => {
    const data = klón();
    const t = taktikaDef(data, 'Roham')!;
    t.hatások = [...(t.hatások ?? []), { cél: 'té_dobás', mód: 'előny', érték: 1, feltétel: 'harci_helyzet:fegyverelőny' }] as typeof t.hatások;
    const fegyverelőny = data.harciHelyzetek.find(h => h.feltétel_kulcs === 'harci_helyzet:fegyverelőny')!.név;
    expect(té(data, { aktív_taktikák: [{ név: 'Roham' }] })).toEqual([]);
    expect(té(data, { aktív_taktikák: [{ név: 'Roham' }], aktív_helyzetek: [fegyverelőny] }).map(h => [h.forrás, h.érték])).toEqual([['Roham', 1]]);
  });

  it('3. fokozatos taktika fok-szintű hatása: csak a választott fokon, „Név (fok)" forrással', () => {
    const data = klón();
    const t = taktikaDef(data, 'Támadás erőből')!;
    t.fokok!.find(f => f.fok === 2)!.hatások = [{ cél: 'té_dobás', mód: 'előny', érték: 1 }] as never;
    expect(té(data, { aktív_taktikák: [{ név: 'Támadás erőből', fok: 1 }] })).toEqual([]);
    expect(té(data, { aktív_taktikák: [{ név: 'Támadás erőből', fok: 2 }] }).map(h => [h.forrás, h.érték])).toEqual([['Támadás erőből (2)', 1]]);
  });
});

// Páros, kétkezes hajítás (md/073): a taktika Hátrány-1-e gépi a Célzó dobáson (2026-10-19); a Kétkezesség-kivétel
// (a 2. dobást nem sújtja) két dobás miatt szöveges marad a megjegyzésben.
describe('collectCéDobásInfo - Páros, kétkezes hajítás', () => {
  it('Hátrány-1 a CÉ dobásra, a Kétkezesség-megjegyzés látszik', () => {
    const session = { ...alap.session, aktív_taktikák: [{ név: 'Páros kétkezes hajítás' }], aktív_helyzetek: [], aktív_státuszok: [] } as Session;
    const info = collectCéDobásInfo(session, { ...alap, session }, data);
    expect(info.céHatások.map(h => [h.forrás, h.operátor, h.érték])).toEqual([['Páros kétkezes hajítás', 'hátrány', -1]]);
    expect(netElőnySzint(info.céHatások)).toBe(-1);
    expect(info.céMegjegyzések.some(m => /Kétkezesség/.test(m.szöveg))).toBe(true);
  });
});

// KÉ dobás (Kezdeményezés) E/H hatásai: Fegyverrántás fortély + helyzet, státusz - valódi adaton.
describe('collectKéDobásInfo - Fegyverrántás és státuszok', () => {
  const kiszámol = (fok: number | null, helyzet: boolean, státuszok: string[] = []) => {
    const session = { ...alap.session, aktív_taktikák: [], aktív_helyzetek: helyzet ? ['Fegyverrántás váratlanul'] : [], aktív_státuszok: státuszok } as Session;
    const k = { ...alap, fortélyok: fok ? [{ id: 'fegyverrántás', fok, elem: '' }] : [], session } as Karakter;
    return netElőnySzint(collectKéDobásInfo(session, k, data).kéHatások);
  };

  it('Fegyverrántás 1./2. fok: +1 / +2 lépés, csak az aktív helyzettel', () => {
    expect(kiszámol(1, true)).toBe(1);
    expect(kiszámol(2, true)).toBe(2);
    expect(kiszámol(2, false)).toBe(0);
    expect(kiszámol(null, true)).toBe(0);
  });

  it('a lépés additív a státusz Hátrányával (Fizikai 3: -2 + Fegyverrántás 1 = -1), clamp [-2,+2]', () => {
    expect(kiszámol(1, true, ['fizikai (3)'])).toBe(-1);
    expect(kiszámol(2, true, ['fizikai (3)'])).toBe(0);
    expect(kiszámol(null, false, ['fizikai (3)'])).toBe(-2);
  });
});

// Automatikus kudarc KÉ dobásra (md/081): a `letilt` ké_dobás forrás nem E/H hatás, hanem automatikusKudarc felirat.
describe('collectKéDobásInfo - automatikus kudarc', () => {
  const session = { ...alap.session, aktív_taktikák: [], aktív_helyzetek: [], aktív_státuszok: ['fizikai (3)'] } as Session;
  const k = { ...alap, fortélyok: [], session } as Karakter;

  it('valódi adaton nincs KÉ-tiltás (Fizikai 3: csak Hátrány)', () => {
    expect(collectKéDobásInfo(session, k, data).automatikusKudarc).toEqual([]);
  });

  it('letilt ké_dobás státusz-hatás → a státusz felirata, a Hátrány megmarad', () => {
    const statuszok = data.statuszok.map(s => s.id !== 'fizikai' ? s : {
      ...s, fokok: s.fokok.map(f => f.fok !== 3 ? f : { ...f, hatások: [...f.hatások, { mód: 'letilt', cél: 'ké_dobás' }] }),
    });
    const info = collectKéDobásInfo(session, k, { ...data, statuszok } as typeof data);
    expect(info.automatikusKudarc).toEqual(['Fizikai (3)']);
    expect(netElőnySzint(info.kéHatások)).toBe(-2);
  });
});

// Harcképtelen (md/081): a `letilt harci_képesség` források „Forrás: Hatás" feliratai - valódi adaton.
describe('harcképtelenForrások', () => {
  const források = (st: string[]) => {
    const session = { ...alap.session, aktív_taktikák: [], aktív_helyzetek: [], aktív_státuszok: st } as Session;
    return harcképtelenForrások(session, { ...alap, fortélyok: [], session } as Karakter, data);
  };

  it('Bénultság (1): Harcképtelenség + Mozgás - képtelen; Fizikai (1) / nincs státusz: üres', () => {
    expect(források(['bénultság (1)'])).toEqual(['Bénultság (1): Harcképtelenség', 'Bénultság (1): Mozgás - képtelen']);
    expect(források(['fizikai (1)'])).toEqual([]);
    expect(források([])).toEqual([]);
  });

  it('a KÉ dobás nem tiltott Harcképtelenül (md/081)', () => {
    const session = { ...alap.session, aktív_taktikák: [], aktív_helyzetek: [], aktív_státuszok: ['bénultság (1)'] } as Session;
    expect(collectKéDobásInfo(session, { ...alap, fortélyok: [], session } as Karakter, data).automatikusKudarc).toEqual([]);
  });
});

// One answer for the picker and the sim: `letilt manőver` of any source (with `kivéve`), then the Erős harci_helyzet requirement.
describe('manőverTiltásOka', () => {
  const teszt = { ...data.statuszok[0], id: 'teszt_tiltó', név: 'Teszt tiltó', alkategóriák: [],
    fokok: [{ fok: 1, hatások: [{ mód: 'letilt', cél: 'manőver', hatás_id: 'manőver_nem_végezhető', hatás_név: 'Manőver nem végezhető' }] }] };
  const tiltóval = { ...data, statuszok: [...data.statuszok, teszt] } as GameData;
  const oka = (id: string, s: Partial<Session>) => {
    const session = { ...alap.session, aktív_taktikák: [], aktív_helyzetek: [], aktív_státuszok: [], ...s } as Session;
    return manőverTiltásOka(data.manoverek.find(m => m.id === id)!, session, { ...alap, fortélyok: [], session } as Karakter, tiltóval);
  };

  it('Helyhez kötve: az ellenfélen átjutó manőverek tiltva, a Kibontakozás nem', () => {
    const tiltva = (id: string) => oka(id, { aktív_helyzetek: ['Helyhez kötve'] });
    expect(['átsiklás', 'mögékerülés', 'áttörés'].map(tiltva)).toEqual(Array(3).fill('Tiltja: Helyhez kötve'));
    expect(tiltva('kibontakozás')).toBeNull();
  });
  it('státusz: tilt; a Harcképtelenség nem ez a tiltás; forrás nélkül szabad', () => {
    expect(oka('áttörés', { aktív_státuszok: ['teszt_tiltó (1)'] })).toMatch(/^Tiltja: Teszt tiltó.*Manőver nem végezhető$/);
    expect(oka('áttörés', { aktív_státuszok: ['bénultság (1)'] })).toBeNull();
    expect(oka('áttörés', {})).toBeNull();
  });
  it('Leszorítva - tehetetlen: a Támadó és a Célzó dobásnál is ott a figyelmeztetés', () => {
    const s = { ...data.testKarakter.session, aktív_helyzetek: ['Leszorítva - tehetetlen'] };
    const k = { ...data.testKarakter, session: s };
    const sor = { forrás: 'Leszorítva - tehetetlen', szöveg: 'Csak a Leszorításból kijövetel manőver végezhető' };
    expect(collectDobásInfo(s, k, data).téMegjegyzések).toContainEqual(sor);
    expect(collectCéDobásInfo(s, k, data).céMegjegyzések).toContainEqual(sor);
  });
  it('tiltók: egy válasz bármely forrásra; a feltételes helyzet-hatás csak a tiltott fegyverrel él', () => {
    const k = data.testKarakter;
    const forrás = (cél: string, patch: Partial<Session>) => tiltók(cél, { ...k.session, fegyverfogás: 'egyfegyveres', aktív_fegyver_bal: '', ...patch }, k, data).map(t => t.forrás);
    const leszorítva = { aktív_helyzetek: ['Leszorítva - harcol'] };
    expect(forrás('té_dobás', { ...leszorítva, aktív_fegyver: 'kard_lovag_1' })).toEqual(['Leszorítva - harcol']);
    expect(forrás('té_dobás', { ...leszorítva, aktív_fegyver: 'puszta_kéz' })).toEqual([]);
    for (const cél of ['té_dobás', 'cé_dobás']) expect(forrás(cél, { aktív_taktikák: [{ név: 'Teljes Védekezés' }] })).toEqual(['Teljes Védekezés']);
    expect(forrás('té_dobás', { aktív_taktikák: [{ név: 'Fárasztás' }, { név: 'Roham' }] })).toEqual([]);
    expect(forrás('mozgás', { aktív_helyzetek: ['Helyhez kötve'], aktív_státuszok: ['bénultság (1)'] })).toHaveLength(2);
  });
  it('harci helyzet: Leszorítva - tehetetlen tilt (kivéve a kijövetel), a Leszorítva - harcol csak a helyváltoztatókat', () => {
    const lefogva = { aktív_helyzetek: ['Belharci helyzet', 'Leszorítva - tehetetlen'] };
    const leszorítva = { aktív_helyzetek: ['Belharci helyzet', 'Leszorítva - harcol'], fegyverfogás: 'egyfegyveres', aktív_fegyver: 'puszta_kéz' } as const;
    for (const id of ['áttörés', 'kibontakozás', 'belharcból_kibontakozás']) expect(oka(id, lefogva)).toBe('Tiltja: Leszorítva - tehetetlen');
    expect(oka('leszorításból_kijövetel', lefogva)).toBeNull();
    for (const id of ['átdobás_gáncsolás', 'leszorításból_kijövetel']) expect(oka(id, leszorítva)).toBeNull();
    for (const id of ['kibontakozás', 'belharcból_kibontakozás', 'átsiklás', 'mögékerülés', 'áttörés']) expect(oka(id, leszorítva)).toBe('Tiltja: Leszorítva - harcol');
  });
  it('taktika `kivéve` listával: Teljes Védekezés - csak a két kibontakozás', () => {
    const védekezve = (id: string) => oka(id, { aktív_taktikák: [{ név: 'Teljes Védekezés' }], aktív_helyzetek: ['Belharci helyzet'] });
    const szabad = data.manoverek.filter(m => védekezve(m.id) === null).map(m => m.id);
    expect(szabad.sort()).toEqual(['belharcból_kibontakozás', 'kibontakozás']);
    expect(védekezve('áttörés')).toBe('Tiltja: Teljes Védekezés');
  });
  it('hiányzó Erős harci helyzet követelmény', () => {
    expect(oka('felállás_földről', {})).toMatch(/^Hiányzó követelmény: .*Földön fekve/);
    expect(oka('felállás_földről', { aktív_helyzetek: ['Földön fekve'] })).toBeNull();
  });
});

describe('helyzetDobásMegjegyzések / Fegyverrántás meglepetésből', () => {
  const sessionHelyzet = (aktív_helyzetek: string[]) => ({ ...alap.session, aktív_taktikák: [], aktív_státuszok: [], aktív_helyzetek } as Session);

  it('a Fegyverrántás váratlanul a fegyverméret-megjegyzést adja a KÉ dobásra, mást nem', () => {
    const m = helyzetDobásMegjegyzések(sessionHelyzet(['Fegyverrántás váratlanul']), data, 'ké_dobás');
    expect(m).toHaveLength(1);
    expect(m[0].szöveg).toMatch(/Kard méretű: Hátrány-1/);
    expect(helyzetDobásMegjegyzések(sessionHelyzet(['Fegyverrántás váratlanul']), data, 'té_dobás')).toEqual([]);
    expect(helyzetDobásMegjegyzések(sessionHelyzet([]), data, 'ké_dobás')).toEqual([]);
  });

  it('Fegyverrántás meglepetésből: Előny+1 KÉ, a fortély lépése nem jár hozzá, a két helyzet kizárja egymást', () => {
    const session = sessionHelyzet(['Fegyverrántás meglepetésből']);
    const k = { ...alap, fortélyok: [{ id: 'fegyverrántás', fok: 2, elem: '' }], session } as Karakter;
    expect(netElőnySzint(collectKéDobásInfo(session, k, data).kéHatások)).toBe(1);
    expect(data.harciHelyzetek.find(h => h.id === 'fegyverrántás_b_váratlanul')?.kizár_helyzetek).toContain('fegyverrántás_a_meglepetésből');
    expect(data.harciHelyzetek.find(h => h.id === 'fegyverrántás_a_meglepetésből')?.kizár_helyzetek).toContain('fegyverrántás_b_váratlanul');
  });
});

// Manőver Ellenpróba E/H - data-driven: every státusz fok with a `manőver_ellenpróba` E/H effect yields exactly that level.
describe('collectManőverEllenpróbaHatások - státuszok (adatvezérelt)', () => {
  const szint = (státuszok: string[]) => {
    const session = { ...alap.session, aktív_taktikák: [], aktív_helyzetek: [], aktív_státuszok: státuszok } as Session;
    return netElőnySzint(collectManőverEllenpróbaHatások(session, { ...alap, session } as Karakter, data));
  };
  const esetek = data.statuszok.flatMap(st => st.fokok.flatMap(f => {
    const hatások = f.hatások.filter(h => h.cél === 'manőver_ellenpróba' && (h.mód === 'előny' || h.mód === 'hátrány'));
    if (!hatások.length) return [];
    const kulcs = státuszKulcs({ id: st.id, ...(st.alkategóriák?.length ? { alkategória: st.alkategóriák[0] } : {}), fok: f.fok });
    const elvárt = Math.max(-2, Math.min(2, hatások.reduce((a, h) => a + (h.érték ?? 0), 0)));
    return [{ kulcs, elvárt }];
  }));

  it('van legalább egy ilyen státusz az adatban (a teszt nem üresen fut)', () => {
    expect(esetek.length).toBeGreaterThan(0);
  });

  it.each(esetek)('$kulcs → $elvárt', ({ kulcs, elvárt }) => {
    expect(szint([kulcs])).toBe(elvárt);
  });

  it('státusz nélkül 0', () => {
    expect(szint([])).toBe(0);
  });
});
