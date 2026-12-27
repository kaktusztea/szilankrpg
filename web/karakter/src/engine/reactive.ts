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
