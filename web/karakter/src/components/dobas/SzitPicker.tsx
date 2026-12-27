import type { Dispatch, ReactNode, SetStateAction } from 'react';
import type { ModositoSor, ModositoTabla } from '../../engine/data-types';
import { előjeles, előjelSzerint } from '../../engine/utils';
import { PopupOverlay } from '../PopupOverlay';
import './dobas.css';

/** Situational modifier tables (helyzetfüggő módosítók) of the Manőver and the próba popups. */

/** State of the tables: one chosen row per `single` table (-1 / missing = none), on/off per row in a `multi` one. */
export interface SzitVálasztás {
  táblák: ModositoTabla[];
  szitMods: Record<string, number>;
  setSzitMods: Dispatch<SetStateAction<Record<string, number>>>;
  multiMods: Record<string, boolean[]>;
  setMultiMods: Dispatch<SetStateAction<Record<string, boolean[]>>>;
}

/** Text colour of a modifier: green bonus, red penalty. */
export const szitSzín = (érték: number): string => előjelSzerint(érték, 'kep-proba-szit-pos', 'kep-proba-szit-neg');

export function SzitSor({ érték, leírás, aktív, className = '', onClick }: {
  érték: ReactNode; leírás: string; aktív: boolean; className?: string; onClick: () => void;
}) {
  return (
    <button type="button" aria-pressed={aktív} onClick={onClick}
      className={`kep-proba-szit-item${aktív ? ' kep-proba-szit-item-active' : ''} ${className}`}>
      <span className="kep-proba-szit-val">{érték}</span>
      <span className="kep-proba-szit-desc">{leírás}</span>
    </button>
  );
}

/** Picker frame: title, the rows, and their sum (when not 0). */
export function SzitPickerKeret({ összeg, onClose, children }: { összeg: number; onClose: () => void; children: ReactNode }) {
  return (
    <PopupOverlay className="kep-prompt kep-proba-szit-popup" onClose={onClose}>
      <label className="kep-prompt-label-bold-mb">Helyzetfüggő módosítók</label>
      {children}
      {összeg !== 0 && <div className={`kep-proba-szit-sum-footer ${szitSzín(összeg)}`}>Összesen: {előjeles(összeg)}</div>}
    </PopupOverlay>
  );
}

/** The tables with their rows (single: one per table, multi: each row a toggle); `sor` tells how a row looks. */
export function SzitPicker({ táblák, szitMods, setSzitMods, multiMods, setMultiMods, összeg, sor, onClose }: SzitVálasztás & {
  összeg: number;
  sor: (sor: ModositoSor, kategória: string) => { érték: ReactNode; leírás: string; className: string };
  onClose: () => void;
}) {
  const váltMulti = (kategória: string, i: number) =>
    setMultiMods(m => ({ ...m, [kategória]: m[kategória].map((be, j) => (j === i ? !be : be)) }));
  const váltSingle = (kategória: string, i: number) =>
    setSzitMods(m => ({ ...m, [kategória]: m[kategória] === i ? -1 : i }));
  return (
    <SzitPickerKeret összeg={összeg} onClose={onClose}>
      <div className="kep-proba-szit-body">
        {táblák.map(({ kategória, mód, sorok }) => (
          <div key={kategória} className="kep-proba-szit-cat">
            <span className="kep-proba-szit-label">{kategória}</span>
            <div className="kep-proba-szit-items">
              {sorok.map((s, i) => (
                <SzitSor key={i} {...sor(s, kategória)}
                  aktív={mód === 'multi' ? !!multiMods[kategória]?.[i] : szitMods[kategória] === i}
                  onClick={() => (mód === 'multi' ? váltMulti : váltSingle)(kategória, i)} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </SzitPickerKeret>
  );
}
