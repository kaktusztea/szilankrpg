import { useState } from 'react';
import type { FortelySummary } from '../../engine/data-loader';
import type { Fortely } from '../../engine/types';
import { tartomány } from '../../engine/utils';
import { MAX_FREETEXT_NÉV } from '../../ui-constants';
import { PopupOverlay } from '../PopupOverlay';
import { FokRadios } from './PickerComponents';
import './common.css';

type Lépés = 'elem' | 'kiérdemelt' | 'fok';

/** The questions to ask before the fortély can be taken, in order; none = it can be added at once. */
export function felvételLépések(def: FortelySummary): Lépés[] {
  const lépések: Lépés[] = [];
  if (def.többszörös_típus) lépések.push('elem');
  if (def.kiérdemelhető) lépések.push('kiérdemelt');
  if (def.maxfok > 1) lépések.push('fok');
  return lépések;
}

interface Props {
  def: FortelySummary;
  /** Elements of this fortély the character already has. */
  felvettElemek: string[];
  onDone: (fortély: Fortely) => void;
  onCancel: () => void;
}

/** Wizard of taking a fortély: asks its steps one after the other in one popup. */
export function FortélyFelvétel({ def, felvettElemek, onDone, onCancel }: Props) {
  const [hátralévő, setHátralévő] = useState(() => felvételLépések(def));
  const [fortély, setFortély] = useState<Fortely>({ id: def.id, fok: 1, elem: '' });
  const cím = fortély.elem ? `${def.név} - ${fortély.elem}` : def.név;

  function tovább(válasz: Partial<Fortely>) {
    const következő = { ...fortély, ...válasz };
    if (hátralévő.length === 1) { onDone(következő); return; }
    setFortély(következő);
    setHátralévő(hátralévő.slice(1));
  }

  return (
    <PopupOverlay onClose={onCancel}>
      {hátralévő[0] === 'elem' && def.többszörös_lista.length > 0 && (
        <>
          <label className="kep-prompt-label-bold-mb">{def.név}</label>
          <div className="kep-prompt-flex-col-list">
            {def.többszörös_lista.filter(elem => !felvettElemek.includes(elem)).map(elem => (
              <button key={elem} className="he-field-btn" onClick={() => tovább({ elem })}>{elem}</button>
            ))}
          </div>
        </>
      )}
      {hátralévő[0] === 'elem' && def.többszörös_lista.length === 0 && (
        <SzabadElem felirat={`${def.név}: ${def.többszörös_típus}`} onKész={elem => tovább({ elem })} />
      )}
      {hátralévő[0] === 'kiérdemelt' && (
        <>
          <label className="kep-prompt-label-bold">{cím}</label>
          <div className="kep-prompt-flex-btns-mt">
            <button className="he-field-btn kep-prompt-btn-lg" onClick={() => tovább({})}>Felvett</button>
            <button className="he-field-btn kep-prompt-btn-lg" onClick={() => tovább({ kiérdemelt: true })}>⭐ Kiérdemelt</button>
          </div>
        </>
      )}
      {hátralévő[0] === 'fok' && (
        <>
          <label>{cím} - fok:</label>
          <FokRadios values={tartomány(1, def.maxfok)} current={0} szín="fortely" onSelect={fok => tovább({ fok })} />
        </>
      )}
    </PopupOverlay>
  );
}

function SzabadElem({ felirat, onKész }: { felirat: string; onKész: (elem: string) => void }) {
  const [érték, setÉrték] = useState('');
  const elem = érték.trim();
  return (
    <>
      <label>{felirat}</label>
      <input autoFocus maxLength={MAX_FREETEXT_NÉV} value={érték} onChange={e => setÉrték(e.target.value)}
        onKeyDown={e => { if (e.key === 'Enter' && elem) onKész(elem); }} />
      <div className="kep-prompt-btns">
        <button onClick={() => onKész(elem)} disabled={!elem}>OK</button>
      </div>
    </>
  );
}
