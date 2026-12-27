/**
 * Felszerelés keret és terhelés (md/010_03_06_felszereles.md).
 *
 * Keret = 2 + Erő. A karakternél lévő tárgyak/fegyver/pajzs/páncél pontot vonnak le
 * (kicsi:0, közepes:1, nagy:2). Ha a terhelés meghaladja a keretet, a túllépés Hátrányt
 * ad a Fizikai Tulajdonság-/Képzettségpróbákra (NEM a harckeretre - az a modell kivezetve,
 * l. engine_spec §15/§33.1). A pont-leképezések a `konstansok.felszerelés` data-ból jönnek.
 *
 * Hol van egy darab: a saját `hely` mezője (hiányzik = nálad); a páncélnál a viselve / nincs a `session.aktív_páncél`.
 */
import type { Hely, Karakter } from './types';
import type { GameData } from './data-loader';
import { lookupFegyver } from './lookup';
import { evalRule } from './reactive';

export interface FelszerelésSor {
  /** Megjelenítendő név (fegyver/pajzs/páncél neve, vagy kézi tárgy neve). */
  név: string;
  /** A sor pontja (0/1/2). */
  pont: number;
  /** Sor típusa: auto (fegyver/pajzs/páncél, read-only név) vagy kézi. */
  típus: 'fegyver' | 'pajzs' | 'páncél' | 'kézi';
  /** Számít-e a terhelésbe: nálad van (`hely` nincs megadva); páncél: viselve + elég fedés is. */
  számít: boolean;
  /** A sor "külső tárolóban" (lovon/szekéren) jelzővel van-e ellátva. Tisztán megjelenítési
   * (🟤 helyett szöveg); terhelésbe nem számít - a `számít` már false ilyenkor. */
  külső: boolean;
  /** Fegyver-példány id / 'pajzs' / 'páncél' (l. `helyBeállítva`) / kézi tárgy neve. */
  kulcs: string;
}

export interface FelszerelésHátrány {
  /** Előny/Hátrány szint a Fizikai próbákra (0 vagy negatív). */
  ehSzint: number;
  /** A próba automatikus kudarc (túllépés > a sávok). */
  autoKudarc: boolean;
  /** A karakter nem tud harcolni (jelzés, KM dönt). */
  nemHarcol: boolean;
}

/** Felszerelés keret: 2 + Erő (nyers tulajdonság-érték). */
export function felszerelésMax(karakter: Karakter, data: GameData): number {
  return data.konstansok.felszerelés.keret_bázis + (karakter.tulajdonságok.erő ?? 0);
}

/**
 * A Felszerelés táblázat sorai (auto: fegyverek + pajzs + páncél; kézi tárgyak).
 * A `számít` flag dönti el, bekerül-e a terhelésbe.
 */
export function felszerelésSorok(karakter: Karakter, data: GameData): FelszerelésSor[] {
  const fp = data.konstansok.felszerelés;
  const sorok: FelszerelésSor[] = [];

  for (const f of karakter.fegyverek) {
    const def = lookupFegyver(data.fegyverek, f.alap);
    sorok.push({
      név: f.név || def?.név || f.alap,
      pont: def?.felszerelés_pont ?? 0,
      típus: 'fegyver',
      kulcs: f.id,
      külső: f.hely === 'külső',
      számít: !f.hely,
    });
  }

  if (karakter.pajzs.méret) {
    sorok.push({
      név: `Pajzs (${karakter.pajzs.méret})`,
      pont: fp.pajzs_pont[karakter.pajzs.méret] ?? 0,
      típus: 'pajzs',
      kulcs: 'pajzs',
      külső: karakter.pajzs.hely === 'külső',
      számít: !karakter.pajzs.hely,
    });
  }

  // Páncél (auto): a "Páncél viselve" (session.aktív_páncél) + legalább páncél_lefedettség_min lefedettség.
  // A session.aktív_páncél az EGYETLEN igazságforrás (összekötve a Harc fül "Páncél viselve" toggle-jével).
  if (karakter.páncél.alap) {
    const struktúra = data.konstansok.páncél_struktúrák.find(s => s.struktúra === karakter.páncél.alap);
    const merev = struktúra?.merev ?? false;
    const fedésOk = evalRule(data.rules, 'páncél_lefedettség', {
      páncél_van: karakter.páncél.alap ? 1 : 0, páncél_végtagvédettség: karakter.páncél.végtagvédettség, páncél_sisak: karakter.páncél.sisak ? 1 : 0,
    }, data.konstansok) >= fp.páncél_lefedettség_min;
    const külső = karakter.páncél.hely === 'külső';
    sorok.push({
      név: `Páncél (${karakter.páncél.alap})`,
      pont: merev ? fp.páncél_pont.merev : fp.páncél_pont.hajlékony,
      típus: 'páncél',
      kulcs: 'páncél',
      külső,
      számít: fedésOk && karakter.session?.aktív_páncél === true && !külső,
    });
  }

  for (const t of karakter.felszerelés.tárgyak) {
    sorok.push({
      név: t.név,
      pont: fp.méret_pont[t.méret] ?? 0,
      típus: 'kézi',
      kulcs: t.név,
      külső: t.hely === 'külső',
      számít: !t.hely,
    });
  }

  return sorok;
}

