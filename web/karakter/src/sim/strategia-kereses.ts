import type { GameData } from '../engine/data-loader';
import type { AktívTaktika } from '../engine/types';
import { harcos, type Világ } from './vilag';
import { monteCarlo } from './montecarlo';
import { kombók, kombóNév, type KombóSzabály } from './kombo';
import type { Stratégia, StratégiaSzabály } from './szabaly-strategia';

/**
 * Strategy search over a scenario set (szituációs tesztelés): the `ki` harcos (in every scenario) plays a state-dependent
 * strategy - one combo per state below, the first matching state wins - against the scenarios' other harcosok
 * (built-in taktikai_ai). Candidates: the best fixed combos (pre-screen); then greedy coordinate ascent per state,
 * every evaluation on the same seeds (common random numbers). Score: mean win rate of `ki`'s side over the scenarios.
 */
export const ÁLLAPOTOK: { név: string; ha: StratégiaSzabály['ha'][] }[] = [
  { név: 'túlerő ellenem', ha: [{ túlerőEllene: ['>=', 1] }] },
  { név: 'bajban (ÉP < 50% vagy saját VÉ-csökkenés >= 8)', ha: [{ sajátÉpArány: ['<', 0.5] }, { sajátVéCsökkenés: ['>=', 8] }] },
  { név: 'ellenfél VÉ-je lent (>= 6)', ha: [{ célVéCsökkenés: ['>=', 6] }] },
  { név: 'egyébként', ha: [{}] },
];

export const stratégiaÁllapotokból = (p: AktívTaktika[][]): Stratégia =>
  ÁLLAPOTOK.flatMap((á, i) => á.ha.map(ha => ({ ha, akkor: p[i] })));

export interface KeresésOpció {
  helyzetek: { név: string; világ: Világ }[];
  ki: string;
  szabály: KombóSzabály;
  /** Fights per scenario in the search. */
  n: number;
  /** Candidate combos kept after the pre-screen. */
  jelölt: number;
  /** Fights per scenario in the final comparison. */
  nVégső: number;
  maxKör?: number;
}

const kerek = (x: number) => Math.round(x * 1000) / 1000;

export function stratégiaKeresés(data: GameData, o: KeresésOpció) {
  const szabad = o.szabály !== 'mai';
  const oldal = (v: Világ) => harcos(v, o.ki).oldal;
  const helyzetenként = (a: { stratégia?: Stratégia; ai?: boolean }, n: number) => o.helyzetek.map(h => {
    const r = monteCarlo(h.világ, data, { n, maxKör: o.maxKör, irányítás: a.ai ? {} : { [o.ki]: 'egyszeru' },
      ...(a.stratégia ? { stratégia: { [o.ki]: a.stratégia }, rögzítettSzabad: szabad } : {}) });
    return r.győzelem[`oldal ${oldal(h.világ)}`] ?? 0;
  });
  const átlag = (xs: number[]) => kerek(xs.reduce((s, x) => s + x, 0) / xs.length);
  const pontszám = (p: AktívTaktika[][], n: number) => átlag(helyzetenként({ stratégia: stratégiaÁllapotokból(p) }, n));

  // 1. Candidates: every combo as a fixed strategy (Tettetés is informative in the sim: left out).
  const minden = kombók(harcos(o.helyzetek[0].világ, o.ki).karakter, data, o.szabály).filter(c => !c.some(t => t.név === 'Tettetés'));
  const nElő = Math.max(1, Math.ceil(o.n / 2));
  const előszűrés = minden.map(c => ({ c, p: pontszám(ÁLLAPOTOK.map(() => c), nElő) })).sort((a, b) => b.p - a.p);
  const jelöltek = előszűrés.slice(0, o.jelölt).map(x => x.c);
  if (!jelöltek.some(c => c.length === 0)) jelöltek.push([]);

  // 2. Greedy: per state the best candidate, two passes.
  let p: AktívTaktika[][] = ÁLLAPOTOK.map(() => []);
  let legjobb = pontszám(p, o.n);
  const lépések: { menet: number; állapot: string; kombó: string; pontszám: number }[] = [];
  for (let menet = 1; menet <= 2; menet++) {
    for (let i = 0; i < ÁLLAPOTOK.length; i++) {
      for (const c of jelöltek) {
        if (kombóNév(c) === kombóNév(p[i])) continue;
        const próba = p.map((x, j) => (j === i ? c : x));
        const s = pontszám(próba, o.n);
        if (s > legjobb) { legjobb = s; p = próba; lépések.push({ menet, állapot: ÁLLAPOTOK[i].név, kombó: kombóNév(c), pontszám: s }); }
      }
    }
  }

  // 3. Final comparison with more fights: no taktika / built-in AI / the strategy found.
  const nincs = helyzetenként({ stratégia: stratégiaÁllapotokból(ÁLLAPOTOK.map(() => [])) }, o.nVégső);
  const ai = helyzetenként({ ai: true }, o.nVégső);
  const talált = helyzetenként({ stratégia: stratégiaÁllapotokból(p) }, o.nVégső);
  return {
    szabály: o.szabály, kombóSzám: minden.length, jelöltek: jelöltek.map(kombóNév),
    stratégia: Object.fromEntries(ÁLLAPOTOK.map((á, i) => [á.név, kombóNév(p[i])])),
    stratégiaJSON: stratégiaÁllapotokból(p),
    keresés: lépések,
    helyzetek: o.helyzetek.map((h, i) => ({ helyzet: h.név, nincs: nincs[i], taktikai_ai: ai[i], stratégia: talált[i] })),
    átlag: { nincs: átlag(nincs), taktikai_ai: átlag(ai), stratégia: átlag(talált) },
  };
}
