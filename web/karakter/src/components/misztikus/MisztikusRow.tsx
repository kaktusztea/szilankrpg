import { Ikon } from '../common/Ikon';
import type { KepzettsegDef, KiterjesztesEntry } from '../../engine/data-loader';
import { képzettségSzintOsztály } from '../formatters';
import { KepzettsegDetails } from '../KepzettsegDetails';

interface MisztikusRowProps {
  /** Full name; of the "Csoport: név" form only the name is shown (the section title says the rest). */
  név: string;
  szint: number;
  maxSzint: number;
  warning: boolean;
  gameMode: boolean;
  infoOpen: boolean;
  def?: KepzettsegDef;
  kit: KiterjesztesEntry[];
  fortélyFokok: Record<string, number>;
  onEdit: () => void;
  /** Missing = the row cannot be deleted. */
  onDelete?: () => void;
  onInfoToggle: () => void;
}

export function MisztikusRow({ név, szint, maxSzint, warning, gameMode, infoOpen, def, kit, fortélyFokok, onEdit, onDelete, onInfoToggle }: MisztikusRowProps) {
  const rövidNév = név.includes(':') ? név.split(':')[1].trim() : név;
  return (
    <div className="item-wrapper">
      <div className="item-row miszt-row" onClick={gameMode ? onInfoToggle : onEdit}>
        <span className={`miszt-row-name${warning ? ' miszt-row-warn' : ''}`}>{rövidNév}</span>
        {onDelete && !gameMode && (
          <button className="item-delete" onClick={e => { e.stopPropagation(); onDelete(); }}><Ikon név="bezár" /></button>
        )}
        <strong className={képzettségSzintOsztály(szint, szint > maxSzint)}>{szint}</strong>
      </div>
      {gameMode && infoOpen && def && <KepzettsegDetails def={def} kit={kit} fortélyFokok={fortélyFokok} />}
    </div>
  );
}
