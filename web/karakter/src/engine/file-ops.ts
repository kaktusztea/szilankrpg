import type { Karakter, StoredKarakter, UndoEntry } from './types';
import type { GameData } from './data-loader';
import { validateKarakter, validateKarakterData, sémaVerzióHiba } from './validate';
import { sanitizeUndo } from '../hooks/useUndo';
import { readSlots } from '../hooks/slot-utils';
import { MAX_NÉV, MAX_BECENÉV } from '../ui-constants';
import { dátumIdő } from './utils';

export function generateUid(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

export function duplicateKarakter(karakter: Karakter): Karakter {
  const newUid = generateUid();
  const slots = readSlots();
  const { név, becenév } = nextDuplicateNamePair(
    karakter.név || 'Névtelen',
    karakter.becenév || '',
    slots.map(s => s.név),
    slots.map(s => s.becenév || ''),
  );
  return { ...structuredClone(karakter), uid: newUid, név, becenév };
}

// Duplikált név+becenév pár közös, szinkronban tartott verziószámmal.
// A közös verziószám (" N" suffix, "v" nélkül) a két forrás-verzió és a slotokban már meglévő
// azonos bázisú verziók maximumát lépteti: ha az egyikben van szám a másikban nincs, vagy
// eltérnek, a nagyobb érték nyer, +1. A becenevet csak akkor verziózzuk, ha van (üres marad).
export function nextDuplicateNamePair(
  srcNév: string, srcBecenév: string, existingNames: string[], existingBecenevek: string[],
): { név: string; becenév: string } {
  const névBase = parseVersion(srcNév).base;
  const hasBecenév = srcBecenév.length > 0;
  const becenévBase = hasBecenév ? parseVersion(srcBecenév).base : '';

  const forrásVer = Math.max(
    parseVersion(srcNév).ver,
    hasBecenév ? parseVersion(srcBecenév).ver : 1,
    maxExistingVersion(névBase, existingNames),
    hasBecenév ? maxExistingVersion(becenévBase, existingBecenevek) : 1,
  );
  const newVer = forrásVer + 1;

  return {
    név: buildVersionedName(névBase, newVer, MAX_NÉV),
    becenév: hasBecenév ? buildVersionedName(becenévBase, newVer, MAX_BECENÉV) : '',
  };
}

// Splits a name into its base and version: "Példa 3" → { base: "Példa", ver: 3 }.
// A name with no trailing " N" suffix counts as version 1.
function parseVersion(name: string): { base: string; ver: number } {
  const m = name.match(/^(.+) (\d+)$/);
  return m ? { base: m[1], ver: parseInt(m[2]) } : { base: name, ver: 1 };
}

// Highest existing "<base> N" version among names (base with no suffix counts as v1).
function maxExistingVersion(base: string, names: string[]): number {
  const esc = base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`^${esc} (\\d+)$`);
  let maxV = 1;
  for (const n of names) {
    const m = (n || '').match(re);
    if (m) maxV = Math.max(maxV, parseInt(m[1]));
  }
  return maxV;
}

// Builds "<base> N" (no "v" prefix - the number alone marks the version).
// If maxLen is given and it would exceed it, the base is truncated (trimming trailing
// whitespace) so that " N" still fits.
function buildVersionedName(base: string, ver: number, maxLen?: number): string {
  const suffix = ` ${ver}`;
  let trimmedBase = base;
  if (maxLen !== undefined && trimmedBase.length + suffix.length > maxLen) {
    // shortcut: truncation may collide with an existing truncated name at the same version (needs two
    // ~40-char names with a shared prefix), re-scan against the truncated base if it ever happens.
    trimmedBase = trimmedBase.slice(0, maxLen - suffix.length).trimEnd();
  }
  return `${trimmedBase}${suffix}`;
}

export interface MentésFájl { blob: Blob; filename: string }

const jsonBlob = (adat: unknown) => new Blob([JSON.stringify(adat, null, 2)], { type: 'application/json' });

/** "Kovács Béla" → "kovacs_bela": safe on every file system. */
function fájlnévRész(név: string): string {
  return név.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, '_').replace(/[^a-zA-Z_-]/g, '').toLowerCase();
}

