import { useMemo, useState } from 'react';
import { renderSVG } from 'uqr';
import { Ikon } from '../common/Ikon';
import { OverlayPortal } from '../common/OverlayPortal';
import { useHint } from '../../hooks/useHint';
import { kirajzolásUtán, useNativDialogus } from '../../hooks/useNativDialogus';
import { downloadFile } from '../../engine/file-ops';
import { QR_OPTS, qrPng, vászonMérgezett } from '../../engine/qr-kep';
import { HINT_DURATION_MS } from '../../ui-constants';
import { ToltoGomb } from './ToltoGomb';

interface Props {
  url: string;
  név: string;
  tsz: number;
  onClose: () => void;
}

const PNG_SIZE = 512;
const isCanvasPoisoned = vászonMérgezett();

const qrSvg = (url: string, pixelSize: number) =>
  renderSVG(url, { ...QR_OPTS, pixelSize, whiteColor: '#ffffff', blackColor: '#000000' });

/** QR kód popup - karakter URL megjelenítése beolvasható QR kódként. */
export function QrCodePopup({ url, név, tsz, onClose }: Props) {
  return (
    <OverlayPortal dismissible onClose={onClose}>
      <div className="kep-prompt overlay-menu qr-popup">
        <label className="overlay-label-center">QR kód - {név}</label>
        {isCanvasPoisoned ? <QrKépként url={url} név={név} /> : <QrMentéssel url={url} név={név} tsz={tsz} />}
      </div>
    </OverlayPortal>
  );
}

/** Poisoned canvas: an <img>, so that the browser's own context menu offers "Save image as". */
function QrKépként({ url, név }: { url: string; név: string }) {
  const src = useMemo(() => `data:image/svg+xml;base64,${btoa(qrSvg(url, 10))}`, [url]);
  return (
    <>
      <div className="qr-popup-svg qr-popup-svg-img" onContextMenu={e => e.stopPropagation()}>
        <img src={src} alt={`QR kód: ${név}`} width="260" height="260" />
      </div>
      <div className="qr-popup-warning">
        A böngésző fingerprint védelme megakadályozza a kép másolását. Jobb klikk → „Kép mentése másként" az SVG mentéséhez, vagy kapcsold ki: <code>privacy.resistFingerprinting</code>
      </div>
    </>
  );
}

function QrMentéssel({ url, név, tsz }: { url: string; név: string; tsz: number }) {
  const [saving, setSaving] = useState(false);
  const { hint, showHint } = useHint(HINT_DURATION_MS);
  useNativDialogus(saving, 'blur', () => setSaving(false));

  const canShare = typeof navigator.share === 'function';
  const filename = `szilank_qr_${név.replace(/\s+/g, '_')}.png`;
  const cím = `Szilánk - ${név}`;
  const svg = useMemo(() => qrSvg(url, 4), [url]);
  const png = () => qrPng(url, PNG_SIZE, `${név} - ${tsz}. szint`);

  function handleDownload() {
    setSaving(true);
    kirajzolásUtán(async () => {
      try {
        downloadFile(await png(), filename);
      } catch {
        setSaving(false);
      }
    });
  }

  async function handleShare() {
    try {
      const file = new File([await png()], filename, { type: 'image/png' });
      await navigator.share({ title: cím, files: [file] });
    } catch (e) {
      // User cancelled (iOS AbortError) - do NOT retry with URL fallback
      if ((e as { name?: string } | null)?.name === 'AbortError') return;
      // Fallback: share URL only (files not supported on this platform)
      try { await navigator.share({ title: cím, url }); } catch { /* cancelled */ }
    }
  }

  return (
    <>
      <div className="qr-popup-svg" dangerouslySetInnerHTML={{ __html: svg }} />
      <div className="qr-popup-actions">
        <button type="button" className="qr-popup-chip qr-popup-chip-disabled" title="Még nem implementált" onClick={() => showHint('Még nem implementált')}>
          <Ikon név="vágólap" /> Vágólapra
        </button>
        <ToltoGomb className="qr-popup-chip" tölt={saving} onClick={handleDownload}><Ikon név="mentés" /> PNG fájlba</ToltoGomb>
        {canShare && (
          <button type="button" className="qr-popup-chip" onClick={handleShare}><Ikon név="megosztás" /> Megosztás</button>
        )}
      </div>
      {hint && <div className="qr-popup-hint">{hint}</div>}
    </>
  );
}
