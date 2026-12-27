import type { Session } from '../../types';
import type { GameData } from '../../data-loader';
import type { HarciHelyzetEntry, ManőverFázis } from '../../data-types';
import type { Mód, FázisEredmény, ManőverDef } from './tipusok';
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

/**
 * Egy fázis eredménye a MANŐVER szempontjából sikeres-e.
 * A CSELEKVŐ éri-e el a célját: ha a cselekvő = én → találat/elérés (`igen`) a jó;
 * ha a cselekvő = ellenfél (megakaszt) → a hibázása (`nem`) a jó a manővernek.
 */
export function fázisSikeres(eredmény: FázisEredmény, cselekvő: 'én' | 'ellenfél'): boolean {
  if (eredmény === 'pending') return false;
  return cselekvő === 'én' ? eredmény === 'igen' : eredmény === 'nem';
}

/**
 * Phase success FOR THE MANŐVER: actor-based, except the Ellenpróba of an `ellenpróba_bünteti`
 * manőver, where a failed roll does not fail the manőver (it only brings a penalty).
 */
export function manőverFázisSikeres(
  fázis: ManőverFázis, eredmény: FázisEredmény,
  manőver: Pick<ManőverDef, 'ellenpróba_bünteti' | 'fázis_cselekvő' | 'megakasztás_túldobás'>,
): boolean {
  if (manőver.ellenpróba_bünteti && fázis === 'E') return eredmény !== 'pending';
  // Nagy siker (md/066_06): a találó Megakasztás nem zárja le a manővert - az Ellenpróba dönt (+túldobással).
  if (manőver.megakasztás_túldobás && fázis === 'M') return eredmény !== 'pending';
  return fázisSikeres(eredmény, fázisCselekvő(fázis, manőver.fázis_cselekvő));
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
  manőver: Pick<ManőverDef, 'ellenpróba_bünteti' | 'fázis_cselekvő' | 'megakasztás_túldobás'>,
  fázisok: ManőverFázis[], eredmények: FázisEredmény[], o: { immunis: boolean; követelményDöntés: KövetelményDöntés; vanKövetelmény: boolean },
): ManőverVégeredmény {
  const sikeres = (i: number, e: FázisEredmény) => manőverFázisSikeres(fázisok[i], e, manőver);
  if (o.immunis || o.követelményDöntés === 'erős') return 'sikertelen';
  if (o.vanKövetelmény && o.követelményDöntés === 'pending') return 'folyamatban';
  if (eredmények.some((e, i) => e !== 'pending' && !sikeres(i, e))) return 'sikertelen';
  if (eredmények.includes('pending')) return 'folyamatban';
  return 'sikeres';
}
