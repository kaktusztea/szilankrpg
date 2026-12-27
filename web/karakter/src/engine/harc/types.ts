// Combat calc result types (shared by the Harc / Aktív / Távharc tabs).
import type { ExtraKontextus } from '../extrak-info-calc';

/** Egy fegyver-mód (Aktor) kiszámított harcértékei. */
export interface FegyverResultMód {
  aktor: string;
  jelleg: string;
  sebzéstípus: 'elsődleges' | 'másodlagos';
  Forgatás: string;
  TÉ: number;
  VÉ: number;
  SP: number;
  Átütés: number;
  támadások: number;
  harckeret: number;
  sebesség: number;
  /** The weapon's own values as counted (helyzet / extra / fortély base swaps included). */
  alap_TÉ: number;
  alap_VÉ: number;
  alap_SP: number;
  /** The harcmodor used (elem id) and its level bonus. */
  harcmodor: string;
  harcmodor_TÉ: number;
  harcmodor_VÉ: number;
  /** A Mesterfegyver-bónusz TÉ/VÉ része - a fegyver-járulék post-szorzóhoz (Beszorítva). */
  mf_TÉ: number;
  mf_VÉ: number;
  /** Példány-Idea eltérése a fegyver alap Ideájától. */
  idea_TÉ: number;
  idea_VÉ: number;
  idea_SP: number;
  /** What a járulék effect (Beszorítva) took away from the weapon's part (<= 0). */
  járulék_TÉ: number;
  járulék_VÉ: number;
  /** Az Erőbónusz felső határa ennél a módnál. */
  erőlimit: number;
  /** Az SP-ben lévő Erőbónusz (min(Erő, mód Erőlimit) × (1 + fortély-arány), FLOOR) - a Sebzés popup bontásához. */
  sp_erőbónusz: number;
  /** Az SP-ben lévő Mesterfegyver-bónusz (konstansok.mesterfegyver_bónuszok) - a Sebzés popup bontásához. */
  sp_mf: number;
  // Harckeret részletezés
  hk_harcmodor: number;
  hk_gyorsaság: number;
  hk_mgt: number;
  hk_fortély: number;
}

/** Egy fegyver összesített eredménye: az elsődleges mód adatai a gyökéren (táblázat-nézet),
 * PLUSZ az összes mód listája (`módok`) a Támadó dobás mód-választójához. */
export interface FegyverResult extends FegyverResultMód {
  fegyver_név: string;
  /** Példány-becenév (FegyverPeldany.név) - ha nem üres, a megjelenítésben felülírja a fegyver_név-et. */
  becenév?: string;
  fegyverhossz: number;
  módok: FegyverResultMód[];
  /** Erre a fegyverre ható aktív tiltás-id-k (pl. "belharc_fegyver") - figyelmeztetéshez (§42.4). */
  tiltások?: string[];
  /** A fegyver biztosan nem teljesülő használati követelményeinek leírása (pl. Garott: nincs Orvtámadás) - figyelmeztetéshez. */
  használatHiány?: string[];
  /** A sorra ható fortély-módosítók (soronként kiértékelt feltételekkel, pl. Belharcos, Pajzshasználat) - bontáshoz. */
  fortély?: Record<string, number>;
}

/** One weapon's counted share of a kétkezes pair (0 where the rules leave it out). */
export interface KétkezesRész {
  név: string;
  TÉ: number; VÉ: number;
  idea_TÉ: number; idea_VÉ: number;
  mf_TÉ: number; mf_VÉ: number; mf_SP: number;
}

/** Kétkezes harc: the pair's joint result, with each weapon's share. */
export interface KétkezesFegyverResult extends FegyverResult {
  sumFegyverhossz: number;
  nagyobb: KétkezesRész;
  kisebb: KétkezesRész;
  /** Harckeret of the untrained (0. fok) fighter; a fortély fok brings its own as a módosító. */
  hk_képzetlen: number;
  /** Harckeret levonás of the summed weapon length (<= 0). */
  hk_fegyverhossz: number;
}

/** Fegyver + pajzs / hárítófegyver fogás: what the other hand adds. */
export interface FogásResult { név: string; VÉ_bónusz: number; TÉ_büntetés: number }

export interface HarcComputed {
  ké: number;
  épValue: number;
  manöverPont: number;
  manőverAlap: number;
  sfé_fizikai: number;
  sfé_energia: number;
  páncélLefedettség: number;
  páncélMGT: number;
  merevvértBüntetés: number;
  taktikaMods: Record<string, number>;
  /** Harci helyzetek saját oldali harcérték-módosítói (pl. Láthatatlan VÉ +10) - §42 effekt-gyűjtő. */
  helyzetMods: Record<string, number>;
  /** Harci helyzetek `vé_csökkentés` flat bővítései forrás-bontással (pl. Meglepetés +2). */
  helyzetVéCsökkentés: { forrás: string; érték: number }[];
  fortelyMods: Record<string, number>;
  fegyverResults: FegyverResult[];
  kétkezesResult: KétkezesFegyverResult | null;
  fogásResult: FogásResult | null;
  pajzsVÉ: number;
  véVeszSzorzó: number;
  véVeszSzorzóForrás: string;
  pajzsFegyverNév: string | null;
  belharciAktív: boolean;
  maxVéCsökk: number;
  oszlopMéret: number;
  téLevonások: number[];
  feltételTeljesül: (feltétel: unknown) => boolean;
  extraKontextus: ExtraKontextus;
}
