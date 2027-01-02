/**
 * Collect active Előny/Hátrány effects on combat rolls (TÉ, CÉ, Sebzés).
 * Unified module for both közelharc and távharc dobás popups - on top of the shared effekt collector (§42).
 */

import { aktívTávfegyver } from '../fegyver-id';
import type { Session, Karakter } from '../types';
import type { GameData } from '../data-loader';
import { buildAktívFeltételek } from '../feltetelek';
import { createFeltételEvaluator } from '../feltetel-eval';
import { gyűjtHelyzetEffektek, gyűjtTaktikaEffektek, gyűjtStátuszEffektek, gyűjtFortélyEffektek, kockaSzint, type Effekt } from '../effekt';
import { aktívTiltások, tiltásokFegyverre } from '../fegyver-effekt';
import { lookupTávfegyver, taktikaDef, helyzetDef } from '../lookup';
import { aktívKönnyítések, használatHiány, helyzetKövetelményHiány, könnyítettFázisok, parseFázisok } from './manover';
import type { FegyverAlap, KonstansokRaw, ManoverEntry } from '../data-types';

type DobásCél = 'ké_dobás' | 'té_dobás' | 'sebzésdobás' | 'cé_dobás' | 'manőver_ellenpróba';

/**
 * A Támadó / Célzó k20 dobás NYERS sebzés-Előnye (`konstansok.harc_feloldás.sebzés_előny_k20`). A másodlagos
 * sebzéstípus levonása NEM része ennek (azt a hívó külön, saját tételként kezeli).
 */
export function sebzésElőnyK20ból(k20: number, konstansok: Pick<KonstansokRaw, 'harc_feloldás'>): number {
  return konstansok.harc_feloldás.sebzés_előny_k20.find(sor => k20 >= sor.min)?.előny ?? 0;
}

export interface DobásHatás {
  forrás: string;
  cél: DobásCél;
  operátor: 'előny' | 'hátrány' | 'enyhít' | 'szöveges';
  érték: number;
  megjegyzés?: string;
}

/** A ⚠ note shown in a roll popup (taktika / helyzet `megjegyzés`). */
export interface DobásMegjegyzés {
  forrás: string;
  szöveg: string;
}

/** One automatic number bonus with its source, for the list behind the Bónusz button. */
export interface StatikusBónusz {
  forrás: string;
  érték: number;
}

export const bónuszÖsszeg = (bónuszok: readonly StatikusBónusz[]): number => bónuszok.reduce((s, b) => s + b.érték, 0);

export interface DobásInfo {
  téHatások: DobásHatás[];
  sebzésHatások: DobásHatás[];
  spBónuszok: StatikusBónusz[];
  téMegjegyzések: DobásMegjegyzés[];
  sebzésMegjegyzések: DobásMegjegyzés[];
  /** Sebzésdobást tiltó (`letilt sebzésdobás`) források feliratai, pl. Érintő taktika - nem üres → a találat nem sebez. */
  sebzésTiltók: string[];
}

interface CéDobásInfo {
  céHatások: DobásHatás[];
  céMegjegyzések: DobásMegjegyzés[];
}

// ─── Internal helpers ────────────────────────────────────────────────────────

const DOBÁS_MÓDOK = new Set(['előny', 'hátrány', 'enyhít', 'szöveges']);

/** A felirat-forrás: fortélynál „Név - elem", fokozatos taktikánál „Név (fok)", egyébként a forrás neve. */
function forrásCímke(e: Effekt): string {
  const f = e.forrás;
  if (f.elem) return `${f.név} - ${f.elem}`;
  if (f.fok != null) return `${f.név} (${f.fok})`;
  return f.név;
}

const tiltóFelirat = (e: Effekt): string => (e.hatásNév ? `${forrásCímke(e)}: ${e.hatásNév}` : forrásCímke(e));

/**
 * Az aktív források (helyzet → taktika → státusz → fortély) dobás-hatásai a `célFilter` céljaira, forrás-sorrendben,
 * + az SP-bónuszok (taktika + fortély `SP` flat) és a taktika-megjegyzések (a hívó szűri cél szerint).
 * Forrás: a közös effekt-gyűjtő (`engine/effekt.ts`, §42); itt csak a dobás-célokra szűrés + felirat-alak.
 */
