import { isHárítóNév, jobbFegyver, PAJZS_ID, PUSZTA_KÉZ_ID } from '../fegyver-id';
import type { GameData } from '../data-loader';
import type { Karakter, Session } from '../types';
import { buildPajzsFegyverNév } from '../utils';
import { buildAktívFeltételek } from '../feltetelek';
import { státuszCsakEgyfegyveres } from '../effekt';
import { aktívTiltások } from '../fegyver-effekt';
import { lookupFegyver, helyzetDef, helyzetDefId, státuszDef } from '../lookup';
import { parseStátusz } from '../statusz';
import type { LekerülőAkció } from '../data-types';
import type { Fegyverviszony } from '../harc/ve-csokkentes-calc';

const FV_HELYZETEK = ['fegyverelőny', 'fegyverhátrány'] as const;

/** Fegyverviszony from the session: the Fegyverelőny / Fegyverhátrány helyzet, neither = Fegyverazonosság. */
export function sessionFegyverviszony(s: Pick<Session, 'aktív_helyzetek'>, data: GameData): Fegyverviszony {
  return FV_HELYZETEK.find(id => s.aktív_helyzetek.includes(helyzetDefId(data, id)?.név ?? '')) ?? 'fegyverazonosság';
}

/** Session with the given Fegyverviszony: exactly one of the three (Fegyverazonosság = no helyzet). */
export function fegyverviszonyBeállít(s: Session, fv: Fegyverviszony, data: GameData): Session {
  const nevek = FV_HELYZETEK.map(id => helyzetDefId(data, id)?.név).filter((n): n is string => !!n);
  const név = fv === 'fegyverazonosság' ? undefined : helyzetDefId(data, fv)?.név;
  return { ...s, aktív_helyzetek: [...s.aktív_helyzetek.filter(h => !nevek.includes(h)), ...(név ? [név] : [])] };
}

/** Helyzet elérhető-e a pickerben */
export function isHelyzetAvailable(
  h: { rejtett?: boolean; név: string; id: string }, session: Session, data: GameData,
): boolean {
  if (h.rejtett) return false;
  if (session.aktív_helyzetek.includes(h.név)) return false;
  for (const ah of session.aktív_helyzetek) {
    const ahDef = helyzetDef(data, ah);
    if (ahDef?.kizár_helyzetek?.includes(h.id)) return false;
  }
  return true;
}

export const EGYFEGYVERES = { fegyverfogás: 'egyfegyveres', aktív_fegyver_bal: '' } as const;

/**
 * Session after the weapon list / shield changed: a weapon that is gone (deleted / checkpoint) or not with the karakter
 * (`hely`) leaves the hand, a parrying weapon leaves the dominant one - dominant hand → puszta kéz, weaker hand → empty, both Egyfegyveres.
 */
export function kézSzinkron(k: Karakter): Session {
  const s = k.session;
  const nincsNála = (id: string) => !k.fegyverek.some(f => f.id === id && !f.hely);
  const nincsPajzs = !k.pajzs?.méret || !!k.pajzs.hely;
  const jobb = jobbFegyver(k, s);
  const jobbKiesik = s.aktív_fegyver === PAJZS_ID ? nincsPajzs
    : s.aktív_fegyver !== PUSZTA_KÉZ_ID && (nincsNála(s.aktív_fegyver) || (jobb && isHárítóNév(jobb.alap)));
  if (jobbKiesik) {
    return { ...s, ...EGYFEGYVERES, aktív_fegyver: PUSZTA_KÉZ_ID };
  }
  return (s.fegyverfogás === 'fegyver_pajzs' && nincsPajzs) || (s.aktív_fegyver_bal && nincsNála(s.aktív_fegyver_bal)) ? { ...s, ...EGYFEGYVERES } : s;
}

/** Session after a status change: a status allowing only Egyfegyveres fogás (Kéz (1)) drops kétkezes / pajzs / bal kéz. */
export function státuszFogásSzinkron(s: Session, data: GameData): Session {
  if (!státuszCsakEgyfegyveres(s, data)) return s;
  if (s.fegyverfogás === 'egyfegyveres' && !s.aktív_fegyver_bal) return s;
  return { ...s, ...EGYFEGYVERES };
}

/**
 * Session after switching on a helyzet: the helyzetek it excludes (`kizár_helyzetek`) are dropped, `tiltja_taktikákat`
 * clears the taktikák, a `tiltott_fegyverfogások` hit falls back to egyfegyveres (no kétkezes / pajzs / bal kéz),
 * `fegyver_foglyul` notes the weapon in the dominant hand as captured.
 */
