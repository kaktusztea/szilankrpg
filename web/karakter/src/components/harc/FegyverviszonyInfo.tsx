import { useState } from 'react';
import { Ikon } from '../common/Ikon';
import { PopupOverlay } from '../PopupOverlay';
import type { FegyverExtraDef } from '../../engine/data-types';

/** The data text's Fegyverhátrány phrase: shown in the muted brick red of the Fegyverhátrány state (`.fv-hatrany`). */
const HÁTRÁNY = /(Fegyverviszony: Fegyverhátrány)/;

/**
 * Blinking lightbulb next to the Fegyverviszony label (Harc fül): a weapon extra forces the Fegyverviszony
 * (Beszorítva + Beszorítható fegyver, md/065_03_03). The popup shows the extras' rule text from the data.
 * Lives inside the (div) field button: clicks / keys must not reach it.
 */
export function FegyverviszonyInfo({ extrák }: { extrák: FegyverExtraDef[] }) {
  const [nyitva, setNyitva] = useState(false);
  return (
    <>
      <button type="button" className="fv-info-btn" title="Fegyverviszony szabály" aria-label="Fegyverviszony szabály"
        onClick={e => { e.stopPropagation(); setNyitva(true); }} onKeyDown={e => e.stopPropagation()}>
        <Ikon név="infó" />
      </button>
      {nyitva && (
        <PopupOverlay onClose={() => setNyitva(false)} className="kep-prompt fv-info-popup">
          <div className="ke-dobas-header">Fegyverviszony</div>
          {extrák.map(e => (
            <div key={e.id} className="fv-info-tetel">
              <strong>{e.név}</strong>
              {/* one sentence / clause per line: break after "." and ";" */}
              {e.leírás?.split(/(?<=[.;])\s+/).map(sor => <p key={sor}>{sor.split(HÁTRÁNY).map((rész, i) => (i % 2 === 1 ? <span key={i} className="fv-hatrany fv-info-hatrany">{rész}</span> : rész))}</p>)}
            </div>
          ))}
        </PopupOverlay>
      )}
    </>
  );
}
