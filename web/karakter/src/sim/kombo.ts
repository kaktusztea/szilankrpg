import type { GameData } from '../engine/data-loader';
import type { AktívTaktika, Karakter } from '../engine/types';
import type { TaktikaEntry } from '../engine/data-types';
import { getExtraFokok, taktikaVÉ } from '../engine/taktika/taktika-helpers';
import { taktikaTiltásOka, véTúllép } from '../engine/taktika/taktika-megkotes';
import { taktikaHiba } from './feloldas';
import { SimHiba } from './kocka';
import { harcos, type Világ } from './vilag';
import { monteCarlo } from './montecarlo';

/**
 * Taktika combo search: every legal combo of one harcos (melee taktikák, up to 4) fights N `egyszeru` duels, the combo
 * re-declared every round (pre-screen n/4, the best again with n); then the top K play a round robin against each other (mirrored karakter, 1 v 1 only).
 * Rules: `mai` = the current kombó lists (as `beállít` checks them), `negy_kerdes` = the "Négy kérdés" proposal (one
 * taktika per question), `szabad` = no kombó rule. In every mode: megkötések, ±VÉ ceiling, "csak magában" taktikák alone.
 */
export type KombóSzabály = 'mai' | 'negy_kerdes' | 'szabad';
export const KOMBÓ_SZABÁLYOK: KombóSzabály[] = ['mai', 'negy_kerdes', 'szabad'];

// "Négy kérdés" proposal (not in the rules yet): taktika id → question.
const KÉRDÉS: Record<string, string> = {
  kezdeményező: 'mikor', kiváró: 'mikor',
  támadó: 'hangsúly', védő: 'hangsúly', támadás_erőből: 'hangsúly',
  '1_támadás': 'hányszor', plusz_támadás: 'hányszor',
  érintő: 'okoz', visszafogott: 'okoz', tettetés: 'okoz',
};
const MAX_MÉRET = 4;
/** At least this many combos get the full n after the n/4 pre-screen. */
const ELŐSZŰRÉS_MIN = 30;

const egyedül = (d: TaktikaEntry) => d.kombó_mód === 'whitelist' && d.kombó_lista.length === 0;
export const kombóNév = (k: AktívTaktika[]) => (k.length ? k.map(t => (t.fok ? `${t.név} ${t.fok}` : t.név)).join(' + ') : 'nincs');

/** The fok choices tried: all for "3 vagy MAX", else first / 3 / last (keeps the count down). */
function fokVáltozatok(d: TaktikaEntry, k: Karakter, data: GameData): (number | undefined)[] {
  if (!d.fokozatos) return [undefined];
  const fokok = getExtraFokok(d, k, data).map(f => f.fok);
  if (d.fokválasztás === 'alap_max') return fokok;
  return [...new Set([fokok[0], ...fokok.filter(f => f === 3), fokok[fokok.length - 1]])];
}

/** Every legal combo of `k` (one opponent), the empty one first. */
export function kombók(k: Karakter, data: GameData, szabály: KombóSzabály): AktívTaktika[][] {
  const üres = { ...k.session, aktív_taktikák: [] };
  const jelöltek = data.taktikak.filter(d => d.csoport !== 'távharc' && !taktikaTiltásOka(d.név, üres, k, data));
  const ki: AktívTaktika[][] = [[]];
  const jó = (c: AktívTaktika[], d: TaktikaEntry) => {
    if (szabály === 'mai') return !taktikaHiba({ ...k, session: { ...k.session, aktív_taktikák: c } }, 1, data);
    const elő = c.slice(0, -1);
    const új = c[c.length - 1];
    if (elő.length && (egyedül(d) || elő.some(t => egyedül(data.taktikak.find(x => x.név === t.név)!)))) return false;
    const kérdés = (név: string) => KÉRDÉS[data.taktikak.find(x => x.név === név)?.id ?? ''];
    if (szabály === 'negy_kerdes' && elő.some(t => kérdés(t.név) === kérdés(d.név))) return false;
    return !véTúllép(elő, új.név, új.fok, data);
  };
  const bejár = (i: number, c: AktívTaktika[]) => {
    if (c.length === MAX_MÉRET) return;
    for (let j = i; j < jelöltek.length; j++) {
      for (const fok of fokVáltozatok(jelöltek[j], k, data)) {
        const új = [...c, { név: jelöltek[j].név, ...(fok != null ? { fok } : {}) }];
        if (!jó(új, jelöltek[j])) continue;
        ki.push(új);
        bejár(j + 1, új);
      }
    }
  };
  bejár(0, []);
  return ki;
}

