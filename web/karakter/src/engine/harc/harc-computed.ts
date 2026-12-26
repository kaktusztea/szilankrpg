import type { GameData } from '../data-loader';
import { aktívStátuszIdk } from '../statusz';
import type { Karakter, Session } from '../types';
import { evaluate, buildContext } from '../reactive';
import { harcmodorÖsszeg as calcHarcmodorÖsszeg, buildPajzsFegyverNév } from '../utils';
import { fortélyFok } from '../azonosito';
import { buildAktívFeltételek } from '../feltetelek';
import { createFeltételEvaluator } from '../feltetel-eval';
import { calcTaktikaMods } from './taktika-calc';
import { buildPancelLookups, calcFogas as calcFogás } from './pancel-calc';
import { buildFegyverRows, calcFegyverResults, jelölFegyverTiltások, calcKetkezes as calcKétkezes } from './fegyver-calc';
import { használatHiány } from './manover-dobas-calc';
import { fogásSzerint } from './fegyver-helpers';
import { calcFortelyMods } from '../fortely-mods';
import { véVesztésSzorzó, páncélStringKontextus, páncélSzámInputok } from './shared';
import { aktívTiltások, tiltásokFegyverre, fegyverOverrideÉrtékek, fegyverJárulékHatások, gyűjtHelyzetEffektek, gyűjtStátuszEffektek, értékCélra, flatBontás } from '../effekt';
import { alkalmazEffektek } from '../extrak-effekt';
import type { HarcComputed } from './types';
import { lookupFegyver } from '../lookup';
import { findMfFokByName } from '../mf-utils';

