import { useState } from 'react';
import { MAX_FREETEXT_NÉV } from '../../../ui-constants';
import { PopupOverlay } from '../../PopupOverlay';

interface Props {
  target: string;
  onConfirm: (név: string) => void;
  onClose: () => void;
}

export function TextPromptPopup({ target, onConfirm, onClose }: Props) {
  const [érték, setÉrték] = useState('');
  const név = érték.trim();
  return (
    <PopupOverlay onClose={onClose}>
      <label>{target}: név</label>
      <input autoFocus maxLength={MAX_FREETEXT_NÉV} value={érték} onChange={e => setÉrték(e.target.value)}
        onKeyDown={e => { if (e.key === 'Enter' && név) onConfirm(név); }} />
      <div className="kep-prompt-btns">
        <button onClick={() => onConfirm(név)} disabled={!név}>OK</button>
      </div>
    </PopupOverlay>
  );
}
