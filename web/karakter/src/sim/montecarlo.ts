import type { GameData } from '../engine/data-loader';
import { DEFAULT_SESSION, type AktívTaktika, type Karakter } from '../engine/types';
import { forgatókönyvFájl, kezdőVilág, type Harcos, type Világ } from './vilag';
import { haldoklik, harcképtelen } from './harc';
import { autoFuttat, MAX_KÖR, type AutoEredmény, type AutoOpció } from './auto';
import { épArány } from './strategia';

/**
 * Monte Carlo (F4d): the same scene N times with consecutive seeds, every harcos the built-in `taktikai_ai`
 * (sim/auto.ts `autoFuttat`); aggregated statistics. Deterministic: the same N and starting seed give the same result.
 */

/** The fight state fields `tiszta` resets (equipment choices - weapon indexes, fogás, páncél - stay). */
const HARCI_ÁLLAPOT = ['vé_csökkenés', 'vé_history', 'manőver_pont_használt', 'sebzések', 'aktív_taktikák', 'aktív_helyzetek',
  'aktív_manőver', 'aktív_státuszok', 'auto_státuszok', 'narratív_módosítók', 'ké_dobások', 'té_dobások'] as const;

/** `--tiszta`: every harcos starts unhurt, without situations / tactics / státuszok (the automatic ones come back). */
export function tisztaVilág(v: Világ, data: GameData): Világ {
  const tiszta = (k: Karakter): Karakter => ({
    ...k, session: { ...k.session, ...Object.fromEntries(HARCI_ÁLLAPOT.map(m => [m, structuredClone(DEFAULT_SESSION[m])])) },
  });
  return kezdőVilág({ ...v, harcosok: v.harcosok.map(h => ({ id: h.id, oldal: h.oldal, njk: h.njk, szerep: h.szerep, karakter: tiszta(h.karakter) })) }, data);
}

/** A scenario / team file as a starting world; `tiszta`: unhurt, without situations (`tisztaVilág`). */
export function kezdőForgatókönyv(út: string, data: GameData, tiszta: boolean): Világ {
  const betöltött = forgatókönyvFájl(út, data);
  return tiszta ? tisztaVilág(betöltött, data) : betöltött;
}

export interface MonteOpció extends AutoOpció {
  n: number;
  seedTól?: number;
  /** Called with every run (e.g. to save one journal). */
  futásonként?: (seed: number, r: AutoEredmény) => void;
}

/** Rounded to three decimals (rates, averages). */
export const kerek = (x: number) => Math.round(x * 1000) / 1000;

function eloszlás(xs: number[]) {
  const sorban = [...xs].sort((a, b) => a - b);
  const db: Record<number, number> = {};
  for (const x of sorban) db[x] = (db[x] ?? 0) + 1;
  return {
    átlag: kerek(sorban.reduce((a, b) => a + b, 0) / (sorban.length || 1)), medián: sorban[Math.floor(sorban.length / 2)] ?? 0,
    min: sorban[0] ?? 0, max: sorban[sorban.length - 1] ?? 0, db,
  };
}

type Végállapot = 'túlélt' | 'harcképtelen' | 'haldoklik' | 'halott';

function végállapot(h: Harcos, data: GameData): Végállapot {
  if (h.halott) return 'halott';
  if (haldoklik(h.karakter, data)) return 'haldoklik';
  return harcképtelen(h, data) ? 'harcképtelen' : 'túlélt';
}

