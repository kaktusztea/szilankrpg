import type { LényRegeneráció, Session } from '../types';
import { applyGyógy, buildRubrikák, toSebzések } from './ep-logic';
import type { KonstansokRaw } from '../data-types';
import type { SebTípus } from './ep-logic';
import type { Fegyverviszony } from './ve-csokkentes-calc';

/**
 * Harc-feloldás a két fél között (md/064_02_04..09, harcszimulacio.spec §5-§6): VÉ könyvelés,
 * regeneráció, találat túldobása, SFÉ / Átütés, sebzésjelleg → rubrika típus, fegyverviszony.
 * Ma a headless sim használja; a webapp VÉ gombja (useVeCsokkenes) a `véVáltozás`-t hívja.
 */

/**
 * VÉ változás a session-ön: csökkenésnél (delta > 0) a „VÉ veszteség duplázódik" szorzóval, [0, max] közé szorítva.
 * A találat VÉ csökkenése is ugyanide megy: minden VÉ csökkenés ideiglenes, egy számláló (KM pontosítás, 2026-12-03).
 */
export function véVáltozás(
  s: Session, delta: number, szorzó: number, max: number, reset = false,
): { session: Session; diff: number } {
  const scaled = delta > 0 ? delta * szorzó : delta;
  const új = reset ? 0 : Math.max(0, Math.min(s.vé_csökkenés + scaled, max));
  return { session: { ...s, vé_csökkenés: új }, diff: új - s.vé_csökkenés };
}

/** Kör eleji VÉ regeneráció: legfeljebb `r` pont vissza (md/064_02_09). */
export function véRegeneráció(s: Session, r: number): { session: Session; visszanyert: number } {
  const új = Math.max(0, s.vé_csökkenés - Math.max(0, r));
  return { session: { ...s, vé_csökkenés: új }, visszanyert: s.vé_csökkenés - új };
}

/**
 * Élőholt / szörny regeneráció kör elején (md/064_02_09): `vé_teljes` → a VÉ-csökkenés 0; `ép` → ennyi seb gyógyul
 * (a Gyógy gomb logikájával): mindig előbb az ÉP sebek, ha azok elfogytak, a maradék az FP sebekből.
 * A webapp „Kör eleje” gombja és a sim `kör_eleje` lépése közös része.
 */
export function lényRegeneráció(s: Session, r: LényRegeneráció | undefined, épValue: number): { session: Session; vé: number; ép: number; fp: number } {
  if (!r) return { session: s, vé: 0, ép: 0, fp: 0 };
  const vé = r.vé_teljes ? s.vé_csökkenés : 0;
  const előtte = buildRubrikák(s.sebzések ?? [], épValue);
  const db = (x: typeof előtte, fp: boolean) => x.filter(y => y.típus !== '' && (y.típus === 'FP') === fp).length;
  const ép = Math.min(Math.max(0, r.ép), db(előtte, false));
  const fp = Math.min(Math.max(0, r.ép) - ép, db(előtte, true));
  const utána = applyGyógy(applyGyógy(előtte, 'ÉP', ép), 'FP', fp);
  return { session: { ...s, vé_csökkenés: s.vé_csökkenés - vé, ...(ép + fp ? { sebzések: toSebzések(utána) } : {}) }, vé, ép, fp };
}

/** md/064_02_04 Többszörös találat: minden teljes lépcső (5) túldobás után +3 SP, felső limit nélkül. */
export function túldobásSP(támadás: number, vé: number, k: KonstansokRaw['harc_feloldás']): number {
  return támadás < vé ? 0 : Math.floor((támadás - vé) / k.túldobás_lépcső) * k.túldobás_SP;
}

/** md/068_01_01 Átütés: Aktuális SFÉ = Páncél SFÉ - Átütés (nem negatív). */
export function aktuálisSFÉ(sfé: number, átütés: number): number {
  return Math.max(0, sfé - átütés);
}

/** Sebzésjelleg → ÉP rubrika jelölés (md/061_03: S szúrt, V vágott, Z zúzott). */
export function sebTípus(jelleg: string | undefined): SebTípus {
  if (jelleg === 'zúzó') return 'Z';
  if (jelleg === 'szúró') return 'S';
  return 'V';
}

/**
 * Beszorítva (md/065_03_03): a Beszorítható fegyverrel beszorított fél Fegyverhátrányban van, az ellenfele Fegyverelőnyben,
 * a fegyverhossztól függetlenül; ha mindkettő ilyen, Fegyverazonosság. Egyébként a hossz szerinti viszony marad.
 * `támadó` / `védő`: a fél fegyverének Fegyverhátrányba tevő extrája aktív (`fegyverhátrányosExtra`).
 */
export function beszorítvaFegyverviszony(hossz: Fegyverviszony, támadó: boolean, védő: boolean): Fegyverviszony {
  if (támadó && védő) return 'fegyverazonosság';
  if (támadó) return 'fegyverhátrány';
  return védő ? 'fegyverelőny' : hossz;
}

/** Fegyverviszony a két fegyverhosszból (a támadó szemszögéből), harcszimulacio.spec §5.2. */
export function fegyverviszony(támadóHossz: number, védőHossz: number, küszöb: number): Fegyverviszony {
  const d = támadóHossz - védőHossz;
  if (d >= küszöb) return 'fegyverelőny';
  return d <= -küszöb ? 'fegyverhátrány' : 'fegyverazonosság';
}

/** The same relation from the other side. */
export function ellenFegyverviszony(viszony: Fegyverviszony): Fegyverviszony {
  if (viszony === 'fegyverazonosság') return viszony;
  return viszony === 'fegyverelőny' ? 'fegyverhátrány' : 'fegyverelőny';
}
