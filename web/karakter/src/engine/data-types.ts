import type { Karakter } from './types';
import type { Rule } from './reactive';

// --- Képzettség definíció ---
export interface ModositoSor {
  érték: number;
  leírás: string;
  /** Opcionális "prefix:érték" feltétel (pl. "fegyver_extra:pontos", "taktika:roham"). Teljesülésekor
   * a sor auto-bekapcsol a Manőver dobás popupban (kézi override marad). Üres/hiányzó = tisztán kézi. */
  feltétel?: string;
}

export interface ModositoTabla {
  kategória: string;
  mód?: 'single' | 'multi';  // default: 'single'
  /** Melyik dobó-oldalhoz tartozik: 'aktív' (default, az alkalmazó) vagy 'passzív' (ellene irányul). */
  mód_oldal?: 'aktív' | 'passzív';
  sorok: ModositoSor[];
}

export interface KepzettsegDef {
  /** Stabil képzettség-azonosító (átnevezéskor nem változik) - a hivatkozások célja (2026-10-17). */
  id: string;
  név: string;
  csoport: string;
  primer: boolean;
  többszörös: string[];
  próba: string;
  domináns_tulajdonságok: string[];
  helyzetfüggő_módosítók: ModositoTabla[];
  dobás_komment: { line: string }[];
  kapcsolódó_szituációk: { név: string; fájl: string }[];
  /** Többszörös képzettség elemhez kötött szituációi (elem → lista, pl. közelharc → Belharc folyamata). */
  kapcsolódó_szituációk_elem?: Record<string, { név: string; fájl: string }[]>;
  md_fájl: string;
}

// --- Kiterjesztés entry ---
export interface KiterjesztesEntry {
  fortély: string;
  /** A fortély megjelenített neve (a `fortély` mező az id). */
  név: string;
  típus: 'normál' | 'erős';
  maxfok: number;
  /** A kapcsolat leírása (a kapcsolódó képzettség md-jéből); üres ha nincs. */
  leírás: string;
}

// --- Fortély összefoglaló (UI-hoz) ---
export interface FortelyModosito {
  cél: string;
  alcél?: string;
  érték: number;
  mód: string;
  forrás: string;
  arány: number;
  feltétel: string;
  megjegyzés?: string;
}

export interface PróbaEnyhítés {
  képzettség: string;
  kategória: string;
  sorok: string[];   // üres = egész kategória
  érték: number;     // 999 = teljes immunítás
  fortély?: string;  // runtime: melyik fortélyból származik
}

export interface FortelyFokSummary {
  fok: number;
  hatás: string[];
  követelmény: string[];
  /** `feltétel`: a követelmény csak ekkor érvényes (pl. "fegyverfogás:kétkezes"); `alcél`: melyik felszerelés-rész
   *  harcmodora ("felszerelés:nagyobb_fegyver" / "felszerelés:kisebb_fegyver"). */
  /** `érték`: szám (szint / fok / küszöb) - kivétel a `páncél_hajlékonyság` ("nem_merev"). */
  követelmények: {
    név: string | string[]; érték: number | string; típus: string; feltétel?: string; alcél?: string;
    /** `max_össz_fegyverméret`: weapons (név) without the limit while held in both hands (Harci akrobatika). */ kivéve?: string[];
  }[];
  módosítók: FortelyModosito[];
  próba_enyhítések: PróbaEnyhítés[];
}

export interface FortelySummary {
  /** Kapcsolódó szituációk (szituaciok.yaml `kapcsolódik: fortély:<id>`). */
  kapcsolódó_szituációk?: { név: string; fájl: string }[];
  /** Stabil fortély-azonosító (átnevezéskor nem változik) - a hivatkozások célja (2026-10-17). */
  id: string;
  név: string;
  csoport: string;
  alcsoport?: string;
  maxfok: number;
  session_toggle: boolean;
  emlékeztető: boolean;
  kiérdemelhető: boolean;
  kp_perfok: number;
  ingyenes_perszint: number;
  többszörös_típus: string;
  többszörös_lista: string[];
  leírás: string;
  kiterjeszti_normál: string[];
  kiterjeszti_erős: string[];
  fokok: FortelyFokSummary[];
  md_fájl: string;
}

