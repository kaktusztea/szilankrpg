import { előjeles, előjelSzerint } from '../../engine/utils';
import './dobas.css';

/**
 * Segmented scale bar: one tap picks a value (negative = red, 0 = neutral, positive = green).
 * Used by the hand-bonus pickers (Sebzés SP bonus, Támadó / Célzó / Manőver TÉ bonus).
 * `előjellel`: show "+3" / "-3" instead of the bare number (only when the segments are wide enough).
 */
export function SkalaSav({ értékek, érték, onSelect, előjellel = false }: {
  értékek: number[];
  érték: number;
  onSelect: (v: number) => void;
  előjellel?: boolean;
}) {
  return (
    <div className="skala-sav" role="group">
      {értékek.map(v => (
        <button key={v} type="button" aria-pressed={érték === v} aria-label={előjeles(v)}
          className={`${előjelSzerint(v, 'skala-pos', 'skala-neg', 'skala-nulla')}${érték === v ? ' active' : ''}`}
          onClick={() => onSelect(v)}>
          {előjellel ? előjeles(v) : Math.abs(v)}
        </button>
      ))}
    </div>
  );
}

/** "levonás … bónusz" caption under a scale bar that runs from negative to positive. */
export function SkalaSavFelirat() {
  return <div className="skala-sav-felirat"><span>levonás</span><span>bónusz</span></div>;
}