function collectSessionHatások(
  session: Session, karakter: Karakter, data: GameData, célFilter: Set<string>, fegyver?: FegyverAlap,
  teljesKiértékelő?: (feltétel: unknown) => boolean,
) {
  // A kézben lévő fegyver kulcsai (mint a fegyversor fortély-feltételei, calcHarcComputed): fegyver_kategória + tiltás (fegyver nélkül: mindkét kézé).
  const feltételek = buildAktívFeltételek(session, data);
  const tiltások = fegyver ? tiltásokFegyverre(fegyver, session, data, feltételek) : aktívTiltások(karakter, session, data, feltételek);
  if (fegyver) feltételek.add(`fegyver_kategória:${fegyver.kategória}`);
  for (const t of tiltások) feltételek.add(`tiltás:${t.id}`);
  const saját = createFeltételEvaluator(feltételek, session, new Map(), new Map(), new Map()).feltételTeljesül;
  // A „prefix:érték" kulcsokat a saját (fegyverre szabott) halmaz dönti el; a strukturált predikátumot - ha a hívó
  // átadja - a teljes harc-kontextus (computed: páncél_merev / páncél_lefedettség, tulajdonságok; calcHarcComputed),
  // különben csak a session-mezők.
  const feltételTeljesül = (f: unknown) => (Array.isArray(f) && teljesKiértékelő ? teljesKiértékelő(f) : saját(f));
  const effektek = [
    ...gyűjtHelyzetEffektek(session, data, feltételTeljesül),
    ...gyűjtTaktikaEffektek(session, data, karakter, feltételTeljesül),
    ...gyűjtStátuszEffektek(session, data),
    ...gyűjtFortélyEffektek(karakter, session, data, feltételek, feltételTeljesül),
  ];
  const hatások: DobásHatás[] = effektek
    .filter(e => célFilter.has(e.cél) && DOBÁS_MÓDOK.has(e.mód))
    .map(e => ({
      forrás: forrásCímke(e), cél: e.cél as DobásCél, operátor: e.mód as DobásHatás['operátor'],
      érték: e.érték ?? 0, megjegyzés: e.megjegyzés,
    }));
  // Tiltó (letilt) források a cél-szűrőre (pl. Automatikus kudarc KÉ dobásra) - „Forrás: Hatás" felirat, duplikátum nélkül.
  const tiltóEffektek = effektek.filter(e => célFilter.has(e.cél) && e.mód === 'letilt');
  const letiltók = [...new Set(tiltóEffektek.map(tiltóFelirat))];
  // SP-bónusz: taktika mindig (a hívó dönt), fortély csak sebzésdobás-szűrőnél (mint eddig).
  const spBónuszok: StatikusBónusz[] = effektek
    .filter(e => e.cél === 'SP' && e.mód === 'flat' && typeof e.érték === 'number'
      && (e.forrás.típus === 'taktika' || célFilter.has('sebzésdobás')) && e.forrás.típus !== 'helyzet' && e.forrás.típus !== 'státusz')
    .map(e => ({ forrás: forrásCímke(e), érték: e.érték! }));

  const taktikaMegjegyzések: DobásMegjegyzés[] = [];
  for (const at of session.aktív_taktikák) {
    const def = taktikaDef(data, at.név);
    if (def?.megjegyzés) taktikaMegjegyzések.push({ forrás: at.név, szöveg: def.megjegyzés });
  }

  return { hatások, spBónuszok, taktikaMegjegyzések, letiltók, tiltóEffektek };
}

// ─── Public API ──────────────────────────────────────────────────────────────

/**
 * Collect effects for TÉ dobás + Sebzésdobás (Harc fül).
 *
 * `aktívFegyver` opcionális (a kézben lévő fegyver): a fegyverfüggő fortély SP-bónusz (Pajzshasználat) a bontásban
 * (a mód-függő Erőbónusz / Mesterfegyver: `fegyverSpBónuszok`). `feltételTeljesül` opcionális: a harc-kontextus teljes
 * kiértékelője (`calcHarcComputed().feltételTeljesül`) a strukturált fortély-/taktika-feltételekhez. A fegyver hiányzó használati
 * követelményének Hátránya a Támadó (TÉ) dobásra kerül (Min Erő, md/064_02_06 "Fegyverek Erő követelménye").
 */
