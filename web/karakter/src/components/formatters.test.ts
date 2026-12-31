import { describe, it, expect } from 'vitest';
import { fmtCode, fmtHatás, fmtHatásSzöveg, hatásFeliratok, képzettségSzintOsztály, árFormátum } from './formatters';
import { KÉPZETTSÉG_SZINT_MAGAS } from '../ui-constants';
import { renderToStaticMarkup } from 'react-dom/server';

// A hatás → szöveg formázás egyetlen helye (Aktív chipek, Státusz picker, Taktika lista).
const név = (id: string) => ({ té_dobás: 'TÉ dobás', kezdeményezés: 'Kezdeményezés' }[id] ?? id);

describe('fmtHatás', () => {
  it('előny / hátrány: előjeles érték + cél', () => {
    expect(fmtHatás({ mód: 'előny', cél: 'té_dobás', érték: 2 }, név)).toBe('Előny+2: TÉ dobás');
    expect(fmtHatás({ mód: 'hátrány', cél: 'té_dobás', érték: -1 }, név)).toBe('Hátrány-1: TÉ dobás');
  });

  it('letilt / max_limit / arányos / enyhít', () => {
    expect(fmtHatás({ mód: 'letilt', cél: 'kezdeményezés' }, név)).toBe('❌ Letiltva: Kezdeményezés');
    expect(fmtHatás({ mód: 'letilt', cél: 'kezdeményezés', kivéve: ['x'] }, név)).toBe('❌ Letiltva: Kezdeményezés (kivételekkel)');
    expect(fmtHatás({ mód: 'max_limit', cél: 'té_dobás', érték: 5 }, név)).toBe('max 5: TÉ dobás');
    expect(fmtHatás({ mód: 'szorzó', cél: 'té_dobás', érték: 2 }, név)).toBe('×2: TÉ dobás');
    expect(fmtHatás({ mód: 'enyhít', cél: 'té_dobás', érték: 1 }, név)).toBe('Enyhítés+1: TÉ dobás');
  });

  it('szöveges: a megjegyzés, üresnél null (nem jelenik meg)', () => {
    expect(fmtHatás({ mód: 'szöveges', cél: 'x', megjegyzés: 'KM dönt' }, név)).toBe('KM dönt');
    expect(fmtHatás({ mód: 'szöveges', cél: 'x' }, név)).toBeNull();
  });

  it('ismeretlen operátor: nem dob, olvasható fallback', () => {
    expect(fmtHatás({ mód: 'valami_új', cél: 'té_dobás', érték: 3 }, név)).toBe('valami_új 3: TÉ dobás');
  });
});

describe('többi formázó', () => {
  it('árFormátum: legfeljebb egy tizedes', () => expect([5, 0.5, 12.96, 0.25].map(árFormátum)).toEqual(['5', '0.5', '13', '0.3']));
  it('képzettségSzintOsztály: a túllépés erősebb a kiemelésnél', () => {
    const osztály = (szint: number, túl = false) => képzettségSzintOsztály(szint, túl);
    expect([osztály(KÉPZETTSÉG_SZINT_MAGAS - 1), osztály(KÉPZETTSÉG_SZINT_MAGAS), osztály(KÉPZETTSÉG_SZINT_MAGAS, true)])
      .toEqual(['kep-szint', 'kep-szint kep-szint-high', 'kep-szint item-over']);
  });
  it('fmtCode / fmtHatásSzöveg: kód és Előny / Hátrány kiemelve, a szöveg nem vész el', () => {
    expect(renderToStaticMarkup(fmtCode('SP `1+k6` pont'))).toBe('SP <code class="fmt-code">1+k6</code> pont');
    expect(renderToStaticMarkup(fmtHatásSzöveg('KÉ: Előny+1, TÉ: Hátrány-2.')))
      .toBe('KÉ: <span class="fmt-elony">Előny+1</span>, TÉ: <span class="fmt-hatrany">Hátrány-2</span>.');
  });
  it('hatásFeliratok: az egymás után ismétlődő felirat egyszer', () => {
    const mozgás = { mód: 'letilt', cél: 'x', hatás_név: 'Mozgás - képtelen' };
    expect(hatásFeliratok([mozgás, mozgás, { mód: 'szöveges', cél: 'x' }, { ...mozgás, hatás_név: 'Más' }, mozgás], név))
      .toEqual(['Mozgás - képtelen', 'Más', 'Mozgás - képtelen']);
  });
});
