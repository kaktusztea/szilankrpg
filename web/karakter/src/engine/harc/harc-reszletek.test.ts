import { describe, it, expect } from 'vitest';
import { loadGameDataSync, loadTestKarakter } from '../../__tests__/load-gamedata';
import type { Karakter, Session } from '../types';
import { harcFejlécÉrtékek } from './harc-fejlec-calc';
import { harcRészletek, type HarcértékBontás } from './harc-reszletek';

const data = loadGameDataSync();
const FEGYVEREK = ['Kard, lovag', 'Tőr', 'Kard, másfélkezes', 'Kard, kétkezes', 'Hárító: Köpeny'];

/** A fighter with every breakdown item in play: Mesterfegyver, Kétkezes harc, Természetes fegyver, shield, Idea ≠ default. */
const alap = loadTestKarakter(2);
const harcos: Karakter = {
  ...alap,
  fortélyok: [
    ...alap.fortélyok.filter(f => !['mesterfegyver', 'kétkezes_harc', 'természetes_fegyver'].includes(f.id)),
    { id: 'mesterfegyver', fok: 3, elem: 'Kard, lovag' }, { id: 'mesterfegyver', fok: 1, elem: 'Tőr' }, { id: 'kétkezes_harc', fok: 3, elem: '' },
  ],
  fegyverek: FEGYVEREK.map((név, i) => ({ id: `f${i}`, alap: név, név: '', anyag: 'acél', idea: i % 3 })),
  pajzs: { ...alap.pajzs, méret: 'közepes' },
};

const összeg = (b: HarcértékBontás): number => [...b.alap, ...b.módosítók].reduce((s, t) => s + t.érték, 0);
const részletek = (k: Karakter, p: Partial<Session>) => {
  const session = { ...k.session, aktív_taktikák: [], aktív_helyzetek: [], aktív_státuszok: [], aktív_fegyver_bal: '', fegyverfogás: 'egyfegyveres', ...p } as Session;
  const fejléc = harcFejlécÉrtékek(data, k, session);
  return { fejléc, r: harcRészletek(fejléc, k, session, data) };
};

describe('harcRészletek: a tételek összege = a fejlécben kiírt érték', () => {
  const helyzetek = [[], ...data.harciHelyzetek.map(h => [h.név]), ['Belharci helyzet', 'Gyengébb kéz']];
  const fogások: Partial<Session>[] = [
    ...['puszta_kéz', 'pajzs', 'f0', 'f1', 'f2', 'f3'].map(aktív_fegyver => ({ aktív_fegyver })),
    { fegyverfogás: 'fegyver_pajzs', aktív_fegyver: 'f0' },
    { fegyverfogás: 'fegyver_hárító', aktív_fegyver: 'f0', aktív_fegyver_bal: 'f4' },
    { fegyverfogás: 'kétkezes', aktív_fegyver: 'f0', aktív_fegyver_bal: 'f1' },
    { fegyverfogás: 'kétkezes', aktív_fegyver: 'f1', aktív_fegyver_bal: 'f0' },
    { fegyverfogás: 'kétkezes', aktív_fegyver: 'f2', aktív_fegyver_bal: 'f1' },
  ];
  const karakterek = { harcos, 'természetes fegyverrel': { ...harcos, fortélyok: [...harcos.fortélyok, { id: 'természetes_fegyver', fok: 1, elem: '' }] }, mágus: loadTestKarakter(3) };

  it.each(Object.entries(karakterek))('%s: minden fogás × harci helyzet, taktikával és nélküle', (_, k) => {
    let vizsgált = 0;
    for (const fogás of fogások) for (const aktív_helyzetek of helyzetek) for (const aktív_taktikák of [[], [{ név: 'Támadó', fok: 3 }], [{ név: 'Roham' }]]) {
      const { fejléc, r } = részletek(k, { ...fogás, aktív_helyzetek, aktív_taktikák, vé_csökkenés: 5 });
      if (!r) continue;
      vizsgált++;
      const hol = JSON.stringify([fogás, aktív_helyzetek, aktív_taktikák]);
      expect([hol, r.TÉ.végső, r.VÉ.végső, r.SP.végső]).toEqual([hol, fejléc.aktívTÉ, fejléc.aktívVÉ, fejléc.aktívSP]);
      expect([hol, összeg(r.TÉ), Math.max(0, összeg(r.VÉ)), összeg(r.SP), Math.max(0, összeg(r.harckeret)), összeg(r.fegyverhossz)])
        .toEqual([hol, r.TÉ.végső, r.VÉ.végső, r.SP.végső, r.harckeret.végső, r.fegyverhossz.végső]);
    }
    expect(vizsgált).toBeGreaterThan(300);
  });
});

describe('harcRészletek: korábban hibás esetek', () => {
  it('kétkezes harc + Gyengébb kéz: a bal kéz fegyverének SP-je, nem a páré', () => {
    const p: Partial<Session> = { fegyverfogás: 'kétkezes', aktív_fegyver: 'f0', aktív_fegyver_bal: 'f1' };
    const alapból = részletek(harcos, p);
    const { fejléc, r } = részletek(harcos, { ...p, aktív_helyzetek: ['Gyengébb kéz'] });
    expect(r!.SP.végső).toBe(fejléc.aktívSP);
    expect(r!.SP.végső).not.toBe(alapból.r!.SP.végső);
    expect(r!.SP.módosítók.map(t => t.név)).toContain('MF');  // one weapon's own, not MF(Kard) + MF(Tőr)
  });
  it('Puszta kéz Belharcban: a fegyvertelen büntetés nélküli alap SP jelenik meg', () => {
    const { r } = részletek({ ...harcos, fortélyok: [] }, { aktív_fegyver: 'puszta_kéz', aktív_helyzetek: ['Belharci helyzet'] });
    expect(r!.SP.alap[0]).toEqual({ név: 'Fegyver', érték: 0 });
  });
  it('Erőlimit csak akkor, ha tényleg vágja az Erőbónuszt', () => {
    expect(részletek({ ...harcos, tulajdonságok: { ...harcos.tulajdonságok, erő: -5 } }, { aktív_fegyver: 'f1' }).r!.erőlimit).toBeNull();
  });
});
