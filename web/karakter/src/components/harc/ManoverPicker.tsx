import { Ikon } from '../common/Ikon';
import type { ManoverEntry } from '../../engine/data-types';
import { PickerOverlay } from '../picker/PickerOverlay';

const TÍPUS_LABEL: Record<string, string> = {
  általános: 'Általános',
  belharcos: 'Belharci',
  lovas: 'Lovas',
};

interface Props {
  /** 'mód' = aktív/passzív választó, 'lista' = manőver lista */
  fázis: 'mód' | 'lista';
  manoverek: ManoverEntry[];
  onMód?: (mód: 'aktív' | 'passzív') => void;
  onPick?: (manőver: ManoverEntry) => void;
  onClose: () => void;
  /** Aktív módban: a nem teljesülő Erős harci helyzet követelmény leírása (→ nem választható), különben null */
  hiány?: (m: ManoverEntry) => string | null;
}

/**
 * Manőver választó két lépésben: előbb mód (aktív = én hajtom végre / passzív = ellenem),
 * majd a manőver kiválasztása típus szerint csoportosítva (Harc fül).
 */
export function ManoverPicker({ fázis, manoverek, onMód, onPick, onClose, hiány }: Props) {
  if (fázis === 'mód') {
    return (
      <PickerOverlay title="Manőver mód" onClose={onClose}>
        <button type="button" className="aktiv-picker-item manover-mod-btn" onClick={() => onMód?.('aktív')}>
          <span className="aktiv-picker-item-name"><Ikon név="manőver" /> Aktív</span>
          <span className="aktiv-picker-item-details">Én hajtom végre a manővert</span>
        </button>
        <button type="button" className="aktiv-picker-item manover-mod-btn" onClick={() => onMód?.('passzív')}>
          <span className="aktiv-picker-item-name"><Ikon név="pajzs" /> Passzív</span>
          <span className="aktiv-picker-item-details">Ellenem hajtják végre</span>
        </button>
      </PickerOverlay>
    );
  }

  return (
    <PickerOverlay title="Manőver választó" onClose={onClose}>
      {Object.keys(TÍPUS_LABEL).map(típus => {
        const items = manoverek.filter(m => m.típus === típus);
        if (items.length === 0) return null;
        return (
          <div key={típus} className={`manover-cat manover-cat-${típus}`}>
            <div className="aktiv-picker-category">{TÍPUS_LABEL[típus]}</div>
            {items.map(m => {
              const ok = hiány?.(m);
              return (
                <button type="button" key={m.név} disabled={!!ok}
                  className={`aktiv-picker-item${ok ? ' aktiv-picker-item-disabled-inline' : ''}`} onClick={() => onPick?.(m)}>
                  <span className="aktiv-picker-item-name">{m.név}</span>
                  <span className="aktiv-picker-item-details">{ok ? `Hiányzó követelmény: ${ok}` : `Nehézség: ${m.nehézség} • Fázisok: ${m.fázisok}`}</span>
                  <span className="aktiv-picker-item-hatas">{m.hatás.aktív.join(' ')}</span>
                </button>
              );
            })}
          </div>
        );
      })}
    </PickerOverlay>
  );
}
