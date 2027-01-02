import { jobbFegyver, balFegyver, PAJZS_ID } from '../fegyver-id';
import type { GameData } from '../data-loader';
import type { FegyverAlap, ExtraHatás } from '../data-types';
import { aktívStátuszIdk } from '../statusz';
import type { Karakter, Session } from '../types';
import { evaluate, buildContext } from '../reactive';
import { harcmodorÖsszeg, buildPajzsFegyverNév } from '../utils';
import { fortélyFok } from '../azonosito';
import { buildAktívFeltételek } from '../feltetelek';
import { createFeltételEvaluator } from '../feltetel-eval';
import { calcTaktikaMods } from './taktika-calc';
import { buildPancelLookups, calcFogás } from './pancel-calc';
import { buildFegyverRows, calcFegyverResults } from './fegyver-calc';
import { calcKétkezesHarc } from '../ketkezes';
import { használatHiány } from './manover';
import { fogásSzerint } from './fegyver-helpers';
import { calcFortelyMods } from '../fortely-mods';
import { véVesztésSzorzó, páncélStringKontextus, páncélSzámInputok } from './shared';
import { gyűjtHelyzetEffektek, gyűjtStátuszEffektek, értékCélra, flatBontás, type Effekt } from '../effekt';
import { aktívTiltások, tiltásokFegyverre, fegyverOverrideÉrtékek, fegyverJárulékHatások } from '../fegyver-effekt';
import { alkalmazEffektek } from '../extrak-effekt';
import type { ExtraKontextus } from '../extrak-info-calc';
import type { FegyverResult, FogásResult, HarcComputed, KétkezesFegyverResult } from './types';
import { lookupFegyver, helyzetAktív } from '../lookup';
import { findMfFokByName } from '../mf-utils';

/** Saját oldali támadásszám-módosítók (pl. Félelem (2), Zavar: max 1 támadás; Eszmélet (1): -1, min 1) - §42.3. */
function támadásszámHatások(effektek: Effekt[]): ExtraHatás[] {
  return effektek
    .filter(e => e.cél === 'támadások_száma' && ['flat', 'min_limit', 'max_limit'].includes(e.mód) && typeof e.érték === 'number')
    .map(e => ({ cél: e.cél, mód: e.mód, érték: e.érték }));
}

/**
 * Harci helyzetek `vé_csökkentés` bővítései. md/081 VÉ csökkentés bónusz: the sum is capped; the cut shows as its own
 * row (every consumer sums the list).
 */
function helyzetVéCsökkentések(helyzetEffektek: Effekt[], bónuszMax: number): { forrás: string; érték: number }[] {
  const sorok = flatBontás(helyzetEffektek, 'vé_csökkentés');
  const összeg = sorok.reduce((s, h) => s + h.érték, 0);
  if (összeg > bónuszMax) sorok.push({ forrás: `Bónusz max +${bónuszMax}`, érték: bónuszMax - összeg });
  return sorok;
}

/** Az aktív (jobb kéz) fegyver vagy a fegyverként használt pajzs definíciója. */
function aktívFegyver(k: Karakter, session: Session, data: GameData): FegyverAlap | undefined {
  const alap = session.aktív_fegyver === PAJZS_ID ? buildPajzsFegyverNév(k) : jobbFegyver(k, session)?.alap;
  return lookupFegyver(data.fegyverek, alap ?? '');
}

/** Az aktív feltétel-kulcsok: session + a kézben lévő fegyver(ek) nevesített tiltásai (§42.4) + az aktív fegyver kategóriája. */
function harciFeltételek(k: Karakter, session: Session, data: GameData, kategória: string): Set<string> {
  const feltételek = buildAktívFeltételek(session, data);
  for (const t of aktívTiltások(k, session, data, feltételek)) feltételek.add(`tiltás:${t.id}`);
  feltételek.add(`fegyver_kategória:${kategória}`);
  return feltételek;
}

/**
 * Soronkénti feltételek (§42 4b-3): a fegyver_kategória: / tiltás: kulcsok a SOR fegyverére vonatkoznak (pl. Belharcos
 * csak a nem tiltott soron, Pajzshasználat csak a pajzs során). A KÉ / kétkezes a globálisat használja.
 */
