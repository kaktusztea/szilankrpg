// Manőver dobás popup - pure (render-mentes) logika.
// Kiemelve a ManoverDobasPopup.tsx-ből (2026-09-11 refaktor): a komponens csak a
// dobás-folyamat state-jét és JSX-ét tartja, minden számítás/feltétel ide kerül.
// Ezekre a fn-ekre írt tesztek: Manover{Kovetelmeny,TeBontas,FazisFelirat,EredmenyHatas}.test.ts
import { balFegyver, jobbFegyver, PAJZS_ID } from '../fegyver-id';
import { HARCMODOR_ID, képzettségSzint, fortélyFok, képzettségNév, fortélyNév } from '../azonosito';
import type { Karakter, Session } from '../types';
import type { GameData } from '../data-loader';
import type { ModositoTabla, ManoverKövetelmény, HasználatKövetelmény, ManoverGépiHatás, FegyverAlap, FegyverExtraDef } from '../data-types';
import { harcmodorÖsszeg, buildPajzsFegyverNév } from '../utils';
import { elsődlegesMód } from './fegyver-calc';
import { calcSzitModÖsszeg } from '../proba/kepzettseg-proba-calc';
import { buildAktívFeltételek } from '../feltetelek';
import { helyzetDefId, lookupFegyver } from '../lookup';
import { aktívStátuszIdk } from '../statusz';
import { evalRule } from '../reactive';
import type { DobásHatás } from './combat-roll-info';

/** Harci helyzetek (nevek), amelyek Aktív módban könnyítik a manővert (§066_03). */
const MEGLEPETÉS = 'Meglepetés';
const ORVTÁMADÁS = 'Orvtámadás';

/**
 * Aktív harci helyzet adta könnyítés a manőver dobásra (§066_03: Meglepetés / Orvtámadás).
 * Meglepetés: nincs Megakasztás (M); Orvtámadás: nincs M és támadó dobás (V) sem (a találat
 * automatikus, sebzést a fegyvertáblán dobunk). Csak Aktív módban - l. `könnyítettFázisok`.
 */
export interface HelyzetKönnyítés { meglepetés: boolean; orvtámadás: boolean }
const NINCS_KÖNNYÍTÉS: HelyzetKönnyítés = { meglepetés: false, orvtámadás: false };

export function helyzetKönnyítés(session: Session): HelyzetKönnyítés {
  return {
    meglepetés: session.aktív_helyzetek.includes(MEGLEPETÉS),
    orvtámadás: session.aktív_helyzetek.includes(ORVTÁMADÁS),
  };
}

/**
 * Egy 'egyéb' követelmény mely aktiválható harci helyzet(ek)re hivatkozik (adatvezérelt).
 * Az így felismert követelmény GÉPILEG kiértékelhető a session.aktív_helyzetek alapján.
 * A tagadó szövegeket ("nincs"/"sincs") KIZÁRJUK - azok nem "aktív helyzet kell" jellegűek
 * (pl. "Ellenfél nincs Fegyverelőnyben", "Egyik ellenfél sincs Fegyverelőnyben"), maradnak manuálisak.
 * A hosszabb neveket előbb illesztjük (Fegyverelőny vs Fegyverhátrány szóhatár egyértelműsítése).
 */

export type Mód = 'aktív' | 'passzív';
export type FázisEredmény = 'pending' | 'igen' | 'nem';

export interface ManőverDef {
  id: string;
  név: string;
  nehézség: number;
  fázisok: string;
  fázis_info: { aktív: Record<string, string>; passzív: Record<string, string> };
  fázis_cselekvő: Record<string, 'én' | 'ellenfél'>;
  ellenpróba_bünteti: boolean;
  nincs_vé_csökkentés?: boolean;
  /** Találó Megakasztás után az Ellenpróba ennyi túldobással még sikeres (md/066_06 Nagy siker). */
  megakasztás_túldobás?: number | null;
  típus: string;
  hatás: { aktív: string[]; passzív: string[] };
  végrehajtás_té_módosító: number;
  gépi_hatás?: ManoverGépiHatás[];
  követelmények: ManoverKövetelmény[];
  helyzetfüggő_módosítók: ModositoTabla[];
}


/** Az aktív (támadó) fegyver a manőver-követelmény gépi kiértékeléséhez. */
export interface AktívFegyverInfo {
  kategória: string;   // pl. "kardvívó", "romboló" (fegyverek.json Kategória)
  sebzésMódja: string; // a jelleg teljes szava, pl. "vágó-egyenes", "szúró", "zúzó" (fegyverek_v2.json jelleg)
  sebzésMódok: string[]; // every mode's jelleg (`bármely_mód`)
  harcmodorSzint: number; // a fegyver kategóriájához tartozó (= használt) harcmodor szintje
}

