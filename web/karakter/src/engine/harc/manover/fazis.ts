import type { Session } from '../../types';
import type { GameData } from '../../data-loader';
import type { HarciHelyzetEntry, ManoverEntry, ManőverFázis } from '../../data-types';
import type { Mód, FázisEredmény } from './tipusok';
import type { KövetelményDöntés } from './kovetelmeny';

/**
 * The phases (Megakasztás, Végrehajtás, Ellenpróba): which ones are played, who acts, what counts as success.
 */

/** Harci helyzetek, amelyek könnyítik a manővert (`manőver_könnyítés`, md/066_03: Meglepetés, Orvtámadás). */
export type KönnyítőHelyzet = HarciHelyzetEntry & Required<Pick<HarciHelyzetEntry, 'manőver_könnyítés'>>;

export const könnyítőHelyzetek = (data: Pick<GameData, 'harciHelyzetek'>): KönnyítőHelyzet[] =>
  data.harciHelyzetek.filter((h): h is KönnyítőHelyzet => h.manőver_könnyítés !== undefined);

/** The manőver user's own active easing helyzetek. */
export const aktívKönnyítések = (session: Session, data: Pick<GameData, 'harciHelyzetek'>): KönnyítőHelyzet[] =>
  könnyítőHelyzetek(data).filter(h => session.aktív_helyzetek.includes(h.név));

/** Parse fázisok string (e.g. "M,V,E" or "E (M*)") into phase list, PRESERVING the
 *  order of appearance in the string (the `fázisok:` field encodes the intended order).
 *  A `*` marker (conditional phase) is ignored; duplicates removed. */
export function parseFázisok(s: string): ManőverFázis[] {
  const result: ManőverFázis[] = [];
  for (const ch of s) {
    if ((ch === 'M' || ch === 'V' || ch === 'E') && !result.includes(ch)) {
      result.push(ch);
    }
  }
  return result;
}

/**
 * The phases left after the easing helyzetek (md/066_03), the same on both sides. The user's side: `aktívKönnyítések`; the
 * victim's side: the "Ellenem" switch (its session does not know the helyzet of the attacker).
 * `harcképtelenCél` (md/081): the Megakasztás / Végrehajtás are decided in the manőver's favour, only the Ellenpróba is left.
 */
export function könnyítettFázisok(fázisok: ManőverFázis[], könnyítések: KönnyítőHelyzet[], harcképtelenCél = false): ManőverFázis[] {
  if (harcképtelenCél) return fázisok.filter(f => f === 'E');
  return fázisok.filter(f => !könnyítések.some(h => h.manőver_könnyítés.kihagyott_fázisok.includes(f)));
}

/**
 * A manőver-popup jobb felső fejléc-chipje fázis-tudatos:
 * - passzív mód → 'VÉ' (kézi VÉ-csökkenés könyveléshez);
 * - aktív mód, Megakasztás (M) fázis → 'VÉ' (az ellenfél támad a VÉ-d ellen);
 * - aktív mód, V/E fázis → 'TÉ' (a saját támadó/próba értéked a releváns).
 * Ha nincs aktív fázis (vég/követelmény-lépés), a manőver M-tartalma dönt.
 */
export function fejlécChip(mód: Mód, aktFázis: ManőverFázis | null, fázisok: ManőverFázis[], lezárt = false): 'VÉ' | 'TÉ' {
  if (mód !== 'aktív') return 'VÉ';
  if (lezárt) return 'TÉ'; // closed manőver (result shown): the last chip is the TÉ
  if (aktFázis === 'M') return 'VÉ';
  if (aktFázis === null && fázisok.includes('M')) return 'VÉ';
  return 'TÉ';
}

/**
 * Ki a cselekvő az adott fázisban (az ALKALMAZÓ szemszögéből, aktív mód).
 * Default: M → ellenfél (ő akaszt), V/E → én. A manőver `fázis_cselekvő` felülírhatja
 * (pl. Távoltartás M → én).
 */
export function fázisCselekvő(
  fázis: ManőverFázis, cselekvők: Record<string, 'én' | 'ellenfél'> | undefined,
): 'én' | 'ellenfél' {
  const override = cselekvők?.[fázis];
  if (override) return override;
  return fázis === 'M' ? 'ellenfél' : 'én';
}

