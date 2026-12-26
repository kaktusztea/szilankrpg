import type { Karakter, Kepzettseg } from '../../engine/types';
import type { SessionProps } from '../session-props';

export interface TavharcProps extends SessionProps {
  setKarakter: React.Dispatch<React.SetStateAction<Karakter | null>>;
  képzettségek: Kepzettseg[];
  setKépzettségek: React.Dispatch<React.SetStateAction<Kepzettseg[]>>;
  gameMode: boolean;
  /** ProbaHub CÉ chip: if 'célzó', the Távharc tab flashes the CÉ-SP-VÉ box (then consumes it). */
  pendingDobás?: 'célzó' | null;
  onPendingDobásConsumed?: () => void;
}

export interface VirtuálisFegyver {
  /** `session.aktív_távfegyver` value */
  id: string;
  alap: string;
  locked: boolean;
}

/** Popup állapotok (TavharcScreen state csomagolás) */
export interface TavharcPopupState {
  mfTarget: number | null;
  deleteTarget: number | null;
  ideaPopup: number | null;
  távolságPopup: boolean;
}
