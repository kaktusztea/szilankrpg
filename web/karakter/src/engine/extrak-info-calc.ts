/**
 * Fegyver-extrák (`fegyver_extrak.json`) futásidejű állapot-kiértékelése az „Extrák" gombhoz.
 *
 * Az egységes effekt-modell (engine_spec §42) 2. fázisának megjelenítő szelete: az `extrak.yaml`
 * feltétel→hatás bejegyzéseit listázza és jelzi, melyik AKTÍV a jelen harci kontextusban. A
 * numerikus effekt-alkalmazás (a hatás tényleges beszámítása a TÉ/VÉ/SP/SFÉ-be, §42.3 precedencia)
 * a 3. fázis - ez a modul CSAK állapotot állapít meg + olvasható összefoglalót ad.
 *
 * A feltétel-típusok két csoportba esnek:
 *  - KIÉRTÉKELHETŐ a jelen contextből: harci_helyzet, taktika, fortély, státusz, aktor, forgatás,
 *    cél_páncél (ha a hívó megadta a választott páncélosztályt), cella (távharc, ha a hívó megadta),
 *    cél_felszereles (ha a hívó megadta a cél pajzsát).
 *  - KM-DÖNTÉSES / narratív: narratív, manőver_állapot,
 *    ellenfél_fegyver_sebzésjelleg + minden `szöveges` mód → a KM/játékos dönt, nem auto.
 */

import type { ExtraFeltétel, ExtraHatás, FegyverExtraDef } from './data-types';

export type ExtraStátusz = 'aktív' | 'inaktív' | 'km';

interface ExtraInfoTétel {
  id: string;
  név: string;
  leírás: string;
  státusz: ExtraStátusz;
  /** Ember-olvasható hatás-összefoglaló (pl. "SP +3", "VÉ:0", "SFÉ ×2", "manőver: letilt"). */
  hatásSzöveg: string;
  /** A hordozó tárgy neve, ha több tárgy van kézben (pl. "Hárító: Alkarvédő"). */
  forrás?: string;
}

export type CélPajzs = 'nincs' | 'kis' | 'közepes' | 'nagy';

/** A jelen harci kontextus, amiből az auto-kiértékelhető feltételek eldőlnek. */
export interface ExtraKontextus {
  /** Aktív feltétel-kulcsok Set-je (`harci_helyzet:id`, `taktika:id`, `fegyver_kategória:id`, …). */
  aktívFeltételek: Set<string>;
  /** Karakter fortélyai (név → fok) - a `fortély` típusú feltételhez. */
  fortélyFokok: Map<string, number>;
  /** Aktív státusz-nevek - a `státusz` típusú feltételhez (a session tier-t nem tárol). */
  aktívStátuszok: Set<string>;
  /** Mesterfegyver foka AZ ADOTT fegyverre (a fortély elemhez kötött) - a `fortély: mesterfegyver` feltételhez. */
  fegyverMfFok?: number;
  /** Az aktív fegyvermód aktora (pl. "vágóél-íves-rövid") - az `aktor` típusú feltételhez. */
  aktorNév?: string;
  /** Az aktív mód forgatása ("egykezes"/"kétkezes") - a `forgatás` típusú feltételhez. */
  forgatás?: string;
  /** A durva cél-páncél kategória, ha a hívó (Sebzés popup) már választott: "vérttelen"|"páncélos". */
  célPáncélKategória?: 'vérttelen' | 'páncélos';
  /** A cél pajzsa, ha a hívó ismeri (Támadó dobás, sim) - a `cél_felszereles` feltételhez és a `cél_pajzs:<méret>` al-feltételhez. */
  célPajzs?: CélPajzs;
  /** A Támadó dobás k20 eredménye, ha a hívó ismeri (sim) - a `támadó_k20` feltételhez. */
  támadóK20?: number;
  /** Távharc: a célpont Cellája (távolság / Osztó ↑, md/072_01) - a `cella` típusú feltételhez. */
  cella?: number;
  /** Az aktív manőver id-je (`session.aktív_manőver`) - a hatás `feltétel: "manőver:<id>"` al-feltételéhez. */
  aktívManőver?: string;
  /** A Manőver ablak módja (aktív = én hajtom végre, passzív = ellenem irányul) - a `manőver_állapot` feltételhez. */
  manőverÁllapot?: 'aktív' | 'passzív';
  /** `konstansok.manőver.sentinel_nem_kísérelhető`: ilyen értékű manőver-hatás nem bónusz, hanem „nem kísérelhető meg" jelző. */
  sentinelNemKísérelhető?: number;
}

