import type { GameData } from '../../engine/data-loader';
import type { Karakter, Session } from '../../engine/types';
import { helyzetDef, taktikaDef } from '../../engine/lookup';
import { helyzetLetilt, gyűjtTaktikaEffektek } from '../../engine/effekt';
import { lekerülőkLe } from '../../engine/taktika/helyzet-helpers';
import type { LekerülőAkció, TaktikaEntry } from '../../engine/data-types';
import { SimHiba } from '../kocka';
import { harcos, type Világ } from '../vilag';
import { cserél, sessionCsere } from './allapot';

/**
 * What the fight does to the declared taktikák and helyzetek: limits, bans, expiry.
 */

/**
 * `per_küzdelem` taktika limits (taktikak.yaml megkötés, e.g. Öngyilkos roham „Max 1x / küzdelem”, md/065_02): a taktika is
 * declared before the kezdeményezés, so every kezdeményezés counts the active ones; over the limit → SimHiba.
 * The fight = the scene (kept across rounds in `harc.küzdelemTaktikák`). A taktika carried over from an earlier round
 * without a new `beállít` (e.g. a Roham whose first exchange never happened) is not a new declaration: not counted again.
 */
export function taktikaKorlát(v: Világ, ids: string[], data: GameData) {
  let számláló = v.harc?.küzdelemTaktikák;
  let függő = v.harc?.küzdelemFüggő;
  for (const id of ids) {
    const korlátos: string[] = [];
    for (const t of harcos(v, id).karakter.session.aktív_taktikák) {
      if (nekifutásHiányzik(v, id, t.név, data)) throw new SimHiba(`${id}: ${t.név} - nekifutás kell (min 5-10 m), már közelharcban (md/065_02)`);
      const max = taktikaDef(data, t.név)?.megkötések?.find(m => m.típus === 'per_küzdelem' && m.mód === 'max')?.érték;
      if (typeof max !== 'number') continue;
      korlátos.push(t.név);
      if (függő?.[id]?.includes(t.név)) continue;
      const db = (számláló?.[id]?.[t.név] ?? 0) + 1;
      if (db > max) throw new SimHiba(`${id}: ${t.név} - max ${max}x / küzdelem (md/065_02)`);
      számláló = { ...számláló, [id]: { ...számláló?.[id], [t.név]: db } };
    }
    if (korlátos.length || függő?.[id]) függő = { ...függő, [id]: korlátos };
  }
  return { küzdelemTaktikák: számláló, küzdelemFüggő: függő };
}

/** A `nekifutás` taktika (Roham, Öngyilkos roham) declared by one already in melee this fight (`harc.közelharcban`). */
export function nekifutásHiányzik(v: Világ, id: string, név: string, data: GameData) {
  return !!v.harc?.közelharcban?.includes(id) && !!taktikaDef(data, név)?.megkötések?.some(m => m.típus === 'nekifutás');
}

export const taktikáiKözt = (k: Karakter, data: GameData, feltétel: (t: TaktikaEntry) => boolean) =>
  k.session.aktív_taktikák.some(t => { const def = taktikaDef(data, t.név); return !!def && feltétel(def); });

/**
 * The blow without the taktikák that do not hold for it (`érvényesség: első_támadás_seb_nélkül`, Kiváró, md/065_02): only the
 * round's first attack, and only without a wound since the kezdeményezés (`harc.kiváróSeb`), where it gave up the KÉ.
 */
export function érvénytelenTaktikákNélkül(v: Világ, ki: string, k: Karakter, első: boolean, data: GameData): Karakter {
  if (!taktikáiKözt(k, data, t => !!t.érvényesség)) return k;
  const sebNélkül = v.harc?.kiváróSeb?.[ki] === JSON.stringify(k.session.sebzések);
  if (első && sebNélkül) return k;
  const maradó = k.session.aktív_taktikák.filter(t => !taktikaDef(data, t.név)?.érvényesség);
  return { ...k, session: { ...k.session, aktív_taktikák: maradó } };
}

/** The active harci helyzet that forbids every taktika (`tiltja_taktikákat`: Orvtámadás), if any. */
export function taktikaTiltóHelyzet(s: Session, data: GameData): string | undefined {
  return s.aktív_helyzetek.find(h => helyzetDef(data, h)?.tiltja_taktikákat);
}

/** Fárasztó taktika cannot be used against this target (Láthatatlan, unless a Vakharc nullifies it). */
export function fárasztásTiltott(cél: Karakter, data: GameData): boolean {
  return helyzetLetilt(cél.session, data, 'ellenfél_fárasztás');
}

/** Egy taktika `override` hatásának értéke a célra (pl. Teljes Védekezés: elszenvedett VÉ csökkentés alapja), vagy null. */
export function taktikaOverride(k: Karakter, data: GameData, feltételTeljesül: (f: unknown) => boolean, cél: string): number | null {
  const e = gyűjtTaktikaEffektek(k.session, data, k, feltételTeljesül).find(x => x.cél === cél && x.mód === 'override');
  return typeof e?.érték === 'number' ? e.érték : null;
}

/** yaml `lekerül`: the helyzetek / státuszok that go off once this action of `id` is done (Orvtámadás: 1st attack / manőver, md/065_03_01). */
export function lekerülLe(v: Világ, id: string, data: GameData, akció: LekerülőAkció): Világ {
  const s = harcos(v, id).karakter.session;
  const új = lekerülőkLe(s, data, akció);
  return új === s ? v : cserél(v, id, h => sessionCsere(h, új));
}

/**
 * Roham / Öngyilkos roham (`lejárat: első_csere`): az első oda-vissza csapás után lejár. A támadó első csapása
 * megnyitja a cserét; a cél visszacsapása lezárja (a támadó taktikája lekerül). Kör végén a nyitott cserék is lezárulnak.
 */
export function rohamCsere(v: Világ, ki: string, cél: string, data: GameData): Világ {
  if (!v.harc) return v;
  const csere = { ...v.harc.csere };
  let új = v;
  if (csere[cél] === ki) { új = lejáróTaktikaLe(új, cél, data); delete csere[cél]; }
  else if (!csere[ki] && harcos(új, ki).karakter.session.aktív_taktikák.some(t => taktikaDef(data, t.név)?.lejárat === 'első_csere')) csere[ki] = cél;
  return { ...új, harc: { ...új.harc!, csere } };
}

export function rohamLejár(v: Világ, data: GameData): Világ {
  if (!v.harc) return v;
  let új = v;
  for (const id of Object.keys(v.harc.csere)) új = lejáróTaktikaLe(új, id, data);
  return { ...új, harc: { ...új.harc!, csere: {} } };
}

function lejáróTaktikaLe(v: Világ, id: string, data: GameData): Világ {
  return cserél(v, id, h => sessionCsere(h, { ...h.karakter.session,
    aktív_taktikák: h.karakter.session.aktív_taktikák.filter(t => taktikaDef(data, t.név)?.lejárat !== 'első_csere') }));
}
