import type { Karakter } from '../types';
import type { GameData } from '../data-loader';
import type { ExtraHatás, FegyverAlap, FegyverMod } from '../data-types';
import type { FegyverResult, FegyverResultMód } from './types';
import { evaluate, buildContext, filterFegyverRules, type Rule } from '../reactive';
import { ideaDelta } from '../utils';
import { HARCMODOR_ID, képzettségSzint } from '../azonosito';
import { findMfFok, getMfBónusz } from '../mf-utils';
import { alkalmazEffektek } from '../extrak-effekt';
import { harcmodorBónusz, lookupFegyver, fegyverHarcmodorElem } from '../lookup';
import { elsődlegesMód, isPusztaKéz } from './fegyver-helpers';

type TéVéSp = { TÉ: number; VÉ: number; SP: number };
const NULLA: TéVéSp = { TÉ: 0, VÉ: 0, SP: 0 };

/** Cached filtered fegyver rules (keyed by rules array reference). */
const fegyverRulesCache = new WeakMap<Rule[], Rule[]>();
function getFegyverRules(allRules: Rule[]): Rule[] {
  let cached = fegyverRulesCache.get(allRules);
  if (!cached) {
    cached = filterFegyverRules(allRules);
    fegyverRulesCache.set(allRules, cached);
  }
  return cached;
}

/** One line of the weapon table: a weapon of the character, the bare hand or the shield used as a weapon. */
export interface FegyverSor {
  név: string;
  /** Példány-becenév (fp.név): csak megjelenítés, a lookup / egyeztetés marad `név`. */
  becenév?: string;
  fDef: FegyverAlap;
  mfFok: number;
  /** Példány-Idea eltérése az idea_default-tól (Modell 2, §16); a fegyver-adat a default-ot már tartalmazza. */
  ideaHatás: TéVéSp;
}

/** Fegyver sorok felépítése (puszta kéz + karakter fegyverek + pajzs) */
export function buildFegyverRows(k: Karakter, data: GameData, pajzsFegyverNév: string | null): FegyverSor[] {
  const rows: FegyverSor[] = [];
  const pusztaKéz = lookupFegyver(data.fegyverek, 'puszta kéz');
  if (pusztaKéz) rows.push({ név: pusztaKéz.név, fDef: pusztaKéz, mfFok: 0, ideaHatás: NULLA });
  for (const fp of k.fegyverek) {
    const fDef = lookupFegyver(data.fegyverek, fp.alap);
    if (!fDef) continue;
    rows.push({
      név: fDef.név,
      becenév: fp.név || undefined,
      fDef,
      mfFok: findMfFok(k, data.fegyverek, fp.alap),
      ideaHatás: ideaDelta(fp.idea, fDef.idea_default, data.fegyverIdeaTabla),
    });
  }
  const pajzs = pajzsFegyverNév ? lookupFegyver(data.fegyverek, pajzsFegyverNév) : undefined;
  if (pajzs) rows.push({ név: pajzs.név, fDef: pajzs, mfFok: 0, ideaHatás: NULLA });
  return rows;
}

/** The harcmodor a weapon category uses, the character's level in it and the level's TÉ / VÉ bonus. */
export function fegyverHarcmodor(kategória: string, k: Karakter, data: Pick<GameData, 'harcmodorBonusz'> & { konstansok: Pick<GameData['konstansok'], 'fegyver_kategória_harcmodor'> }) {
  const elem = fegyverHarcmodorElem(data, kategória);
  const szint = képzettségSzint(k.képzettségek, `${HARCMODOR_ID}/${elem}`);
  const { TÉ, VÉ } = harcmodorBónusz(data, szint);
  return { elem, szint, TÉ, VÉ };
}

/**
 * The weapon's own values: a helyzet / extra may swap them (§42.3, `alapOverride`). The SP swap of the Természetes
 * fegyver fortély (bare hand) comes last, so it wins (Belharc: SP 0, with Természetes fegyver 1 - 2026-10-16 decision).
 */
