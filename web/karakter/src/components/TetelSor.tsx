import type { MouseEvent, ReactNode } from 'react';
import { Ikon } from './common/Ikon';
import { MdLink } from './MdLink';
import { DELETE_BTN_TAP_ZONE_PX } from '../ui-constants';

interface Props {
  gameMode: boolean;
  név: ReactNode;
  /** The name in error colour (over the limit, requirement not met…). */
  névHiba: boolean;
  className?: string;
  /** Képzettség key: other tabs scroll to the row by it (see HarcScreen). */
  dataKep?: string;
  /** Extra controls between the name and the right side. */
  akciók?: ReactNode;
  mdFájl?: string;
  /** Right end of the row: level / grade. */
  érték: ReactNode;
  /** Tap in game mode. */
  onInfo: () => void;
  /** Tap in edit mode. */
  onSzerkeszt: () => void;
  onRemove: () => void;
}

/** A tap this close to the ✕ was most likely meant for it: it must not open the editor. */
function törlésMellett(e: MouseEvent<HTMLElement>): boolean {
  const gomb = e.currentTarget.querySelector('.item-delete');
  return !!gomb && e.clientX >= gomb.getBoundingClientRect().left - DELETE_BTN_TAP_ZONE_PX;
}

/** List row of a képzettség / fortély: name, rulebook link, delete button, value. */
export function TételSor({ gameMode, név, névHiba, className = '', dataKep, akciók, mdFájl, érték, onInfo, onSzerkeszt, onRemove }: Props) {
  function handleTap(e: MouseEvent<HTMLElement>) {
    if (gameMode) onInfo();
    else if (!törlésMellett(e)) onSzerkeszt();
  }

  return (
    <div className={`item-row${className}`} data-kep={dataKep} onClick={handleTap}>
      <span className={`item-nev${névHiba ? ' item-over' : ''}`}>{név}</span>
      {akciók}
      <span className="item-jobb">
        {mdFájl && <span className="md-link-wrap" onClick={e => e.stopPropagation()}><MdLink mdFájl={mdFájl} /></span>}
        {!gameMode && (
          <button className="item-delete" onClick={e => { e.stopPropagation(); onRemove(); }}><Ikon név="bezár" /></button>
        )}
        {érték}
      </span>
    </div>
  );
}
