import { beforeEach, describe, it, expect, vi } from 'vitest';
import type { SetStateAction } from 'react';
import { buildFortelyokProps, makeAnyanyelvSetter, makeFajSetter, makeFieldSetter, makeJkSetter } from './karakter-setters';
import { upsertSlotEntry } from '../hooks/slot-utils';
import { MAX_NJK_DB } from '../ui-constants';
import { loadGameDataSync } from '../__tests__/load-gamedata';
import { validKarakter } from '../__tests__/karakter-fixture';
import { installLocalStorage } from '../__tests__/localstorage-stub';
import type { Karakter } from '../engine/types';

const data = loadGameDataSync();

/** A stand-in for the app state: `k()` is the karakter after the calls. */
function állapot(kezdő: Karakter) {
  let k: Karakter | null = kezdő;
  const setKarakter = (x: SetStateAction<Karakter | null>) => { k = typeof x === 'function' ? x(k) : x; };
  return { k: () => k!, setKarakter, pushUndo: vi.fn() };
}

describe('karakter-setters', () => {
  beforeEach(installLocalStorage);

  it('makeFieldSetter: az új érték és egy visszavonható bejegyzés a régivel', () => {
    const kezdő = validKarakter({ CM: 1 });
    const á = állapot(kezdő);
    makeFieldSetter(kezdő, á.pushUndo, á.setKarakter)('CM', (régi, új) => `CM: ${régi}→${új}`)(3);
    expect(á.k()).toEqual({ ...kezdő, CM: 3 });
    expect(á.pushUndo).toHaveBeenCalledExactlyOnceWith('CM: 1→3', [{ field: 'CM', prev: 1 }], 3);
  });

  it('makeFajSetter: a többi háttér marad', () => {
    const kezdő = validKarakter({ hátterek: { faj: 'Ork', x: 1 } as unknown as Karakter['hátterek'] });
    const á = állapot(kezdő);
    makeFajSetter(kezdő, á.pushUndo, á.setKarakter)('Elf');
    expect(á.k().hátterek).toEqual({ faj: 'Elf', x: 1 });
    expect(á.pushUndo).toHaveBeenCalledExactlyOnceWith('Faj: Elf', [{ field: 'hátterek', prev: kezdő.hátterek }], á.k().hátterek);
  });

  it('makeAnyanyelvSetter: az anyanyelv és a közös nyelv ingyenes; a régi ingyenesek eltűnnek, a tanultak maradnak', () => {
    const tanult = [{ id: 'nyelvismeret', elem: 'Ork', fok: 1 }, { id: 'futás', elem: '', fok: 1 }];
    const á = állapot(validKarakter({ fortélyok: [{ id: 'nyelvismeret', elem: 'Régi', fok: 1, kiérdemelt: true }, ...tanult] }));
    const közös = data.konstansok.közös_nyelv;
    const ingyenes = (elem: string) => ({ id: 'nyelvismeret', elem, fok: 1, kiérdemelt: true });
    const beállít = makeAnyanyelvSetter(á.setKarakter, data);
    beállít('Toroni');
    expect(á.k()).toMatchObject({ anyanyelv: 'Toroni', fortélyok: [ingyenes(közös), ingyenes('Toroni'), ...tanult] });
    beállít(közös);
    expect(á.k().fortélyok).toEqual([ingyenes(közös), ...tanult]);
  });

  it('makeJkSetter: NJK-ra váltás csak a tárolható darabszámig', () => {
    const kezdő = validKarakter({ uid: 'én', jk: true });
    const á = állapot(kezdő);
    const toast = vi.fn();
    const beállít = makeJkSetter(kezdő, makeFieldSetter(kezdő, á.pushUndo, á.setKarakter), toast);
    for (let i = 0; i < MAX_NJK_DB; i++) upsertSlotEntry(validKarakter({ uid: `njk${i}`, jk: false }));
    beállít(false);
    expect([á.k().jk, toast.mock.calls.length]).toEqual([true, 1]);
    beállít(true);
    expect(toast).toHaveBeenCalledTimes(1);
    installLocalStorage();
    beállít(false);
    expect(á.k().jk).toBe(false);
  });

  it('buildFortelyokProps: minden fegyvernév egyszer, a Nyelvtanulás szintje', () => {
    const { fegyverNevek, nyelvtanulásSzint } = buildFortelyokProps(data.testKarakter, data);
    expect(nyelvtanulásSzint).toBe(6);
    expect(fegyverNevek).toContain('Kard, lovag');
    expect(new Set(fegyverNevek).size).toBe(fegyverNevek.length);
  });
});