/**
 * Az aktív jobb kéz fegyverének kategóriája + sebzésmódja + használt harcmodor-szintje a session alapján.
 * null, ha nincs kiválasztott fegyver (puszta kéz / pajzs) → a fegyver-követelmények manuálisak.
 * ponytail: a jobb kéz fegyvere a mérvadó (kétkezes/pajzs finomságát nem bontjuk - a kézifegyveres
 * manőver-követelményekhez ez elég; upgrade: aktív-fegyver-ctx bevonása, ha később kell.)
 */
export function aktívFegyverInfo(karakter: Karakter, session: Session, data: GameData): AktívFegyverInfo | null {
  const fp = jobbFegyver(karakter, session);
  if (!fp) return null;
  const def = lookupFegyver(data.fegyverek, fp.alap);
  if (!def) return null;
  const harcmodor = data.konstansok.fegyver_kategória_harcmodor[def.kategória] ?? 'közelharc';
  return {
    kategória: def.kategória, sebzésMódja: elsődlegesMód(def).jelleg, sebzésMódok: def.módok.map(m => m.jelleg),
    harcmodorSzint: képzettségSzint(karakter.képzettségek, `${HARCMODOR_ID}/${harcmodor}`),
  };
}

/**
 * Az éppen HASZNÁLT felszerelés: az aktív (jobb kéz) fegyver, a bal kéz fegyvere (kétkezes harc /
 * fegyver+hárító fogás, pl. a hárító passzív extrái), majd a használt pajzs (fegyver+pajzs
 * fogás / pajzs mint fegyver). A pajzs a karakter.fegyverek-en KÍVÜL él (karakter.pajzs), ezért külön kell nézni.
 */
export function kézbenLévőTárgyak(karakter: Karakter, session: Session, data: GameData): FegyverAlap[] {
  const bal = (session.fegyverfogás === 'kétkezes' || session.fegyverfogás === 'fegyver_hárító') ? balFegyver(karakter, session) : undefined;
  const ki: FegyverAlap[] = [];
  for (const fp of [jobbFegyver(karakter, session), bal]) {
    const fdef = fp ? lookupFegyver(data.fegyverek, fp.alap) : undefined;
    if (fdef) ki.push(fdef);
  }
  const pajzsHasznált = session.fegyverfogás === 'fegyver_pajzs' || session.aktív_fegyver === PAJZS_ID;
  const pajzsNév = pajzsHasznált ? buildPajzsFegyverNév(karakter) : null;
  const pdef = pajzsNév ? lookupFegyver(data.fegyverek, pajzsNév) : undefined;
  if (pdef) ki.push(pdef);
  return ki;
}

/** Az extrát hordozó, éppen használt felszerelés neve (l. kézbenLévőTárgyak); null, ha egyik sem hordozza. */
export function extraHordozóNév(extraId: string, karakter: Karakter, session: Session, data: GameData): string | null {
  return kézbenLévőTárgyak(karakter, session, data).find(f => f.extrák?.some(e => e.id === extraId))?.név ?? null;
}

/** A nem sebző tárgy extrája a Támadó ablakban akkor releváns, ha passzív, vagy manőverre / tiltás-feloldásra (Belharcos) hat. */
const támadásbanIsReleváns = (def: FegyverExtraDef | undefined): boolean =>
  def?.állapot === 'passzív' || !!def?.hatás?.some(h => h.cél.startsWith('manőver_') || h.cél.startsWith('tiltás:'));

/**
 * Az Extrák popup listája: a sebző fegyver, majd a többi kézben lévő tárgy (bal kéz, pajzs) extrái, id szerint
 * egyedi; ha több tárgy hordozza ugyanazt, mindegyik neve a forrásba kerül. Forrás csak akkor, ha legalább két tárgy
 * ad extrát. `támadóAblak`: a nem sebző tárgyak sebzésre / támadásra ható aktív extrái kimaradnak (nem erre a támadásra hatnak).
 */
export function kézbenLévőExtrák(sebzőDef: FegyverAlap | undefined, karakter: Karakter, session: Session, data: GameData, támadóAblak = false): { id: string; forrás?: string }[] {
  const tárgyak = [...(sebzőDef ? [sebzőDef] : []), ...kézbenLévőTárgyak(karakter, session, data).filter(t => t.név !== sebzőDef?.név)];
  const hordozók = new Map<string, string[]>();
  const adóTárgyak = new Set<string>();
  for (const t of tárgyak) {
    for (const { id } of t.extrák ?? []) {
      if (támadóAblak && t !== sebzőDef && !támadásbanIsReleváns(data.fegyverExtrák?.[id])) continue;
      hordozók.set(id, [...(hordozók.get(id) ?? []), t.név]);
      adóTárgyak.add(t.név);
    }
  }
  return [...hordozók].map(([id, nevek]) => (adóTárgyak.size > 1 ? { id, forrás: nevek.join(', ') } : { id }));
}

/**
 * Az extra `fortély` típusú feltételei teljesülnek-e a karakternél (a fortély "aktivátor": pl. a Manőverfókusz
 * csak a hozzá tartozó `…alkalmas` extrát kapcsolja be, önmagában nem ad bónuszt). A Mesterfegyver fortély
 * fegyverenkénti (a fegyver elemhez kötött), azt itt nem vizsgáljuk. Ismeretlen extra-def / nincs feltétel → true.
 */
