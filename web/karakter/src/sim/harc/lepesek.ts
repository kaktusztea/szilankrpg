import type { SebTípus } from '../../engine/harc/ep-logic';

/**
 * The steps of the melee round and their allowed keys.
 */

/**
 * Közelharci kör a sim-ben (md/063_01, md/064_02_*): kör eleje (VÉ regeneráció), kezdeményezés + támadási sor,
 * támadás (találat / VÉ csökkentés / sebzés / SFÉ / ÉP / S4 próba / Kaszabolás), haldoklás, Győzelmi szabály.
 * Az egy-karakteres számítás mind az engine-ből (ugyanaz, amit a Harc fül mutat); itt a két fél csatolása.
 */

export interface KörElejeLépés { lépés: 'kör_eleje' }

export interface KezdeményezésLépés {
  lépés: 'kezdeményezés';
  /** Participants (default: every living harcos). */
  résztvevők?: string[];
  /** Hand-set Előny/Hátrány per harcos. */
  eh?: Record<string, number>;
  /** Static bonus per harcos (the popup's „Statikus bónuszok"). */
  kézi?: Record<string, number>;
  /** Who fights with the active ranged weapon this round: their attacks = the ranged rate (md/078), `lövés` steps. */
  távharc?: string[];
  /** md/150 „Lövész nyúl a fegyveréért, támad rá egy harcos”: the attacker's KÉ − distance (m), the shooter's KÉ roll
   *  Hátrány-1 (small / medium weapon) or -2 (large) - the KM decides. */
  fegyverért?: { lövész: string; támadó: string; távolság: number; hátrány: 1 | 2 }[];
  dobások?: number[];
}

export interface TámadásLépés {
  lépés: 'támadás';
  ki: string;
  cél: string;
  /** Weapon mode index (the result's `módok`); default: the first. */
  mód?: number;
  /** Hand-set Előny/Hátrány on the Támadó dobás / on the Sebzésdobás. */
  eh?: number;
  sebzésEh?: number;
  /** Static bonus on the Támadó dobás / on the damage. */
  kézi?: number;
  sebzésKézi?: number;
  /** Elpusztíthatatlan fortély ÉP → FP átalakítás a célon (alap: igen; false = nem élnek vele). */
  elpusztíthatatlan?: boolean;
  dobások?: number[];
}

/** Kézi seb: vérzés, zuhanás, égés, mágia (md/064_02_08) - `sfé`: a viselt páncél SFÉ-je levonódik. */
export interface SebLépés { lépés: 'seb'; ki: string; érték: number; típus: SebTípus; sfé?: boolean; elpusztíthatatlan?: boolean; dobások?: number[] }

export interface PasszLépés { lépés: 'passz'; ki: string }

/** Pajzsbénító (md/068_01_03): pulling the stuck weapon out of the shield costs the Akció (md/063_01) - the rest of the round's attacks. */
export interface KihúzásLépés { lépés: 'kihúzás'; ki: string }

export interface GyőzelmiLépés { lépés: 'győzelmi_szabály'; ki: string }

export interface HaldoklásPróbaLépés { lépés: 'haldoklás_próba'; ki: string; dobások?: number[] }

export interface StabilizálLépés { lépés: 'stabilizál'; ki: string }

export type HarcLépés = KörElejeLépés | KezdeményezésLépés | TámadásLépés | SebLépés | PasszLépés | KihúzásLépés | GyőzelmiLépés | HaldoklásPróbaLépés | StabilizálLépés;

export const HARC_KULCSOK: Record<HarcLépés['lépés'], string[]> = {
  kör_eleje: ['lépés'],
  kezdeményezés: ['lépés', 'résztvevők', 'eh', 'kézi', 'távharc', 'fegyverért', 'dobások'],
  támadás: ['lépés', 'ki', 'cél', 'mód', 'eh', 'sebzésEh', 'kézi', 'sebzésKézi', 'elpusztíthatatlan', 'dobások'],
  seb: ['lépés', 'ki', 'érték', 'típus', 'sfé', 'elpusztíthatatlan', 'dobások'],
  passz: ['lépés', 'ki'],
  kihúzás: ['lépés', 'ki'],
  győzelmi_szabály: ['lépés', 'ki'],
  haldoklás_próba: ['lépés', 'ki', 'dobások'],
  stabilizál: ['lépés', 'ki'],
};