function alapÉrtékek(mód: FegyverMod, fDef: FegyverAlap, k: Karakter, override: Map<string, number> | undefined): TéVéSp {
  const természetesFegyver = isPusztaKéz(fDef.név) && k.fortélyok.some(kf => kf.id === 'természetes_fegyver');
  return {
    TÉ: override?.get('TÉ') ?? mód.TÉ,
    VÉ: override?.get('VÉ') ?? mód.VÉ,
    SP: természetesFegyver ? 1 : override?.get('SP') ?? mód.SP,
  };
}

/** Everything of a weapon row that is the same for all of its modes. */
interface SorKontextus {
  sor: FegyverSor;
  karakter: Karakter;
  data: GameData;
  /** Character + armour + the row's fortély values, as rules.json inputs. */
  ctx: Map<string, number>;
  fortélyMods: Record<string, number>;
  alapOverride: Map<string, number> | undefined;
  járulékHatások: Map<string, ExtraHatás[]> | undefined;
}

/** Egy mód harcértékei a rules.json fegyver-szabályaival + a példány-Idea és a fegyver-járulék hatása. */
function calcMódResult(mód: FegyverMod, c: SorKontextus): FegyverResultMód {
  const { data, karakter: k, sor: { fDef, mfFok, ideaHatás: idea } } = c;
  const harcmodor = fegyverHarcmodor(fDef.kategória, k, data);
  const mf = getMfBónusz(data.konstansok, mfFok);
  const alap = alapÉrtékek(mód, fDef, k, c.alapOverride);
  const sebesség = mód.Sebesség ?? data.konstansok.alap_sebesség;

  const ctx = new Map(c.ctx);
  ctx.set('fegyver_harcmodor_TÉ', harcmodor.TÉ);
  ctx.set('fegyver_harcmodor_VÉ', harcmodor.VÉ);
  ctx.set('fegyver_harcmodor_szint', harcmodor.szint);
  ctx.set('fegyver_mód_TÉ', alap.TÉ);
  ctx.set('fegyver_mód_VÉ', alap.VÉ);
  ctx.set('fegyver_mód_SP', alap.SP);
  ctx.set('fegyver_erőbónusz_limit', mód.Erőlimit);
  ctx.set('fegyver_sebesség', sebesség);
  ctx.set('fegyver_mf_TÉ', mf.TÉ);
  ctx.set('fegyver_mf_VÉ', mf.VÉ);
  ctx.set('fegyver_mf_SP', mf.SP);
  const számolt = evaluate(getFegyverRules(data.rules), ctx);

  // Beszorítva (md/065_03_03): the weapon's part (own value + Mesterfegyver + Idea) is halved / dropped,
  // the character's part stays.
  const járulékVáltozás = (cél: 'TÉ' | 'VÉ'): number => {
    const hatások = c.járulékHatások?.get(cél);
    if (!hatások?.length) return 0;
    const rész = alap[cél] + mf[cél] + idea[cél];
    return alkalmazEffektek(rész, hatások) - rész;
  };
  const járulék_TÉ = járulékVáltozás('TÉ');
  const járulék_VÉ = járulékVáltozás('VÉ');

  return {
    aktor: mód.aktor, jelleg: mód.jelleg, sebzéstípus: mód.sebzéstípus, Forgatás: mód.Forgatás,
    TÉ: (számolt.get('fegyver_TÉ') ?? 0) + idea.TÉ + járulék_TÉ,
    VÉ: (számolt.get('fegyver_VÉ') ?? 0) + idea.VÉ + járulék_VÉ,
    SP: (számolt.get('fegyver_SP') ?? 0) + idea.SP,
    Átütés: mód.Átütés,
    támadások: számolt.get('fegyver_támadások') ?? 1,
    harckeret: számolt.get('fegyver_harckeret') ?? 0,
    sebesség,
    alap_TÉ: alap.TÉ, alap_VÉ: alap.VÉ, alap_SP: alap.SP,
    harcmodor: harcmodor.elem, harcmodor_TÉ: harcmodor.TÉ, harcmodor_VÉ: harcmodor.VÉ,
    mf_TÉ: mf.TÉ, mf_VÉ: mf.VÉ,
    idea_TÉ: idea.TÉ, idea_VÉ: idea.VÉ, idea_SP: idea.SP,
    járulék_TÉ, járulék_VÉ,
    erőlimit: mód.Erőlimit,
    sp_erőbónusz: erőbónusz(k, mód.Erőlimit, c.fortélyMods),
    sp_mf: mf.SP,
    hk_harcmodor: harcmodor.szint,
    hk_gyorsaság: k.tulajdonságok.gyorsaság,
    hk_mgt: ctx.get('páncél_MGT') ?? 0,
    hk_fortély: c.fortélyMods['harckeret'] ?? 0,
  };
}

