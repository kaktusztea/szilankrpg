// ============================================================
// Karakter (mentett példány - megfelel data/schemas/karakter.yaml v2)
// ============================================================

export interface Tulajdonsagok {
  erő: number;
  edzettség: number;
  ügyesség: number;
  gyorsaság: number;
  intelligencia: number;
  emlékezet: number;
  önuralom: number;
  érzékenység: number;
}

export interface Kepzettseg {
  /** Képzettség-id (kepzettsegek.json). */
  id: string;
  /** Többszörösnél a választott elem (harcmodor-elem / szabad szöveg), egyébként ''. Kulcs: engine/azonosito.ts képzKulcs. */
  elem: string;
  szint: number;
}

export interface Fortely {
  /** Fortély-id (fortelyok.json); egyedi fortélynál 'egyedi'. */
  id: string;
  /** Többszörösnél a választott elem; egyedi fortélynál a neve; egyébként ''. */
  elem: string;
  fok: number;
  kiérdemelt?: boolean;
  kiterjeszti?: string[];
}

export interface FegyverPeldany {
  alap: string;
  név: string;
  anyag: string;
  idea: number;
  /** A karakternél van-e (Felszerelés keret: számít). false → kikerül + Harc fülön nem választható. Default true. */
  felszerelésben: boolean;
}

export interface TavfegyverPeldany {
  alap: string;
  idea: number;
}

export interface PancelPeldany {
  alap: string;
  név: string;
  fémalapanyag: string;
  idea: number;
  kidolgozottság: string;
  sisak: boolean;
  végtagvédettség: number;
  méret_illeszkedés: string;
  rongálódás: number;
}

export interface PajzsPeldany {
  méret: string;  // 'kis' | 'közepes' | 'nagy' | ''
  /** Pajzsrongáló extra (md/068_01_03): tartós Pajzs-VÉ levonás, csak javíttatás szünteti meg. */
  vé_levonás?: number;
}

export interface FelszerelésTárgy {
  név: string;
  méret: 'kicsi' | 'közepes' | 'nagy';
  /** Hol van a tárgy: default (hiányzó) = nálad; 'nincs' = nincs nálad; 'külső' = külső tárolóban
   * (lovon/szekéren). A 'nincs' és 'külső' egyaránt kiveszi a terhelésből (0 pont, kiszürkítve). */
  hely?: 'nincs' | 'külső';
}

export interface Előtörténet {
  származás_helye: string;
  szociális_érzék: string;
  külső: string;
  előtörténet: string;
}

export interface NaploBejegyzes {
  dátum: string;
  km: string;
  kaland: string;
  események: string;
}

export interface SebzésRubrika {
  típus: 'S' | 'V' | 'Z' | 'FP';
  sorszám: number;
}

export interface AktívTaktika {
  név: string;
  fok?: number;
}

/** A Session boolean mezői. Egy session_toggle fortély runtime állapota a fortély-id nevű mező
 * (build-gate: `data/gen/validators.py` → `session_toggle_hibak`). */
export type SessionBoolKulcs = { [K in keyof Session]-?: Session[K] extends boolean ? K : never }[keyof Session];

export interface Session {
  szilánk: number;
  vé_csökkenés: number;
  vé_history: number[];
  manőver_pont_használt: number;
  sebzések: SebzésRubrika[];
  aktív_fegyver_index: number;
  aktív_fegyver_bal_index: number;
  kétkezes_harc: boolean;
  aktív_pajzs: boolean;
  aktív_páncél: boolean;
  aktív_taktikák: AktívTaktika[];
  aktív_helyzetek: string[];
  aktív_manőver: string;
  aktív_státuszok: string[];
  /** Automatikus státusz-források (Akadály → fizikai, ÉP → sérült) nyilvántartása: a beállított `fok` és az alatta
   *  lévő kézi fok (`alatta`), hogy a forrás megszűnésekor a kézi fok visszaálljon (md/082: a magasabb fok érvényes). */
  auto_státuszok: Record<string, AutoStátuszRekord>;
  narratív_módosítók: NarratívMódosító[];
  harci_akrobatika: boolean;
  fegyverfogás: 'egyfegyveres' | 'fegyver_pajzs' | 'fegyver_hárító' | 'kétkezes';
  aktív_távfegyver_index: number;
  ké_dobások: number[];
  té_dobások: TéDobás[];
  /** Pajzsbénító extra id (md/068_01_03): a pajzsba akadt fegyver extrája, kihúzásig (l. pajzsBénítás). */
  pajzs_bénítás?: string;
}

/** Egy Támadó dobás naplóbejegyzés: TÉ eredmény + opcionális Sebzés (SP) és/vagy VÉ csökkentés eredmény. */
export interface TéDobás {
  /** Hiányzik, ha nem volt támadó dobás (pl. sikertelen manőver V dobás nélkül). */
  té?: number;
  sp?: number;
  veCsökkentés?: number;
}

/** Egy automatikus státusz-forrás nyilvántartása (`Session.auto_státuszok`, engine/statusz.ts `autoStátuszLépés`). */
export interface AutoStátuszRekord {
  fok: number;
  alatta: number;
}

