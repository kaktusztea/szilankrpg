/** Dice rolling - single source of randomness for combat rolls. */

/** A die source: `sides` faces → integer in [1, sides]. Injectable so the headless sim can seed / force rolls. */
export type Kocka = (sides: number) => number;

/** Roll a single die with `sides` faces → integer in [1, sides]. */
export function rollDie(sides: number): number {
  return Math.floor(Math.random() * sides) + 1;
}

/** k20 roll (Kezdeményezés, Támadó dobás). */
export function rollK20(): number {
  return rollDie(20);
}

/** k10 roll (Lövéskitérés, próbák). */
export function rollK10(): number {
  return rollDie(10);
}

/**
 * Előny/Hátrány dobás (md/030_08_01, §37):
 *  - szint > 0 (Előny+N): (N+1) db kocka, a LEGNAGYOBB számít
 *  - szint < 0 (Hátrány-N): (|N|+1) db kocka, a LEGKISEBB számít
 *  - szint == 0: egyetlen kocka (sima dobás)
 */
export interface ProbaDobás { rolls: number[]; eredmény: number }

/** A roll's dice for a breakdown line: ` [7, 12] → 12` (Előny/Hátrány, several dice) or ` (12)` (one die). */
export function kockaBontás(d: ProbaDobás): string {
  return d.rolls.length > 1 ? ` [${d.rolls.join(', ')}] → ${d.eredmény}` : ` (${d.eredmény})`;
}

/**
 * Előny/Hátrány szint → megjelenítendő címke: `Előny+2`, `Hátrány-1`, `''` (sima dobás).
 * Egyetlen hely, ahol ez a formázás el van döntve.
 */
export function előnyHátrányLabel(szint: number): string {
  if (szint > 0) return `Előny+${szint}`;
  if (szint < 0) return `Hátrány${szint}`;
  return '';
}

/** Az Előny/Hátrány szint értelmezési tartománya (a szabály szerint legfeljebb ±2). */
// ponytail: a konstansok.yaml próba.előny_hátrány_max szinkron másolata (a kocka-réteg adat nélkül, szinkron fut);
// az egyezést a dice.konstans.test.ts őrzi.
export const EH_SZINT_MAX = 2;
const EH_SZINT_MIN = -EH_SZINT_MAX;

/** Előny/Hátrány szint a [-2, +2] tartományra szorítva - a kézi `Math.max(-2, Math.min(2, x))` helyett. */
export function clampEHSzint(szint: number): number {
  return Math.max(EH_SZINT_MIN, Math.min(EH_SZINT_MAX, szint));
}

export function rollElőnyHátrányDie(szint: number, sides: number, kocka: Kocka = rollDie): ProbaDobás {
  const count = Math.abs(szint) + 1;
  const rolls = Array.from({ length: count }, () => kocka(sides));
  const eredmény = szint < 0 ? Math.min(...rolls) : Math.max(...rolls);
  return { rolls, eredmény };
}

/** Előny/Hátrány k20-szal (Támadó dobás, Sebzésdobás). */
export function rollElőnyHátrányK20(szint: number): ProbaDobás {
  return rollElőnyHátrányDie(szint, 20);
}

/**
 * k20P: a k20 páros/páratlan része (harcszimulacio.spec.md §4, §13.1 - 2026-09-26 döntés).
 * `10`/`20` → 2, egyébként páratlan → 0, páros → 1. A sikertelen támadás VÉ csökkentésének
 * kockatagja - mindig a már eldobott támadó k20-ból jön (közös kocka), nincs külön dobás.
 */
export function k20P(r: number): number {
  if (r === 10 || r === 20) return 2;
  return r % 2 === 1 ? 0 : 1;
}
