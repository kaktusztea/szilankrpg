import { describe, it, expect } from 'vitest';
import { loadGameDataSync } from '../../__tests__/load-gamedata';
import { extrakInfoTételek, type CélPajzs } from '../extrak-info-calc';
import { célPajzsTé } from './tamadas-allapot';
import { calcHarcComputed } from './harc-computed';

const data = loadGameDataSync();

describe('célPajzsTé - TÉ bónusz és extra-státusz a cél pajzsa szerint', () => {
  const k = data.testKarakter;
  const fut = (extra: string, pajzs: CélPajzs, aktív_helyzetek: string[] = [], célHelyzetek: string[] = []) => {
    const extrák = [{ id: extra }];
    const session = { ...k.session, aktív_taktikák: [], aktív_helyzetek };
    const { bónusz, választható, kontextus } = célPajzsTé(pajzs, { aktív_helyzetek: célHelyzetek }, session, data, extrák, calcHarcComputed(data, k, session).extraKontextus);
    return [bónusz, választható, extrakInfoTételek(extrák, data.fegyverExtrák, kontextus)[0].státusz];
  };
  it('pajzsméret szerinti hatású extra: a választott pajzs dönt', () => {
    expect(fut('pajzs_megkerulese', 'nincs')).toEqual([0, true, 'inaktív']);
    expect(fut('pajzs_megkerulese', 'nagy')).toEqual([16, true, 'aktív']);
    expect(fut('pajzs_megkerulese', 'nagy', [], ['Belharci helyzet'])).toEqual([3, true, 'aktív']);
    expect(fut('pajzs_megkerulese', 'nagy', ['Hátulról támadás'])).toEqual([0, false, 'inaktív']);
  });
  it('Pajzsrongáló: nincs mit választani, KM-döntés marad (nem inaktív)', () => {
    expect(fut('pajzsrongáló', 'nincs')).toEqual([0, false, 'km']);
  });
});
