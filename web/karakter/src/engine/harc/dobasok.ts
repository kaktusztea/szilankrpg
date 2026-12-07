import { rollDie, rollElőnyHátrányDie, type Kocka, type ProbaDobás } from '../dice';

/**
 * The combat rolls: one source for the popups and the headless sim, so the die, the number of dice (Előny / Hátrány)
 * and their order match. components/ may not roll dice directly (eslint.config.js); the sim passes its seeded `kocka`.
 */

/** KÉ dobás (md/065): k20 Előny / Hátrány. */
export const kéDobás = (szint: number, kocka: Kocka = rollDie): ProbaDobás => rollElőnyHátrányDie(szint, 20, kocka);

/** Támadó dobás (md/065): k20 Előny / Hátrány. */
export const támadóDobás = (szint: number, kocka: Kocka = rollDie): ProbaDobás => rollElőnyHátrányDie(szint, 20, kocka);

/** Célzó dobás (md/072): k20 Előny / Hátrány. */
export const céDobás = (szint: number, kocka: Kocka = rollDie): ProbaDobás => rollElőnyHátrányDie(szint, 20, kocka);

/** Sebzésdobás (md/065, md/077): k20 Előny / Hátrány. */
export const sebzésDobás = (szint: number, kocka: Kocka = rollDie): ProbaDobás => rollElőnyHátrányDie(szint, 20, kocka);

/** Manőver fázis-dobás (md/066_04): Végrehajtás `konstansok.manőver.végrehajtás_kocka`, Ellenpróba `ellenpróba_kocka`. */
export const manőverDobás = (szint: number, oldalak: number, kocka: Kocka = rollDie): ProbaDobás =>
  rollElőnyHátrányDie(szint, oldalak, kocka);

/** Lövéskitérés (md/073): Akrobatika + Gyorsaság + k10, Előny / Hátrány nélkül. */
export const lövéskitérésDobás = (kocka: Kocka = rollDie): number => kocka(10);
