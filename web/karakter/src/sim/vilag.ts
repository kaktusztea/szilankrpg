import { readFileSync } from 'fs';
import { dirname, resolve } from 'path';
import type { GameData } from '../engine/data-loader';
import { DEFAULT_SESSION, type Karakter } from '../engine/types';
import { validateKarakter, validateKarakterData } from '../engine/validate';
import { akadályÁllapot } from '../engine/felszereles';
import { calcHarcComputed } from '../engine/harc/harc-computed';
import { buildRubrikák, calcSérültFok } from '../engine/harc/ep-logic';
import { autoStátuszSession } from '../engine/statusz';
import { SimHiba } from './kocka';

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
}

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
}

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

/** scenario.json: a Világ, where a harcos `karakter` may also be a path (resolved by the caller, e.g. the CLI). */
export type Forgatókönyv = Omit<Világ, 'harcosok' | 'harc'> & { harcosok: (Omit<Harcos, 'karakter'> & { karakter: Karakter | string })[] };

/** Check a resolved scenario (trust boundary: files written by testers / AIs) and return its starting Világ. */
export function kezdőVilág(f: Forgatókönyv, data: GameData): Világ {
  if (!Number.isInteger(f.seed)) throw new SimHiba('seed: egész szám kell');
  const idk = new Set<string>();
  const harcosok = f.harcosok.map(h => {
    if (!h.id || idk.has(h.id)) throw new SimHiba(`harcos id hiányzik vagy ismétlődik: "${h.id}"`);
    idk.add(h.id);
    if (typeof h.karakter === 'string') throw new SimHiba(`${h.id}: a karakter útvonal nincs feloldva (${h.karakter})`);
    const v = validateKarakter(h.karakter);
    if (!v.valid) throw new SimHiba(`${h.id}: érvénytelen karakter: ${v.missing.join(', ')}`);
    const adatHiba = validateKarakterData(h.karakter, data);
    if (adatHiba) throw new SimHiba(`${h.id}: ${adatHiba}`);
    // The app merges the default session on load (older saves) and applies the automatic státuszok (mount effect).
    const k = structuredClone(h.karakter);
    return { ...h, karakter: autoStátuszok({ ...k, session: { ...DEFAULT_SESSION, ...k.session } }, data).karakter };
  });
  return { seed: f.seed, kör: f.kör ?? 0, leírás: f.leírás, szituáció: f.szituáció, környezet: f.környezet ?? {}, harcosok };
}

export function harcos(v: Világ, id: string): Harcos {
  const h = v.harcosok.find(x => x.id === id);
  if (!h) throw new SimHiba(`ismeretlen harcos: "${id}"`);
  return h;
}

/** Scenario file → starting world; a string `karakter` is a path relative to the scenario file. */
export function forgatókönyvFájl(út: string, data: GameData): Világ {
  const olvas = (p: string): unknown => JSON.parse(readFileSync(p, 'utf-8'));
  const f = olvas(út) as Forgatókönyv;
  if (!Array.isArray(f?.harcosok)) throw new SimHiba('forgatókönyv: harcosok tömb kell');
  return kezdőVilág({
    ...f,
    harcosok: f.harcosok.map(h => (typeof h.karakter === 'string' ? { ...h, karakter: olvas(resolve(dirname(út), h.karakter)) as Karakter } : h)),
  }, data);
}

/** Target levels of the automatic státusz sources: Akadály → Fizikai (App `useAkadalyStatusz`), ÉP → Sérült (`useSérültStátusz`). */
export function autoStátuszCélok(k: Karakter, data: GameData): Record<string, number> {
  const hc = calcHarcComputed(data, k, k.session);
  const seb = buildRubrikák(k.session.sebzések ?? [], hc.épValue).filter(r => r.típus !== '').length;
  return {
    fizikai: akadályÁllapot(k, data).állapot,
    sérült: calcSérültFok(seb, hc.oszlopMéret, data.konstansok.sebesülés_kategóriák_száma),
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