/** A karakter aktuális Felszerelés-terhelése (a `számít` sorok pontjainak összege). */
export function felszerelésTerhelés(karakter: Karakter, data: GameData): number {
  return felszerelésSorok(karakter, data).reduce((s, sor) => s + (sor.számít ? sor.pont : 0), 0);
}

/** A túllépésből (terhelés - max) adódó próba-Hátrány. */
export function felszerelésHátrány(terhelés: number, max: number, data: GameData): FelszerelésHátrány {
  const túllépés = terhelés - max;
  if (túllépés <= 0) return { ehSzint: 0, autoKudarc: false, nemHarcol: false };
  const sáv = data.konstansok.felszerelés.hátrány_sáv[String(túllépés)];
  if (sáv !== undefined) return { ehSzint: sáv, autoKudarc: false, nemHarcol: false };
  // A legnagyobb definiált sáv fölött: auto kudarc + nem harcol.
  const maxSáv = Math.min(...Object.values(data.konstansok.felszerelés.hátrány_sáv));
  return { ehSzint: maxSáv, autoKudarc: true, nemHarcol: true };
}

/** Egy tulajdonság Fizikai-e (kap-e felszerelés-Hátrányt a Tulajdonságpróbánál): konstansok.tulajdonság_kategóriák (md/010_05_01_00). */
export function fizikaiTulajdonság(tulajdonság: string, data: Pick<GameData, 'konstansok'>): boolean {
  return data.konstansok.tulajdonság_kategóriák.fizikai.includes(tulajdonság);
}

// ============================================================
// Akadály: hosszútávú viselet, barangolás (md/010_03_07_akadaly.md)
// ============================================================

/** Egy akadály-forrás (páncél, pajzs vagy fegyver) hozzájárulása. */
export interface AkadályForrás {
  /** Megjelenítendő név (a felszerelés-sor neve). */
  név: string;
  típus: 'páncél' | 'pajzs' | 'fegyver';
  /** A felszerelés-sor kulcsa (`helyBeállítva`). */
  kulcs: string;
  /** Külső tárolóban van. */
  külső: boolean;
  /** Az általa kiváltott Akadály-állapot (1 vagy 2; 0 = nem vált ki). */
  állapot: number;
  /** A forrás "viselve" van-e (csak ekkor számít; a felszerelésSorok.számít alapján). */
  viselve: boolean;
}

interface AkadályÁllapot {
  /** A végső Akadály-állapot: a viselt források állapotainak MAX-a (nem additív). 0 = nincs. */
  állapot: number;
  /** A potenciális források (páncél / pajzs / Akadály értékű fegyverek) - akkor is megjelenítve, ha épp nem viselt (0 állapot). */
  források: AkadályForrás[];
}

/**
 * Akadály-állapot a tartós viselet/cipelés szabálya szerint (md/010_03_07).
 *
 * Kiváltók (bármelyik a legnagyobbat adja - NEM additív):
 * - 1. állapot: hajlékony FÉM páncél (>= páncél_lefedettség_min lefedettség) VAGY közepes pajzs VAGY `akadály: 1` fegyver
 * - 2. állapot: merev FÉM páncél (>= páncél_lefedettség_min lefedettség) VAGY nagy pajzs VAGY `akadály: 2` fegyver
 *
 * A "viselve" eldöntését a felszerelésSorok `számít` flagje adja (egy
 * igazságforrás a Felszerelés accordionnal) - csak a viselt forrás számít az állapotba. A nem-fém
 * páncél (bőr/posztó) és a kis pajzs soha nem vált ki Akadályt.
 */