// --- Tradíció ---
export interface TradicioAltipus {
  név: string;
  pantheon?: string;
  leírás?: string;
}

export interface TradicioEntry {
  név: string;
  típus: string;
  altípusok: TradicioAltipus[];
}

// --- Nyelv ---
export interface NyelvEntry {
  név: string;
  kategória: string;
}

export interface TaktikaMegkötés {
  típus: string;
  mód: string;
  érték?: string | string[] | number;
}

export interface TaktikaEntry {
  /** Stable id (taktikak.yaml) - e.g. the `taktika_kötelező` Hatás refers to it. */
  id?: string;
  név: string;
  feltétel_kulcs: string;
  fokozatos: boolean;
  skálázható?: boolean;
  /** `alap_max`: only the base (first) and the MAX fok can be chosen (Támadó, Védő). */
  fokválasztás?: 'alap_max';
  módosítók?: Record<string, number>;
  hatások?: StatuszHatas[];
  fokok?: { fok: number; TÉ?: number; VÉ?: number; KÉ?: number; SP?: number; hatások?: StatuszHatas[] }[];
  megjegyzés?: string;
  /** A taktika kizárja a rendes Támadó dobást: helyette a TÉ chip a VÉ csökkentést nyitja (Fárasztás). */
  támadódobás?: 'vé_csökkentés';
  /** `első_csere`: a taktika az első oda-vissza csapás után lejár (Roham; headless sim). */
  lejárat?: 'első_csere';
  /** The user gives up the Kezdeményezés: acts after the rest (Kiváró; headless sim). */
  átengedi_ké?: boolean;
  /** The modifiers hold only for the round's 1st attack, and only without a wound since the kezdeményezés (Kiváró; headless sim). */
  érvényesség?: 'első_támadás_seb_nélkül';
  megkötések?: TaktikaMegkötés[];
  /** Taktika id that is compulsory next to this one, as long as its own megkötések allow it (Lovas roham: 1 támadás). */
  kötelező_társ?: string;
  kombó_mód: string;
  kombó_lista: string[];
  fortély_bővítés?: { fortély: string; extra_fokok_per_fok: number };
  csoport?: string;
  szűrő_harcmodorok?: string[];
  /** `védő`: the target's taktika (Lövéskitérés) - only the Aktív fül picker offers it, not the roll popups. */
  oldal?: 'védő';
}

export type LekerülőAkció = 'támadás' | 'manőver';

export type ManőverFázis = 'M' | 'V' | 'E';

export interface HarciHelyzetEntry {
  név: string;
  id: string;
  feltétel_kulcs: string;
  infó: string;
  csoport?: string;
  rejtett?: boolean;
  tiltja_taktikákat?: boolean;
  /** Goes off after this action of its owner (webapp: button, sim: automatic). */
  lekerül?: LekerülőAkció[];
  tiltott_fegyverfogások?: string[];
  /** The other hand is busy (reins): a másfélkezes weapon counts with its one-hand modes. */
  egy_kéz?: boolean;
  kizár_helyzetek?: string[];
  /** While active, a shield counts as at most this big (Belharc: kis). */
  pajzs_max_méret?: string;
  /** The user's manőver skips these phases, and the victim has no ellen-MP (Meglepetés, Orvtámadás, md/066_03). */
  manőver_könnyítés?: { kihagyott_fázisok: ManőverFázis[]; infó: string };
  /** Helyzet ids whose `hatások` do not apply while this one is active (Vakharc → Láthatatlan). */
  nullázza_helyzetek?: string[];
  hatások?: StatuszHatas[];
  /** ⚠ megjegyzés a dobás-popupban, amíg a helyzet aktív: dobás-cél (esemény-id) → szöveg (pl. `ké_dobás`). */
  megjegyzés_dobásra?: Record<string, string>;
  /** Nevesített tiltások (§42.4): fegyverenként kiértékelve, `tiltás:<id>`-ként hivatkozható. */
  tiltások?: { id: string; leírás: string; feltétel: { forrás: string; operátor: string; érték: unknown }[] }[];
  /** Switched on, the weapon in the dominant hand is captured (`session.foglyul_ejtett_fegyver`). */
  fegyver_foglyul?: boolean;
  fegyver_override?: {
    feltétel: { forrás: string; operátor: string; érték: unknown }[];
    módosítók: { cél: string; alcél?: string; érték: number; mód: string }[];
  };
}