export function calcHarcComputed(data: GameData, karakter: Karakter, session: Session): HarcComputed {
  const k = karakter;
  const { konstansok } = data;

  const aktívFeltételek = buildAktívFeltételek(session, data);
  // Nevesített tiltások (§42.4) a kézben lévő fegyver(ek)re - a nem soronkénti feltételekhez (pl. Belharcos fortély).
  for (const t of aktívTiltások(k, session, data, aktívFeltételek)) aktívFeltételek.add(`tiltás:${t.id}`);
  const taktikaMods = calcTaktikaMods(session, data, k);
  // Harci helyzetek saját oldali effektjei (§42): VÉ a harcértékbe, vé_csökkentés a VÉ-csökkentés popupba.
  const helyzetEffektek = gyűjtHelyzetEffektek(session, data);
  const státuszEffektek = gyűjtStátuszEffektek(session, data);
  // Saját oldali támadásszám-módosítók (pl. Félelem (2), Zavar: max 1 támadás; Eszmélet (1): -1, min 1) - §42.3.
  const támadásKorlát = [...helyzetEffektek, ...státuszEffektek]
    .filter(e => e.cél === 'támadások_száma' && ['flat', 'min_limit', 'max_limit'].includes(e.mód) && typeof e.érték === 'number')
    .map(e => ({ cél: e.cél, mód: e.mód, érték: e.érték }));
  const helyzetMods = { VÉ: értékCélra(helyzetEffektek, 'VÉ') };
  const helyzetVéCsökkentés = flatBontás(helyzetEffektek, 'vé_csökkentés');
  // md/081 VÉ csökkentés bónusz: the summed helyzet bonus is capped; the cut shows as its own row (every consumer sums the list).
  const bónuszMax = konstansok.vé_csökkentés_bónusz_max;
  const bónuszÖssz = helyzetVéCsökkentés.reduce((s, h) => s + h.érték, 0);
  if (bónuszÖssz > bónuszMax) helyzetVéCsökkentés.push({ forrás: `Bónusz max +${bónuszMax}`, érték: bónuszMax - bónuszÖssz });

  const harcmodorÖsszeg = calcHarcmodorÖsszeg(k,
    [...new Set(Object.values(konstansok.fegyver_kategória_harcmodor) as string[])]);

  const merevvértFok = fortélyFok(k.fortélyok, 'merevvértviselet');
  const lookupArrays = buildPancelLookups(konstansok);

  const stringCtx = páncélStringKontextus(k.páncél);

  // Aktív fegyverhossz
  const aktívFegyverFp = session.aktív_fegyver_index >= 0 ? k.fegyverek[session.aktív_fegyver_index] : null;
  const pajzsFegyverNév = buildPajzsFegyverNév(k);
  const aktívFegyverDef = session.aktív_fegyver_index === -2
    ? lookupFegyver(data.fegyverek, pajzsFegyverNév ?? '')
    : aktívFegyverFp ? lookupFegyver(data.fegyverek, aktívFegyverFp.alap) : null;

  const aktívFegyverKat = aktívFegyverDef?.kategória ?? 'közelharci';
  aktívFeltételek.add(`fegyver_kategória:${aktívFegyverKat}`);

  const ctx = buildContext(k.tulajdonságok, k.tsz, konstansok, {
    harcmodor_összeg: harcmodorÖsszeg,
    HM_TÉ: k.HM_TÉ, HM_VÉ: k.HM_VÉ, CM: k.CM,
    alakzatharc_szint: 0,
    merevvért_fok: merevvértFok,
    ...páncélSzámInputok(k.páncél),
  });
  const computed = evaluate(data.rules, ctx, lookupArrays, stringCtx);

  const { feltételTeljesül } = createFeltételEvaluator(aktívFeltételek, session, computed, ctx, stringCtx);

  const fortelyMods = calcFortelyMods(k, session, data, aktívFeltételek, feltételTeljesül);

  const épValue = computed.get('ÉP') ?? 40;
  const ké = (computed.get('KÉ_alap') ?? 0) + taktikaMods['KÉ'] + fortelyMods['KÉ'];
  const manöverPont = computed.get('manőver_pont') ?? 0;
  const manőverAlap = computed.get('manőver_alap') ?? 0;
  const sfé_fizikai = (session.aktív_páncél ? (computed.get('sfé_fizikai') ?? 0) : 0) + fortelyMods['SFÉ'];
  const sfé_energia = (session.aktív_páncél ? (computed.get('sfé_energia') ?? 0) : 0) + fortelyMods['SFÉ'];
  const páncélLefedettség = session.aktív_páncél ? (computed.get('páncél_lefedettség') ?? 0) : 0;

  // Fegyverek
  const fegyverRows = buildFegyverRows(k, data, pajzsFegyverNév).map(r => ({ ...r, fDef: fogásSzerint(r.fDef, k, session, data) }));
  const páncélMGT = session.aktív_páncél ? (computed.get('páncél_MGT') ?? 0) : 0;
  const merevvértBüntetés = session.aktív_páncél ? (computed.get('merevvért_TÉ_büntetés') ?? 0) : 0;
  const fegyverResults = calcFegyverResults(fegyverRows, k, data, fortelyMods, merevvértFok, harcmodorÖsszeg, lookupArrays, stringCtx, páncélMGT, merevvértBüntetés,
    fDef => fegyverOverrideÉrtékek(fDef, session, data, aktívFeltételek),
    fDef => {
      // Soronkénti fortély-feltételek (§42 4b-3): a fegyver_kategória: / tiltás: kulcsok a SOR fegyverére vonatkoznak
      // (pl. Belharcos csak a nem tiltott soron, Pajzshasználat csak a pajzs során). A KÉ/kétkezes a globálisat használja.
      const sor = new Set([...aktívFeltételek].filter(f => !f.startsWith('fegyver_kategória:') && !f.startsWith('tiltás:')));
      sor.add(`fegyver_kategória:${fDef.kategória}`);
      for (const t of tiltásokFegyverre(fDef, session, data, aktívFeltételek)) sor.add(`tiltás:${t.id}`);
      return calcFortelyMods(k, session, data, sor, createFeltételEvaluator(sor, session, computed, ctx, stringCtx).feltételTeljesül);
    },
    fDef => fegyverJárulékHatások(fDef, data, aktívFeltételek));
  jelölFegyverTiltások(fegyverResults, session, data, aktívFeltételek);
  for (const r of fegyverResults) {
    const fDef = lookupFegyver(data.fegyverek, r.fegyver_név);
    // Only a `tiltás` marks the row: a shield's levonás is already in the numbers (pajzsVédelem).
    const hiány = fDef ? használatHiány(fDef, k, data, session).filter(h => h.hiány === 'tiltás') : [];
    if (hiány.length) r.használatHiány = hiány.map(h => h.leírás);
  }
  if (támadásKorlát.length) for (const r of fegyverResults) for (const m of [r, ...r.módok]) m.támadások = alkalmazEffektek(m.támadások, támadásKorlát);

  const kétkezesResult = calcKétkezes(k, session, data, fortelyMods, aktívFeltételek, páncélMGT, merevvértBüntetés);
  if (kétkezesResult && támadásKorlát.length) kétkezesResult.támadások = alkalmazEffektek(kétkezesResult.támadások, támadásKorlát);
  const { pajzsVÉ, fogásResult } = calcFogás(k, session, data, fortelyMods);

  const belharciAktív = session.aktív_helyzetek.includes('Belharci helyzet');
  const { szorzó: véVeszSzorzó, forrás: véVeszSzorzóForrás } = véVesztésSzorzó([...helyzetEffektek, ...státuszEffektek]);

  // Max VÉ csökkenés
  const maxVéCsökk = Math.max(0, ...(kétkezesResult
    ? [kétkezesResult.VÉ + pajzsVÉ + taktikaMods['VÉ'] + helyzetMods.VÉ]
    : fogásResult
      ? fegyverResults.map(r => r.VÉ + fogásResult.VÉ_bónusz + taktikaMods['VÉ'] + helyzetMods.VÉ)
      : fegyverResults.map(r => r.VÉ + pajzsVÉ + taktikaMods['VÉ'] + helyzetMods.VÉ)));

  // ÉP sáv
  const oszlopMéret = épValue / konstansok.sebesülés_kategóriák_száma;
  const téLevonások = konstansok.sebesülés_kategória_levonás
    .map(ek => {
      const téMod = ek.módosítók.find(m => m.cél === 'TÉ' && m.mód === 'flat');
      return téMod?.érték ?? 0;
    });

  return {
    ké, épValue, manöverPont, manőverAlap, sfé_fizikai, sfé_energia, páncélLefedettség, páncélMGT, merevvértBüntetés,
    taktikaMods, helyzetMods, helyzetVéCsökkentés, fortelyMods, fegyverResults, kétkezesResult, fogásResult,
    pajzsVÉ, pajzsFegyverNév, belharciAktív, maxVéCsökk, oszlopMéret, téLevonások, véVeszSzorzó, véVeszSzorzóForrás,
    feltételTeljesül,
    // Extrák (§42 info): a fegyver-extrák auto-státuszához szükséges kontextus. A cél_páncél
    // kategóriát a Sebzés popup állítja (ellenfél-páncél választó); itt undefined marad.
    extraKontextus: {
      aktívFeltételek,
      fortélyFokok: new Map(k.fortélyok.map(f => [f.id, f.fok])),
      aktívStátuszok: aktívStátuszIdk(session.aktív_státuszok),
      fegyverMfFok: aktívFegyverDef ? findMfFokByName(k, aktívFegyverDef.név, aktívFegyverFp?.alap ?? aktívFegyverDef.név) : undefined,
      aktorNév: aktívFegyverDef?.módok?.[0]?.aktor,
      forgatás: aktívFegyverDef?.módok?.[0]?.Forgatás,
      aktívManőver: session.aktív_manőver || undefined,
      sentinelNemKísérelhető: data.konstansok.manőver?.sentinel_nem_kísérelhető,
    },
  };
}
