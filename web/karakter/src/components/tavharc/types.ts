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

/** Popups of the fül, one at a time; `idx` = index in karakter.távfegyverek, `kulcs` = harcmodor reference key. */
export type TavharcPopup =
  | { típus: 'mesterfegyver' | 'fegyver_törlése' | 'idea'; idx: number }
  | { típus: 'harcmodor_szint' | 'harcmodor_törlése'; kulcs: string }
  | { típus: 'távolság' | 'célzó' };
