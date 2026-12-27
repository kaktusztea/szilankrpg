import type { KarmaHátterEntry } from '../../engine/data-types';
import type { HátterField } from './types';

interface KarmaCloudProps {
  entries: KarmaHátterEntry[];
  aktív: string[];
  gameMode: boolean;
  onToggle: (item: string, field: HátterField, többszörös: boolean) => void;
  onRemove: (entry: string, field: HátterField) => void;
  getMultiEntries: (baseNév: string, field: HátterField) => string[];
  isMaxed?: (item: string, field: HátterField) => boolean;
}

export function KarmaCloud({ entries, aktív, gameMode, onToggle, onRemove, getMultiEntries, isMaxed }: KarmaCloudProps) {
  const felvettek = entries.flatMap(({ név, többszörös }) => {
    if (többszörös) return getMultiEntries(név, 'karma').map(e => ({ név: e, onClick: () => { if (!gameMode) onRemove(e, 'karma'); } }));
    return aktív.includes(név) ? [{ név, onClick: () => onToggle(név, 'karma', false) }] : [];
  });
  // Nothing to choose from in game mode.
  const választhatók = gameMode ? [] : entries
    .filter(e => e.többszörös || !aktív.includes(e.név))
    .sort((a, b) => a.név.localeCompare(b.név, 'hu'));

  function osztály({ név, többszörös }: KarmaHátterEntry): string {
    if (!többszörös) return 'hatter-tag';
    return `hatter-tag hatter-tag-multi${isMaxed?.(név, 'karma') ? ' hatter-tag-disabled' : ''}`;
  }

  return (
    <div className="hatter-cloud">
      {felvettek.map(({ név, onClick }, i) => (
        <span key={`a-${név}-${i}`} className="hatter-tag active" onClick={onClick}>{név}</span>
      ))}
      {választhatók.map(e => (
        <span key={e.név} className={osztály(e)} onClick={() => onToggle(e.név, 'karma', !!e.többszörös)}>{e.név}</span>
      ))}
    </div>
  );
}
