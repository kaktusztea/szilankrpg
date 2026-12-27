import { useState } from 'react';
import { fegyverhátrányosExtrák } from '../../engine/fegyver-effekt';
import { fogásElérhető } from '../../engine/harc/fegyver-helpers';
import type { Fegyverviszony } from '../../engine/harc/ve-csokkentes-calc';
import { fegyverviszonyBeállít, sessionFegyverviszony } from '../../engine/taktika/helyzet-helpers';
import type { PancelPeldany } from '../../engine/types';
import { kattinthatóProps } from '../a11y';
import { FV_CLS, FV_NÉV, FV_SORREND } from '../picker/HelyzetPickerPopup';
import { PickerOverlay } from '../picker/PickerOverlay';
import type { SessionProps } from '../session-props';
import { FegyverviszonyInfo } from './FegyverviszonyInfo';

/** Chips of the Harc tab's weapon section: Fegyverfogás, Fegyverviszony, Páncél viselve. */

export function FegyverfogasButton({ data, karakter, session, onClick }: Pick<SessionProps, 'data' | 'karakter' | 'session'> & { onClick: () => void }) {
  const opciók = data.konstansok.fegyverfogás_opciók;
  const aktív = session.fegyverfogás || 'egyfegyveres';
  // Nothing to choose: no other grip fits the equipment
  const disabled = !opciók.some(o => o.id !== aktív && fogásElérhető(o.id, data, karakter, session.aktív_fegyver));

  return (
    <button type="button" className={`aktiv-field-btn${disabled ? ' disabled' : ''}`} disabled={disabled} onClick={onClick}>
      <span className="aktiv-field-label">Fegyverfogás</span>
      <strong>{opciók.find(o => o.id === aktív)?.név ?? 'Egyfegyveres'}</strong>
    </button>
  );
}

/** Fegyverviszony (md/064_02_03): the same session state as the Harci helyzet választó's Fegyverviszony group. */
export function FegyverviszonyButton({ data, karakter, session, setSession, pushUndo }: SessionProps) {
  const [nyitva, setNyitva] = useState(false);
  const aktív = sessionFegyverviszony(session, data);
  const extrák = fegyverhátrányosExtrák(karakter, session, data);

  function választ(id: Fegyverviszony) {
    if (id !== aktív) {
      pushUndo(`Fegyverviszony: ${FV_NÉV[id]}`, [{ field: 'session', prev: session }]);
      setSession(s => fegyverviszonyBeállít(s, id, data));
    }
    setNyitva(false);
  }

  // div, not <button>: the info lightbulb is a button of its own (button in button is invalid HTML)
  return (
    <>
      <div className={`aktiv-field-btn${FV_CLS[aktív]}`} {...kattinthatóProps(() => setNyitva(true))}>
        <span className="fv-label-sor">
          <span className="aktiv-field-label">Fegyverviszony</span>
          {extrák.length > 0 && <FegyverviszonyInfo extrák={extrák} />}
        </span>
        <strong>{FV_NÉV[aktív]}</strong>
      </div>
      {nyitva && (
        <PickerOverlay title="Fegyverviszony" onClose={() => setNyitva(false)}>
          {FV_SORREND.map(id => (
            <button type="button" key={id} aria-pressed={aktív === id} onClick={() => választ(id)}
              className={`aktiv-picker-item${FV_CLS[id]}${aktív === id ? ' aktiv-picker-item-active-accent' : ''}`}>
              <span className="aktiv-picker-item-name">{FV_NÉV[id]}</span>
            </button>
          ))}
        </PickerOverlay>
      )}
    </>
  );
}

/** Why the armour cannot be worn; undefined = it can. */
function páncélTiltás(páncél: PancelPeldany): string | undefined {
  if (!páncél.alap) return 'Nincs páncél (Harcértékek fül: Struktúra)';
  return páncél.hely ? 'A páncél külső tárolóban van (Felszerelés)' : undefined;
}

/** Off and disabled without a usable armour (useFegyverInvalidation keeps aktív_páncél false). */
export function PancelToggle({ karakter, session, setSession, pushUndo }: Omit<SessionProps, 'data'>) {
  const tiltás = páncélTiltás(karakter.páncél);
  const be = !tiltás && session.aktív_páncél;

  function vált() {
    const next = { ...session, aktív_páncél: !session.aktív_páncél };
    pushUndo(`Páncél: ${next.aktív_páncél ? 'Igen' : 'Nem'}`, [{ field: 'session', prev: session, ckey: 'aktív_páncél' }], next);
    setSession(s => ({ ...s, aktív_páncél: !s.aktív_páncél }));
  }

  return (
    <button type="button" className={`aktiv-field-btn aktiv-field-toggle${be ? ' on' : ''}${tiltás ? ' disabled' : ''}`} aria-pressed={be}
      disabled={!!tiltás} title={tiltás} onClick={vált}>
      <span className="aktiv-field-label">Páncél viselve</span>
      <strong>{be ? 'Igen' : 'Nem'}</strong>
    </button>
  );
}
