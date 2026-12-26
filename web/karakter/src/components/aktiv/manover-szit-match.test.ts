import { describe, it, expect } from 'vitest';
import { szitFeltételTeljesül, szitModKezdőÁllapot, extraHordozóNév, kézbenLévőExtrák } from '../../engine/harc/manover-dobas-calc';
import type { Karakter, Session } from '../../engine/types';
import type { GameData } from '../../engine/data-loader';
import type { ModositoTabla } from '../../engine/data-types';

// Minimál fixtures: egy Tőrkard-szerű fegyver (pontos extrával) + taktika-feltétel forrás.
function makeData(): GameData {
  return {
    fegyverek: [
      { név: 'Tőrkard', kategória: 'kardvívó', fegyverhossz: 3, akadály: 0, övön_hordható: true, ár: null,
        extrák: [{ id: 'manover_preciz_tamadas_pontosabb', név: 'Manőver Precíz támadás pontosabb' }], módok: [{ aktor: 'pengehegy-kard', jelleg: 'szúró', sebzéstípus: 'elsődleges', TÉ: 0, VÉ: 0, SP: 0, Átütés: 0, Sebesség: 6, Forgatás: 'egykezes', Erőlimit: 99, FP: false }] },
      { név: 'Közepes Pajzs', kategória: 'pajzs', fegyverhossz: 0, akadály: 0, övön_hordható: false, ár: null,
        extrák: [{ id: 'manover_attores_alkalmas', név: 'Manőver Áttörés alkalmas' }], módok: [] },
    ],
    taktikak: [{ név: 'Roham', feltétel_kulcs: 'taktika:roham', fokozatos: false, módosítók: {}, hatások: [], kombó_mód: 'whitelist', kombó_lista: [] }],
    harciHelyzetek: [{ id: 'leszorítva_1_harcol', név: 'Leszorítva - harcol' }],
    konstansok: { fegyver_kategória_harcmodor: { kardvívó: 'kardvívás' } },
  } as unknown as GameData;
}

const karakter = { fegyverek: [{ id: 'f0', alap: 'Tőrkard' }], képzettségek: [], pajzs: { méret: 'közepes' } } as unknown as Karakter;

function session(over: Partial<Session> = {}): Session {
  return {
    aktív_fegyver: 'f0', aktív_taktikák: [], aktív_helyzetek: [], fegyverfogás: 'egyfegyveres',
    ...over,
  } as unknown as Session;
}

