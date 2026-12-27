import type { GameData } from '../../engine/data-loader';
import type { Karakter, Session } from '../../engine/types';
import { parseStátusz } from '../../engine/statusz';
import { harcFejlécÉrtékek } from '../harc-cache';
import { harcképtelenForrások } from '../../engine/harc/combat-roll-info';
import { buildRubrikák } from '../../engine/harc/ep-logic';
import type { Harcos, Világ } from '../vilag';

/**
 * State of one harcos in the fight, and the small world updates every step uses.
 */

export function cserél(v: Világ, id: string, f: (h: Harcos) => Harcos): Világ {
  return { ...v, harcosok: v.harcosok.map(h => (h.id === id ? f(h) : h)) };
}

export const sessionCsere = (h: Harcos, session: Session): Harcos => ({ ...h, karakter: { ...h.karakter, session } });

/** The fighter holds a shield (calcFogás: Fegyver + pajzs fogás, with a size). */
export const pajzsotHasznál = (k: Karakter): boolean => k.session.fegyverfogás === 'fegyver_pajzs' && !!k.pajzs.méret;

/** Every ÉP box filled = ÉP 0 → dying (md/061_03). */
export function haldoklik(k: Karakter, data: GameData): boolean {
  const ép = harcFejlécÉrtékek(data, k).hc.épValue;
  return buildRubrikák(k.session.sebzések ?? [], ép).every(r => r.típus !== '');
}

/** Out of the fight: dead, or a `letilt harci_képesség` source (Ájulás, Haldoklás, ...). */
export function harcképtelen(h: Harcos, data: GameData): boolean {
  if (h.halott) return true;
  const hc = harcFejlécÉrtékek(data, h.karakter).hc;
  return harcképtelenForrások(h.karakter.session, h.karakter, data, hc.feltételTeljesül).length > 0;
}

/** Lénykategória a fajból (data.fajMéret), különben az alapérték (4 = Ember). */
export function méret(k: Karakter, data: GameData): number {
  return data.fajMéret[k.hátterek.faj ?? ''] ?? data.konstansok.harc_feloldás.alap_méret_kategória;
}

export function veszteség(v: Világ, id: string, diff: number): Világ {
  if (!v.harc || diff <= 0) return v;
  return { ...v, harc: { ...v.harc, körVeszteség: { ...v.harc.körVeszteség, [id]: (v.harc.körVeszteség[id] ?? 0) + diff } } };
}

/** Replace (or add) a státusz with the same id (e.g. "eszmélet (3)"). */
export function státuszBe(k: Karakter, státusz: string): Karakter {
  const id = parseStátusz(státusz)?.id;
  const többi = k.session.aktív_státuszok.filter(s => parseStátusz(s)?.id !== id);
  return { ...k, session: { ...k.session, aktív_státuszok: [...többi, státusz] } };
}
