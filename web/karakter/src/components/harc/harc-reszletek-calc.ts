import { balFegyver, jobbFegyver, PAJZS_ID } from '../../engine/fegyver-id';
import type { Karakter, Session } from '../../engine/types';
import { harcmodorNév as hmMegjelenítés, képzettségSzint, fortélyFok } from '../../engine/azonosito';
import type { GameData } from '../../engine/data-loader';
import { buildPajzsFegyverNév } from '../../engine/utils';
import { elsődlegesMód } from '../../engine/harc/fegyver-calc';
import { fogásSzerint } from '../../engine/harc/fegyver-helpers';
import { resolveNagyobbKisebb } from '../../engine/harc/shared';
import { findMfFokByName, getMfBónusz } from '../../engine/mf-utils';
import type { FegyverResult } from '../../engine/harc/types';
import { lookupFegyver } from '../../engine/lookup';

export interface KétkezesBontás {
  nagyobb: { név: string; TÉ: number; VÉ: number; mfTÉ: number; mfVÉ: number; mfSP: number };
  kisebb: { név: string; TÉ: number; VÉ: number; mfTÉ: number; mfVÉ: number; mfSP: number };
}

interface ReszletekData {
  fegyverNév: string;
  kategória: string;
  harcmodorNév: string;
  harcmodorSzint: number;
  harcmodorTÉ: number;
  harcmodorVÉ: number;
  mfTÉ: number;
  mfVÉ: number;
  mfSP: number;
  erőBónusz: number;
  erőBónuszLimit: number;
  fegyverAlapSP: number;
  result: FegyverResult;
  finalTÉ: number;
  finalVÉ: number;
  finalSP: number;
  többTám: number;
  téFogásBüntetés: number;
  véFogásBónusz: number;
  sumFegyverhossz: number | null;
  kétkezes: KétkezesBontás | null;
  páncélMGT: number;
  merevvértBüntetés: number;
}

const MF_ZERO = { TÉ: 0, VÉ: 0, SP: 0 };

interface KétkezesMfResult {
  TÉ: number; VÉ: number; SP: number;
  nagyobb: { TÉ: number; VÉ: number; SP: number };
  kisebb: { TÉ: number; VÉ: number; SP: number };
}

/** Kétkezes MF bónusz a khFok mf szabálya alapján ("nincs"/"nagyobb"/"mindkettő").
 *  A nagyobb/kisebb a fegyverhossz szerinti sorrend (konzisztens a kétkezesBontás-sal). */
function calcKétkezesMf(
  k: Karakter, session: Session, data: GameData,
  _jobbMfFok: number,
): KétkezesMfResult {
  const { konstansok } = data;
  const khFok = fortélyFok(k.fortélyok, 'kétkezes_harc');
  const khFokEntry = konstansok.kétkezes_harc_bónuszok?.find(b => b.fok === khFok);
  const mfMode: string = khFokEntry?.mf ?? 'nincs';

  if (mfMode === 'nincs') return { ...MF_ZERO, nagyobb: MF_ZERO, kisebb: MF_ZERO };

  const jobbFp = jobbFegyver(k, session);
  const balFp = balFegyver(k, session);
  const jobbDef = jobbFp ? lookupFegyver(data.fegyverek, jobbFp.alap) : null;
  const balDef = balFp ? lookupFegyver(data.fegyverek, balFp.alap) : null;
  if (!jobbFp || !balFp || !jobbDef || !balDef) return { ...MF_ZERO, nagyobb: MF_ZERO, kisebb: MF_ZERO };

  const { nagyobb: nagyobbDef, kisebb: kisebbDef, nagyobbFp, kisebbFp } = resolveNagyobbKisebb(jobbDef, balDef, jobbFp, balFp);

  const nagyobbMfFok = findMfFokByName(k, nagyobbDef.név, nagyobbFp.alap);
  const mfN = getMfBónusz(konstansok, nagyobbMfFok);

  if (mfMode !== 'mindkettő') return { ...mfN, nagyobb: mfN, kisebb: MF_ZERO };

  const kisebbMfFok = findMfFokByName(k, kisebbDef.név, kisebbFp.alap);
  const mfK = getMfBónusz(konstansok, kisebbMfFok);
  return { TÉ: mfN.TÉ + mfK.TÉ, VÉ: mfN.VÉ + mfK.VÉ, SP: mfN.SP + mfK.SP, nagyobb: mfN, kisebb: mfK };
}

