import { balFegyver, jobbFegyver } from './fegyver-id';
import type { FegyverPeldany, Karakter, Session } from './types';
import type { KonstansokRaw, GameData, FegyverAlap, FegyverMod } from './data-types';
import { ideaDelta } from './utils';
import { HARCMODOR_ID, harcmodorNév, képzettségSzint, fortélyFok } from './azonosito';
import { lookupFegyver, fortélyDef, fegyverHarcmodorElem } from './lookup';
import { findMfFokByName, getMfBónusz } from './mf-utils';
import { egykézzelForgatva, elsődlegesMód } from './harc/fegyver-helpers';
import { erőbónusz, fegyverHarcmodor } from './harc/fegyver-calc';
import type { FegyverResultMód, KétkezesFegyverResult, KétkezesRész } from './harc/types';

type FegyverPéldány = Pick<FegyverPeldany, 'alap' | 'idea' | 'név'>;

interface KétkezesInput {
  jobbFp: FegyverPéldány;
  balFp: FegyverPéldány;
  karakter: Karakter;
  data: Pick<GameData, 'fegyverek' | 'konstansok' | 'harcmodorBonusz' | 'fegyverIdeaTabla'>;
  fortélyMods: Record<string, number>;
  páncélMGT: number;
  merevvértBüntetés: number;
  /** Fegyverenkénti alapérték-csere (cél → érték, pl. Belharc: TÉ/VÉ 0 a túl hosszú fegyverre) - §42.3/§42.4. */
  alapOverride?: (fDef: FegyverAlap) => Map<string, number>;
}

/** Kétkezes fegyverhossz-korlát (§26.4): egyik fegyver sem nagyobb a per-fegyver maxnál, és az összeg sem a max-nál. */
export function kétkezesHosszMegfelel(
  jobbFh: number, balFh: number,
  k: Pick<KonstansokRaw, 'kétkezes_harc_max_össz_fegyverhossz' | 'kétkezes_harc_max_fegyverhossz'>,
): boolean {
  return jobbFh <= k.kétkezes_harc_max_fegyverhossz && balFh <= k.kétkezes_harc_max_fegyverhossz
    && jobbFh + balFh <= k.kétkezes_harc_max_össz_fegyverhossz;
}

/** [nagyobb, kisebb] by weapon length; equal lengths: the stronger (jobb) hand's comes first. */
function nagyobbElöl<T>(jobb: T, bal: T, hossz: (t: T) => number): [T, T] {
  return hossz(jobb) >= hossz(bal) ? [jobb, bal] : [bal, jobb];
}

/** One hand of the pair: the weapon as held in one hand and the mode that counts. */
interface Kéz { példány: FegyverPéldány; def: FegyverAlap; mód: FegyverMod }

function kézbenTartott(példány: FegyverPéldány, fegyverek: FegyverAlap[]): Kéz | null {
  const alapDef = lookupFegyver(fegyverek, példány.alap);
  if (!alapDef) return null;
  const def = egykézzelForgatva(alapDef);
  return { példány, def, mód: elsődlegesMód(def) };
}

/** A weapon's share of the pair's TÉ / VÉ: 0 where the length limit or the Kétkezes harc fok leaves it out. */
function kétkezesRész(kéz: Kéz, input: KétkezesInput, számít: { fegyver: boolean; mf: boolean }): KétkezesRész {
  const { data, karakter } = input;
  const override = input.alapOverride?.(kéz.def);
  const idea = ideaDelta(kéz.példány.idea, kéz.def.idea_default, data.fegyverIdeaTabla);
  const mf = getMfBónusz(data.konstansok, findMfFokByName(karakter, kéz.def.név, kéz.példány.alap));
  return {
    név: kéz.def.név,
    TÉ: számít.fegyver ? override?.get('TÉ') ?? kéz.mód.TÉ : 0,
    VÉ: számít.fegyver ? override?.get('VÉ') ?? kéz.mód.VÉ : 0,
    idea_TÉ: számít.fegyver ? idea.TÉ : 0,
    idea_VÉ: számít.fegyver ? idea.VÉ : 0,
    mf_TÉ: számít.mf ? mf.TÉ : 0,
    mf_VÉ: számít.mf ? mf.VÉ : 0,
    mf_SP: számít.mf ? mf.SP : 0,
  };
}

