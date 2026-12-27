/**
 * Golden: known values of the two sample characters, calculated through the real rules.json + tables.
 * #2: TSz 10 Dzsenn fighter - bronz lánc/sodrony, sisak, végtagvédettség 3, nem passzol, rongálódás 3, kétkezes harc.
 * #3: TSz 11 Amund mage - mestermunka bőr armour, Meneth with Mesterfegyver 1.
 * No fortély / helyzet / státusz modifiers here: those have their own tests.
 */
import { describe, it, expect } from 'vitest';
import { evaluate, buildContext } from '../engine/reactive';
import { buildPancelLookups, calcFtEnyhítés } from '../engine/harc/pancel-calc';
import { buildFegyverRows, calcFegyverResults } from '../engine/harc/fegyver-calc';
import { páncélStringKontextus, páncélSzámInputok } from '../engine/harc/shared';
import { calcKétkezesHarc } from '../engine/ketkezes';
import { fortélyFok } from '../engine/azonosito';
import type { Karakter } from '../engine/types';
import { loadGameDataSync, loadTestKarakter } from './load-gamedata';

const data = loadGameDataSync();
const { konstansok } = data;
const NINCS_FORTÉLY = { TÉ: 0, VÉ: 0, SP: 0, harckeret: 0 };

function alapszámítások(k: Karakter): Map<string, number> {
  const ctx = buildContext(k.tulajdonságok, k.tsz, konstansok, {
    HM_TÉ: k.HM_TÉ, HM_VÉ: k.HM_VÉ, CM: k.CM,
    merevvért_fok: fortélyFok(k.fortélyok, 'merevvértviselet'),
    ...páncélSzámInputok(k.páncél),
  });
  return evaluate(data.rules, ctx, buildPancelLookups(konstansok), páncélStringKontextus(k.páncél));
}

const GOLDEN = [
  {
    szám: 2 as const,
    // sfé = struktúra 10 + bronz -5 + idea 1 - rongálódás 3 = 3; lánc/sodrony is not merev
    alap: {
      ÉP: 40, KÉ_alap: 14, TÉ_alap: 34, VÉ_alap: 49, CÉ_alap: -12, aura: 24,
      páncél_MGT: 14, sfé_fizikai: 3, sfé_energia: 3, páncél_lefedettség: 90, merevvért_TÉ_büntetés: 0,
    },
    fegyverek: {
      'Kard, lovag': { TÉ: 47, VÉ: 62, SP: 11, harckeret: 0, támadások: 1 },
      'Tőr': { TÉ: 41, VÉ: 56, SP: 6, harckeret: 0, támadások: 1 },
    },
    fájdalomtűrésEnyhítés: 2,  // level 7
  },
  {
    szám: 3 as const,
    // no metal, idea 0, no sisak / végtagvédő; bőr is not merev
    alap: {
      ÉP: 36, KÉ_alap: 16, TÉ_alap: 18, VÉ_alap: 36, CÉ_alap: -11, aura: 20,
      páncél_MGT: 3, sfé_fizikai: 8, sfé_energia: 14, páncél_lefedettség: 50, merevvért_TÉ_büntetés: 0,
    },
    fegyverek: {
      'Meneth': { TÉ: 25, VÉ: 43, SP: 7, harckeret: 6, támadások: 2 },
      'Puszta kéz': { TÉ: 6, VÉ: 24, SP: -3, harckeret: 0, támadások: 1 },
    },
    fájdalomtűrésEnyhítés: 4,  // level 10
  },
];

describe.each(GOLDEN)('golden: test_karakter$szám', ({ szám, alap, fegyverek, fájdalomtűrésEnyhítés }) => {
  const k = loadTestKarakter(szám);
  const számolt = alapszámítások(k);

  it.each(Object.entries(alap))('%s = %i', (szabály, érték) => expect(számolt.get(szabály)).toBe(érték));

  it.each(Object.entries(fegyverek))('%s harcértékei', (név, érték) => {
    const sor = buildFegyverRows(k, data, null).find(r => r.név === név)!;
    const [r] = calcFegyverResults({
      sorok: [{ ...sor, ideaHatás: { TÉ: 0, VÉ: 0, SP: 0 } }], karakter: k, data, fortélyMods: () => NINCS_FORTÉLY,
      páncélMGT: számolt.get('páncél_MGT')!, merevvértBüntetés: számolt.get('merevvért_TÉ_büntetés')!,
    });
    expect(r).toMatchObject(érték);
  });

  it('Fájdalomtűrés enyhítés', () => {
    expect(calcFtEnyhítés(k.képzettségek, konstansok.fájdalomtűrés_enyhítés)).toBe(fájdalomtűrésEnyhítés);
  });
});

describe('golden: test_karakter2 kétkezes harc', () => {
  it('Kard, lovag + Tőr (MGT 14)', () => {
    const k = loadTestKarakter(2);
    const r = calcKétkezesHarc({
      jobbFp: k.fegyverek[0], balFp: k.fegyverek[1], karakter: k, data: { ...data, fegyverIdeaTabla: {} },
      fortélyMods: NINCS_FORTÉLY, páncélMGT: 14, merevvértBüntetés: 0,
    });
    expect(r).toMatchObject({ TÉ: 50, VÉ: 65, SP: 11, harckeret: 0, támadások: 1, sumFegyverhossz: 4 });
  });
});
