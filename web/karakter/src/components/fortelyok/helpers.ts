import type { FortelySummary, GameData } from '../../engine/data-loader';
import { fortélyNév, EGYEDI_FORTÉLY_ID } from '../../engine/azonosito';
import { fegyverFelvéve } from '../../engine/fegyver-id';
import type { Fortely, Karakter } from '../../engine/types';
import type { KonstansokRaw } from '../../engine/data-types';
import { fortélyDef, nyelvFortély } from '../../engine/lookup';
import { ingyenesFortélyDb } from '../../engine/keret/szabalyhuseg';

export { ingyenesFortélyDb };

/** KP a negatively priced fortély gives back; 0 for the others and for one given by the KM. */
export function ajándékKp(f: Fortely, def: FortelySummary | undefined): number {
  if (!def || def.kp_perfok >= 0 || f.kiérdemelt) return 0;
  return -def.kp_perfok * f.fok;
}

/** The character together with the given weapon: added in its default material when missing. */
export function fegyverPótolva(k: Karakter, alap: string, data: Pick<GameData, 'konstansok'>): Karakter {
  if (!alap || k.fegyverek.some(f => f.alap.toLowerCase() === alap.toLowerCase())) return k;
  return fegyverFelvéve(k, { alap, név: '', anyag: data.konstansok.fegyver_anyagok[0] ?? '', idea: 0 });
}

export function displayName(f: Fortely, data: Pick<GameData, 'fortelySummaries'>): string {
  const név = fortélyNév(f, data);
  const base = f.elem && f.id !== EGYEDI_FORTÉLY_ID ? `${név} - ${f.elem}` : név;
  if (f.kiérdemelt) return f.fok > 1 ? `${base} ⭐➕` : `${base} ⭐`;
  return base;
}

export function getFortelyokForCsoport(
  csoport: string,
  fortélyok: Fortely[],
  defsByGroup: Map<string, FortelySummary[]>,
): Fortely[] {
  const csoportDefs = defsByGroup.get(csoport) || [];
  const csoportIdk = new Set(csoportDefs.map(d => d.id));
  const név = (f: Fortely) => f.id === EGYEDI_FORTÉLY_ID ? f.elem : (csoportDefs.find(d => d.id === f.id)?.név ?? f.id);
  const items = fortélyok.filter(f =>
    csoportIdk.has(f.id) || (csoport === 'szabad' && f.id === EGYEDI_FORTÉLY_ID)
  );
  items.sort((a, b) => {
    const nameComp = név(a).localeCompare(név(b));
    if (nameComp !== 0) return nameComp;
    return b.fok - a.fok;
  });
  return items;
}

/** KP cost of the next non-kiérdemelt ("Felvett") szabad fortély: 0 while within the free quota (tsz), else its price per fok. */
export function calcSzabadFelvettKp(id: string, fortélyok: Fortely[], data: Pick<GameData, 'fortelySummaries' | 'konstansok'>, tsz: number): number {
  const szabadIdk = new Set([...data.fortelySummaries.filter(d => d.csoport === 'szabad').map(d => d.id), EGYEDI_FORTÉLY_ID]);
  const felvett = fortélyok.filter(f => szabadIdk.has(f.id) && !f.kiérdemelt).length;
  if (felvett < tsz) return 0;
  return id === EGYEDI_FORTÉLY_ID ? data.konstansok.kp.egyedi_fortély_perfok : fortélyDef(data, id)?.kp_perfok ?? 0;
}

/** Warning for adding one more non-kiérdemelt Kultúrkör / Helyismeret (ingyenes_perszint) over its free quota, else undefined. */
export function ingyenesKeretFigyelmeztetés(
  id: string,
  fortélyok: Fortely[],
  fortelySummaries: FortelySummary[],
  tsz: number
): string | undefined {
  const def = fortélyDef({ fortelySummaries }, id);
  if (!def || def.ingyenes_perszint <= 0) return undefined;
  const keret = ingyenesFortélyDb(def, tsz);
  const db = fortélyok.filter(f => f.id === id && !f.kiérdemelt).length;
  return db >= keret ? `Elfogyott az ingyenes keret (${keret} db).\nEfölött csak ⭐ Kiérdemeltként (KM adja) vehető fel, KP-ból nem.` : undefined;
}

export function calcNyelvPontKeret(nyelvtanulásSzint: number, np: KonstansokRaw['nyelv_pont']): number {
  return Math.max(0, (nyelvtanulásSzint - np.alapozó_szintek) * np.pont_perszint);
}

/** A Nyelvismeret-példányok által elhasznált nyelv-pont (kiérdemeltnél az 1. fok ingyenes). */
export function nyelvPontHasznált(fortélyok: Fortely[], data: Pick<GameData, 'fortelySummaries'>): number {
  return fortélyok.filter(f => nyelvFortély(data, f.id))
    .reduce((s, f) => s + (f.kiérdemelt ? Math.max(0, f.fok - 1) : f.fok), 0);
}

export function calcNyelvTúllépés(slotok: Fortely[], nyelvPontKeret: number, data: Pick<GameData, 'fortelySummaries'>): { túllépés: number; overSet: Set<Fortely> } {
  const nyelvismeretSlotok = slotok.filter(s => nyelvFortély(data, s.id));
  const összFok = nyelvPontHasznált(slotok, data);
  const túllépés = Math.max(0, összFok - nyelvPontKeret);

  let maradékTúl = túllépés;
  const overSet = new Set<Fortely>();
  const fizetősNyelvek = nyelvismeretSlotok.filter(s => !s.kiérdemelt || s.fok > 1);
  for (let j = fizetősNyelvek.length - 1; j >= 0 && maradékTúl > 0; j--) {
    overSet.add(fizetősNyelvek[j]);
    maradékTúl -= fizetősNyelvek[j].kiérdemelt ? fizetősNyelvek[j].fok - 1 : fizetősNyelvek[j].fok;
  }
  return { túllépés, overSet };
}

export function isSlotIngyenes(
  slot: Fortely,
  csoport: string,
  slotok: Fortely[],
  tsz: number,
  def?: FortelySummary
): boolean {
  if (csoport === 'szabad') {
    if (slot.kiérdemelt) return true;
    const nonKierdemeltIdx = slotok.filter(s => !s.kiérdemelt).indexOf(slot);
    return nonKierdemeltIdx < tsz;
  }
  if (def && def.ingyenes_perszint > 0) {
    // Kiérdemelt (KM-given) does not use the quota; over-quota ones cannot be bought (szabalyhuseg keretHibák).
    if (slot.kiérdemelt) return true;
    return slotok.filter(s => s.id === def.id && !s.kiérdemelt).indexOf(slot) < ingyenesFortélyDb(def, tsz);
  }
  return false;
}

export function buildDefsByGroup(fortelySummaries: FortelySummary[]): Map<string, FortelySummary[]> {
  const map = new Map<string, FortelySummary[]>();
  for (const d of fortelySummaries) {
    const vizCsoport = d.alcsoport === 'tavharc' ? 'távharc' : d.csoport;
    const arr = map.get(vizCsoport) || [];
    arr.push(d);
    map.set(vizCsoport, arr);
  }
  return map;
}

