/**
 * Felszerelés pure logika önteszt (engine/felszereles.ts).
 * Fedi: sávhatárok, auto-kudarc, VAGY-VAGY fegyverpont (Balta), hely
 * kihagyás, páncél-fedés küszöb.
 */
import { describe, it, expect, beforeAll } from 'vitest';
import {
  felszerelésMax, felszerelésTerhelés, felszerelésHátrány, felszerelésSorok, fizikaiTulajdonság, helyBeállítva,
} from '../engine/felszereles';
import { loadGameDataSync } from '../__tests__/load-gamedata';
import { validKarakter } from '../__tests__/karakter-fixture';
import type { GameData } from '../engine/data-loader';
import type { Karakter } from '../engine/types';

let data: GameData;
let base: Karakter;

beforeAll(() => {
  data = loadGameDataSync();
  base = data.emptyKarakter;
});

describe('felszerelésMax / felszerelésHátrány', () => {
  it('keret = 2 + Erő', () => {
    const k: Karakter = { ...base, tulajdonságok: { ...base.tulajdonságok, erő: 5 } };
    expect(felszerelésMax(k, data)).toBe(7);
  });

  it('sávhatárok: 0 → nincs, 1 → -1, 2 → -2', () => {
    expect(felszerelésHátrány(5, 5, data)).toMatchObject({ ehSzint: 0, autoKudarc: false, nemHarcol: false });
    expect(felszerelésHátrány(6, 5, data)).toMatchObject({ ehSzint: -1, autoKudarc: false });
    expect(felszerelésHátrány(7, 5, data)).toMatchObject({ ehSzint: -2, autoKudarc: false });
  });

  it('a legnagyobb sáv fölött: auto kudarc + nem harcol', () => {
    const r = felszerelésHátrány(8, 5, data); // túllépés 3
    expect(r).toMatchObject({ ehSzint: -2, autoKudarc: true, nemHarcol: true });
  });
});

describe('felszerelésTerhelés / sorok', () => {
  it('VAGY-VAGY fegyverpont: Balta (egykezes=0 VAGY nehéz=1) → 1', () => {
    const k: Karakter = {
      ...base,
      fegyverek: [{ alap: 'Balta', név: '', anyag: 'acél', idea: 0 }],
    };
    expect(felszerelésTerhelés(k, data)).toBe(1);
  });

  it('egyedi felszerelés_pont: Garott (kétkezes, de 0) → 0', () => {
    const k: Karakter = {
      ...base,
      fegyverek: [{ alap: 'Garott', név: '', anyag: 'acél', idea: 0 }],
    };
    expect(felszerelésTerhelés(k, data)).toBe(0);
  });

  it('"nincs nálad" fegyver NEM számít', () => {
    const k: Karakter = {
      ...base,
      fegyverek: [{ alap: 'Balta', név: '', anyag: 'acél', idea: 0, hely: 'nincs' }],
    };
    expect(felszerelésTerhelés(k, data)).toBe(0);
    // de a sorban megjelenik (read-only), csak nem számít
    const sor = felszerelésSorok(k, data).find(s => s.típus === 'fegyver');
    expect(sor?.számít).toBe(false);
  });

  it('kézi tárgy mérete pontozódik (nagy=2), kicsi=0', () => {
    const k: Karakter = {
      ...base,
      felszerelés: { tárgyak: [{ név: 'Láda', méret: 'nagy' }, { név: 'Kötél', méret: 'kicsi' }] },
    };
    expect(felszerelésTerhelés(k, data)).toBe(2);
  });

  it('"nincs nálad" pajzs nem számít', () => {
    const k: Karakter = {
      ...base,
      pajzs: { méret: 'nagy', hely: 'nincs' },
    };
    expect(felszerelésTerhelés(k, data)).toBe(0);
  });

  it('"külső" kézi tárgy NEM számít a terhelésbe, de a sor külső=true', () => {
    const k: Karakter = {
      ...base,
      felszerelés: { tárgyak: [{ név: 'Láda', méret: 'nagy', hely: 'külső' }] },
    };
    expect(felszerelésTerhelés(k, data)).toBe(0);
    const sor = felszerelésSorok(k, data).find(s => s.típus === 'kézi');
    expect(sor).toMatchObject({ külső: true, számít: false, kulcs: 'Láda' });
  });

  it('"nincs nálad" kézi tárgy NEM számít (hely: nincs), a sor külső=false', () => {
    const k: Karakter = {
      ...base,
      felszerelés: { tárgyak: [{ név: 'Láda', méret: 'nagy', hely: 'nincs' }] },
    };
    expect(felszerelésTerhelés(k, data)).toBe(0);
    const sor = felszerelésSorok(k, data).find(s => s.típus === 'kézi');
    expect(sor).toMatchObject({ külső: false, számít: false });
  });

  it('"külső" fegyver NEM számít', () => {
    const k: Karakter = {
      ...base,
      fegyverek: [{ alap: 'Balta', név: '', anyag: 'acél', idea: 0, hely: 'külső' }],
    };
    expect(felszerelésTerhelés(k, data)).toBe(0);
    const sor = felszerelésSorok(k, data).find(s => s.típus === 'fegyver');
    expect(sor).toMatchObject({ külső: true, számít: false });
  });
});

describe('fizikaiTulajdonság', () => {
  it('Erő/Edzettség/Ügyesség/Gyorsaság fizikai; Érzékenység, Intelligencia nem (md/010_11 Próba-kategóriák)', () => {
    for (const t of ['erő', 'edzettség', 'ügyesség', 'gyorsaság']) {
      expect(fizikaiTulajdonság(t, data)).toBe(true);
    }
    expect(fizikaiTulajdonság('érzékenység', data)).toBe(false);
    expect(fizikaiTulajdonság('intelligencia', data)).toBe(false);
    expect(fizikaiTulajdonság('önuralom', data)).toBe(false);
  });
});

describe('helyBeállítva (Felszerelés + Akadály közös frissítő)', () => {
  const alap = () => validKarakter({ fegyverek: ['a', 'b'].map(id => ({ id, alap: 'Tőr', név: '', anyag: 'acél', idea: 0 })) });
  it('fegyver: id szerint, egy másik fegyver törlése után is a sajátján marad', () => {
    const k = helyBeállítva(alap(), 'b', 'külső');
    expect(k.fegyverek.map(f => f.hely)).toEqual([undefined, 'külső']);
    expect(k.fegyverek.filter(f => f.id !== 'a').map(f => f.hely)).toEqual(['külső']);
    expect(helyBeállítva(k, 'b').fegyverek[1].hely).toBeUndefined();
  });
  it('pajzs', () => {
    expect(helyBeállítva(alap(), 'pajzs', 'nincs').pajzs.hely).toBe('nincs');
  });
  it('páncél: a nincs / viselve a session.aktív_páncél, csak a külső a hely', () => {
    const állapot = (k: Karakter) => [k.páncél.hely, k.session.aktív_páncél];
    const külső = helyBeállítva(alap(), 'páncél', 'külső');
    expect(állapot(külső)).toEqual(['külső', false]);
    expect(állapot(helyBeállítva(külső, 'páncél', 'nincs'))).toEqual([undefined, false]);
    expect(állapot(helyBeállítva(helyBeállítva(külső, 'páncél', 'nincs'), 'páncél'))).toEqual([undefined, true]);
  });
});
