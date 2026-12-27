import type { ReactNode } from 'react';
import './dobas.css';

/** Pill row of the roll popups (Támadó, Célzó): number of active taktikák / helyzetek, opens their pickers. `children`: further pills. */
export function TaktikaHelyzetChipek({ taktikaDb, helyzetDb, onTaktika, onHelyzet, children }: {
  taktikaDb: number;
  helyzetDb: number;
  onTaktika: () => void;
  onHelyzet: () => void;
  children?: ReactNode;
}) {
  return (
    <div className="dobas-kapszulak">
      <button type="button" className="dobas-kapszula" onClick={onTaktika}>Taktika <span className="dobas-kapszula-db">{taktikaDb}</span></button>
      <button type="button" className="dobas-kapszula" onClick={onHelyzet}>Harci helyzet <span className="dobas-kapszula-db">{helyzetDb}</span></button>
      {children}
    </div>
  );
}
