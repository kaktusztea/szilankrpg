import type { ModositoTabla, ManoverKövetelmény, ManoverGépiHatás } from '../../data-types';

export type Mód = 'aktív' | 'passzív';

export type FázisEredmény = 'pending' | 'igen' | 'nem';

export interface ManőverDef {
  id: string;
  név: string;
  nehézség: number;
  fázisok: string;
  fázis_info: { aktív: Record<string, string>; passzív: Record<string, string> };
  fázis_cselekvő: Record<string, 'én' | 'ellenfél'>;
  ellenpróba_bünteti: boolean;
  nincs_vé_csökkentés?: boolean;
  /** Találó Megakasztás után az Ellenpróba ennyi túldobással még sikeres (md/066_06 Nagy siker). */
  megakasztás_túldobás?: number | null;
  típus: string;
  hatás: { aktív: string[]; passzív: string[] };
  végrehajtás_té_módosító: number;
  gépi_hatás?: ManoverGépiHatás[];
  követelmények: ManoverKövetelmény[];
  helyzetfüggő_módosítók: ModositoTabla[];
}
