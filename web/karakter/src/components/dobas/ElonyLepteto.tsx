import './dobas.css';
import { előjelSzerint } from '../../engine/utils';

/** Display label of an Előny/Hátrány level: "Előny +1" / "Alap" / "Hátrány -2". */
function szintFelirat(szint: number): string {
  if (szint > 0) return `Előny +${szint}`;
  if (szint < 0) return `Hátrány -${-szint}`;
  return 'Alap';
}

/**
 * Előny/Hátrány stepper (− value +), shared by the roll popups (Támadó / Célzó dobás, Manőver Végrehajtás).
 * Range -2 … +2.
 */
export function ElonyLepteto({ szint, onChange, min = -2, max = 2 }: {
  szint: number;
  onChange: (szint: number) => void;
  min?: number;
  max?: number;
}) {
  return (
    <div className="elony-lepteto">
      <button type="button" className="elony-lepteto-pm" disabled={szint <= min} aria-label="Hátrány felé"
        onClick={() => onChange(Math.max(min, szint - 1))}>−</button>
      <span className={`elony-lepteto-ertek${előjelSzerint(szint, ' elony', ' hatrany')}`}>{szintFelirat(szint)}</span>
      <button type="button" className="elony-lepteto-pm" disabled={szint >= max} aria-label="Előny felé"
        onClick={() => onChange(Math.min(max, szint + 1))}>+</button>
    </div>
  );
}
