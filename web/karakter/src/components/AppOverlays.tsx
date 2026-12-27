import type { Karakter, PushUndo, SetSession, UndoEntry } from '../engine/types';
import type { GameData } from '../engine/data-loader';
import type { OverlayState, SetOverlay } from '../hooks/overlay-state';
import { SzilankPickerOverlay, UndoOverlay, LoadErrorOverlay, FullscreenHintOverlay, OverlayScreenOverlay, ToastOverlay } from './overlays';

interface Props {
  state: OverlayState;
  setState: SetOverlay;
  data: GameData;
  karakter: Karakter;
  setKarakter: React.Dispatch<React.SetStateAction<Karakter | null>>;
  setSession: SetSession;
  pushUndo: PushUndo;
  undoStack: UndoEntry[];
  setUndoStack: React.Dispatch<React.SetStateAction<UndoEntry[]>>;
  undoTo: (index: number) => void;
  onViewCheckpoint: (id: string) => void;
}

/** Overlays about the open character and app messages. The character store has its own: `KarakterTarOverlays`. */
export function AppOverlays({
  state: s, setState: set, data, karakter, setKarakter, setSession, pushUndo, undoStack, setUndoStack, undoTo, onViewCheckpoint,
}: Props) {
  const { session } = karakter;

  function setSzilánk(szilánk: number) {
    pushUndo(`Szilánk: ${session.szilánk} → ${szilánk}`, [{ field: 'session', prev: session, ckey: 'szilánk' }], { ...session, szilánk });
    setSession(prev => ({ ...prev, szilánk }));
    set('showSzilánkPicker', false);
  }

  function undoBezár() {
    set('showUndo', false);
    set('undoSelected', null);
  }

  return (
    <>
      {s.showSzilánkPicker && (
        <SzilankPickerOverlay current={session.szilánk} max={data.konstansok.szilánk_max} onPick={setSzilánk} onClose={() => set('showSzilánkPicker', false)} />
      )}
      {s.showUndo && (
        <UndoOverlay
          entries={undoStack}
          selected={s.undoSelected}
          onSelect={i => set('undoSelected', i)}
          onApply={() => { if (s.undoSelected !== null) undoTo(s.undoSelected); undoBezár(); }}
          onReset={() => { setUndoStack([]); undoBezár(); }}
          onClose={undoBezár}
        />
      )}
      {s.loadError && <LoadErrorOverlay message={s.loadError} onClose={() => set('loadError', '')} />}
      {s.figyelmeztetés && <LoadErrorOverlay cím="⚠ Figyelmeztetés" message={s.figyelmeztetés} onClose={() => set('figyelmeztetés', '')} />}
      {s.showFullscreenHint && <FullscreenHintOverlay onClose={() => set('showFullscreenHint', false)} />}
      {s.overlayScreen && (
        <OverlayScreenOverlay karakter={karakter} setKarakter={setKarakter} data={data} onClose={() => set('overlayScreen', false)} onViewCheckpoint={onViewCheckpoint} />
      )}
      {s.toast && <ToastOverlay msg={s.toast.msg} type={s.toast.type} />}
    </>
  );
}
