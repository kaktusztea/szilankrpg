import { jobbFegyver } from '../../fegyver-id';
import { HARCMODOR_ID, képzettségSzint, fortélyFok, képzettségNév, fortélyNév } from '../../azonosito';
import type { Karakter, Session } from '../../types';
import type { GameData } from '../../data-loader';
import type { ManoverKövetelmény, HasználatKövetelmény, FegyverAlap } from '../../data-types';
import { helyzetDefId, lookupFegyver } from '../../lookup';
import { aktívStátuszIdk } from '../../statusz';
import { jobbKézTiltások } from '../../fegyver-effekt';
import type { AktívFegyverInfo } from './targyak';

/**
 * Requirements of a manőver (and of using a weapon): machine check, KM decision, labels.
 */

interface KövetelményForrás { karakter: Karakter; data: GameData; session?: Session; aktívFegyver?: AktívFegyverInfo | null; célSession?: Session }

type KövetelményElem = Omit<ManoverKövetelmény, 'erősség'>;

const küszöb = (köv: KövetelményElem): number => (typeof köv.érték === 'number' ? köv.érték : 0);

/** One machine-checked requirement type each: true / false, or null when it cannot be decided from what is known. */
const KÖVETELMÉNYEK: Partial<Record<KövetelményElem['típus'], (köv: KövetelményElem, f: KövetelményForrás) => boolean | null>> = {
  vagy: (köv, f) => {
    const részek = (köv.feltételek ?? []).map(x => követelményÉrték(x, f));
    if (részek.includes(true)) return true;
    return részek.every(x => x === false) ? false : null;
  },
  harci_helyzet: (köv, { data, session, célSession }) => {
    const s = köv.kire === 'cél' ? célSession : session;
    if (!s) return null;
    const van = (köv.érték as string[]).some(id => s.aktív_helyzetek.includes(helyzetDefId(data, id)?.név ?? id));
    return van !== !!köv.nincs;
  },
  státusz: (köv, { session }) => (session ? aktívStátuszIdk(session.aktív_státuszok).has(köv.név ?? '') !== !!köv.nincs : null),
  fegyver_tiltás: (köv, { karakter, data, session }) =>
    (session ? !jobbKézTiltások(karakter, session, data).some(t => (köv.érték as string[]).includes(t.id)) : null),
  fegyver_kategória: (köv, { aktívFegyver }) => (aktívFegyver ? aktívFegyver.kategória === String(köv.érték ?? '') : null),
  fegyver_sebzéstípus: (köv, { aktívFegyver }) => {
    if (!aktívFegyver) return null;
    // A fegyver elsődleges módjának `jelleg`-je teljes szó (szúró / vágó-egyenes / vágó-íves / zúzó);
    // a kanonikus S/V/Z kód a jelleg KEZDŐBETŰJE (data layer vokabulár, fegyverek_v2.json).
    const betű = String(köv.érték ?? '').toUpperCase();
    const módok = köv.bármely_mód ? aktívFegyver.sebzésMódok : [aktívFegyver.sebzésMódja];
    return módok.some(jelleg => jelleg.toUpperCase().startsWith(betű));
  },
  képzettség: (köv, { karakter, aktívFegyver }) => {
    if (köv.név !== HARCMODOR_ID) return képzettségSzint(karakter.képzettségek, köv.név ?? '') >= küszöb(köv);
    // "Harcmodor" (elem nélkül) = az aktuálisan HASZNÁLT harcmodor; aktív fegyver nélkül manuális.
    return aktívFegyver ? aktívFegyver.harcmodorSzint >= küszöb(köv) : null;
  },
  tulajdonság: (köv, { karakter }) => karakter.tulajdonságok[köv.név as keyof Karakter['tulajdonságok']] >= küszöb(köv),
  fortély: (köv, { karakter }) => fortélyFok(karakter.fortélyok, köv.név ?? '') >= küszöb(köv),
};

function követelményÉrték(köv: KövetelményElem, forrás: KövetelményForrás): boolean | null {
  return KÖVETELMÉNYEK[köv.típus]?.(köv, forrás) ?? null;
}

