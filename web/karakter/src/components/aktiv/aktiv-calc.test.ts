import { describe, it, expect } from 'vitest';
import { calcAktivData, fülKulcs, FÜL_SORREND } from './aktiv-calc';
import { loadGameDataSync } from '../../__tests__/load-gamedata';
import { validKarakter } from '../../__tests__/karakter-fixture';
import type { Fortely, Session } from '../../engine/types';

describe('fülKulcs (alcsoport → box-kombó fülkulcs)', () => {
  it('maps harci/tavharc/misztikus directly', () => {
    expect(fülKulcs('harci')).toBe('harci');
    expect(fülKulcs('tavharc')).toBe('tavharc');
    expect(fülKulcs('misztikus')).toBe('misztikus');
  });

  it('maps every non-combat/non-magic alcsoport to "egyeb"', () => {
    expect(fülKulcs('altalanos')).toBe('egyeb');
    expect(fülKulcs('erzekek')).toBe('egyeb');
    expect(fülKulcs('kiemelt')).toBe('egyeb');
    expect(fülKulcs('szabad')).toBe('egyeb');
    expect(fülKulcs(undefined)).toBe('egyeb');
    expect(fülKulcs('')).toBe('egyeb');
  });

  it('FÜL_SORREND covers exactly the four keys in display order', () => {
    expect(FÜL_SORREND.map(f => f.kulcs)).toEqual(['harci', 'tavharc', 'misztikus', 'egyeb']);
  });
});

describe('calcAktivData, valódi adattal', () => {
  const data = loadGameDataSync();
  function aktív(session: Partial<Session>, fortélyok: [id: string, fok: number][] = []) {
    const k = validKarakter({ fortélyok: fortélyok.map(([id, fok]): Fortely => ({ id, fok, elem: '' })) });
    return calcAktivData(data, k, { ...k.session, ...session });
  }
  const nevek = (sorok: { név: string }[] | undefined) => sorok?.map(s => s.név);

  it('státusz: a fok hatásai; alkategóriás státusznál a kiválasztott alkategóriával', () => {
    const [kéz, érzék] = aktív({ aktív_státuszok: ['kéz (1)', 'érzékvesztés: Látás (1)'] }).státuszPerElem;
    expect(kéz).toMatchObject({ név: 'kéz (1)', alcím: 'Használhatatlan' });
    expect(kéz.hatások[0]).toMatchObject({ mód: 'letilt', cél: 'fegyverfogás' });
    expect(JSON.stringify(érzék.hatások)).toMatch(/Látás/);
    expect(aktív({ aktív_státuszok: ['nincs_ilyen (1)', 'kéz (9)'] }).státuszPerElem).toEqual([]);
  });

  it('taktika: csak akinek van hatás-sora', () => {
    const { taktikaHatásPerElem } = aktív({ aktív_taktikák: [{ név: 'Roham' }, { név: 'Támadó', fok: 3 }, { név: 'nincs ilyen' }] });
    expect(taktikaHatásPerElem).toEqual([{ név: 'Roham', hatások: [expect.objectContaining({ mód: 'szorzó', érték: 2, cél: 'vé_csökkentés' })] }]);
  });

  it('fortély: az aktív helyzete vagy taktikája alatt; ha az nem aktív, a saját füle dobozában', () => {
    const fortélyok: [string, number][] = [['lovas_harc', 1], ['taktikafókusz_roham', 1]];
    const ki = aktív({}, fortélyok);
    expect([ki.helyzetFortélyok.size, ki.taktikaFortélyok.size]).toEqual([0, 0]);
    expect(nevek(ki.fortélyEmlékeztetők.harci)).toEqual(['Lovas harc', 'Taktikafókusz: Roham']);
    const be = aktív({ aktív_helyzetek: ['Lovas harc'], aktív_taktikák: [{ név: 'Roham' }] }, fortélyok);
    expect(be.helyzetFortélyok.get('Lovas harc')).toEqual([expect.objectContaining({ név: 'Lovas harc', fok: 1 })]);
    expect(nevek(be.taktikaFortélyok.get('Roham'))).toEqual(['Taktikafókusz: Roham']);
    expect(be.fortélyEmlékeztetők.harci).toEqual([]);
  });

  it('emlékeztető nélküli fortély (Mesterfegyver) sehol nem látszik', () => {
    const { fortélyEmlékeztetők } = aktív({}, [['mesterfegyver', 1], ['nincs_ilyen', 1]]);
    expect(Object.values(fortélyEmlékeztetők).flat()).toEqual([]);
  });

  it('alapeset: a hiányzó fortély következménye a helyzete alatt, ⚠ jellel; a fortéllyal eltűnik', () => {
    const helyzetben = { aktív_helyzetek: ['Lovas harc'] };
    const alapeset = expect.objectContaining({ név: '⚠ Lovas harc', fok: 0 });
    expect(aktív(helyzetben).helyzetFortélyok.get('Lovas harc')).toContainEqual(alapeset);
    expect(aktív(helyzetben, [['lovas_harc', 1]]).helyzetFortélyok.get('Lovas harc')).not.toContainEqual(alapeset);
  });

  it('eseményNév: a zárójeles végződés marad, ismeretlen azonosító változatlan', () => {
    const { eseményNév } = aktív({});
    const kéDobás = data.esemenyek.find(e => e.id === 'ké_dobás')!.név;
    expect(['ké_dobás', 'ké_dobás (x)', 'nincs_ilyen'].map(eseményNév)).toEqual([kéDobás, `${kéDobás} (x)`, 'nincs_ilyen']);
  });
});
