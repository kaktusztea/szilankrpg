import type { Kepzettseg } from '../../engine/types';
import type { GameData, FortelySummary } from '../../engine/data-loader';
import type { Fortely, Karakter } from '../../engine/types';

export interface FortelyokScreenProps {
  data: GameData;
  gameMode: boolean;
  fortélyok: Fortely[];
  setFortélyok: React.Dispatch<React.SetStateAction<Fortely[]>>;
  karakter: Karakter;
  setKarakter: React.Dispatch<React.SetStateAction<Karakter | null>>;
  tsz: number;
  fegyverNevek: string[];
  nyelvtanulásSzint: number;
  képzettségek: Kepzettseg[];
}

export interface FortelyCsoportProps {
  csoport: string;
  csoportLabel: string;
  csoportDefs: FortelySummary[];
  slotok: Fortely[];
  collapsed: boolean;
  gameMode: boolean;
  tsz: number;
  fortélyok: Fortely[];
  fegyverNevek: string[];
  nyelvtanulásSzint: number;
  képzettségek: Kepzettseg[];
  /** A karakter fajának ajánlott fortélyai (max fok) - `faj` követelmény. */
  fajFortélyok: Record<string, number>;
  data: GameData;
  onToggleCollapse: () => void;
  onAddFortely: (név: string) => void;
  onToggleInfo: (globalIdx: number) => void;
  onFokChange: (globalIdx: number, fok: number) => void;
  onRemove: (idx: number) => void;
  onHint: (msg: string) => void;
  infoTarget: number | null;
}

export interface FortelyRowProps {
  slot: Fortely;
  def?: FortelySummary;
  gameMode: boolean;
  isOpen: boolean;
  isIngyenes: boolean;
  overLimit: boolean;
  kiterjesztHiányos: boolean;
  nyelvPontKeret?: number;
  képzettségek: Kepzettseg[];
  fortélyok: Fortely[];
  data: GameData;
  /** A karakter fajának ajánlott fortélyai (max fok) - `faj` követelmény. */
  fajFortélyok: Record<string, number>;
  fegyverHarcmodorNév?: string;
  onToggleInfo: () => void;
  onFokChange: (fok: number) => void;
  onHint: (msg: string) => void;
  onRemove: () => void;
}

/** Fortély being taken: everything but the grade and how it was earned. */
export type FortélyJelölt = Pick<Fortely, 'id' | 'elem' | 'kiterjeszti'>;
