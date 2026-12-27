import { useState, useCallback } from 'react';
import type { Karakter, StoredKarakter, UndoPatch, UndoEntry } from '../engine/types';
import { UNDO_MAX } from '../ui-constants';

/** Apply a single patch (inverse) to a karakter. Returns new karakter. */
function applyPatch(k: Karakter, patch: UndoPatch): Karakter {
  const field = patch.field as keyof Karakter;
  if ('op' in patch) {
    const arr = [...(k[field] as unknown[])];
    if (patch.op === 'add') {
      const idx = arr.findIndex(x => JSON.stringify(x) === JSON.stringify(patch.item));
      if (idx >= 0) arr.splice(idx, 1);
    } else if (patch.op === 'remove') {
      arr.splice(patch.index, 0, patch.item);
    } else if (patch.index < arr.length) {
      arr[patch.index] = patch.prev;
    }
    return { ...k, [field]: arr };
  }
  // Scalar overwrite
  return { ...k, [field]: patch.prev };
}

/** Filter out legacy undo entries (pre-patch format: full karakter snapshots). */
export function sanitizeUndo(raw: unknown): UndoEntry[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((e): e is UndoEntry => Array.isArray((e as { patches?: unknown } | null)?.patches));
}

function loadInitialUndo(): UndoEntry[] {
  try {
    const activeUid = localStorage.getItem('szilank_active');
    const charData = activeUid && localStorage.getItem(`szilank_char_${activeUid}`);
    return charData ? sanitizeUndo(JSON.parse(charData)._undo) : [];
  } catch { return []; }
}

/** Every field but the notes and the journal, as scalar patches: the undo of a change that names no patches. */
function teljesPillanatkép(k: Karakter): UndoPatch[] {
  const { _undo, jegyzetek: _j, napló: _n, ...mezők } = structuredClone(k) as StoredKarakter;
  return Object.entries(mezők).map(([field, prev]) => ({ field, prev }));
}

/** Put `entry` on the stack; an edit of the same element as the top one keeps the top's (older) previous value. */
export function undoHozzáad(verem: UndoEntry[], entry: UndoEntry, nextValue?: unknown): UndoEntry[] {
  const kulcs = coalesceKey(entry.patches);
  const [felső, ...többi] = verem;
  if (!kulcs || !felső || coalesceKey(felső.patches) !== kulcs) return [entry, ...verem].slice(0, UNDO_MAX);
  // Back to the original value (e.g. erő 3→4→3): nothing left to undo.
  if (nextValue !== undefined && isNoopAfterCoalesce(felső.patches, nextValue)) return többi;
  return [{ ...entry, patches: felső.patches }, ...többi];
}

/** Fields eligible for coalescing (consecutive edits to same element merge into one entry). */
const COALESCE_FIELDS = new Set(['HM_TÉ', 'HM_VÉ', 'CM', 'jk', 'képzettségek', 'fortélyok', 'tulajdonságok']);

/**
 * Determine a coalescing key for an entry's patches.
 * Returns a string key if the entry is coalescable, or null otherwise.
 * Two entries with the same key targeting the same element can be merged.
 */
export function coalesceKey(patches: UndoPatch[]): string | null {
  if (patches.length !== 1) return null;
  const p = patches[0];
  if ('op' in p) {
    if (!COALESCE_FIELDS.has(p.field)) return null;
    const elem = (p.op === 'update' ? p.prev : p.item) as { id?: string; elem?: string } | null;
    return `${p.field}:${elem?.id ?? ''}:${elem?.elem ?? ''}`;
  }
  // 'session' is coalescable only when the caller opts in via an explicit ckey
  // discriminator (e.g. toggles like Páncél Igen/Nem). Discrete session events
  // (sebzés, taktika, státusz) omit ckey and stay as separate undo entries.
  if (!COALESCE_FIELDS.has(p.field) && !(p.field === 'session' && p.ckey)) return null;
  // The discriminator keeps edits to distinct sub-fields (e.g. individual tulajdonságok) in separate entries.
  return p.ckey ? `${p.field}:${p.ckey}` : p.field;
}

/**
 * After coalescing, check if undoing would be a noop (prev === current post-modification value).
 * This happens when a user toggles a value back to its original state (e.g. erő 3→4→3).
 */
export function isNoopAfterCoalesce(patches: UndoPatch[], nextValue: unknown): boolean {
  if (patches.length !== 1) return false;
  const p = patches[0];
  if ('op' in p) {
    // Array update: compare prev item with the next array's element at the same position
    if (p.op === 'update') {
      const nextArr = nextValue as unknown[];
      if (!Array.isArray(nextArr) || p.index >= nextArr.length) return false;
      return JSON.stringify(p.prev) === JSON.stringify(nextArr[p.index]);
    }
    // add/remove noop is complex - skip for now
    return false;
  }
  // Scalar: compare prev with nextValue directly
  return JSON.stringify(p.prev) === JSON.stringify(nextValue);
}

export function useUndo(
  karakterRef: React.RefObject<Karakter | null>,
  karakter: Karakter | null,
  setKarakter: React.Dispatch<React.SetStateAction<Karakter | null>>,
  testMode: boolean,
  setTestMode: (v: boolean) => void,
  isDirty: boolean,
  setIsDirty: (v: boolean) => void,
) {
  const [undoStack, setUndoStack] = useState<UndoEntry[]>(loadInitialUndo);

  /**
   * Push an undo entry with minimal inverse patches.
   * If the top entry has the same coalesce key, merge (keep original patch, update leírás).
   * If after merging the stored prev equals nextValue, the entry is a noop and gets dropped.
   *
   * @param nextValue - The value AFTER the current modification (used for noop detection on coalesce).
   */
  const pushUndo = useCallback((leírás: string, patches?: UndoPatch[], nextValue?: unknown) => {
    const k = karakterRef.current;
    if (!k) return;
    if (testMode) setTestMode(false);
    if (!isDirty) setIsDirty(true);

    const entry: UndoEntry = { timestamp: Date.now(), leírás, patches: patches ?? teljesPillanatkép(k) };
    setUndoStack(verem => undoHozzáad(verem, entry, nextValue));
  }, [testMode, isDirty, karakterRef, setTestMode, setIsDirty]);

  /** Sequential undo: apply patches from entry 0 through index (inclusive). */
  const undoTo = useCallback((index: number) => {
    if (!karakter) return;
    let result = { ...karakter };
    for (let i = 0; i <= index; i++) {
      for (const patch of undoStack[i].patches) {
        result = applyPatch(result, patch);
      }
    }
    // Always preserve these fields
    result.jegyzetek = karakter.jegyzetek;
    result.napló = karakter.napló;
    setKarakter(result);
    setUndoStack(prev => prev.slice(index + 1));
  }, [karakter, undoStack, setKarakter]);

  return { undoStack, setUndoStack, pushUndo, undoTo };
}
