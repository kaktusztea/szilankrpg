import { describe, it, expect } from 'vitest';
import { loadGameDataSync } from '../../../__tests__/load-gamedata';
import type { Session } from '../../types';
import { szitModKezdőÁllapot, szitTáblákMódszerint } from '.';

const data = loadGameDataSync();
const párok = Object.values(data.fegyverExtrák).flatMap(def =>
  (def.hatás ?? []).filter(h => h.feltétel?.startsWith('manőver:')).map(h => ({ def, manőver: h.feltétel!.slice('manőver:'.length) })));

/** Every manőver-bound weapon extra must be pre-selected among the Ellenpróba modifiers when the weapon in hand carries it. */
describe('manőverhez kötött fegyver-extra: a sora előre bekapcsolt az Ellenpróbánál', () => {
  it('van ilyen extra', () => expect(párok.length).toBeGreaterThan(0));

  it.each(párok.map(p => [p.def.id, p.manőver, p] as const))('%s - %s', (_id, _m, { def, manőver }) => {
    // Synthetic weapon with only this extra (some extras have no shared carrier)
    const d = { ...data, fegyverek: [{ ...data.fegyverek[0], név: 'Teszt', extrák: [{ id: def.id, név: def.név }] }] };
    const fortélyok = (def.feltétel ?? []).filter(f => f.típus === 'fortély').map(f => ({ id: String(f.név), fok: Number(f.érték ?? 1) }));
    const session = { ...data.testKarakter.session, aktív_fegyver: 'f0', aktív_taktikák: [], aktív_helyzetek: [], fegyverfogás: 'egyfegyveres' } as Session;
    const k = { ...data.testKarakter, fegyverek: [{ ...data.testKarakter.fegyverek[0], id: 'f0', alap: 'Teszt' }], session };
    const mdef = data.manoverek.find(m => m.id === manőver)!;
    const bekapcsolt = (fort: typeof fortélyok) => {
      const táblák = szitTáblákMódszerint(mdef.helyzetfüggő_módosítók, def.állapot ?? 'aktív', d, mdef.típus === 'belharcos');
      const { single } = szitModKezdőÁllapot(táblák, { ...k, fortélyok: fort } as typeof data.testKarakter, session, d);
      return táblák.some(t => t.sorok[single[t.kategória]]?.feltétel === `fegyver_extra:${def.id}`);
    };
    expect(bekapcsolt(fortélyok)).toBe(true);
    // The Manőverfókusz fortély is the activator: without it the bonus stays off
    if (fortélyok.length > 0) expect(bekapcsolt([])).toBe(false);
  });
});