/** `undefined` while the caller does not know the value the feltétel asks about. */
const haIsmert = <T>(érték: T | undefined, teljesül: (érték: T) => boolean): boolean | undefined =>
  (érték === undefined ? undefined : teljesül(érték));

/** `név` = fortély, `érték` = minimum fok (default 1). Mesterfegyver: only the grade on THIS weapon counts. */
function fortélyFeltétel(f: ExtraFeltétel, ctx: ExtraKontextus): boolean | undefined {
  const név = String(f.név ?? f.id);
  const minFok = Math.max(1, Number(f.érték ?? 1));
  if (név === 'mesterfegyver') return haIsmert(ctx.fegyverMfFok, fok => fok >= minFok);
  return (ctx.fortélyFokok.get(név) ?? 0) >= minFok;
}

/** The feltétel types that can be decided from the context; every other one (narratív, ellenfél_fegyver_sebzésjelleg) is up to the KM. */
const FELTÉTEL_TÍPUSOK: Partial<Record<string, (f: ExtraFeltétel, ctx: ExtraKontextus) => boolean | undefined>> = {
  harci_helyzet: (f, ctx) => ctx.aktívFeltételek.has(`harci_helyzet:${f.id ?? f.érték}`),
  taktika: (f, ctx) => ctx.aktívFeltételek.has(`taktika:${f.id ?? f.érték}`),
  fortély: fortélyFeltétel,
  státusz: (f, ctx) => ctx.aktívStátuszok.has(String(f.név ?? f.érték)),
  // Részleges egyezés: az aktor-token szerepel-e az aktív mód aktor-nevében (pl. "pengehegy").
  aktor: (f, ctx) => !!ctx.aktorNév?.includes(String(f.érték)),
  forgatás: (f, ctx) => ctx.forgatás === String(f.érték),
  cél_páncél: (f, ctx) => haIsmert(ctx.célPáncélKategória, x => x === String(f.érték)),
  cella: (f, ctx) => haIsmert(ctx.cella, x => x <= Number(f.érték)),
  cél_felszereles: (_f, ctx) => haIsmert(ctx.célPajzs, x => x !== 'nincs'),
  támadó_k20: (f, ctx) => haIsmert(ctx.támadóK20, x => x >= Number(f.érték)),
};

/**
 * Egyetlen feltétel logikai kiértékelése: teljesül (true) / nem (false) / nem auto-eldönthető
 * (undefined = KM-döntés). Az oldaliságot (aktív/passzív) a rekord-szintű `állapot` + `állapotIllik` kezeli.
 */
export function extraFeltételTeljesül(f: ExtraFeltétel, ctx: ExtraKontextus): boolean | undefined {
  return FELTÉTEL_TÍPUSOK[f.típus]?.(f, ctx);
}

/**
 * Az extra OLDALISÁGÁNAK (rekord-szintű `állapot`) illeszkedése a Manőver ablak módjához.
 * - Manőver-kontextusban (ctx.manőverÁllapot megadva): az extra csak akkor releváns, ha az
 *   állapota egyezik a móddal (aktív = én hajtom végre / passzív = ellenem-a fegyverem ELLEN).
 * - Nincs manőver-kontextus (pl. Támadó/Sebzés popup): az állapot nem szűr (undefined = nem dönt).
 * (A régi `manőver_állapot` FELTÉTELT váltotta ki - 2026-10-26.)
 */
