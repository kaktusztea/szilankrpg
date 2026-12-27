import type { GameData } from '../data-loader';
import { bontKépzKulcs, képzettségNév, harcmodorNév, HARCMODOR_ID, TÁVOLSÁGI_HARCMODOR_ID, képzettségSzint } from '../azonosito';
import type { Karakter } from '../types';
import { harcmodorÖsszeg as calcHarcmodorÖsszeg } from '../utils';
import { findMfFok, mfKövetelményHiány } from '../mf-utils';
import { evaluate, buildContext, type ArrayContext } from '../reactive';
import { fegyverHarcmodorElem, lookupFegyver, képzettségDef } from '../lookup';

// --- HM számítás ---

/** Max HM (§18): the formula lives in `rules.json` (`max_HM`); here only its inputs are built and it is evaluated. */
export function calcMaxHM(data: GameData, k: Karakter): number {
  const harciFortelyNevek = new Set(data.fortelySummaries.filter(d => d.csoport === 'harci').map(d => d.id));
  const ctx = buildContext({}, k.tsz, data.konstansok, {
    harcmodor_összeg: calcHarcmodorÖsszeg(k, getHarcmodorok(data)),
    alakzatharc_szint: képzettségSzint(k.képzettségek, 'alakzatharc'),
  });
  const arrays: ArrayContext = new Map([['harci_fortélyok', k.fortélyok.filter(f => harciFortelyNevek.has(f.id)).map(f => ({ fok: f.fok }))]]);
  return evaluate(data.rules.filter(r => r.id === 'max_HM'), ctx, arrays).get('max_HM') ?? 0;
}

/** Max CM (§18): `rules.json` `max_CM` (tsz × max_cm_perszint). */
export function calcMaxCM(data: GameData, tsz: number): number {
  return evaluate(data.rules.filter(r => r.id === 'max_CM'), buildContext({}, tsz, data.konstansok)).get('max_CM') ?? 0;
}

/**
 * Max HM aszimmetria (§18): a formula a `rules.json`-ban él (`max_HM_aszimmetria`),
 * itt csak kiértékeljük - így az osztó (`konstansok.hm_aszimmetria_osztó`) egy helyen van.
 */
export function calcMaxAszimmetria(data: GameData, tsz: number): number {
  const rules = data.rules.filter(r => r.id === 'max_HM_aszimmetria');
  const computed = evaluate(rules, buildContext({}, tsz, data.konstansok));
  return computed.get('max_HM_aszimmetria') ?? 0;
}

// --- Harcmodor nevek ---

export function getHarcmodorok(data: GameData): string[] {
  return [...new Set(Object.values(data.konstansok.fegyver_kategória_harcmodor) as string[])];
}

/** Távolsági harcmodor-kulcsok ("távolsági_harcmodor/íjászat"). */
function getTávharciHmSet(data: GameData): Set<string> {
  return new Set(
    (képzettségDef(data, TÁVOLSÁGI_HARCMODOR_ID)?.többszörös ?? []).map(n => `${TÁVOLSÁGI_HARCMODOR_ID}/${n.toLowerCase()}`)
  );
}

/** Harci képzettség felirata kulcsból ("harcmodor/kardvívás" → "Harcmodor: Kardvívás"). */
export function harciKepzDisplayName(data: GameData, kulcs: string): string {
  const { id } = bontKépzKulcs(kulcs);
  if (id === HARCMODOR_ID) return `Harcmodor: ${képzettségNév(kulcs, data)}`;
  if (id === TÁVOLSÁGI_HARCMODOR_ID) return `Táv. harcmodor: ${képzettségNév(kulcs, data)}`;
  return képzettségNév(kulcs, data);
}

// --- Mesterfegyver ---

export function getMfFok(data: GameData, k: Karakter, fegyverAlap: string): number {
  return findMfFok(k, data.fegyverek, fegyverAlap);
}

export function közelMfKövetelményHiány(data: GameData, k: Karakter, fegyverAlap: string): string | null {
  const def = lookupFegyver(data.fegyverek, fegyverAlap);
  const elem = def && fegyverHarcmodorElem(data, def.kategória);
  return mfKövetelményHiány(data, k, getMfFok(data, k, fegyverAlap),
    elem ? { kulcs: `${HARCMODOR_ID}/${elem}`, név: harcmodorNév(elem, data) } : undefined);
}

// --- Harci képzettségek ---

function getAllHarciNames(data: GameData): string[] {
  const harciDefs = data.kepzettsegDefs.filter(d => d.csoport === 'harci');
  const names: string[] = [];
  for (const d of harciDefs) {
    if (d.többszörös.length > 0 && d.többszörös[0] !== '*') {
      for (const sub of d.többszörös) names.push(`${d.id}/${sub.toLowerCase()}`);
    } else {
      names.push(d.id);
    }
  }
  return names;
}

/** Csak távharci harcmodor-kulcsok ("távolsági_harcmodor/íjászat", …) */
export function getAllTávharciNames(data: GameData): string[] {
  return [...getTávharciHmSet(data)];
}

/** Közelharci harcmodorok + egyéb harci képzettségek kulcsai (távharci NÉLKÜL) */
export function getAllKözelharciNames(data: GameData): string[] {
  const távharci = getTávharciHmSet(data);
  return getAllHarciNames(data).filter(n => !távharci.has(n));
}
