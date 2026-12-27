import { useState } from 'react';
import type { Karakter } from '../engine/types';
import { restoreTruncate, restoreAppend } from '../engine/checkpoint-utils';
import { alapSession } from '../engine/fegyver-id';
import { generateUid } from '../engine/file-ops';

interface Params {
  karakter: Karakter | null;
  setKarakter: (k: Karakter) => void;
  /** Autosave off while an old version is on screen. */
  setViewingMode: (v: boolean) => void;
  /** The character was replaced by a restored / duplicated version (undo reset, dirty flag). */
  onCsere: () => void;
}

/** Viewing an old version (checkpoint) read-only, then leaving, restoring or duplicating it. */
export function useCheckpointNezet({ karakter, setKarakter, setViewingMode, onCsere }: Params) {
  const [nézettId, setNézettId] = useState<string | null>(null);
  /** The full character state from before the first view: the real data while a version is on screen. */
  const [eredeti, setEredeti] = useState<Karakter | null>(null);

  const bázis = eredeti ?? karakter;
  const checkpoint = bázis?.checkpoints.find(c => c.id === nézettId) ?? null;

  function bezár() {
    setEredeti(null);
    setNézettId(null);
    setViewingMode(false);
  }

  function megnyit(id: string) {
    const cp = karakter?.checkpoints.find(c => c.id === id);
    if (!karakter || !cp) return;
    if (!eredeti) setEredeti(karakter);
    // Only the build comes from the version; identity, session and version list stay.
    const { uid, schema_version, checkpoints, session, mentés_dátum } = karakter;
    setKarakter({ ...karakter, ...cp.snapshot, uid, schema_version, checkpoints, session, mentés_dátum });
    setNézettId(id);
    setViewingMode(true);
  }

  function vissza() {
    if (eredeti) setKarakter(eredeti);
    bezár();
  }

  function visszaállít(mód: 'truncate' | 'append'): boolean {
    if (!eredeti || !nézettId) return false;
    setKarakter(mód === 'truncate' ? restoreTruncate(eredeti, nézettId) : restoreAppend(eredeti, nézettId));
    onCsere();
    bezár();
    return true;
  }

  /** The version becomes a new character of its own (new uid, fresh session, no versions). */
  function duplikál(): boolean {
    if (!bázis || !checkpoint) return false;
    const másolat: Karakter = {
      ...bázis,
      ...checkpoint.snapshot,
      uid: generateUid(),
      session: alapSession(checkpoint.snapshot.fegyverek ?? bázis.fegyverek),
      checkpoints: [],
    };
    másolat.becenév = másolat.becenév ? `${másolat.becenév} (dup)` : '';
    setKarakter(másolat);
    onCsere();
    bezár();
    return true;
  }

  return { aktív: nézettId !== null, checkpoint, megnyit, vissza, visszaállít, duplikál };
}