export interface NarratívMódosító {
  szöveg: string;
  érték?: number;  // opcionális: Előny/Hátrány (-2..+2)
}

export interface Checkpoint {
  id: string;               // nanoid 8 char
  név: string;              // max 20 karakter
  dátum: string;            // ISO timestamp
  snapshot: Partial<Karakter>;  // full state snapshot (session, checkpoints, uid, id_leíró nélkül)
}

export interface Karakter {
  uid: string;
  id_leíró: string;
  schema_version: number;
  név: string;
  becenév: string;
  jk: boolean;
  játékos: string;
  mentés_dátum: string;
  tsz: number;
  leírás: string;
  kor: number;
  anyanyelv: string;
  vallás: string;
  tulajdonságok: Tulajdonsagok;
  HM_TÉ: number;
  HM_VÉ: number;
  CM: number;
  képzettségek: Kepzettseg[];
  fortélyok: Fortely[];
  hátterek: { faj: string; leíró: string[]; karma: string[] };
  fegyverek: FegyverPeldany[];
  távfegyverek: TavfegyverPeldany[];
  páncél: PancelPeldany;
  pajzs: PajzsPeldany;
  felszerelés: { tárgyak: FelszerelésTárgy[]; kizárt_auto: ('pajzs' | 'páncél')[]; külső: string[]; /** Default igen: hiányzó = true, csak explicit false = nem. */ úton?: boolean };
  előtörténet: Előtörténet;
  jegyzetek: string;
  napló: NaploBejegyzes[];
  checkpoints: Checkpoint[];
  session: Session;
  /**
   * Kiterjesztő fortélyok manuális teljesül/nem-teljesül felülbírálása képzettségenként.
   * Kulcs: `"${képzettségNév}|${fortélyNév}"`. A kulcs JELENLÉTE = az automatikus
   * kiértékelés (legalább 1× felvéve?) NEGÁLVA. Csak többszörösen felvehető fortélyokra
   * (a KM dönti el, a *kapcsolódó* spec_elem van-e felvéve - gépileg nem tudható). Opcionális.
   */
  kiterjesztés_negálva?: string[];
  /** Élőholt / szörny regeneráció kör elején (md/064_02_09). Opcionális: hiánya = nincs. */
  lény_regeneráció?: LényRegeneráció;
}

/** md/064_02_09: `vé_teljes` - a VÉ minden kör elején teljesen visszaáll (élőholt, szörny 2.); `ép` - ennyi ÉP / kör (szörny 3.). */
export interface LényRegeneráció { vé_teljes: boolean; ép: number }

/**
 * Tárolt/mentett karakter: a `Karakter` + az undo stack, ahogy a localStorage-ban
 * és a mentett fájlokban szerepel. Az `_undo` NEM része a séma-validációnak.
 */
export type StoredKarakter = Karakter & { _undo?: unknown };

// ============================================================
// Default előtörténet (betöltéskor hiányzó előtörténet pótlása)
// ============================================================

export const DEFAULT_ELOTORTENET: Előtörténet = {
  származás_helye: '',
  szociális_érzék: '',
  külső: '',
  előtörténet: '',
};

// ============================================================
// Default session (betöltéskor hiányzó session pótlása)
// ============================================================

export const DEFAULT_SESSION: Session = {
  szilánk: 1,
  vé_csökkenés: 0,
  vé_history: [],
  manőver_pont_használt: 0,
  sebzések: [],
  aktív_fegyver_index: 0,
  aktív_fegyver_bal_index: -1,
  kétkezes_harc: false,
  aktív_pajzs: false,
  aktív_páncél: true,
  aktív_taktikák: [],
  aktív_helyzetek: [],
  aktív_manőver: '',
  aktív_státuszok: [],
  auto_státuszok: {},
  narratív_módosítók: [],
  harci_akrobatika: false,
  fegyverfogás: 'egyfegyveres',
  aktív_távfegyver_index: -1,
  ké_dobások: [],
  té_dobások: [],
};

// ============================================================
// Undo (a mentett fájlba és a slotba is bekerül)
// ============================================================

/**
 * Undo patch: a minimal inverse operation.
 * - For scalar fields: { field, prev } - restore field to prev value
 * - For array fields: { field, op, index?, item?, prev? }
 */
export type UndoPatch =
  | { field: string; prev: unknown; ckey?: string }                          // scalar overwrite (ckey: optional coalesce discriminator)
  | { field: string; op: 'add'; item: unknown }                               // was added → undo = remove
  | { field: string; op: 'remove'; index: number; item: unknown }             // was removed → undo = re-insert
  | { field: string; op: 'update'; index: number; prev: unknown }             // was updated → undo = restore prev

/** Undo stack push (useUndo): description + inverse patches (+ the new value for coalescing). */
export type PushUndo = (leírás: string, patches?: UndoPatch[], nextValue?: unknown) => void;

/** The session state setter passed down to the session-editing pickers / popups. */
export type SetSession = (next: Session | ((prev: Session) => Session)) => void;

export interface UndoEntry {
  timestamp: number;
  leírás: string;
  patches: UndoPatch[];
}
