import { aktívTávfegyver, jobbFegyver } from '../fegyver-id';
import type { GameData } from '../data-loader';
import type { Karakter, Session } from '../types';
import { harcFejlécÉrtékek } from '../harc/harc-fejlec-calc';
import type { TaktikaEntry, TaktikaMegkötés, TavfegyverAlap } from '../data-types';
import { fortélyFok, fortélyNév } from '../azonosito';
import { fegyverHarcmodorElem, lookupFegyver, helyzetDef, helyzetDefId, lookupTávfegyver, taktikaDef } from '../lookup';
import { taktikaVÉ } from './taktika-helpers';
import type { AktívTaktika } from '../types';

/** May a taktika be declared now: megkötések (session / fegyver / harcmodor / támadás / távfegyver) and combo lists. */

/**
 * Would `név` at `fok` push the summed tactic VÉ shift past ±`taktika_vé_eltolás_limit` next to `mások`
 * (md/010_11 ökölszabály: such a combination cannot be chosen)? `mások` must not contain `név`.
 */
export function véTúllép(mások: AktívTaktika[], név: string, fok: number | undefined, data: GameData): boolean {
  const def = taktikaDef(data, név);
  if (!def) return false;
  let össz = taktikaVÉ(def, fok);
  for (const a of mások) {
    const d = taktikaDef(data, a.név);
    if (d) össz += taktikaVÉ(d, a.fok);
  }
  return Math.abs(össz) > data.konstansok.taktika_vé_eltolás_limit;
}

/** Taktika engedélyezett-e az aktuális session alapján (= nincs tiltás oka). */
export function isTaktikaAllowed(
  név: string, session: Session, karakter: Karakter, data: GameData,
): boolean {
  return taktikaTiltásOka(név, session, karakter, data) === null;
}

interface MegkötésHelyzet { session: Session; karakter: Karakter; data: GameData }

const aktívTávfegyverDef = ({ session, karakter, data }: MegkötésHelyzet): TavfegyverAlap | undefined => {
  const példány = aktívTávfegyver(karakter, session);
  return példány && lookupTávfegyver(data.tavfegyverek, példány.alap);
};

/** The taktika works only with these ranged harcmodorok (`szűrő_harcmodorok`), and the weapon has another one / there is none. */
export const harcmodorSzűri = (def: Pick<TaktikaEntry, 'szűrő_harcmodorok'>, távfegyver: TavfegyverAlap | undefined): boolean =>
  !!def.szűrő_harcmodorok?.length && !def.szűrő_harcmodorok.includes((távfegyver?.harcmodor ?? '').toLowerCase());

/** `<típus>:<mód>` of a megkötés → why it does not hold now, or null. The rest (per_küzdelem, nekifutás, ...) needs the fight itself (sim). */
const MEGKÖTÉSEK: Partial<Record<string, (érték: TaktikaMegkötés['érték'], h: MegkötésHelyzet) => string | null>> = {
  'harci_helyzet:tiltott': (érték, { session }) =>
    (session.aktív_helyzetek.includes(érték as string) ? `${érték} helyzetben tiltott` : null),
  'harci_helyzet:szükséges': (érték, { session, data }) => {
    const szükséges = [érték].flat() as string[];
    if (session.aktív_helyzetek.some(név => szükséges.includes(helyzetDef(data, név)?.id ?? ''))) return null;
    return `${szükséges.map(id => helyzetDefId(data, id)?.név ?? id).join(' / ')} helyzet szükséges`;
  },
  // An id that is a harci helyzet too (lovas_harc / léglovas_harc) counts only in that helyzet: no Lovas roham with the Léglovas harc.
  'fortély:szükséges': (érték, { session, karakter, data }) => {
    const szükséges = ([érték].flat() as string[]).filter(id => {
      const helyzet = helyzetDefId(data, id)?.név;
      return !helyzet || session.aktív_helyzetek.includes(helyzet);
    });
    if (szükséges.some(id => fortélyFok(karakter.fortélyok, id) > 0)) return null;
    return `${szükséges.map(id => fortélyNév(id, data)).join(' / ')} fortély szükséges`;
  },
  'harcmodor:tiltott': (érték, { session, karakter, data }) => {
    const def = lookupFegyver(data.fegyverek, jobbFegyver(karakter, session)?.alap ?? '');
    return def && fegyverHarcmodorElem(data, def.kategória) === érték ? `${érték} harcmodorral tiltott` : null;
  },
  'támadások:min': (érték, { session, karakter, data }) => {
    const támadások = harcFejlécÉrtékek(data, karakter, session).ctx?.result.támadások ?? 1;
    return támadások < (érték as number) ? `min. ${érték} támadás kell (most ${támadások})` : null;
  },
  'távfegyver_kategória:szükséges': (érték, h) => {
    const szükséges = [érték].flat() as string[];
    return szükséges.includes(aktívTávfegyverDef(h)?.kategória ?? '') ? null : `${szükséges.join(' / ')} kategóriájú távfegyver kell`;
  },
};

