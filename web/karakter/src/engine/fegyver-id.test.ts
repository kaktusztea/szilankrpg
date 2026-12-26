import { describe, it, expect } from 'vitest';
import { loadGameDataSync } from '../__tests__/load-gamedata';
import { alapSession, fegyverFelvéve, fegyverHivatkozásHiba, fegyverIdHiba, újFegyverId } from './fegyver-id';
import { buildFegyverOpciók } from './harc/fegyver-helpers';
import { kézSzinkron } from './taktika/helyzet-helpers';
import type { Karakter, Session } from './types';

const data = loadGameDataSync();
/** test_karakter2: Kard, lovag + Tőr. */
const alap = data.testKarakter;
const kar = (s: Partial<Session>, törölt?: string): Karakter => ({
  ...alap, fegyverek: alap.fegyverek.filter(f => f.id !== törölt), session: { ...alap.session, ...s },
});
const új = (név: string) => ({ alap: név, név: '', anyag: 'acél', idea: 0 });

describe('fegyver-példány id', () => {
  it('olvasható id, az első szabad sorszámmal', () => {
    expect(újFegyverId('Kard, lovag', [])).toBe('kard_lovag_1');
    expect(újFegyverId('Hárító: Tonfa', [])).toBe('hárító_tonfa_1');
    expect(újFegyverId('Tőr', [{ id: 'tőr_1' }, { id: 'tőr_3' }])).toBe('tőr_2');
  });
  it('az első felvett fegyver kézbe kerül, a következő nem', () => {
    const egy = fegyverFelvéve({ ...alap, fegyverek: [], session: { ...alap.session, aktív_fegyver: 'puszta_kéz' } }, új('Tőr'));
    expect(egy.session.aktív_fegyver).toBe('tőr_1');
    const két = fegyverFelvéve(egy, új('Tőr'));
    expect([két.fegyverek.map(f => f.id), két.session.aktív_fegyver]).toEqual([['tőr_1', 'tőr_2'], 'tőr_1']);
  });
  it('hárítófegyver nem kerül az ügyesebb kézbe (első fegyver, új session, régi mentés)', () => {
    const h = fegyverFelvéve({ ...alap, fegyverek: [], session: { ...alap.session, aktív_fegyver: 'puszta_kéz' } }, új('Hárító: Tonfa'));
    expect(h.session.aktív_fegyver).toBe('puszta_kéz');
    const kettő = fegyverFelvéve(h, új('Tőr'));
    expect(kettő.session.aktív_fegyver).toBe('tőr_1');
    expect([alapSession(h.fegyverek).aktív_fegyver, alapSession(kettő.fegyverek).aktív_fegyver]).toEqual(['puszta_kéz', 'tőr_1']);
    expect(kézSzinkron({ ...kettő, session: { ...kettő.session, aktív_fegyver: 'hárító_tonfa_1' } }).aktív_fegyver).toBe('puszta_kéz');
    const bal = { ...kettő, session: { ...kettő.session, aktív_fegyver_bal: 'hárító_tonfa_1', fegyverfogás: 'fegyver_hárító' as const } };
    expect(kézSzinkron(bal)).toBe(bal.session);
    expect(buildFegyverOpciók(kettő, data).map(o => o.disabled)).toEqual([undefined, 'csak a gyengébb kézben', undefined, ...(kettő.pajzs?.méret ? [undefined] : [])]);
  });
  it('hiányzó / ismétlődő id és nem létező hivatkozás: hiba', () => {
    expect(fegyverIdHiba(alap)).toBeNull();
    expect(fegyverIdHiba({ ...alap, fegyverek: [alap.fegyverek[0], alap.fegyverek[0]] })).toMatch(/ismétlődő/);
    expect(fegyverIdHiba({ ...alap, távfegyverek: [{ alap: 'Rövid íj', idea: 0 } as never] })).toMatch(/hiányzó/);
    expect(fegyverHivatkozásHiba(kar({ aktív_fegyver: 'pajzs' }), 'aktív_fegyver')).toBeNull();
    expect(fegyverHivatkozásHiba(kar({ aktív_fegyver: 'tör_1' }), 'aktív_fegyver')).toMatch(/kard_lovag_1, tőr_1/);
    expect(fegyverHivatkozásHiba(kar({ aktív_távfegyver: 'alkalmi_tárgy' }), 'aktív_távfegyver')).toBeNull();
  });
});