export function collectDobásInfo(
  session: Session, karakter: Karakter, data: GameData, aktívFegyver?: FegyverAlap,
  feltételTeljesül?: (feltétel: unknown) => boolean,
): DobásInfo {
  const { hatások, spBónuszok, taktikaMegjegyzések } = collectSessionHatások(
    session, karakter, data, new Set(['té_dobás', 'sebzésdobás']), aktívFegyver, feltételTeljesül);
  const téHatások = hatások.filter(e => e.cél === 'té_dobás');
  const sebzésHatások = hatások.filter(e => e.cél !== 'té_dobás');
  const téMegjegyzések = [...tiltók('té_dobás', session, karakter, data, feltételTeljesül), ...helyzetDobásMegjegyzések(session, data, 'té_dobás'), ...taktikaMegjegyzések.filter(m => /támadódobás/i.test(m.szöveg))];
  const sebzésMegjegyzések = taktikaMegjegyzések.filter(m => !/támadódobás/i.test(m.szöveg) && /sebz/i.test(m.szöveg));

  for (const { leírás, hiány } of aktívFegyver ? használatHiány(aktívFegyver, karakter, data, session) : []) {
    for (const h of hiány === 'tiltás' ? [] : hiány) {
      if (h.cél === 'té_dobás') téHatások.push({ forrás: `${aktívFegyver!.név}\n(hiányzik: ${leírás})`, cél: h.cél, operátor: 'hátrány', érték: h.érték ?? 0 });
    }
  }

  const sebzésTiltók = collectSessionHatások(session, karakter, data, new Set(['sebzésdobás']), aktívFegyver, feltételTeljesül).letiltók;

  return { téHatások, sebzésHatások, spBónuszok, téMegjegyzések, sebzésMegjegyzések, sebzésTiltók };
}

/**
 * A fegyver-mód SP-jében lévő Erőbónusz + Mesterfegyver tag a Sebzés popup bontásához (a mód saját, fegyver-calc
 * által számolt értékeiből - mód-függő Erőlimit). Nulla tag kimarad.
 */
export function fegyverSpBónuszok(mód: { sp_erőbónusz?: number; sp_mf?: number } | undefined, fegyverNév?: string): StatikusBónusz[] {
  const ki: StatikusBónusz[] = [];
  if (mód?.sp_erőbónusz) ki.push({ forrás: 'Erőbónusz', érték: mód.sp_erőbónusz });
  if (mód?.sp_mf) ki.push({ forrás: fegyverNév ? `Mesterfegyver - ${fegyverNév}` : 'Mesterfegyver', érték: mód.sp_mf });
  return ki;
}

/**
 * Collect effects for KÉ dobás (Kezdeményezés): státuszok (Eszmélet, Fizikai, ...), Fegyverrántás fortély
 * (a „Fegyverrántás váratlanul" helyzettel) stb. - ugyanazzal a gyűjtővel, mint a Támadó / Célzó dobás.
 * `automatikusKudarc`: a KÉ dobást tiltó (`letilt`) források felirata - nem üres → nincs dobás, utolsónak cselekszik a körben.
 */
export function collectKéDobásInfo(
  session: Session, karakter: Karakter, data: GameData, feltételTeljesül?: (feltétel: unknown) => boolean,
): { kéHatások: DobásHatás[]; automatikusKudarc: string[] } {
  const { hatások, letiltók } = collectSessionHatások(session, karakter, data, new Set(['ké_dobás']), undefined, feltételTeljesül);
  // automatikusKudarc: a `letilt` ké_dobás források (md/081 Automatikus kudarc: KÉ dobás → utolsónak cselekedhetsz a körben).
  return { kéHatások: hatások, automatikusKudarc: letiltók };
}

/**
 * Előny/Hátrány sources on the own Manőver Ellenpróba roll: every active source (helyzet / taktika / státusz / fortély)
 * effect with `cél: manőver_ellenpróba` (md/081).
 * Only the actor's own roll (aktív mode); in passzív mode the opponent rolls.
 */