export function akadályÁllapot(karakter: Karakter, data: GameData): AkadályÁllapot {
  const sorok = felszerelésSorok(karakter, data);
  const ak = data.konstansok.akadály_állapot;
  const források: AkadályForrás[] = [];

  const páncélSor = sorok.find(s => s.típus === 'páncél');
  if (páncélSor) {
    const struktúra = data.konstansok.páncél_struktúrák.find(s => s.struktúra === karakter.páncél.alap);
    const fémÁllapot = struktúra?.merev ? ak.fém_páncél_merev : ak.fém_páncél_hajlékony;
    // Akadályt csak FÉM páncél vált ki (bőr/posztó nem).
    const állapot = struktúra?.fém ? fémÁllapot : 0;
    források.push({ név: páncélSor.név, típus: 'páncél', kulcs: páncélSor.kulcs, külső: páncélSor.külső, állapot, viselve: páncélSor.számít });
  }

  const pajzsSor = sorok.find(s => s.típus === 'pajzs');
  if (pajzsSor) {
    const állapot = { nagy: ak.pajzs_nagy, közepes: ak.pajzs_közepes, kis: ak.pajzs_kis }[karakter.pajzs.méret] ?? 0;
    források.push({ név: pajzsSor.név, típus: 'pajzs', kulcs: pajzsSor.kulcs, külső: pajzsSor.külső, állapot, viselve: pajzsSor.számít });
  }

  for (const f of karakter.fegyverek) {
    const állapot = lookupFegyver(data.fegyverek, f.alap)?.akadály ?? 0;
    const sor = sorok.find(s => s.típus === 'fegyver' && s.kulcs === f.id);
    if (sor && állapot > 0) források.push({ név: sor.név, típus: 'fegyver', kulcs: sor.kulcs, külső: sor.külső, állapot, viselve: sor.számít });
  }

  // Az Akadály büntetései CSAK 1 nap viselet/utazás után hatnak (md/010_03_07) - a "úton" kapcsoló
  // aktiválja (hiányzó mező = nem). Kikapcsolva a végső állapot 0 (nincs warning / státusz), de a `források` lista marad,
  // hogy a UI mutassa a potenciális forrásokat.
  if (!karakter.felszerelés.úton) {
    return { állapot: 0, források };
  }

  const állapot = források.reduce((m, f) => (f.viselve ? Math.max(m, f.állapot) : m), 0);
  return { állapot, források };
}

/**
 * A ✏️ chip piros-pötty jelzője: akkor igaz, ha a Felszerelés túllépésben van (terhelés > keret),
 * VAGY az Akadály-állapot > 0 - azaz bármelyik panel headerében van legalább egy piros pötty.
 */
export function felszerelésVagyAkadályJelző(karakter: Karakter, data: GameData): boolean {
  const túlterhelt = felszerelésTerhelés(karakter, data) > felszerelésMax(karakter, data);
  return túlterhelt || akadályÁllapot(karakter, data).állapot > 0;
}

/**
 * Egy AUTO sor (`FelszerelésSor.kulcs`: fegyver-id / 'pajzs' / 'páncél') áthelyezése; `hely` nélkül = nálad / viselve.
 * A páncél viselve ↔ nincs állapota a `session.aktív_páncél` (Harc fül „Páncél viselve"), nincs külön `hely: 'nincs'`;
 * külső tárolóban sincs viselve.
 */
export function helyBeállítva(k: Karakter, kulcs: string, hely?: Hely): Karakter {
  if (kulcs === 'pajzs') return { ...k, pajzs: { ...k.pajzs, hely } };
  if (kulcs === 'páncél') {
    return { ...k, páncél: { ...k.páncél, hely: hely === 'nincs' ? undefined : hely }, session: { ...k.session, aktív_páncél: !hely } };
  }
  return { ...k, fegyverek: k.fegyverek.map(f => (f.id === kulcs ? { ...f, hely } : f)) };
}