function extraFortélyokTeljesülnek(extraId: string, karakter: Karakter, data: GameData): boolean {
  return (data.fegyverExtrák?.[extraId]?.feltétel ?? []).every(f => {
    if (f.típus !== 'fortély') return true;
    const id = String(f.név ?? f.id);
    return id === 'mesterfegyver' || fortélyFok(karakter.fortélyok, id) >= Math.max(1, Number(f.érték ?? 1));
  });
}

/**
 * Egy helyzetfüggő módosító sor `feltétel` STRING-je (`"prefix:érték"`) teljesül-e a jelen manőver-
 * kontextusban. Támogatott prefixek: `fegyver_extra:<id>` (az aktív fegyver VAGY a használt pajzs hordozza-e),
 * `taktika:<id>` / `harci_helyzet:<id>` / `fegyverfogás:<id>` (aktív feltételek), `fegyver_kategória:<kat>`,
 * `fegyver_sebzésjelleg:<jelleg>` (the active weapon's PRIMARY mode `jelleg`, e.g. "vágó-íves"),
 * `cél_páncél_lefedettség:<min>-<max>` (the target's armour coverage %, only when known: the sim; the webapp
 * does not know the opponent → stays manual), `cél_harci_helyzet:<id>` (the target is in that combat situation; sim only).
 * Ismeretlen prefix / nincs feltétel → false (nem auto-matchel, marad kézi).
 */
export function szitFeltételTeljesül(
  feltétel: string | undefined, karakter: Karakter, session: Session, data: GameData, célLefedettség?: number,
  célHelyzetek?: string[],
): boolean {
  if (!feltétel || !feltétel.includes(':')) return false;
  const [prefix, ...rest] = feltétel.split(':');
  const érték = rest.join(':');
  if (prefix === 'cél_harci_helyzet') return célHelyzetek?.includes(helyzetDefId(data, érték)?.név ?? érték) ?? false;
  if (prefix === 'cél_páncél_lefedettség') {
    const [min, max] = érték.split('-').map(Number);
    return célLefedettség != null && célLefedettség >= min && célLefedettség <= max;
  }
  if (prefix === 'fegyver_extra') return extraHordozóNév(érték, karakter, session, data) !== null && extraFortélyokTeljesülnek(érték, karakter, data);
  if (prefix === 'fegyver_kategória') {
    const fp = jobbFegyver(karakter, session);
    const fdef = fp ? lookupFegyver(data.fegyverek, fp.alap) : null;
    return fdef?.kategória === érték;
  }
  if (prefix === 'fegyver_sebzésjelleg') return aktívFegyverInfo(karakter, session, data)?.sebzésMódja === érték;
  if (prefix === 'képzettség_szint') {
    // "<képzKulcs>:<min>-<max>": the skill level inside the closed band (e.g. Felállás földről: Akrobatika / 3).
    const i = érték.lastIndexOf(':');
    const [min, max] = érték.slice(i + 1).split('-').map(Number);
    const szint = képzettségSzint(karakter.képzettségek, érték.slice(0, i));
    return szint >= min && szint <= max;
  }
  // taktika / harci_helyzet / fegyverfogás → az aktív feltétel-kulcsok között.
  return buildAktívFeltételek(session, data).has(feltétel);
}

/**
 * A helyzetfüggő módosító táblák auto-match kezdőállapota: single táblánál a legelső teljesülő
 * feltételes sor indexe (vagy -1 ha nincs), multi táblánál soronkénti teljesülés. A popup ezt
 * használja kezdőértéknek - a felhasználó utána kézzel felülbírálhatja (ki/be).
 */
export function szitModKezdőÁllapot(
  táblák: ModositoTabla[], karakter: Karakter, session: Session, data: GameData, célLefedettség?: number,
  célHelyzetek?: string[],
): { single: Record<string, number>; multi: Record<string, boolean[]> } {
  const single: Record<string, number> = {};
  const multi: Record<string, boolean[]> = {};
  for (const t of táblák) {
    if (t.mód === 'multi') {
      multi[t.kategória] = t.sorok.map(s => szitFeltételTeljesül(s.feltétel, karakter, session, data, célLefedettség, célHelyzetek));
    } else {
      const idx = t.sorok.findIndex(s => szitFeltételTeljesül(s.feltétel, karakter, session, data, célLefedettség, célHelyzetek));
      single[t.kategória] = idx; // -1 ha nincs match
    }
  }
  return { single, multi };
}

/**
 * A Helyzetfüggő módosítók „nem kísérelhető meg" sentinel-értéke (§066_04). A dobó-oldalra áttért
 * modellben ez NEM aritmetikai módosító (különben +99 dobásbónusz biztos sikert adna), hanem jelző:
 * ha a KIVÁLASZTOTT módosító-sor értéke ez, a Manőver az adott körülmények közt nem dobható.
 * Az érték data-driven: `konstansok.yaml` → `manőver.sentinel_nem_kísérelhető` (a hívó adja át).
 */