/** The phases against a victim who cannot attack (md/066_04): no Megakasztás, unless the manőver's user rolls it. */
export const fázisokMegakasztóNélkül = (manőver: Pick<ManoverEntry, 'fázisok' | 'fázis_cselekvő'>): ManőverFázis[] =>
  parseFázisok(manőver.fázisok).filter(f => f !== 'M' || fázisCselekvő(f, manőver.fázis_cselekvő) === 'én');

/** What decides a phase's success (manoverek.yaml). */
type SikerSzabály = Pick<ManoverEntry, 'ellenpróba_bünteti' | 'fázis_cselekvő'>;

/**
 * Phase success FOR THE MANŐVER: its user must succeed (`igen`), an opponent acting in it (Megakasztás) must fail (`nem`).
 * The Ellenpróba of an `ellenpróba_bünteti` manőver never fails it (a failed roll only brings a penalty: `manőverBüntetve`).
 */
export function manőverFázisSikeres(fázis: ManőverFázis, eredmény: FázisEredmény, manőver: SikerSzabály): boolean {
  if (eredmény === 'pending') return false;
  if (manőver.ellenpróba_bünteti && fázis === 'E') return true;
  return (fázisCselekvő(fázis, manőver.fázis_cselekvő) === 'én') === (eredmény === 'igen');
}

/** Fázis-feliratok a manőver dobás popuphoz. */
export const FÁZIS_FELIRAT: Record<ManőverFázis, string> = {
  M: '(M)egakasztás',
  V: '(V)égrehajtás',
  E: '(E)llenpróba',
};

/**
 * Fázis gomb-feliratok a KONKRÉT dobás alapján. A cselekvő (én/ellenfél) + a mód
 * együtt adja, hogy a képernyő előtt ülő dob-e: tényleges = cselekvő XOR (passzív).
 * A `siker`/`kudarc` a MANŐVER-siker felé mutató, ill. attól elvezető dobás-eredmény.
 */
export function getFázisFelirat(
  fázis: ManőverFázis, mód: Mód, cselekvő: 'én' | 'ellenfél',
): { siker: string; kudarc: string } {
  // A képernyő előtt ülő az adott fázisban maga dob-e?
  const énDobok = (cselekvő === 'én') === (mód === 'aktív');
  if (fázis === 'M' && cselekvő === 'ellenfél') {
    // Megakasztó az ellenfél - a manőver-siker = a megakasztás NEM talál.
    return énDobok
      ? { siker: 'Elhibáztam', kudarc: 'Eltaláltam' }
      : { siker: 'Elhibázta', kudarc: 'Eltalált' };
  }
  // Cselekvő = én-típusú akció (V, E, vagy én-Megakasztás mint Távoltartás):
  // a cselekvő találata/elérése a manőver-siker.
  if (fázis === 'E') {
    return énDobok
      ? { siker: 'Elértem', kudarc: 'Nem értem el' }
      : { siker: 'Elérte', kudarc: 'Nem érte el' };
  }
  // M (én-cselekvő, pl. Távoltartás) vagy V - támadás/találat
  return énDobok
    ? { siker: 'Talált', kudarc: 'Nem talált' }
    : { siker: 'Eltalált', kudarc: 'Nem talált' };
}

export type ManőverVégeredmény = 'folyamatban' | 'sikeres' | 'sikertelen';

/** The manőver's outcome from the phase results (md/066_03: every needed phase succeeds). */
export function manőverVégeredmény(
  manőver: SikerSzabály, fázisok: ManőverFázis[], eredmények: FázisEredmény[],
  o: { immunis: boolean; követelményDöntés: KövetelményDöntés; vanKövetelmény: boolean },
): ManőverVégeredmény {
  if (o.immunis || o.követelményDöntés === 'erős') return 'sikertelen';
  if (o.vanKövetelmény && o.követelményDöntés === 'pending') return 'folyamatban';
  if (eredmények.some((e, i) => e !== 'pending' && !manőverFázisSikeres(fázisok[i], e, manőver))) return 'sikertelen';
  if (eredmények.includes('pending')) return 'folyamatban';
  return 'sikeres';
}

/** The failed Ellenpróba of an `ellenpróba_bünteti` manőver (Átsiklás, Kibontakozás): if it succeeds, it still brings the penalty. */
export function manőverBüntetve(manőver: SikerSzabály, fázisok: ManőverFázis[], eredmények: FázisEredmény[]): boolean {
  return manőver.ellenpróba_bünteti && eredmények[fázisok.indexOf('E')] === 'nem';
}
