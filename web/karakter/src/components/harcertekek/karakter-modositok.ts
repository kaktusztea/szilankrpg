import { fortélyFokkal } from '../../engine/azonosito';
import type { GameData } from '../../engine/data-loader';
import { pajzsBénítás } from '../../engine/harc/pancel-calc';
import { lookupFegyver } from '../../engine/lookup';
import { helyzetFelvéve, kézSzinkron } from '../../engine/taktika/helyzet-helpers';
import type { FegyverPeldany, Karakter } from '../../engine/types';

/** Karakter changes of the Harcértékek fül's popups: each returns the changed karakter. */

/** Names a weapon's Mesterfegyver may be stored under; the first one is what gets saved. */
function mfElemek(alap: string, data: GameData): string[] {
  return [lookupFegyver(data.fegyverek, alap)?.név || alap, alap];
}

export function mesterfegyverrel(k: Karakter, alap: string, fok: number, data: GameData): Karakter {
  return { ...k, fortélyok: fortélyFokkal(k.fortélyok, 'mesterfegyver', fok, mfElemek(alap, data)) };
}

export function fegyverMódosítva(k: Karakter, idx: number, patch: Partial<FegyverPeldany>): Karakter {
  return { ...k, fegyverek: k.fegyverek.map((f, i) => (i === idx ? { ...f, ...patch } : f)) };
}

/** Without a weapon and its Mesterfegyver; the hands are re-synced. */
export function fegyverNélkül(k: Karakter, idx: number, data: GameData): Karakter {
  const mfNélkül = mesterfegyverrel(k, k.fegyverek[idx].alap, 0, data);
  const next = { ...mfNélkül, fegyverek: k.fegyverek.filter((_, i) => i !== idx) };
  return { ...next, session: kézSzinkron(next) };
}

/** Pajzsbénító (md/068_01_03): the stuck weapon's extra id ('' = kihúzva); swaps its Blokkolt helyzet too. */
export function pajzsBénítással(k: Karakter, extraId: string, data: GameData): Karakter {
  const régi = pajzsBénítás(data, k.session.pajzs_bénítás)?.helyzet;
  const új = pajzsBénítás(data, extraId)?.helyzet;
  const session = { ...k.session, pajzs_bénítás: extraId || undefined, aktív_helyzetek: k.session.aktív_helyzetek.filter(h => h !== régi) };
  return { ...k, session: új ? helyzetFelvéve(session, új, data, k.fegyverek) : session };
}
