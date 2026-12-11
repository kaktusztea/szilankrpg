import type { Kepzettseg } from './types';
/**
 * Reactive rule engine - evaluates declarative formulas from rules.json
 * against a context of named values (scalars and arrays).
 */
import { evalFormula } from './reactive-parse';
import type { KonstansokRaw } from './data-types';

export interface Rule {
  id: string;
  formula: string;
  inputs: string[];
}

export type Context = Map<string, number>;
export type StringContext = Map<string, string>;
export type ArrayContext = Map<string, Record<string, number | string>[]>;

/**
 * Evaluate all rules in topological order.
 */
export function evaluate(rules: Rule[], ctx: Context, arrays?: ArrayContext, stringCtx?: StringContext): Map<string, number> {
  const results = new Map<string, number>();
  const arrCtx = arrays ?? new Map();
  const strCtx = stringCtx ?? new Map();

  const pending = [...rules];
  const maxIterations = pending.length * 2;
  let iterations = 0;

  while (pending.length > 0 && iterations < maxIterations) {
    iterations++;
    const idx = pending.findIndex(r =>
      r.inputs.every(inp => ctx.has(inp) || results.has(inp) || arrCtx.has(inp) || strCtx.has(inp))
    );
    if (idx === -1) break;

    const rule = pending.splice(idx, 1)[0];
    const value = evalFormula(rule.formula, ctx, results, arrCtx, strCtx);
    results.set(rule.id, value);
    ctx.set(rule.id, value);
  }

  return results;
}

/** Rule IDs that are fegyver-specific (only these need per-weapon evaluation). */
const FEGYVER_RULE_IDS = new Set(['fegyver_TÉ', 'fegyver_VÉ', 'fegyver_SP', 'fegyver_harckeret', 'fegyver_támadások']);

/** Pre-filter rules to only fegyver-specific ones (call once, cache the result). */
export function filterFegyverRules(rules: Rule[]): Rule[] {
  return rules.filter(r => FEGYVER_RULE_IDS.has(r.id));
}

/**
 * Build a flat context map from the character state and konstansok.
 */
export function buildContext(
  tulajdonságok: Record<string, number> | object,
  tsz: number,
  konstansok: KontextusKonstansok,
  extras?: Record<string, number>,
): Context {
  const ctx: Context = new Map();

  for (const [key, val] of Object.entries(tulajdonságok)) {
    ctx.set(`tulajdonságok.${key}`, val);
  }

  ctx.set('tsz', tsz);

  for (const [key, val] of konstansBejegyzések(konstansok)) ctx.set(key, val);

  if (extras) {
    for (const [key, val] of Object.entries(extras)) {
      ctx.set(key, val);
    }
  }

  return ctx;
}

/**
 * A buildContext által olvasott konstansok szeletek (a `KonstansokRaw`-ból származtatva,
 * hogy a yaml ↔ típus drift itt is fordítási hiba legyen). `Partial`, hogy a tesztek
 * részleges konstansok objektumot adhassanak.
 */
type KontextusKonstansok = Partial<KonstansokRaw>;

/**
 * Skalár konstansok (konstansok.hm_aszimmetria_osztó) és egyszintű szám-mapek (konstansok.arányok.min_tsz,
 * konstansok.páncél_védett_terület.torzó) formula-kulcsként - így minden számkonstans használható formulában.
 */
function konstansBejegyzések(konstansok: object): [string, number][] {
  const out: [string, number][] = [];
  for (const [key, val] of Object.entries(konstansok)) {
    if (typeof val === 'number') out.push([`konstansok.${key}`, val]);
    else if (val && typeof val === 'object' && !Array.isArray(val)) {
      for (const [k2, v2] of Object.entries(val)) if (typeof v2 === 'number') out.push([`konstansok.${key}.${k2}`, v2]);
    }
  }
  return out;
}

/**
 * Build array context from character data (képzettségek, fortélyok, etc.)
 */
