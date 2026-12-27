import { useCallback } from 'react';
import type { Karakter, StoredKarakter, UndoEntry } from '../engine/types';
import type { GameData } from '../engine/data-loader';
import { generateUid, duplicateKarakter as dupKarakter, karakterFájl, biztonságiMentésFájl, loadKarakterFromFile, downloadFile, shareFile } from '../engine/file-ops';
import { encodeKarakterUrl } from '../engine/url-share';
import type { SetOverlay } from './overlay-state';
import { sanitizeUndo } from './useUndo';
import { isSlotFull, isUidTaken, readSlots, removeSlotData, upsertSlotEntry, loadSlotKarakter } from './slot-utils';
import { njkLimitBlocked } from './njk-slots';

interface Deps {
  data: GameData | null;
  karakter: Karakter | null;
  setKarakter: React.Dispatch<React.SetStateAction<Karakter | null>>;
  setUndoStack: React.Dispatch<React.SetStateAction<UndoEntry[]>>;
  setTestMode: (v: boolean) => void;
  setIsDirty: (v: boolean) => void;
  setOverlay: SetOverlay;
  /** Duplikálás után (az új karakter már aktív): pl. a Becenév + Név szerkesztő megnyitása. */
  onDuplicated?: () => void;
}

/** Load, import, share, save, duplicate and delete characters of the character store. */
export function useKarakterActions({ data, karakter, setKarakter, setUndoStack, setTestMode, setIsDirty, setOverlay, onDuplicated }: Deps) {

  /**
   * Egy karakter aktívvá tétele: state csere + undo stack + teszt mód ki + dirty.
   * Minden betöltési/import/duplikálási út ezen megy át.
   */
  const activateKarakter = useCallback((k: Karakter, undo: UndoEntry[] = []) => {
    setKarakter(k);
    setUndoStack(undo);
    setTestMode(false);
    setIsDirty(true);
  }, [setKarakter, setUndoStack, setTestMode, setIsDirty]);

  const importKarakter = useCallback((k: Karakter, overwriteUid: string | false) => {
    if (!overwriteUid && isSlotFull()) { setOverlay('slotLimit', 'total'); setOverlay('importConfirm', null); return; }
    if (njkLimitBlocked(k.jk, overwriteUid || null)) { setOverlay('slotLimit', 'njk'); setOverlay('importConfirm', null); return; }
    const final = {
      ...k,
      // "Új példány" (overwriteUid === false): ütköző uid-nál friss uid kell,
      // különben a meglévő karaktert írnánk felül a "másolat" helyett.
      uid: overwriteUid || (k.uid && !isUidTaken(k.uid) ? k.uid : generateUid()),
    };
    // Felülírásnál a karakter azonnal a helyére kerül; a slot entry mindkét
    // úton azonnal frissül, hogy a Karakterek hub ne az autosave-re várjon.
    if (overwriteUid) localStorage.setItem(`szilank_char_${overwriteUid}`, JSON.stringify(final));
    upsertSlotEntry(final);
    activateKarakter(final);
    setOverlay('toast', { msg: `Karakter importálva: ${k.név} (${k.tsz}sz)`, type: 'success' });
    setOverlay('importConfirm', null);
  }, [activateKarakter, setOverlay]);

  async function shareSlotUrl(slotUid: string) {
    const charData = localStorage.getItem(`szilank_char_${slotUid}`);
    if (!charData) return;
    try {
      const parsed = JSON.parse(charData) as Karakter;
      const url = encodeKarakterUrl(parsed);
      let copied = false;
      try { await navigator.clipboard.writeText(url); copied = true; } catch { /* clipboard blocked */ }
      setOverlay('sharePopup', { név: parsed.név || 'Névtelen', copied, url });
    } catch { setOverlay('toast', { msg: 'Hiba az URL generálásakor.', type: 'error' }); }
  }

  // Save a single stored slot to a file (download or share) - operates on the given slot, not the active character
  async function saveSlotToFile(slotUid: string, action: 'download' | 'share') {
    const charData = localStorage.getItem(`szilank_char_${slotUid}`);
    if (!charData) return;
    let parsed: StoredKarakter;
    try { parsed = JSON.parse(charData); } catch { setOverlay('toast', { msg: 'Hiba a mentés generálásakor.', type: 'error' }); return; }
    const { blob, filename } = karakterFájl(parsed, sanitizeUndo(parsed._undo));
    if (action === 'download') downloadFile(blob, filename);
    else await shareFile(blob, filename);
  }

  // Duplicate a specific stored slot (not necessarily the active character); the duplicate becomes active
  function duplicateSlot(uid: string) {
    if (isSlotFull()) { setOverlay('slotLimit', 'total'); return; }
    const charData = localStorage.getItem(`szilank_char_${uid}`);
    if (!charData) return;
    let parsed: Karakter;
    try { parsed = JSON.parse(charData); } catch { setOverlay('toast', { msg: 'Hiba a duplikáláskor.', type: 'error' }); return; }
    if (njkLimitBlocked(parsed.jk)) { setOverlay('slotLimit', 'njk'); return; }
    const dup = dupKarakter(parsed);
    activateKarakter(dup);
    setOverlay('showSlotList', false);
    onDuplicated?.();
  }

  function mindMentése() {
    const { blob, filename } = biztonságiMentésFájl();
    // Desktop (no Web Share API): only "Helyi mentés" would show - skip the
    // overlay and download directly. Mobile keeps the share/download choice.
    if (typeof navigator.share !== 'function') { downloadFile(blob, filename); return; }
    setOverlay('saveFile', { blob, filename });
  }

  function deleteSlot(uid: string) {
    removeSlotData(uid);
    if (karakter?.uid !== uid) return;
    // The active character is gone: the first remaining one, or an empty sheet.
    const [első] = readSlots();
    const next = első ? loadSlotKarakter(első.uid) : null;
    if (next && 'karakter' in next) {
      setKarakter(next.karakter);
      setUndoStack(next.undo);
    } else if (data) {
      setKarakter({ ...data.emptyKarakter, uid: generateUid() });
      setUndoStack([]);
      setIsDirty(false);
    }
  }

  async function loadKarakter() {
    if (!data) return;
    const result = await loadKarakterFromFile(data);
    if ('error' in result) { setOverlay('loadError', result.error); return; }

    if (result.type === 'backup') {
      // Open backup restore overlay - let user pick which characters to restore
      setOverlay('backupRestore', { karakterek: result.karakterek, dátum: result.dátum });
      return;
    }

    // Single character load - check uid collision
    if (isUidTaken(result.karakter.uid)) {
      setOverlay('importConfirm', { karakter: result.karakter, matchUid: result.karakter.uid });
    } else {
      if (isSlotFull()) { setOverlay('slotLimit', 'total'); return; }
      if (njkLimitBlocked(result.karakter.jk)) { setOverlay('slotLimit', 'njk'); return; }
      activateKarakter(result.karakter, result.undo);
    }
  }

  return { activateKarakter, importKarakter, shareSlotUrl, saveSlotToFile, duplicateSlot, mindMentése, loadKarakter, deleteSlot };
}

export type KarakterActions = ReturnType<typeof useKarakterActions>;