export function szitModSentinelLehetetlen(
  táblák: ModositoTabla[], szitMods: Record<string, number>, multiMods: Record<string, boolean[]>,
  sentinel: number,
): boolean {
  for (const t of táblák) {
    if (t.mód === 'multi') {
      const flags = multiMods[t.kategória];
      if (flags && t.sorok.some((s, i) => flags[i] && s.érték === sentinel)) return true;
    } else {
      const idx = szitMods[t.kategória];
      if (idx != null && idx >= 0 && t.sorok[idx]?.érték === sentinel) return true;
    }
  }
  return false;
}

/**
 * A KIVÁLASZTOTT sentinel-értékű sor `feltétel`-éből kinyert fegyver-extra id (`fegyver_extra:<id>`),
 * vagy null ha nincs ilyen. A popup ebből oldja fel az extra teljes leírását (miért immunis/letilt).
 */
export function szitModSentinelExtraId(
  táblák: ModositoTabla[], szitMods: Record<string, number>, multiMods: Record<string, boolean[]>,
  sentinel: number,
): string | null {
  const idBőlFeltétel = (f: string | undefined): string | null =>
    f?.startsWith('fegyver_extra:') ? f.slice('fegyver_extra:'.length) : null;
  for (const t of táblák) {
    if (t.mód === 'multi') {
      const flags = multiMods[t.kategória];
      const sor = flags && t.sorok.find((s, i) => flags[i] && s.érték === sentinel);
      if (sor) return idBőlFeltétel(sor.feltétel);
    } else {
      const idx = szitMods[t.kategória];
      if (idx != null && idx >= 0 && t.sorok[idx]?.érték === sentinel) return idBőlFeltétel(t.sorok[idx].feltétel);
    }
  }
  return null;
}

/**
 * A dobó-oldalhoz illő Helyzetfüggő módosító táblák a mód szerint:
 *   - aktív: a manőver aktív-oldali táblái (mód_oldal != 'passzív') + a globális módosítók
 *     (konstansok.yaml → manőver.globális_módosítók, §066_04) + nem-belharcos manővernél a
 *     KM körülmény-módosító (manőver.nem_belharcos_módosítók; belharcosnál a "Belharc körülmények (KM)"
 *     tábla váltja ki),
 *   - passzív: a manőver passzív-oldali táblái (mód_oldal === 'passzív') - pl. fegyver-extrák
 *     a fegyver birtokosát érintik (Lefegyverezhetőbb, Fegyvertörés-immunis).
 */
export function szitTáblákMódszerint(
  helyzetfüggőMódosítók: ModositoTabla[] | undefined, mód: Mód, data: GameData, belharcos: boolean,
): ModositoTabla[] {
  const táblák = helyzetfüggőMódosítók ?? [];
  const mk = data.konstansok.manőver;
  const globálisok = [...(mk.globális_módosítók ?? []), ...(belharcos ? [] : (mk.nem_belharcos_módosítók ?? []))];
  return mód === 'aktív'
    ? [...táblák.filter(t => t.mód_oldal !== 'passzív'), ...globálisok]
    : táblák.filter(t => t.mód_oldal === 'passzív');
}

/** A Helyzetfüggő módosítók aggregált állapota (összeg + sentinel-ágak), egy helyen kiszámolva. */
interface SzitModÁllapot {
  /** A dobáshoz adódó módosító-összeg (a sentinelek NEM adódnak hozzá). */
  összeg: number;
  /** 99 sentinel aktív: a Manőver nem kísérelhető meg (aktív E → biztos rontás). */
  lehetetlen: boolean;
  /** -99 sentinel aktív: a fegyver immunis (passzív E → biztos siker a védőnek). */
  immunis: boolean;
  /** Az immunis extra teljes leírása a katalógusból (miért sikertelen), vagy ''. */
  immunisLeírás: string;
}

/**
 * A kiválasztott Helyzetfüggő módosítók aggregált állapota - a két sentinel detektálása, az
 * összeg (sentinel nélkül) és az immunis-leírás feloldása EGY helyen (a popup korábban 5 inline
 * sorban szórta szét, ismételt argumentumokkal). A sentinel-értékek data-driven (konstansok.yaml).
 */
export function szitModÁllapot(
  táblák: ModositoTabla[], szitMods: Record<string, number>, multiMods: Record<string, boolean[]>, data: GameData,
): SzitModÁllapot {
  const konst = data.konstansok.manőver;
  const lehetetlen = szitModSentinelLehetetlen(táblák, szitMods, multiMods, konst.sentinel_nem_kísérelhető);
  const immunis = szitModSentinelLehetetlen(táblák, szitMods, multiMods, konst.sentinel_immunis);
  const immunisId = immunis ? szitModSentinelExtraId(táblák, szitMods, multiMods, konst.sentinel_immunis) : null;
  return {
    összeg: (lehetetlen || immunis) ? 0 : calcSzitModÖsszeg(táblák, szitMods, multiMods, []),
    lehetetlen,
    immunis,
    immunisLeírás: immunisId ? (data.fegyverExtrák?.[immunisId]?.leírás ?? '') : '',
  };
}