/** Erőbónusz = min(Erő, Erőlimit) × (1 + fortély-arány), rounded down (the rules.json fegyver_SP term; §8, §16). */
export function erőbónusz(k: Karakter, erőlimit: number, fortélyMods: Record<string, number>): number {
  return Math.floor(Math.min(k.tulajdonságok.erő, erőlimit) * (1 + (fortélyMods['SP_erőbónusz_arány'] ?? 0)));
}

export interface FegyverResultsInput {
  sorok: FegyverSor[];
  karakter: Karakter;
  data: GameData;
  /** Páncél MGT and Merevvért TÉ penalty in effect (0 without armour). */
  páncélMGT: number;
  merevvértBüntetés: number;
  /** Fortély-módosítók a sor saját fegyver-feltételeivel. */
  fortélyMods: (fDef: FegyverAlap) => Record<string, number>;
  /** Alapérték-csere (helyzet fegyver_override + extrák, §42.3/§42.4) - pl. fegyverOverrideÉrtékek. */
  alapOverride?: (fDef: FegyverAlap) => Map<string, number>;
  /** A fegyver-járulék (alap + MF + Idea) szorzó / override hatásai célonként (Beszorítva, md/065_03_03). */
  járulékHatások?: (fDef: FegyverAlap) => Map<string, ExtraHatás[]>;
}

/** Fegyver harcértékek kiszámítása reactive engine-nel - minden módra (Aktoronként). */
export function calcFegyverResults(input: FegyverResultsInput): FegyverResult[] {
  const { karakter: k, data } = input;
  const alapCtx = buildContext(k.tulajdonságok, k.tsz, data.konstansok, {
    HM_TÉ: k.HM_TÉ, HM_VÉ: k.HM_VÉ,
    páncél_MGT: input.páncélMGT, merevvért_TÉ_büntetés: input.merevvértBüntetés,
  });

  return input.sorok.map(sor => {
    const { fDef } = sor;
    const fortélyMods = input.fortélyMods(fDef);
    const ctx = new Map(alapCtx);
    for (const cél of ['TÉ', 'VÉ', 'SP', 'SP_erőbónusz_arány', 'harckeret']) ctx.set(`fegyver_fortély_${cél}`, fortélyMods[cél] ?? 0);
    const sorKontextus: SorKontextus = {
      sor, karakter: k, data, ctx, fortélyMods,
      alapOverride: input.alapOverride?.(fDef),
      járulékHatások: input.járulékHatások?.(fDef),
    };
    const módok = fDef.módok.map(m => calcMódResult(m, sorKontextus));
    const elsődleges = módok[fDef.módok.indexOf(elsődlegesMód(fDef))];
    return { fegyver_név: fDef.név, becenév: sor.becenév, fegyverhossz: fDef.fegyverhossz, módok, ...elsődleges, fortély: fortélyMods };
  });
}
