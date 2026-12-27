import { describe, it, expect } from 'vitest';
import { coalesceKey, isNoopAfterCoalesce, sanitizeUndo, undoHozzáad } from './useUndo';
import { UNDO_MAX } from '../ui-constants';
import type { UndoEntry, UndoPatch } from '../engine/types';

// A páncél toggle (session.aktív_páncél) undo-viselkedésének ellenőrzése:
// oda-vissza váltás NE töltse az undo stacket (coalesce + noop-drop).

const sessionOn = { aktív_páncél: true } as const;
const sessionOff = { aktív_páncél: false } as const;

const pancelPatch = (prev: unknown): UndoPatch[] =>
  [{ field: 'session', prev, ckey: 'aktív_páncél' }];

describe('undo coalesce - session toggle', () => {
  it('páncél toggle egymást követő váltásai összeolvadnak (azonos ckey)', () => {
    const first = coalesceKey(pancelPatch(sessionOn));
    const second = coalesceKey(pancelPatch(sessionOff));
    expect(first).toBe('session:aktív_páncél');
    expect(second).toBe(first);
  });

  it('Igen→Nem→Igen visszaállás noop: a merged prev egyezik az új értékkel', () => {
    // merged patch az eredeti (Igen) állapotot tartja; a 2. váltás után az új session újra Igen
    const merged = pancelPatch(sessionOn);
    expect(isNoopAfterCoalesce(merged, sessionOn)).toBe(true);
    // Ha az új állapot Nem lenne (csak egyszer váltottunk), nem noop
    expect(isNoopAfterCoalesce(merged, sessionOff)).toBe(false);
  });

  it('ckey nélküli session bejegyzés NEM coalesce-elhető (diszkrét esemény)', () => {
    expect(coalesceKey([{ field: 'session', prev: sessionOn }])).toBeNull();
  });

  it('eltérő ckey-jű session bejegyzések nem olvadnak össze', () => {
    const a = coalesceKey([{ field: 'session', prev: sessionOn, ckey: 'aktív_páncél' }]);
    const b = coalesceKey([{ field: 'session', prev: sessionOn, ckey: 'manőver_pont' }]);
    expect(a).not.toBe(b);
  });
});

describe('undoHozzáad', () => {
  const bejegyzés = (leírás: string, ...patches: UndoPatch[]) => ({ leírás, patches }) as unknown as UndoEntry;
  const cm = (prev: number) => bejegyzés(`CM ${prev}`, { field: 'CM', prev });
  const név = bejegyzés('név', { field: 'név', prev: 'x' });

  it('ugyanannak az elemnek a léptetése egy bejegyzés, a legrégebbi értékkel', () => {
    const verem = undoHozzáad(undoHozzáad([név], cm(3), 4), cm(4), 5);
    expect(verem).toEqual([{ ...cm(4), patches: cm(3).patches }, név]);
  });
  it('az eredeti értékre visszaállítva a bejegyzés eltűnik', () => {
    expect(undoHozzáad([cm(3), név], cm(4), 3)).toEqual([név]);
  });
  it('más elem, vagy össze nem vonható mező: új bejegyzés felül', () => {
    expect(undoHozzáad([cm(3)], név)).toEqual([név, cm(3)]);
    expect(undoHozzáad([név], név)).toEqual([név, név]);
  });
  it('a verem legfeljebb UNDO_MAX hosszú: a legrégebbi esik ki', () => {
    const tele = Array.from({ length: UNDO_MAX }, (_, i) => bejegyzés(`${i}`, { field: 'név', prev: i }));
    const verem = undoHozzáad(tele, név);
    expect([verem.length, verem[0], verem.at(-1)]).toEqual([UNDO_MAX, név, tele.at(-2)]);
  });
  it('sanitizeUndo: a régi formátumú és hibás tételek kimaradnak', () => {
    expect(sanitizeUndo([név, null, { karakter: {} }, 'x'])).toEqual([név]);
    expect(sanitizeUndo(undefined)).toEqual([]);
  });
});
