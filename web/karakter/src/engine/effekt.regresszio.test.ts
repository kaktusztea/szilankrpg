/**
 * Regressziós háló a fortély- és taktika-módosítókra (§42 3. fázis): a calcFortelyMods / calcTaktikaMods
 * eredménye karakter × session-variánsonként, snapshotként rögzítve. A snapshot a régi (kézi) implementációval
 * készült, a közös effekt-gyűjtőre váltás után is egyeznie kell (2026-10-16).
 */
import { describe, it, expect } from 'vitest';
import { loadGameDataSync } from '../__tests__/load-gamedata';
import { regressziósKarakterek, taktikaVariánsok } from '../__tests__/karakter-variansok';
import { calcHarcComputed } from './harc/harc-computed';
import type { Session } from './types';

const data = loadGameDataSync();

function sessionVariánsok(base: Session): [string, Session][] {
  const ki: [string, Session][] = [['alap', base], ['üres', { ...base, aktív_taktikák: [], aktív_helyzetek: [] }]];
  ki.push(...taktikaVariánsok(data, base));
  for (const h of data.harciHelyzetek) ki.push([`helyzet ${h.név}`, { ...base, aktív_taktikák: [], aktív_helyzetek: [h.név] }]);
  ki.push(['±12 plafon', { ...base, aktív_taktikák: [{ név: 'Teljes Védekezés' }, { név: 'Védő', fok: 6 }] } as Session]);
  return ki;
}

// A fogyasztók által ténylegesen olvasott kulcsok (a régi calcFortelyMods minden flat célt - pl. képzettségpróba,
// manőver:*, MGT_TÉ_büntetés - is beleírt, de azokat semmi nem olvasta).
const OLVASOTT = new Set(['KÉ', 'TÉ', 'VÉ', 'SP', 'CÉ', 'harckeret', 'SFÉ', 'fegyverhossz', 'SP_erőbónusz_arány']);
const nemNulla = (r: Record<string, number>) => Object.fromEntries(Object.entries(r).filter(([k, v]) => v !== 0 && OLVASOTT.has(k)));

describe('fortély- és taktika-módosítók regressziós snapshot', () => {
  for (const [címke, k] of regressziósKarakterek(data)) {
    it(címke, () => {
      const ki: Record<string, unknown> = {};
      for (const [sc, session] of sessionVariánsok(k.session)) {
        const hc = calcHarcComputed(data, { ...k, session }, session);
        const f = nemNulla(hc.fortelyMods), t = nemNulla(hc.taktikaMods);
        if (Object.keys(f).length || Object.keys(t).length) ki[sc] = { f, t };
      }
      expect(ki).toMatchSnapshot();
    });
  }
});
