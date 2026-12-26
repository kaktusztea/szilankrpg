import type { FegyverPeldany, Karakter, Session, TavfegyverPeldany } from './types';
import { DEFAULT_SESSION } from './types';

/**
 * Weapon instance ids (`karakter.fegyverek[].id`, `távfegyverek[].id`). The session refers to what is in hand by id
 * (`aktív_fegyver`, `aktív_fegyver_bal`, `aktív_távfegyver`), so deleting another weapon never changes it.
 */
export const PUSZTA_KÉZ_ID = 'puszta_kéz';
/** `aktív_fegyver`: the shield as the only weapon. */
export const PAJZS_ID = 'pajzs';
/** `aktív_távfegyver`: throwables that are not távfegyver instances (md/074). */
export const ALKALMI_TÁRGY_ID = 'alkalmi_tárgy';
export const alkalmatlanId = (név: string): string => `alkalmatlan:${név}`;

/** Parrying weapon by the `Hárító: ` name prefix (`fegyverek_fixed.json`): never in the dominant hand (md/fortelyok.harci/haritofegyver_hasznalat). */
export const isHárítóNév = (alap: string): boolean => alap.startsWith('Hárító: ');

/** New instance id: `<alap>_<n>` with the first free number (e.g. `tőr_2`). */
export function újFegyverId(alap: string, lista: { id: string }[]): string {
  const törzs = alap.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '_').replace(/^_|_$/g, '');
  let n = 1;
  while (lista.some(f => f.id === `${törzs}_${n}`)) n++;
  return `${törzs}_${n}`;
}

/** Ids for a list that has none (share link). */
export function idkKiosztása<T extends { alap: string }>(lista: T[]): (T & { id: string })[] {
  const ki: (T & { id: string })[] = [];
  for (const f of lista) ki.push({ id: újFegyverId(f.alap, ki), ...f });
  return ki;
}

type Fegyveres = Pick<Karakter, 'fegyverek'>;
/** The weapon in the dominant hand; undefined = bare hand or shield. */
export const jobbFegyver = (k: Fegyveres, s: Session): FegyverPeldany | undefined => k.fegyverek.find(f => f.id === s.aktív_fegyver);
export const balFegyver = (k: Fegyveres, s: Session): FegyverPeldany | undefined => k.fegyverek.find(f => f.id === s.aktív_fegyver_bal);
/** The active own távfegyver; undefined = none or a throwable (`alkalmatlan:` / `alkalmi_tárgy`). */
export const aktívTávfegyver = (k: Pick<Karakter, 'távfegyverek'>, s: Session): TavfegyverPeldany | undefined =>
  k.távfegyverek.find(f => f.id === s.aktív_távfegyver);

/** Fresh session with the first weapon at hand (not a parrying one). */
export const alapSession = (fegyverek: FegyverPeldany[]): Session =>
  ({ ...DEFAULT_SESSION, aktív_fegyver: fegyverek.find(f => !f.hely && !isHárítóNév(f.alap))?.id ?? PUSZTA_KÉZ_ID });

/** Add a weapon; the very first one (parrying weapons do not count) goes into the bare hand. */
export function fegyverFelvéve(k: Karakter, új: Omit<FegyverPeldany, 'id'>): Karakter {
  const f = { id: újFegyverId(új.alap, k.fegyverek), ...új };
  const kézbe = !isHárítóNév(f.alap) && k.fegyverek.every(x => isHárítóNév(x.alap)) && k.session.aktív_fegyver === PUSZTA_KÉZ_ID;
  return { ...k, fegyverek: [...k.fegyverek, f], session: kézbe ? { ...k.session, aktív_fegyver: f.id } : k.session };
}

/** Missing / repeated weapon ids: error text or null. */
export function fegyverIdHiba(k: Pick<Karakter, 'fegyverek' | 'távfegyverek'>): string | null {
  for (const [mező, lista] of [['fegyverek', k.fegyverek], ['távfegyverek', k.távfegyverek]] as const) {
    const idk = new Set<string>();
    for (const f of lista) {
      if (!f.id || f.id === PUSZTA_KÉZ_ID || f.id === PAJZS_ID) return `${mező}: "${f.alap}" - hiányzó vagy foglalt id`;
      if (idk.has(f.id)) return `${mező}: ismétlődő id: "${f.id}"`;
      idk.add(f.id);
    }
  }
  return null;
}

/** A hand / ranged reference pointing to no weapon (hand-written sim files): error text or null. */
export function fegyverHivatkozásHiba(k: Karakter, mező: 'aktív_fegyver' | 'aktív_fegyver_bal' | 'aktív_távfegyver'): string | null {
  const id = k.session[mező];
  const jó = mező === 'aktív_fegyver' ? id === PUSZTA_KÉZ_ID || id === PAJZS_ID || !!jobbFegyver(k, k.session)
    : id === '' || (mező === 'aktív_fegyver_bal' ? !!balFegyver(k, k.session)
      : id === ALKALMI_TÁRGY_ID || String(id).startsWith(alkalmatlanId('')) || !!aktívTávfegyver(k, k.session));
  if (jó) return null;
  const idk = (mező === 'aktív_távfegyver' ? k.távfegyverek : k.fegyverek).map(f => f.id);
  return `session.${mező}: nincs ilyen fegyver-id: "${id}" (van: ${idk.join(', ') || '-'})`;
}
