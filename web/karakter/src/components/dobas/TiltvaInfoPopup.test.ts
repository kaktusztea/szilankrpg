import { describe, it, expect } from 'vitest';
import { harcképtelenSzöveg, mondatokraTörve } from './TiltvaInfoPopup';
import { loadGameDataSync } from '../../__tests__/load-gamedata';

describe('mondatokraTörve', () => {
  it('a "Nem támad, hátrál. VÉ csökk ellenfélnek: 1+k20P." szöveg 2 mondatra törik', () => {
    expect(mondatokraTörve('Nem támad, hátrál. VÉ csökk ellenfélnek: 1+k20P.')).toEqual([
      'Nem támad, hátrál.',
      'VÉ csökk ellenfélnek: 1+k20P.',
    ]);
  });

  it('egymondatos szöveg → 1 elem', () => {
    expect(mondatokraTörve('Egyetlen mondat.')).toEqual(['Egyetlen mondat.']);
  });

  it('üres szöveg → üres lista', () => {
    expect(mondatokraTörve('')).toEqual([]);
  });

  it('záró pont nélküli utolsó mondat is pontot kap', () => {
    expect(mondatokraTörve('Első. Második')).toEqual(['Első.', 'Második.']);
  });
});

describe('harcképtelenSzöveg', () => {
  const data = loadGameDataSync();
  /** Any státusz fok that forbids this. */
  const tiltó = (cél: string, nem = '') => {
    for (const s of data.statuszok) {
      const fok = s.fokok.find(f => f.hatások.some(h => h.mód === 'letilt' && h.cél === cél) && !f.hatások.some(h => h.mód === 'letilt' && h.cél === nem));
      if (fok) return `${s.id} (${fok.fok})`;
    }
    throw new Error(cél);
  };
  it('nem mond ellent a mozgást és a KÉ dobást tiltó státusznak', () => {
    const szöveg = (...aktív_státuszok: string[]) => harcképtelenSzöveg({ ...data.testKarakter.session, aktív_státuszok }, data.testKarakter, data);
    expect(szöveg()).toBe('Tudsz mozogni, menni, de harcolni nem. Ellened minden támadás automatikus Sebzés. KÉ dobás engedélyezett.');
    expect(szöveg(tiltó('mozgás', 'ké_dobás'))).toMatch(/^Helyet változtatni és harcolni sem tudsz\. .*KÉ dobás engedélyezett\.$/);
    const kötve = { ...data.testKarakter.session, aktív_helyzetek: ['Helyhez kötve'] };
    expect(harcképtelenSzöveg(kötve, data.testKarakter, data)).toMatch(/^Helyet változtatni és harcolni sem tudsz\./);
    expect(szöveg(tiltó('ké_dobás'))).toMatch(/KÉ dobás: automatikus kudarc\.$/);
  });
});
