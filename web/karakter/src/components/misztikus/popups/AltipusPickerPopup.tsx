import { PantheonLista } from '../../common/PantheonLista';
import { PopupOverlay } from '../../PopupOverlay';
import type { TradícióOpció } from '../types';

interface Props {
  tradícióNév: string;
  opciók: TradícióOpció[];
  onPick: (tradíció: string, altípus: string) => void;
  onClose: () => void;
}

export function AltípusPickerPopup({ tradícióNév, opciók, onPick, onClose }: Props) {
  const altípusok = opciók.find(t => t.név === tradícióNév)?.altípusok ?? [];
  const választ = (altípus: string) => onPick(tradícióNév, altípus);
  const vanPantheon = altípusok.some(a => a.pantheon);

  return (
    <PopupOverlay onClose={onClose}>
      <label className="kep-prompt-label-bold-mb">{tradícióNév} - {vanPantheon ? 'Pantheon' : 'altípus'}</label>
      <div className="kep-prompt-flex-col-list">
        {vanPantheon
          ? <PantheonLista istenek={altípusok} onPick={választ} />
          : altípusok.map(a => <button key={a.név} className="he-field-btn" onClick={() => választ(a.név)}>{a.név}</button>)}
      </div>
    </PopupOverlay>
  );
}
