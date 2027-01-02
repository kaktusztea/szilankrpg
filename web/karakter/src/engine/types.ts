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
  /** Példány-azonosító (engine/fegyver-id.ts, pl. `tőr_1`): a session erre hivatkozik. */
  id: string;
  alap: string;
  név: string;
  anyag: string;
  idea: number;
  /** Ha nincs nála ('nincs' / 'külső'): a Harc fülön nem választható. */
  hely?: Hely;
}

export interface TavfegyverPeldany {
  id: string;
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
  /** Csak 'külső' lehet: a viselve / nincs nálad állapot a `session.aktív_páncél`. */
  hely?: Hely;
}

export interface PajzsPeldany {
  méret: string;  // 'kis' | 'közepes' | 'nagy' | ''
  /** Pajzsrongáló extra (md/068_01_03): tartós Pajzs-VÉ levonás, csak javíttatás szünteti meg. */
  vé_levonás?: number;
  /** Ha nincs nála ('nincs' / 'külső'): harcban nem választható. */
  hely?: Hely;
}

/** Hol van a tárgy / fegyver / pajzs / páncél: hiányzik = nálad; 'nincs' = nincs nálad; 'külső' = külső tárolóban
 * (lovon / szekéren). Mindkét érték kiveszi a Felszerelés-terhelésből ÉS a harcból. */
export type Hely = 'nincs' | 'külső';

export interface FelszerelésTárgy {
  név: string;
  méret: 'kicsi' | 'közepes' | 'nagy';
  hely?: Hely;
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
  /** Ügyesebb kéz: `fegyverek[].id` / `puszta_kéz` / `pajzs` (engine/fegyver-id.ts). */
  aktív_fegyver: string;
  /** Gyengébb kéz: `fegyverek[].id`, '' = nincs. */
  aktív_fegyver_bal: string;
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
  /** `távfegyverek[].id` / `alkalmatlan:<fegyver név>` / `alkalmi_tárgy`, '' = nincs. */
  aktív_távfegyver: string;
  ké_dobások: number[];
  té_dobások: TéDobás[];
  /** Pajzsbénító extra id (md/068_01_03): a pajzsba akadt fegyver extrája, kihúzásig (l. pajzsBénítás). */
  pajzs_bénítás?: string;
  /** Name of the captured weapon (Fegyver lánccsapdában); missing: the one(s) in hand. Counts only while the helyzet is on. */
  foglyul_ejtett_fegyver?: string;
}

/** Egy Támadó dobás naplóbejegyzés: TÉ eredmény + opcionális Sebzés (SP) és/vagy VÉ csökkentés eredmény. */
export interface TéDobás {
  /** Hiányzik, ha nem volt támadó dobás (pl. sikertelen manőver V dobás nélkül). */
  té?: number;
  sp?: number;
  vé_csökkentés?: number;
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
  snapshot: Partial<Karakter>;  // full state snapshot (session, checkpoints, uid nélkül)
}

export interface Karakter {
  uid: string;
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
  felszerelés: { tárgyak: FelszerelésTárgy[]; /** Hiányzó = nem. */ úton?: boolean };
  előtörténet: Előtörténet;
  jegyzetek: string;
  napló: NaploBejegyzes[];
  checkpoints: Checkpoint[];
  session: Session;
  /**
   * Kiterjesztő fortélyok manuális teljesül/nem-teljesül felülbírálása képzettségenként.
   * Kulcs: `"${képzettség kulcs}|${fortély id}"` (`negálásKulcs`). A kulcs JELENLÉTE = az automatikus
   * kiértékelés (legalább 1× felvéve?) NEGÁLVA. Csak többszörösen felvehető fortélyokra
   * (a KM dönti el, a *kapcsolódó* spec_elem van-e felvéve - gépileg nem tudható).
   */
  kiterjesztés_negálva: string[];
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
// Default előtörténet (megosztó link: csak a származás_helye megy át)
// ============================================================

export const DEFAULT_ELOTORTENET: Előtörténet = {
  származás_helye: '',
  szociális_érzék: '',
  külső: '',
  előtörténet: '',
};

// ============================================================
// Default session (új / linkből érkező karakter, checkpoint visszaállítás)
// ============================================================

export const DEFAULT_SESSION: Session = {
  szilánk: 1,
  vé_csökkenés: 0,
  vé_history: [],
  manőver_pont_használt: 0,
  sebzések: [],
  aktív_fegyver: 'puszta_kéz',
  aktív_fegyver_bal: '',
  aktív_páncél: true,
  aktív_taktikák: [],
  aktív_helyzetek: [],
  aktív_manőver: '',
  aktív_státuszok: [],
  auto_státuszok: {},
  narratív_módosítók: [],
  harci_akrobatika: false,
  fegyverfogás: 'egyfegyveres',
  aktív_távfegyver: '',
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
