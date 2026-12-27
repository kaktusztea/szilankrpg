import type { GameData, SzituációMódosító, SzituációPróbaFél } from '../engine/data-types';
import { SimHiba } from './kocka';

/**
 * Szituáció (md/150, data: szituaciok.yaml) and ellenpróba steps. Both resolve into the ordinary próba steps
 * (`futtatPróba`, injected by feloldas.ts: same key check + engine logic as a plain próba step).
 */

/** Próba-lépés as feloldas.ts accepts it (kept loose here: feloldas checks the keys). */
export type PróbaLépés = { lépés: 'tulajdonságpróba' | 'képzettségpróba'; ki: string } & Record<string, unknown>;
export type FuttatPróba = (lépés: PróbaLépés) => PróbaEredmény;
export interface PróbaEredmény { kimenet: string; siker: boolean | null; összeg?: number; [k: string]: unknown }

/** One side's choices in a szituáció. Other keys are passed to the próba step (eh, érzék, kiterjesztések, ...). */
export interface SzituációFél {
  ki: string;
  /** Required when the szituáció offers more than one. */
  tulajdonság?: string;
  /** Names of the szituáció's dobásmódosítók that apply. */
  módosítók?: string[];
  /** Element of a multi skill the szituáció names only by its base ("harcmodor" → "harcmodor/kardvívás"). */
  képzettség?: string;
  [próbaOpció: string]: unknown;
}

export interface SzituációLépés extends SzituációFél {
  lépés: 'szituáció';
  szituáció: string;
  /** Próba-ág id; may be omitted when the szituáció has one. */
  ág?: string;
  /** Row index in the nehézség table. */
  sor?: number;
  /** Target number when the szituáció has no table (the KM sets it). */
  nehézség?: number;
  /** The other side, for an ellenpróba szituáció. */
  ellenfél?: SzituációFél;
  /** Összetett ellenpróba: odd number of rounds (md/030_06_01). */
  darab?: number;
  dobások?: number[];
}

export interface EllenpróbaLépés {
  lépés: 'ellenpróba';
  próbázó: PróbaLépés;
  ellenfél: PróbaLépés;
  darab?: number;
  dobások?: number[];
}

/** Keys owned by the szituáció step; the PRÓBA_OPCIÓK go on to the próba step. */
const SZITUÁCIÓ_SAJÁT = ['lépés', 'szituáció', 'ág', 'sor', 'nehézség', 'ellenfél', 'darab', 'dobások', 'ki', 'tulajdonság', 'képzettség', 'módosítók'];
const PRÓBA_OPCIÓK = ['eh', 'érzék', 'szituációs', 'összetett', 'kiterjesztések', 'helyzetfüggő', 'helyettesítés', 'vállalás', 'fizikai', 'fortélyBónuszok', 'módosító'];
export const SZITUÁCIÓ_KULCSOK = {
  szituáció: [...SZITUÁCIÓ_SAJÁT, ...PRÓBA_OPCIÓK],
  ellenpróba: ['lépés', 'próbázó', 'ellenfél', 'darab', 'dobások'],
};

export function szituáció(l: SzituációLépés, data: GameData, futtatPróba: FuttatPróba) {
  const sz = data.szituációk.find(x => x.id === l.szituáció);
  if (!sz) throw new SimHiba(`ismeretlen szituáció: "${l.szituáció}"`);
  if (!sz.próbák.length) throw new SimHiba(`${sz.id}: nincs gépi próbája (${sz.megjegyzés ?? 'csak szöveges'})`);
  const p = l.ág === undefined && sz.próbák.length === 1 ? sz.próbák[0] : sz.próbák.find(x => x.id === l.ág);
  if (!p) throw new SimHiba(`${sz.id}: ág kell: ${sz.próbák.map(x => x.id).join(' / ')}`);

  const fej = { szituáció: sz.id, ág: p.id };
  if (!p.ellenpróba) {
    if (l.ellenfél !== undefined || l.darab !== undefined) throw new SimHiba(`${sz.id}/${p.id}: nem ellenpróba (ellenfél, darab nem kell)`);
    let nehézség: { érték: number; feltétel: string | null };
    if (p.nehézség?.length) {
      if (l.nehézség !== undefined || l.sor === undefined || !(l.sor in p.nehézség)) {
        throw new SimHiba(`${sz.id}/${p.id}: sor kell (0..${p.nehézség.length - 1}: ${p.nehézség.map(n => n.feltétel).join(', ')})`);
      }
      nehézség = p.nehézség[l.sor];
    } else {
      if (l.sor !== undefined || l.nehézség === undefined) throw new SimHiba(`${sz.id}/${p.id}: nincs nehézség-tábla, nehézség kell (a KM adja)`);
      nehézség = { érték: l.nehézség, feltétel: null };
    }
    const { lépés, módosítók, nehézségMód } = félLépés(l, p, `${sz.id}/${p.id}`);
    return { ...fej, nehézség, módosítók, ...futtatPróba({ ...lépés, nehézség: nehézség.érték + nehézségMód }) };
  }
  if (l.sor !== undefined || l.nehézség !== undefined) throw new SimHiba(`${sz.id}/${p.id}: ellenpróba, nincs nehézség`);
  if (!l.ellenfél) throw new SimHiba(`${sz.id}/${p.id}: ellenpróba, ellenfél kell`);
  const a = félLépés(l, p, `${sz.id}/${p.id}`);
  const b = félLépés(l.ellenfél, p.ellenpróba, `${sz.id}/${p.id} ellenfél`);
  return {
    ...fej, módosítók: { próbázó: a.módosítók, ellenfél: b.módosítók },
    ...összevet({ ...a.lépés, ellenpróba: true }, { ...b.lépés, ellenpróba: true }, l.darab, futtatPróba),
  };
}