export function calcReszletekData(
  karakter: Karakter, session: Session, data: GameData,
  fegyverResults: FegyverResult[],
  kétkezesResult: (FegyverResult & { sumFegyverhossz: number }) | null,
  fogásResult: { név: string; VÉ_bónusz: number; TÉ_büntetés: number } | null,
  taktikaMods: Record<string, number>,
  téLevonás: number,
  pajzsVÉ: number,
  páncélMGT: number,
  merevvértBüntetés: number,
  helyzetVÉ = 0,
): ReszletekData | null {
  const k = karakter;
  const { konstansok, harcmodorBonusz } = data;
  const többTámTÉ = konstansok.több_támadás_TÉ_levonás;

  // Aktív fegyver result meghatározása
  let aktívResult: FegyverResult | null = null;
  if (kétkezesResult) {
    aktívResult = kétkezesResult;
  } else {
    const jobbFp = jobbFegyver(k, session);
    const pajzsFegyverNév = buildPajzsFegyverNév(k);
    const jobbNév = session.aktív_fegyver === PAJZS_ID
      ? (pajzsFegyverNév ?? '')
      : jobbFp ? (lookupFegyver(data.fegyverek, jobbFp.alap)?.név ?? '') : 'Puszta kéz';
    aktívResult = fegyverResults.find(r => r.fegyver_név === jobbNév) ?? fegyverResults[0] ?? null;
  }

  if (!aktívResult) return null;
  const r = aktívResult;

  // Fegyver def lookup - kétkezesnél a jobb kéz (ügyesebb) fegyverét használjuk
  const fDefLookupNév = kétkezesResult
    ? (jobbFegyver(k, session)?.alap ?? r.fegyver_név)
    : r.fegyver_név;
  const fDef = lookupFegyver(data.fegyverek, fDefLookupNév);

  // Harcmodor
  const kat = fDef?.kategória ?? 'közelharci';
  const harcmodorNév = konstansok.fegyver_kategória_harcmodor[kat] ?? 'közelharc';
  const harcmodorSzint = képzettségSzint(k.képzettségek, `harcmodor/${harcmodorNév}`);
  const hb = harcmodorBonusz.find(b => b.szint === harcmodorSzint);

  // Mesterfegyver bónusz
  const mfFok = findMfFokByName(k, fDef?.név ?? '', fDefLookupNév);
  const mfResult = kétkezesResult
    ? calcKétkezesMf(k, session, data, mfFok)
    : null;
  const mf = mfResult ?? getMfBónusz(konstansok, mfFok);

  // Kétkezes bontás adatok
  let kétkezesBontás: KétkezesBontás | null = null;
  if (kétkezesResult) {
    const jobbFp2 = jobbFegyver(k, session);
    const balFp2 = balFegyver(k, session);
    const jobbDef2 = jobbFp2 ? lookupFegyver(data.fegyverek, jobbFp2.alap) : null;
    const balDef2 = balFp2 ? lookupFegyver(data.fegyverek, balFp2.alap) : null;
    if (jobbFp2 && balFp2 && jobbDef2 && balDef2) {
      const { nagyobb: nDef, kisebb: kDef } = resolveNagyobbKisebb(jobbDef2, balDef2, jobbFp2, balFp2);
      const nMód = elsődlegesMód(fogásSzerint(nDef, k, session, data));
      const kMód = elsődlegesMód(fogásSzerint(kDef, k, session, data));
      kétkezesBontás = {
        nagyobb: {
          név: nDef.név,
          TÉ: nMód.TÉ,
          VÉ: nMód.VÉ,
          mfTÉ: mfResult?.nagyobb.TÉ ?? 0,
          mfVÉ: mfResult?.nagyobb.VÉ ?? 0,
          mfSP: mfResult?.nagyobb.SP ?? 0,
        },
        kisebb: {
          név: kDef.név,
          TÉ: kMód.TÉ,
          VÉ: kMód.VÉ,
          mfTÉ: mfResult?.kisebb.TÉ ?? 0,
          mfVÉ: mfResult?.kisebb.VÉ ?? 0,
          mfSP: mfResult?.kisebb.SP ?? 0,
        },
      };
    }
  }

  // Erőbónusz
  const fDefElsődleges = fDef ? elsődlegesMód(fogásSzerint(fDef, k, session, data)) : null;
  const erőBónuszLimit = fDefElsődleges?.Erőlimit ?? 99;
  const erőBónusz = Math.min(k.tulajdonságok.erő, erőBónuszLimit);

  // Végső értékek
  const véFogásBónusz = fogásResult ? fogásResult.VÉ_bónusz : 0;
  const téFogásBüntetés = fogásResult ? fogásResult.TÉ_büntetés : 0;
  const többTám = r.támadások > 1 ? többTámTÉ : 0;
  const finalTÉ = r.TÉ + téLevonás + taktikaMods['TÉ'] + téFogásBüntetés + többTám;
  const finalVÉ = Math.max(0, r.VÉ + (kétkezesResult ? pajzsVÉ : fogásResult ? fogásResult.VÉ_bónusz : pajzsVÉ) + taktikaMods['VÉ'] + helyzetVÉ - session.vé_csökkenés);
  const finalSP = r.SP + taktikaMods['SP'];

  return {
    fegyverNév: r.fegyver_név,
    kategória: kat,
    harcmodorNév: hmMegjelenítés(harcmodorNév, data),
    harcmodorSzint,
    harcmodorTÉ: hb?.TÉ ?? 0,
    harcmodorVÉ: hb?.VÉ ?? 0,
    mfTÉ: mf.TÉ,
    mfVÉ: mf.VÉ,
    mfSP: mf.SP,
    erőBónusz,
    erőBónuszLimit,
    fegyverAlapSP: fDefElsődleges?.SP ?? 0,
    result: r,
    finalTÉ,
    finalVÉ,
    finalSP,
    többTám,
    téFogásBüntetés,
    véFogásBónusz,
    sumFegyverhossz: kétkezesResult ? kétkezesResult.sumFegyverhossz : null,
    kétkezes: kétkezesBontás,
    páncélMGT,
    merevvértBüntetés,
  };
}