function sorFeltételek(fDef: FegyverAlap, globális: Set<string>, session: Session, data: GameData): Set<string> {
  const sor = new Set([...globális].filter(f => !f.startsWith('fegyver_kategória:') && !f.startsWith('tiltás:')));
  sor.add(`fegyver_kategória:${fDef.kategória}`);
  for (const t of tiltásokFegyverre(fDef, session, data, globális)) sor.add(`tiltás:${t.id}`);
  return sor;
}

/** A fegyvertábla ⚠ jelzései: soronként az aktív tiltások (§42.4) és a biztosan nem teljesülő használati követelmények. */
export function jelölFegyverSorok(results: FegyverResult[], k: Karakter, session: Session, data: GameData, aktívFeltételek: Set<string>): void {
  for (const r of results) {
    const fDef = lookupFegyver(data.fegyverek, r.fegyver_név);
    if (!fDef) continue;
    r.tiltások = tiltásokFegyverre(fDef, session, data, aktívFeltételek).map(t => t.id);
    // Only a `tiltás` marks the row: a shield's levonás is already in the numbers (pajzsVédelem).
    const hiány = használatHiány(fDef, k, data, session).filter(h => h.hiány === 'tiltás');
    if (hiány.length) r.használatHiány = hiány.map(h => h.leírás);
  }
}

/** A legnagyobb kijátszható VÉ (ennyivel csökkenhet a VÉ): kétkezes harcban a páré, különben a legjobb soré. */
function maxVéCsökkenés(sorok: FegyverResult[], kétkezes: FegyverResult | null, fogás: FogásResult | null, pajzsVÉ: number, módosító: number): number {
  const védők = kétkezes ? [kétkezes] : sorok;
  const másikKéz = !kétkezes && fogás ? fogás.VÉ_bónusz : pajzsVÉ;
  return Math.max(0, ...védők.map(r => r.VÉ + másikKéz + módosító));
}