/** Weapon usage requirement: a manőver requirement plus its consequence when not met: `tiltás` = no attack with it, effect list = weaker use (shield TÉ / VÉ, Min Erő: Hátrány). */
export interface HasználatKövetelmény extends Omit<ManoverKövetelmény, 'erősség'> { leírás: string; hiány: 'tiltás' | ExtraHatás[] }
export interface ManoverKövetelmény {
  erősség: 'normál' | 'erős';
  típus: 'képzettség' | 'fortély' | 'tulajdonság' | 'fegyver_kategória' | 'fegyver_sebzéstípus' | 'fegyver_tiltás' | 'harci_helyzet' | 'státusz' | 'kéz' | 'vagy' | 'egyéb';
  név?: string;               // gépi (képzettség / fortély; tulajdonság: csak fegyver-használatnál, Min Erő)
  /** gépi: képzettség szint/fortély fok (szám); fegyver kategória-kulcs/sebzéstípus-betű (string); harci_helyzet: id-k (bármelyik); fegyver_tiltás: tiltás-id-k (egyik sem) */
  érték?: number | string | string[];
  /** harci_helyzet: kinek a helyzete (alkalmazó / célpont); `nincs` (státusznál is): egyik sem lehet aktív. */
  kire?: 'alkalmazó' | 'cél';
  nincs?: boolean;
  /** fegyver_sebzéstípus: any mode of the weapon (not just the primary) - the sim checks the mode actually used. */
  bármely_mód?: boolean;
  /** vagy: met if any of these is met (Precíz támadás - pontra: Szúró mód VAGY ostorharc). */
  feltételek?: Omit<ManoverKövetelmény, 'erősség'>[];
  leírás?: string;            // informatív ('egyéb'); harci_helyzet: a generátor tölti, ha üres
}

export interface ManoverEntry {
  id: string;
  név: string;
  típus: string;
  nehézség: number;
  fázisok: string;
  fázis_info: { aktív: Record<string, string>; passzív: Record<string, string> };
  fázis_cselekvő: Record<string, 'én' | 'ellenfél'>;
  ellenpróba_bünteti: boolean;
  /** Hatás-szövegek a dobó szemszögéből: aktív (én hajtom végre) / passzív (ellenem). */
  hatás: { aktív: string[]; passzív: string[] };
  végrehajtás_té_módosító: number;
  /** Machine effects of a successful manőver (headless sim); the `hatás` text stays for the KM. */
  gépi_hatás: ManoverGépiHatás[];
  követelmények: ManoverKövetelmény[];
  helyzetfüggő_módosítók: ModositoTabla[];
}

export interface StatuszHatas {
  /** Egységes effekt-mód (konstansok.yaml → effekt_módok, engine_spec §42.2). */
  mód: string;
  érték?: number;
  cél: string;
  alcél?: string;
  megjegyzés?: string;
  /** Helyzetfüggő (KM dönti): a próba popupban kapcsolható, alapból ki - nem számít automatikusan (engine_spec §22.4). */
  szituációs?: boolean;
  feltétel?: string;
  /** `letilt manőver`: manőver ids that can still be carried out (Teljes Védekezés: the two kibontakozás). */
  kivéve?: string[];
  /** A Hatás-sablon (hatasok.yaml) id-je és kitöltött neve (build-idejű kifejtés, engine_spec §22.4). */
  hatás_id?: string;
  hatás_név?: string;
  /** `taktika_kötelező`: the required taktika (taktikak.yaml id) and its fok (number or "MAX"). */
  taktika?: string;
  taktika_fok?: number | 'MAX';
}

export interface StatuszFok {
  fok: number;
  alcím: string;
  hatások: StatuszHatas[];
}

