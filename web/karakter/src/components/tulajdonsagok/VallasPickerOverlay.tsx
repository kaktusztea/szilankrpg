import type { GameData } from '../../engine/data-loader';
import { PantheonLista } from '../common/PantheonLista';
import { PopupOverlay } from '../PopupOverlay';

interface Props {
  data: GameData;
  current: string;
  onPick: (vallás: string) => void;
  onClose: () => void;
}

export function VallasPickerOverlay({ data, current, onPick, onClose }: Props) {
  const istenek = data.tradiciok.filter(t => t.típus === 'szakrális').flatMap(t => t.altípusok);
  return (
    <PopupOverlay onClose={onClose} className="kep-prompt vallas-picker">
      <label className="kep-prompt-label-bold-mb">Vallás</label>
      <div className="kep-prompt-flex-col-list vallas-picker-list">
        <button className={`he-field-btn${!current ? ' vallas-active' : ''}`} onClick={() => onPick('')}>Hitetlen</button>
        <PantheonLista istenek={istenek} aktív={current} onPick={onPick} />
      </div>
    </PopupOverlay>
  );
}