/**
 * Gépi (auto-kiértékelt) követelmény teljesül-e a karakter alapján.
 * Informatív ('egyéb') követelményt NEM lehet gépileg értékelni → null (a játékos dönt); 'kéz': fegyverenkénti (használatHiány).
 * "harci_helyzet": a `kire` (alkalmazó: `session`, célpont: `célSession`) bármely `érték` helyzete aktív
 *   (`nincs`: egyik sem); a session hiányában null (a webapp nem ismeri az ellenfelet: KM dönt).
 * "státusz": a `név` id-jű státusz aktív (`nincs`: nem aktív); a session hiányában null.
 * "fegyver_tiltás": az ügyesebb kéz fegyverére az `érték` egyik tiltása sem él (harci_helyzetek.yaml `tiltások`, §42.4); puszta kéz: teljesül.
 * Fegyver-alapú gépi típusok (aktívFegyver nélkül null = manuális):
 *   - "fegyver_kategória": az aktív fegyver Kategóriája == érték → true, egyébként false;
 *   - "fegyver_sebzéstípus": az aktív fegyver jelleg-szavának kezdőbetűje == érték-betű (V/S/Z) → true
 *     (`bármely_mód`: bármelyik módjáé, nem csak az elsődlegesé).
 * "vagy": bármelyik `feltételek` elem true → true; mind false → false; különben null.
 */
export function követelményTeljesül(
  köv: KövetelményElem, karakter: Karakter, data: GameData,
  session?: Session, aktívFegyver?: AktívFegyverInfo | null, célSession?: Session,
): boolean | null {
  return követelményÉrték(köv, { karakter, data, session, aktívFegyver, célSession });
}

/** The usage requirements of a weapon that are surely not met (`egyéb`: only the KM can decide, never listed). */
export function használatHiány(fDef: FegyverAlap, karakter: Karakter, data: GameData, session: Session): HasználatKövetelmény[] {
  return (fDef.használat_követelmény ?? []).filter(k => k.típus === 'kéz'
    ? lookupFegyver(data.fegyverek, jobbFegyver(karakter, session)?.alap ?? '')?.név === fDef.név  // gyengébb kéz only
    : követelményTeljesül(k, karakter, data, session) === false);
}

/**
 * A missing Erős harci_helyzet requirement (e.g. Felállás földről without Földön fekve): the manőver cannot be chosen.
 * Its text, or null. Other Erős items keep the auto-fail of the requirements step.
 */
export function helyzetKövetelményHiány(
  követelmények: ManoverKövetelmény[] | undefined, karakter: Karakter, data: GameData, session: Session, célSession?: Session,
): string | null {
  const k = (követelmények ?? []).find(x => x.típus === 'harci_helyzet' && x.erősség === 'erős'
    && követelményTeljesül(x, karakter, data, session, undefined, célSession) === false);
  return k ? (k.leírás ?? '') : null;
}

/**
 * The weapon mode actually used must meet the Erős requirements too (Precíz támadás - pontra: a stab, not a cut
 * with the same sword). The first failing requirement, or null.
 */
export function fegyverMódHiány(
  követelmények: ManoverKövetelmény[] | undefined, karakter: Karakter, data: GameData, info: AktívFegyverInfo, jelleg: string,
): ManoverKövetelmény | null {
  const egy = { ...info, sebzésMódja: jelleg, sebzésMódok: [jelleg] };
  return (követelmények ?? []).find(x => x.erősség === 'erős' && követelményTeljesül(x, karakter, data, undefined, egy) === false) ?? null;
}

/** KM decision of the requirements step (0. lépés): pending, all met, Normál missing, Erős missing. */
export type KövetelményDöntés = 'pending' | 'mind' | 'normál' | 'erős';

