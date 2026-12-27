import { Ikon } from '../common/Ikon';
import { useState } from 'react';
import { PopupOverlay } from '../PopupOverlay';
import { előnyHátrányLabel } from '../../engine/dice';
import './dobas.css';
import { tartomány } from '../../engine/utils';

interface Props {
  /** Called with the manually chosen value. */
  onSelect: (value: number) => void;
  /** Current Előny/Hátrány level for display (0: nothing to show). */
  szint?: number;
  /** Base value (e.g. TÉ) shown for reference. */
  alapÉrték?: number;
  /** Label for the base value (e.g. "TÉ"). */
  alapLabel?: string;
  /** Dice sides (default 20). */
  sides?: number;
  /** Minimum value (default 0 for k20, 1 for others). */
  min?: number;
  /** Disabled state (synced with the roll button). */
  disabled?: boolean;
  /** Force the picker open (for multi-step flows). */
  forceOpen?: boolean;
}

/**
 * Column count fitted to the value count, so that every row is full and the grid stays centered under the labels
 * (k6: 1 row of 6, k10: 2 rows of 5, k20 0-20: 3 rows of 7).
 */
function oszlopSzám(db: number): number {
  if (db <= 7) return db;
  return db % 5 === 0 ? 5 : 7;
}

/**
 * Manual dice picker: a 🎲 icon button that opens a value grid.
 * For players who prefer physical dice rolling.
 */
export function ManualDicePicker({ onSelect, szint = 0, alapÉrték, alapLabel, sides = 20, min, disabled, forceOpen }: Props) {
  const [open, setOpen] = useState(false);
  const isOpen = open || (forceOpen ?? false);

  const szintLabel = előnyHátrányLabel(szint);

  const kezdő = min ?? (sides === 20 ? 0 : 1);
  const értékek = tartomány(kezdő, sides);

  return (
    <>
      {/* Open palm icon = "I roll the real die by hand and enter the result" (same in every roll popup) */}
      <button type="button" className="manual-dice-kez" disabled={disabled} onClick={() => setOpen(true)} title="Kézi dobás" aria-label="Kézi dobás"><Ikon név="kézi" /></button>
      {isOpen && (
        <PopupOverlay onClose={() => setOpen(false)}>
          <div className="manual-dice-popup">
            <div className="manual-dice-title">Kézi dobás (k{sides})</div>
            {alapÉrték != null && (
              <div className="manual-dice-alap">
                {alapLabel ?? 'Alap'}: {alapÉrték}
                {szintLabel && <span className={`manual-dice-alap-szint ${szint > 0 ? 'elony' : 'hatrany'}`}> ({szintLabel})</span>}
              </div>
            )}
            {alapÉrték == null && szintLabel && <div className="manual-dice-szint">{szintLabel}</div>}
            <div className="manual-dice-grid" style={{ '--oszlopok': oszlopSzám(értékek.length) }}>
              {értékek.map(v => (
                <button key={v} className="fort-fok-btn"
                  onClick={() => { setOpen(false); onSelect(v); }}>{v}</button>
              ))}
            </div>
          </div>
        </PopupOverlay>
      )}
    </>
  );
}
