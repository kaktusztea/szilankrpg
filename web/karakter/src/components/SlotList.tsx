import { useState } from 'react';
import type { Karakter, UndoEntry } from '../engine/types';
import { Ikon, type IkonNév } from './common/Ikon';
import { APP_VERSION } from '../version';
import { readSlots, loadSlotKarakter, removeSlotData, slotNevek, type SlotEntry } from '../hooks/slot-utils';
import { kirajzolásUtán, useNativDialogus } from '../hooks/useNativDialogus';
import { SlotRow } from './SlotRow';
import { SaveOptionsPopup } from './overlays/SaveOptionsPopup';
import { ImportOptionsPopup } from './overlays/ImportOptionsPopup';

interface Props {
  activeUid: string | undefined;
  onLoad: (karakter: Karakter, undo: UndoEntry[]) => void;
  /** Betöltési hiba (pl. elavult sémaverzió) megjelenítése. */
  onLoadError: (msg: string) => void;
  onDelete: (uid: string, név: string) => void;
  onShare: (uid: string) => void;
  onQrCode: (uid: string) => void;
  onSaveFile: (uid: string) => void;
  onShareFile: (uid: string) => void;
  onDuplicate: (uid: string) => void;
  gameMode: boolean;
  onFileLoad: () => void;
  onClipboardImport: (text: string) => void;
  onNew: () => void;
  onSave: () => void;
  newDisabled: boolean;
  onTest: () => void;
  onFullscreenHint: () => void;
  onClose: () => void;
}

type SlotPopup = { fajta: 'import' } | { fajta: 'mentés'; uid: string };

export function SlotList({
  activeUid, onLoad, onLoadError, onDelete, onShare, onQrCode, onSaveFile, onShareFile, onDuplicate, gameMode,
  onFileLoad, onClipboardImport, onNew, onSave, newDisabled, onTest, onFullscreenHint, onClose,
}: Props) {
  const [popup, setPopup] = useState<SlotPopup | null>(null);
  const canShare = typeof navigator.share === 'function';

  const slots = readSlots().sort((a, b) => b.mentés_dátum.localeCompare(a.mentés_dátum));
  const nevek = slotNevek(slots);
  const játékosok = slots.filter(s => s.jk !== false);
  const nemJátékosok = slots.filter(s => s.jk === false);

  function loadSlot(uid: string) {
    const loaded = loadSlotKarakter(uid);
    if (!loaded) return;
    if ('error' in loaded) {
      removeSlotData(uid);
      onLoadError(loaded.error);
    } else {
      onLoad(loaded.karakter, loaded.undo);
    }
  }

  function bezárMajd(akció: (uid: string) => void, uid: string) {
    setPopup(null);
    akció(uid);
  }

  function handleSaveFile(uid: string) {
    // Desktop: SaveOptionsPopup keeps its spinner until the native dialog opens, then closes itself.
    if (canShare) setPopup(null);
    onSaveFile(uid);
  }

  const sorok = (lista: SlotEntry[]) => lista.map(s => (
    <SlotRow key={s.uid} slot={s} displayName={nevek.get(s.uid)!} active={activeUid === s.uid} gameMode={gameMode}
      onLoad={loadSlot} onSaveOptions={uid => setPopup({ fajta: 'mentés', uid })} onDuplicate={onDuplicate} onDelete={onDelete} />
  ));

  return (
    <>
      <div className="slot-actions slot-actions-top">
        <TárGomb ikon="új" felirat="Új" title="Új karakter" tiltva={newDisabled} onClick={onNew} />
        <TárGomb ikon="import" felirat="Importálás" title="Importálás" onClick={() => setPopup({ fajta: 'import' })} />
        <MindMentése tiltva={newDisabled} vanÁtmenet={!canShare} onSave={onSave} onClose={onClose} />
      </div>

      <div className="slot-list">
        {slots.length === 0 && <span className="slot-empty">Nincs mentett karakter</span>}
        {nemJátékosok.length === 0 ? sorok(játékosok) : (
          <>
            {játékosok.length > 0 && <SlotSzekció cím="Játékos karakterek">{sorok(játékosok)}</SlotSzekció>}
            <SlotSzekció cím="Nem Játékos karakterek">{sorok(nemJátékosok)}</SlotSzekció>
          </>
        )}
      </div>

      <div className="menu-footer">
        <button className="menu-test-chip" title="Teszt karakter betöltése" onClick={onTest}>Teszt</button>
        <span className="menu-build">{APP_VERSION}</span>
        <TeljesKépernyőGomb onHint={onFullscreenHint} onClose={onClose} />
      </div>

      {popup?.fajta === 'mentés' && (
        <SaveOptionsPopup
          név={nevek.get(popup.uid) ?? 'Névtelen'}
          canShare={canShare}
          onUrlLink={() => bezárMajd(onShare, popup.uid)}
          onSaveFile={() => handleSaveFile(popup.uid)}
          onShareFile={() => bezárMajd(onShareFile, popup.uid)}
          onQrCode={() => bezárMajd(onQrCode, popup.uid)}
          onClose={() => setPopup(null)}
        />
      )}
      {popup?.fajta === 'import' && (
        <ImportOptionsPopup
          onFileLoad={onFileLoad}
          onClipboardLoad={text => { setPopup(null); onClipboardImport(text); }}
          onClose={() => setPopup(null)}
        />
      )}
    </>
  );
}

