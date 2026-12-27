import { alapSession, fegyverHivatkozásHiba } from '../engine/fegyver-id';
import { readFileSync } from 'fs';
import { dirname, resolve } from 'path';
import type { GameData } from '../engine/data-loader';
import type { Karakter } from '../engine/types';
import { validateKarakter, validateKarakterData } from '../engine/validate';
import { akadályÁllapot } from '../engine/felszereles';
import { harcFejlécÉrtékek } from './harc-cache';
import { buildRubrikák, calcSérültFok } from '../engine/harc/ep-logic';
import type { DobásHatás } from '../engine/harc/combat-roll-info';
import { autoStátuszSession } from '../engine/statusz';
import { calcManőverPont } from '../engine/harc/manover';
import { SimHiba } from './kocka';
import { automatikusStátuszId } from '../engine/lookup';

/** A participant: a working copy of a karakter (its `session` is the live state) + its place in the scene. */
export interface Harcos {
  id: string;
  /** Side / team index: same side = allies. */
  oldal: number;
  /** Free-form position (map coordinates, "front row", ...) - the sim does not interpret it yet. */
  pozíció?: unknown;
  karakter: Karakter;
  /** Meghalt (haldoklás közbeni seb / elrontott haldoklás-próba). */
  halott?: boolean;
  /** Haldoklóként stabilizálva: nem kell haldoklás-próba, de minden további seb megöli (md/061_03). */
  stabilizált?: boolean;
  /** NJK kind (md/066_02 "NJK Manőver Pontok"): `átlag` has 0 MP; the others (and a JK) the karakter's own MP. */
  njk?: NjkFajta;
  /** Free text from the team file ("parancsnok", "íjász") - for reports and agents, the sim does not interpret it. */
  szerep?: string;
}

export type NjkFajta = '' | 'átlag' | 'erős' | 'kalandozó' | 'őrszem';
const NJK_FAJTÁK: readonly string[] = ['', 'átlag', 'erős', 'kalandozó', 'őrszem'];

/** The running combat round (sim/harc.ts). */
export interface HarcÁllapot {
  /** KÉ order of the round, highest first; `egyidejű`: same total as the previous one (md/064_02_01). */
  sorrend: { id: string; ké: number; egyidejű?: boolean }[];
  /** Remaining attacks in resolution order (md/063_01: everyone's 1st, then 2nd, ...); `bónusz`: Kaszabolás. */
  sor: { ki: string; index: number; bónusz?: boolean; táv?: boolean }[];
  /** Kaszabolás bonus attacks used this round. */
  bónuszHasznált: Record<string, number>;
  /** Fáradás-VÉ lost in this / the previous round (Harcos elme 3. fok). */
  körVeszteség: Record<string, number>;
  előzőKörVeszteség: Record<string, number>;
  /** Open Roham exchanges (`lejárat: első_csere`): attacker → target, closed by the target's counter-attack or kör_vége. */
  csere: Record<string, string>;
  /** Round of the last reloading shot (nyílpuska, md/075): the next round is spent reloading. Kept across rounds. */
  újratöltés?: Record<string, number>;
  /** Shots since the last reload of a magazine nyílpuska (`tár`). Kept across rounds. */
  tárLövés?: Record<string, number>;
  /** Melee attackers per target in this / the previous round (automatic Közrefogás, sim/harc.ts `közrefogott`). */
  támadók?: Record<string, string[]>;
  előzőTámadók?: Record<string, string[]>;
  /** Who has been in a melee exchange (attacker or target) this fight, kept across rounds; a successful Kibontakozás takes
   *  the disengaging one off. A `nekifutás` taktika (Roham, Öngyilkos roham: min 5-10 m run-up, md/065_02) is refused for them. */
  közelharcban?: string[];
  /** `per_küzdelem` taktika declarations so far (harcos → taktika név → count), kept across rounds (sim/harc.ts taktikaKorlát). */
  küzdelemTaktikák?: Record<string, Record<string, number>>;
  /** `per_küzdelem` taktikák already counted and still carried over (not re-declared by a `beállít` since): not counted again. */
  küzdelemFüggő?: Record<string, string[]>;
  /** Kiváró harcosok' wounds at the kezdeményezés (JSON of session.sebzések): its TÉ +3 is lost once they change. */
  kiváróSeb?: Record<string, string>;
  /** Who used a manőver this round (md/066_03: max 1 / round). */
  manőverHasznált?: string[];
  /** The manőver in progress (one `manőver_fázis` step per phase; nothing else may happen meanwhile). */
  manőver?: ManőverFolyamat;
}

