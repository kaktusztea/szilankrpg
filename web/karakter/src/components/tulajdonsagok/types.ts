import type { GameData } from '../../engine/data-loader';
import type { Tulajdonsagok, Karakter, Kepzettseg } from '../../engine/types';

/** A karakter egy képzettsége (engine/types Kepzettseg). */
export type KepzettsegSlot = Kepzettseg;

export interface Props {
  data: GameData;
  gameMode: boolean;
  karakter: Karakter;
  setKarakter: React.Dispatch<React.SetStateAction<Karakter | null>>;
  setTulajdonságok: React.Dispatch<React.SetStateAction<Tulajdonsagok>>;
  setKépzettségek: React.Dispatch<React.SetStateAction<KepzettsegSlot[]>>;
  setNév: (v: string) => void;
  setBecenév: (v: string) => void;
  setJk: (v: boolean) => void;
  setJátékos: (v: string) => void;
  setTsz: (v: number) => void;
  setKor: (v: number) => void;
  setFaj: (v: string) => void;
  setAnyanyelv: (v: string) => void;
  onTestReset?: () => void;
  /** Duplikálás után: mountkor megnyitja a Becenév + Név szerkesztőt. */
  pendingNevek?: boolean;
  onPendingNevekConsumed?: () => void;
  onNevekEditorClosed?: () => void;
}
