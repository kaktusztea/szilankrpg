import { balFegyver } from '../fegyver-id';
import type { Karakter, Session } from '../types';
import type { GameData } from '../data-loader';
import { calcHarcComputed } from './harc-computed';
import { calcFtEnyhítés } from './pancel-calc';
import { buildRubrikák } from './ep-logic';
import { computeTÉ, computeVÉ } from './shared';
import { aktívJobbFegyverNév, resolveAktívFegyverContext } from './aktiv-fegyver-ctx';
import { gyűjtFortélyEffektek, gyűjtHelyzetEffektek, értékCélra } from '../effekt';
import { lookupFegyver, taktikaDef } from '../lookup';

/**
 * A Harc fül fejléc-harcértékei (KÉ, aktív fegyver TÉ / VÉ) - EGY számítás: a Harc fül és az NJK switcher
 * gyors-statja is ezt használja, így nem térhetnek el (2026-10-17). Tartalmaz mindent, amit a fejléc: fortély,
 * taktika, helyzet, státusz, kétkezes / fogás, sebesülés TÉ-levonás (Fájdalomtűrés-enyhítéssel), VÉ-csökkenés.
 * `sebCount`: kitöltött ÉP-rubrikák száma; ha nincs megadva, a session sebzéseiből.
 */
export function harcFejlécÉrtékek(data: GameData, karakter: Karakter, session: Session = karakter.session, sebCount?: number) {
  const hc = calcHarcComputed(data, karakter, session);
  const seb = sebCount ?? buildRubrikák(session.sebzések ?? [], hc.épValue).filter(r => r.típus !== '').length;
  const aktKat = seb === 0 ? 0 : Math.min(hc.téLevonások.length - 1, Math.ceil(seb / hc.oszlopMéret) - 1);
  const ftEnyhítés = calcFtEnyhítés(karakter.képzettségek, data.konstansok.fájdalomtűrés_enyhítés);
  const rawTéLevonás = hc.téLevonások[aktKat];
  const téLevonás = rawTéLevonás === 0 ? 0 : Math.min(0, rawTéLevonás + ftEnyhítés);
  const ctx = resolveAktívFegyverContext(hc, karakter, session, data);
  const többTámTÉ = data.konstansok.több_támadás_TÉ_levonás;
  const aktívTÉ = ctx ? computeTÉ(ctx.result.TÉ, téLevonás, hc.taktikaMods['TÉ'], ctx.téExtra, ctx.result.támadások, többTámTÉ) : null;
  // md/066_04: the multi-attack penalty does not apply to a Megakasztás - taken back out, unless the 1 támadás taktika has cancelled it.
  const levonva = (ctx?.result.támadások ?? 0) > 1 && !session.aktív_taktikák.some(t => taktikaDef(data, t.név)?.id === '1_támadás');
  const megakasztásTÉ = aktívTÉ != null && levonva ? aktívTÉ - többTámTÉ : aktívTÉ;
  const aktívVÉ = ctx ? computeVÉ(ctx.result.VÉ, ctx.veBónusz, hc.taktikaMods['VÉ'] + hc.helyzetMods.VÉ, session.vé_csökkenés) : null;
  // md/065_05: in kétkezes harc the dominant hand's weapon deals the damage - unless attacking with the weaker hand
  // (Gyengébb kéz helyzet: `letilt ügyesebb_kéz_sebzés`): then the left hand's weapon (SP, Átütés, módok).
  const gyengébbKéz = !!hc.kétkezesResult && gyűjtHelyzetEffektek(session, data).some(e => e.mód === 'letilt' && e.cél === 'ügyesebb_kéz_sebzés');
  const balNév = gyengébbKéz ? lookupFegyver(data.fegyverek, balFegyver(karakter, session)?.alap ?? '')?.név : undefined;
  const sebző = (balNév && hc.fegyverResults.find(r => r.fegyver_név === balNév)) || ctx?.result;
  // The kétkezes result carries a joined name ("Kard + Tőr"), which is no weapon: its damage comes from the dominant hand's.
  const sebzőDef = sebző && lookupFegyver(data.fegyverek, sebző === hc.kétkezesResult ? aktívJobbFegyverNév(karakter, session, data) : sebző.fegyver_név);
  // result.SP excludes tactic SP (the weapon table adds it separately); the roll needs it included.
  const aktívSP = sebző ? sebző.SP + hc.taktikaMods['SP'] : null;
  return { hc, ké: hc.ké, téLevonás, ctx, aktívTÉ, megakasztásTÉ, aktívVÉ, aktívSP, sebző, sebzőDef };
}

/** A karakter fortély-módosítóinak összege egy célra (pl. `seb_fp_csere`, `vé_regeneráció`), az aktuális harci kontextusban. */
export function fortélyCélérték(data: GameData, karakter: Karakter, cél: string, session: Session = karakter.session): number {
  const hc = calcHarcComputed(data, karakter, session);
  return értékCélra(gyűjtFortélyEffektek(karakter, session, data, hc.extraKontextus.aktívFeltételek, hc.feltételTeljesül), cél);
}