/**
 * Gépi (auto-kiértékelt) követelmény teljesül-e a karakter alapján.
 * Informatív ('egyéb') követelményt NEM lehet gépileg értékelni → null (a játékos dönt).
 * "harci_helyzet": a `kire` (alkalmazó: `session`, célpont: `célSession`) bármely `érték` helyzete aktív
 *   (`nincs`: egyik sem); a session hiányában null (a webapp nem ismeri az ellenfelet: KM dönt).
 * "státusz": a `név` id-jű státusz aktív (`nincs`: nem aktív); a session hiányában null.
 * Fegyver-alapú gépi típusok (aktívFegyver megadva):
 *   - "fegyver_kategória": az aktív fegyver Kategóriája == érték → true, egyébként false;
 *   - "fegyver_sebzéstípus": az aktív fegyver jelleg-szavának kezdőbetűje == érték-betű (V/S/Z) → true
 *     (`bármely_mód`: bármelyik módjáé, nem csak az elsődlegesé).
 * "vagy": bármelyik `feltételek` elem true → true; mind false → false; különben null.
 *   aktívFegyver hiányában (nincs aktív fegyver kiválasztva) e típusok → null (manuális).
 */
export function követelményTeljesül(
  köv: Omit<ManoverKövetelmény, 'erősség'>, karakter: Karakter, data: GameData,
  session?: Session, aktívFegyver?: AktívFegyverInfo | null, célSession?: Session,
): boolean | null {
  if (köv.típus === 'egyéb' || köv.típus === 'kéz') return null; // kéz: weapon-specific, l. használatHiány
  if (köv.típus === 'vagy') {
    const r = (köv.feltételek ?? []).map(f => követelményTeljesül(f, karakter, data, session, aktívFegyver, célSession));
    return r.includes(true) ? true : r.every(x => x === false) ? false : null;
  }
  if (köv.típus === 'harci_helyzet') {
    const s = köv.kire === 'cél' ? célSession : session;
    if (!s) return null;
    const van = (köv.érték as string[]).some(id => s.aktív_helyzetek.includes(helyzetDefId(data, id)?.név ?? id));
    return köv.nincs ? !van : van;
  }
  if (köv.típus === 'státusz') {
    if (!session) return null;
    return aktívStátuszIdk(session.aktív_státuszok).has(köv.név ?? '') !== !!köv.nincs;
  }
  if (köv.típus === 'fegyver_kategória') {
    if (!aktívFegyver) return null;
    return aktívFegyver.kategória === String(köv.érték ?? '');
  }
  if (köv.típus === 'fegyver_sebzéstípus') {
    if (!aktívFegyver) return null;
    // A fegyver elsődleges módjának `jelleg`-je teljes szó (szúró / vágó-egyenes / vágó-íves / zúzó);
    // a kanonikus S/V/Z kód a jelleg KEZDŐBETŰJE (data layer vokabulár, fegyverek_v2.json).
    const betű = String(köv.érték ?? '').toUpperCase();
    const módok = köv.bármely_mód ? aktívFegyver.sebzésMódok : [aktívFegyver.sebzésMódja];
    return módok.some(j => j.toUpperCase().startsWith(betű));
  }
  const küszöb = typeof köv.érték === 'number' ? köv.érték : 0;
  if (köv.típus === 'képzettség') {
    // "Harcmodor" (elem nélkül) = az aktuálisan HASZNÁLT harcmodor; aktív fegyver nélkül manuális.
    if (köv.név === HARCMODOR_ID) {
      if (!aktívFegyver) return null;
      return aktívFegyver.harcmodorSzint >= küszöb;
    }
    const szint = képzettségSzint(karakter.képzettségek, köv.név ?? '');
    return szint >= küszöb;
  }
  if (köv.típus === 'tulajdonság') return karakter.tulajdonságok[köv.név as keyof Karakter['tulajdonságok']] >= küszöb;
  // fortély: a felvett (max) fok
  const fok = fortélyFok(karakter.fortélyok, köv.név ?? '');
  return fok >= küszöb;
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
  return {
    teljesülések, vanNormál: hiányLehet('normál'), vanErős: hiányLehet('erős'), erősHiány, normálHiány,
    kezdőDöntés: erősHiány ? 'erős' : mindZöld ? 'mind' : 'pending',
  };
}

/** Parse fázisok string (e.g. "M,V,E" or "E (M*)") into phase list, PRESERVING the
 *  order of appearance in the string (the `fázisok:` field encodes the intended order).
 *  A `*` marker (conditional phase) is ignored; duplicates removed. */
export function parseFázisok(s: string): ('M' | 'V' | 'E')[] {
  const result: ('M' | 'V' | 'E')[] = [];
  for (const ch of s) {
    if ((ch === 'M' || ch === 'V' || ch === 'E') && !result.includes(ch)) {
      result.push(ch);
    }
  }
  return result;
}