export interface KövetelményÁllapot {
  /** Per requirement: true / false = machine-decided, null = only the KM can decide (`egyéb`). */
  teljesülések: (boolean | null)[];
  /** A "Normál hiány" / "Erős hiány" button is needed: that strength has an item that may be missing. */
  vanNormál: boolean;
  vanErős: boolean;
  /** Machine-detected missing Erős → auto-fail (cannot be attempted). */
  erősHiány: boolean;
  /** Machine-detected missing Normál → the "Teljesül mind" button is disabled. */
  normálHiány: boolean;
  /** Starting decision: Erős missing → 'erős', every item machine-met → 'mind', otherwise the KM decides. */
  kezdőDöntés: KövetelményDöntés;
}

/** The requirements of a manőver evaluated once (each `követelményTeljesül` call runs exactly once). */
export function követelményÁllapot(
  követelmények: ManoverKövetelmény[], karakter: Karakter, data: GameData,
  session?: Session, aktívFegyver?: AktívFegyverInfo | null, célSession?: Session,
): KövetelményÁllapot {
  const teljesülések = követelmények.map(k => követelményTeljesül(k, karakter, data, session, aktívFegyver, célSession));
  const van = (pred: (k: ManoverKövetelmény, t: boolean | null) => boolean) => követelmények.some((k, i) => pred(k, teljesülések[i]));
  // A strength may be missing if any of its items is not met: failed (false) or undecidable (null, KM decides) -
  // e.g. a weapon-based machine item with no active weapon.
  const hiányLehet = (erősség: 'normál' | 'erős') => van((k, t) => k.erősség === erősség && t !== true);
  const erősHiány = van((k, t) => k.erősség === 'erős' && t === false);
  const normálHiány = van((k, t) => k.erősség !== 'erős' && t === false);
  const mindZöld = teljesülések.length > 0 && teljesülések.every(t => t === true);
  let kezdőDöntés: KövetelményDöntés = 'pending';
  if (erősHiány) kezdőDöntés = 'erős';
  else if (mindZöld) kezdőDöntés = 'mind';
  return { teljesülések, vanNormál: hiányLehet('normál'), vanErős: hiányLehet('erős'), erősHiány, normálHiány, kezdőDöntés };
}

/** Egy követelménysor emberi olvasású címkéje (minden típusra). Képzettség / fortély: a megjelenített név (nem az id). */
export function követelményCimke(köv: ManoverKövetelmény, data: Pick<GameData, 'kepzettsegDefs' | 'fortelySummaries'>): string {
  switch (köv.típus) {
    case 'egyéb': case 'harci_helyzet': case 'fegyver_tiltás': case 'státusz': return köv.leírás ?? '';
    case 'vagy': return köv.leírás ?? (köv.feltételek ?? []).map(f => követelményCimke({ ...f, erősség: köv.erősség }, data)).join(' VAGY ');
    case 'fegyver_kategória': return `${köv.érték} harcmodor`;
    case 'fegyver_sebzéstípus': {
      const nevek: Record<string, string> = { V: 'Vágó', S: 'Szúró', Z: 'Zúzó' };
      return `${nevek[String(köv.érték).toUpperCase()] ?? köv.érték}${köv.bármely_mód ? ' aktor' : 'fegyver'}`;
    }
    default: { // képzettség / fortély
      const név = köv.típus === 'fortély' ? fortélyNév(köv.név ?? '', data) : képzettségNév(köv.név ?? '', data);
      return `${név}${köv.érték != null ? ` ${köv.érték}${köv.típus === 'fortély' ? '.fok' : '.szint'}` : ''}`;
    }
  }
}

/**
 * Egy követelménysor megjelenített jelölése. A gépi eredmény (true/false) mindig nyer.
 * A gépileg eldöntetlen (null) sor a KM döntése UTÁN tükrözi a globális döntést:
 * 'mind' → ✓; 'erős'/'normál' hiány → az adott erősségű sorok ✗, a másik erősség ✓.
 * Döntés előtt ('pending') marad '?'.
 */
export function követelményJelölés(
  teljesül: boolean | null,
  erősség: 'normál' | 'erős',
  döntés: KövetelményDöntés,
): '✓' | '✗' | '?' {
  if (teljesül === true) return '✓';
  if (teljesül === false) return '✗';
  if (döntés === 'pending') return '?';
  if (döntés === 'mind') return '✓';
  return erősség === döntés ? '✗' : '✓';
}