/** "Hajnalpenge + Tőr" when either weapon has a nickname; undefined = the def names do. */
function közösBecenév(nagyobb: Kéz, kisebb: Kéz): string | undefined {
  if (!nagyobb.példány.név && !kisebb.példány.név) return undefined;
  return `${nagyobb.példány.név || nagyobb.def.név} + ${kisebb.példány.név || kisebb.def.név}`;
}

/**
 * Kétkezes harc (md/065_05): the longer weapon gives the harcmodor, the Sebesség and the TÉ / VÉ; the shorter one adds
 * its own by the Kétkezes harc fok. Only the stronger (jobb) hand's weapon deals the damage.
 */
export function calcKétkezesHarc(input: KétkezesInput): KétkezesFegyverResult | null {
  const { karakter: k, data, fortélyMods } = input;
  const { konstansok } = data;
  const jobb = kézbenTartott(input.jobbFp, data.fegyverek);
  const bal = kézbenTartott(input.balFp, data.fegyverek);
  if (!jobb || !bal) return null;
  const [nagyobbKéz, kisebbKéz] = nagyobbElöl(jobb, bal, kéz => kéz.def.fegyverhossz);

  const fok = fortélyFok(k.fortélyok, 'kétkezes_harc');
  const fokBónusz = konstansok.kétkezes_harc_bónuszok.find(b => b.fok === fok);
  // Over the length limit the pair is still allowed, but the weapons' own TÉ/VÉ count as 0 (md/065_05)
  const hosszMegfelel = kétkezesHosszMegfelel(jobb.def.fegyverhossz, bal.def.fegyverhossz, konstansok);
  const nagyobb = kétkezesRész(nagyobbKéz, input, {
    fegyver: hosszMegfelel,
    mf: fokBónusz?.mf === 'nagyobb' || fokBónusz?.mf === 'mindkettő',
  });
  const kisebb = kétkezesRész(kisebbKéz, input, {
    fegyver: hosszMegfelel && !!fokBónusz?.mindkét_fegyver_értékei,
    mf: fokBónusz?.mf === 'mindkettő',
  });
  const összeg = (mező: Exclude<keyof KétkezesRész, 'név'>): number => nagyobb[mező] + kisebb[mező];

  const harcmodor = fegyverHarcmodor(nagyobbKéz.def.kategória, k, data);
  const { erő, ügyesség, gyorsaság } = k.tulajdonságok;
  const TÉ = konstansok.harcérték_alap.TÉ + erő + ügyesség + gyorsaság + k.HM_TÉ + harcmodor.TÉ
    + összeg('TÉ') + összeg('mf_TÉ') + összeg('idea_TÉ') + fortélyMods['TÉ'] - input.merevvértBüntetés;
  const VÉ = konstansok.harcérték_alap.VÉ + gyorsaság + ügyesség + k.HM_VÉ + harcmodor.VÉ
    + összeg('VÉ') + összeg('mf_VÉ') + összeg('idea_VÉ') + fortélyMods['VÉ'];

  const sebzőMód = jobb.mód;
  const sp_erőbónusz = erőbónusz(k, sebzőMód.Erőlimit, fortélyMods);
  const idea_SP = ideaDelta(jobb.példány.idea, jobb.def.idea_default, data.fegyverIdeaTabla).SP;
  const SP = sebzőMód.SP + sp_erőbónusz + összeg('mf_SP') + fortélyMods['SP'] + idea_SP;

  const sumFegyverhossz = jobb.def.fegyverhossz + bal.def.fegyverhossz;
  const hk_fegyverhossz = -Math.floor(sumFegyverhossz / konstansok.kétkezes_harc_harckeret_levonás_osztó);
  // Only the untrained (0. fok) harckeret comes from the table, the fok ones are fortély módosítók
  const hk_képzetlen = fok === 0 ? fokBónusz?.harckeret ?? 0 : 0;
  const harckeret = Math.max(0, harcmodor.szint + gyorsaság + fortélyMods['harckeret'] + hk_képzetlen - input.páncélMGT + hk_fegyverhossz);
  const sebesség = nagyobbKéz.mód.Sebesség ?? konstansok.alap_sebesség;

  const mód: FegyverResultMód = {
    aktor: sebzőMód.aktor, jelleg: sebzőMód.jelleg, sebzéstípus: 'elsődleges', Forgatás: sebzőMód.Forgatás,
    TÉ, VÉ, SP, Átütés: sebzőMód.Átütés,
    támadások: 1 + Math.floor(harckeret / sebesség), harckeret, sebesség,
    alap_TÉ: összeg('TÉ'), alap_VÉ: összeg('VÉ'), alap_SP: sebzőMód.SP,
    harcmodor: harcmodor.elem, harcmodor_TÉ: harcmodor.TÉ, harcmodor_VÉ: harcmodor.VÉ,
    mf_TÉ: összeg('mf_TÉ'), mf_VÉ: összeg('mf_VÉ'),
    idea_TÉ: összeg('idea_TÉ'), idea_VÉ: összeg('idea_VÉ'), idea_SP,
    // No járulék effect here: a kétkezes pair never holds a weapon long enough for Beszorítva (ketkezes.test invariant).
    járulék_TÉ: 0, járulék_VÉ: 0,
    erőlimit: sebzőMód.Erőlimit, sp_erőbónusz, sp_mf: összeg('mf_SP'),
    hk_harcmodor: harcmodor.szint, hk_gyorsaság: gyorsaság, hk_mgt: input.páncélMGT, hk_fortély: fortélyMods['harckeret'] ?? 0,
  };

  return {
    ...mód,
    fegyver_név: `${nagyobb.név} + ${kisebb.név}`,
    becenév: közösBecenév(nagyobbKéz, kisebbKéz),
    fegyverhossz: nagyobbKéz.def.fegyverhossz,
    sumFegyverhossz,
    módok: [mód],
    nagyobb, kisebb, hk_képzetlen, hk_fegyverhossz,
  };
}

