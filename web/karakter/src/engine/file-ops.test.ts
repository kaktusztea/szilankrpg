import { beforeEach, describe, it, expect } from 'vitest';
import { biztonságiMentésFájl, duplicateKarakter, generateUid, karakterFájl, nextDuplicateNamePair, parseMentésFájl } from './file-ops';
import { validKarakter } from '../__tests__/karakter-fixture';
import { loadGameDataSync, loadTestKarakter } from '../__tests__/load-gamedata';
import { installLocalStorage } from '../__tests__/localstorage-stub';
import { upsertSlotEntry } from '../hooks/slot-utils';
import type { Karakter, UndoEntry } from './types';

describe('nextDuplicateNamePair - név/becenév szinkron verziózás', () => {
  it('egyik sincs verziózva → mindkettő 2', () => {
    expect(nextDuplicateNamePair('Aldo', 'Ali', [], [])).toEqual({ név: 'Aldo 2', becenév: 'Ali 2' });
  });

  it('csak a név verziózott → a becenév is ugyanazt a léptetett számot kapja', () => {
    expect(nextDuplicateNamePair('Aldo 3', 'Ali', [], [])).toEqual({ név: 'Aldo 4', becenév: 'Ali 4' });
  });

  it('csak a becenév verziózott → a név is ugyanazt a léptetett számot kapja', () => {
    expect(nextDuplicateNamePair('Aldo', 'Ali 5', [], [])).toEqual({ név: 'Aldo 6', becenév: 'Ali 6' });
  });

  it('mindkettő verziózott, de eltérnek → a nagyobbat léptetjük, mindkettőbe az kerül', () => {
    expect(nextDuplicateNamePair('Aldo 2', 'Ali 7', [], [])).toEqual({ név: 'Aldo 8', becenév: 'Ali 8' });
  });

  it('meglévő slot-verziók is emelik a közös számot (nem ütközhet)', () => {
    expect(nextDuplicateNamePair('Aldo', 'Ali', ['Aldo 4'], [])).toEqual({ név: 'Aldo 5', becenév: 'Ali 5' });
    expect(nextDuplicateNamePair('Aldo', 'Ali', [], ['Ali 9'])).toEqual({ név: 'Aldo 10', becenév: 'Ali 10' });
  });

  it('üres becenév üresen marad, csak a név verziózódik', () => {
    expect(nextDuplicateNamePair('Aldo', '', [], [])).toEqual({ név: 'Aldo 2', becenév: '' });
  });

  it('szinkron verzió a limitekre külön-külön vágva fér be', () => {
    // közös 2; név 40-be belefér, becenév (12) levágva
    const r = nextDuplicateNamePair('Aldo', 'Hosszúbecen', [], []);
    expect(r.név).toBe('Aldo 2');
    expect(r.becenév).toBe('Hosszúbece 2');
    expect(r.becenév.length).toBe(12);
  });
});

/** Stores the karakter as the app does: slot entry + own key. */
function tárolva(k: Karakter): Karakter {
  upsertSlotEntry(k);
  localStorage.setItem(`szilank_char_${k.uid}`, JSON.stringify(k));
  return k;
}
beforeEach(installLocalStorage);

describe('duplicateKarakter', () => {
  it('új uid, a tárolt nevek után léptetett név, független másolat', () => {
    const eredeti = tárolva(validKarakter({ uid: 'a', név: 'Aldo', becenév: '' }));
    tárolva(validKarakter({ uid: 'b', név: 'Aldo 2' }));
    const másolat = duplicateKarakter(eredeti);
    expect(másolat).toEqual({ ...eredeti, uid: másolat.uid, név: 'Aldo 3' });
    expect(['a', 'b']).not.toContain(másolat.uid);
    expect(másolat.session).not.toBe(eredeti.session);
  });
  it('névtelen karakter másolata is kap nevet', () => expect(duplicateKarakter(validKarakter({ név: '' })).név).toBe('Névtelen 2'));
  it('generateUid: mindig más', () => expect(generateUid()).not.toBe(generateUid()));
});

