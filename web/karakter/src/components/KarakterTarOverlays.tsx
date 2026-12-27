import type { Karakter } from '../engine/types';
import type { GameData } from '../engine/data-loader';
import { downloadFile, shareFile, type BetöltöttKarakter } from '../engine/file-ops';
import { restoreBackup } from '../hooks/backup-restore';
import type { OverlayState, SetOverlay } from '../hooks/overlay-state';
import type { KarakterActions } from '../hooks/useKarakterActions';
import { useOverlayHandlers } from '../hooks/useOverlayHandlers';
import {
  NewCharConfirmOverlay, TestConfirmOverlay, SlotListOverlay, SlotDeleteOverlay, SaveFileOverlay,
  SharePopupOverlay, ImportConfirmOverlay, SlotLimitOverlay, BackupRestoreOverlay, QrCodePopup,
} from './overlays';

interface Props {
  state: OverlayState;
  setState: SetOverlay;
  data: GameData;
  karakter: Karakter;
  actions: KarakterActions;
  /** Játék módban a karakter-tár Másolat / Törlés gombjai inaktívak. */
  gameMode: boolean;
  isDirty: boolean;
}

/** The character store and everything that opens from it: new, delete, save, share, import, backup. */
export function KarakterTarOverlays({ state: s, setState: set, data, karakter, actions, gameMode, isDirty }: Props) {
  const {
    qrPopup, setQrPopup,
    handleQrCode, handleSlotDelete, handleNewBtn, handleNewChar, handleSlotLoad,
    loadTestKarakter, handleTestBtn, handleClipboardImport,
  } = useOverlayHandlers({ state: s, set, data, karakter, isDirty, activateKarakter: actions.activateKarakter, deleteSlot: actions.deleteSlot });

  function handleRestore(selected: BetöltöttKarakter[]) {
    const restored = restoreBackup(selected);
    if (restored) actions.activateKarakter(restored.karakter, restored.undo);
    set('backupRestore', null);
    set('toast', { msg: `${selected.length} karakter betöltve`, type: 'success' });
  }

  return (
    <>
      {s.showNewConfirm && <NewCharConfirmOverlay onConfirm={handleNewChar} />}
      {s.showTestConfirm && <TestConfirmOverlay onConfirm={loadTestKarakter} />}

      {s.showSlotList && (
        <SlotListOverlay
          activeUid={karakter.uid}
          gameMode={gameMode}
          newDisabled={!isDirty}
          onLoad={handleSlotLoad}
          onLoadError={msg => set('loadError', msg)}
          onDelete={(uid, név) => set('slotDeleteTarget', { uid, név })}
          onDuplicate={actions.duplicateSlot}
          onShare={actions.shareSlotUrl}
          onQrCode={handleQrCode}
          onSaveFile={uid => actions.saveSlotToFile(uid, 'download')}
          onShareFile={uid => actions.saveSlotToFile(uid, 'share')}
          onFileLoad={async () => { await actions.loadKarakter(); set('showSlotList', false); }}
          onClipboardImport={handleClipboardImport}
          onNew={handleNewBtn}
          onSave={actions.mindMentése}
          onTest={handleTestBtn}
          onFullscreenHint={() => { set('showSlotList', false); set('showFullscreenHint', true); }}
          onClose={() => set('showSlotList', false)}
        />
      )}
      {s.slotDeleteTarget && (
        <SlotDeleteOverlay név={s.slotDeleteTarget.név} onConfirm={handleSlotDelete} onClose={() => set('slotDeleteTarget', null)} />
      )}

      {s.saveFile && (
        <SaveFileOverlay
          filename={s.saveFile.filename}
          blob={s.saveFile.blob}
          onShare={(b, f) => { shareFile(b, f); set('saveFile', null); }}
          onDownload={(b, f) => { downloadFile(b, f); set('saveFile', null); }}
          onClose={() => set('saveFile', null)}
        />
      )}
      {s.sharePopup && <SharePopupOverlay {...s.sharePopup} onClose={() => set('sharePopup', null)} />}
      {qrPopup && <QrCodePopup {...qrPopup} onClose={() => setQrPopup(null)} />}

      {s.importConfirm && (
        <ImportConfirmOverlay
          karakter={s.importConfirm.karakter}
          onOverwrite={() => actions.importKarakter(s.importConfirm!.karakter, s.importConfirm!.matchUid)}
          onNewCopy={() => actions.importKarakter(s.importConfirm!.karakter, false)}
          onCancel={() => set('importConfirm', null)}
        />
      )}
      {s.slotLimit && <SlotLimitOverlay kind={s.slotLimit} onClose={() => set('slotLimit', null)} />}
      {s.backupRestore && <BackupRestoreOverlay {...s.backupRestore} onRestore={handleRestore} onClose={() => set('backupRestore', null)} />}
    </>
  );
}
