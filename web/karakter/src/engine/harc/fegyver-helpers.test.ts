import { describe, it, expect } from 'vitest';
import { kétkezesLehetséges } from './fegyver-helpers';
import type { GameData } from '../data-loader';
import type { Karakter } from '../types';

const FEGYVEREK = [
  { név: 'Tőr', fegyverhossz: 0, módok: [{ Forgatás: 'egykezes' }] },
  { név: 'Pásztorbot', fegyverhossz: 0, módok: [{ Forgatás: 'kétkezes' }] },
  { név: 'Hárító: Kardtörő', fegyverhossz: 0, módok: [{ Forgatás: 'egykezes' }] },
];
const data = { fegyverek: FEGYVEREK } as unknown as GameData;

function char(...alapok: string[]): Karakter {
  return { fegyverek: alapok.map((alap, i) => ({ id: `f${i}`, alap })) } as unknown as Karakter;
}

describe('kétkezesLehetséges', () => {
  it('egyetlen nem-hárító fegyverrel is lehetséges (2 db azonos fegyver, pl. tőr)', () => {
    expect(kétkezesLehetséges(data, char('Tőr'), 'f0')).toBe(true);
  });

  it('kétkezes fegyver (pásztorbot) jobb kézben → nem lehetséges', () => {
    expect(kétkezesLehetséges(data, char('Pásztorbot'), 'f0')).toBe(false);
  });

  it('puszta kéz jobb kézben → nem lehetséges', () => {
    expect(kétkezesLehetséges(data, char('Puszta kéz'), 'f0')).toBe(false);
  });

  it('csak hárítófegyver → nincs nem-hárító fegyver → nem lehetséges', () => {
    expect(kétkezesLehetséges(data, char('Hárító: Kardtörő'), 'f0')).toBe(false);
  });

  it('nincs fegyver a jobb kézben → nem lehetséges', () => {
    expect(kétkezesLehetséges(data, char('Tőr'), 'puszta_kéz')).toBe(false);
  });
});
