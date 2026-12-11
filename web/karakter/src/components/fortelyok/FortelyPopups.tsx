import type { Kepzettseg } from '../../engine/types';
import { fortélyNév, képzettségNév, képzKulcs } from '../../engine/azonosito';
import { useState } from 'react';
import type { FortelySummary } from '../../engine/data-loader';
import type { GameData } from '../../engine/data-loader';
import type { Fortely } from '../../engine/types';
import type { SzabadTypePicker } from './types';
import { displayName } from './helpers';
import { PopupOverlay } from '../PopupOverlay';
import { SpecPicker, buildFortelyPickerSource } from '../SpecPicker';
import { MAX_EGYEDI_FORTELY_NÉV } from '../../ui-constants';

// --- Fok picker (for new fortély) ---
export function FokPickerPopup({ slot, maxfok, nyelvFokLabels, data, onSelect, onCancel }: {
  slot: Fortely;
  data: GameData;
  maxfok: number;
  nyelvFokLabels: Record<number, string>;
  onSelect: (fok: number) => void;
  onCancel: () => void;
}) {
  const isNyelv = slot.id === 'nyelvismeret';
  const label = isNyelv ? displayName(slot, data) : `${fortélyNév(slot, data)} - fok:`;
  return (
    <PopupOverlay onClose={onCancel}>
      <label>{label}</label>
      <div className="fort-fok-radios">
        {Array.from({ length: maxfok }, (_, i) => i + 1).map(f => (
          <button key={f}
            className={`fort-fok-btn szin-fortely ${slot.fok === f ? 'active' : ''}${isNyelv ? ' fort-fok-btn-wide' : ''}`}
            onClick={() => onSelect(f)}>
            {isNyelv ? nyelvFokLabels[f] ?? f : f}
          </button>
        ))}
      </div>
    </PopupOverlay>
  );
}

// --- Multi picker (lista / fegyver / nyelv / freetext) ---
export function MultiPicker({ def, fortélyok, data, onSelect, onCancel }: {
  def: FortelySummary;
  fortélyok: Fortely[];
  data: GameData;
  onSelect: (subName: string) => void;
  onCancel: () => void;
}) {
  const usedSubs = new Set(fortélyok.filter(f => f.id === def.id).map(f => f.elem));
  const source = buildFortelyPickerSource(def, usedSubs, data);
  return <SpecPicker source={source} onSelect={onSelect} onCancel={onCancel} />;
}

// --- Szabad type picker (Felvett / Kiérdemelt) ---
export function SzabadTypePickerPopup({ picker, felvettKp, figyelmeztetés, data, onFelvett, onKiérdemelt, onCancel }: {
  picker: SzabadTypePicker;
  data: GameData;
  felvettKp: number;
  figyelmeztetés?: string;
  onFelvett: () => void;
  onKiérdemelt: () => void;
  onCancel: () => void;
}) {
  const label = displayName({ ...picker, fok: 1 }, data);
  return (
    <PopupOverlay onClose={onCancel} className="kep-prompt kep-prompt-align-center kep-prompt-gap-12">
      <label className="kep-prompt-label-bold">{label}</label>
      {figyelmeztetés && <div className="info-panel info-panel-error overlay-desc-pre">⚠ {figyelmeztetés}</div>}
      <div className="kep-prompt-flex-btns">
        <button className="he-field-btn kep-prompt-btn-lg" onClick={onFelvett}>{figyelmeztetés ? 'Felvett (kereten felül)' : `Felvett (${felvettKp} KP)`}</button>
        <button className="he-field-btn kep-prompt-btn-lg" onClick={onKiérdemelt}>⭐ Kiérdemelt</button>
      </div>
    </PopupOverlay>
  );
}

// --- Egyedi fortély név + kiterjesztés picker ---
export function EgyediFortelyPopup({ képzettségek, data, onConfirm, onCancel }: {
  képzettségek: Kepzettseg[];
  data: GameData;
  onConfirm: (név: string, kiterjeszti: string[]) => void;
  onCancel: () => void;
}) {
  const [név, setNév] = useState('');
  const [kiterjeszti, setKiterjeszti] = useState<Set<string>>(new Set());

  function toggleKép(kn: string) {
    setKiterjeszti(prev => { const n = new Set(prev); if (n.has(kn)) n.delete(kn); else n.add(kn); return n; });
  }

  const trimmed = név.trim();
  const valid = trimmed.length > 0 && trimmed.length <= MAX_EGYEDI_FORTELY_NÉV;

  return (
    <PopupOverlay onClose={onCancel} className="kep-prompt kep-prompt-align-center kep-prompt-gap-12">
      <label className="kep-prompt-label-bold">⭐ Egyedi fortély</label>
      <input
        className="field-input"
        type="text"
        placeholder={`Fortély neve (max ${MAX_EGYEDI_FORTELY_NÉV})`}
        maxLength={MAX_EGYEDI_FORTELY_NÉV}
        value={név}
        onChange={e => setNév(e.target.value)}
        autoFocus
      />
      {képzettségek.length > 0 && (
        <div className="egyedi-kit-section">
          <label className="egyedi-kit-label">Kiterjeszti (opcionális):</label>
          <div className="egyedi-kit-list">
            {[...képzettségek].sort((a, b) => képzettségNév(a, data).localeCompare(képzettségNév(b, data), 'hu')).map(k => (
              <button key={képzKulcs(k)}
                className={`egyedi-kit-btn${kiterjeszti.has(képzKulcs(k)) ? ' active' : ''}`}
                onClick={() => toggleKép(képzKulcs(k))}>{képzettségNév(k, data)}</button>
            ))}
          </div>
        </div>
      )}
      <button className="he-field-btn kep-prompt-btn-lg" disabled={!valid}
        onClick={() => onConfirm(trimmed, [...kiterjeszti])}>OK</button>
    </PopupOverlay>
  );
}