export interface StatuszEntry {
  /** Hivatkozási kulcs (session.aktív_státuszok, feltételek). */
  id: string;
  név: string;
  kategória: string;
  többszörös?: boolean;
  alkategóriák?: string[];
  /** Az alkategóriák forrása (a build tölti ki az `alkategóriák`-at), a feliratokhoz. */
  alkategória_forrás?: 'tulajdonságok' | 'képzettségek';
  /** Generált (alkategória_forrás esetén): alkategória → megjelenítési név (pl. lexikum → Lexikum). */
  alkategória_címkék?: Record<string, string>;
  /** Felvételkor kötelező szabad szöveg max hossza (pl. Szakrális bélyeg); alkategóriaként tárolódik, a `{alkategória}` helyőrzőt tölti ki. */
  szabad_szöveg?: number;
  /** Goes off after this action of its owner (webapp: button, sim: automatic). */
  lekerül?: LekerülőAkció[];
  /** What keeps its fok current: `sérülés` = the ÉP rubrikák (no manual edit), `akadály` = the gear load. */
  automatikus?: 'sérülés' | 'akadály';
  fokok: StatuszFok[];
}

export interface EsemenyEntry {
  id: string;
  név: string;
  csoport: string;
  /** Próba-kategória definíció (md/010_11 "Ökölszabály: Próba-kategóriák"): a dobás Tulajdonsága dönti el. */
  tulajdonságok?: string[];
  /** Próba-kategória: rögzített képzettség-id lista (pl. szociális_próba). */
  képzettségek?: string[];
  /** Próba-kategória: minden képzettségpróba, kivéve ezeket a csoportokat (pl. nem_harci_próba). */
  kizárt_csoportok?: string[];
}

export interface LeíróHátterKategória {
  kategória: string;
  elemek: string[];
  többszörös: boolean;
}

export interface KarmaHátterEntry {
  név: string;
  többszörös: boolean;
}

export interface HatterekData {
  leíró_hátterek: LeíróHátterKategória[];
  karma_hátterek: KarmaHátterEntry[];
}

// --- Konstansok (belső, nem exportált a data-loader-ből) ---
// A `konstansok.yaml` MINDEN top-level kulcsa deklarált - nincs `[key: string]` catch-all,
// hogy a yaml ↔ típus drift fordítási hibaként jelentkezzen.
/** Egy próbatípus (Tulajdonság / Képzettség) paraméterei - konstansok.yaml `próba.*`. */
export interface PróbaTípusKonstansok {
  kocka: number;
  kiemelt_különbség: number;
  másodlagos_levonás: number;
  /** Képzetlen próba célszám-büntetése (csak képzettségnél; nem-fizikai képzettségre). */
  képzetlen_büntetés?: number;
  /** Missing Normal-extension fortély: penalty on the skill check (képzettség only; md/030_08_01). */
  kiterjesztés_hiány?: number;
  /** Extension fortély bonus per level from 2.fok (képzettség only; md/030_08_01). */
  kiterjesztés_fokbónusz?: number;
  nehézségek: { érték: number; név: string }[];
  nehézségek_extra: number[];
}

/** konstansok.yaml `próba` (§37). */
export interface PróbaKonstansok {
  előny_hátrány_max: number;
  összetett_max_másodlagos: number;
  tulajdonság: PróbaTípusKonstansok;
  képzettség: PróbaTípusKonstansok;
  vállalás: { max: number; kocka: number };
  helyettesítés: { min_szint: number; osztó: number; max: number };
}

