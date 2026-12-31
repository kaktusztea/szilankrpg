import { describe, it, expect } from 'vitest';
import { harcFejlécÉrtékek } from './harc-fejlec-calc';
import { loadGameDataSync } from '../../__tests__/load-gamedata';

/** A Támadó dobás popup SP-je (aktívSP) = a fegyvertábla SP-je: a taktika SP-je is benne van (Roham +5). */
describe('harcFejlécÉrtékek: aktívSP', () => {
  const data = loadGameDataSync();
  const k = data.testKarakter;
  const sp = (taktikák: { név: string; fok?: number }[]) => {
    const session = { ...k.session, aktív_taktikák: taktikák, aktív_helyzetek: [], aktív_státuszok: [] };
    const r = harcFejlécÉrtékek(data, k, session);
    return { aktív: r.aktívSP!, fegyver: r.ctx!.result.SP, taktika: r.hc.taktikaMods['SP'] };
  };
  it('taktika nélkül a fegyver SP-je', () => {
    const r = sp([]);
    expect(r.taktika).toBe(0);
    expect(r.aktív).toBe(r.fegyver);
  });
  it('Roham: a taktika SP-je hozzáadódik', () => {
    const r = sp([{ név: 'Roham' }]);
    expect(r.taktika).toBe(5);
    expect(r.aktív).toBe(sp([]).aktív + 5);
  });
});

/** Kétkezes harc: a két fegyver összevont neve ("Kard + Tőr") nem fegyver - az extrák a ténylegesen sebző kéz fegyveréből jönnek. */
describe('harcFejlécÉrtékek: sebzőDef', () => {
  const data = loadGameDataSync();
  const k = data.testKarakter;
  const név = (helyzetek: string[]) => {
    const r = harcFejlécÉrtékek(data, k, { ...k.session, fegyverfogás: 'kétkezes', aktív_taktikák: [], aktív_helyzetek: helyzetek, aktív_státuszok: [] });
    expect(r.hc.kétkezesResult).not.toBeNull();
    return r.sebzőDef?.név;
  };
  it('alapból az ügyesebb kéz, Gyengébb kéz helyzetben a bal', () => {
    expect(név([])).toBe('Kard, lovag');
    expect(név(['Gyengébb kéz'])).toBe('Tőr');
  });
});

/** md/066_04: the multi-attack penalty does not apply to a Megakasztás (the Manőver popup shows this TÉ in passive mode). */
describe('harcFejlécÉrtékek: megakasztásTÉ', () => {
  const data = loadGameDataSync();
  const k = data.testKarakter;
  const té = (gyorsaság: number, ...nevek: string[]) => {
    const karakter = { ...k, tulajdonságok: { ...k.tulajdonságok, gyorsaság } };
    const r = harcFejlécÉrtékek(data, karakter, { ...k.session, aktív_taktikák: nevek.map(név => ({ név })), aktív_helyzetek: [], aktív_státuszok: [] });
    return { támadások: r.ctx!.result.támadások, aktív: r.aktívTÉ!, megakasztás: r.megakasztásTÉ! };
  };
  it('2+ attacks: without the -3; the 1 támadás taktika does not add to it', () => {
    const sima = té(20), egy = té(20, '1 támadás');
    expect(sima.támadások).toBeGreaterThanOrEqual(2);
    expect(sima.megakasztás).toBe(sima.aktív + 3);
    expect(egy.megakasztás).toBe(egy.aktív);
    expect(egy.megakasztás).toBe(sima.megakasztás);
  });
  it('a single attack: no penalty, the same TÉ', () => {
    const r = té(-5);
    expect([r.támadások, r.megakasztás]).toEqual([1, r.aktív]);
  });
});