/** One character as a file, its undo history embedded. */
export function karakterFájl(karakter: Karakter, undoStack: UndoEntry[]): MentésFájl {
  const saved: StoredKarakter = { ...karakter, mentés_dátum: dátumIdő(new Date()), _undo: undoStack };
  const névRész = fájlnévRész(karakter.becenév || karakter.név) || 'karakter';
  const játékosRész = fájlnévRész(karakter.játékos || '');
  const filename = [névRész, játékosRész].filter(Boolean).join('__');
  return { blob: jsonBlob(saved), filename: `${filename}_${karakter.tsz}tsz.json` };
}

/** Every stored character in one file. */
export function biztonságiMentésFájl(): MentésFájl {
  const dátum = new Date().toISOString();
  const karakterek = readSlots().map(s => {
    try { return JSON.parse(localStorage.getItem(`szilank_char_${s.uid}`) || 'null'); } catch { return null; }
  }).filter(Boolean);
  return {
    blob: jsonBlob({ szilánk_backup: true, verzió: 1, dátum, karakterek }),
    filename: `szilank_backup_${dátum.slice(0, 10)}.json`,
  };
}

export function downloadFile(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export async function shareFile(blob: Blob, filename: string) {
  const file = new File([blob], filename, { type: 'application/json' });
  try { await navigator.share({ files: [file] }); } catch { /* */ }
}

export interface BetöltöttKarakter { karakter: Karakter; undo: UndoEntry[] }

export type LoadFileResult =
  | ({ type: 'single' } & BetöltöttKarakter)
  | { type: 'backup'; karakterek: BetöltöttKarakter[]; dátum: string }
  | { error: string };

interface BackupFájl { szilánk_backup: true; karakterek: unknown[]; dátum?: string }

function isBackupFile(obj: unknown): obj is BackupFájl {
  if (!obj || typeof obj !== 'object') return false;
  const o = obj as Record<string, unknown>;
  return o['szilánk_backup'] === true && Array.isArray(o['karakterek']);
}

function parseSingleKarakter(obj: unknown, data: GameData): BetöltöttKarakter | { error: string } {
  const vHiba = sémaVerzióHiba((obj as Record<string, unknown> | null)?.schema_version);
  if (vHiba) return { error: vHiba };
  const validation = validateKarakter(obj);
  if (!validation.valid) return { error: `Érvénytelen karakter - hiányzó mezők: ${validation.missing.join(', ')}` };
  // Shape checked by validateKarakter above; `_undo` is the optional embedded undo history.
  const raw = obj as Karakter & { _undo?: unknown };
  const refErr = validateKarakterData(raw, data);
  if (refErr) return { error: `Referencia hiba: ${refErr}` };
  const karakter: Karakter = { ...raw, uid: raw.uid || generateUid() };
  return { karakter, undo: sanitizeUndo(raw._undo) };
}

/** The good characters of a backup file; only an error when none of them can be loaded. */
function parseBackup(fájl: BackupFájl, data: GameData): LoadFileResult {
  const karakterek: BetöltöttKarakter[] = [];
  const errors: string[] = [];
  fájl.karakterek.forEach((nyers, i) => {
    const result = parseSingleKarakter(nyers, data);
    if ('error' in result) errors.push(`#${i + 1}: ${result.error}`);
    else karakterek.push(result);
  });
  if (karakterek.length > 0) return { type: 'backup', karakterek, dátum: fájl.dátum || '' };
  if (errors.length > 0) return { error: `Backup üres vagy hibás: ${errors.join('; ')}` };
  return { error: 'A backup fájl nem tartalmaz karaktert.' };
}

/** Content of a saved file: one character or a backup of several. */
export function parseMentésFájl(szöveg: string, data: GameData): LoadFileResult {
  try {
    const obj: unknown = JSON.parse(szöveg);
    if (isBackupFile(obj)) return parseBackup(obj, data);
    const result = parseSingleKarakter(obj, data);
    return 'error' in result ? result : { type: 'single', ...result };
  } catch {
    return { error: 'Nem sikerült betölteni a fájlt (hibás JSON).' };
  }
}

/** Opens the file picker; stays pending when the user cancels it. */
export function loadKarakterFromFile(data: GameData): Promise<LoadFileResult> {
  return new Promise(resolve => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (file) resolve(parseMentésFájl(await file.text(), data));
    };
    input.click();
  });
}