describe('mentett fájl', () => {
  const data = loadGameDataSync();
  const undo: UndoEntry[] = [{ id: 1, leírás: 'x', patches: [{ field: 'CM', prev: 1 }] } as unknown as UndoEntry];

  it('fájlnév: becenév (ennek híján név) és játékos, ékezet nélkül, a szinttel', () => {
    const név = (patch: Partial<Karakter>) => karakterFájl(validKarakter({ tsz: 7, ...patch }), []).filename;
    expect(név({ név: 'Kovács Béla', becenév: '', játékos: 'Őz Ádám' })).toBe('kovacs_bela__oz_adam_7tsz.json');
    expect(név({ név: 'Kovács Béla', becenév: 'Béci' })).toBe('beci_7tsz.json');
    expect(név({ név: '???' })).toBe('karakter_7tsz.json');
  });

  it('egy karakter: a kiírt fájl visszaolvasva ugyanaz, az undo-val és a mentés dátumával', async () => {
    const k = loadTestKarakter(2);
    const szöveg = await karakterFájl(k, undo).blob.text();
    const r = parseMentésFájl(szöveg, data);
    if (!('type' in r) || r.type !== 'single') throw new Error(JSON.stringify(r));
    expect(r.undo).toEqual(undo);
    expect(r.karakter).toMatchObject({ uid: k.uid, név: k.név, fegyverek: k.fegyverek, session: k.session });
    expect(r.karakter.mentés_dátum).toMatch(/^\d{4}-\d\d-\d\d \d\d:\d\d$/);
  });

  it('uid nélküli karakter újat kap', () => {
    const r = parseMentésFájl(JSON.stringify({ ...loadTestKarakter(2), uid: '' }), data);
    expect(r).toMatchObject({ type: 'single', karakter: { uid: expect.stringMatching(/.+/) } });
  });

  it('összes karakter: a mentés visszaolvasható, a sérült tétel kimarad belőle', async () => {
    const [a, b] = [tárolva(loadTestKarakter(2)), tárolva(loadTestKarakter(3))];
    tárolva(validKarakter({ uid: 'sérült' }));
    localStorage.setItem('szilank_char_sérült', '{nem json');
    const { blob, filename } = biztonságiMentésFájl();
    expect(filename).toMatch(/^szilank_backup_\d{4}-\d\d-\d\d\.json$/);
    const r = parseMentésFájl(await blob.text(), data);
    if (!('type' in r) || r.type !== 'backup') throw new Error(JSON.stringify(r));
    expect(r.karakterek.map(x => x.karakter.uid).sort()).toEqual([a.uid, b.uid].sort());
    expect(r.dátum.slice(0, 10)).toBe(filename.slice('szilank_backup_'.length, -'.json'.length));
  });

  describe('hibás fájl: érthető üzenet, nem kivétel', () => {
    const hiba = (tartalom: unknown) => {
      const r = parseMentésFájl(typeof tartalom === 'string' ? tartalom : JSON.stringify(tartalom), data);
      return 'error' in r ? r.error : r.type;
    };
    const jó = loadTestKarakter(2);
    const backup = (...karakterek: unknown[]) => ({ szilánk_backup: true, karakterek });

    it('nem JSON, nem karakter, régi séma, ismeretlen hivatkozás', () => {
      expect(hiba('{')).toBe('Nem sikerült betölteni a fájlt (hibás JSON).');
      expect(hiba({ ...jó, schema_version: 1 })).toMatch(/verzió/i);
      const { session: _s, ...hiányos } = jó;
      expect(hiba(hiányos)).toMatch(/^Érvénytelen karakter - hiányzó mezők: .*session/);
      expect(hiba({ ...jó, fegyverek: [{ ...jó.fegyverek[0], alap: 'Fénykard' }] })).toMatch(/^Referencia hiba: .*Fénykard/);
      expect(hiba(null)).not.toBe('single');
    });
    it('backup: a jó tételek betöltődnek; ha egy sincs, felsorolja a hibákat', () => {
      const részben = parseMentésFájl(JSON.stringify(backup({ rossz: 1 }, jó)), data);
      expect(részben).toMatchObject({ type: 'backup', karakterek: [{ karakter: { uid: jó.uid } }], dátum: '' });
      expect(hiba(backup({ rossz: 1 }))).toMatch(/^Backup üres vagy hibás: #1: /);
      expect(hiba(backup())).toBe('A backup fájl nem tartalmaz karaktert.');
    });
  });
});