/** Meglepetés: kimarad a Megakasztás (M); Orvtámadás: csak az Ellenpróba (E) marad (md/066_03). */
function könnyítésFázisokra(fázisok: ('M' | 'V' | 'E')[], h: HelyzetKönnyítés): ('M' | 'V' | 'E')[] {
  if (h.orvtámadás) return fázisok.filter(f => f === 'E');
  if (h.meglepetés) return fázisok.filter(f => f !== 'M');
  return fázisok;
}

/**
 * Meglepetés/Orvtámadás könnyítés a fázissorra (§066_03), mindkét oldalon ugyanaz a fázissor:
 *   - Meglepetés: csak a Megakasztás (M) marad ki; a Végrehajtás (V) megmarad (TÉ:+5, az Előny+1 a
 *     helyzet té_dobás hatásaként jön a téHatások-ban),
 *   - Orvtámadás: csak az Ellenpróba (E) marad (M és V is kiesik).
 * Aktív módban a saját harci helyzetekből (session), passzív módban az `ellenem` kézi kapcsolóból
 * (az áldozatot érő helyzetet a session nem tartja nyilván).
 * Passzív + Harcképtelen (`harcképtelen`): csak az Ellenpróba (E) marad.
 */
export function könnyítettFázisok(
  fázisok: ('M' | 'V' | 'E')[], mód: Mód, session: Session, harcképtelen = false,
  ellenem: HelyzetKönnyítés = NINCS_KÖNNYÍTÉS,
): ('M' | 'V' | 'E')[] {
  // Passzív + Harcképtelen (md/081): a Megakasztás auto kudarc (nálam), a Végrehajtás auto siker (az ellenfélé) -
  // mindkettő a manőver sikere felé dől, így csak az Ellenpróba marad.
  if (mód !== 'aktív') return harcképtelen ? fázisok.filter(f => f === 'E') : könnyítésFázisokra(fázisok, ellenem);
  return könnyítésFázisokra(fázisok, helyzetKönnyítés(session));
}

/**
 * A manőver-popup jobb felső fejléc-chipje fázis-tudatos:
 * - passzív mód → 'VÉ' (kézi VÉ-csökkenés könyveléshez);
 * - aktív mód, Megakasztás (M) fázis → 'VÉ' (az ellenfél támad a VÉ-d ellen);
 * - aktív mód, V/E fázis → 'TÉ' (a saját támadó/próba értéked a releváns).
 * Ha nincs aktív fázis (vég/követelmény-lépés), a manőver M-tartalma dönt.
 */
export function fejlécChip(mód: Mód, aktFázis: 'M' | 'V' | 'E' | null, fázisok: ('M' | 'V' | 'E')[], lezárt = false): 'VÉ' | 'TÉ' {
  if (mód !== 'aktív') return 'VÉ';
  if (lezárt) return 'TÉ'; // closed manőver (result shown): the last chip is the TÉ
  if (aktFázis === 'M') return 'VÉ';
  if (aktFázis === null && fázisok.includes('M')) return 'VÉ';
  return 'TÉ';
}

export function calcManőverPont(karakter: Karakter, data: GameData): number {
  const { tsz } = karakter;
  const harcmodorNevek = [...new Set(Object.values(data.konstansok.fegyver_kategória_harcmodor) as string[])];
  const összeg = harcmodorÖsszeg(karakter, harcmodorNevek);
  return evalRule(data.rules, 'manőver_pont', { harcmodor_összeg: összeg, tsz }, data.konstansok);
}

export function getBelharcFok(karakter: Karakter): number {
  return fortélyFok(karakter.fortélyok, 'belharcos');
}

/**
 * Ki a cselekvő az adott fázisban (az ALKALMAZÓ szemszögéből, aktív mód).
 * Default: M → ellenfél (ő akaszt), V/E → én. A manőver `fázis_cselekvő` felülírhatja
 * (pl. Távoltartás M → én).
 */
export function fázisCselekvő(
  fázis: 'M' | 'V' | 'E', cselekvők: Record<string, 'én' | 'ellenfél'> | undefined,
): 'én' | 'ellenfél' {
  const override = cselekvők?.[fázis];
  if (override) return override;
  return fázis === 'M' ? 'ellenfél' : 'én';
}

/**
 * Egy fázis eredménye a MANŐVER szempontjából sikeres-e.
 * A CSELEKVŐ éri-e el a célját: ha a cselekvő = én → találat/elérés (`igen`) a jó;
 * ha a cselekvő = ellenfél (megakaszt) → a hibázása (`nem`) a jó a manővernek.
 */
export function fázisSikeres(eredmény: FázisEredmény, cselekvő: 'én' | 'ellenfél'): boolean {
  if (eredmény === 'pending') return false;
  return cselekvő === 'én' ? eredmény === 'igen' : eredmény === 'nem';
}

/**
 * Phase success FOR THE MANŐVER: actor-based, except the Ellenpróba of an `ellenpróba_bünteti`
 * manőver, where a failed roll does not fail the manőver (it only brings a penalty).
 */