export function ellenpróba(l: EllenpróbaLépés, futtatPróba: FuttatPróba) {
  for (const [kulcs, x] of [['próbázó', l.próbázó], ['ellenfél', l.ellenfél]] as const) {
    if (!x || typeof x !== 'object') throw new SimHiba(`ellenpróba: ${kulcs} kell (próba-lépés)`);
    if ('dobások' in x || 'nehézség' in x || 'ellenpróba' in x) throw new SimHiba(`ellenpróba ${kulcs}: dobások / nehézség / ellenpróba nem kell (az ellenpróba lépés adja)`);
  }
  return összevet({ ...l.próbázó, ellenpróba: true }, { ...l.ellenfél, ellenpróba: true }, l.darab, futtatPróba);
}

/** Szituáció side → próba step: tulajdonság choice, named modifiers summed into `módosító`. */
function félLépés(f: SzituációFél, def: SzituációPróbaFél, ctx: string): { lépés: PróbaLépés; módosítók: SzituációMódosító[]; nehézségMód: number } {
  if (f.képzettség !== undefined && !(def.képzettség && f.képzettség.startsWith(`${def.képzettség}/`))) {
    throw new SimHiba(`${ctx}: képzettség csak a "${def.képzettség ?? '-'}" eleme lehet ("${def.képzettség}/<elem>")`);
  }
  const képzettség = f.képzettség ?? def.képzettség;
  const tulajdonság = f.tulajdonság ?? (def.tulajdonság.length === 1 ? def.tulajdonság[0] : undefined);
  if (!tulajdonság || !def.tulajdonság.includes(tulajdonság)) throw new SimHiba(`${ctx}: tulajdonság kell: ${def.tulajdonság.join(' / ')}`);
  const nevek = f.módosítók ?? [];
  const módosítók = nevek.map(n => {
    const m = def.módosítók?.find(x => x.név === n);
    if (!m) throw new SimHiba(`${ctx}: ismeretlen módosító: "${n}" (${def.módosítók?.map(x => x.név).join(', ') || 'nincs'})`);
    return m;
  });
  const csoportok = módosítók.flatMap(m => (m.csoport ? [m.csoport] : []));
  const dupla = csoportok.find((c, i) => csoportok.indexOf(c) !== i);
  if (dupla) throw new SimHiba(`${ctx}: a "${dupla}" csoportból egy módosító választható`);
  const opciók = Object.fromEntries(Object.entries(f).filter(([k]) => !SZITUÁCIÓ_SAJÁT.includes(k)));
  const idegen = Object.keys(opciók).filter(k => !PRÓBA_OPCIÓK.includes(k));
  if (idegen.length) throw new SimHiba(`${ctx}: ismeretlen mező: ${idegen.join(', ')}`);
  const össz = módosítók.reduce((s, m) => s + (m.nehézségre ? 0 : m.érték), 0) + ((opciók.módosító as number | undefined) ?? 0);
  return {
    lépés: {
      ...opciók,
      lépés: képzettség ? 'képzettségpróba' : 'tulajdonságpróba', ki: f.ki,
      ...(képzettség ? { képzettség } : {}), tulajdonság,
      ...(össz ? { módosító: össz } : {}),
    },
    módosítók,
    nehézségMód: módosítók.reduce((s, m) => s + (m.nehézségre ? m.érték : 0), 0),
  };
}

/** Value of a result in an ellenpróba: a sure success beats any roll, a banned / impossible one loses to any. */
function érték(r: PróbaEredmény): number {
  if (r.kimenet === 'dobás') return r.összeg!;
  return r.siker ? Infinity : -Infinity;
}

function nagyobbik(próbázó: number, ellenfél: number): 'próbázó' | 'ellenfél' | null {
  if (próbázó === ellenfél) return null;
  return próbázó > ellenfél ? 'próbázó' : 'ellenfél';
}

/** Opposed rolls (`darab` rounds, odd). Tie: `győztes: null` - the effect is a tie too, the KM may order a new ellenpróba (md/030_06_01 "Döntetlen ellenpróba"). */
function összevet(a: PróbaLépés, b: PróbaLépés, darab: number | undefined, futtatPróba: FuttatPróba) {
  const db = darab ?? 1;
  if (!Number.isInteger(db) || db < 1 || db > 9 || db % 2 === 0) throw new SimHiba('darab: páratlan, 1..9');
  const körök = Array.from({ length: db }, () => {
    const próbázó = futtatPróba(a);
    const ellenfél = futtatPróba(b);
    return { próbázó, ellenfél, győztes: nagyobbik(érték(próbázó), érték(ellenfél)) };
  });
  if (db === 1) return körök[0];
  const nyert = (x: string) => körök.filter(k => k.győztes === x).length;
  return { körök, győztes: nagyobbik(nyert('próbázó'), nyert('ellenfél')) };
}
