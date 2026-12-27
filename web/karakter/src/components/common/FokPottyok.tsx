import { tartomány } from '../../engine/utils';
import { MAX_FORTÉLY_FOK } from '../../ui-constants';
import './common.css';

/** Fortély fok as tappable purple dots (filled / empty), e.g. MF, Merevvértviselet, Pajzshasználat. Red on requirement error.
 *  Without onClick: display-only span (e.g. inside another button). */
export function FokPottyok({ név, fok, max, hiba, onClick }: { név: string; fok: number; max: number; hiba?: boolean; onClick?: () => void }) {
  const pöttyök = Array.from({ length: max }, (_, i) => <span key={i} className={`he-mf-dot${i < fok ? ' filled' : ''}`} />);
  if (!onClick) return <span className={`he-mf-dots he-mf-dots-statikus${hiba ? ' he-error' : ''}`} title={`${név}: ${fok}`}>{pöttyök}</span>;
  return (
    <button type="button" className={`he-mf-dots${hiba ? ' he-error' : ''}`} title={`${név}: ${fok}`} aria-label={`${név}: ${fok} - módosítás`}
      onClick={onClick}>
      {pöttyök}
    </button>
  );
}

/** Grade dots at the end of a fortély row. Always as many as the highest grade there is, so that they line up; those above the fortély's own maximum are hidden. */
export function FortélyPöttyök({ fok, maxfok }: { fok: number; maxfok: number }) {
  return (
    <span className="fort-fok-dots">
      {tartomány(1, MAX_FORTÉLY_FOK).map(i => (
        <span key={i} className={`fort-dot${i <= fok ? ' filled' : ''}${i > maxfok ? ' fort-dot-hidden' : ''}`} />
      ))}
    </span>
  );
}
