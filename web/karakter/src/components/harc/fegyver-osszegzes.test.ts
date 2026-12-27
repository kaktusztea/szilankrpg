import { describe, it, expect } from 'vitest';
import { fegyverÖsszegzés, kapcsolóRövidNév } from './fegyver-osszegzes';
import { buildFegyverOpciók } from '../../engine/harc/fegyver-helpers';
import { loadGameDataSync } from '../../__tests__/load-gamedata';
import type { Karakter, Session } from '../../engine/types';

const data = loadGameDataSync();
const alap = data.testKarakter;
function összegzés(patch: Partial<Session>, karakter: Karakter = alap) {
  const session: Session = { ...karakter.session, aktív_fegyver: 'kard_lovag_1', aktív_fegyver_bal: '', fegyverfogás: 'egyfegyveres', aktív_helyzetek: [], ...patch };
  return fegyverÖsszegzés(data, karakter, session, buildFegyverOpciók(karakter, data));
}

describe('fegyverÖsszegzés (összecsukott fegyver-sáv)', () => {
  it('mi van a két kézben', () => {
    expect(összegzés({}).fegyverek).toBe('Hajnalpenge');
    expect(összegzés({ fegyverfogás: 'kétkezes', aktív_fegyver_bal: 'tőr_1' }).fegyverek).toBe('Hajnalpenge + Tőr');
    expect(összegzés({ fegyverfogás: 'fegyver_pajzs' }).fegyverek).toBe('Hajnalpenge + Közepes Pajzs');
    expect(összegzés({ aktív_fegyver: 'puszta_kéz' }).fegyverek).toBe('Puszta kéz');
  });
  it('a részletekben csak az alapállapottól eltérő fogás és viszony, a viselt páncél és a megtanult kapcsoló', () => {
    expect(összegzés({ aktív_páncél: true }).részlet).toBe('Páncél: Igen');
    expect(összegzés({ aktív_páncél: false, fegyverfogás: 'fegyver_pajzs', aktív_helyzetek: ['Fegyverhátrány'] }).részlet)
      .toMatch(/^.+ · .*hátrány.* · Páncél: Nem$/i);
    const akrobata = { ...alap, páncél: { ...alap.páncél, alap: '' }, fortélyok: [{ id: 'harci_akrobatika', elem: '', fok: 1 }] };
    expect(összegzés({ harci_akrobatika: true }, akrobata).részlet).toBe('H. akrobatika: Igen');
  });
  it('kapcsolóRövidNév: csak a hosszú nevet rövidíti', () => {
    expect([kapcsolóRövidNév('Harci akrobatika'), kapcsolóRövidNév('Harci láz')]).toEqual(['H. akrobatika', 'Harci láz']);
  });
});
