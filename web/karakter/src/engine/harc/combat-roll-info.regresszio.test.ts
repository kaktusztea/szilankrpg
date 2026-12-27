/**
 * Regressziós háló a harci dobás-hatásokra (collectDobásInfo / collectCéDobásInfo): karakter × session-variáns
 * (minden taktika fokonként, minden helyzet, minden státusz-fok picker-formátumban). A snapshot a közös
 * effekt-gyűjtőre váltás ELŐTT készült (2026-10-18), a régi kézi gyűjtéssel.
 */
import { describe, it, expect } from 'vitest';
import { loadGameDataSync } from '../../__tests__/load-gamedata';
import { regressziósKarakterek, taktikaVariánsok } from '../../__tests__/karakter-variansok';
import { collectDobásInfo, collectCéDobásInfo } from './combat-roll-info';
import type { Session } from '../types';

const data = loadGameDataSync();

function sessionVariánsok(base: Session): [string, Session][] {
  const üres = { ...base, aktív_taktikák: [], aktív_helyzetek: [], aktív_státuszok: [] };
  const ki: [string, Session][] = [['alap', base], ['üres', üres]];
  ki.push(...taktikaVariánsok(data, üres));
  for (const h of data.harciHelyzetek) ki.push([`helyzet ${h.név}`, { ...üres, aktív_helyzetek: [h.név] }]);
  for (const s of data.statuszok) for (const f of s.fokok) {
    // Kulcs: a megjelenítési név (stabil snapshot), a session-bejegyzés az id (engine/statusz.ts). Tulajdonság- /
    // képzettség-forrású alkategóriánál elég egy (harci dobásra nem hatnak).
    const alk = s.alkategória_forrás ? (s.alkategóriák ?? []).slice(0, 1) : s.alkategóriák ?? [];
    const párok = alk.length ? alk.map(a => [`${s.név}: ${a} (${f.fok})`, `${s.id}: ${a} (${f.fok})`]) : [[`${s.név} (${f.fok})`, `${s.id} (${f.fok})`]];
    for (const [n, kulcs] of párok) ki.push([`státusz ${n}`, { ...üres, aktív_státuszok: [kulcs] }]);
  }
  ki.push(['kombó', { ...üres, aktív_taktikák: [{ név: 'Roham' }, { név: 'Visszafogott' }], aktív_helyzetek: ['Orvtámadás'], aktív_státuszok: ['félelem (1)'] } as Session]);
  return ki;
}

describe('harci dobás-hatások regressziós snapshot', () => {
  for (const [címke, k] of regressziósKarakterek(data)) {
    it(címke, () => {
      const ki: Record<string, unknown> = {};
      for (const [sc, session] of sessionVariánsok(k.session)) {
        const kk = { ...k, session };
        const d = collectDobásInfo(session, kk, data);
        const c = collectCéDobásInfo(session, kk, data);
        const nemÜres = Object.values(d).some(v => v.length) || c.céHatások.length || c.céMegjegyzések.length;
        if (nemÜres) ki[sc] = { d, c };
      }
      expect(ki).toMatchSnapshot();
    });
  }
});
