import { it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import { betöltGameData } from './game-data-fajlok';
import { loadGameDataSync } from '../__tests__/load-gamedata';

/** The browser loads asynchronously, Node synchronously: both must give the same GameData. */
it('betöltGameData: a böngésző és a Node betöltője ugyanazt adja', async () => {
  const olvas = async (út: string) => JSON.parse(readFileSync(resolve(__dirname, '../../../../data', út), 'utf-8')) as unknown;
  expect(await betöltGameData(olvas)).toEqual(loadGameDataSync());
});

it('egy hiányzó tábla hibája továbbmegy a hívóhoz', async () => {
  await expect(betöltGameData(út => Promise.reject(new Error(út)))).rejects.toThrow(/\.json$/);
});