export interface KonstansokRaw {
  próba: PróbaKonstansok;
  tulajdonság_érték: { min: number; max: number };
  /** Build-validációs katalógusok (gen/aktiv_ful, validators) - a runtime nem olvassa, a drift-ellenőrzés miatt típusos. */
  effekt_módok: string[];
  harcérték_célok: string[];
  version: number;
  harcérték_alap: { KÉ: number; TÉ: number; VÉ: number; CÉ: number };
  ép: { alap: number; edzettség_szorzó: number };
  sebesülés_küszöb_arány: { S1: number; S2: number; S3: number };
  kp: { perszint: number; szekunder_perszint: number; hm: number; cm: number; egyedi_fortély_perfok: number };
  arányok: { min_tsz: number; max_tsz: number; képzettség_nemprimer_max_szint_plusz: number; képzettség_max_szint: number; tulajdonság_pont_alap: number; tulajdonság_pont_tsz_bónusz: number; max_cm_perszint: number };
  tulajdonság_pontok: Record<string, number>;
  felszerelés: {
    keret_bázis: number;
    páncél_lefedettség_min: number;
    méret_pont: Record<string, number>;
    pajzs_pont: Record<string, number>;
    páncél_pont: { hajlékony: number; merev: number };
    hátrány_sáv: Record<string, number>;
  };
  páncél_struktúrák: {
    struktúra: string; leírás: string; fém: boolean; merev: boolean;
    mgt: number; sfé_fizikai: number; sfé_energia: number; ár_szorzó: number; idea_plusz_minusz: number;
  }[];
  páncél_fémalapanyagok: { anyag: string; sfé_bónusz: number; mgt: number }[];
  alapanyag_ár_szorzó: Record<string, number>;
  páncél_csatolt_tag_mgt: { hajlékonyvért_nem_fém: Record<string, number>; hajlékonyvért_fém: Record<string, number>; merevvért_fém: Record<string, number> };
  mesterfegyver_bónuszok: { fok: number; TÉ: number; VÉ: number; CÉ: number; SP: number }[];
  merevvértviselet_bónuszok: { fok: number; TÉ_büntetés_csökkentés: number }[];
  harcmodorok: { közelharci: string[]; távolsági: string[] };
  fegyver_kategória_harcmodor: Record<string, string>;
  fegyver_idea_plusz_minusz: number;
  több_támadás_TÉ_levonás: number;
  /** Sebesség of a weapon without one (Garott). */
  alap_sebesség: number;
  kétkezes_harc_max_össz_fegyverhossz: number;
  kétkezes_harc_max_fegyverhossz: number;
  kétkezes_harc_bónuszok: {
    fok: number; harckeret: number; mindkét_fegyver_értékei: boolean; mf: string;
  }[];
  kétkezes_harc_harckeret_levonás_osztó: number;
  fegyverfogás_opciók: { id: string; név: string }[];
  sebesülés_kategória_levonás: { szint: string; módosítók: { cél: string; mód: string; érték: number }[] }[];
  fájdalomtűrés_enyhítés: { szint: number; enyhítés: number }[];
  lövéskitérés: Record<string, { név: string; rövid: string; sávok: { max_táv: number; célszám: number }[] }>;
  sebesülés_kategóriák_száma: number;
  páncél_csatolt_tag_ár_osztó: number;
  hm_aszimmetria_osztó: number;
  vé_csökkentés_gombok: number[];
  /** md/081 "VÉ csökkentés bónusz": cap on the summed helyzet VÉ csökkentés bonuses. */
  vé_csökkentés_bónusz_max: number;
  taktika_vé_eltolás_limit: number;
  vé_csökkentés_alap: { fegyverhátrány: number; fegyverazonosság: number; fegyverelőny: number };
  /** md/064_02_07: melee hit → target VÉ drops by this much (always, even if armor absorbed all SP). Not for ranged. */
  vé_csökkenés_találatnál: number;
  /** Harc-feloldás (engine/harc/talalat.ts): túldobás SP, Győzelmi szabály, haldoklás próba. */
  harc_feloldás: {
    fegyverviszony_küszöb: number;
    túldobás_lépcső: number;
    túldobás_SP: number;
    győzelmi_vé_visszanyerés: number;
    plusz_támadás_vé_csökkenés: number;
    /** Attack k20 → Előny on the Sebzésdobás: the first row with k20 >= `min` (descending). */
    sebzés_előny_k20: { min: number; előny: number }[];
    másodlagos_sebzés_eh: number;
    haldoklás_próba: { tulajdonság: string; nehézség: number };
    elpusztíthatatlan_min_seb: number;
    bunyó: { fegyverek: string[]; fp_ép_arány: number };
    alap_méret_kategória: number;
  };
  skálázható_taktika_max_fok: { szint: number; max_fok: number }[];
  max_manőver_per_kör: number;
  nyílpuska_alap_támadás: string;
  távharc: {
    páros_hajítás_eh: number;
    területlövés: {
      nehézség: number; távolság_osztó: number;
      pajzs: { kicsi: number; közepes: number; nagy: number };
      arány: { fele_alatt: number; kevesebb: number; több: number; osztag: number };
      parancsnok_perfok: number; találat_lépcső: number; max_találat: number;
    };
  };
  páncél_max_rongálódás: number;
  páncél_max_végtagvédettség: number;
  pajzs_max_vé_levonás: number;
  közös_nyelv: string;
  fortély_csoport_sorrend: { id: string; label: string }[];
  nyelv_fok_nevek: Record<number, string>;
  nyelv_pont: { alapozó_szintek: number; pont_perszint: number };
  szilánk_max: number;
  akadály_állapot: { fém_páncél_hajlékony: number; fém_páncél_merev: number; pajzs_kis: number; pajzs_közepes: number; pajzs_nagy: number };
  /** Generált (a build a tulajdonság_kategóriák-ból deriválja: fizikai, majd szellemi). */
  tulajdonság_sorrend: string[];
  /** Tulajdonság-kategóriák (md/010_05_01_00) - az egyetlen forrás; esemenyek fizikai_próba / szellemi_próba is ebből. */
  tulajdonság_kategóriák: { fizikai: string[]; szellemi: string[] };
  képzettség_csoport_sorrend: { id: string; label: string }[];

