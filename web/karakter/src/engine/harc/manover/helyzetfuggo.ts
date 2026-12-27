import { képzettségSzint } from '../../azonosito';
import type { Karakter, Session } from '../../types';
import type { GameData } from '../../data-loader';
import type { ModositoTabla } from '../../data-types';
import { calcSzitModÖsszeg, kiválasztottSorok } from '../../proba/kepzettseg-proba-calc';
import { buildAktívFeltételek } from '../../feltetelek';
import { helyzetDefId } from '../../lookup';
import type { Mód } from './tipusok';
import { aktívFegyverInfo, extraHordozóNév, extraFortélyokTeljesülnek } from './targyak';

/**
 * Helyzetfüggő módosító tables: which rows match by themselves, their sum and the two sentinels.
 */

interface SzitHelyzet { karakter: Karakter; session: Session; data: GameData; célLefedettség?: number; célHelyzetek?: string[] }

/** `x` is inside the closed band "<min>-<max>". */
function sávban(x: number, sáv: string): boolean {
  const [min, max] = sáv.split('-').map(Number);
  return x >= min && x <= max;
}

/** The `feltétel` prefixes of the helyzetfüggő rows; the ones not here (taktika, harci_helyzet, fegyverfogás) are aktív feltétel keys. */
const SZIT_FELTÉTELEK: Partial<Record<string, (érték: string, h: SzitHelyzet) => boolean>> = {
  cél_harci_helyzet: (id, { data, célHelyzetek }) => !!célHelyzetek?.includes(helyzetDefId(data, id)?.név ?? id),
  cél_páncél_lefedettség: (sáv, { célLefedettség }) => célLefedettség != null && sávban(célLefedettség, sáv),
  fegyver_extra: (id, { karakter, session, data }) =>
    extraHordozóNév(id, karakter, session, data) !== null && extraFortélyokTeljesülnek(id, karakter, data),
  fegyver_kategória: (kategória, { karakter, session, data }) => aktívFegyverInfo(karakter, session, data)?.kategória === kategória,
  fegyver_sebzésjelleg: (jelleg, { karakter, session, data }) => aktívFegyverInfo(karakter, session, data)?.sebzésMódja === jelleg,
  // "<képzKulcs>:<min>-<max>": the skill level inside the band (e.g. Felállás földről: Akrobatika / 3).
  képzettség_szint: (érték, { karakter }) => {
    const i = érték.lastIndexOf(':');
    return sávban(képzettségSzint(karakter.képzettségek, érték.slice(0, i)), érték.slice(i + 1));
  },
};

/**
 * Egy helyzetfüggő módosító sor `feltétel` STRING-je (`"prefix:érték"`) teljesül-e a jelen manőver-
 * kontextusban. Támogatott prefixek: `fegyver_extra:<id>` (az aktív fegyver VAGY a használt pajzs hordozza-e),
 * `taktika:<id>` / `harci_helyzet:<id>` / `fegyverfogás:<id>` (aktív feltételek), `fegyver_kategória:<kat>`,
 * `fegyver_sebzésjelleg:<jelleg>` (the active weapon's PRIMARY mode `jelleg`, e.g. "vágó-íves"),
 * `cél_páncél_lefedettség:<min>-<max>` (the target's armour coverage %, only when known: the sim; the webapp
 * does not know the opponent → stays manual), `cél_harci_helyzet:<id>` (the target is in that combat situation; sim only).
 * Ismeretlen prefix / nincs feltétel → false (nem auto-matchel, marad kézi).
 */
export function szitFeltételTeljesül(
  feltétel: string | undefined, karakter: Karakter, session: Session, data: GameData, célLefedettség?: number,
  célHelyzetek?: string[],
): boolean {
  if (!feltétel?.includes(':')) return false;
  const i = feltétel.indexOf(':');
  const szabály = SZIT_FELTÉTELEK[feltétel.slice(0, i)];
  if (!szabály) return buildAktívFeltételek(session, data).has(feltétel);
  return szabály(feltétel.slice(i + 1), { karakter, session, data, célLefedettség, célHelyzetek });
}

/**
 * A helyzetfüggő módosító táblák auto-match kezdőállapota: single táblánál a legelső teljesülő
 * feltételes sor indexe (vagy -1 ha nincs), multi táblánál soronkénti teljesülés. A popup ezt
 * használja kezdőértéknek - a felhasználó utána kézzel felülbírálhatja (ki/be).
 */
export function szitModKezdőÁllapot(
  táblák: ModositoTabla[], karakter: Karakter, session: Session, data: GameData, célLefedettség?: number,
  célHelyzetek?: string[],
): { single: Record<string, number>; multi: Record<string, boolean[]> } {
  const single: Record<string, number> = {};
  const multi: Record<string, boolean[]> = {};
  for (const t of táblák) {
    if (t.mód === 'multi') {
      multi[t.kategória] = t.sorok.map(s => szitFeltételTeljesül(s.feltétel, karakter, session, data, célLefedettség, célHelyzetek));
    } else {
      const idx = t.sorok.findIndex(s => szitFeltételTeljesül(s.feltétel, karakter, session, data, célLefedettség, célHelyzetek));
      single[t.kategória] = idx; // -1 ha nincs match
    }
  }
  return { single, multi };
}

