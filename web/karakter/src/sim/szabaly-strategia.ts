import type { GameData } from '../engine/data-loader';
import type { AktívTaktika } from '../engine/types';
import { SimHiba } from './kocka';
import { harcos, type Világ } from './vilag';
import { harcképtelen, hosszFegyverviszony, nekifutásHiányzik } from './harc';
import { célválasztás, épArány } from './strategia';
import { taktikaDef } from '../engine/lookup';
import { getExtraFokok } from '../engine/taktika/taktika-helpers';

/**
 * State-dependent taktika strategy (szituációs tesztelés): an ordered rule list, evaluated at every round start; the
 * first rule whose every condition holds gives the combo declared for the round (sim/auto.ts `stratégia`).
 * `{ "ha": { "sajátÉpArány": ["<", 0.4] }, "akkor": [{ "név": "Védő", "fok": 3 }] }`; an empty `ha` always holds.
 */
export const ÁLLAPOT_MEZŐK = ['sajátÉpArány', 'célÉpArány', 'sajátVéCsökkenés', 'célVéCsökkenés', 'túlerőEllene', 'ellenfélSzám', 'kör', 'fegyverviszony'] as const;
export type ÁllapotMező = typeof ÁLLAPOT_MEZŐK[number];
type Operátor = '<' | '<=' | '>' | '>=' | '=' | '!=';
/** `fok: "max"`: the harcos' highest available fok (Harcmodor / fortély dependent). */
export interface StratégiaTaktika { név: string; fok?: number | 'max' }
export interface StratégiaSzabály { ha: Partial<Record<ÁllapotMező, [Operátor, number | string]>>; akkor: StratégiaTaktika[] }
export type Stratégia = StratégiaSzabály[];

function harcÁllapot(v: Világ, id: string, data: GameData): Record<ÁllapotMező, number | string> {
  const én = harcos(v, id);
  const cél = célválasztás(v, id, data);
  const ck = cél ? harcos(v, cél).karakter : null;
  const élők = v.harcosok.filter(h => !harcképtelen(h, data));
  const ellenfelek = élők.filter(h => h.oldal !== én.oldal).length;
  return {
    sajátÉpArány: épArány(én.karakter, data), célÉpArány: ck ? épArány(ck, data) : 1,
    sajátVéCsökkenés: én.karakter.session.vé_csökkenés, célVéCsökkenés: ck?.session.vé_csökkenés ?? 0,
    túlerőEllene: ellenfelek - élők.filter(h => h.oldal === én.oldal).length, ellenfélSzám: ellenfelek, kör: v.kör,
    fegyverviszony: ck ? hosszFegyverviszony(én.karakter, ck, data) : 'fegyverazonosság',
  };
}

const ÖSSZEVETÉS: Record<Operátor, (x: number | string, y: number | string) => boolean> = {
  '<': (x, y) => x < y, '<=': (x, y) => x <= y, '>': (x, y) => x > y, '>=': (x, y) => x >= y, '=': (x, y) => x === y, '!=': (x, y) => x !== y,
};

/** The combo of the first matching rule whose taktikák can be declared now (a Roham in melee cannot: nekifutás); none → no taktika. */
export function stratégiaKombó(s: Stratégia, v: Világ, id: string, data: GameData): AktívTaktika[] {
  const á = harcÁllapot(v, id, data);
  const teljesül = (r: StratégiaSzabály) => Object.entries(r.ha).every(([mező, [op, érték]]) => ÖSSZEVETÉS[op](á[mező as ÁllapotMező], érték));
  const bejelenthető = (r: StratégiaSzabály) => !r.akkor.some(t => nekifutásHiányzik(v, id, t.név, data));
  const akkor = s.find(r => teljesül(r) && bejelenthető(r))?.akkor ?? [];
  const k = harcos(v, id).karakter;
  return akkor.map(t => {
    if (t.fok !== 'max') return t as AktívTaktika;
    const def = taktikaDef(data, t.név);
    const fok = def ? getExtraFokok(def, k, data).at(-1)?.fok : undefined;
    return fok === undefined ? { név: t.név } : { név: t.név, fok };
  });
}

/** The 4 states of the strategy search (sim/strategia-kereses.ts), first match wins. */
export const ÁLLAPOTOK: { név: string; ha: StratégiaSzabály['ha'][] }[] = [
  { név: 'túlerő ellenem', ha: [{ túlerőEllene: ['>=', 1] }] },
  { név: 'bajban (ÉP < 50% vagy saját VÉ-csökkenés >= 8)', ha: [{ sajátÉpArány: ['<', 0.5] }, { sajátVéCsökkenés: ['>=', 8] }] },
  { név: 'ellenfél VÉ-je lent (>= 6)', ha: [{ célVéCsökkenés: ['>=', 6] }] },
  { név: 'egyébként', ha: [{}] },
];

export const stratégiaÁllapotokból = (p: StratégiaTaktika[][]): Stratégia =>
  ÁLLAPOTOK.flatMap((á, i) => á.ha.map(ha => ({ ha, akkor: p[i] })));

/**
 * The built-in taktikai_ai's taktika (sim/auto.ts): the strategy found on the helyzetkészlet (2026-12-12, `strategia-kereses`,
 * mai and negy_kerdes gave the same; outputs report). Támadó 4 there = the test karakter's MAX, hence "max".
 */
export const AI_STRATÉGIA: Stratégia = stratégiaÁllapotokból([
  [{ név: 'Plusz támadás' }, { név: 'Támadás erőből', fok: 1 }],
  [{ név: 'Plusz támadás' }, { név: 'Támadó', fok: 'max' }],
  [{ név: 'Roham' }],
  [{ név: 'Kiváró' }],
]);

/** Input check of a strategy file (agent / CLI input). */
export function stratégiaEllenőrzés(s: unknown): Stratégia {
  if (!Array.isArray(s)) throw new SimHiba('stratégia: szabályok tömbje kell');
  for (const [i, r] of s.entries()) {
    if (typeof r !== 'object' || r === null || typeof r.ha !== 'object' || !Array.isArray(r.akkor)) throw new SimHiba(`stratégia ${i}: { ha: {...}, akkor: [...] }`);
    for (const [m, f] of Object.entries(r.ha as object)) {
      if (!ÁLLAPOT_MEZŐK.includes(m as ÁllapotMező)) throw new SimHiba(`stratégia ${i}: ismeretlen mező "${m}" (${ÁLLAPOT_MEZŐK.join(', ')})`);
      if (!Array.isArray(f) || f.length !== 2 || !Object.keys(ÖSSZEVETÉS).includes(f[0])) throw new SimHiba(`stratégia ${i}.${m}: [operátor (${Object.keys(ÖSSZEVETÉS).join(' ')}), érték]`);
    }
  }
  return s as Stratégia;
}