  // Aura / Misztikus (§34)
  aura: {
    mágiaellenállás_konstans: number;
    tsz_önuralom_szorzó: number;
    aurakiterjesztés_levonás: { táv: string; szellemkéz: number; zóna: number }[];
    auraerősítés_tábla: { komplexitás: number; bónusz: number }[];
    összhang: { varázsló: { érték: number; leírás: string }[]; áldozat: { érték: number; leírás: string }[] };
    képzettség_bónusz: { szint: number; bónusz: number }[];
  };
  manőver: { max_mp_támadó: number; max_mp_védő: number; alap_hm_osztó: number; pont_szorzó: number; belharc_fok_szorzó: number; végrehajtás_TÉ_standard: number; végrehajtás_kocka: number; ellenpróba_kocka: number; ellenpróba_normál_hiány_eh: number; sikertelen_manőver_vé_csökkentés: number; sentinel_nem_kísérelhető: number; sentinel_immunis: number; globális_módosítók: ModositoTabla[]; nem_belharcos_módosítók: ModositoTabla[] };
  rögzített_taktikák: string[];
  fegyver_anyagok: string[];
  páncél_méret_illeszkedés: { fokozat: string; mgt: number }[];

  // Build-script (data/gen) és ár / páncél számítás által olvasott listák, táblák.
  feltétel_prefixek: string[];
  képzettség_csoportok: string[];
  páncél_védett_terület: Record<string, number>;
  ár_szorzó_idea: { idea: number; ár_szorzó: number }[];
  fegyver_ár_szorzó_hossz: { hossz_min: number; hossz_max: number | null; ár_szorzó: number }[];
  páncél_ár_szorzó_kidolgozottság: Record<string, number>;
}

// --- Betöltött adat ---

/** Páncélosztály - a Sebzésjelleg × páncél mátrix 5 oszlopa (l. sebzesjelleg_pancel_matrix.yaml). */
export type Páncélosztály = 'csupasz' | 'puha' | 'bor' | 'lanc' | 'merev';

/** Sebzésjelleg × páncélosztály → SP delta lookup + struktúra→osztály leképezés. */
export interface SebzésjellegPáncélMátrix {
  matrix: Record<string, Record<Páncélosztály, number>>;
  struktúra_osztály: Record<string, Páncélosztály>;
  /** Beast hide / fur examples per armour class (md/069_08) - Sebzés popup paw-icon help. */
  bestia_példák: Record<Páncélosztály, string>;
}

