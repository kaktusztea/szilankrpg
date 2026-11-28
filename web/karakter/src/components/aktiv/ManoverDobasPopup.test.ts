import { describe, it, expect } from 'vitest';
import { parseFázisok, fázisSikeres, manőverFázisSikeres, rontottVFázis, ellenpróbaBiztosKudarc, ellenpróbaTöbblet } from '../../engine/harc/manover-dobas-calc';
import type { FázisEredmény } from '../../engine/harc/manover-dobas-calc';

describe('parseFázisok', () => {
  it('parses "M,V,E" → [M, V, E]', () => {
    expect(parseFázisok('M,V,E')).toEqual(['M', 'V', 'E']);
  });
  it('parses "V,E" → [V, E]', () => {
    expect(parseFázisok('V,E')).toEqual(['V', 'E']);
  });
  it('parses "E (M*)" → [E, M] (megőrzi a stringbeli sorrendet, * eldobva)', () => {
    expect(parseFázisok('E (M*)')).toEqual(['E', 'M']);
  });
  it('parses "M*,E" → [M, E]', () => {
    expect(parseFázisok('M*,E')).toEqual(['M', 'E']);
  });
  it('parses "E" → [E]', () => {
    expect(parseFázisok('E')).toEqual(['E']);
  });
});

describe('fázisSikeres', () => {
  it('ellenfél akaszt: "nem" (elhibázta) = manőver siker', () => {
    expect(fázisSikeres('nem', 'ellenfél')).toBe(true);
  });
  it('ellenfél akaszt: "igen" (talált) = manőver kudarc', () => {
    expect(fázisSikeres('igen', 'ellenfél')).toBe(false);
  });
  it('én cselekvő (Távoltartás-M / V / E): "igen" (talált/elért) = siker', () => {
    expect(fázisSikeres('igen', 'én')).toBe(true);
  });
  it('én cselekvő: "nem" = kudarc', () => {
    expect(fázisSikeres('nem', 'én')).toBe(false);
  });
  it('pending = mindig false', () => {
    expect(fázisSikeres('pending', 'ellenfél')).toBe(false);
    expect(fázisSikeres('pending', 'én')).toBe(false);
  });
});

describe('rontottVFázis (sikertelen V → VÉ csökkentés, md/066_04)', () => {
  const P = (s: string) => parseFázisok(s);
  const E = (...e: FázisEredmény[]) => e;

  it('aktív mód, V rontott (nem), van V-dobás → true', () => {
    expect(rontottVFázis(P('M,V,E'), E('nem', 'nem', 'pending'), 'aktív', true)).toBe(true);
  });
  it('V talált (igen) → false', () => {
    expect(rontottVFázis(P('M,V,E'), E('nem', 'igen', 'pending'), 'aktív', true)).toBe(false);
  });
  it('nincs V-dobás → false (nincs k20 a VÉ-csökkentéshez)', () => {
    expect(rontottVFázis(P('M,V,E'), E('nem', 'nem', 'pending'), 'aktív', false)).toBe(false);
  });
  it('passzív mód → false (engem támadnak, nem én dobok V-t)', () => {
    expect(rontottVFázis(P('M,V,E'), E('nem', 'nem', 'pending'), 'passzív', true)).toBe(false);
  });
  it('nincs V fázis (csak E) → false', () => {
    expect(rontottVFázis(P('E'), E('nem'), 'aktív', true)).toBe(false);
  });
  it('rontott Megakasztás (M nem) NEM okoz VÉ-csökkentést, ha V nem fut (md/066_04 🔆)', () => {
    // M-only fázissor: a V hiányzik, így a rontott M-re sem jár VÉ-csökkentés.
    expect(rontottVFázis(P('M'), E('nem'), 'aktív', true)).toBe(false);
  });
});

describe('ellenpróbaBiztosKudarc', () => {
  it('Nehézség - 1 → biztos kudarc (ellen MA 0 mellett sem éri el)', () => {
    expect(ellenpróbaBiztosKudarc(11, 12)).toBe(true);
  });
  it('pont a Nehézség → nem biztos kudarc (ellen MA 0 esetén elérheti)', () => {
    expect(ellenpróbaBiztosKudarc(12, 12)).toBe(false);
  });
  it('Nehézség fölött → nem biztos kudarc', () => {
    expect(ellenpróbaBiztosKudarc(15, 12)).toBe(false);
  });
});

describe('manőverFázisSikeres', () => {
  const sima = { ellenpróba_bünteti: false, fázis_cselekvő: {} };
  const bünteti = { ellenpróba_bünteti: true, fázis_cselekvő: {} };
  it('alapeset: cselekvő-alapú (V én: igen = siker, M ellenfél: nem = siker)', () => {
    expect(manőverFázisSikeres('V', 'igen', sima)).toBe(true);
    expect(manőverFázisSikeres('E', 'nem', sima)).toBe(false);
    expect(manőverFázisSikeres('M', 'nem', sima)).toBe(true);
  });
  it('bünteti + E: a rontott ellenpróba sem buktat, csak a pending nem siker', () => {
    expect(manőverFázisSikeres('E', 'nem', bünteti)).toBe(true);
    expect(manőverFázisSikeres('E', 'pending', bünteti)).toBe(false);
  });
  it('bünteti, de nem E fázis → cselekvő-alapú', () => {
    expect(manőverFázisSikeres('V', 'nem', bünteti)).toBe(false);
  });
});

describe('Nagy siker: megakasztás_túldobás (md/066_06 Belharcba kerülés)', () => {
  const belharcba = { ellenpróba_bünteti: false, fázis_cselekvő: {}, megakasztás_túldobás: 4 };
  const sima = { ellenpróba_bünteti: false, fázis_cselekvő: {} };
  it('találó Megakasztás (igen) nem zárja le a manővert; sima manővernél igen', () => {
    expect(manőverFázisSikeres('M', 'igen', belharcba)).toBe(true);
    expect(manőverFázisSikeres('M', 'pending', belharcba)).toBe(false);
    expect(manőverFázisSikeres('M', 'igen', sima)).toBe(false);
  });
  it('az Ellenpróba továbbra is dönt', () => {
    expect(manőverFázisSikeres('E', 'igen', belharcba)).toBe(true);
    expect(manőverFázisSikeres('E', 'nem', belharcba)).toBe(false);
  });
  it('ellenpróbaTöbblet: csak találó Megakasztás után +4', () => {
    expect(ellenpróbaTöbblet(belharcba, ['M', 'E'], ['igen', 'pending'])).toBe(4);
    expect(ellenpróbaTöbblet(belharcba, ['M', 'E'], ['nem', 'pending'])).toBe(0);
    expect(ellenpróbaTöbblet(belharcba, ['M', 'E'], ['pending', 'pending'])).toBe(0);
    expect(ellenpróbaTöbblet(belharcba, ['E'], ['pending'])).toBe(0);   // Meglepetés: nincs M
    expect(ellenpróbaTöbblet(sima, ['M', 'E'], ['igen', 'pending'])).toBe(0);
  });
});
