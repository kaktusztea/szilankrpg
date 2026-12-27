import type { GameData, KepzettsegDef, KiterjesztesEntry, FortelySummary } from '../../engine/data-loader';
import type { Karakter, Fortely, Kepzettseg } from '../../engine/types';

export interface MisztikusScreenProps {
  data: GameData;
  karakter: Karakter;
  képzettségek: Kepzettseg[];
  setKépzettségek: React.Dispatch<React.SetStateAction<Kepzettseg[]>>;
  fortélyok: Fortely[];
  setFortélyok: React.Dispatch<React.SetStateAction<Fortely[]>>;
  gameMode: boolean;
}

/** Shared context for all Misztikus section components. A `kulcs` is a képzettség key (e.g. "tradíció/Vulgármágia"). */
export interface SectionContext {
  maxSzint: number;
  gameMode: boolean;
  infoTarget: string | null;
  onInfoToggle: (key: string) => void;
  findDef: (kulcs: string) => KepzettsegDef | undefined;
  /** Kulcs → teljes megjelenített név ("Tradíció: Vulgármágia", "Arkánum: Asztrálmágia"). */
  név: (kulcs: string) => string;
  kiterjesztesek: Record<string, KiterjesztesEntry[]>;
  fortélyFokok: Record<string, number>;
  /** Opens the level picker / the delete confirmation of a képzettség. */
  onEdit: (kulcs: string) => void;
  onDelete: (kulcs: string) => void;
}

/** The open popup of the Misztikus tab. */
export type MisztikusPopup =
  | { fajta: 'szint'; kulcs: string }
  | { fajta: 'törlés'; kulcs: string }
  /** Free-text element of a new képzettség. */
  | { fajta: 'név'; id: string }
  | { fajta: 'tradíció' }
  | { fajta: 'altípus'; tradíció: string }
  | { fajta: 'fortélyFelvétel'; def: FortelySummary }
  | { fajta: 'fortélyFok'; idx: number }
  | { fajta: 'fortélyTörlés'; idx: number }
  | { fajta: 'mágiaAkarata' };

export type TradícióOpció = GameData['tradiciok'][number];