/** A manőver between its phases (sim/manover.ts). */
export interface ManőverFolyamat {
  ki: string;
  cél: string;
  manőver: string;
  fázisok: ('M' | 'V' | 'E')[];
  eredmények: ('pending' | 'igen' | 'nem')[];
  /** Spent MP: applier (max 4) / defender (max 2) - committed before the rolls (md/066_02). */
  mp: number;
  ellenMp: number;
  /** Helyzetfüggő módosító sums (applier: on its roll, defender: on the Célszám) + the sentinels. */
  szitMod: { aktív: number; passzív: number; lehetetlen: boolean };
  követelményDöntés: 'mind' | 'normál';
  /** A `sebzés` manőver's Végrehajtás hit: the weapon mode and the roll (túldobás, k20 Előny on the Sebzésdobás). */
  végrehajtás?: { mód: number; támadóÉrték: number; vé: number; k20: number };
}

/** A fight that has no round yet. */
export const ÜRES_HARC: HarcÁllapot = { sorrend: [], sor: [], bónuszHasznált: {}, körVeszteség: {}, előzőKörVeszteség: {}, csere: {} };

/** The whole scene state. */
export interface Világ {
  seed: number;
  kör: number;
  /** Big picture: what is going on (free text for the tester). */
  leírás?: string;
  /** md/150 szituáció id (file name without .md), if the scene plays one. */
  szituáció?: string;
  /** Environment: free-form (light, ground, weather...) - the sim does not interpret it yet. */
  környezet: Record<string, unknown>;
  harcosok: Harcos[];
  harc?: HarcÁllapot;
}

/** One changed field of a step's journal entry. */
export interface Változás {
  harcos?: string;
  mező: string;
  előtte: unknown;
  utána: unknown;
  /** Why, when not the step itself (e.g. "auto: fizikai" - an automatic státusz source). */
  ok?: string;
}

/**
 * scenario.json: a Világ, where a harcos `karakter` may also be a path (resolved by the caller, e.g. the CLI) and
 * `módosít` changes that template per harcos: `{ "mező.útvonal": érték }` like the `beállít` step (existing fields only),
 * e.g. `{"tulajdonságok.erő": 5, "fegyverek.0.név": "Kard, rövid"}` - so one karakter file gives a mixed team.
 */
export type Forgatókönyv = Omit<Világ, 'harcosok' | 'harc'> & {
  harcosok: (Omit<Harcos, 'karakter'> & { karakter: Karakter | string; módosít?: Record<string, unknown> })[];
};

/** A team file (`*.csapat.json`, data/schemas/csapat.yaml): full karakters with their role and NJK kind. */
export interface Csapat {
  schema_version: 1;
  név: string;
  leírás?: string;
  /** The text request the team was generated from (traceability). */
  kérés?: string;
  tagok: { id: string; szerep?: string; njk?: NjkFajta; karakter: Karakter | string }[];
}

const CSAPAT_KULCSOK = new Set(['schema_version', 'név', 'leírás', 'kérés', 'tagok']);
const TAG_KULCSOK = new Set(['id', 'szerep', 'njk', 'karakter']);

