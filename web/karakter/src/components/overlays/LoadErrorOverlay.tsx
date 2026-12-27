import { OverlayPortal } from '../common/OverlayPortal';

interface Props {
  cím?: string;
  message: string;
  onClose: () => void;
}

export function LoadErrorOverlay({ cím = 'Betöltési hiba', message, onClose }: Props) {
  return (
    <OverlayPortal>
      <div className="kep-prompt overlay-confirm">
        <label className="overlay-label overlay-label-error">{cím}</label>
        <span className="overlay-desc overlay-desc-pre">{message}</span>
        <button className="btn-del-confirm overlay-ok-btn" onClick={onClose}>OK</button>
      </div>
    </OverlayPortal>
  );
}
