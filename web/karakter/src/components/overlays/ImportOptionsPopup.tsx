import { useRef, useState } from 'react';
import { Ikon } from '../common/Ikon';
import { OverlayPortal } from '../common/OverlayPortal';
import { kirajzolásUtán, useNativDialogus } from '../../hooks/useNativDialogus';
import { qrKépből, type QrOlvasás } from '../../engine/qr-kep';
import { ToltoGomb } from './ToltoGomb';

const QR_HIBA = {
  nincs_qr: 'Nem található QR kód a képen.',
  olvashatatlan: 'A képfájl nem olvasható.',
};

interface Props {
  onFileLoad: () => void;
  onClipboardLoad: (text: string) => void;
  onClose: () => void;
}

/** 📥 Importálás popup: JSON fájlból, vágólapról, vagy QR kód képfájlból. */
export function ImportOptionsPopup({ onFileLoad, onClipboardLoad, onClose }: Props) {
  const [clipError, setClipError] = useState('');
  const [qrError, setQrError] = useState('');
  const [loadingFile, setLoadingFile] = useState(false);
  const [loadingQr, setLoadingQr] = useState(false);
  const qrInputRef = useRef<HTMLInputElement>(null);

  // The popup closes when the JSON dialog opens. The QR image picker needs it alive for its onChange.
  useNativDialogus(loadingFile, 'blur', onClose);
  useNativDialogus(loadingQr, 'focus', () => setLoadingQr(false));

  function handleFileLoad() {
    setLoadingFile(true);
    kirajzolásUtán(onFileLoad);
  }

  function handleQrPick() {
    setLoadingQr(true);
    kirajzolásUtán(() => qrInputRef.current?.click());
  }

  function átad(olvasás: QrOlvasás, setHiba: (msg: string) => void) {
    if ('szöveg' in olvasás) onClipboardLoad(olvasás.szöveg);
    else setHiba(QR_HIBA[olvasás.hiba]);
  }

  async function handleQrImageSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const input = e.target;
    const file = input.files?.[0];
    setQrError('');
    if (!file) return;
    átad(await qrKépből(file), setQrError);
    input.value = ''; // the same file can be picked again
  }

  async function handleClipboard() {
    setClipError('');
    const szöveg = await vágólapSzöveg();
    if (szöveg) { onClipboardLoad(szöveg); return; }
    try {
      const kép = await vágólapKép();
      if (kép) átad(await qrKépből(kép), setClipError);
      else setClipError('A vágólap üres.');
    } catch {
      setClipError('Nincs hozzáférés a vágólaphoz.');
    }
  }

  return (
    <OverlayPortal dismissible onClose={onClose}>
      <div className="kep-prompt overlay-menu">
        <label className="overlay-label-center">Importálás</label>

        <ToltoGomb tölt={loadingFile} onClick={handleFileLoad}><Ikon név="mappa" /> JSON fájlból</ToltoGomb>
        <ToltoGomb tölt={loadingQr} onClick={handleQrPick}><Ikon név="qr" /> QR kód képfájlból</ToltoGomb>
        <input ref={qrInputRef} type="file" accept="image/*" hidden onChange={handleQrImageSelect} />

        <button className="menu-item" onClick={handleClipboard}>
          <Ikon név="vágólap" /> Vágólapról<span className="slot-btn-label import-sub-hint">(URL / QR)</span>
        </button>

        {clipError && <span className="import-clip-error">{clipError}</span>}
        {qrError && <span className="import-clip-error">{qrError}</span>}
      </div>
    </OverlayPortal>
  );
}

/** Text on the clipboard; empty when there is none or the browser does not hand it over. */
async function vágólapSzöveg(): Promise<string> {
  try {
    return (await navigator.clipboard.readText()).trim();
  } catch {
    return '';
  }
}

/** First image on the clipboard (e.g. a copied QR code). Throws when the browser denies access. */
async function vágólapKép(): Promise<Blob | null> {
  for (const item of await navigator.clipboard.read()) {
    const képTípus = item.types.find(t => t.startsWith('image/'));
    if (képTípus) return item.getType(képTípus);
  }
  return null;
}