export function calcHarcComputed(data: GameData, karakter: Karakter, session: Session): HarcComputed {
  const k = karakter;
  const { konstansok } = data;

  const aktívFegyverDef = aktívFegyver(k, session, data);
  const aktívFeltételek = harciFeltételek(k, session, data, aktívFegyverDef?.kategória ?? 'közelharci');
  const státuszEffektek = gyűjtStátuszEffektek(session, data);

  const ctx = buildContext(k.tulajdonságok, k.tsz, konstansok, {
    harcmodor_összeg: harcmodorÖsszeg(k, [...new Set(Object.values(konstansok.fegyver_kategória_harcmodor))]),
    HM_TÉ: k.HM_TÉ, HM_VÉ: k.HM_VÉ, CM: k.CM,
    merevvért_fok: fortélyFok(k.fortélyok, 'merevvértviselet'),
    ...páncélSzámInputok(k.páncél),
  });
  const stringCtx = páncélStringKontextus(k.páncél);
  const computed = evaluate(data.rules, ctx, buildPancelLookups(konstansok), stringCtx);
  const számolt = (id: string): number => computed.get(id) ?? 0;
  const páncélÉrték = (id: string): number => (session.aktív_páncél ? számolt(id) : 0);
  const { feltételTeljesül } = createFeltételEvaluator(aktívFeltételek, session, computed, ctx, stringCtx);
  const helyzetEffektek = gyűjtHelyzetEffektek(session, data, feltételTeljesül);

  const taktikaMods = calcTaktikaMods(session, data, k);
  const helyzetMods = { VÉ: értékCélra(helyzetEffektek, 'VÉ') };
  const fortelyMods = calcFortelyMods(k, session, data, aktívFeltételek, feltételTeljesül);

  const páncélMGT = páncélÉrték('páncél_MGT');
  const merevvértBüntetés = páncélÉrték('merevvért_TÉ_büntetés');
  const pajzsFegyverNév = buildPajzsFegyverNév(k);
  const alapOverride = (fDef: FegyverAlap) => fegyverOverrideÉrtékek(fDef, session, data, aktívFeltételek);
  const fegyverResults = calcFegyverResults({
    sorok: buildFegyverRows(k, data, pajzsFegyverNév).map(r => ({ ...r, fDef: fogásSzerint(r.fDef, k, session, data) })),
    karakter: k, data, páncélMGT, merevvértBüntetés, alapOverride,
    fortélyMods: fDef => {
      const sor = sorFeltételek(fDef, aktívFeltételek, session, data);
      return calcFortelyMods(k, session, data, sor, createFeltételEvaluator(sor, session, computed, ctx, stringCtx).feltételTeljesül);
    },
    járulékHatások: fDef => fegyverJárulékHatások(fDef, data, aktívFeltételek),
  });
  jelölFegyverSorok(fegyverResults, k, session, data, aktívFeltételek);

  const jobbFp = jobbFegyver(k, session);
  const balFp = balFegyver(k, session);
  const kétkezesResult: KétkezesFegyverResult | null = session.fegyverfogás === 'kétkezes' && jobbFp && balFp
    ? calcKétkezesHarc({ jobbFp, balFp, karakter: k, data, fortélyMods: fortelyMods, páncélMGT, merevvértBüntetés, alapOverride })
    : null;

  const támadásHatások = támadásszámHatások([...helyzetEffektek, ...státuszEffektek]);
  if (támadásHatások.length) {
    const soronként = [...fegyverResults, ...(kétkezesResult ? [kétkezesResult] : [])];
    for (const mód of soronként.flatMap(r => [r, ...r.módok])) mód.támadások = alkalmazEffektek(mód.támadások, támadásHatások);
  }

  const { pajzsVÉ, fogásResult } = calcFogás(k, session, data);
  const véVesztés = véVesztésSzorzó([...helyzetEffektek, ...státuszEffektek]);
  const épValue = számolt('ÉP');

  return {
    ké: számolt('KÉ_alap') + taktikaMods['KÉ'] + fortelyMods['KÉ'],
    épValue,
    manöverPont: számolt('manőver_pont'),
    manőverAlap: számolt('manőver_alap'),
    sfé_fizikai: páncélÉrték('sfé_fizikai') + fortelyMods['SFÉ'],
    sfé_energia: páncélÉrték('sfé_energia') + fortelyMods['SFÉ'],
    páncélLefedettség: páncélÉrték('páncél_lefedettség'),
    páncélMGT, merevvértBüntetés,
    taktikaMods, helyzetMods, fortelyMods,
    helyzetVéCsökkentés: helyzetVéCsökkentések(helyzetEffektek, konstansok.vé_csökkentés_bónusz_max),
    fegyverResults, kétkezesResult, fogásResult, pajzsVÉ, pajzsFegyverNév,
    belharciAktív: helyzetAktív(session, data, 'belharci_helyzet'),
    maxVéCsökk: maxVéCsökkenés(fegyverResults, kétkezesResult, fogásResult, pajzsVÉ, taktikaMods['VÉ'] + helyzetMods.VÉ),
    oszlopMéret: épValue / konstansok.sebesülés_kategóriák_száma,
    téLevonások: konstansok.sebesülés_kategória_levonás.map(sor => sor.módosítók.find(m => m.cél === 'TÉ' && m.mód === 'flat')?.érték ?? 0),
    véVeszSzorzó: véVesztés.szorzó,
    véVeszSzorzóForrás: véVesztés.forrás,
    feltételTeljesül,
    extraKontextus: extraKontextus(k, session, data, aktívFeltételek, aktívFegyverDef),
  };
}

/**
 * Extrák (§42 info): a fegyver-extrák auto-státuszához szükséges kontextus. A cél_páncél kategóriát a Sebzés popup
 * állítja (ellenfél-páncél választó); itt undefined marad.
 */
function extraKontextus(k: Karakter, session: Session, data: GameData, aktívFeltételek: Set<string>, fegyver: FegyverAlap | undefined): ExtraKontextus {
  return {
    aktívFeltételek,
    fortélyFokok: new Map(k.fortélyok.map(f => [f.id, f.fok])),
    aktívStátuszok: aktívStátuszIdk(session.aktív_státuszok),
    fegyverMfFok: fegyver ? findMfFokByName(k, fegyver.név, jobbFegyver(k, session)?.alap ?? fegyver.név) : undefined,
    aktorNév: fegyver?.módok[0]?.aktor,
    forgatás: fegyver?.módok[0]?.Forgatás,
    aktívManőver: session.aktív_manőver || undefined,
    sentinelNemKísérelhető: data.konstansok.manőver?.sentinel_nem_kísérelhető,
  };
}
