import { Ikon } from '../common/Ikon';
import type { Karakter, Session } from '../../engine/types';
import type { GameData } from '../../engine/data-loader';
import { távfegyverStatok } from '../../engine/tavharc/tavfegyver-ertekek';
import { FokPottyok } from '../common/FokPottyok';
import { MAX_FORTÉLY_FOK } from '../../ui-constants';
import { előjeles } from '../../engine/utils';

interface Props {
  index: number;
  isActive: boolean;
  karakter: Karakter;
  session: Session;
  data: GameData;
  onSelect: () => void;
  onPopup: (típus: 'mesterfegyver' | 'fegyver_törlése' | 'idea') => void;
}

export function TavharcFegyverCard({ index, isActive, karakter: k, session, data, onSelect, onPopup }: Props) {
  const tf = k.távfegyverek[index];
  const { cé, isMágikus, támadás, sp, mfFok, mfHiány } = távfegyverStatok(k, session, data, index);

  return (
    // Compact card like the Harcértékek weapon cards; tapping the card selects the active ranged weapon
    <div className={`th-card${isActive ? ' th-card-active' : ''}`} onClick={onSelect}>
      <div className="he-fegyver-header">
        <div className="he-fegyver-cim">
          <div className="he-fegyver-nev">
            {tf.alap}
            <span onClick={e => e.stopPropagation()}>
              <FokPottyok név="MF fok" fok={mfFok} max={MAX_FORTÉLY_FOK} hiba={!!mfHiány} onClick={() => onPopup('mesterfegyver')} />
            </span>
          </div>
          {!isMágikus && <div className="he-fegyver-alcim">Idea {előjeles(tf.idea)}</div>}
          {mfHiány && <span className="he-mf-error">{mfHiány}</span>}
        </div>
        <div className="he-fegyver-ikonok" onClick={e => e.stopPropagation()}>
          {!isMágikus && (
            <button type="button" className="he-ikon-btn" title="Idea" aria-label="Idea szerkesztése" onClick={() => onPopup('idea')}><Ikon név="szerkeszt" /></button>
          )}
          <button type="button" className="he-ikon-btn" title="Törlés" aria-label="Törlés" onClick={() => onPopup('fegyver_törlése')}><Ikon név="bezár" /></button>
        </div>
      </div>
      <div className="he-stat-sor">
        <div className="he-stat-fo">
          CÉ <b>{cé}</b>
          <span className="he-stat-sep"> · </span>Támadás <b>{támadás}</b>
          <span className="he-stat-sep"> · </span>SP <b>{sp}</b>
        </div>
      </div>
    </div>
  );
}