export interface KombóOpció {
  ki: string;
  szabály: KombóSzabály;
  /** Duels per combo in the screening. */
  n: number;
  /** Combos in the round robin (0: none). */
  top: number;
  /** Duels per pair in the round robin. */
  nDöntő: number;
  maxKör?: number;
  seedTól?: number;
}

const kerek = (x: number) => Math.round(x * 1000) / 1000;
const hibahatár = (p: number, n: number) => kerek(1.96 * Math.sqrt((p * (1 - p)) / n));

export function kombóKeresés(kezdő: Világ, data: GameData, o: KombóOpció) {
  const én = harcos(kezdő, o.ki);
  const lista = kombók(én.karakter, data, o.szabály);
  const egyszeru = Object.fromEntries(kezdő.harcosok.map(h => [h.id, 'egyszeru' as const]));
  const véEltolás = (c: AktívTaktika[]) => c.reduce((s, t) => s + taktikaVÉ(data.taktikak.find(d => d.név === t.név)!, t.fok), 0);
  const futás = (v: Világ, rögzített: Record<string, AktívTaktika[]>, n: number) =>
    monteCarlo(v, data, { n, seedTól: o.seedTól, maxKör: o.maxKör, irányítás: egyszeru, rögzítettTaktika: rögzített, rögzítettSzabad: o.szabály !== 'mai' });

  // 1. Screening against the scenario's opponents (their own taktikák): every combo with n/4 fights, the best ones again with n.
  const mér = (c: AktívTaktika[], n: number) => {
    const r = futás(kezdő, { [o.ki]: c }, n);
    const p = r.győzelem[`oldal ${én.oldal}`] ?? 0;
    return { kombó: kombóNév(c), taktikák: c, n, győzelem: p, hibahatár: hibahatár(p, n), körök: r.körök.átlag, véEltolás: véEltolás(c) };
  };
  const sorba = <T extends { győzelem: number }>(xs: T[]) => xs.sort((a, b) => b.győzelem - a.győzelem);
  const elő = sorba(lista.map(c => mér(c, Math.max(1, Math.ceil(o.n / 4)))));
  const tovább = Math.max(o.top * 4, ELŐSZŰRÉS_MIN);
  const szűrés = sorba([...elő.slice(0, tovább).map(s => mér(s.taktikák, o.n)), ...elő.slice(tovább)]);

  // 2. Round robin of the top K, both sides the same karakter (1 v 1).
  let döntő;
  if (o.top > 1) {
    if (kezdő.harcosok.length !== 2) throw new SimHiba('körmérkőzés csak 1 v 1 forgatókönyvvel (vagy top: 0)');
    const másik = kezdő.harcosok.find(h => h.id !== o.ki)!;
    const tükör: Világ = { ...kezdő, harcosok: kezdő.harcosok.map(h => (h.id === o.ki ? h : { ...h, karakter: structuredClone(én.karakter) })) };
    const top = szűrés.filter(s => s.n === o.n).slice(0, o.top);
    const mátrix = top.map(() => top.map(() => null as number | null));
    for (let i = 0; i < top.length; i++) {
      for (let j = i + 1; j < top.length; j++) {
        const r = futás(tükör, { [o.ki]: top[i].taktikák, [másik.id]: top[j].taktikák }, o.nDöntő);
        const p = r.győzelem[`oldal ${én.oldal}`] ?? 0;
        const q = r.győzelem[`oldal ${másik.oldal}`] ?? 0;
        mátrix[i][j] = p;
        mátrix[j][i] = q;
      }
    }
    döntő = {
      kombók: top.map(t => t.kombó),
      // mátrix[i][j]: win rate of combo i against combo j
      mátrix,
      rangsor: top.map((t, i) => ({ kombó: t.kombó, átlagGyőzelem: kerek(mátrix[i].reduce<number>((s, x) => s + (x ?? 0), 0) / (top.length - 1)) }))
        .sort((a, b) => b.átlagGyőzelem - a.átlagGyőzelem),
    };
  }
  return { szabály: o.szabály, kombóSzám: lista.length, n: o.n, szűrés: szűrés.map(({ taktikák: _, ...s }) => s), ...(döntő ? { döntő } : {}) };
}
