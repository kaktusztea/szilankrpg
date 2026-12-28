import { describe, it, expect } from 'vitest';
import { loadGameDataSync } from '../../__tests__/load-gamedata';
import { extraKapcsol, extrakInfoTételek, type CélPajzs, type DobásCél, type ExtraKontextus } from '../extrak-info-calc';
import { célPajzsTé, páncélSpDelta } from './tamadas-allapot';
import { calcHarcComputed } from './harc-computed';
import { extraCÉBónuszok } from '../tavharc/tavharc-calc';
import type { TavfegyverAlap } from '../data-types';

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
    expect(fut('pajzsrongáló', 'nincs')).toEqual([0, false, 'feltételes']);
  });
});

describe('kézzel kapcsolt extrák', () => {
  const alap: ExtraKontextus = { aktívFeltételek: new Set(), fortélyFokok: new Map(), aktívStátuszok: new Set() };
  const extrák = (id: string) => [{ id }];
  const def = (id: string) => data.fegyverExtrák[id];
  const tétel = (id: string, ctx: ExtraKontextus) => extrakInfoTételek(extrák(id), data.fegyverExtrák, ctx)[0];

  it('SP-hatás be- és kikapcsolva; visszakapcsolva újra a feltétel dönt', () => {
    const id = 'panceltalant_jobban_sebez';
    const sp = (ctx: ExtraKontextus, páncél: 'csupasz' | 'lemez') => páncélSpDelta(undefined, undefined, páncél, extrák(id), data.fegyverExtrák, ctx).extraDelta;
    expect([sp(alap, 'csupasz'), sp(alap, 'lemez')]).toEqual([3, 0]);
    const be = { ...alap, kapcsoltExtrák: extraKapcsol(def(id), { ...alap, célPáncélKategória: 'páncélos' }) };
    expect(be.kapcsoltExtrák).toEqual({ [id]: true });
    expect(sp(be, 'lemez')).toBe(3);
    const ki = { ...alap, kapcsoltExtrák: extraKapcsol(def(id), { ...alap, célPáncélKategória: 'vérttelen' }) };
    expect(sp(ki, 'csupasz')).toBe(0);
    expect(tétel(id, ki)).toMatchObject({ státusz: 'inaktív', kézi: true, kapcsolhatóCélok: ['SP'], összecsukott: false });
    expect(extraKapcsol(def(id), { ...ki, célPáncélKategória: 'vérttelen' })).toEqual({});
  });
  it('pajzsos extra: kikapcsolva nincs TÉ bónusz; pajzs nélkül nincs mit kapcsolni', () => {
    const id = 'pajzs_megkerulese';
    const té = (ctx: ExtraKontextus) => célPajzsTé('nagy', { aktív_helyzetek: [] }, { ...data.testKarakter.session, aktív_helyzetek: [] }, data, extrák(id), ctx).bónusz;
    expect([té(alap), té({ ...alap, kapcsoltExtrák: { [id]: false } })]).toEqual([16, 0]);
    expect(tétel(id, { ...alap, célPajzs: 'nincs' }).kapcsolhatóCélok).toEqual([]);
  });
  it('minden extra csak annak a dobásnak az ablakában kapcsolható, amelyikbe számít', () => {
    const ctx: ExtraKontextus = { ...alap, célPajzs: 'nagy' };
    const célú = (cél: DobásCél) => Object.keys(data.fegyverExtrák).filter(id => tétel(id, ctx)?.kapcsolhatóCélok.includes(cél)).sort();
    expect([célú('TÉ'), célú('CÉ'), célú('SP')]).toEqual([
      ['lancos_pajzs_reszleges_megkerulese', 'pajzs_megkerulese'], ['tavharc_kozeli_celra_pontos'],
      ['kopjas_roham', 'lohatrol_hatekony', 'panceltalant_jobban_sebez'],
    ]);
  });
  it('a dobásba számító extra hatása additív (az extraBónuszok extránként összegez)', () => {
    const módok = Object.values(data.fegyverExtrák).flatMap(d => d.hatás ?? [])
      .filter(h => ['TÉ', 'SP', 'CÉ'].includes(h.cél) && !h.alcél && typeof h.érték === 'number').map(h => h.mód);
    expect([...new Set(módok)]).toEqual(['flat']);
  });
  it('a bónusz forrással: TÉ, SP, CÉ', () => {
    const session = { ...data.testKarakter.session, aktív_helyzetek: [] };
    expect(célPajzsTé('nagy', session, session, data, extrák('pajzs_megkerulese'), alap).bónuszok).toEqual([{ forrás: 'Pajzs megkerülése', érték: 16 }]);
    expect(célPajzsTé('nincs', session, session, data, extrák('pajzs_megkerulese'), alap).bónuszok).toEqual([]);
    const sp = páncélSpDelta(data.sebzésjellegPáncélMátrix, 'zúzó', 'csupasz', [{ id: 'panceltalant_jobban_sebez' }, { id: 'sfe_duplazodik' }], data.fegyverExtrák, alap);
    expect(sp.extrák).toEqual([{ forrás: 'Páncéltalant jobban sebez', érték: 3 }]);
    expect(sp.delta).toBe(sp.mátrixDelta + 3);
    const tőr = { extrák: ['tavharc_kozeli_celra_pontos'] } as unknown as TavfegyverAlap;
    expect(extraCÉBónuszok(tőr, data, { ...alap, cella: 1 })).toEqual([{ forrás: 'Távharc Közeli célra pontos', érték: 3 }]);
    expect(extraCÉBónuszok(tőr, data, { ...alap, cella: 2 })).toEqual([]);
  });
  it('sorrend: a nem teljesülők alul, azon belül pozitív, semleges, negatív; manőver-extra nincs köztük', () => {
    const mind = extrakInfoTételek(Object.keys(data.fegyverExtrák).map(id => ({ id })), data.fegyverExtrák, alap);
    const csoportok = mind.map(t => `${t.összecsukott ? 'alul' : 'felül'}:${t.előjel}`).filter((c, i, l) => c !== l[i - 1]);
    expect(csoportok).toEqual(['felül:pozitív', 'felül:semleges', 'felül:negatív', 'alul:pozitív', 'alul:semleges', 'alul:negatív']);
    expect(mind.every(t => t.összecsukott === ['inaktív', 'fortély_kell'].includes(t.státusz))).toBe(true);
    expect(mind.filter(t => data.fegyverExtrák[t.id].hatás?.every(h => h.feltétel?.startsWith('manőver:')))).toEqual([]);
  });
});
