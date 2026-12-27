import { describe, it, expect } from 'vitest';
import type { Karakter } from './types';
import { calcKétkezesHarc, kétkezesHosszMegfelel } from './ketkezes';
import type { FegyverAlap } from './data-types';
import { loadGameDataSync } from '../__tests__/load-gamedata';

// Minimal weapon defs - only the fields calcKétkezesHarc reads.
// Fegyverhossz: v2 skála (egész kategóriák, 0-12) - kard=3 (pl. Kard, lovag), tőr=1.
const kard = {
  név: 'Kard', kategória: 'kardvívó', fegyverhossz: 3,
  módok: [{ aktor: 'kard', jelleg: 'vágás', sebzéstípus: 'elsődleges', TÉ: 3, VÉ: 2, SP: 2, Átütés: 0, Sebesség: 4, Forgatás: 'egykezes', Erőlimit: 99, FP: false }],
} as unknown as FegyverAlap;
const tőr = {
  név: 'Tőr', kategória: 'kardvívó', fegyverhossz: 1,
  módok: [{ aktor: 'tőr', jelleg: 'szúrás', sebzéstípus: 'elsődleges', TÉ: 1, VÉ: 1, SP: 1, Átütés: 0, Sebesség: 5, Forgatás: 'egykezes', Erőlimit: 99, FP: false }],
} as unknown as FegyverAlap;

const karakter = {
  tulajdonságok: { erő: 5, ügyesség: 4, gyorsaság: 3 },
  HM_TÉ: 1, HM_VÉ: 1,
  fortélyok: [],           // no Kétkezes harc → khFok 0 (Alapeset)
  képzettségek: [{ id: 'harcmodor', elem: 'kardvívás', szint: 4 }],
} as unknown as Karakter;

const konstansok = {
  kétkezes_harc_max_össz_fegyverhossz: 6,
  kétkezes_harc_max_fegyverhossz: 3,
  kétkezes_harc_harckeret_levonás_osztó: 2,
  kétkezes_harc_bónuszok: [{ fok: 0, harckeret: 0, mindkét_fegyver_értékei: false, mf: 'nincs' }],
  mesterfegyver_bónuszok: [{ fok: 0, TÉ: 0, VÉ: 0, SP: 0 }],
  fegyver_kategória_harcmodor: { kardvívó: 'kardvívás' },
  harcérték_alap: { TÉ: 10, VÉ: 10 },
};

const alapData = { fegyverek: [kard, tőr], konstansok, harcmodorBonusz: [{ szint: 4, TÉ: 2, VÉ: 2 }] };
/** calcKétkezesHarc input: Kard (jobb) + Tőr; `data` overrides the table parts. */
const input = (mezők: object = {}, adat: object = {}) => ({
  jobbFp: { alap: 'Kard' }, balFp: { alap: 'Tőr' }, karakter,
  fortélyMods: { TÉ: 0, VÉ: 0, SP: 0, harckeret: 0 }, páncélMGT: 0, merevvértBüntetés: 0,
  ...mezők, data: { ...alapData, ...adat },
}) as unknown as Parameters<typeof calcKétkezesHarc>[0];

