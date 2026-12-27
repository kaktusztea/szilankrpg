import { Ikon } from '../common/Ikon';
import { OverlayPortal } from '../common/OverlayPortal';

interface UndoEntry {
  leírás: string;
}

interface Props {
  entries: UndoEntry[];
  selected: number | null;
  onSelect: (index: number) => void;
  onApply: () => void;
  onReset: () => void;
  onClose: () => void;
}

export function UndoOverlay({ entries, selected, onSelect, onApply, onReset, onClose }: Props) {
  const kijelölt = (i: number) => selected !== null && i <= selected;
  return (
    <OverlayPortal dismissible onClose={onClose}>
      <div className="kep-prompt overlay-undo">
        <div className="undo-header">
          <label className="overlay-label-center">Visszavonás</label>
          <button className="undo-reset-btn" disabled={entries.length === 0}
            onClick={onReset} title="Előzmények törlése" aria-label="Előzmények törlése"><Ikon név="kuka" /></button>
        </div>
        <div className="undo-list">
          {entries.map((entry, i) => (
            <div key={i} onClick={() => onSelect(i)}
              className={`undo-entry ${kijelölt(i) ? 'undo-entry-selected' : ''} ${i === selected ? 'undo-entry-target' : ''}`}>
              {kijelölt(i) ? '●' : '○'} {entry.leírás}
            </div>
          ))}
        </div>
        <button disabled={selected === null} className={`undo-apply-btn ${selected !== null ? 'undo-apply-active' : ''}`}
          onClick={onApply}>
          Visszaállítás{selected !== null ? ` (${selected + 1} művelet)` : ''}
        </button>
      </div>
    </OverlayPortal>
  );
}