/** A team file's members as harcosok of `oldal` (trust boundary: AI-generated files); karakter paths relative to the file. */
function csapatHarcosok(út: string, oldal: number): Forgatókönyv['harcosok'] {
  const cs = JSON.parse(readFileSync(út, 'utf-8')) as Csapat;
  const hiba = (m: string) => new SimHiba(`csapat ${út}: ${m}`);
  if (cs?.schema_version !== 1) throw hiba('schema_version: 1 kell');
  const rossz = Object.keys(cs).filter(k => !CSAPAT_KULCSOK.has(k));
  if (rossz.length) throw hiba(`ismeretlen mező: ${rossz.join(', ')}`);
  if (typeof cs.név !== 'string' || !Array.isArray(cs.tagok) || !cs.tagok.length) throw hiba('név (szöveg) és nem üres tagok tömb kell');
  return cs.tagok.map(t => {
    const r = Object.keys(t ?? {}).filter(k => !TAG_KULCSOK.has(k));
    if (r.length) throw hiba(`${t?.id}: ismeretlen mező: ${r.join(', ')}`);
    if (typeof t.id !== 'string' || !t.id) throw hiba('tag id: nem üres szöveg kell');
    if (t.njk !== undefined && !NJK_FAJTÁK.includes(t.njk)) throw hiba(`${t.id}: njk: ${NJK_FAJTÁK.map(x => `"${x}"`).join(' / ')}`);
    if (t.karakter === null || (typeof t.karakter !== 'object' && typeof t.karakter !== 'string')) throw hiba(`${t.id}: karakter: objektum vagy útvonal kell`);
    const karakter = typeof t.karakter === 'string' ? JSON.parse(readFileSync(resolve(dirname(út), t.karakter), 'utf-8')) as Karakter : t.karakter;
    return { id: t.id, oldal, ...(t.szerep ? { szerep: t.szerep } : {}), ...(t.njk ? { njk: t.njk } : {}), karakter };
  });
}

/** Set an existing field by a dot path (array indexes too); returns the old value. Never adds a field (typo guard). */
export function mezőÍr(gyökér: object, mező: string, érték: unknown): unknown {
  const út = mező.split('.');
  let szülő = gyökér as Record<string, unknown>;
  for (const kulcs of út.slice(0, -1)) {
    const köv = szülő[kulcs];
    if (!köv || typeof köv !== 'object') throw new SimHiba(`nincs ilyen mező: "${mező}"`);
    szülő = köv as Record<string, unknown>;
  }
  const utolsó = út[út.length - 1];
  if (!(utolsó in szülő)) throw new SimHiba(`nincs ilyen mező: "${mező}" (új mezőt nem vesz fel)`);
  const előtte = szülő[utolsó];
  szülő[utolsó] = structuredClone(érték);
  return előtte;
}

/** Check a resolved scenario (trust boundary: files written by testers / AIs) and return its starting Világ. */
export function kezdőVilág(f: Forgatókönyv, data: GameData): Világ {
  if (!Number.isInteger(f.seed)) throw new SimHiba('seed: egész szám kell');
  const idk = new Set<string>();
  const harcosok = f.harcosok.map(({ módosít, ...h }) => {
    if (!h.id || idk.has(h.id)) throw new SimHiba(`harcos id hiányzik vagy ismétlődik: "${h.id}"`);
    idk.add(h.id);
    if (typeof h.karakter === 'string') throw new SimHiba(`${h.id}: a karakter útvonal nincs feloldva (${h.karakter})`);
    if (h.njk !== undefined && !NJK_FAJTÁK.includes(h.njk)) throw new SimHiba(`${h.id}: njk: ${NJK_FAJTÁK.map(x => `"${x}"`).join(' / ')}`);
    // A hand-written karakter may leave out session fields; the template changes come before the checks.
    const k = structuredClone(h.karakter);
    k.session = { ...alapSession(k.fegyverek ?? []), ...k.session };
    // Optional karakter field: present (as "none") so a scenario's `módosít` can set it.
    k.lény_regeneráció ??= { vé_teljes: false, ép: 0 };
    // Optional too (missing = not travelling, no Akadály): present so `módosít` can set it.
    if (k.felszerelés) k.felszerelés.úton ??= false;
    for (const [mező, érték] of Object.entries(módosít ?? {})) {
      try { mezőÍr(k, mező, érték); } catch (e) { throw new SimHiba(`${h.id}: módosít: ${(e as Error).message}`); }
    }
    const v = validateKarakter(k);
    if (!v.valid) throw new SimHiba(`${h.id}: érvénytelen karakter: ${v.missing.join(', ')}`);
    const adatHiba = validateKarakterData(k, data)
      ?? fegyverHivatkozásHiba(k, 'aktív_fegyver') ?? fegyverHivatkozásHiba(k, 'aktív_fegyver_bal') ?? fegyverHivatkozásHiba(k, 'aktív_távfegyver');
    if (adatHiba) throw new SimHiba(`${h.id}: ${adatHiba}`);
    if (h.njk === 'átlag') k.session.manőver_pont_használt = calcManőverPont(k, data);
    // ... and applies the automatic státuszok (mount effect).
    return { ...h, karakter: autoStátuszok(k, data).karakter };
  });
  return { seed: f.seed, kör: f.kör ?? 0, leírás: f.leírás, szituáció: f.szituáció, környezet: f.környezet ?? {}, harcosok };
}