/** `a`'s combo list lets it stand next to `b`. */
function kombóEngedi(a: TaktikaEntry, b: string): boolean {
  if (a.kombó_mód === 'whitelist') return a.kombó_lista.includes(b);
  return a.kombó_mód !== 'blacklist' || !a.kombó_lista.includes(b);
}

/** The combo lists of both sides + the VÉ ceiling. */
function kombóTiltásOka(def: TaktikaEntry, név: string, { session, data }: MegkötésHelyzet): string | null {
  // A már aktív TÖBBI taktikához mérünk - önmagát kizárjuk, mert a már bekapcsolt taktikára is hívjuk
  // (useTaktikaInvalidation). Felvételkor a `név` úgysincs a session-ben.
  const mások = session.aktív_taktikák.filter(a => a.név !== név);
  if (mások.length === 0) return null;
  const kizáró = mások.find(a => { const másik = taktikaDef(data, a.név); return másik && !kombóEngedi(másik, név); });
  if (kizáró) return `nem kombinálható ezzel: ${kizáró.név}`;
  if (def.kombó_mód === 'whitelist' && def.kombó_lista.length === 0) return 'nem kombinálható más taktikával';
  const kizárt = mások.find(a => !kombóEngedi(def, a.név));
  if (kizárt) return `nem kombinálható ezzel: ${kizárt.név}`;
  // VÉ ceiling only on pick-up (lowest fok); already active tactics are trimmed by useTaktikaInvalidation.
  const felvétel = mások.length === session.aktív_taktikák.length;
  if (felvétel && véTúllép(mások, név, def.fokok?.[0]?.fok, data)) return `VÉ-eltolás ±${data.konstansok.taktika_vé_eltolás_limit} fölé menne`;
  return null;
}

/**
 * A tiltás oka rövid, olvasható szövegként, vagy null, ha a taktika engedélyezett: az ELSŐ nem-teljesült
 * feltétel (helyzet-tiltás, szűrő_harcmodorok, megkötések, kombó). Az egyetlen szabálylista - az
 * isTaktikaAllowed is ezt hívja. Ismeretlen taktika: tiltott.
 */
export function taktikaTiltásOka(név: string, session: Session, karakter: Karakter, data: GameData): string | null {
  const helyzet: MegkötésHelyzet = { session, karakter, data };
  const mindentTiltó = session.aktív_helyzetek.find(h => helyzetDef(data, h)?.tiltja_taktikákat);
  if (mindentTiltó) return `${mindentTiltó} helyzet minden taktikát tilt`;
  const def = taktikaDef(data, név);
  if (!def) return 'ismeretlen taktika';
  if (harcmodorSzűri(def, aktívTávfegyverDef(helyzet))) return `${def.szűrő_harcmodorok!.join(' / ')} harcmodorú távfegyver kell`;
  for (const { típus, mód, érték } of def.megkötések ?? []) {
    const ok = MEGKÖTÉSEK[`${típus}:${mód}`]?.(érték, helyzet);
    if (ok) return ok;
  }
  return kombóTiltásOka(def, név, helyzet);
}