export function collectManőverEllenpróbaHatások(
  session: Session, karakter: Karakter, data: GameData, feltételTeljesül?: (feltétel: unknown) => boolean,
): DobásHatás[] {
  return collectSessionHatások(session, karakter, data, new Set(['manőver_ellenpróba']), undefined, feltételTeljesül).hatások;
}

/**
 * What bans this cél (`letilt <cél>`, e.g. té_dobás / cé_dobás / mozgás) for the karakter now, from any active helyzet / taktika / státusz / fortély,
 * the helyzet bans on the weapons in hand included; `szöveg`: the hatás' megjegyzés, or the taktika's own. Empty = free.
 */
export function tiltók(
  cél: string, session: Session, karakter: Karakter, data: GameData, feltételTeljesül?: (feltétel: unknown) => boolean,
): DobásMegjegyzés[] {
  return collectSessionHatások(session, karakter, data, new Set([cél]), undefined, feltételTeljesül).tiltóEffektek.map(e => ({
    forrás: tiltóFelirat(e), szöveg: e.megjegyzés ?? (e.forrás.típus === 'taktika' ? taktikaDef(data, e.forrás.név)?.megjegyzés : undefined) ?? '',
  }));
}

/**
 * A harci képességet tiltó források (Harcképtelenség, Mozgás - képtelen: `letilt harci_képesség`, md/081) feliratai.
 * Nem üres → nincs Támadó / Célzó / aktív Manőver dobás; passzív Manővernél a Megakasztás auto kudarc, a Végrehajtás
 * auto siker (az ellenfélé), az Ellenpróba marad. KÉ dobás engedélyezett.
 */
export function harcképtelenForrások(
  session: Session, karakter: Karakter, data: GameData, feltételTeljesül?: (feltétel: unknown) => boolean,
): string[] {
  return collectSessionHatások(session, karakter, data, new Set(['harci_képesség']), undefined, feltételTeljesül).letiltók;
}

/**
 * Why the karakter cannot carry out this manőver now, or null. The one answer for the webapp picker and the sim, all from data:
 * - "Manőver nem végezhető" (`letilt manőver`, md/081) of any active helyzet / taktika / státusz / fortély, unless its `kivéve` lists the manőver,
 *   or the ban of this one manőver (`letilt manőver:<id>`, e.g. Leszorítva - harcol);
 * - with a Végrehajtás (an attack roll) also what bans the attack (`letilt té_dobás`, e.g. the weapon in hand);
 * - a missing Erős harci_helyzet requirement of the manőver (`célSession`: only the sim knows the opponent's).
 * Being the target of a manőver is never restricted.
 */
export function manőverTiltásOka(
  manőver: Pick<ManoverEntry, 'id' | 'fázisok' | 'követelmények'>, session: Session, karakter: Karakter, data: GameData,
  o: { célSession?: Session; feltételTeljesül?: (feltétel: unknown) => boolean } = {},
): string | null {
  const tiltó = collectSessionHatások(session, karakter, data, new Set(['manőver', `manőver:${manőver.id}`]), undefined, o.feltételTeljesül).tiltóEffektek
    .find(e => !e.kivéve?.includes(manőver.id));
  if (tiltó) return `Tiltja: ${tiltóFelirat(tiltó)}`;
  if (könnyítettFázisok(parseFázisok(manőver.fázisok), aktívKönnyítések(session, data)).includes('V')) {
    const [nemTámad] = tiltók('té_dobás', session, karakter, data, o.feltételTeljesül);
    if (nemTámad) return `Tiltja: ${nemTámad.forrás}: ${nemTámad.szöveg}`;
  }
  const hiány = helyzetKövetelményHiány(manőver.követelmények, karakter, data, session, o.célSession);
  return hiány == null ? null : `Hiányzó követelmény: ${hiány}`;
}

