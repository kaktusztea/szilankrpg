import { balFegyver, jobbFegyver } from './fegyver-id';
import type { Karakter, Session } from './types';
import type { KonstansokRaw, GameData, FegyverAlap } from './data-types';
import { ideaDelta } from './utils';
import { HARCMODOR_ID, harcmodorNév, képzettségSzint, fortélyFok } from './azonosito';
import { lookupFegyver, fortélyDef } from './lookup';
import { findMfFokByName } from './mf-utils';
import { egykézzelForgatva } from './harc/fegyver-helpers';
import type { FegyverResultMód } from './harc/types';

interface KétkezesInput {
  jobbFp: { alap: string; idea: number; név?: string };
  balFp: { alap: string; idea: number; név?: string };
  fegyverek: FegyverAlap[];
  karakter: Karakter;
  konstansok: Pick<KonstansokRaw,
    'kétkezes_harc_max_össz_fegyverhossz' | 'kétkezes_harc_max_fegyverhossz' | 'kétkezes_harc_harckeret_levonás_osztó' | 'kétkezes_harc_bónuszok'
    | 'mesterfegyver_bónuszok' | 'fegyver_kategória_harcmodor' | 'harcérték_alap'>;
  harcmodorBonusz: { szint: number; TÉ: number; VÉ: number }[];
  fortelyMods: Record<string, number>;
  /** Idea szint→hatás tábla a példány-Idea delta számításához (Modell 2). */
  fegyverIdeaTabla: GameData['fegyverIdeaTabla'];
  páncélMGT?: number;
  merevvértBüntetés?: number;
  /** Fegyverenkénti alapérték-csere (cél → érték, pl. Belharc: TÉ/VÉ 0 a túl hosszú fegyverre) - §42.3/§42.4. */
  alapOverride?: (fDef: FegyverAlap) => Map<string, number>;
}

interface KétkezesResult extends FegyverResultMód {
  fegyver_név: string;
  /** Display name from the instance nicknames ("Hajnalpenge + Tőr"); the key `fegyver_név` stays def-based. */
  becenév?: string;
  fegyverhossz: number;
  sumFegyverhossz: number;
  módok: FegyverResultMód[];
}

/** Kétkezes fegyverhossz-korlát (§26.4): egyik fegyver sem nagyobb a per-fegyver maxnál, és az összeg sem a max-nál. */
export function kétkezesHosszMegfelel(
  jobbFh: number, balFh: number,
  k: Pick<KonstansokRaw, 'kétkezes_harc_max_össz_fegyverhossz' | 'kétkezes_harc_max_fegyverhossz'>,
): boolean {
  return jobbFh <= k.kétkezes_harc_max_fegyverhossz && balFh <= k.kétkezes_harc_max_fegyverhossz
    && jobbFh + balFh <= k.kétkezes_harc_max_össz_fegyverhossz;
}

