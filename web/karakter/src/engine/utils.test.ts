import { describe, it, expect } from 'vitest';
import { evaluateFeltétel, describeKepChange, harcmodorÖsszeg, clamp, dátumIdő, előjeles, előjelSzerint, tartomány } from './utils';
import { képzettségSzint, fortélyFok } from './azonosito';
import type { Session, Karakter } from './types';

describe('evaluateFeltétel', () => {
  const session = {
    fegyverfogás: 'egyfegyveres',
    aktív_fegyver: 'f0',
    aktív_helyzetek: ['Meglepetés'],
    aktív_taktikák: [{ név: 'Támadó' }],
    aktív_páncél: true,
  } as unknown as Session;
  const karakter = { fegyverek: [{ id: 'f0', alap: 'Hosszúkard' }] } as unknown as Karakter;

  it('matches fegyverfogás', () => {
    expect(evaluateFeltétel('fegyverfogás:egyfegyveres', session, karakter)).toBe(true);
    expect(evaluateFeltétel('fegyverfogás:kétkezes', session, karakter)).toBe(false);
  });
  it('matches fegyver', () => {
    expect(evaluateFeltétel('fegyver:hosszúkard', session, karakter)).toBe(true);
  });
  it('matches harci_helyzet', () => {
    expect(evaluateFeltétel('harci_helyzet:Meglepetés', session, karakter)).toBe(true);
    expect(evaluateFeltétel('harci_helyzet:Hátrány', session, karakter)).toBe(false);
  });
  it('matches taktika', () => {
    expect(evaluateFeltétel('taktika:Támadó', session, karakter)).toBe(true);
  });
  it('returns true for no prefix', () => {
    expect(evaluateFeltétel('valami', session, karakter)).toBe(true);
  });
});

describe('describeKepChange', () => {
  // A felirat a képzettség-def nevéből jön (id → név), az egyezés kulcs szerint.
  const data = { kepzettsegDefs: [{ id: 'a', név: 'A', többszörös: [] }, { id: 'b', név: 'B', többszörös: [] }] } as never;
  const kp = (id: string, szint: number) => ({ id, elem: '', szint });
  it('describes addition', () => {
    expect(describeKepChange([kp('a', 3)], [kp('a', 3), kp('b', 1)], data)).toBe('Képzettség: B 0→1');
  });
  it('describes removal', () => {
    expect(describeKepChange([kp('a', 3), kp('b', 2)], [kp('a', 3)], data)).toBe('Képzettség: B 2→0❌');
  });
  it('describes level change', () => {
    expect(describeKepChange([kp('a', 2)], [kp('a', 4)], data)).toBe('Képzettség: A 2→4');
  });
});

describe('képzettségSzint / fortélyFok / harcmodorÖsszeg', () => {
  const karakter = {
    képzettségek: [{ id: 'harcmodor', elem: 'kardvívás', szint: 5 }, { id: 'akrobatika', elem: '', szint: 2 }],
    fortélyok: [{ id: 'kétkezes_harc', fok: 3, elem: ''}],
  } as unknown as Karakter;

  it('képzettségSzint: hivatkozási kulcs szerint (felvett szint vagy 0)', () => {
    expect(képzettségSzint(karakter.képzettségek, 'harcmodor/kardvívás')).toBe(5);
    expect(képzettségSzint(karakter.képzettségek, 'akrobatika')).toBe(2);
    expect(képzettségSzint(karakter.képzettségek, 'harcmodor/rombolás')).toBe(0);
  });
  it('fortélyFok: id szerint, felvett fok vagy 0', () => {
    expect(fortélyFok(karakter.fortélyok, 'kétkezes_harc')).toBe(3);
    expect(fortélyFok(karakter.fortélyok, 'nincs_ilyen')).toBe(0);
  });
  it('harcmodorÖsszeg: közelharci harcmodor-elemek szintjének összege (hiányzó = 0)', () => {
    expect(harcmodorÖsszeg(karakter, ['kardvívás', 'rombolás'])).toBe(5);
    expect(harcmodorÖsszeg(karakter, [])).toBe(0);
  });
});

describe('clamp', () => {
  it('szorít tartományba', () => {
    expect(clamp(5, 0, 10)).toBe(5);
    expect(clamp(-3, 0, 10)).toBe(0);
    expect(clamp(15, 0, 10)).toBe(10);
  });
  it('határértékek benne vannak', () => {
    expect(clamp(0, 0, 10)).toBe(0);
    expect(clamp(10, 0, 10)).toBe(10);
  });
});

describe('számok és dátum megjelenítése', () => {
  it('előjel', () => {
    expect([2, -1, 0].map(előjeles)).toEqual(['+2', '-1', '0']);
    expect([2, -1, 0].map(x => előjelSzerint(x, 'jó', 'rossz'))).toEqual(['jó', 'rossz', '']);
    expect(előjelSzerint(0, 'jó', 'rossz', 'semleges')).toBe('semleges');
  });
  it('tartomány: mindkét vég benne van; fordított határokkal üres', () => {
    expect([tartomány(-1, 2), tartomány(3, 3), tartomány(2, 1)]).toEqual([[-1, 0, 1, 2], [3], []]);
  });
  it('dátum: helyi idő, két számjegyre töltve', () => expect(dátumIdő(new Date(2026, 0, 31, 8, 5))).toBe('2026-01-31 08:05'));
});
