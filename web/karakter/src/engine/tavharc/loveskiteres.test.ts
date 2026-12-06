import { describe, it, expect } from 'vitest';
import type { Karakter } from '../types';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import { loadGameDataSync } from '../../__tests__/load-gamedata';
import { getAlkalmatlanInfo, távharcSession } from './tavharc-calc';
import { collectCéDobásInfo, netElőnySzint } from '../harc/combat-roll-info';
import { calcAkrobatikaÉrték, lövéskitérésEsély } from './loveskiteres-calc';

const data = loadGameDataSync();
const alapK: Karakter = JSON.parse(readFileSync(resolve(__dirname, '../../../../../data/karakter/test_karakter2.json'), 'utf-8'));

describe('lövéskitérésEsély', () => {
  it('k10 1..10: need = célszám - bázis', () => {
    expect(lövéskitérésEsély(6, 15)).toBeCloseTo(0.2); // need 9+ → 9, 10
    expect(lövéskitérésEsély(6, 7)).toBe(1);           // need 1+
    expect(lövéskitérésEsély(6, 16)).toBeCloseTo(0.1); // need 10
    expect(lövéskitérésEsély(6, 17)).toBe(0);          // impossible
    expect(lövéskitérésEsély(6, 3)).toBe(1);           // clamped
  });
});

describe('calcAkrobatikaÉrték', () => {
  // Valódi GameData + teszt karakter alap: a fortély-bónusz a fortély yaml `lövéskitérés` céljából jön (2026-10-18).
  const base = (fortélyok: { id: string; fok: number }[], képzettségek = [{ id: 'akrobatika', elem: '', szint: 4 }], gyorsaság = 3) =>
    ({ ...alapK, képzettségek, tulajdonságok: { ...alapK.tulajdonságok, gyorsaság }, fortélyok: fortélyok.map(f => ({ ...f, elem: '' })) }) as Karakter;

  it('sums Akrobatika + Gyorsaság', () => {
    expect(calcAkrobatikaÉrték(base([]), data)).toBe(7);
  });

  it('adds +2 with the Lövéskitérés fejlesztése fortély (data-driven)', () => {
    expect(calcAkrobatikaÉrték(base([{ id: 'lövéskitérés_fejlesztése', fok: 1 }]), data)).toBe(9);
  });

  it('treats missing Akrobatika as 0', () => {
    expect(calcAkrobatikaÉrték(base([], [], 2), data)).toBe(2);
  });
});

describe('getAlkalmatlanInfo - Alkalmi tárgy Osztó (fortély override)', () => {
  const osztó = (fok: number) => getAlkalmatlanInfo({ ...alapK, fortélyok: [{ id: 'alkalmatlan_tárgyak_hajítása', fok, elem: '' }] } as Karakter, data)
    .alkalmiTárgyDef?.Osztó;
  it('1. fokon 1, 2. fokon 2; fortély nélkül is hajítható, Osztó 1', () => {
    expect([osztó(1), osztó(2)]).toEqual([1, 2]);
    expect(getAlkalmatlanInfo({ ...alapK, fortélyok: [] } as Karakter, data).alkalmiTárgyDef?.Osztó).toBe(1);
  });
});

describe('Hajítás alkalmatlan fegyverrel fortély nélkül (md/074)', () => {
  const k = (fortélyok: Karakter['fortélyok'] = []) => ({ ...alapK, fortélyok } as Karakter);
  const fortély = (elem: string, fok: number) => [{ id: 'alkalmatlan_fegyver_hajítása', fok, elem }];
  it('lista: fortély elemei, majd a saját közelharci fegyverek és a pajzs; Tőr (saját hajítóprofil) nélkül', () => {
    expect(alapK.fegyverek.map(f => f.alap)).toEqual(['Kard, lovag', 'Tőr']);
    expect(getAlkalmatlanInfo(k(), data).nevek).toEqual(['Kard, lovag', 'Közepes Pajzs']);
    expect(getAlkalmatlanInfo(k(fortély('Buzogány', 1)), data).nevek).toEqual(['Buzogány', 'Kard, lovag', 'Közepes Pajzs']);
  });
  // test_karakter2: 1 távfegyver (index 0), alkalmatlan: 1 Kard, 2 Pajzs, Alkalmi tárgy 3.
  const céSzint = (kar: Karakter, idx: number) => {
    const session = { ...kar.session, aktív_helyzetek: [], aktív_taktikák: [], aktív_státuszok: [], aktív_távfegyver_index: idx };
    return netElőnySzint(collectCéDobásInfo(távharcSession(kar, session, data), kar, data).céHatások);
  };
  it('a helyzet magától hat: fortély nélkül Hátrány-2, 1. fokú fortéllyal -1, 2. fokkal 0; Alkalmi tárgy -1; saját távfegyver 0', () => {
    expect(céSzint(k(), 1)).toBe(-2);
    expect(céSzint(k(fortély('Kard, lovag', 1)), 1)).toBe(-1);
    expect(céSzint(k(fortély('Kard, lovag', 2)), 1)).toBe(0);
    expect(céSzint(k(), 3)).toBe(-1);
    expect(céSzint(k(), 0)).toBe(0);
  });
  it('a kézzel bekapcsolt másik hajítás-helyzet kiesik, nincs duplázás', () => {
    const session = { ...alapK.session, aktív_helyzetek: ['Hajítás nem dobásra készített tárgyakkal'], aktív_távfegyver_index: 1 };
    expect(távharcSession(k(), session, data).aktív_helyzetek).toEqual(['Hajítás alkalmatlan fegyverrel']);
    const már = { ...session, aktív_helyzetek: ['Hajítás alkalmatlan fegyverrel'] };
    expect(távharcSession(k(), már, data)).toBe(már);
  });
});