export function manőverFázisSikeres(
  fázis: 'M' | 'V' | 'E', eredmény: FázisEredmény,
  manőver: Pick<ManőverDef, 'ellenpróba_bünteti' | 'fázis_cselekvő' | 'megakasztás_túldobás'>,
): boolean {
  if (manőver.ellenpróba_bünteti && fázis === 'E') return eredmény !== 'pending';
  // Nagy siker (md/066_06): a találó Megakasztás nem zárja le a manővert - az Ellenpróba dönt (+túldobással).
  if (manőver.megakasztás_túldobás && fázis === 'M') return eredmény !== 'pending';
  return fázisSikeres(eredmény, fázisCselekvő(fázis, manőver.fázis_cselekvő));
}

/**
 * Fázis gomb-feliratok a KONKRÉT dobás alapján. A cselekvő (én/ellenfél) + a mód
 * együtt adja, hogy a képernyő előtt ülő dob-e: tényleges = cselekvő XOR (passzív).
 * A `siker`/`kudarc` a MANŐVER-siker felé mutató, ill. attól elvezető dobás-eredmény.
 */
export function getFázisFelirat(
  fázis: 'M' | 'V' | 'E', mód: Mód, cselekvő: 'én' | 'ellenfél',
): { siker: string; kudarc: string } {
  // A képernyő előtt ülő az adott fázisban maga dob-e?
  const énDobok = (cselekvő === 'én') === (mód === 'aktív');
  if (fázis === 'M' && cselekvő === 'ellenfél') {
    // Megakasztó az ellenfél - a manőver-siker = a megakasztás NEM talál.
    return énDobok
      ? { siker: 'Elhibáztam', kudarc: 'Eltaláltam' }
      : { siker: 'Elhibázta', kudarc: 'Eltalált' };
  }
  // Cselekvő = én-típusú akció (V, E, vagy én-Megakasztás mint Távoltartás):
  // a cselekvő találata/elérése a manőver-siker.
  if (fázis === 'E') {
    return énDobok
      ? { siker: 'Elértem', kudarc: 'Nem értem el' }
      : { siker: 'Elérte', kudarc: 'Nem érte el' };
  }
  // M (én-cselekvő, pl. Távoltartás) vagy V - támadás/találat
  return énDobok
    ? { siker: 'Talált', kudarc: 'Nem talált' }
    : { siker: 'Eltalált', kudarc: 'Nem talált' };
}

/**
 * A "Manőver sikeres" boxban megjelenő hatás-sorok: a `hatás`-ból kiszűrjük a
 * kudarc-jellegű ("Sikertelen:" / "Kudarc:") és a feltétel/meta ("Feltétel:") sorokat -
 * ezek a SIKERES kontextusban félrevezetők/feleslegesek (a teljes `hatás` a pickerben látszik).
 * C2 (ponytail: prefix-alapú szűrés).
 */
export function eredményHatás(hatás: string[]): string[] {
  return hatás.filter(s => !/^\s*(sikertelen|kudarc|feltétel)\b/i.test(s));
}

