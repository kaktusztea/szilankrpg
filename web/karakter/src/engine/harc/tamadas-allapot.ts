import type { Karakter, Session } from '../types';
import type { FegyverExtraDef, Páncélosztály, SebzésjellegPáncélMátrix } from '../data-types';
import type { GameData } from '../data-loader';
import type { CélPajzs, ExtraKontextus } from '../extrak-info-calc';
import type { FegyverResultMód } from './types';
import { aktívHatásokCélra, alkalmazEffektek, extraBónuszok } from '../extrak-effekt';
import { célPajzsExtra } from '../extrak-info-calc';
import { helyzetLetilt } from '../effekt';
import { számítóPajzsméret } from './pancel-calc';
import { aktuálisSFÉ } from './talalat';
import { bónuszÖsszeg, célPáncélKategória, sebzésElőnyK20ból, sebzésPáncélDelta } from './combat-roll-info';

/**
 * A Támadó dobás és a Sebzésdobás összerakó számítása - a `TamadoDobasPopup` / `SebzesPopup` és a headless sim
 * (`sim/harc.ts`) közös része. A dobás-hatások gyűjtése: `collectDobásInfo`; a fejléc-értékek: `harcFejlécÉrtékek`.
 */

/**
 * A választott fegyvermód dobás-értékei. A `té` / `sp` az ELSŐDLEGES mód már korrigált (taktika, levonás) értéke;
 * más módnál a nyers mód-értékek közti delta adódik hozzá, így a korrekciók megmaradnak.
 */
export function támadóMód(módok: FegyverResultMód[] | undefined, módIndex: number, té: number, sp: number, átütés?: number) {
  const elsődleges = módok?.find(m => m.sebzéstípus === 'elsődleges') ?? módok?.[0];
  const mód = módok?.[módIndex];
  return {
    mód,
    elsődleges,
    té: té + (mód && elsődleges ? mód.TÉ - elsődleges.TÉ : 0),
    sp: sp + (mód && elsődleges ? mód.SP - elsődleges.SP : 0),
    átütés: mód?.Átütés ?? átütés,
    sebzéstípus: mód?.sebzéstípus ?? 'elsődleges' as const,
  };
}

/**
 * A fegyver-extrák TÉ bónusza a cél pajzsa szerint (`cél_pajzs:<méret>`: Láncos, Pajzs megkerülése) + a pajzzsal kiegészített kontextus.
 * Ilyen hatás nélkül a kontextus változatlan (a cél pajzsa ismeretlen): pl. a Pajzsrongáló KM-döntés marad.
 * `választható`: van ilyen hatás, és a cél pajzsa véd (Hátulról támadásnál, Orvtámadásnál nem, ott bónusz sincs).
 */
export function célPajzsTé(
  pajzs: CélPajzs, célSession: Pick<Session, 'aktív_helyzetek'>, támadó: Session, data: GameData, fegyverExtrák: { id: string }[] | undefined, extraKontextus: ExtraKontextus,
) {
  if (!fegyverExtrák?.some(e => célPajzsExtra(data.fegyverExtrák[e.id]))) {
    return { kontextus: extraKontextus, bónuszok: [], bónusz: 0, választható: false };
  }
  const választható = !helyzetLetilt(támadó, data, 'ellenfél_pajzs_vé') && !helyzetLetilt(támadó, data, 'ellenfél_fegyveres_vé');
  const célPajzs = pajzs === 'nincs' || !választható ? 'nincs' : számítóPajzsméret(pajzs, célSession, data) as CélPajzs;
  const kontextus: ExtraKontextus = { ...extraKontextus, célPajzs };
  const bónuszok = extraBónuszok(fegyverExtrák, data.fegyverExtrák, kontextus, 'TÉ');
  return { kontextus, bónuszok, bónusz: bónuszÖsszeg(bónuszok), választható };
}

/** A Sebzésdobás alap Előnye a Támadó dobásból: a k20 sávja + a másodlagos sebzéstípus Hátránya. */
export function sebzésAlapElőny(téK20: number, sebzéstípus: 'elsődleges' | 'másodlagos', konstansok: GameData['konstansok']): number {
  return sebzésElőnyK20ból(téK20, konstansok) + (sebzéstípus === 'másodlagos' ? konstansok.harc_feloldás.másodlagos_sebzés_eh : 0);
}

/**
 * Az ellenfél páncélosztályától függő SP-delta: (1) sebzésjelleg × páncél mátrix + (2) az aktív `SP`-célú
 * fegyver-extrák a `cél_páncél` kategóriával kiegészített kontextusban (§42.3 additív rész).
 */
export function páncélSpDelta(
  páncélMátrix: SebzésjellegPáncélMátrix | undefined, jelleg: string | undefined, páncél: Páncélosztály | null,
  fegyverExtrák: { id: string }[] | undefined, extraDefs: Record<string, FegyverExtraDef> | undefined, extraKontextus: ExtraKontextus | undefined,
) {
  const kontextus: ExtraKontextus | undefined = extraKontextus && {
    ...extraKontextus,
    célPáncélKategória: páncél ? célPáncélKategória(páncél) : undefined,
  };
  const mátrixDelta = páncél && páncélMátrix ? sebzésPáncélDelta(páncélMátrix, jelleg, páncél) : 0;
  const extrák = kontextus ? extraBónuszok(fegyverExtrák, extraDefs, kontextus, 'SP') : [];
  const extraDelta = bónuszÖsszeg(extrák);
  return { kontextus, mátrixDelta, extrák, extraDelta, delta: mátrixDelta + extraDelta };
}

/** A cél SFÉ-je egy találatra: előbb a fegyver-extrák (pl. „SFÉ dupla ellene"), aztán az Átütés. Páncélfüggő extrához a `páncélSpDelta` kontextusa kell. */
export function találatSFÉ(
  sfé: number, átütés: number, fegyverExtrák: { id: string }[] | undefined, extraDefs: Record<string, FegyverExtraDef> | undefined, kontextus: ExtraKontextus,
): number {
  return aktuálisSFÉ(alkalmazEffektek(sfé, aktívHatásokCélra(fegyverExtrák, extraDefs, kontextus, 'SFÉ')), átütés);
}

/** Egy karakter páncélosztálya a mátrixhoz: a viselt páncél struktúrájából, páncél nélkül `csupasz`. */
export function karakterPáncélosztály(k: Karakter, session: Session, páncélMátrix: SebzésjellegPáncélMátrix): Páncélosztály {
  return (session.aktív_páncél && k.páncél.alap && páncélMátrix.struktúra_osztály[k.páncél.alap]) || 'csupasz';
}