/** Egy extra feltétele (ÉS-kapcsolat a tömbön belül). */
export interface ExtraFeltétel { típus: string; érték?: string | number; név?: string; id?: string }
/** Egy extra hatása (harcérték-módosító). */
export interface ExtraHatás { cél: string; mód: string; érték?: number; alcél?: string; feltétel?: string }
/** Teljes fegyver-extra definíció (id-kulcsolt, `fegyver_extrak.json`). */
export interface FegyverExtraDef {
  id: string; név: string; csoport?: string; leírás?: string;
  /** Az extra oldalisága (2026-10-26): "aktív" (én alkalmazom) | "passzív" (ellenem/a fegyverem ELLEN).
   *  A Manőver ablak Mód-jával vetjük össze - a régi `manőver_állapot` feltételt váltotta ki. */
  állapot?: 'aktív' | 'passzív';
  /** A hatás értékelése a fegyver tulajdonosára nézve (info / megjelenítés, a kiértékelést nem befolyásolja). */
  előjel: 'pozitív' | 'negatív' | 'semleges';
  feltétel?: ExtraFeltétel[]; hatás?: ExtraHatás[];
}

export interface GameData {
  konstansok: KonstansokRaw;
  fegyverek: FegyverAlap[];
  sebzésjellegPáncélMátrix: SebzésjellegPáncélMátrix;
  fegyverExtrák: Record<string, FegyverExtraDef>;
  /** Idea szint (-5..5, string kulcs) → harcérték-hatás. A példány-Idea delta futásidejű számításához. */
  fegyverIdeaTabla: Record<string, { TÉ: number; VÉ: number; SP: number; sebesség: number; súly: number }>;
  tavfegyverek: TavfegyverAlap[];
  tavharcSzorzok: TavharcSzorzok;
  kepzettsegKp: { szint: number; kp: number }[];
  harcmodorBonusz: { szint: number; TÉ: number; VÉ: number; CÉ: number }[];
  kepzettsegDefs: KepzettsegDef[];
  kiterjesztesek: Record<string, KiterjesztesEntry[]>;
  fajNevek: string[];
  fajKeretek: Record<string, Record<string, [number, number]>>;
  /** Faj → lénykategória (1-7, md/065_03 Lények méret különbsége). */
  fajMéret: Record<string, number>;
  /** md/150 szituációk gépi kivonata (szituaciok.yaml) - a headless sim `szituáció` lépése. */
  szituációk: SzituációDef[];
  /** faj → {fortély név: max fok} (érzék + ajánlott fortélyok) - a `faj` követelmény-típushoz. */
  fajFortélyok: Record<string, Record<string, number>>;
  primerFortelyok: string[];
  fortelySummaries: FortelySummary[];
  tradiciok: TradicioEntry[];
  nyelvek: NyelvEntry[];
  taktikak: TaktikaEntry[];
  harciHelyzetek: HarciHelyzetEntry[];
  manoverek: ManoverEntry[];
  statuszok: StatuszEntry[];
  esemenyek: EsemenyEntry[];
  hatterek: HatterekData;
  rules: Rule[];
  emptyKarakter: Karakter;
  testKarakter: Karakter;
}

// ============================================================
// Fegyver (alaptípus, fegyverek_v2.json - Fegyvergenerátor v2)
// ============================================================

export interface FegyverMod {
  aktor: string;
  jelleg: string;
  sebzéstípus: 'elsődleges' | 'másodlagos';
  TÉ: number;
  VÉ: number;
  SP: number;
  Átütés: number;
  Sebesség: number | null;
  Forgatás: 'egykezes' | 'másfélkezes' | 'másfélkezes · 1 kézzel' | 'kétkezes' | 'kétkezes · 1 kézzel';
  Erőlimit: number;
  FP: boolean;
}

export interface FegyverExtra {
  id: string;
  név: string;
}

export interface FegyverAlap {
  név: string;
  kategória: string;
  megjegyzés: string;
  fegyverhossz: number;
  akadály: number;
  súly: string;                 // könnyű/átlagos/nehéz/súlyos
  övön_hordható: boolean;
  felszerelés_pont: number;     // kész érték (json_export.felszereles_pont, md/010_03_06)
  ár: number | null;
  ár_alap: number | null;       // a fix felépítés alapára (osztály × fejdarab × hossz); a chip ebből × anyag × idea
  alapanyag: string;            // gyári anyag (fém-rész); felvételi anyag-default + fém-e levezetés (fa/kő → nem hangolható)
  idea_default: number;
  extrák: FegyverExtra[];
  /** Mi kell a fegyver használatához (mind); l. md/068_01_01 Használat. */
  használat_követelmény?: HasználatKövetelmény[];
  módok: FegyverMod[];
  /** Kétkezes fegyver egy kézzel (kiesett kéz, md/068_01_07); a másfélkezes egykezes módjai a `módok`-ban vannak. */
  egykezes_módok?: FegyverMod[];
}

