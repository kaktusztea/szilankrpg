import { describe, it, expect } from 'vitest';
import { keretHibák, tulajdonságPontok } from './szabalyhuseg';
import { loadGameDataSync } from '../../__tests__/load-gamedata';

const data = loadGameDataSync();

describe('keretHibák', () => {
  it('a tesztkarakter a keretein belül van', () => {
    expect(keretHibák(data, data.testKarakter)).toEqual([]);
  });
  it('túlköltés: KP, tulajdonság pont, képzettség szint, CM, HM aszimmetria', () => {
    const k = structuredClone(data.testKarakter);
    k.tsz = 3;
    const hibák = keretHibák(data, k).map(h => h.keret);
    expect(hibák).toContain('KP');
    expect(hibák).toContain('képzettség harcmodor/kardvívás');
    k.tulajdonságok.erő = 7;
    k.CM = 99;
    k.HM_TÉ = 300;
    expect(keretHibák(data, k).map(h => h.keret)).toEqual(expect.arrayContaining(['tulajdonság pont', 'CM', 'HM', 'HM aszimmetria']));
  });
  it('tulajdonság pont keret a rules.json-ból (64 + szint / 2)', () => {
    expect(tulajdonságPontok(data, data.testKarakter.tulajdonságok, 10).keret).toBe(data.konstansok.arányok.tulajdonság_pont_alap + 5);
  });
});
