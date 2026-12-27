import type { Fortely, Karakter, Kepzettseg } from './types';
import type { GameData } from './data-loader';
import { EGYEDI_FORTÉLY_ID, TRADÍCIÓ_ID, képzKulcs } from './azonosito';
import { fortélyDef, képzettségDef, lookupFegyver } from './lookup';
import { fegyverIdHiba } from './fegyver-id';

/**
 * Az aktuális karakter-séma verzió. 3: fortély/képzettség `{id, elem}` (2026-10-17); 4: fegyver-példány id, egységes `hely` (2026-12-26).
 * Eltérő verzió NEM tölthető be - konverzió (még) nincs; ha lesz, a `sémaVerzióHiba` hívóinál kell bekötni.
 */
export const KARAKTER_SÉMA_VERZIÓ = 4;

/**
 * Hibaüzenet, ha a betöltendő karakter sémaverziója (szám) nem az aktuális; egyébként null.
 * Hiányzó / nem szám verzió = sérült adat, nem „elavult" → a hívó a szokásos érvénytelen-ágon kezeli.
 * Az elavult sémaverziójú példányt a hívó a karaktertárból is eltávolítja (l. `removeSlotData`).
 */
export function sémaVerzióHiba(verzió: unknown): string | null {
  if (typeof verzió !== 'number' || verzió === KARAKTER_SÉMA_VERZIÓ) return null;
  return `Betöltendő karakter séma verzió: v${verzió}\nAktuális verzió: v${KARAKTER_SÉMA_VERZIÓ}\nElavult verzió - a karaktert eltávolítottuk a karaktertárból, kreáld újra.\n(Migrációs eszköz későbbi verzióváltásnál várható)`;
}

/** Required top-level fields in a Karakter object. */
const REQUIRED_TOP_FIELDS = [
  'schema_version', 'uid', 'név', 'becenév', 'jk', 'játékos', 'mentés_dátum',
  'tsz', 'leírás', 'kor', 'anyanyelv', 'vallás', 'tulajdonságok',
  'HM_TÉ', 'HM_VÉ', 'CM', 'képzettségek', 'fortélyok',
  'hátterek', 'fegyverek', 'távfegyverek', 'páncél', 'pajzs', 'felszerelés',
  'előtörténet', 'jegyzetek', 'napló', 'checkpoints', 'kiterjesztés_negálva', 'session',
] as const;

/** Required fields of the nested objects. */
const REQUIRED_NESTED_FIELDS: Record<string, readonly string[]> = {
  session: [
    'szilánk', 'vé_csökkenés', 'vé_history', 'manőver_pont_használt', 'sebzések',
    'aktív_fegyver', 'aktív_fegyver_bal', 'aktív_páncél', 'aktív_taktikák', 'aktív_helyzetek',
    'aktív_manőver', 'aktív_státuszok', 'auto_státuszok', 'narratív_módosítók', 'harci_akrobatika',
    'fegyverfogás', 'aktív_távfegyver', 'ké_dobások', 'té_dobások',
  ],
  előtörténet: ['származás_helye', 'szociális_érzék', 'külső', 'előtörténet'],
  felszerelés: ['tárgyak'],
};

/** Validate strict schema compliance. Returns missing fields list or null if valid. */
export function validateKarakter(obj: unknown): { valid: true } | { valid: false; missing: string[] } {
  if (!obj || typeof obj !== 'object') return { valid: false, missing: ['(not an object)'] };
  const k = obj as Record<string, unknown>;

  const missing: string[] = [];

  // Check schema_version first
  // Eltérő sémaverzió: a mező-lista értelmetlen (más alak) → csak a verzió-hiba (l. sémaVerzióHiba).
  const vHiba = sémaVerzióHiba(k.schema_version);
  if (vHiba) return { valid: false, missing: [vHiba] };

  // Top-level fields
  for (const field of REQUIRED_TOP_FIELDS) {
    if (!(field in k)) missing.push(field);
  }

  for (const [mező, almezők] of Object.entries(REQUIRED_NESTED_FIELDS)) {
    if (!(mező in k)) continue;   // already listed above
    const o = k[mező];
    if (!o || typeof o !== 'object') { missing.push(mező); continue; }
    for (const field of almezők) if (!(field in o)) missing.push(`${mező}.${field}`);
  }

  return missing.length === 0 ? { valid: true } : { valid: false, missing };
}

/** Type guard shortcut for simple boolean checks. */
export function isValidKarakter(obj: unknown): obj is Karakter {
  return validateKarakter(obj).valid;
}