export function calcKétkezesHarc(input: KétkezesInput): KétkezesResult | null {
  const { jobbFp, balFp, fegyverek, karakter: k, konstansok, harcmodorBonusz, fortelyMods } = input;
  const jobbAlap = lookupFegyver(fegyverek, jobbFp.alap);
  const balAlap = lookupFegyver(fegyverek, balFp.alap);
  if (!jobbAlap || !balAlap) return null;
  const jobbDef = egykézzelForgatva(jobbAlap), balDef = egykézzelForgatva(balAlap);

  const jobbFh = jobbDef.fegyverhossz;
  const balFh = balDef.fegyverhossz;
  const sumFh = jobbFh + balFh;
  // Over the length limit the pair is still allowed, but the weapons' own TÉ/VÉ count as 0 (md/065_05)
  const túlHosszú = !kétkezesHosszMegfelel(jobbFh, balFh, konstansok);

  const khFok = fortélyFok(k.fortélyok, 'kétkezes_harc');
  const nagyobb = jobbFh >= balFh ? jobbDef : balDef;
  const kisebb = jobbFh >= balFh ? balDef : jobbDef;
  const nagyobbFp = jobbFh >= balFh ? jobbFp : balFp;
  const kisebbFp = jobbFh >= balFh ? balFp : jobbFp;

  const nagyobbElsődleges = nagyobb.módok.find(m => m.sebzéstípus === 'elsődleges') ?? nagyobb.módok[0];
  const kisebbElsődleges = kisebb.módok.find(m => m.sebzéstípus === 'elsődleges') ?? kisebb.módok[0];
  const jobbElsődleges = jobbFh >= balFh ? nagyobbElsődleges : kisebbElsődleges;

  // Harcmodor: nagyobb fegyveré
  const harcmodorNév = konstansok.fegyver_kategória_harcmodor[nagyobb.kategória] ?? 'közelharc';
  const harcmodorSzint = képzettségSzint(k.képzettségek, `harcmodor/${harcmodorNév}`);
  const hb = harcmodorBonusz.find(b => b.szint === harcmodorSzint);

  // MF
  const mfNagyobb = findMfFokByName(k, nagyobb.név, nagyobbFp.alap);
  const mfKisebb = findMfFokByName(k, kisebb.név, kisebbFp.alap);

  const khBónusz = konstansok.kétkezes_harc_bónuszok;
  const khFokEntry = khBónusz?.find(b => b.fok === khFok);
  const khFokBónusz = khFok === 0
    ? (khFokEntry ?? { harckeret: 0, TÉ: 0, VÉ: 0, mindkét_fegyver_értékei: false, mf: 'nincs' })
    : { harckeret: 0, TÉ: 0, VÉ: 0, mindkét_fegyver_értékei: khFokEntry?.mindkét_fegyver_értékei ?? false, mf: khFokEntry?.mf ?? 'nincs' };

  // MF bónuszok
  let mfTÉ = 0, mfVÉ = 0, mfSP = 0;
  if (khFokBónusz.mf === 'mindkettő') {
    const mfN = konstansok.mesterfegyver_bónuszok.find(b => b.fok === mfNagyobb) ?? { TÉ: 0, VÉ: 0, SP: 0 };
    const mfK = konstansok.mesterfegyver_bónuszok.find(b => b.fok === mfKisebb) ?? { TÉ: 0, VÉ: 0, SP: 0 };
    mfTÉ = mfN.TÉ + mfK.TÉ; mfVÉ = mfN.VÉ + mfK.VÉ; mfSP = mfN.SP + mfK.SP;
  } else if (khFokBónusz.mf === 'nagyobb') {
    const mfN = konstansok.mesterfegyver_bónuszok.find(b => b.fok === mfNagyobb) ?? { TÉ: 0, VÉ: 0, SP: 0 };
    mfTÉ = mfN.TÉ; mfVÉ = mfN.VÉ; mfSP = mfN.SP;
  }

  // Harcértékek
  const ovrN = input.alapOverride?.(nagyobb), ovrK = input.alapOverride?.(kisebb);
  const alapTÉ = túlHosszú ? 0 : (ovrN?.get('TÉ') ?? nagyobbElsődleges.TÉ) + (khFokBónusz.mindkét_fegyver_értékei ? (ovrK?.get('TÉ') ?? kisebbElsődleges.TÉ) : 0);
  const alapVÉ = túlHosszú ? 0 : (ovrN?.get('VÉ') ?? nagyobbElsődleges.VÉ) + (khFokBónusz.mindkét_fegyver_értékei ? (ovrK?.get('VÉ') ?? kisebbElsődleges.VÉ) : 0);

  // Példány-Idea delta (Modell 2): CSAK a beszámító fegyver Ideája hat. A nagyobb TÉ/VÉ mindig
  // számít; a kisebbé csak `mindkét_fegyver_értékei` mellett; az SP-t kizárólag a jobb kéz sebzi.
  const tábla = input.fegyverIdeaTabla;
  const nagyobbIdea = ideaDelta(nagyobbFp.idea, nagyobb.idea_default, tábla);
  const kisebbIdea = ideaDelta(kisebbFp.idea, kisebb.idea_default, tábla);
  const jobbIdea = ideaDelta(jobbFp.idea, jobbDef.idea_default, tábla);
  const ideaTÉ = túlHosszú ? 0 : nagyobbIdea.TÉ + (khFokBónusz.mindkét_fegyver_értékei ? kisebbIdea.TÉ : 0);
  const ideaVÉ = túlHosszú ? 0 : nagyobbIdea.VÉ + (khFokBónusz.mindkét_fegyver_értékei ? kisebbIdea.VÉ : 0);
  const ideaSP = jobbIdea.SP;

  const TÉ = konstansok.harcérték_alap.TÉ + k.tulajdonságok.erő + k.tulajdonságok.ügyesség + k.tulajdonságok.gyorsaság
    + k.HM_TÉ + (hb?.TÉ ?? 0) + alapTÉ + mfTÉ + fortelyMods['TÉ'] + khFokBónusz.TÉ + ideaTÉ - (input.merevvértBüntetés ?? 0);
  const VÉ = konstansok.harcérték_alap.VÉ + k.tulajdonságok.gyorsaság + k.tulajdonságok.ügyesség
    + k.HM_VÉ + (hb?.VÉ ?? 0) + alapVÉ + mfVÉ + fortelyMods['VÉ'] + khFokBónusz.VÉ + ideaVÉ;

  // SP: jobb kéz sebez (elsődleges módja)
  // Erőbónusz × (1 + fortély erőbónusz-arány), pl. Taktikafókusz: Roham "erőbónusz duplázódik" (§8, §16)
  const erőbónusz = Math.floor(Math.min(k.tulajdonságok.erő, jobbElsődleges.Erőlimit) * (1 + (fortelyMods['SP_erőbónusz_arány'] ?? 0)));
  const SP = jobbElsődleges.SP + erőbónusz + mfSP + fortelyMods['SP'] + ideaSP;

  // Harckeret
  const fhLevonás = Math.floor(sumFh / konstansok.kétkezes_harc_harckeret_levonás_osztó);
  const mgt = input.páncélMGT ?? 0;
  const hk = Math.max(0, harcmodorSzint + k.tulajdonságok.gyorsaság + fortelyMods['harckeret'] + (khFok === 0 ? (khFokBónusz.harckeret ?? 0) : 0) - mgt - fhLevonás);
  const sebesség = nagyobbElsődleges.Sebesség ?? 6;
  const támadások = 1 + Math.floor(hk / sebesség);

  const módEredmény: FegyverResultMód = {
    aktor: jobbElsődleges.aktor, jelleg: jobbElsődleges.jelleg, sebzéstípus: 'elsődleges', Forgatás: jobbElsődleges.Forgatás,
    TÉ, VÉ, SP, Átütés: jobbElsődleges.Átütés, támadások, harckeret: hk, sebesség,
    alap_TÉ: alapTÉ, alap_VÉ: alapVÉ, mf_TÉ: mfTÉ, mf_VÉ: mfVÉ, sp_erőbónusz: erőbónusz, sp_mf: mfSP,
    hk_harcmodor: harcmodorSzint, hk_gyorsaság: k.tulajdonságok.gyorsaság,
    hk_mgt: mgt, hk_fortély: fortelyMods['harckeret'] ?? 0,
  };

  return {
    fegyver_név: `${nagyobb.név} + ${kisebb.név}`,
    ...(nagyobbFp.név || kisebbFp.név ? { becenév: `${nagyobbFp.név || nagyobb.név} + ${kisebbFp.név || kisebb.név}` } : {}),
    ...módEredmény,
    fegyverhossz: Math.max(jobbFh, balFh),
    sumFegyverhossz: sumFh,
    módok: [módEredmény],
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
  const [nagyobb, kisebb] = jobb.fegyverhossz >= bal.fegyverhossz ? [jobb, bal] : [bal, jobb];
  const hiány: string[] = [];
  for (const kv of kövek) {
    const f = kv.alcél === 'felszerelés:nagyobb_fegyver' ? nagyobb : kv.alcél === 'felszerelés:kisebb_fegyver' ? kisebb : null;
    if (!f) continue;
    const elem = data.konstansok.fegyver_kategória_harcmodor[f.kategória] ?? 'közelharc';
    const szint = képzettségSzint(k.képzettségek, `${HARCMODOR_ID}/${elem}`);
    if (szint < Number(kv.érték)) hiány.push(`${f.név}: ${harcmodorNév(elem, data)} ${szint} < ${kv.érték}`);
  }
  return hiány;
}

