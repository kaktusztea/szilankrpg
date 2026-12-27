import type { Session } from './types';
import type { Context, StringContext } from './reactive';

interface FeltételEvaluator {
  getFeltételÉrték(forrás: string): number | boolean | string | undefined;
  feltételTeljesül(feltétel: unknown): boolean;
}

/** Booleans compare as 0 / 1. */
const számként = (x: unknown): unknown => (typeof x === 'boolean' ? Number(x) : x);

const ÖSSZEVETÉS: Partial<Record<string, (x: unknown, y: unknown) => boolean>> = {
  '==': (x, y) => x === y,
  '!=': (x, y) => x !== y,
  '>=': (x, y) => (x as number) >= (y as number),
  '<=': (x, y) => (x as number) <= (y as number),
  '>': (x, y) => (x as number) > (y as number),
  '<': (x, y) => (x as number) < (y as number),
};

/**
 * Creates a reusable feltétel evaluator from the given context components.
 * Pure factory - no side effects, no hooks.
 */
export function createFeltételEvaluator(
  aktívFeltételek: Set<string>,
  session: Session,
  computed: Map<string, number>,
  ctx: Context,
  stringCtx: StringContext,
): FeltételEvaluator {

  function getFeltételÉrték(forrás: string): number | boolean | string | undefined {
    if (aktívFeltételek.has(forrás)) return true;
    if (forrás in session) return session[forrás as keyof Session] as number | boolean;
    if (computed.has(forrás)) return computed.get(forrás)!;
    if (ctx.has(forrás)) return ctx.get(forrás)!;
    if (stringCtx.has(forrás)) return stringCtx.get(forrás)!;
    if (forrás.includes(':')) return false;
    return undefined;
  }

  function feltételTeljesül(feltétel: unknown): boolean {
    if (!feltétel || feltétel === '') return true;
    if (typeof feltétel === 'string') return aktívFeltételek.has(feltétel);
    if (Array.isArray(feltétel)) {
      return feltétel.every((pred: { forrás: string; operátor: string; érték: unknown }) => {
        const val = getFeltételÉrték(pred.forrás);
        if (val === undefined) return false;
        return ÖSSZEVETÉS[pred.operátor]?.(számként(val), számként(pred.érték)) ?? false;
      });
    }
    return false;
  }

  return { getFeltételÉrték, feltételTeljesül };
}