/**
 * A Helyzetfüggő módosítók „nem kísérelhető meg" sentinel-értéke (§066_04). A dobó-oldalra áttért
 * modellben ez NEM aritmetikai módosító (különben +99 dobásbónusz biztos sikert adna), hanem jelző:
 * ha a KIVÁLASZTOTT módosító-sor értéke ez, a Manőver az adott körülmények közt nem dobható.
 * Az érték data-driven: `konstansok.yaml` → `manőver.sentinel_nem_kísérelhető` (a hívó adja át).
 */
export function szitModSentinelLehetetlen(
  táblák: ModositoTabla[], szitMods: Record<string, number>, multiMods: Record<string, boolean[]>, sentinel: number,
): boolean {
  return kiválasztottSorok(táblák, szitMods, multiMods).some(({ sor }) => sor.érték === sentinel);
}

/**
 * A KIVÁLASZTOTT sentinel-értékű sor `feltétel`-éből kinyert fegyver-extra id (`fegyver_extra:<id>`),
 * vagy null ha nincs ilyen. A popup ebből oldja fel az extra teljes leírását (miért immunis/letilt).
 */
export function szitModSentinelExtraId(
  táblák: ModositoTabla[], szitMods: Record<string, number>, multiMods: Record<string, boolean[]>, sentinel: number,
): string | null {
  const feltétel = kiválasztottSorok(táblák, szitMods, multiMods).find(({ sor }) => sor.érték === sentinel)?.sor.feltétel;
  return feltétel?.startsWith('fegyver_extra:') ? feltétel.slice('fegyver_extra:'.length) : null;
}

/**
 * A dobó-oldalhoz illő Helyzetfüggő módosító táblák a mód szerint:
 *   - aktív: a manőver aktív-oldali táblái (mód_oldal != 'passzív') + a globális módosítók
 *     (konstansok.yaml → manőver.globális_módosítók, §066_04) + nem-belharcos manővernél a
 *     KM körülmény-módosító (manőver.nem_belharcos_módosítók; belharcosnál a "Belharc körülmények (KM)"
 *     tábla váltja ki),
 *   - passzív: a manőver passzív-oldali táblái (mód_oldal === 'passzív') - pl. fegyver-extrák
 *     a fegyver birtokosát érintik (Lefegyverezhetőbb, Fegyvertörés-immunis).
 */
export function szitTáblákMódszerint(
  helyzetfüggőMódosítók: ModositoTabla[] | undefined, mód: Mód, data: GameData, belharcos: boolean,
): ModositoTabla[] {
  const táblák = helyzetfüggőMódosítók ?? [];
  const mk = data.konstansok.manőver;
  const globálisok = [...(mk.globális_módosítók ?? []), ...(belharcos ? [] : (mk.nem_belharcos_módosítók ?? []))];
  return mód === 'aktív'
    ? [...táblák.filter(t => t.mód_oldal !== 'passzív'), ...globálisok]
    : táblák.filter(t => t.mód_oldal === 'passzív');
}

/** A Helyzetfüggő módosítók aggregált állapota (összeg + sentinel-ágak), egy helyen kiszámolva. */
interface SzitModÁllapot {
  /** A dobáshoz adódó módosító-összeg (a sentinelek NEM adódnak hozzá). */
  összeg: number;
  /** 99 sentinel aktív: a Manőver nem kísérelhető meg (aktív E → biztos rontás). */
  lehetetlen: boolean;
  /** -99 sentinel aktív: a fegyver immunis (passzív E → biztos siker a védőnek). */
  immunis: boolean;
  /** Az immunis extra teljes leírása a katalógusból (miért sikertelen), vagy ''. */
  immunisLeírás: string;
}

/**
 * A kiválasztott Helyzetfüggő módosítók aggregált állapota - a két sentinel detektálása, az
 * összeg (sentinel nélkül) és az immunis-leírás feloldása EGY helyen (a popup korábban 5 inline
 * sorban szórta szét, ismételt argumentumokkal). A sentinel-értékek data-driven (konstansok.yaml).
 */
export function szitModÁllapot(
  táblák: ModositoTabla[], szitMods: Record<string, number>, multiMods: Record<string, boolean[]>, data: GameData,
): SzitModÁllapot {
  const konst = data.konstansok.manőver;
  const lehetetlen = szitModSentinelLehetetlen(táblák, szitMods, multiMods, konst.sentinel_nem_kísérelhető);
  const immunis = szitModSentinelLehetetlen(táblák, szitMods, multiMods, konst.sentinel_immunis);
  const immunisId = immunis ? szitModSentinelExtraId(táblák, szitMods, multiMods, konst.sentinel_immunis) : null;
  return {
    összeg: (lehetetlen || immunis) ? 0 : calcSzitModÖsszeg(táblák, szitMods, multiMods, []),
    lehetetlen,
    immunis,
    immunisLeírás: immunisId ? (data.fegyverExtrák?.[immunisId]?.leírás ?? '') : '',
  };
}