/** Egy követelménysor emberi olvasású címkéje (minden típusra). Képzettség / fortély: a megjelenített név (nem az id). */
export function követelményCimke(köv: ManoverKövetelmény, data: Pick<GameData, 'kepzettsegDefs' | 'fortelySummaries'>): string {
  switch (köv.típus) {
    case 'egyéb': return köv.leírás ?? '';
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

/** Fázis-feliratok a manőver dobás popuphoz. */
export const FÁZIS_FELIRAT: Record<'M' | 'V' | 'E', string> = {
  M: '(M)egakasztás',
  V: '(V)égrehajtás',
  E: '(E)llenpróba',
};

/**
 * Ellenpróba auto-kudarc (aktív mód): a célszám = ellen MA + Nehézség, ahol az ellen MA >= 0
 * (HM/10 ↑), a KM [-5;+5] módosítója pedig a dobás előtt dől el. Ha a dobás végső értéke
 * (Manőver Alap + módosítók + k10) a Nehézséget sem éri el, a célszám semmiképp nem teljesül.
 */
/**
 * Az Ellenpróba célszám-többlete (md/066_06 Nagy siker): ha a manőver `megakasztás_túldobás`-t ad és a
 * Megakasztás (ellenfél-cselekvő) TALÁLT, az Ellenpróba csak ennyi túldobással sikeres. Egyébként 0.
 */
export function ellenpróbaTöbblet(
  manőver: Pick<ManőverDef, 'megakasztás_túldobás' | 'fázis_cselekvő'>,
  fázisok: ('M' | 'V' | 'E')[], eredmények: FázisEredmény[],
): number {
  const i = fázisok.indexOf('M');
  if (!manőver.megakasztás_túldobás || i < 0 || fázisCselekvő('M', manőver.fázis_cselekvő) !== 'ellenfél') return 0;
  return eredmények[i] === 'igen' ? manőver.megakasztás_túldobás : 0;   // 'igen' = a megakasztó talált
}

export function ellenpróbaBiztosKudarc(dobásVégső: number, nehézség: number): boolean {
  return dobásVégső < nehézség;
}

/**
 * A sikertelen manőver VÉ-csökkentése a célon (md/066_04): ha a manőver DEFINÍCIÓJÁBAN van Végrehajtás (V)
 * fázis, fix `sikertelen_manőver_vé_csökkentés` (1), egyébként 0. Nincs k20P, fegyverviszony, szorzó; bármelyik fázis buktatta.
 * Kivétel: `nincs_vé_csökkentés` (Forgószél) → 0.
 */
export function sikertelenManőverVéCsökkentés(manőver: Pick<ManőverDef, 'fázisok' | 'nincs_vé_csökkentés'>, mk: Pick<GameData['konstansok']['manőver'], 'sikertelen_manőver_vé_csökkentés'>): number {
  if (manőver.nincs_vé_csökkentés) return 0;
  return parseFázisok(manőver.fázisok).includes('V') ? mk.sikertelen_manőver_vé_csökkentés : 0;
}

/** The applier's Ellenpróba E/H sources: Normál requirement miss + the own `manőver_ellenpróba` sources (popup + sim). */
export function manőverEllenpróbaForrások(döntés: KövetelményDöntés, hatások: DobásHatás[], mk: GameData['konstansok']['manőver']): DobásHatás[] {
  return [
    ...(döntés === 'normál'
      ? [{ forrás: 'Követelmény hiány (Normál)', cél: 'manőver_ellenpróba' as const, operátor: 'hátrány' as const, érték: mk.ellenpróba_normál_hiány_eh }]
      : []),
    ...hatások,
  ];
}

/**
 * One side's Ellenpróba modifier (md/066_04): MP + Belharcos fok × szorzó (belharcos manővernél) + helyzetfüggő.
 * The applier adds it to its roll (Manőver Alap + k10), the defender to the Célszám (its Manőver Alap + Nehézség).
 */
export function manőverEllenpróbaMódosító(
  mp: number, belharcFok: number, szitModÖsszeg: number, belharcos: boolean, mk: GameData['konstansok']['manőver'],
): number {
  return mp + (belharcos ? belharcFok * mk.belharc_fok_szorzó : 0) + szitModÖsszeg;
}

/** Spendable MP (md/066_02): the remaining pool, max 4 (applier) / 2 (defender); 0 for a Meglepett / Orvtámadott victim. */
export function manőverMaxMP(
  karakter: Karakter, session: Session, data: GameData, mód: Mód, nincsEllenMP = false,
): number {
  const mk = data.konstansok.manőver;
  const akt = Math.max(0, calcManőverPont(karakter, data) - session.manőver_pont_használt);
  return mód === 'aktív' ? Math.min(akt, mk.max_mp_támadó) : nincsEllenMP ? 0 : Math.min(akt, mk.max_mp_védő);
}

export type ManőverVégeredmény = 'folyamatban' | 'sikeres' | 'sikertelen';

/** The manőver's outcome from the phase results (md/066_03: every needed phase succeeds). */
export function manőverVégeredmény(
  manőver: Pick<ManőverDef, 'ellenpróba_bünteti' | 'fázis_cselekvő' | 'megakasztás_túldobás'>,
  fázisok: ('M' | 'V' | 'E')[], eredmények: FázisEredmény[], o: { immunis: boolean; követelményDöntés: KövetelményDöntés; vanKövetelmény: boolean },
): ManőverVégeredmény {
  const sikeres = (i: number, e: FázisEredmény) => manőverFázisSikeres(fázisok[i], e, manőver);
  if (o.immunis || o.követelményDöntés === 'erős') return 'sikertelen';
  if (o.vanKövetelmény && o.követelményDöntés === 'pending') return 'folyamatban';
  if (eredmények.some((e, i) => e !== 'pending' && !sikeres(i, e))) return 'sikertelen';
  if (eredmények.includes('pending')) return 'folyamatban';
  return 'sikeres';
}

/**
 * The harci helyzet changes of a successful manőver's `gépi_hatás` on one side (`kire`: the applier `alkalmazó` or the
 * target `cél`): the new `aktív_helyzetek` + the changes as "+ név" / "- név". Same for the popup button and the sim.
 */
export function gépiHelyzetVáltozás(
  hatások: ManoverGépiHatás[], kire: 'alkalmazó' | 'cél', helyzetek: string[],
): { helyzetek: string[]; változás: string[] } {
  let új = helyzetek;
  const változás: string[] = [];
  for (const h of hatások) {
    if (h.kire !== kire || (h.típus !== 'helyzet_be' && h.típus !== 'helyzet_ki')) continue;
    const név = String(h.érték);
    if (h.típus === 'helyzet_be' && !új.includes(név)) { új = [...új, név]; változás.push(`+ ${név}`); }
    if (h.típus === 'helyzet_ki' && új.includes(név)) { új = új.filter(n => n !== név); változás.push(`- ${név}`); }
  }
  return { helyzetek: új, változás };
}