export function állapotIllik(def: FegyverExtraDef, ctx: ExtraKontextus): boolean | undefined {
  if (!def.állapot) return undefined;        // nincs oldaliság → nem szűr
  if (ctx.manőverÁllapot == null) return undefined;  // nem manőver-context → nem szűr
  return def.állapot === ctx.manőverÁllapot;
}

/** Egyetlen feltétel kiértékelése státuszként (aktív/inaktív/KM). */
function feltételStátusz(f: ExtraFeltétel, ctx: ExtraKontextus): ExtraStátusz {
  const teljesül = extraFeltételTeljesül(f, ctx);
  if (teljesül === undefined) return 'km';
  return teljesül ? 'aktív' : 'inaktív';
}

/** Több feltétel (ÉS-kapcsolat) aggregált státusza. */
function feltételekStátusz(feltételek: ExtraFeltétel[] | undefined, ctx: ExtraKontextus): ExtraStátusz {
  if (!feltételek?.length) return 'aktív'; // feltétel nélküli extra = mindig érvényes
  const részek = feltételek.map(f => feltételStátusz(f, ctx));
  if (részek.some(r => r === 'inaktív')) return 'inaktív'; // egy hamis ÉS-tag → az egész inaktív
  if (részek.some(r => r === 'km')) return 'km';           // nincs hamis, de van bizonytalan → KM
  return 'aktív';
}

/** Van-e a hatások közt az aktív manőverre illeszkedő `feltétel: "manőver:<id>"` al-feltétel? */
function manőverreIllik(def: FegyverExtraDef, aktívManőver: string | undefined): boolean {
  if (!aktívManőver) return false;
  const kulcs = `manőver:${aktívManőver}`;
  return !!def.hatás?.some(h => h.feltétel === kulcs);
}

/** Alcél → felirat-előtag (a cél al-komponense, pl. a pajzs VÉ-része). Ismeretlen alcél: zárójelben a nyers érték. */
// shortcut: a felszerelés-komponensek fix készlete (extrak.schema.yaml alcel_felszereles_enum); újnál ide is felveendő.
const ALCÉL_ELŐTAG: Record<string, string> = { 'felszerelés:fegyver': 'Fegyver-', 'felszerelés:pajzs': 'Pajzs-', 'felszerelés:páncél': 'Páncél-' };

/** Egyetlen hatás olvasható összefoglalója (numerikus alkalmazás nélkül). */
function hatásSzöveg(h: ExtraHatás, sentinel?: number): string {
  // Al-feltétel az ellenfél helyzetére (KM-döntés): a felirat megnevezi, mikor él a hatás.
  const ellenfél = h.feltétel?.startsWith('ellenfél_harci_helyzet:')
    ? ` (ha az ellenfél: ${h.feltétel.split(':')[1].replace(/_/g, ' ')})` : '';
  const pajzs = h.feltétel?.startsWith('cél_pajzs:') ? ` (${olvashatóId(h.feltétel.split(':')[1])} Pajzs)` : '';
  // Manőver al-feltétel: a felirat ELŐTAGként megnevezi, MELYIK manőverre szól a hatás
  // (pl. "Precíz támadás: manőver_ellenpróba +2") - különben csak a leírásból derülne ki.
  const manőver = h.feltétel?.startsWith('manőver:')
    ? `${olvashatóId(h.feltétel.split(':')[1])}: ` : '';
  const alap = h.mód === 'flat' && sentinel != null && h.érték === sentinel ? 'nem kísérelhető meg' : hatásAlapSzöveg(h);
  return manőver + alap + ellenfél + pajzs;
}

/** id-token → olvasható felirat: aláhúzás→szóköz, első betű nagy (pl. "precíz_támadás" → "Precíz támadás"). */
function olvashatóId(id: string): string {
  const szöveg = id.replace(/_/g, ' ');
  return szöveg.charAt(0).toUpperCase() + szöveg.slice(1);
}

