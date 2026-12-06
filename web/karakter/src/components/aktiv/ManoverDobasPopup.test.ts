import { describe, it, expect } from 'vitest';
import { parseFázisok, fázisSikeres, manőverFázisSikeres, rontottVFázis, ellenpróbaBiztosKudarc, ellenpróbaTöbblet, manőverEllenpróbaMódosító, manőverEllenpróbaForrások, manőverVégeredmény, gépiHelyzetVáltozás } from '../../engine/harc/manover-dobas-calc';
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

describe('Ellenpróba oldalak (md/066_04, 066_08_01 Lefegyverzés példa)', () => {
  const mk = { max_mp_támadó: 4, max_mp_védő: 2, belharc_fok_szorzó: 2, ellenpróba_normál_hiány_eh: -2 } as Parameters<typeof manőverEllenpróbaMódosító>[4];
  it('példa: Rühes 4 + k10 vs 13 (ellen MA 3 + Nehézség 10); 4 MP: 8 + k10; ellen 2 MP: célszám 15', () => {
    expect(4 + manőverEllenpróbaMódosító(0, 0, 0, false, mk)).toBe(4);
    expect(3 + 10 + manőverEllenpróbaMódosító(0, 0, 0, false, mk)).toBe(13);
    expect(4 + manőverEllenpróbaMódosító(4, 0, 0, false, mk)).toBe(8);
    expect(3 + 10 + manőverEllenpróbaMódosító(2, 0, 0, false, mk)).toBe(15);
  });
  it('Belharcos fok csak belharcos manővernél (+2 / fok)', () => {
    expect(manőverEllenpróbaMódosító(1, 2, -3, true, mk)).toBe(1 + 4 - 3);
    expect(manőverEllenpróbaMódosító(1, 2, -3, false, mk)).toBe(1 - 3);
  });
  it('Normál követelmény-hiány: Hátrány-2 forrás', () => {
    expect(manőverEllenpróbaForrások('normál', [], mk).map(h => h.érték)).toEqual([-2]);
    expect(manőverEllenpróbaForrások('mind', [], mk)).toEqual([]);
  });
  it('végeredmény: immunis / Erős hiány azonnal sikertelen, pending követelmény folyamatban', () => {
    const m = { ellenpróba_bünteti: false, fázis_cselekvő: {}, megakasztás_túldobás: null };
    const o = { immunis: false, követelményDöntés: 'mind' as const, vanKövetelmény: false };
    expect(manőverVégeredmény(m, ['V', 'E'], ['igen', 'igen'], o)).toBe('sikeres');
    expect(manőverVégeredmény(m, ['V', 'E'], ['igen', 'pending'], o)).toBe('folyamatban');
    expect(manőverVégeredmény(m, ['V', 'E'], ['nem', 'pending'], o)).toBe('sikertelen');
    expect(manőverVégeredmény(m, ['M', 'E'], ['igen', 'pending'], o)).toBe('sikertelen');   // the opponent's Megakasztás hit
    expect(manőverVégeredmény(m, ['V', 'E'], ['pending', 'pending'], { ...o, immunis: true })).toBe('sikertelen');
    expect(manőverVégeredmény(m, ['V', 'E'], ['pending', 'pending'], { ...o, vanKövetelmény: true, követelményDöntés: 'pending' })).toBe('folyamatban');
  });
});

describe('gépiHelyzetVáltozás (manoverek.yaml gépi_hatás, popup gomb + sim)', () => {
  const h = [
    { típus: 'helyzet_be' as const, kire: 'ki' as const, érték: 'Belharci helyzet' },
    { típus: 'helyzet_be' as const, kire: 'cél' as const, érték: 'Belharci helyzet' },
    { típus: 'helyzet_ki' as const, kire: 'ki' as const, érték: 'Földön fekve' },
    { típus: 'seb' as const, kire: 'cél' as const, érték: 5, seb_típus: 'Z' as const },
  ];
  it('csak a saját oldal helyzetei; meglévőt nem duplikál, hiányzót nem vesz le', () => {
    expect(gépiHelyzetVáltozás(h, 'ki', ['Földön fekve'])).toEqual({ helyzetek: ['Belharci helyzet'], változás: ['+ Belharci helyzet', '- Földön fekve'] });
    expect(gépiHelyzetVáltozás(h, 'cél', ['Belharci helyzet'])).toEqual({ helyzetek: ['Belharci helyzet'], változás: [] });
  });
});
