import { betöltGameData } from './game-data-fajlok';
import type { GameData } from './data-types';
export type { KepzettsegDef, KiterjesztesEntry, FortelyFokSummary, FortelySummary, ExtraHatás, GameData } from './data-types';

import { APP_VERSION } from '../version';

const BASE = import.meta.env.BASE_URL + 'data/';

async function fetchJson(path: string): Promise<unknown> {
  // Cache-busting: a build verzió az URL-ben → deploy után sosem jön régi tábla a
  // böngésző cache-éből (GitHub Pages max-age=600-at ad, headert nem tudunk állítani).
  const res = await fetch(`${BASE}${path}?v=${APP_VERSION}`);
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
  return res.json();
}

export function loadGameData(): Promise<GameData> {
  return betöltGameData(fetchJson);
}
