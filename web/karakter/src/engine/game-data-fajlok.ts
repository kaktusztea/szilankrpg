import type { Karakter } from './types';
import type { Rule } from './reactive';
import type { KonstansokRaw, KepzettsegDef, KiterjesztesEntry, FortelySummary, TradicioEntry, NyelvEntry, TaktikaEntry, HarciHelyzetEntry, ManoverEntry, StatuszEntry, EsemenyEntry, HatterekData, SebzésjellegPáncélMátrix, FegyverExtraDef, GameData, FegyverAlap, TavfegyverAlap, TavharcSzorzok, SzituációDef } from './data-types';

/**
 * The GameData table files (relative to the data root) - the one list both loaders read: the browser
 * (`data-loader.ts`, fetch) and Node (`sim/load-gamedata.ts`, fs: headless sim + vitest).
 */
const GAME_DATA_FÁJLOK = {
  konstansok: 'tables/konstansok.json',
  fegyverek: 'tables/fegyverek_v2.json',
  tavfegyverek: 'tables/tavfegyverek_v2.json',
  tavharcSzorzok: 'tables/tavharc_szorzok.json',
  kepzettsegKp: 'tables/kepzettseg_kp.json',
  harcmodorBonusz: 'tables/harcmodor_kepzettsegek_bonuszok.json',
  kepzettsegDefs: 'tables/kepzettsegek.json',
  kiterjesztesek: 'tables/kiterjesztesek.json',
  fajNevek: 'tables/fajok.json',
  primerFortelyok: 'tables/primer_fortelyok.json',
  fajKeretek: 'tables/faj_tulajdonsag_keretek.json',
  fajMéret: 'tables/faj_meret.json',
  szituációk: 'tables/szituaciok.json',
  fajFortélyok: 'tables/faj_fortelyok.json',
  fortelySummaries: 'tables/fortelyok.json',
  tradiciok: 'tables/tradiciok.json',
  nyelvek: 'tables/nyelvek.json',
  taktikak: 'tables/taktikak.json',
  harciHelyzetek: 'tables/harci_helyzetek.json',
  manoverek: 'tables/manoverek.json',
  statuszok: 'tables/statuszok.json',
  esemenyek: 'tables/esemenyek.json',
  hatterek: 'tables/hatterek.json',
  sebzésjellegPáncélMátrix: 'tables/sebzesjelleg_pancel_matrix.json',
  fegyverExtrák: 'tables/fegyver_extrak.json',
  fegyverIdeaTabla: 'tables/fegyver_idea_tabla.json',
  rules: 'rules.json',
  emptyKarakter: 'karakter/empty_karakter.json',
  testKarakter: 'karakter/test_karakter2.json',
} as const;

type FájlKulcs = keyof typeof GAME_DATA_FÁJLOK;

interface KepzettsegKpEntry { 'Képzettség Szint': string; 'KP igény': string; }
interface HarcmodorBonuszEntry { 'Harcmodor Szint': string; 'TÉ': string; 'VÉ': string; 'CÉ': string; }

/** Read every table with `olvas` (path → parsed JSON) and assemble the GameData. */
export async function betöltGameData(olvas: (útvonal: string) => unknown | Promise<unknown>): Promise<GameData> {
  const kulcsok = Object.keys(GAME_DATA_FÁJLOK) as FájlKulcs[];
  const értékek = await Promise.all(kulcsok.map(k => olvas(GAME_DATA_FÁJLOK[k])));
  return összeállít(Object.fromEntries(kulcsok.map((k, i) => [k, értékek[i]])) as Record<FájlKulcs, unknown>);
}

/** Synchronous variant (Node fs reader). */
export function betöltGameDataSync(olvas: (útvonal: string) => unknown): GameData {
  const kulcsok = Object.keys(GAME_DATA_FÁJLOK) as FájlKulcs[];
  return összeállít(Object.fromEntries(kulcsok.map(k => [k, olvas(GAME_DATA_FÁJLOK[k])])) as Record<FájlKulcs, unknown>);
}

function összeállít(r: Record<FájlKulcs, unknown>): GameData {
  return {
    konstansok: r.konstansok as KonstansokRaw,
    fegyverek: r.fegyverek as FegyverAlap[],
    tavfegyverek: r.tavfegyverek as TavfegyverAlap[],
    tavharcSzorzok: r.tavharcSzorzok as TavharcSzorzok,
    kepzettsegKp: (r.kepzettsegKp as KepzettsegKpEntry[]).map(e => ({
      szint: parseInt(e['Képzettség Szint']),
      kp: parseInt(e['KP igény']),
    })),
    harcmodorBonusz: (r.harcmodorBonusz as HarcmodorBonuszEntry[]).map(e => ({
      szint: parseInt(e['Harcmodor Szint']),
      TÉ: parseInt(e['TÉ']),
      VÉ: parseInt(e['VÉ']),
      CÉ: parseInt(e['CÉ']),
    })),
    kepzettsegDefs: r.kepzettsegDefs as KepzettsegDef[],
    kiterjesztesek: r.kiterjesztesek as Record<string, KiterjesztesEntry[]>,
    fajNevek: r.fajNevek as string[],
    primerFortelyok: r.primerFortelyok as string[],
    fajKeretek: r.fajKeretek as Record<string, Record<string, [number, number]>>,
    fajMéret: r.fajMéret as Record<string, number>,
    szituációk: r.szituációk as SzituációDef[],
    fajFortélyok: r.fajFortélyok as Record<string, Record<string, number>>,
    fortelySummaries: r.fortelySummaries as FortelySummary[],
    tradiciok: r.tradiciok as TradicioEntry[],
    nyelvek: r.nyelvek as NyelvEntry[],
    taktikak: r.taktikak as TaktikaEntry[],
    harciHelyzetek: r.harciHelyzetek as HarciHelyzetEntry[],
    manoverek: r.manoverek as ManoverEntry[],
    statuszok: r.statuszok as StatuszEntry[],
    esemenyek: r.esemenyek as EsemenyEntry[],
    hatterek: r.hatterek as HatterekData,
    sebzésjellegPáncélMátrix: r.sebzésjellegPáncélMátrix as SebzésjellegPáncélMátrix,
    fegyverExtrák: r.fegyverExtrák as Record<string, FegyverExtraDef>,
    fegyverIdeaTabla: r.fegyverIdeaTabla as GameData['fegyverIdeaTabla'],
    rules: (r.rules as { rules: Rule[] }).rules,
    emptyKarakter: r.emptyKarakter as Karakter,
    testKarakter: r.testKarakter as Karakter,
  };
}
