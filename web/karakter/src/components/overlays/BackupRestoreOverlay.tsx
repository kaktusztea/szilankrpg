import { useState } from 'react';
import { OverlayPortal } from '../common/OverlayPortal';
import { MAX_KARAKTER_DB, MAX_NJK_DB } from '../../ui-constants';
import { readSlots } from '../../hooks/slot-utils';
import { njkCount } from '../../hooks/njk-slots';
import type { BetöltöttKarakter } from '../../engine/file-ops';
import { dátumIdő } from '../../engine/utils';

interface Props {
  karakterek: BetöltöttKarakter[];
  dátum: string;
  onRestore: (selected: BetöltöttKarakter[]) => void;
  onClose: () => void;
}

/** Pre-selected: every overwrite, and the new characters up to the free slots. */
function előválasztás(karakterek: BetöltöttKarakter[], új: (e: BetöltöttKarakter) => boolean, szabadHely: number): Set<number> {
  const indexek = new Set<number>();
  let újDb = 0;
  karakterek.forEach((entry, i) => {
    if (új(entry) && ++újDb > szabadHely) return;
    indexek.add(i);
  });
  return indexek;
}

export function BackupRestoreOverlay({ karakterek, dátum, onRestore, onClose }: Props) {
  const slots = readSlots();
  const tároltUidek = new Set(slots.map(s => s.uid));
  const új = (e: BetöltöttKarakter) => !tároltUidek.has(e.karakter.uid);
  const freeSlots = MAX_KARAKTER_DB - slots.length;
  const njkTárolt = njkCount();

  const [selected, setSelected] = useState(() => előválasztás(karakterek, új, freeSlots));
  const [showConfirm, setShowConfirm] = useState(false);

  const selectedEntries = karakterek.filter((_, i) => selected.has(i));
  const newCount = selectedEntries.filter(új).length;
  const overwriteCount = selectedEntries.length - newCount;
  const vanÚjNjk = karakterek.some(e => e.karakter.jk === false && új(e));

  const toggle = (idx: number) => {
    setSelected(prev => {
      const next = new Set(prev);
      if (!next.delete(idx)) next.add(idx);
      return next;
    });
  };

  if (showConfirm) {
    return (
      <OverlayPortal dismissible onClose={() => setShowConfirm(false)}>
        <div className="kep-prompt overlay-confirm">
          <label className="overlay-label overlay-label-center">Backup visszaállítás</label>
          <div className="backup-confirm-summary">
            {newCount > 0 && <div>{newCount} új karakter betöltése</div>}
            {overwriteCount > 0 && <div>{overwriteCount} meglévő karakter felülírása</div>}
          </div>
          <div className="kep-prompt-btns">
            <button className="menu-item btn-del-confirm" onClick={() => onRestore(selectedEntries)}>Megerősít</button>
          </div>
        </div>
      </OverlayPortal>
    );
  }

  return (
    <OverlayPortal dismissible onClose={onClose}>
      <div className="kep-prompt overlay-backup-restore">
        <label className="overlay-label overlay-label-center">Backup visszaállítás</label>
        {freeSlots < karakterek.filter(új).length && (
          <div className="backup-restore-limit">Szabad hely: {freeSlots} / {MAX_KARAKTER_DB}</div>
        )}
        {njkTárolt >= MAX_NJK_DB && vanÚjNjk && (
          <div className="backup-restore-limit">Tárolt NJK: {njkTárolt} / {MAX_NJK_DB} - új NJK kimarad</div>
        )}
        <div className="backup-restore-list">
          {karakterek.map((entry, i) => {
            const isSelected = selected.has(i);
            // No room for more new ones; an overwrite never takes a slot, a selected one can be taken back.
            const disabled = !isSelected && új(entry) && newCount >= freeSlots;
            return (
              <div
                key={entry.karakter.uid + '-' + i}
                className={`backup-restore-item${isSelected ? ' selected' : ''}${disabled ? ' disabled' : ''}`}
                onClick={() => { if (!disabled) toggle(i); }}
              >
                <span className="backup-restore-check">{isSelected ? '●' : '○'}</span>
                <span className="backup-restore-name">
                  {entry.karakter.név || 'Névtelen'} ({entry.karakter.tsz}sz)
                </span>
                {!új(entry) && <span className="backup-restore-warn" title="Felülírás (már létezik)">⚠️</span>}
              </div>
            );
          })}
        </div>
        {dátum && <div className="backup-restore-date">Backup dátuma: {dátumIdő(new Date(dátum))}</div>}
        <div className="kep-prompt-btns backup-restore-btns">
          <button
            className="menu-item"
            disabled={selected.size === 0}
            onClick={() => setShowConfirm(true)}
          >
            Betöltés ({selected.size})
          </button>
        </div>
      </div>
    </OverlayPortal>
  );
}