describe('calcKétkezesHarc', () => {
  it('computes combined values for a valid two-weapon setup (Alapeset, no MF)', () => {
    const r = calcKétkezesHarc(input())!;
    expect(r).not.toBeNull();
    // TÉ = 10 + (5+4+3) + HM_TÉ 1 + hb 2 + alap_TÉ 3 = 28
    expect(r.TÉ).toBe(28);
    // VÉ = 10 + (3+4) + HM_VÉ 1 + hb 2 + alap_VÉ 2 = 22
    expect(r.VÉ).toBe(22);
    // SP = kard SP 2 + erőbónusz min(5,∞) 5 = 7
    expect(r.SP).toBe(7);
    // sumFh = 3+1 = 4; fegyverlevonás = floor(4/2) = 2
    // harckeret = max(0, szint 4 + gyo 3 - 2) = 5; sebesség 4 → 1 + floor(5/4) = 2
    expect(r.harckeret).toBe(5);
    expect(r.támadások).toBe(2);
    expect(r.fegyver_név).toBe('Kard + Tőr');
    expect(r.sumFegyverhossz).toBe(4);
    expect(r.fegyverhossz).toBe(3);
    expect(r.jelleg).toBe('vágás'); // jobb (kard) sebez
  });

  it('returns null when a weapon is not found', () => {
    expect(calcKétkezesHarc(input({ jobbFp: { alap: 'nincsilyen' } }))).toBeNull();
  });

  it('over the summed length limit: allowed, but the weapons own TÉ/VÉ count as 0 (md/065_05)', () => {
    // kard 3 + tőr 1 = 4 > sum-limit 3
    const ok = calcKétkezesHarc(input())!;
    const r = calcKétkezesHarc(input({}, { konstansok: { ...konstansok, kétkezes_harc_max_össz_fegyverhossz: 3 } }))!;
    expect(r.alap_TÉ).toBe(0);
    expect(r.alap_VÉ).toBe(0);
    expect(r.TÉ).toBe(ok.TÉ - ok.alap_TÉ!);
  });

  it('over the per-weapon limit: allowed, weapons own TÉ/VÉ 0 (even if the sum fits)', () => {
    const nagyKard = { ...kard, név: 'Nagy kard', fegyverhossz: 4 } as unknown as FegyverAlap;
    const r = calcKétkezesHarc(input({ jobbFp: { alap: 'Nagy kard' } }, { fegyverek: [nagyKard, tőr] }))!;
    expect(r.alap_TÉ).toBe(0);
    expect(r.alap_VÉ).toBe(0);
  });

  it('idea-delta: CSAK a beszámító fegyver Ideája hat (Modell 2)', () => {
    const tábla = { '0': { TÉ: 0, VÉ: 0, SP: 0, sebesség: 0, súly: 0 }, '2': { TÉ: 1, VÉ: 1, SP: 2, sebesség: 0, súly: 0 } };
    const kardI = { ...kard, idea_default: 0 } as unknown as FegyverAlap;
    const tőrI = { ...tőr, idea_default: 0 } as unknown as FegyverAlap;
    const adat = { fegyverek: [kardI, tőrI], fegyverIdeaTabla: tábla };
    const ideával = { jobbFp: { alap: 'Kard', idea: 2 }, balFp: { alap: 'Tőr', idea: 2 } };
    const nélküle = { jobbFp: { alap: 'Kard', idea: 0 }, balFp: { alap: 'Tőr', idea: 0 } };
    const eltérés = (mezők: object, adatok: object) => {
      const r = calcKétkezesHarc(input({ ...ideával, ...mezők }, adatok))!;
      const b = calcKétkezesHarc(input({ ...nélküle, ...mezők }, adatok))!;
      return { TÉ: r.TÉ - b.TÉ, VÉ: r.VÉ - b.VÉ, SP: r.SP - b.SP };
    };
    // khFok 0 (mindkét_fegyver_értékei=false): csak a NAGYOBB (Kard=jobb) TÉ/VÉ idea-ja számít; SP a jobb kézből.
    expect(eltérés({}, adat)).toEqual({ TÉ: 1, VÉ: 1, SP: 2 });
    // khFok 1 (mindkét_fegyver_értékei=true): a kisebb (Tőr) TÉ/VÉ idea-ja IS számít.
    const kh1 = { karakter: { ...karakter, fortélyok: [{ id: 'kétkezes_harc', fok: 1, elem: '' }] } };
    const bónuszok = [
      { fok: 0, harckeret: 0, mindkét_fegyver_értékei: false, mf: 'nincs' },
      { fok: 1, harckeret: 0, mindkét_fegyver_értékei: true, mf: 'nincs' },
    ];
    expect(eltérés(kh1, { ...adat, konstansok: { ...konstansok, kétkezes_harc_bónuszok: bónuszok } })).toEqual({ TÉ: 2, VÉ: 2, SP: 2 });
  });

  it('Mesterfegyver a Kétkezes harc foka szerint: nincs / a nagyobbé / mindkettőé', () => {
    const mf = [{ fok: 1, TÉ: 1, VÉ: 1, SP: 1 }, { fok: 2, TÉ: 2, VÉ: 2, SP: 2 }];
    const bónuszok = ['nincs', 'nincs', 'nagyobb', 'mindkettő'].map((m, fok) => ({ fok, harckeret: 0, mindkét_fegyver_értékei: false, mf: m }));
    const mfTÉ = [0, 1, 2, 3].map(fok => {
      const fortélyok = [{ id: 'kétkezes_harc', fok, elem: '' }, { id: 'mesterfegyver', fok: 2, elem: 'Kard' }, { id: 'mesterfegyver', fok: 1, elem: 'Tőr' }];
      const r = calcKétkezesHarc(input({ karakter: { ...karakter, fortélyok } }, { konstansok: { ...konstansok, kétkezes_harc_bónuszok: bónuszok, mesterfegyver_bónuszok: mf } }))!;
      return [r.nagyobb.mf_TÉ, r.kisebb.mf_TÉ, r.mf_TÉ];
    });
    expect(mfTÉ).toEqual([[0, 0, 0], [0, 0, 0], [2, 0, 2], [2, 1, 3]]);
  });

  it('azonos hossznál az ügyesebb (jobb) kéz fegyvere a nagyobb; becenév csak ha van', () => {
    const másik = { ...kard, név: 'Szablya' };
    const r = calcKétkezesHarc(input({ jobbFp: { alap: 'Szablya' }, balFp: { alap: 'Kard' } }, { fegyverek: [kard, másik] }))!;
    expect([r.nagyobb.név, r.kisebb.név, r.becenév]).toEqual(['Szablya', 'Kard', undefined]);
    expect(calcKétkezesHarc(input({ balFp: { alap: 'Tőr', név: 'Fog' } }))!.becenév).toBe('Kard + Fog');
  });
});

