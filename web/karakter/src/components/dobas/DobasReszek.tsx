import type { ReactNode } from 'react';
import type { ProbaDobás } from '../../engine/dice';
import type { DobásHatás } from '../../engine/harc/combat-roll-info';
import { Ikon } from '../common/Ikon';
import { ElonyLepteto } from './ElonyLepteto';
import { ForrasLista } from './ForrasLista';
import { kéziDobás } from './K20Reszek';
import { ManualDicePicker } from './ManualDicePicker';
import './dobas.css';

/** Frame parts shared by the k20 roll popups (KÉ, Támadó, Célzó, Sebzés, Manőver). */

/** Title row; `children`: the Fegyver extrák icon on the right. After the roll (`onReset`) the reset button. */
export function DobasFejlec({ cím, onReset, children }: { cím: string; onReset?: () => void; children?: ReactNode }) {
  return (
    <>
      {onReset && <button type="button" className="sebzes-reset-btn" aria-label="Újradobás" onClick={onReset}><Ikon név="reset" /></button>}
      <div className="dobas-fejlec">
        <div className="ke-dobas-header">{cím}</div>
        {children}
      </div>
    </>
  );
}

/** Előny/Hátrány stepper with the list of its sources; `alapSzint` is the level computed from the sources. */
export function EhBlokk({ hatások, szint, alapSzint, setSzint, onVissza, className = 'elony-blokk', felirat, children }: {
  hatások: DobásHatás[];
  szint: number;
  alapSzint: number;
  setSzint: (szint: number) => void;
  /** Back to the computed level (default: sets it). */
  onVissza?: () => void;
  className?: string;
  felirat?: string;
  children?: ReactNode;
}) {
  return (
    <div className={className}>
      {felirat && <div className="pancel-sav-cim"><span>{felirat}</span></div>}
      <ElonyLepteto szint={szint} onChange={setSzint} />
      <ForrasLista hatások={hatások} szint={szint} alapSzint={alapSzint} onVissza={onVissza ?? (() => setSzint(alapSzint))} />
      {children}
    </div>
  );
}

/** Dobás button + the manual entry of a real die. */
export function DobasGombok({ dob, onDobás, szint, alap, alapLabel, gombClassName = 'tamado-dobas-btn dobas-btn-ikon', disabled }: {
  dob: () => ProbaDobás;
  onDobás: (dobás: ProbaDobás) => void;
  szint: number;
  /** Base value of the roll, shown in the manual entry. */
  alap: number;
  alapLabel: string;
  gombClassName?: string;
  disabled?: boolean;
}) {
  return (
    <div className="dobas-btn-row">
      <button type="button" className={gombClassName} disabled={disabled} onClick={() => onDobás(dob())}><Ikon név="kocka" méret={22} />Dobás</button>
      <ManualDicePicker szint={szint} onSelect={v => onDobás(kéziDobás(v))} alapÉrték={alap} alapLabel={alapLabel} disabled={disabled} />
    </div>
  );
}
