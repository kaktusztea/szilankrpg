/**
 * Egységes effekt-precedencia (engine_spec §42.3) - egyetlen harcérték-célra.
 *
 * A §42.3 sorrend: override (bázis-csere) → additív (flat+scaled) → szorzó → min_limit → max_limit → (kocka: előny/hátrány,
 * itt nem numerikus) → letilt/szöveges (nem számol). Kerekítés: FLOOR minden nem-egész köztesnél.
 *
 * Ez a §42 3. fázisának izolált, tesztelhető magja. JELENLEG csak ott hívjuk, ahol a teljes
 * korreláció (saját + ellenfél érintett statisztikái) ismert - pl. a Sebzés popup SP-oldalán, ahol
 * az „Ellenfél páncél" választó megadja a hiányzó cél-páncél infót. Ahol az infó hiányos, NEM
 * alkalmazzuk (az „Extrák" jelzés helyettesíti).
 */

import type { ExtraFeltétel, ExtraHatás, FegyverExtraDef } from './data-types';
import type { DobásCél, ExtraKontextus } from './extrak-info-calc';
import type { StatikusBónusz } from './harc/combat-roll-info';
import { extraFeltételTeljesül, hatásAlFeltételIllik, állapotIllik } from './extrak-info-calc';

/** Egy célra ható effektek a §42.3 precedencia szerint alkalmazva a bázisértékre. */
export function alkalmazEffektek(bázis: number, hatások: ExtraHatás[]): number {
  let additív = 0;
  // §42.3 halmozás (oldalon belül): a legnagyobb nagyító és a legkisebb kicsinyítő szorzó számít, a kettő szorzódik.
  // shortcut: nagyító és kicsinyítő szorzó együtt ma nem fordul elő az adatban; ha előfordul, a szabályt felül kell vizsgálni.
  let nagyító = 1;
  let kicsinyítő = 1;
  let override: number | null = null;
  let maxLimit: number | null = null;
  let minLimit: number | null = null;

  for (const h of hatások) {
    if (typeof h.érték !== 'number') continue; // letilt/szöveges: nem numerikus, kihagyva
    switch (h.mód) {
      case 'flat':
      case 'scaled': // scaled forrás-arány már feloldva a hívónál; itt additív számként érkezik
        additív += h.érték; break;
      case 'szorzó':
        if (h.érték > 1) nagyító = Math.max(nagyító, h.érték);
        else kicsinyítő = Math.min(kicsinyítő, h.érték);
        break;
      case 'override': override = h.érték; break;
      case 'max_limit': maxLimit = maxLimit === null ? h.érték : Math.min(maxLimit, h.érték); break;
      case 'min_limit': minLimit = minLimit === null ? h.érték : Math.max(minLimit, h.érték); break;
    }
  }

  // §42.3 (2026-10-16): az override a BÁZIST cseréli (több override: az utolsó), az additív/szorzó utána rárakódik.
  let érték = Math.floor(((override ?? bázis) + additív) * nagyító * kicsinyítő);
  // Lower bound first, then the upper bound: max_limit wins (e.g. "min 1" + "max 0" → 0).
  if (minLimit !== null) érték = Math.max(érték, minLimit);
  if (maxLimit !== null) érték = Math.min(érték, maxLimit);
  return érték;
}

/**
 * Az aktív fegyver extrái közül azok hatásai egy adott CÉLRA, amelyek feltételei a jelen
 * kontextusban TELJESÜLNEK (nem `km`, nem `inaktív`). A hatás-al-feltételt (`feltétel`) is nézi.
 * `alcél`: a cél al-komponense (pl. "felszerelés:pajzs" = a pajzs VÉ-része). Pontos egyezés:
 * alcél nélküli lekérés NEM kapja meg az alcélos hatást (különben pl. a pajzs ×0 a teljes VÉ-t nullázná).
 */
export function aktívHatásokCélra(
  fegyverExtrák: { id: string }[] | undefined,
  extraDefs: Record<string, FegyverExtraDef> | undefined,
  ctx: ExtraKontextus,
  cél: string,
  alcél?: string,
): ExtraHatás[] {
  if (!fegyverExtrák?.length || !extraDefs) return [];
  const ki: ExtraHatás[] = [];
  for (const { id } of fegyverExtrák) {
    const def = extraDefs[id];
    if (!def?.hatás?.length) continue;
    // Oldaliság: ha a Manőver ablak módja NEM egyezik az extra állapotával → nem rá/általa hat, kihagyjuk.
    if (állapotIllik(def, ctx) === false) continue;
    // A top-level feltételeknek maradéktalanul teljesülniük kell (KM/inaktív → nem alkalmazzuk).
    // Kézi kapcsolás (dobás-ablak) erősebb a feltételnél.
    if (!(ctx.kapcsoltExtrák?.[id] ?? feltételekBiztosanTeljesülnek(def.feltétel, ctx))) continue;
    for (const h of def.hatás) {
      if (!célIllik(h, cél, alcél)) continue;
      // Hatás-al-feltétel: az aktív manőverre ("manőver:<id>") vagy a cél pajzsára ("cél_pajzs:<méret>") illik-e.
      if (!hatásAlFeltételIllik(h, ctx)) continue;
      ki.push(h);
    }
  }
  return ki;
}

/**
 * A `cél`-ra most számító extrák egyenként, névvel és értékkel (a dobás-ablakok Bónusz listája; az összegük a teljes bónusz).
 * shortcut: extránként számol, ezért csak additív (flat) hatásra igaz; a dobásba számító TÉ / SP / CÉ extra ma mind ilyen (teszt őrzi).
 */
export function extraBónuszok(
  fegyverExtrák: { id: string }[] | undefined, extraDefs: Record<string, FegyverExtraDef> | undefined, ctx: ExtraKontextus, cél: DobásCél,
): StatikusBónusz[] {
  return (fegyverExtrák ?? []).flatMap(extra => {
    const érték = alkalmazEffektek(0, aktívHatásokCélra([extra], extraDefs, ctx, cél));
    return érték === 0 ? [] : [{ forrás: extraDefs![extra.id].név, érték }];
  });
}

/** Hatás cél + alcél pontos egyezése (alcél nélküli lekérés csak alcél nélküli hatást kap). */
function célIllik(h: ExtraHatás, cél: string, alcél?: string): boolean {
  return h.cél === cél && (h.alcél ?? '') === (alcél ?? '');
}

/** Minden top-level feltétel BIZTOSAN teljesül (nincs hamis és nincs bizonytalan/KM tag). */
function feltételekBiztosanTeljesülnek(feltételek: ExtraFeltétel[] | undefined, ctx: ExtraKontextus): boolean {
  if (!feltételek?.length) return true;
  return feltételek.every(f => extraFeltételTeljesül(f, ctx) === true);
}
