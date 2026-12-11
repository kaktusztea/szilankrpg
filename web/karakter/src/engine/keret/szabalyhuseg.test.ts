import { describe, it, expect } from 'vitest';
import { keretHibaSzöveg, keretHibák, tulajdonságPontok } from './szabalyhuseg';
import { loadGameDataSync } from '../../__tests__/load-gamedata';

const data = loadGameDataSync();

describe('keretHibák', () => {
  it('a tesztkarakter: csak a webappban is jelzett Kétkezes harc hiány (Harcmodor 8 < 9) - a többi kereten belül', () => {
    expect(keretHibák(data, data.testKarakter)).toEqual([{ keret: 'fortély Kétkezes harc', hiány: 'Harcmodor (nagyobb fegyver) ≥ 9' }]);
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
  it('fortély: felvételi követelmény, tiltó fortély, max fok (a Fortélyok fül sor-jelzésével azonos szöveg)', () => {
    const k = structuredClone(data.testKarakter);
    k.képzettségek = k.képzettségek.filter(x => x.id !== 'mászás');
    k.fortélyok = [...k.fortélyok, { id: 'biztos_kezű_mászó', elem: '', fok: 1 }, { id: 'analfabéta', elem: '', fok: 1 }, { id: 'jogismeret', elem: '', fok: 1 }];
    k.fortélyok = k.fortélyok.map(f => (f.id === 'kaszabolás' ? { ...f, fok: 9 } : f));
    const h = keretHibák(data, k);
    expect(h.find(x => x.keret === 'fortély Biztos kezű mászó')?.hiány).toMatch(/Mászás ≥ 6/);
    expect(h.find(x => x.keret === 'fortély Jogismeret')?.hiány).toMatch(/Nem lehet: Analfabéta/);
    expect(h.find(x => x.keret === 'fortély Kaszabolás fok')).toMatchObject({ érték: 9 });
    expect(keretHibaSzöveg({ keret: 'fortély X', hiány: 'Y ≥ 1' })).toBe('fortély X: Y ≥ 1');
  });
  it('Kultúrkör: az ingyenes kvóta (floor((TSz+1)/2)) feletti nem kiérdemelt példány hiba, a kiérdemelt nem', () => {
    const k = structuredClone(data.testKarakter);
    k.tsz = 3;
    const kk = (elem: string, kiérdemelt = false) => ({ id: 'kultúrkör', elem, fok: 1, kiérdemelt });
    k.fortélyok = [...k.fortélyok.filter(f => f.id !== 'kultúrkör'), kk('a'), kk('b'), kk('c', true)];
    expect(keretHibák(data, k).find(x => x.keret === 'Kultúrkör ingyenes keret')).toBeUndefined();
    k.fortélyok.push(kk('d'));
    expect(keretHibák(data, k).find(x => x.keret === 'Kultúrkör ingyenes keret')).toMatchObject({ érték: 3, határ: 2 });
  });
  it('tulajdonság pont keret a rules.json-ból (64 + szint / 2)', () => {
    expect(tulajdonságPontok(data, data.testKarakter.tulajdonságok, 10).keret).toBe(data.konstansok.arányok.tulajdonság_pont_alap + 5);
  });
});