export function buildArrayContext(
  képzettségek: Kepzettseg[],
  fortélyok: readonly { id: string; fok: number; kiérdemelt?: boolean }[],
  kepzettsegKpTable: { szint: number; kp: number }[],
  fortelyKpMap?: Map<string, number>,
  harciFortelyNevek?: Set<string>,
  opts?: {
    tsz?: number;
    ingyenesFortelyok?: { id: string; ingyenes_perszint: number; kp_perfok: number }[];
    /** Primer képzettség-id-k (a karakter képzettség `id`-je szerint). */
    primerKepNevek?: Set<string>;
    primerFortNevek?: Set<string>;
    szabadFortelyNevek?: Set<string>;
  },
): ArrayContext {
  const arrays: ArrayContext = new Map();

  arrays.set('képzettségek', képzettségek.map(k => ({ szint: k.szint })));

  // Szabad fortélyok ingyenes kerete: TSz db összesen
  const szabadIngyenesDb = (opts?.szabadFortelyNevek && opts.tsz) ? opts.tsz : 0;
  let szabadCount = 0;

  // Only include fortélyok that cost KP (kp_perfok > 0), using base name lookup
  // Kiérdemelt fortélyok: soha nem kerülnek KP-ba
  // Szabad fortélyok: az első TSz db ingyenes (nem kerül be a KP összegbe)
  const kpFortélyok = fortélyok.filter(f => {
    if (f.kiérdemelt) return false;
    if (!fortelyKpMap) return true;
    const perFok = fortelyKpMap.get(f.id) ?? 6;
    if (perFok <= 0) return false;
    if (opts?.szabadFortelyNevek?.has(f.id) && !f.kiérdemelt && szabadCount < szabadIngyenesDb) {
      szabadCount++;
      return false;
    }
    return true;
  });
  arrays.set('fortélyok', kpFortélyok.map(f => ({ fok: f.fok })));

  // kp_bónusz_fortélyok: fortélyok with negative kp_perfok (they GIVE KP)
  if (fortelyKpMap) {
    const bónusz: Record<string, number | string>[] = [];
    for (const f of fortélyok) {
      const perFok = fortelyKpMap.get(f.id) ?? 6;
      if (perFok < 0) {
        bónusz.push({ bónusz_kp: f.fok * Math.abs(perFok) });
      }
    }
    arrays.set('kp_bónusz_fortélyok', bónusz);
  }

  arrays.set('kp_tábla', kepzettsegKpTable.map(e => ({ szint: e.szint, kp: e.kp })));

  // harci_fortélyok: for max_HM calculation
  if (harciFortelyNevek) {
    const harci = fortélyok.filter(f => harciFortelyNevek.has(f.id));
    arrays.set('harci_fortélyok', harci.map(f => ({ fok: f.fok, is_mesterfegyver: f.id === 'mesterfegyver' ? 1 : 0 })));
  }

  // kiemelt_fortélyok: for kiemelt_kp calculation (ingyenes keret felettiek)
  if (opts?.ingyenesFortelyok && opts.tsz !== undefined) {
    const kiemelt: Record<string, number | string>[] = [];
    for (const d of opts.ingyenesFortelyok) {
      const ingyenesDb = Math.floor((opts.tsz + 1) / d.ingyenes_perszint);
      const felvettDb = fortélyok.filter(f => f.id === d.id && !f.kiérdemelt).reduce((s, f) => s + f.fok, 0);
      const fizetősDb = Math.max(0, felvettDb - ingyenesDb);
      if (fizetősDb > 0) {
        kiemelt.push({ fizetős_kp: fizetősDb * d.kp_perfok });
      }
    }
    arrays.set('kiemelt_fortélyok', kiemelt);
  }

  // primer_képzettségek: for primer költés calculation
  if (opts?.primerKepNevek) {
    const primer = képzettségek.filter(k => opts.primerKepNevek!.has(k.id));
    arrays.set('primer_képzettségek', primer.map(k => ({ szint: k.szint })));
  }

  // primer_fortélyok: for primer költés calculation (fok * kp_perfok)
  if (opts?.primerFortNevek && fortelyKpMap) {
    const primerFort: Record<string, number | string>[] = [];
    for (const f of fortélyok) {
      if (f.kiérdemelt) continue;
      if (opts.primerFortNevek.has(f.id)) {
        const perFok = fortelyKpMap.get(f.id) ?? 6;
        if (perFok > 0) primerFort.push({ kp: f.fok * perFok });
      }
    }
    arrays.set('primer_fortélyok', primerFort);
  }

  return arrays;
}

/**
 * One rules.json rule evaluated with plain scalar inputs (no reactive context) - for callers that need a single
 * formula (manőver pont, páncél lefedettség) instead of a TS copy of it. Every declared input must be given:
 * the formula engine reads a missing variable as 0, which would hide a wrong call.
 */
export function evalRule(rules: readonly Rule[], id: string, inputs: Record<string, number>, konstansok: object = {}): number {
  const rule = rules.find(x => x.id === id);
  if (!rule) throw new Error(`evalRule: unknown rules.json rule "${id}"`);
  inputs = { ...Object.fromEntries(konstansBejegyzések(konstansok)), ...inputs };
  const missing = rule.inputs.filter(i => !(i in inputs));
  if (missing.length) throw new Error(`evalRule("${id}"): missing input(s) ${missing.join(', ')}`);
  return evalFormula(rule.formula, new Map(Object.entries(inputs)), new Map(), new Map(), new Map());
}
