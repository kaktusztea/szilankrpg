/** Test-only GameData loader: the Node loader of the headless sim, pointed at the repo `data/` folder. */
import { readFileSync } from 'fs';
import { resolve } from 'path';
import type { GameData } from '../engine/data-loader';
import type { Karakter } from '../engine/types';
import { loadGameDataSync as betölt } from '../sim/load-gamedata';

const DATA_ROOT = resolve(__dirname, '../../../../data');

export function loadGameDataSync(): GameData {
  return betölt(DATA_ROOT);
}

/** A fresh copy of a sample character: 2 = fighter (TSz 10, Dzsenn), 3 = mage (TSz 11, Amund). */
export function loadTestKarakter(szám: 2 | 3): Karakter {
  return JSON.parse(readFileSync(resolve(DATA_ROOT, `karakter/test_karakter${szám}.json`), 'utf-8'));
}
