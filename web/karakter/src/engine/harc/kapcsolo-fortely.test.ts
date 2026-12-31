import { describe, it, expect } from 'vitest';
import { kapcsolóAkadályok } from './kapcsolo-fortely';
import { fortélyDef } from '../lookup';
import { loadGameDataSync } from '../../__tests__/load-gamedata';
import { validKarakter } from '../../__tests__/karakter-fixture';
import type { Karakter, Session } from '../types';

/** Harci akrobatika 1. fok: Akrobatika 6, Hajlékonyvért, MGT legfeljebb 5, össz fegyverméret legfeljebb 3 (kivéve két kézzel: hosszú bot, lándzsa). */
describe('kapcsolóAkadályok: Harci akrobatika', () => {
  const data = loadGameDataSync();
  const fortély = fortélyDef(data, 'harci_akrobatika')!;
  function akadályok(patch: Partial<Karakter> = {}, session: Partial<Session> = {}, páncélMGT = 0) {
    const alap = validKarakter({
      fortélyok: [{ id: 'harci_akrobatika', fok: 1, elem: '' }], képzettségek: [{ id: 'akrobatika', elem: '', szint: 6 }],
      fegyverek: ['Kard, lovag', 'Tőr'].map((név, i) => ({ id: `f${i}`, alap: név })) as Karakter['fegyverek'], ...patch,
    });
    const karakter = { ...alap, session: { ...alap.session, aktív_fegyver: 'f0', ...session } };
    return kapcsolóAkadályok(fortély, { karakter, session: karakter.session, data, páncélMGT });
  }
  const vért = (alap: string) => ({ páncél: { alap } as Karakter['páncél'] });
  const fegyver = (alap: string) => ({ fegyverek: [{ id: 'f0', alap }, { id: 'f1', alap: 'Tőr' }] as Karakter['fegyverek'] });

  it('minden követelmény teljesül, vagy nincs megtanulva: nincs akadály', () => {
    expect(akadályok()).toEqual([]);
    expect(akadályok({ fortélyok: [], képzettségek: [] })).toEqual([]);
  });
  it('egyenként: merevvért, MGT, fegyverméret, képzettség', () => {
    expect(akadályok(vért('lemez'))).toEqual(['Páncél: nem-merev (Hajlékony) vért']);
    expect(akadályok(vért('lánc/sodrony'))).toEqual([]);   // only its MGT can forbid it
    expect([5, 6].map(mgt => akadályok({}, {}, mgt))).toEqual([[], ['max effektív MGT: 5']]);
    expect(akadályok({}, { fegyverfogás: 'kétkezes', aktív_fegyver_bal: 'f1' })).toEqual(['max össz fegyverméret: 3 (most 4)']);
    expect(akadályok({ képzettségek: [{ id: 'akrobatika', elem: '', szint: 5 }] })).toEqual(['Akrobatika képzettség: >=6']);
  });
  it('hosszú bot és lándzsa: két kézzel szabad, pajzs mellett és más szálfegyverrel nem', () => {
    expect(['Bot, hosszú', 'Lándzsa, átlagos', 'Lándzsa, keskeny hegyű', 'Lándzsa, széles hegyű'].flatMap(név => akadályok(fegyver(név)))).toEqual([]);
    expect(akadályok(fegyver('Alabárd'))).toEqual(['max össz fegyverméret: 3 (most 9)']);
    const pajzzsal = { ...fegyver('Lándzsa, átlagos'), pajzs: { méret: 'kicsi' } as Karakter['pajzs'] };
    expect(akadályok(pajzzsal, { fegyverfogás: 'fegyver_pajzs' })).toEqual(['max össz fegyverméret: 3 (most 9)']);
  });
  it('levett páncél nem akadály', () => expect(akadályok(vért('lemez'), { aktív_páncél: false }, 9)).toEqual([]));
});
