import { useState } from 'react';
import type { PushUndo, Session, SetSession } from '../../engine/types';
import { tartomány } from '../../engine/utils';
import { kattinthatóProps } from '../a11y';
import { PopupOverlay } from '../PopupOverlay';

interface Props {
  manőverAlap: number;
  manőverPont: number;
  /** MA bontáshoz: HM összeg (TÉ+VÉ) - MA = ceil(HM / alapHmOsztó). */
  hm: number;
  alapHmOsztó: number;
  session: Session;
  setSession: SetSession;
  pushUndo: PushUndo;
  /** Set outside Játék mode: tapping the MP does this instead of opening the picker. */
  mpTiltva?: () => void;
}

/** MA (tap: formula) and MP (tap: picker) of the Harc header. */
export function ManoverErtekek({ manőverAlap, manőverPont, hm, alapHmOsztó, session, setSession, pushUndo, mpTiltva }: Props) {
  const [nyitott, setNyitott] = useState<'ma' | 'mp' | null>(null);
  const bezár = () => setNyitott(null);
  const aktMP = Math.max(0, manőverPont - session.manőver_pont_használt);

  function mpBeállít(maradó: number) {
    const használt = manőverPont - maradó;
    if (használt !== session.manőver_pont_használt) {
      pushUndo(`MP: ${aktMP} → ${maradó}`, [{ field: 'session', prev: session }]);
      setSession(prev => ({ ...prev, manőver_pont_használt: használt }));
    }
    bezár();
  }

  return (
    <>
      <div className="mp-box">
        {/* MA: statikus érték → tap = képlet-bontás infó popup (mindkét módban) */}
        <span className="ma-tap" aria-label={`Manőver Alap: ${manőverAlap} - képlet részletei`} {...kattinthatóProps(() => setNyitott('ma'))}>
          <span className="ma-label">MA</span>
          <span className="ma-value">{manőverAlap}</span>
        </span>
        <span className="mp-box-sep" aria-hidden="true">·</span>
        {/* MP: a picker CSAK innen (az elválasztótól jobbra) nyílik */}
        <span className="mp-tap" aria-label={`Manőver Pont: ${aktMP} / ${manőverPont}`} {...kattinthatóProps(mpTiltva ?? (() => setNyitott('mp')))}>
          <span className="label">MP</span>
          <span className="mp-value">{aktMP}/{manőverPont}</span>
        </span>
      </div>

      {nyitott === 'ma' && (
        <PopupOverlay onClose={bezár}>
          <div className="ma-info-popup">
            <div className="ke-dobas-header">Manőver Alap</div>
            <div className="ma-info-formula">
              <span className="ma-info-result">{manőverAlap}</span> = (HM / {alapHmOsztó}) ↑
            </div>
            <div className="ma-info-row">
              <span className="ma-info-label">HM (TÉ+VÉ) =</span>
              <span className="ma-info-value">{hm}</span>
            </div>
          </div>
        </PopupOverlay>
      )}

      {nyitott === 'mp' && (
        <PopupOverlay onClose={bezár}>
          <div className="mp-picker-popup">
            <div className="mp-picker-title">Manőver Pont</div>
            <div className="mp-picker-grid">
              {tartomány(0, manőverPont).map(n => (
                <button type="button" key={n} className={`fort-fok-btn szin-taktika${n === aktMP ? ' active' : ''}`} onClick={() => mpBeállít(n)}>{n}</button>
              ))}
            </div>
          </div>
        </PopupOverlay>
      )}
    </>
  );
}
