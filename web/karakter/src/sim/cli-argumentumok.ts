import { SimHiba } from './kocka';

/** Command line of the headless sim (sim/cli.ts). */

const ÉRTÉKES = [
  '--data', '--naplo', '--lepes', '--harcos', '--strategia', '--max-kor', '--haldoklas-kor', '--n', '--seed-tol', '--naplo-seed',
  '--ki', '--szabaly', '--top', '--n-donto', '--jelolt', '--n-vegso',
] as const;
const KAPCSOLÓK = ['--tiszta', '--szigoru'] as const;
type Értékes = typeof ÉRTÉKES[number];
type Kapcsoló = typeof KAPCSOLÓK[number];

/** The options that take a value, as given. */
export type Opciók = Partial<Record<Értékes, string>>;

interface Argumentumok { helyek: string[]; érték: Opciók; kapcsoló: Set<Kapcsoló> }

/** Splits the command line: positional files, `--option value` pairs, switches. */
export function argumentumok(argv: string[]): Argumentumok {
  const helyek: string[] = [];
  const érték: Opciók = {};
  const kapcsoló: Argumentumok['kapcsoló'] = new Set();
  const sor = [...argv];
  while (sor.length) {
    const arg = sor.shift()!;
    if (KAPCSOLÓK.includes(arg as Kapcsoló)) kapcsoló.add(arg as Kapcsoló);
    else if (!ÉRTÉKES.includes(arg as Értékes)) helyek.push(arg);
    else if (sor[0] === undefined || sor[0].startsWith('--')) throw new SimHiba(`${arg}: érték hiányzik`);
    else érték[arg as Értékes] = sor.shift()!;
  }
  return { helyek, érték, kapcsoló };
}

export const számOpció = (x: string | undefined): number | undefined => (x ? Number(x) : undefined);

export function nemNegatívEgész(o: Opciók, név: Értékes, alap: number): number {
  const v = o[név] === undefined ? alap : Number(o[név]);
  if (!Number.isInteger(v) || v < 0) throw new SimHiba(`${név}: nem negatív egész`);
  return v;
}
