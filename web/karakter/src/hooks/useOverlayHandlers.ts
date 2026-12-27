import { useState } from 'react';
import type { Karakter, UndoEntry } from '../engine/types';
import type { GameData } from '../engine/data-loader';
import { validateKarakterData } from '../engine/validate';
import { generateUid } from '../engine/file-ops';
import { encodeKarakterUrl, decodeKarakterFromHash, extractHashFromText } from '../engine/url-share';
import { azonosNevűSlot, isSlotFull, upsertSlotEntry } from './slot-utils';
import { njkLimitBlocked } from './njk-slots';
import type { OverlayState, SetOverlay } from './overlay-state';

interface Deps {
  state: OverlayState;
  set: SetOverlay;
  data: GameData;
  karakter: Karakter;
  isDirty: boolean;
  activateKarakter: (k: Karakter, undo?: UndoEntry[]) => void;
  deleteSlot: (uid: string) => void;
}

/**
 * A `KarakterTarOverlays` akció-logikája (karakter létrehozás/betöltés/import/törlés, QR, teszt karakter).
 * Külön a renderelésről: az overlay komponens így csak a megjelenítést kapcsolja.
 */
export function useOverlayHandlers({ state: s, set, data, karakter, isDirty, activateKarakter, deleteSlot }: Deps) {
  const [qrPopup, setQrPopup] = useState<{ url: string; név: string; tsz: number } | null>(null);

  const handleQrCode = (uid: string) => {
    const charData = localStorage.getItem(`szilank_char_${uid}`);
    if (!charData) return;
    try {
      const parsed = JSON.parse(charData) as Karakter;
      setQrPopup({ url: encodeKarakterUrl(parsed), név: parsed.becenév || parsed.név || 'Névtelen', tsz: parsed.tsz });
    } catch {
      set('toast', { msg: 'Hiba a QR kód generálásakor.', type: 'error' });
    }
  };

  const handleSlotDelete = () => {
    deleteSlot(s.slotDeleteTarget!.uid);
    set('slotDeleteTarget', null);
  };

  /** "Új" button: a full store cannot take one more, otherwise a confirmation comes first. */
  const handleNewBtn = () => {
    set('showSlotList', false);
    if (isSlotFull()) set('slotLimit', 'total');
    else set('showNewConfirm', true);
  };

  const handleNewChar = () => {
    activateKarakter({ ...data.emptyKarakter, uid: generateUid() });
    set('showNewConfirm', false);
  };

  const handleSlotLoad = (k: Karakter, undo: UndoEntry[]) => {
    activateKarakter(k, undo);
    set('showSlotList', false);
  };

  const loadTestKarakter = () => {
    const refErr = validateKarakterData(data.testKarakter, data);
    if (refErr) { set('showTestConfirm', false); set('loadError', `Teszt karakter hiba: ${refErr}`); return; }
    activateKarakter(data.testKarakter);
    set('showTestConfirm', false);
  };

  /** Teszt karakter gomb: ha már aktív → alapállapotba, egyébként megerősítés (ha van mit veszíteni). */
  const handleTestBtn = () => {
    const testUid = data.testKarakter.uid;
    set('showSlotList', false);
    if (testUid && karakter.uid === testUid) {
      loadTestKarakter();
      set('toast', { msg: 'Teszt karakter alapállapotba állítva', type: 'success' });
    } else if (!isDirty) {
      loadTestKarakter();     // érintetlen üres karakter → nincs mit elveszíteni
    } else {
      set('showTestConfirm', true);
    }
  };

  /** Vágólap import: teljes URL vagy önálló hash. */
  const handleClipboardImport = (text: string) => {
    const hash = extractHashFromText(text);
    if (!hash) {
      set('toast', { msg: 'A vágólap nem tartalmaz karakter linket.', type: 'error' });
      return;
    }

    const result = decodeKarakterFromHash(hash);
    if ('error' in result) {
      set('loadError', result.error);   // többsoros (pl. elavult sémaverzió) → hiba-overlay
      return;
    }

    const k = {
      ...result.karakter,
      uid: generateUid(),
      mentés_dátum: '',
    };

    // Név + TSz egyezés → a user döntsön (felülírás / új példány)
    const match = azonosNevűSlot(k);
    if (match) {
      set('importConfirm', { karakter: k, matchUid: match.uid });
      return;
    }
    if (isSlotFull()) { set('showSlotList', false); set('slotLimit', 'total'); return; }
    if (njkLimitBlocked(k.jk)) { set('showSlotList', false); set('slotLimit', 'njk'); return; }

    activateKarakter(k);
    upsertSlotEntry(k);   // azonnal látszódjon a Karakterek hubban (ne az autosave-re várjon)
    set('toast', { msg: `Karakter importálva: ${k.név} (${k.tsz}sz)`, type: 'success' });
  };

  return {
    qrPopup, setQrPopup,
    handleQrCode, handleSlotDelete, handleNewBtn, handleNewChar, handleSlotLoad,
    loadTestKarakter, handleTestBtn, handleClipboardImport,
  };
}
