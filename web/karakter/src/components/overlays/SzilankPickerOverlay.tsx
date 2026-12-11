import { Ikon } from '../common/Ikon';
import { OverlayPortal } from '../common/OverlayPortal';
import { MD_BASE, REPO_BASE, REPO_RAW_BASE } from '../MdLink';

interface Props {
  current: number;
  max: number;
  onPick: (value: number) => void;
  onClose: () => void;
}

export function SzilankPickerOverlay({ current, max, onPick, onClose }: Props) {
  return (
    <OverlayPortal dismissible onClose={onClose}>
      <div className="kep-prompt overlay-szilank">
        <label className="overlay-label">Szilánk</label>
        <div className="overlay-btn-row">
          {Array.from({ length: max + 1 }, (_, v) => (
            <button key={v} className={`fort-fok-btn ${current === v ? 'active' : ''}`}
              onClick={() => onPick(v)}>{v}</button>
          ))}
        </div>

        <hr className="szilank-divider" />

        <a className="szilank-hub-link" href={MD_BASE + 'szabalyrendszer.md'}
          target="_blank" rel="noopener noreferrer"><Ikon név="könyv" /> Szabályrendszer</a>

        <hr className="szilank-divider" />

        <a className="szilank-hub-link" href={REPO_BASE + 'web/karakter/README.md'}
          target="_blank" rel="noopener noreferrer"><Ikon név="telefon" /> Webapp manuál</a>

        <hr className="szilank-divider" />

        <a className="szilank-hub-link" href={REPO_RAW_BASE + 'segedlet/szilank_segedlet_ingame.pdf?raw=true'}
          target="_blank" rel="noopener noreferrer"><Ikon név="vágólap" /> Segédlet pdf</a>


      </div>
    </OverlayPortal>
  );
}