describe('kézSzinkron (fegyver törlése / nincs nála)', () => {
  it('másik fegyver törlése: a kézben lévő marad (régen a sorszám elcsúszott)', () => {
    const k = kar({ aktív_fegyver: 'tőr_1', aktív_fegyver_bal: '', fegyverfogás: 'egyfegyveres' }, 'kard_lovag_1');
    expect(kézSzinkron(k)).toBe(k.session);
  });
  it('a jobb kéz fegyvere törölve: puszta kéz, egyfegyveres; a bal kézé törölve: a jobb marad', () => {
    const két = { aktív_fegyver: 'kard_lovag_1', aktív_fegyver_bal: 'tőr_1', fegyverfogás: 'kétkezes' } as const;
    const üres = { aktív_fegyver_bal: '', fegyverfogás: 'egyfegyveres' };
    expect(kézSzinkron(kar(két, 'kard_lovag_1'))).toMatchObject({ ...üres, aktív_fegyver: 'puszta_kéz' });
    expect(kézSzinkron(kar(két, 'tőr_1'))).toMatchObject({ ...üres, aktív_fegyver: 'kard_lovag_1' });
  });
  it('külső tárolóban lévő fegyver / pajzs: lekerül, nem választható, új sessionben sem kerül kézbe', () => {
    const lovon = alap.fegyverek.map(f => ({ ...f, hely: 'külső' as const }));
    expect(kézSzinkron({ ...kar({ aktív_fegyver: 'tőr_1' }), fegyverek: lovon }).aktív_fegyver).toBe('puszta_kéz');
    expect(alapSession(lovon).aktív_fegyver).toBe('puszta_kéz');
    expect(buildFegyverOpciók({ ...alap, fegyverek: lovon }, data)[1].disabled).toBe('külső tárolóban');
    const pajzsos = (s: Partial<Session>, hely?: 'külső') => ({ ...kar({ aktív_fegyver_bal: '', ...s }), pajzs: { méret: 'kis', hely } });
    const fogás = { aktív_fegyver: 'tőr_1', fegyverfogás: 'fegyver_pajzs' } as const, csakPajzs = { aktív_fegyver: 'pajzs', fegyverfogás: 'egyfegyveres' } as const;
    expect(kézSzinkron(pajzsos(fogás))).toMatchObject(fogás);
    expect(kézSzinkron(pajzsos(fogás, 'külső'))).toMatchObject({ aktív_fegyver: 'tőr_1', fegyverfogás: 'egyfegyveres' });
    expect(kézSzinkron(pajzsos(csakPajzs, 'külső')).aktív_fegyver).toBe('puszta_kéz');
    expect(buildFegyverOpciók(pajzsos(fogás, 'külső'), data).at(-1)).toMatchObject({ id: 'pajzs', disabled: 'külső tárolóban' });
  });
  it('„nincs nálad” ugyanígy lekerül; puszta kéz / pajzs marad', () => {
    const k = kar({ aktív_fegyver: 'tőr_1', aktív_fegyver_bal: '' });
    expect(kézSzinkron({ ...k, fegyverek: k.fegyverek.map(f => ({ ...f, hely: 'nincs' })) }).aktív_fegyver).toBe('puszta_kéz');
    for (const id of ['puszta_kéz', 'pajzs']) { const p = kar({ aktív_fegyver: id, aktív_fegyver_bal: '' }); expect(kézSzinkron(p)).toBe(p.session); }
  });
});