describe('szitFeltételTeljesül', () => {
  it('képzettség_szint: a szint a zárt sávban (Felállás földről: Akrobatika / 3)', () => {
    const k = { ...karakter, képzettségek: [{ id: 'akrobatika', szint: 5 }] } as unknown as Karakter;
    const f = (sáv: string) => szitFeltételTeljesül(`képzettség_szint:akrobatika:${sáv}`, k, session(), makeData());
    expect([f('3-5'), f('6-8'), f('5-5')]).toEqual([true, false, true]);
    // missing skill = level 0
    expect(szitFeltételTeljesül('képzettség_szint:akrobatika:0-2', karakter, session(), makeData())).toBe(true);
  });

  it('fegyver_extra: az aktív fegyver hordozza-e az extrát', () => {
    expect(szitFeltételTeljesül('fegyver_extra:manover_preciz_tamadas_pontosabb', karakter, session(), makeData())).toBe(true);
    expect(szitFeltételTeljesül('fegyver_extra:nincs_ilyen', karakter, session(), makeData())).toBe(false);
  });

  it('fegyver_extra: a fortély-feltételes extra (aktivátor) csak a fortéllyal illik', () => {
    const X = 'fegyver_extra:manover_attores_alkalmas';
    const data = { ...makeData(), fegyverExtrák: { manover_attores_alkalmas: { id: 'manover_attores_alkalmas', név: 'Áttörés alkalmas', előjel: 'pozitív', feltétel: [{ típus: 'fortély', név: 'manőverfókuszok_kitörés' }] } } } as unknown as GameData;
    const s = session({ fegyverfogás: 'fegyver_pajzs' });
    // a pajzs hordozza az extrát, de a fortély nincs felvéve → nem illik
    expect(szitFeltételTeljesül(X, { ...karakter, fortélyok: [] } as unknown as Karakter, s, data)).toBe(false);
    // fortély felvéve → illik
    const k = { ...karakter, fortélyok: [{ id: 'manőverfókuszok_kitörés', elem: '', fok: 1 }] } as unknown as Karakter;
    expect(szitFeltételTeljesül(X, k, s, data)).toBe(true);
  });

  it('fegyver_extra: a HASZNÁLT pajzs is hordozhatja (Áttörés), a neve is visszajön', () => {
    const X = 'fegyver_extra:manover_attores_alkalmas';
    // pajzs nincs használatban → nem illik
    expect(szitFeltételTeljesül(X, karakter, session(), makeData())).toBe(false);
    // fegyver+pajzs fogás → illik, a hordozó a pajzs
    expect(szitFeltételTeljesül(X, karakter, session({ fegyverfogás: 'fegyver_pajzs' }), makeData())).toBe(true);
    expect(szitFeltételTeljesül(X, karakter, session({ fegyverfogás: 'egyfegyveres' } as never), makeData())).toBe(false);
    expect(extraHordozóNév('manover_attores_alkalmas', karakter, session({ fegyverfogás: 'fegyver_pajzs' }), makeData())).toBe('Közepes Pajzs');
    // a fegyver-extránál a fegyver neve jön vissza
    expect(extraHordozóNév('manover_preciz_tamadas_pontosabb', karakter, session(), makeData())).toBe('Tőrkard');
  });

  it('fegyver_extra: a bal kéz fegyvere (hárító fogás / kétkezes harc) is hordozhatja', () => {
    const data = { ...makeData(), fegyverek: [...makeData().fegyverek,
      { név: 'Hárító: Tonfa', kategória: 'közelharci', fegyverhossz: 0, akadály: 0, övön_hordható: true, ár: null,
        extrák: [{ id: 'manover_lefegyverzes_ellene_nehezebb', név: 'Lefegyverzés ellene nehezebb' }], módok: [] }] } as unknown as GameData;
    const k = { ...karakter, fegyverek: [{ id: 'f0', alap: 'Tőrkard' }, { id: 'f1', alap: 'Hárító: Tonfa' }] } as unknown as Karakter;
    const X = 'fegyver_extra:manover_lefegyverzes_ellene_nehezebb';
    // the bal kéz id alone is not enough: the fogás must use it
    expect(szitFeltételTeljesül(X, k, session({ aktív_fegyver_bal: 'f1' } as never), data)).toBe(false);
    expect(szitFeltételTeljesül(X, k, session({ aktív_fegyver_bal: 'f1', fegyverfogás: 'fegyver_hárító' } as never), data)).toBe(true);
    expect(extraHordozóNév('manover_lefegyverzes_ellene_nehezebb', k, session({ aktív_fegyver_bal: 'f1', fegyverfogás: 'kétkezes' } as never), data)).toBe('Hárító: Tonfa');
  });

  it('kézbenLévőExtrák: a sebző fegyver + bal kéz (hárító) + pajzs extrái, forrással; egy tárgynál forrás nélkül', () => {
    const data = { ...makeData(), fegyverek: [...makeData().fegyverek,
      { név: 'Hárító: Tonfa', kategória: 'közelharci', fegyverhossz: 0, akadály: 0, övön_hordható: true, ár: null,
        extrák: [{ id: 'manover_lefegyverzes_ellene_nehezebb', név: 'Lefegyverzés ellene nehezebb' }], módok: [] }] } as unknown as GameData;
    const k = { ...karakter, fegyverek: [{ id: 'f0', alap: 'Tőrkard' }, { id: 'f1', alap: 'Hárító: Tonfa' }] } as unknown as Karakter;
    const tőrkard = data.fegyverek[0];
    // one item in hand: no forrás label
    expect(kézbenLévőExtrák(tőrkard, k, session(), data)).toEqual([{ id: 'manover_preciz_tamadas_pontosabb' }]);
    // weapon + parrying weapon: both, with source
    expect(kézbenLévőExtrák(tőrkard, k, session({ aktív_fegyver_bal: 'f1', fegyverfogás: 'fegyver_hárító' } as never), data)).toEqual([
      { id: 'manover_preciz_tamadas_pontosabb', forrás: 'Tőrkard' },
      { id: 'manover_lefegyverzes_ellene_nehezebb', forrás: 'Hárító: Tonfa' },
    ]);
    // weapon + shield
    expect(kézbenLévőExtrák(tőrkard, k, session({ fegyverfogás: 'fegyver_pajzs' }), data)).toEqual([
      { id: 'manover_preciz_tamadas_pontosabb', forrás: 'Tőrkard' },
      { id: 'manover_attores_alkalmas', forrás: 'Közepes Pajzs' },
    ]);
  });

  it('kézbenLévőExtrák: közös extra mindkét hordozóval; extra nélküli 2. tárgy → nincs forrás; Támadó ablakban a másik kéz SP-extrája kimarad', () => {
    const mód = { aktor: 'x', jelleg: 'vágó-íves', sebzéstípus: 'elsődleges', TÉ: 0, VÉ: 0, SP: 0, Átütés: 0, Sebesség: 5, Forgatás: 'egykezes', Erőlimit: 99, FP: false };
    const f = (név: string, ids: string[]) => ({ név, kategória: 'közelharci', fegyverhossz: 1, akadály: 0, övön_hordható: true, ár: null, extrák: ids.map(id => ({ id, név: id })), módok: [mód] });
    const data = { ...makeData(),
      fegyverek: [f('Tőr', ['belharcos_fegyver']), f('Hárító: Alkarvédő', ['belharcos_fegyver', 'fegyvertores_immunis']), f('Hárító: Köpeny', []), f('Kard, jatagán', ['panceltalant_jobban_sebez'])],
      fegyverExtrák: {
        belharcos_fegyver: { id: 'belharcos_fegyver', név: 'Belharcos', állapot: 'aktív', hatás: [{ cél: 'tiltás:belharc_fegyver', mód: 'letilt' }] },
        fegyvertores_immunis: { id: 'fegyvertores_immunis', név: 'Immunis', állapot: 'passzív', hatás: [{ cél: 'manőver_ellenpróba', mód: 'flat', érték: 99 }] },
        panceltalant_jobban_sebez: { id: 'panceltalant_jobban_sebez', név: 'Páncéltalant', állapot: 'aktív', hatás: [{ cél: 'SP', mód: 'flat', érték: 3 }] },
      } } as unknown as GameData;
    const k = { ...karakter, fegyverek: [{ id: 'f0', alap: 'Tőr' }, { id: 'f1', alap: 'Hárító: Alkarvédő' }, { id: 'f2', alap: 'Hárító: Köpeny' }, { id: 'f3', alap: 'Kard, jatagán' }] } as unknown as Karakter;
    const tőr = data.fegyverek[0];
    const bal = (i: number, over: Partial<Session>) => session({ aktív_fegyver_bal: `f${i}`, ...over } as never);
    // shared extra: both carriers listed
    expect(kézbenLévőExtrák(tőr, k, bal(1, { fegyverfogás: 'fegyver_hárító' }), data)).toEqual([
      { id: 'belharcos_fegyver', forrás: 'Tőr, Hárító: Alkarvédő' },
      { id: 'fegyvertores_immunis', forrás: 'Hárító: Alkarvédő' },
    ]);
    // second item has no extras → no forrás
    expect(kézbenLévőExtrák(tőr, k, bal(2, { fegyverfogás: 'fegyver_hárító' }), data)).toEqual([{ id: 'belharcos_fegyver' }]);
    // two-weapon fighting: the off-hand SP extra is shown in the Manőver list, not in the Támadó one
    expect(kézbenLévőExtrák(tőr, k, bal(3, { fegyverfogás: 'kétkezes' }), data).map(e => e.id)).toEqual(['belharcos_fegyver', 'panceltalant_jobban_sebez']);
    expect(kézbenLévőExtrák(tőr, k, bal(3, { fegyverfogás: 'kétkezes' }), data, true)).toEqual([{ id: 'belharcos_fegyver' }]);
  });

  it('fegyver_kategória: az aktív fegyver kategóriája', () => {
    expect(szitFeltételTeljesül('fegyver_kategória:kardvívó', karakter, session(), makeData())).toBe(true);
    expect(szitFeltételTeljesül('fegyver_kategória:romboló', karakter, session(), makeData())).toBe(false);
  });

  it('fegyver_sebzésjelleg: az aktív fegyver ELSŐDLEGES módjának jellege (Véreztetés)', () => {
    expect(szitFeltételTeljesül('fegyver_sebzésjelleg:szúró', karakter, session(), makeData())).toBe(true);
    expect(szitFeltételTeljesül('fegyver_sebzésjelleg:vágó-egyenes', karakter, session(), makeData())).toBe(false);
    // puszta kéz → nincs aktív fegyver → nem illik (kézi)
    expect(szitFeltételTeljesül('fegyver_sebzésjelleg:szúró', karakter, session({ aktív_fegyver: 'puszta_kéz' }), makeData())).toBe(false);
    const tábla: ModositoTabla[] = [{ kategória: 'Fegyver sebzés típus', mód: 'single', sorok: [
      { érték: -2, leírás: 'Szúró', feltétel: 'fegyver_sebzésjelleg:szúró' },
      { érték: 0, leírás: 'Vágás egyenes penge', feltétel: 'fegyver_sebzésjelleg:vágó-egyenes' },
      { érték: 99, leírás: 'Zúzó', feltétel: 'fegyver_sebzésjelleg:zúzó' },
    ] } as ModositoTabla];
    expect(szitModKezdőÁllapot(tábla, karakter, session(), makeData()).single['Fegyver sebzés típus']).toBe(0);
  });

  it('taktika: az aktív taktikák feltétel-kulcsa', () => {
    expect(szitFeltételTeljesül('taktika:roham', karakter, session({ aktív_taktikák: [{ név: 'Roham' }] as never }), makeData())).toBe(true);
    expect(szitFeltételTeljesül('taktika:roham', karakter, session(), makeData())).toBe(false);
  });

  it('nincs feltétel / ismeretlen alak → false', () => {
    expect(szitFeltételTeljesül(undefined, karakter, session(), makeData())).toBe(false);
    // cél_páncél_lefedettség: only when the target's coverage is known (sim); the webapp leaves it manual.
    const L = 'cél_páncél_lefedettség:60-70';
    expect([60, 70, 50, 80, undefined].map(x => szitFeltételTeljesül(L, karakter, session(), makeData(), x))).toEqual([true, true, false, false, false]);
    expect(szitFeltételTeljesül('nincs_kettospont', karakter, session(), makeData())).toBe(false);
    // cél_harci_helyzet: the target's situations (names) are known only in the sim; id → name via the catalogue.
    const H = 'cél_harci_helyzet:leszorítva_1_harcol';
    expect([['Leszorítva - harcol'], ['Földön fekve'], undefined].map(c => szitFeltételTeljesül(H, karakter, session(), makeData(), undefined, c))).toEqual([true, false, false]);
  });
});

