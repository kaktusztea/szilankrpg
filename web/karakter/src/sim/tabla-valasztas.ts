import type { ModositoTabla } from '../engine/data-types';
import { SimHiba } from './kocka';

/** A step's choices in the helyzetfüggő tables: kategória → row index (single) / row indexes (multi). */
export type TáblaVálasztás = Record<string, number | number[]>;

/** The picked rows of every table (the popups' state): `single` one index, `multi` one flag per row. */
export interface TáblaÁllapot { single: Record<string, number>; multi: Record<string, boolean[]> }

/**
 * Write the step's choices over the start state. A wrong kategória / row index is the tester's error (SimHiba, `mező`
 * names the step's field); `üresÉrték`: -1 is allowed too (none of the rows).
 */
export function táblaVálasztás(táblák: ModositoTabla[], választás: TáblaVálasztás | undefined, kezdő: TáblaÁllapot, mező: string, üresÉrték = false): TáblaÁllapot {
  const single = { ...kezdő.single };
  const multi = { ...kezdő.multi };
  for (const [kategória, választott] of Object.entries(választás ?? {})) {
    const tábla = táblák.find(t => t.kategória === kategória);
    if (!tábla) throw new SimHiba(`${mező}: ismeretlen kategória "${kategória}" (${táblák.map(t => t.kategória).join(', ') || 'nincs'})`);
    const sorok = typeof választott === 'number' ? [választott] : választott;
    const jó = (i: number) => i in tábla.sorok || (üresÉrték && i === -1);
    if (!sorok.every(jó)) throw new SimHiba(`${mező}.${kategória}: sorindex 0..${tábla.sorok.length - 1}${üresÉrték ? ' (-1 = egyik sem)' : ''}`);
    if (tábla.mód === 'multi') multi[kategória] = tábla.sorok.map((_, i) => sorok.includes(i));
    else if (typeof választott === 'number') single[kategória] = választott;
    else throw new SimHiba(`${mező}.${kategória}: egyválasztós tábla, egy sorindex kell`);
  }
  return { single, multi };
}