/** Az aktív harci helyzetek ⚠ megjegyzései egy dobás-célra (harci_helyzetek.yaml `megjegyzés_dobásra`), aktiválási sorrendben. */
export function helyzetDobásMegjegyzések(
  session: Pick<Session, 'aktív_helyzetek'>, data: GameData, cél: DobásCél,
): DobásMegjegyzés[] {
  const ki: DobásMegjegyzés[] = [];
  for (const név of session.aktív_helyzetek) {
    const szöveg = helyzetDef(data, név)?.megjegyzés_dobásra?.[cél];
    if (szöveg) ki.push({ forrás: név, szöveg });
  }
  return ki;
}

/** Collect effects for CÉ dobás (Távharc fül). */
export function collectCéDobásInfo(session: Session, karakter: Karakter, data: GameData): CéDobásInfo {
  const { hatások, taktikaMegjegyzések } = collectSessionHatások(session, karakter, data, new Set(['cé_dobás']));
  // Az aktív távfegyver harcmodora (kisbetűsítve) - a szűrő_harcmodoros taktikák megjegyzés-szűréséhez.
  const tfPeldany = aktívTávfegyver(karakter, session);
  const tfDef = tfPeldany ? lookupTávfegyver(data.tavfegyverek, tfPeldany.alap) : undefined;
  const aktívHarcmodor = (tfDef?.harcmodor ?? '').toLowerCase();
  const taktikaCéMegjegyzések = taktikaMegjegyzések.filter(m => {
    if (!/cé|célz/i.test(m.szöveg)) return false;
    // Ha a forrás-taktikának van szűrő_harcmodorok-ja és az aktív távfegyver NEM egyezik, a megjegyzés
    // félrevezető (a CÉ-bónusz úgysem érvényesül, l. getFortélyCÉ) → kihagyjuk.
    const tDef = taktikaDef(data, m.forrás);
    if (tDef?.szűrő_harcmodorok?.length && !tDef.szűrő_harcmodorok.includes(aktívHarcmodor)) return false;
    return true;
  });
  return { céHatások: hatások, céMegjegyzések: [...tiltók('cé_dobás', session, karakter, data), ...helyzetDobásMegjegyzések(session, data, 'cé_dobás'), ...taktikaCéMegjegyzések] };
}

/** A hatás-lista nettó Előny/Hátrány szintje (előjeles összeg, clamp [-2,+2]) - `kockaSzint` (§42.3). */
export function netElőnySzint(hatások: DobásHatás[]): number {
  return kockaSzint(hatások.map(h => ({ mód: h.operátor, érték: h.érték })));
}

/** Sebzésjelleg × páncélosztály → SP delta (a data layer mátrixból). Ismeretlen jelleg/osztály → 0. */
export function sebzésPáncélDelta(
  mátrix: import('../data-types').SebzésjellegPáncélMátrix,
  jelleg: string | undefined,
  osztály: import('../data-types').Páncélosztály,
): number {
  if (!jelleg) return 0;
  return mátrix.matrix[jelleg]?.[osztály] ?? 0;
}

/** A durva `cél_páncél` kategória a választott páncélosztályból: csupasz→vérttelen, egyéb→páncélos. */
export function célPáncélKategória(
  osztály: import('../data-types').Páncélosztály,
): 'vérttelen' | 'páncélos' {
  return osztály === 'csupasz' ? 'vérttelen' : 'páncélos';
}

/**
 * Távfegyver `sebzésjelleg` betű → a Sebzésjelleg×páncél mátrix teljes-szavas kulcsa.
 * Kanonikus betűk (extrak.schema.yaml `ellenfél_fegyver_sebzésjelleg`): S=szúró, V=vágó, Z=zúzó.
 * A közelharci fegyver v2 `jelleg` MÁR teljes szó - ott nincs szükség konverzióra.
 * `spec` → undefined (speciális sebzés, nincs páncélmátrix-interakció → nincs páncélválasztó).
 * shortcut: a `V` mindig a `vágó-egyenes` sor, a távfegyver-adat nem bontja egyenes / íves vágóra;
 *   az első V-s távfegyverhez külön adatmező kell (ma egy sincs).
 */
export function távjellegMátrixKulcs(sebzésjelleg: string): string | undefined {
  switch (sebzésjelleg) {
    case 'S': return 'szúró';
    case 'V': return 'vágó-egyenes';
    case 'Z': return 'zúzó';
    default: return undefined; // 'spec' vagy ismeretlen
  }
}


