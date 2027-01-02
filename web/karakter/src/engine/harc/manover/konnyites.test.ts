import { describe, it, expect } from 'vitest';
import { aktívKönnyítések, fázisokMegakasztóNélkül, könnyítettFázisok, könnyítőHelyzetek } from '.';
import type { Session } from '../../types';
import { loadGameDataSync } from '../../../__tests__/load-gamedata';

const data = loadGameDataSync();

const könnyítés = (helyzetek: string[]) => aktívKönnyítések({ aktív_helyzetek: helyzetek } as unknown as Session, data);

describe('aktívKönnyítések (harci_helyzetek.yaml manőver_könnyítés)', () => {
  it('a Meglepetés és az Orvtámadás könnyít, más aktív helyzet nem', () => {
    expect(könnyítőHelyzetek(data).map(h => h.id)).toEqual(['meglepetés', 'orvtámadás']);
    expect(könnyítés(['Meglepetés', 'Fegyverelőny']).map(h => h.id)).toEqual(['meglepetés']);
    expect(könnyítés(['Orvtámadás']).map(h => h.id)).toEqual(['orvtámadás']);
    expect(könnyítés(['Belharci helyzet'])).toEqual([]);
    expect(könnyítés([])).toEqual([]);
  });
});

describe('könnyítettFázisok (md/066_03)', () => {
  it('Meglepetés: csak M kiesik, V és E marad', () => {
    expect(könnyítettFázisok(['M', 'V', 'E'], könnyítés(['Meglepetés']))).toEqual(['V', 'E']);
    expect(könnyítettFázisok(['M', 'E'], könnyítés(['Meglepetés']))).toEqual(['E']);
  });
  it('Orvtámadás: M és V kiesik, csak E marad (Meglepetéssel együtt is)', () => {
    expect(könnyítettFázisok(['V', 'E'], könnyítés(['Orvtámadás']))).toEqual(['E']);
    expect(könnyítettFázisok(['M', 'V', 'E'], könnyítés(['Meglepetés', 'Orvtámadás']))).toEqual(['E']);
  });
  it('Orvtámadás, csak M,V manőver → üres fázissor (azonnal sikeres)', () => {
    expect(könnyítettFázisok(['M', 'V'], könnyítés(['Orvtámadás']))).toEqual([]);
  });
  it('nincs könnyítés → változatlan', () => {
    expect(könnyítettFázisok(['M', 'V', 'E'], [])).toEqual(['M', 'V', 'E']);
  });
  it('Harcképtelen cél: Megakasztás / Végrehajtás kiesik (a manőver felé dől), az Ellenpróba marad', () => {
    expect(könnyítettFázisok(['M', 'V', 'E'], [], true)).toEqual(['E']);
    expect(könnyítettFázisok(['V'], [], true)).toEqual([]);
    expect(könnyítettFázisok(['M', 'V', 'E'], könnyítés(['Meglepetés']), true)).toEqual(['E']);
  });
});

describe('fázisokMegakasztóNélkül (md/066_04: aki nem támadhat, nem is akaszthat meg)', () => {
  const fázisok = (id: string) => fázisokMegakasztóNélkül(data.manoverek.find(m => m.id === id)!);
  it('az áldozat Megakasztása kiesik, a többi fázis marad', () => {
    expect(fázisok('belharcba_kerülés')).toEqual(['E']);
    expect(fázisok('áttörés')).toEqual(['V', 'E']);
  });
  it('ahol az alkalmazó dobja a Megakasztást, ott marad', () => {
    expect(fázisok('távoltartás')).toEqual(['M', 'E']);
  });
});
