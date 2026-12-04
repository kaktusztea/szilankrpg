import type { GameData } from '../engine/data-loader';
import { DEFAULT_SESSION, type Karakter } from '../engine/types';
import { kezdőVilág, type Világ } from './vilag';
import { haldoklik, harcképtelen } from './harc';
import { autoFuttat, type AutoEredmény, type AutoOpció } from './auto';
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

export interface MonteOpció extends AutoOpció {
  n: number;
  seedTól?: number;
  /** Called with every run (e.g. to save one journal). */
  futásonként?: (seed: number, r: AutoEredmény) => void;
}

const kerek = (x: number) => Math.round(x * 1000) / 1000;

function eloszlás(xs: number[]) {
  const s = [...xs].sort((a, b) => a - b);
  const db: Record<number, number> = {};
  for (const x of s) db[x] = (db[x] ?? 0) + 1;
  return { átlag: kerek(s.reduce((a, b) => a + b, 0) / (s.length || 1)), medián: s[Math.floor(s.length / 2)] ?? 0, min: s[0] ?? 0, max: s[s.length - 1] ?? 0, db };
}

export function monteCarlo(kezdő: Világ, data: GameData, o: MonteOpció) {
  const seedTól = o.seedTól ?? 1;
  const győzelem: Record<string, number> = {};
  const körök: number[] = [];
  const harcosok = Object.fromEntries(kezdő.harcosok.map(h => [h.id, { oldal: h.oldal, túlélt: 0, harcképtelen: 0, haldoklik: 0, halott: 0, épArány: 0 }]));
  // Per side: members, total able at the end (sum over runs), ÉP share of the members (sum).
  const oldalak: Record<number, { létszám: number; talpon: number; épArány: number }> = {};
  for (const h of kezdő.harcosok) (oldalak[h.oldal] ??= { létszám: 0, talpon: 0, épArány: 0 }).létszám++;
  const taktikák: Record<string, number> = {};
  const manőverek: Record<string, { próba: number; siker: number }> = {};

  for (let i = 0; i < o.n; i++) {
    const seed = seedTól + i;
    const r = autoFuttat({ ...kezdő, seed }, data, o);
    o.futásonként?.(seed, r);
    const kulcs = r.győztes === null ? 'döntetlen' : `oldal ${r.győztes}`;
    győzelem[kulcs] = (győzelem[kulcs] ?? 0) + 1;
    körök.push(r.kör);
    for (const h of r.világ.harcosok) {
      const s = harcosok[h.id];
      if (h.halott) s.halott++;
      else if (haldoklik(h.karakter, data)) s.haldoklik++;
      else if (harcképtelen(h, data)) s.harcképtelen++;
      else s.túlélt++;
      s.épArány += h.halott ? 0 : épArány(h.karakter, data);
      const o = oldalak[h.oldal];
      if (!harcképtelen(h, data)) o.talpon++;
      o.épArány += h.halott ? 0 : épArány(h.karakter, data);
    }
    for (const b of r.napló) {
      const l = b.lépés as { lépés: string; mező?: string; érték?: { név: string; fok?: number }[]; manőver?: string };
      if (l.lépés === 'beállít' && l.mező === 'session.aktív_taktikák') for (const t of l.érték ?? []) {
        const név = t.fok ? `${t.név} ${t.fok}` : t.név;
        taktikák[név] = (taktikák[név] ?? 0) + 1;
      }
      const e = b.eredmény as { manőver?: string; végeredmény?: string } | null;
      if (l.lépés === 'manőver' && l.manőver) (manőverek[l.manőver] ??= { próba: 0, siker: 0 }).próba++;
      if (e?.manőver && (l.lépés === 'manőver' || l.lépés === 'manőver_fázis') && e.végeredmény === 'sikeres') manőverek[e.manőver].siker++;
    }
  }
  const arány = (x: number) => kerek(x / o.n);
  return {
    n: o.n, seedTól, maxKör: o.maxKör ?? 40,
    győzelem: Object.fromEntries(Object.entries(győzelem).map(([k, v]) => [k, arány(v)])),
    körök: eloszlás(körök),
    oldalak: Object.fromEntries(Object.entries(oldalak).map(([oid, s]) => [oid, {
      létszám: s.létszám, átlagTalpon: arány(s.talpon), átlagKiesett: kerek(s.létszám - s.talpon / o.n), átlagÉpArány: kerek(s.épArány / s.létszám / o.n),
    }])),
    harcosok: Object.fromEntries(Object.entries(harcosok).map(([id, s]) => [id, {
      oldal: s.oldal, túlélt: arány(s.túlélt), harcképtelen: arány(s.harcképtelen), haldoklik: arány(s.haldoklik), halott: arány(s.halott),
      átlagÉpArány: arány(s.épArány),
    }])),
    döntések: {
      taktikák: Object.fromEntries(Object.entries(taktikák).sort((a, b) => b[1] - a[1])),
      manőverek: Object.fromEntries(Object.entries(manőverek).sort((a, b) => b[1].próba - a[1].próba)
        .map(([id, m]) => [id, { ...m, sikerArány: kerek(m.siker / (m.próba || 1)) }])),
    },
  };
}