/**
 * Invariáns (Beszorítva, md/065_03_03): a beszorítás-bünti fegyverenként, a fegyver hossza szerint él.
 * A kétkezes harcban EGYETLEN fegyver sem lehet hosszabb `kétkezes_harc_max_fegyverhossz`-nél, a beszorítható
 * extrát viszont csak a legkisebb beszorítható fegyverhossztól (ma 5) örökli egy fegyver. Amíg a max-egy-fegyver
 * limit e hossz ALATT van, kétkezes párba beszorítható fegyver nem kerülhet → a kétkezes ágat NEM kell bekötni.
 * Ha ez az invariáns megdől (limit ≥ legkisebb beszorítható hossz), a `calcKétkezesHarc`-ba per-fegyver
 * járulék-felezést kell tenni (l. calcFegyverResults post-lépés). A teszt adat-vezérelt (nincs hardcode).
 */
describe('Beszorítva invariáns: a kétkezes ág nem érhet el beszorítható fegyvert', () => {
  it('kétkezes_harc_max_fegyverhossz < legkisebb beszorítható fegyverhossz', () => {
    const data = loadGameDataSync();
    const beszoríthatóHosszak = data.fegyverek
      .filter(f => (f.extrák ?? []).some(e => e.id.startsWith('beszorithato')))
      .map(f => f.fegyverhossz);
    const minBeszorítható = Math.min(...beszoríthatóHosszak);
    const maxEgyFegyver = data.konstansok.kétkezes_harc_max_fegyverhossz as number;
    expect(beszoríthatóHosszak.length).toBeGreaterThan(0);
    expect(maxEgyFegyver).toBeLessThan(minBeszorítható);
  });
});

describe('kétkezesHosszMegfelel (§26.4)', () => {
  const k = { kétkezes_harc_max_fegyverhossz: 3, kétkezes_harc_max_össz_fegyverhossz: 6 };
  it('per-fegyver és össz korlát', () => {
    expect(kétkezesHosszMegfelel(3, 3, k)).toBe(true);
    expect(kétkezesHosszMegfelel(4, 1, k)).toBe(false);   // egy fegyver túl hosszú
    expect(kétkezesHosszMegfelel(3, 4, k)).toBe(false);
  });
});
