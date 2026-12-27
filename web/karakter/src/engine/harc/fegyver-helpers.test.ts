import { describe, it, expect } from 'vitest';
import { fogásElérhető, getFegyverhossz, kétkezesLehetséges } from './fegyver-helpers';
import { loadGameDataSync } from '../../__tests__/load-gamedata';
import { validKarakter } from '../../__tests__/karakter-fixture';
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

describe('fogásElérhető (md/064_02_10), valódi adattal', () => {
  const valódi = loadGameDataSync();
  const fegyverek = (...alapok: string[]) => alapok.map((alap, i) => ({ id: `f${i}`, alap })) as Karakter['fegyverek'];
  const elérhető = (patch: Partial<Karakter>) =>
    ['egyfegyveres', 'fegyver_pajzs', 'fegyver_hárító', 'kétkezes'].filter(fogás => fogásElérhető(fogás, valódi, validKarakter(patch), 'f0'));
  const pajzs = { méret: 'kis' } as Karakter['pajzs'];
  const hárítófortély = [{ id: 'hárítófegyver_használat', fok: 1, elem: '' }];

  it('egykezes fegyverrel a kétkezes mindig, a pajzs és a hárító csak ha van', () => {
    expect(elérhető({ fegyverek: fegyverek('Kard, lovag') })).toEqual(['egyfegyveres', 'kétkezes']);
    expect(elérhető({ fegyverek: fegyverek('Kard, lovag'), pajzs })).toEqual(['egyfegyveres', 'fegyver_pajzs', 'kétkezes']);
    expect(elérhető({ fegyverek: fegyverek('Kard, lovag', 'Hárító: Tonfa'), fortélyok: hárítófortély }))
      .toEqual(['egyfegyveres', 'fegyver_hárító', 'kétkezes']);
  });
  it('nem elérhető: hárító fortély nélkül, nála nem lévő pajzs / hárító', () => {
    expect(elérhető({ fegyverek: fegyverek('Kard, lovag', 'Hárító: Tonfa') })).not.toContain('fegyver_hárító');
    const [kard, tonfa] = fegyverek('Kard, lovag', 'Hárító: Tonfa');
    expect(elérhető({ fegyverek: [kard, { ...tonfa, hely: 'külső' }], fortélyok: hárítófortély, pajzs: { ...pajzs, hely: 'külső' } }))
      .toEqual(['egyfegyveres', 'kétkezes']);
  });
  it('kétkezes fegyver, puszta kéz vagy üres kéz: csak Egyfegyveres', () => {
    for (const alapok of [['Bot, hosszú'], ['Puszta kéz'], []]) expect(elérhető({ fegyverek: fegyverek(...alapok), pajzs })).toEqual(['egyfegyveres']);
  });
  it('getFegyverhossz: névből; ismeretlen fegyver 0', () => {
    expect(['Kard, lovag', 'kard, LOVAG', 'nincs ilyen'].map(név => getFegyverhossz(valódi, név))).toEqual([3, 3, 0]);
  });
});
