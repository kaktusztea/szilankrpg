import { useState } from 'react';
import { Ikon } from '../common/Ikon';
import type { IkonNév } from '../common/Ikon';
import { OverlayPortal } from '../common/OverlayPortal';
import { kirajzolásUtán, useNativDialogus } from '../../hooks/useNativDialogus';
import { ToltoGomb } from './ToltoGomb';

interface Props {
  név: string;
  canShare: boolean;
  onUrlLink: () => void;
  onSaveFile: () => void;
  onShareFile: () => void;
  onQrCode: () => void;
  onClose: () => void;
}

/** 💾 Mentés/Exportálás popup: URL link, JSON fájlba, QR. */
export function SaveOptionsPopup({ név, canShare, onUrlLink, onSaveFile, onShareFile, onQrCode, onClose }: Props) {
  const [saving, setSaving] = useState(false);
  const [showInfo, setShowInfo] = useState(false);
  useNativDialogus(saving, 'blur', onClose);

  function handleSave() {
    setSaving(true);
    kirajzolásUtán(onSaveFile);
  }

  return (
    <OverlayPortal dismissible onClose={onClose}>
      <div className="kep-prompt overlay-menu">
        <label className="overlay-label-center">Mentés - {név}</label>

        <ToltoGomb tölt={saving} onClick={handleSave}>
          <Ikon név="fájl" /> {canShare ? 'JSON háttértárra' : 'JSON fájlba'}
        </ToltoGomb>
        {canShare && <button className="menu-item" onClick={onShareFile}><Ikon név="megosztás" /> JSON megosztása</button>}

        <LinkSor ikon="link" felirat="URL link" onClick={onUrlLink} onInfo={() => setShowInfo(true)} />
        <LinkSor ikon="qr" felirat="QR kód" onClick={onQrCode} onInfo={() => setShowInfo(true)} />

        {showInfo && <KimaradóAdatok onClose={() => setShowInfo(false)} />}
      </div>
    </OverlayPortal>
  );
}

/** Link-based export with an ⓘ: such a link does not carry every field. */
function LinkSor({ ikon, felirat, onClick, onInfo }: { ikon: IkonNév; felirat: string; onClick: () => void; onInfo: () => void }) {
  return (
    <div className="save-row-with-info">
      <button className="menu-item" onClick={onClick}>
        <Ikon név={ikon} /> {felirat}
        <span className="save-info-btn" onClick={e => { e.stopPropagation(); onInfo(); }}>ⓘ</span>
      </button>
    </div>
  );
}

function KimaradóAdatok({ onClose }: { onClose: () => void }) {
  return (
    <div className="save-info-panel" onClick={onClose}>
      <b>URL link / QR kód - nem tartalmazza:</b>
      <ul>
        <li>Előtörténet (szöveges mező)</li>
        <li>Karakter verziók (checkpoint-ok)</li>
        <li>Napló bejegyzések</li>
        <li>Jegyzetek</li>
        <li>Undo előzmények</li>
      </ul>
      <span className="save-info-dismiss">Koppints a bezáráshoz</span>
    </div>
  );
}
