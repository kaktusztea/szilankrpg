import { GridPickerPopup } from '../../common/GridPickerPopup';
import { tartomány } from '../../../engine/utils';

/** A faj misztériuma mindig látszik, ezért 0-ra is állítható (a többi képzettség törléssel tűnik el). */
const FAJ_MISZTÉRIUM_PREFIX = 'faj_misztérium_';

interface Props {
  /** Képzettség-kulcs (`id` vagy `id/elem`). */
  kulcs: string;
  /** Megjelenített név; a "Csoport: név" alakból csak a név látszik. */
  név: string;
  currentSzint: number;
  /** `konstansok.arányok.képzettség_max_szint` */
  maxSzint: number;
  onPick: (szint: number) => void;
  onClose: () => void;
}

export function SzintPickerPopup({ kulcs, név, currentSzint, maxSzint, onPick, onClose }: Props) {
  const minSzint = kulcs.startsWith(FAJ_MISZTÉRIUM_PREFIX) ? 0 : 1;
  const rövidNév = név.split(':').pop()!.trim();
  return (
    <GridPickerPopup
      label={`${rövidNév} - szint:`}
      szín="kepzettseg"
      values={tartomány(minSzint, maxSzint)}
      current={currentSzint}
      onSelect={onPick}
      onCancel={onClose}
    />
  );
}