export function helyzetFelvéve(s: Session, név: string, data: GameData, fegyverek: Karakter['fegyverek']): Session {
  const def = helyzetDef(data, név);
  const kizártNevek = (def?.kizár_helyzetek ?? []).map(id => helyzetDefId(data, id)?.név);
  const fogásTiltott = !!def?.tiltott_fegyverfogások?.includes(s.fegyverfogás);
  return {
    ...s,
    ...(fogásTiltott ? EGYFEGYVERES : {}),
    ...(def?.fegyver_foglyul ? { foglyul_ejtett_fegyver: jobbFegyver({ fegyverek }, s)?.alap ?? '' } : {}),
    aktív_helyzetek: [...new Set([...s.aktív_helyzetek, név])].filter(h => !kizártNevek.includes(h)),
    aktív_taktikák: def?.tiltja_taktikákat ? [] : s.aktív_taktikák,
  };
}

/**
 * An active helyzet excludes this one, but not the other way round: a manőver cannot put it on. Not counted: a helyzet
 * that goes off with the manőver itself (`lekerül`, Orvtámadás).
 */
export function helyzetKizárja(s: Session, név: string, data: GameData): boolean {
  const új = helyzetDef(data, név);
  return !!új && s.aktív_helyzetek.some(n => {
    const aktív = helyzetDef(data, n);
    return !!aktív?.kizár_helyzetek?.includes(új.id) && !új.kizár_helyzetek?.includes(aktív.id) && !aktív.lekerül?.includes('manőver');
  });
}

/** Min fegyverhossz figyelmeztetés */
export function getMinFegyverhosszWarning(
  helyzetFeltételKulcs: string, karakter: Karakter, session: Session, data: GameData,
): string {
  for (const fd of data.fortelySummaries) {
    // Not owned: the Alapeset (0. fok) requirement applies
    const fok = karakter.fortélyok.find(kf => kf.id === fd.id)?.fok ?? 0;
    const fokDef = fd.fokok.find(f => f.fok === fok);
    const köv = fokDef?.követelmények?.find(k => k.típus === 'min_fegyverméret' && k.feltétel === helyzetFeltételKulcs);
    if (!köv) continue;
    const név = session.aktív_fegyver === PAJZS_ID ? buildPajzsFegyverNév(karakter) : jobbFegyver(karakter, session)?.alap;
    const hossz = lookupFegyver(data.fegyverek, név ?? '')?.fegyverhossz ?? 0;
    if (hossz < Number(köv.érték)) return `⚠ Min. fegyverhossz: ${köv.érték}!`;
  }
  return '';
}

/** Egy aktív helyzet tiltásai, amelyeket a kézben lévő fegyver(ek) megsértenek (pl. Belharc: ⚠ túl hosszú) - §42.4. */
export function getTiltásWarnings(helyzetNév: string, karakter: Karakter, session: Session, data: GameData): string[] {
  return aktívTiltások(karakter, session, data, buildAktívFeltételek(session, data))
    .filter(t => t.helyzet === helyzetNév).map(t => `⚠ ${t.leírás}`);
}

/** Helyzet infó szöveg összeállítása (alapesettel) */
export function getHelyzetInfoText(helyzetNév: string, data: GameData): string {
  const def = helyzetDef(data, helyzetNév);
  if (!def) return '';
  const hId = def.feltétel_kulcs?.split(':')[1] || '';
  let alapText = '';
  for (const fd of data.fortelySummaries) {
    const f0 = fd.fokok?.find(f => f.fok === 0);
    if (!f0?.hatás?.length) continue;
    const hasFelt = f0.módosítók?.some(m => m.feltétel === `harci_helyzet:${hId}`) || f0.hatás?.join(' ').toLowerCase().includes(helyzetNév.toLowerCase());
    if (hasFelt) { alapText = f0.hatás.join(' '); break; }
  }
  return (def.infó || '') + (alapText ? ` Alapeset: ${alapText}` : '');
}

/** Active helyzetek / státuszok (session entries) that go off after this action of the owner (yaml `lekerül`). */
export function lekerülők(s: Pick<Session, 'aktív_helyzetek' | 'aktív_státuszok'>, data: GameData, akció: LekerülőAkció) {
  return {
    helyzetek: s.aktív_helyzetek.filter(n => helyzetDef(data, n)?.lekerül?.includes(akció)),
    státuszok: s.aktív_státuszok.filter(x => státuszDef(data, parseStátusz(x)?.id ?? '')?.lekerül?.includes(akció)),
  };
}

/** The session without the `lekerülők` of this action. */
export function lekerülőkLe<S extends Pick<Session, 'aktív_helyzetek' | 'aktív_státuszok'>>(s: S, data: GameData, akció: LekerülőAkció): S {
  const l = lekerülők(s, data, akció);
  if (!l.helyzetek.length && !l.státuszok.length) return s;
  return { ...s, aktív_helyzetek: s.aktív_helyzetek.filter(n => !l.helyzetek.includes(n)), aktív_státuszok: s.aktív_státuszok.filter(x => !l.státuszok.includes(x)) };
}