describe('szitModKezdőÁllapot - auto-match kezdőérték', () => {
  const táblák: ModositoTabla[] = [
    { kategória: 'Fegyver', mód: 'single', sorok: [
      { érték: -2, leírás: 'Precíziós szúróhegy (Pontos)', feltétel: 'fegyver_extra:manover_preciz_tamadas_pontosabb' },
      { érték: 0, leírás: 'Egykezes kardvívó' },
      { érték: 2, leírás: 'Zúzófegyver' },
    ] },
    { kategória: 'Taktika', mód: 'single', sorok: [
      { érték: 2, leírás: 'Roham taktika', feltétel: 'taktika:roham' },
    ] },
  ];

  it('single: a teljesülő feltételes sor indexe lesz a kezdőérték', () => {
    const st = szitModKezdőÁllapot(táblák, karakter, session(), makeData());
    expect(st.single['Fegyver']).toBe(0);   // pontos extra teljesül → 0. sor auto-be
    expect(st.single['Taktika']).toBe(-1);   // Roham nem aktív → nincs match
  });

  it('single: aktív Roham taktikánál a taktika-sor is bekapcsol', () => {
    const st = szitModKezdőÁllapot(táblák, karakter, session({ aktív_taktikák: [{ név: 'Roham' }] as never }), makeData());
    expect(st.single['Taktika']).toBe(0);
  });
});
