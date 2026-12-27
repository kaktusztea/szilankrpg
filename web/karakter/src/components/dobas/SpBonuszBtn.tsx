import { useState } from 'react';
import type { SpBónusz } from '../../engine/harc/combat-roll-info';
import { előjeles, előjelSzerint, tartomány } from '../../engine/utils';
import { PopupOverlay } from '../PopupOverlay';
import { SkalaSav, SkalaSavFelirat } from './SkalaSav';
import './dobas.css';

/** Hand SP bonus scale: -6…+6. */
const KÉZI_SP_SKÁLA: number[] = tartomány(-6, 6);

const színOsztály = (érték: number) => előjelSzerint(érték, 'sebzes-stat-pos', 'sebzes-stat-neg');

export const spBónuszÖsszeg = (spBónuszok: SpBónusz[]): number => spBónuszok.reduce((s, b) => s + b.érték, 0);

/** Pill of the static SP bonuses: "+ Bónusz" at 0, else "Bónusz +N" (automatic + hand bonuses together); opens their list. */
export function SpBonuszBtn({ bónusz, spBónuszok, onSelect }: {
  /** Hand bonus. */
  bónusz: number;
  /** Automatic bonuses. */
  spBónuszok: SpBónusz[];
  onSelect: (érték: number) => void;
}) {
  const [nyitva, setNyitva] = useState(false);
  const összeg = spBónuszÖsszeg(spBónuszok) + bónusz;

  return (
    <>
      <button type="button" className={`dobas-kapszula ${összeg === 0 ? 'dobas-kapszula-halvany' : színOsztály(összeg)}`} onClick={() => setNyitva(true)}>
        {összeg === 0 ? '+ Bónusz' : `Bónusz ${előjeles(összeg)}`}
      </button>
      {nyitva && (
        <PopupOverlay onClose={() => setNyitva(false)}>
          <div className="sebzes-stat-popup">
            <label className="harc-popup-label">Statikus SP bónuszok</label>
            <div className="sebzes-stat-list">
              <span className="sebzes-stat-manual-label">Automatikus bónuszok:</span>
              {spBónuszok.length === 0 && <span className="sebzes-stat-source">-</span>}
              {spBónuszok.map((b, i) => (
                <div key={i} className="sebzes-stat-item">
                  <span className={b.érték > 0 ? 'sebzes-stat-pos' : 'sebzes-stat-neg'}>{előjeles(b.érték)}</span>
                  <span className="sebzes-stat-source">{b.forrás}</span>
                </div>
              ))}
            </div>
            <div className="sebzes-stat-manual">
              <div className="skala-sav-cim">
                <span className="sebzes-stat-manual-label">Kézi bónusz:</span>
                <span className={színOsztály(bónusz)}>{előjeles(bónusz)}</span>
              </div>
              {/* One-tap scale -6…+6 with 0 in the middle (0 clears the hand bonus) */}
              <SkalaSav értékek={KÉZI_SP_SKÁLA} érték={bónusz} onSelect={v => { onSelect(v); setNyitva(false); }} />
              <SkalaSavFelirat />
            </div>
          </div>
        </PopupOverlay>
      )}
    </>
  );
}