export function harcos(v: Világ, id: string): Harcos {
  const h = v.harcosok.find(x => x.id === id);
  if (!h) throw new SimHiba(`ismeretlen harcos: "${id}"`);
  return h;
}

/**
 * Scenario file → starting world; a string `karakter` is a path relative to the scenario file. `csapatok`:
 * `[{ oldal, fájl }]` team files (added after `harcosok`). A team file itself is also accepted (its members on side 0).
 */
export function forgatókönyvFájl(út: string, data: GameData): Világ {
  const olvas = (p: string): unknown => JSON.parse(readFileSync(p, 'utf-8'));
  const nyers = olvas(út) as Forgatókönyv & { csapatok?: { oldal: number; fájl: string }[]; tagok?: unknown };
  const f = nyers.tagok ? { seed: 1, kör: 0, környezet: {}, harcosok: csapatHarcosok(út, 0) } as Forgatókönyv : nyers;
  if (f.harcosok !== undefined && !Array.isArray(f.harcosok)) throw new SimHiba('forgatókönyv: harcosok tömb kell');
  if (nyers.csapatok !== undefined && !Array.isArray(nyers.csapatok)) throw new SimHiba('forgatókönyv: csapatok tömb kell');
  const csapatból = (nyers.tagok ? [] : nyers.csapatok ?? []).flatMap(c => {
    if (!Number.isInteger(c?.oldal) || typeof c?.fájl !== 'string') throw new SimHiba('csapatok: { oldal: egész, fájl: útvonal } kell');
    return csapatHarcosok(resolve(dirname(út), c.fájl), c.oldal);
  });
  const harcosok = [...(f.harcosok ?? []).map(h => (typeof h.karakter === 'string' ? { ...h, karakter: olvas(resolve(dirname(út), h.karakter)) as Karakter } : h)), ...csapatból];
  if (!harcosok.length) throw new SimHiba('forgatókönyv: harcosok és / vagy csapatok kell');
  return kezdőVilág({ ...(nyers.tagok ? f : nyers), harcosok }, data);
}

/** Target levels of the automatic státusz sources: Akadály → Fizikai (App `useAkadalyStatusz`), ÉP → Sérült (`useSérültStátusz`). */
export function autoStátuszCélok(k: Karakter, data: GameData): Record<string, number> {
  const { hc } = harcFejlécÉrtékek(data, k);
  const seb = buildRubrikák(k.session.sebzések ?? [], hc.épValue).filter(r => r.típus !== '').length;
  return {
    [automatikusStátuszId(data, 'akadály')]: akadályÁllapot(k, data).állapot,
    [automatikusStátuszId(data, 'sérülés')]: calcSérültFok(seb, hc.oszlopMéret, data.konstansok.sebesülés_kategóriák_száma),
  };
}

/**
 * Apply the automatic státuszok like the app's hooks: a source is (re)applied only when its target level differs from
 * `előzőCélok` (none = apply all, as on load) - so a manual edit in between is kept, as in the app.
 */
export function autoStátuszok(k: Karakter, data: GameData, előzőCélok?: Record<string, number>): { karakter: Karakter; források: string[] } {
  const célok = autoStátuszCélok(k, data);
  let session = k.session;
  const források: string[] = [];
  for (const [id, cél] of Object.entries(célok)) {
    if (előzőCélok && előzőCélok[id] === cél) continue;
    const új = autoStátuszSession(session, id, cél);
    if (új.aktív_státuszok !== session.aktív_státuszok) források.push(id);
    session = új;
  }
  return { karakter: session === k.session ? k : { ...k, session }, források };
}

/** The entries that hold something: a step's result leaves out the empty ones (undefined, null, false, 0, '', [], {}). */
export function kitöltött<T extends object>(o: T): Partial<T> {
  const üres = (x: unknown) => !x || (typeof x === 'object' && Object.keys(x).length === 0);
  return Object.fromEntries(Object.entries(o).filter(([, x]) => !üres(x))) as Partial<T>;
}

/** One Előny / Hátrány source as a line of the step's result. */
export const hatásSor = (h: DobásHatás): string => `${h.forrás.replace('\n', ' ')}: ${h.operátor} ${h.érték}`;