interface TárGombProps {
  ikon: IkonNév;
  felirat: string;
  title: string;
  tiltva?: boolean;
  tölt?: boolean;
  onClick: () => void;
}

/** Button of the top row. `aria-disabled` instead of `disabled`: the tooltip stays available. */
function TárGomb({ ikon, felirat, title, tiltva = false, tölt = false, onClick }: TárGombProps) {
  const inaktív = tiltva || tölt;
  return (
    <button className={`menu-item slot-file-btn${tiltva ? ' is-disabled' : ''}`} aria-disabled={inaktív || undefined} title={title}
      onClick={() => { if (!inaktív) onClick(); }}>
      {tölt
        ? <span className="slot-btn-spinner" />
        : <><span className="slot-btn-icon"><Ikon név={ikon} /></span><span className="slot-btn-label">{felirat}</span></>}
    </button>
  );
}

interface MindMentéseProps {
  tiltva: boolean;
  /** Desktop: spinner until the native save dialog opens. On mobile `onSave` opens an overlay at once. */
  vanÁtmenet: boolean;
  onSave: () => void;
  onClose: () => void;
}

function MindMentése({ tiltva, vanÁtmenet, onSave, onClose }: MindMentéseProps) {
  const [ment, setMent] = useState(false);
  useNativDialogus(ment, 'blur', onClose);

  function handleClick() {
    if (!vanÁtmenet) { onSave(); return; }
    setMent(true);
    kirajzolásUtán(onSave);
  }

  return <TárGomb ikon="csomag" felirat="Összes mentése" title="Összes karakter mentése" tiltva={tiltva} tölt={ment} onClick={handleClick} />;
}

function SlotSzekció({ cím, children }: { cím: string; children: React.ReactNode }) {
  return (
    <div className="slot-section">
      <div className="slot-section-title">{cím}</div>
      {children}
    </div>
  );
}

/** Fullscreen toggle; where the browser has none (iOS), a hint about the home screen icon, unless already started from there. */
function TeljesKépernyőGomb({ onHint, onClose }: { onHint: () => void; onClose: () => void }) {
  const telepítve = window.matchMedia('(display-mode: standalone)').matches;
  if (!document.fullscreenEnabled && telepítve) return null;

  function vált() {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen();
    onClose();
  }

  return (
    <button className="menu-fs-chip" title="Teljes képernyő" onClick={document.fullscreenEnabled ? vált : onHint}>
      <Ikon név="teljesképernyő" />
    </button>
  );
}