/**
 * Kétkezes harc fortély követelményei a KÉZBEN LÉVŐ fegyverpárra (Harc fül, `fegyverfogás: kétkezes`):
 * a fortély aktuális fokának `feltétel: fegyverfogás:kétkezes` + `alcél: felszerelés:nagyobb_fegyver|kisebb_fegyver`
 * harcmodor-követelményei. Nagyobb = hosszabb fegyver (azonos hossznál az ügyesebb kéz) - mint a calcKétkezesHarc.
 * Hiány-feliratok listája (üres = teljesül). Nem tilt, csak jelez (a KM / játékos dönt).
 */
export function kétkezesKövetelményHiány(
  k: Karakter, session: Session,
  data: Pick<GameData, 'fegyverek' | 'fortelySummaries' | 'kepzettsegDefs'> & { konstansok: Pick<GameData['konstansok'], 'fegyver_kategória_harcmodor'> },
): string[] {
  if (session.fegyverfogás !== 'kétkezes') return [];
  const fok = fortélyFok(k.fortélyok, 'kétkezes_harc');
  const fokDef = fortélyDef(data, 'kétkezes_harc')?.fokok.find(f => f.fok === fok);
  const kövek = (fokDef?.követelmények ?? []).filter(kv => kv.feltétel === 'fegyverfogás:kétkezes' && kv.alcél);
  const jobb = lookupFegyver(data.fegyverek, jobbFegyver(k, session)?.alap ?? '');
  const bal = lookupFegyver(data.fegyverek, balFegyver(k, session)?.alap ?? '');
  if (!kövek.length || !jobb || !bal) return [];
  const [nagyobb, kisebb] = nagyobbElöl(jobb, bal, f => f.fegyverhossz);
  const párKomponens: Record<string, FegyverAlap> = { 'felszerelés:nagyobb_fegyver': nagyobb, 'felszerelés:kisebb_fegyver': kisebb };
  const hiány: string[] = [];
  for (const kv of kövek) {
    const f = párKomponens[kv.alcél!];
    if (!f) continue;
    const elem = fegyverHarcmodorElem(data, f.kategória);
    const szint = képzettségSzint(k.képzettségek, `${HARCMODOR_ID}/${elem}`);
    if (szint < Number(kv.érték)) hiány.push(`${f.név}: ${harcmodorNév(elem, data)} ${szint} < ${kv.érték}`);
  }
  return hiány;
}

