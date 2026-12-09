import type { Karakter, Session } from '../engine/types';
import type { GameData } from '../engine/data-loader';
import { harcFejlécÉrtékek as számol, fortélyCélérték as fortélyCélértékSzámol } from '../engine/harc/harc-fejlec-calc';

/**
 * Memoized `harcFejlécÉrtékek` / `fortélyCélérték` for the sim: the full Harc tab calculation is the sim's hot path
 * (dozens of calls per step on unchanged characters). Keyed by object identity (data → karakter → session), which is
 * safe because the sim never mutates a karakter / session in place (every change is a spread copy).
 * Callers must not mutate the returned object (it is shared).
 */
type Fejléc = ReturnType<typeof számol>;
const fejlécTár = new WeakMap<GameData, WeakMap<Karakter, WeakMap<Session, Fejléc>>>();
const célTár = new WeakMap<GameData, WeakMap<Karakter, WeakMap<Session, Map<string, number>>>>();

function rekesz<T>(tár: WeakMap<GameData, WeakMap<Karakter, WeakMap<Session, T>>>, data: GameData, k: Karakter): WeakMap<Session, T> {
  let d = tár.get(data);
  if (!d) tár.set(data, d = new WeakMap());
  let s = d.get(k);
  if (!s) d.set(k, s = new WeakMap());
  return s;
}

export function harcFejlécÉrtékek(data: GameData, karakter: Karakter, session: Session = karakter.session, sebCount?: number): Fejléc {
  if (sebCount !== undefined) return számol(data, karakter, session, sebCount);
  const r = rekesz(fejlécTár, data, karakter);
  let e = r.get(session);
  if (!e) r.set(session, e = számol(data, karakter, session));
  return e;
}

export function fortélyCélérték(data: GameData, karakter: Karakter, cél: string, session: Session = karakter.session): number {
  const r = rekesz(célTár, data, karakter);
  let m = r.get(session);
  if (!m) r.set(session, m = new Map());
  let v = m.get(cél);
  if (v === undefined) m.set(cél, v = fortélyCélértékSzámol(data, karakter, cél, session));
  return v;
}
