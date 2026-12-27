import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import {
  automatikusStátuszId, eseményDef, fegyverHarcmodorElem, fortélyDef, harcmodorBónusz, helyzetAktív, helyzetDef, helyzetDefId, képzettségDef,
  lookupFegyver, lookupTávfegyver, nyelvFortély, státuszDef, taktikaDef,
} from './lookup';
import { loadGameDataSync } from '../__tests__/load-gamedata';
import type { GameData, FegyverAlap, TavfegyverAlap } from './data-types';

const fegyverek = [{ név: 'Kard, hosszú' }, { név: 'Puszta kéz' }, { név: 'KARD, HOSSZÚ', extra: 'second' }] as unknown as FegyverAlap[];

describe('engine/lookup', () => {
  it('weapon names are case-insensitive, unknown → undefined, first match wins', () => {
    expect(lookupFegyver(fegyverek, 'kard, HOSSZÚ')).toBe(fegyverek[0]);
    expect(lookupFegyver(fegyverek, 'puszta kéz')?.név).toBe('Puszta kéz');
    expect(lookupFegyver(fegyverek, 'nincs ilyen')).toBeUndefined();
    expect(lookupFegyver(fegyverek, '')).toBeUndefined();
  });

  it('index is per array: a different array is indexed separately', () => {
    const other = [{ név: 'Íj, rövid' }] as unknown as TavfegyverAlap[];
    expect(lookupTávfegyver(other, 'íj, RÖVID')).toBe(other[0]);
    expect(lookupFegyver(fegyverek, 'íj, rövid')).toBeUndefined();
  });

  it('names case-insensitive, ids exact', () => {
    const data = {
      taktikak: [{ név: 'Támadó' }], harciHelyzetek: [{ név: 'Belharc' }], statuszok: [{ id: 'félelem', név: 'Félelem' }],
      fortelySummaries: [{ id: 'harci_akrobatika' }], kepzettsegDefs: [{ id: 'akrobatika' }], esemenyek: [{ id: 'kinzas' }],
    } as unknown as GameData;
    expect(taktikaDef(data, 'támadó')?.név).toBe('Támadó');
    expect(helyzetDef(data, 'BELHARC')?.név).toBe('Belharc');
    expect(státuszDef(data, 'félelem')?.név).toBe('Félelem');
    expect(fortélyDef(data, 'harci_akrobatika')).toBeDefined();
    expect(fortélyDef(data, 'Harci_akrobatika')).toBeUndefined();
    expect(képzettségDef(data, 'akrobatika')).toBeDefined();
    expect(eseményDef(data, 'kinzas')).toBeDefined();
  });

  it('one array, two indexes: helyzet by név and by id do not share a cache', () => {
    const data = { harciHelyzetek: [{ név: 'Belharci helyzet', id: 'belharc' }] } as unknown as GameData;
    expect(helyzetDef(data, 'belharci HELYZET')?.id).toBe('belharc');
    expect(helyzetDefId(data, 'belharc')?.név).toBe('Belharci helyzet');
    expect(helyzetDefId(data, 'Belharci helyzet')).toBeUndefined();
    expect(helyzetDef(data, 'belharc')).toBeUndefined();
  });
});

// Guard: the case-insensitive name index must never merge two real entries (silent wrong lookup otherwise).
const duplikáltKulcsok = (rows: Record<string, unknown>[], key: string, ci: boolean): string[] => {
  const keys = rows.map(r => (ci ? String(r[key]).toLowerCase() : String(r[key])));
  return keys.filter((k, i) => keys.indexOf(k) !== i);
};

describe('duplikáltKulcsok (negative cases of the data guard)', () => {
  it('flags names that differ only in case when case-insensitive', () => {
    expect(duplikáltKulcsok([{ név: 'Támadó' }, { név: 'támadó' }, { név: 'Roham' }], 'név', true)).toEqual(['támadó']);
  });
  it('flags exact duplicate ids', () => {
    expect(duplikáltKulcsok([{ id: 'a' }, { id: 'b' }, { id: 'a' }], 'id', false)).toEqual(['a']);
  });
  it('ids stay exact: case variants are distinct', () => {
    expect(duplikáltKulcsok([{ id: 'a' }, { id: 'A' }], 'id', false)).toEqual([]);
  });
});

describe('data tables: lookup keys are unique', () => {
  const T = resolve(__dirname, '../../../../data/tables');
  const load = (f: string) => JSON.parse(readFileSync(resolve(T, f), 'utf-8'));
  const cases: [string, string, boolean][] = [
    ['fegyverek_v2.json', 'név', true], ['tavfegyverek_v2.json', 'név', true], ['taktikak.json', 'név', true],
    ['harci_helyzetek.json', 'név', true], ['harci_helyzetek.json', 'id', false], ['statuszok.json', 'név', true], ['statuszok.json', 'id', false], ['fortelyok.json', 'id', false],
    ['kepzettsegek.json', 'id', false], ['esemenyek.json', 'id', false],
  ];
  for (const [file, key, ci] of cases) {
    it(`${file} ${key}${ci ? ' (lowercase)' : ''}`, () => {
      const raw = load(file);
      const rows: Record<string, string>[] = Array.isArray(raw) ? raw : (Object.values(raw).find(Array.isArray) as Record<string, string>[]);
      expect(rows.length).toBeGreaterThan(0);
      expect(duplikáltKulcsok(rows, key, ci)).toEqual([]);
    });
  }
});

describe('questions answered from the data', () => {
  const data = loadGameDataSync();
  it('the harcmodor of a weapon category; an unknown one is közelharc', () => {
    expect(['kardvívó', 'romboló', 'pajzs', 'nincs ilyen'].map(k => fegyverHarcmodorElem(data, k))).toEqual(['kardvívás', 'rombolás', 'közelharc', 'közelharc']);
  });
  it('harcmodorBónusz: a level outside the table gives nothing', () => {
    expect(harcmodorBónusz(data, 99)).toEqual({ szint: 99, TÉ: 0, VÉ: 0, CÉ: 0 });
    expect(harcmodorBónusz(data, 8).TÉ).toBeGreaterThan(0);
  });
  it('the automatic státuszok, the language fortély, an active helyzet by id', () => {
    expect([automatikusStátuszId(data, 'sérülés'), automatikusStátuszId(data, 'akadály')]).toEqual(['sérült', 'fizikai']);
    expect(['nyelvismeret', 'kultúrkör', 'nincs_ilyen'].map(id => nyelvFortély(data, id))).toEqual([true, false, false]);
    const session = { aktív_helyzetek: ['Lovas harc'] };
    expect(['lovas_harc', 'meglepetés', 'nincs_ilyen'].map(id => helyzetAktív(session, data, id))).toEqual([true, false, false]);
  });
});