function célSzöveg({ cél, alcél }: ExtraHatás): string {
  if (!alcél) return cél;
  const előtag = ALCÉL_ELŐTAG[alcél];
  return előtag ? `${előtag}${cél}` : `${cél} (${alcél})`;
}

function hatásAlapSzöveg(h: ExtraHatás): string {
  if (h.mód === 'letilt' && h.cél.startsWith('tiltás:')) return `Feloldva: ${h.cél.slice('tiltás:'.length).replace(/_/g, ' ')}`;
  const cél = célSzöveg(h);
  switch (h.mód) {
    case 'flat': return `${cél} ${(h.érték ?? 0) >= 0 ? '+' : ''}${h.érték}`;
    case 'szorzó': return `${cél} ×${h.érték}`;
    case 'override': return `${cél}:${h.érték}`;
    case 'scaled': return `${cél} +arányos`;
    case 'max_limit': return `${cél} ≤ ${h.érték}`;
    case 'min_limit': return `${cél} ≥ ${h.érték}`;
    case 'letilt': return `${cél}: letilt`;
    case 'szöveges': return `${cél} (KM)`;
    default: return `${cél} ${h.mód}`;
  }
}

/** Egy extra hatásainak összevont szövege. */
function hatásokSzöveg(hatások: ExtraHatás[] | undefined, sentinel?: number): string {
  if (!hatások?.length) return '';
  return hatások.map(h => hatásSzöveg(h, sentinel)).join(', ');
}

function extraStátusz(def: FegyverExtraDef, ctx: ExtraKontextus): ExtraStátusz {
  // Oldaliság: ha a Manőver ablak módja NEM egyezik az extra állapotával → inaktív (nem rá/általa hat).
  if (állapotIllik(def, ctx) === false) return 'inaktív';
  // Tisztán `szöveges` hatású extra (pl. beakadas_kockazat, onsebzes_kockazat_nagy) → mindig KM-döntés.
  if (def.hatás?.length && def.hatás.every(h => h.mód === 'szöveges')) return 'km';
  return feltételekStátusz(def.feltétel, ctx);
}

/**
 * Az aktív fegyver extráit info-tételekké alakítja, státusz-jelzéssel (aktív/inaktív/KM).
 * Pure - a megjelenítő komponens csak rendereli az eredményt.
 */
export function extrakInfoTételek(
  fegyverExtrák: { id: string; forrás?: string }[] | undefined,
  extraDefs: Record<string, FegyverExtraDef> | undefined,
  ctx: ExtraKontextus,
  csakManőver = false,
): ExtraInfoTétel[] {
  if (!fegyverExtrák?.length || !extraDefs) return [];
  const ki: ExtraInfoTétel[] = [];
  for (const { id, forrás } of fegyverExtrák) {
    const def = extraDefs[id];
    if (!def) continue;
    // Az aktív manőverhez kapcsolt extra (hatás-al-feltétel: "manőver:<aktív>") → a manőver-állapot
    // teljesültnek vehető, az extra a manőver alatt aktív.
    const manőverReleváns = manőverreIllik(def, ctx.aktívManőver);
    // Manőver ablak: CSAK az épp választott manőverre ható extrák (a `hatás.feltétel: "manőver:<id>"`
    // al-feltétel alapján). A többi dobás-ablak (Támadó/Sebzés/Célzó) a teljes listát mutatja.
    if (csakManőver && !manőverReleváns) continue;
    const státusz = extraStátusz(def, ctx);
    ki.push({
      id: def.id,
      név: def.név,
      leírás: (def.leírás ?? '').trim(),
      státusz,
      hatásSzöveg: hatásokSzöveg(def.hatás, ctx.sentinelNemKísérelhető),
      ...(forrás ? { forrás } : {}),
    });
  }
  return ki;
}
