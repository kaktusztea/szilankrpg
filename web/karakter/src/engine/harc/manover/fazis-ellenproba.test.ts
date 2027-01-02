import { describe, it, expect } from 'vitest';
import { parseFázisok, manőverFázisSikeres, manőverBüntetve, sikertelenManőverVéCsökkentés, ellenpróbaBiztosKudarc, manőverEllenpróbaMódosító, manőverEllenpróbaForrások, manőverVégeredmény, gépiHelyzetVáltozás } from '.';
import type { FázisEredmény } from '.';
import { loadGameDataSync } from '../../../__tests__/load-gamedata';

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

describe('sikertelenManőverVéCsökkentés (md/066_04)', () => {
  const mk = { sikertelen_manőver_vé_csökkentés: 1 };
  it('a definícióban van Végrehajtás → fix 1', () => {
    expect(sikertelenManőverVéCsökkentés({ fázisok: 'M,V,E' }, mk)).toBe(1);
    expect(sikertelenManőverVéCsökkentés({ fázisok: 'V,E' }, mk)).toBe(1);
  });
  it('nincs Végrehajtás (nem támadó, pl. Felállás földről: M,E) → 0', () => {
    expect(sikertelenManőverVéCsökkentés({ fázisok: 'M,E' }, mk)).toBe(0);
    expect(sikertelenManőverVéCsökkentés({ fázisok: 'E' }, mk)).toBe(0);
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
    expect(manőverFázisSikeres('M', 'igen', sima)).toBe(false);
  });
  it('fázis_cselekvő: én (Távoltartás M): igen = siker', () => {
    const távoltartás = { ellenpróba_bünteti: false, fázis_cselekvő: { M: 'én' as const } };
    expect(manőverFázisSikeres('M', 'igen', távoltartás)).toBe(true);
    expect(manőverFázisSikeres('M', 'nem', távoltartás)).toBe(false);
  });
  it('pending: egyik cselekvőnél sem siker', () => {
    expect(manőverFázisSikeres('M', 'pending', sima)).toBe(false);
    expect(manőverFázisSikeres('V', 'pending', sima)).toBe(false);
  });
  it('bünteti + E: a rontott ellenpróba sem buktat, csak a pending nem siker', () => {
    expect(manőverFázisSikeres('E', 'nem', bünteti)).toBe(true);
    expect(manőverFázisSikeres('E', 'pending', bünteti)).toBe(false);
  });
  it('bünteti, de nem E fázis → cselekvő-alapú', () => {
    expect(manőverFázisSikeres('V', 'nem', bünteti)).toBe(false);
  });
  it('manőverBüntetve: csak bünteti manőver rontott Ellenpróbája', () => {
    expect(manőverBüntetve(bünteti, ['V', 'E'], ['igen', 'nem'])).toBe(true);
    expect(manőverBüntetve(bünteti, ['V', 'E'], ['igen', 'igen'])).toBe(false);
    expect(manőverBüntetve(sima, ['V', 'E'], ['igen', 'nem'])).toBe(false);
    expect(manőverBüntetve(bünteti, ['V'], ['nem'])).toBe(false);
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
    const m = { ellenpróba_bünteti: false, fázis_cselekvő: {} };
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
    { típus: 'helyzet_be' as const, kire: 'alkalmazó' as const, érték: 'Belharci helyzet' },
    { típus: 'helyzet_be' as const, kire: 'cél' as const, érték: 'Belharci helyzet' },
    { típus: 'helyzet_ki' as const, kire: 'alkalmazó' as const, érték: 'Földön fekve' },
    { típus: 'seb' as const, kire: 'cél' as const, érték: 5, seb_típus: 'Z' as const },
  ];
  const data = loadGameDataSync();
  const változás = (hatások: Parameters<typeof gépiHelyzetVáltozás>[0], kire: 'alkalmazó' | 'cél', aktív_helyzetek: string[]) => {
    const r = gépiHelyzetVáltozás(hatások, kire, { ...data.testKarakter.session, aktív_helyzetek }, data, []);
    return [r.session.aktív_helyzetek, r.változás];
  };
  it('csak a saját oldal helyzetei; meglévőt nem duplikál, hiányzót nem vesz le', () => {
    expect(változás(h, 'alkalmazó', ['Földön fekve'])).toEqual([['Belharci helyzet'], ['+ Belharci helyzet', '- Földön fekve']]);
    expect(változás(h, 'cél', ['Belharci helyzet'])).toEqual([['Belharci helyzet'], []]);
  });
  it('az új helyzet leveszi, amit kizár; amit egy aktív helyzet egyoldalúan kizár, nem kerül fel', () => {
    const be = (név: string) => [{ típus: 'helyzet_be' as const, kire: 'cél' as const, érték: név }];
    expect(változás(be('Földön fekve'), 'cél', ['Lovas harc'])).toEqual([['Földön fekve'], ['+ Földön fekve', '- Lovas harc']]);
    expect(változás(be('Földön fekve'), 'cél', ['Leszorítva - harcol'])).toEqual([['Leszorítva - harcol'], []]);
    // Orvtámadás goes off with the manőver itself, so it blocks nothing.
    expect(változás(be('Hátulról támadás'), 'cél', ['Orvtámadás'])[0]).toContain('Hátulról támadás');
  });
});
