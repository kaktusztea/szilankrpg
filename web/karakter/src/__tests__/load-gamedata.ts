/** Test-only GameData loader: the Node loader of the headless sim, pointed at the repo `data/` folder. */
import { resolve } from 'path';
import type { GameData } from '../engine/data-loader';
import { loadGameDataSync as betölt } from '../sim/load-gamedata';

export function loadGameDataSync(): GameData {
  return betölt(resolve(__dirname, '../../../../data'));
}
