import { readFileSync } from 'fs';
import { resolve } from 'path';
import type { GameData } from '../engine/data-loader';
import { betöltGameDataSync } from '../engine/game-data-fajlok';

/** GameData from the generated table JSONs on disk (Node: headless sim, vitest). `dataRoot` = the repo `data/` folder. */
export function loadGameDataSync(dataRoot: string): GameData {
  return betöltGameDataSync(p => JSON.parse(readFileSync(resolve(dataRoot, p), 'utf-8')));
}