const MÉRET_ILLESZKEDÉSEK = ['passzol', 'nem passzol', 'borzalmas'];

/** "Ismeretlen <mi>: ..." when a filled-in value is not among the known ones. */
const ismeretlen = (mi: string, érték: string | undefined, ismert: readonly string[]): string[] =>
  (érték && !ismert.includes(érték) ? [`Ismeretlen ${mi}: "${érték}"`] : []);

/** Létező id; többszörösnél az elem a def listájából (harcmodor: kisbetűs elem) vagy szabad szöveg ('*'). */
function képzettségRendben({ id, elem }: Kepzettseg, data: GameData): boolean {
  const def = képzettségDef(data, id);
  if (!def) return false;
  if (def.id === TRADÍCIÓ_ID) return true;
  if (!elem) return def.többszörös.length === 0;
  return def.többszörös[0] === '*' || def.többszörös.some(n => n.toLowerCase() === elem);
}

function páncélHibák({ alap, kidolgozottság, méret_illeszkedés, fémalapanyag }: Karakter['páncél'], { konstansok }: GameData): string[] {
  return [
    ...ismeretlen('páncél struktúra', alap, konstansok.páncél_struktúrák.map(s => s.struktúra)),
    ...ismeretlen('kidolgozottság', kidolgozottság, Object.keys(konstansok.páncél_csatolt_tag_mgt.merevvért_fém)),
    ...ismeretlen('méret_illeszkedés', méret_illeszkedés, MÉRET_ILLESZKEDÉSEK),
    ...ismeretlen('fémalapanyag', fémalapanyag, konstansok.páncél_fémalapanyagok.map(a => a.anyag)),
  ];
}

function fegyverHibák(k: Karakter, data: GameData): string[] {
  const idHiba = fegyverIdHiba(k);
  return [
    ...k.fegyverek.flatMap(({ alap, anyag }) => [
      ...ismeretlen('fegyver anyag', anyag, data.konstansok.fegyver_anyagok),
      ...(alap && !lookupFegyver(data.fegyverek, alap) ? [`Ismeretlen fegyver alaptípus: "${alap}"`] : []),
    ]),
    ...(idHiba ? [idHiba] : []),
  ];
}

function lényRegenerációHibák(reg: Karakter['lény_regeneráció']): string[] {
  if (reg === undefined || (typeof reg?.vé_teljes === 'boolean' && Number.isInteger(reg.ép) && reg.ép >= 0)) return [];
  return ['Hibás lény_regeneráció: { vé_teljes: true/false, ép: nem negatív egész } kell'];
}

/** The character's fortélyok that the loaded tables no longer have (custom ones excepted). */
function ismeretlenFortélyok(k: Karakter, data: GameData): Fortely[] {
  return k.fortélyok.filter(f => f.id !== EGYEDI_FORTÉLY_ID && !fortélyDef(data, f.id));
}

/**
 * Warning for an opened character that has fortélyok missing from the tables, else ''. Not an error: the character stays
 * usable, but such a fortély costs 0 KP, has no effect and no row on the Fortélyok tab.
 */
export function ismeretlenFortélyFigyelmeztetés(k: Karakter, data: GameData): string {
  const sorok = ismeretlenFortélyok(k, data).map(f => `- ${f.id}${f.elem ? ` (${f.elem})` : ''}, ${f.fok}. fok`);
  if (sorok.length === 0) return '';
  return `A karakternek olyan fortélya van, ami már nincs a szabályok között:\n${sorok.join('\n')}\n\n`
    + 'Nem kerül KP-ba, nincs hatása, és a Fortélyok fülön sem látszik.';
}

/** Validate referential integrity against loaded tables. Returns error message or null. */
export function validateKarakterData(k: Karakter, data: GameData): string | null {
  const hibák = [
    ...ismeretlen('faj', k.hátterek.faj, data.fajNevek),
    ...ismeretlen('anyanyelv', k.anyanyelv, data.nyelvek.map(n => n.név)),
    ...ismeretlenFortélyok(k, data).map(f => `Ismeretlen fortély: "${f.id}"`),
    ...k.képzettségek.filter(kép => !képzettségRendben(kép, data)).map(kép => `Ismeretlen képzettség: "${képzKulcs(kép)}"`),
    ...páncélHibák(k.páncél, data),
    ...fegyverHibák(k, data),
    ...lényRegenerációHibák(k.lény_regeneráció),
  ];
  return hibák.length > 0 ? hibák.join('; ') : null;
}