/** Sums over the fights so far; `eredmény` turns them into rates. */
function összesítő(kezdő: Világ, data: GameData) {
  const győzelem: Record<string, number> = {};
  const körök: number[] = [];
  const harcosok = Object.fromEntries(kezdő.harcosok.map(h => [h.id, { oldal: h.oldal, túlélt: 0, harcképtelen: 0, haldoklik: 0, halott: 0, épArány: 0 }]));
  // Per side: members, total able at the end (sum over runs), ÉP share of the members (sum).
  const oldalak: Record<number, { létszám: number; talpon: number; épArány: number }> = {};
  for (const h of kezdő.harcosok) (oldalak[h.oldal] ??= { létszám: 0, talpon: 0, épArány: 0 }).létszám++;
  const taktikák: Record<string, number> = {};
  const manőverek: Record<string, { próba: number; siker: number }> = {};

  /** Which taktikák were declared and which manővers tried / succeeded in the journal. */
  const döntéstSzámol = ({ lépés, eredmény }: AutoEredmény['napló'][number]) => {
    if (lépés.lépés === 'beállít' && lépés.mező === 'session.aktív_taktikák') {
      for (const t of lépés.érték as AktívTaktika[]) {
        const név = t.fok ? `${t.név} ${t.fok}` : t.név;
        taktikák[név] = (taktikák[név] ?? 0) + 1;
      }
    }
    if (lépés.lépés === 'manőver') (manőverek[lépés.manőver] ??= { próba: 0, siker: 0 }).próba++;
    if (lépés.lépés === 'manőver' || lépés.lépés === 'manőver_fázis') {
      const e = eredmény as { manőver: string; végeredmény: string };
      if (e.végeredmény === 'sikeres') manőverek[e.manőver].siker++;
    }
  };

  const hozzáad = (r: AutoEredmény) => {
    const győztes = r.győztes === null ? 'döntetlen' : `oldal ${r.győztes}`;
    győzelem[győztes] = (győzelem[győztes] ?? 0) + 1;
    körök.push(r.kör);
    for (const h of r.világ.harcosok) {
      const maradékÉp = h.halott ? 0 : épArány(h.karakter, data);
      harcosok[h.id][végállapot(h, data)]++;
      harcosok[h.id].épArány += maradékÉp;
      if (!harcképtelen(h, data)) oldalak[h.oldal].talpon++;
      oldalak[h.oldal].épArány += maradékÉp;
    }
    r.napló.forEach(döntéstSzámol);
  };

  const eredmény = (n: number) => {
    const arány = (x: number) => kerek(x / n);
    const mind = <T, R>(o: Record<string, T>, f: (x: T) => R) => Object.fromEntries(Object.entries(o).map(([k, x]) => [k, f(x)]));
    const csökkenő = <T>(o: Record<string, T>, érték: (x: T) => number) => Object.fromEntries(Object.entries(o).sort((a, b) => érték(b[1]) - érték(a[1])));
    return {
      győzelem: mind(győzelem, arány),
      körök: eloszlás(körök),
      oldalak: mind(oldalak, s => ({
        létszám: s.létszám, átlagTalpon: arány(s.talpon), átlagKiesett: kerek(s.létszám - s.talpon / n), átlagÉpArány: kerek(s.épArány / s.létszám / n),
      })),
      harcosok: mind(harcosok, s => ({
        oldal: s.oldal, túlélt: arány(s.túlélt), harcképtelen: arány(s.harcképtelen), haldoklik: arány(s.haldoklik), halott: arány(s.halott),
        átlagÉpArány: arány(s.épArány),
      })),
      döntések: {
        taktikák: csökkenő(taktikák, x => x),
        manőverek: mind(csökkenő(manőverek, m => m.próba), m => ({ ...m, sikerArány: kerek(m.siker / (m.próba || 1)) })),
      },
    };
  };
  return { hozzáad, eredmény };
}

export function monteCarlo(kezdő: Világ, data: GameData, o: MonteOpció) {
  const seedTól = o.seedTól ?? 1;
  const össz = összesítő(kezdő, data);
  for (let seed = seedTól; seed < seedTól + o.n; seed++) {
    const r = autoFuttat({ ...kezdő, seed }, data, o);
    o.futásonként?.(seed, r);
    össz.hozzáad(r);
  }
  return { n: o.n, seedTól, maxKör: o.maxKör ?? MAX_KÖR, ...össz.eredmény(o.n) };
}
