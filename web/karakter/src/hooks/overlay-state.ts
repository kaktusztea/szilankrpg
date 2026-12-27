import type { Karakter } from '../engine/types';
import type { BetöltöttKarakter, MentésFájl } from '../engine/file-ops';

/** 'total' = összes karakter limit, 'njk' = tárolt NJK limit */
export type SlotLimitKind = 'total' | 'njk';

/** Which app-level overlay is open, with its data. */
export interface OverlayState {
  showSzilánkPicker: boolean;
  showSlotList: boolean;
  slotDeleteTarget: { uid: string; név: string } | null;
  saveFile: MentésFájl | null;
  loadError: string;
  /** Non-blocking warning about the opened character. */
  figyelmeztetés: string;
  showFullscreenHint: boolean;
  showNewConfirm: boolean;
  showTestConfirm: boolean;
  showUndo: boolean;
  undoSelected: number | null;
  overlayScreen: boolean;
  sharePopup: { név: string; copied: boolean; url?: string } | null;
  toast: { msg: string; type: 'success' | 'error' } | null;
  importConfirm: { karakter: Karakter; matchUid: string } | null;
  slotLimit: SlotLimitKind | null;
  backupRestore: { karakterek: BetöltöttKarakter[]; dátum: string } | null;
}

export type SetOverlay = <K extends keyof OverlayState>(key: K, value: OverlayState[K]) => void;