// ============================================================
// Távharc szorzók (tavharc_szorzok.json)
// ============================================================

export interface TavharcSzorzoEntry {
  id: number;
  leírás: string;
  szorzó: number;
  /** The row a failed Lövéskitérés sets (md/073). */
  sikertelen_kitérés?: boolean;
}

export interface TavharcSzorzok {
  célpont_mozgás: TavharcSzorzoEntry[];
  lövész_mozgás: TavharcSzorzoEntry[];
  célpont_méret: TavharcSzorzoEntry[];
  észlelhetőség: TavharcSzorzoEntry[];
  szél: TavharcSzorzoEntry[];
}

// ============================================================
// Távfegyver (alaptípus, tavfegyverek_v2.json)
// ============================================================

/** Próba-enyhítés sentinel: ekkora (vagy nagyobb) enyhítés teljes immunitás. L. `PróbaEnyhítés.érték`. */
export const PRÓBA_IMMUNITÁS_KÜSZÖB = 999;

/** SP sentinel: a fegyver nem sebez (nincs / speciális sebzés). L. TavfegyverAlap.SP. */
export const SP_NINCS = -99;

export interface TavfegyverAlap {
  név: string;
  kategória: string;
  harcmodor: string;
  CÉ: number;
  Osztó: number;
  SP: number;                 // -99 sentinel = nincs / spec sebzés
  Sebesség: number;           // -1 = nincs sebesség (nyílpuskák)
  tár?: number;               // táras nyílpuska: ennyi lövés (körönként 1) után 1 kör újratöltés
  sebzésjelleg: 'S' | 'V' | 'Z' | 'spec';
  Átütés: number;
  forgatás: string;
  erőbónusz_limit: number;
  hatótáv_bázis: number;      // méter, fix rész
  hatótáv_erő_szorzó: number; // tényleges hatótáv = bázis + Erő × szorzó
  idea_default: number;
  extrák: string[];
  megjegyzés: string;
}

/** Dobásmódosító of a szituáció; at most one per `csoport`. */
export interface SzituációMódosító { név: string; érték: number; csoport?: string }

/** One side's próba in a szituáció: no `képzettség` → tulajdonságpróba. */
export interface SzituációPróbaFél {
  képzettség?: string;
  /** Selectable tulajdonságok. */
  tulajdonság: string[];
  módosítók?: SzituációMódosító[];
}

export interface SzituációPróba extends SzituációPróbaFél {
  id: string;
  név: string;
  /** md file of the numbers when not the szituáció's own (build gate only). */
  forrás?: string;
  /** Target table; missing (and no ellenpróba) = the KM sets it. */
  nehézség?: { érték: number; feltétel: string }[];
  ellenpróba?: SzituációPróbaFél;
  megjegyzés?: string;
}

/** szituaciok.yaml entry (schemas/szituacio.yaml). */
export interface SzituációDef {
  id: string;
  név: string;
  fájl: string;
  kapcsolódik: string[];
  próbák: SzituációPróba[];
  megjegyzés?: string;
}

/** manoverek.yaml `gépi_hatás`: harci helyzet on / off, a fixed ÉP wound, weapon damage as on a hit, the target's next attack lost, death, out of melee. */
export interface ManoverGépiHatás {
  típus: 'helyzet_be' | 'helyzet_ki' | 'seb' | 'sebzés' | 'támadás_vesztés' | 'halál' | 'közelharcból_ki';
  kire: 'alkalmazó' | 'cél';
  /** Harci helyzet name / ÉP (`seb`) / ÉP bonus on top of the weapon damage (`sebzés`). */
  érték?: string | number;
  seb_típus?: 'S' | 'V' | 'Z' | 'FP';
  /** `sebzés`: false = the target's SFÉ does not apply (Precíz támadás). */
  sfé?: boolean;
  /** `sebzés`: true = the sebzésjelleg modifier uses the `csupasz` column (uncovered area, md/066_05). */
  csupasz?: boolean;
}
