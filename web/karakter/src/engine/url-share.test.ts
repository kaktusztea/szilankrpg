import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import { encodeKarakterUrl, decodeKarakterFromHash, extractHashFromText, TULAJ_ORDER } from './url-share';
import { DEFAULT_SESSION, type Karakter } from './types';

const DATA_ROOT = resolve(__dirname, '../../../../data');
let karakter: Karakter;

beforeAll(() => {
  // encodeKarakterUrl reads window.location - stub it for the node test env.
  (globalThis as { window?: unknown }).window = {
    location: { origin: 'https://example.test', pathname: '/app/' },
  };
  karakter = JSON.parse(readFileSync(resolve(DATA_ROOT, 'karakter/test_karakter2.json'), 'utf-8'));
});

function roundtrip(k: Karakter): Karakter {
  const url = encodeKarakterUrl(k);
  const hash = url.split('#')[1];
  const result = decodeKarakterFromHash(hash);
  if ('error' in result) throw new Error(`unexpected decode error: ${result.error}`);
  return result.karakter;
}

describe('url-share encode/decode roundtrip', () => {
  it('preserves the core scalar fields', () => {
    const d = roundtrip(karakter);
    expect(d.név).toBe(karakter.név);
    expect(d.tsz).toBe(karakter.tsz);
    expect(d.kor).toBe(karakter.kor);
    expect(d.anyanyelv).toBe(karakter.anyanyelv);
    expect(d.HM_TÉ).toBe(karakter.HM_TÉ);
    expect(d.HM_VÉ).toBe(karakter.HM_VÉ);
    expect(d.CM).toBe(karakter.CM);
    expect(d.tulajdonságok).toEqual(karakter.tulajdonságok);
    expect(d.hátterek.faj).toBe(karakter.hátterek.faj);
    expect(d.páncél.alap).toBe(karakter.páncél.alap);
  });

  it('preserves list contents (képzettségek, fortélyok, fegyverek, távfegyverek)', () => {
    const d = roundtrip(karakter);
    expect(d.képzettségek).toEqual(karakter.képzettségek);
    const f4 = (f: { id: string; elem: string; fok: number; kiérdemelt?: boolean }) => [f.id, f.elem, f.fok, !!f.kiérdemelt];
    expect(d.fortélyok.map(f4)).toEqual(karakter.fortélyok.map(f4));
    expect(d.fegyverek.map(f => f.alap)).toEqual(karakter.fegyverek.map(f => f.alap));
    expect(d.távfegyverek.map(f => f.alap)).toEqual(karakter.távfegyverek.map(f => f.alap));
  });

  it('two of the same weapon get separate ids; the first one is in hand', () => {
    const d = roundtrip({ ...karakter, fegyverek: [karakter.fegyverek[1], karakter.fegyverek[0], karakter.fegyverek[1]] });
    expect(d.fegyverek.map(f => f.id)).toEqual(['tőr_1', 'kard_lovag_1', 'tőr_2']);
    expect(d.session.aktív_fegyver).toBe('tőr_1');
  });

  it('preserves where things are (hely); an unknown value is dropped', () => {
    const [a, b] = karakter.fegyverek;
    const d = roundtrip({ ...karakter, fegyverek: [a, { ...b, hely: 'külső' }], pajzs: { méret: 'nagy', hely: 'nincs' }, páncél: { ...karakter.páncél, hely: 'külső' } });
    expect([...d.fegyverek.map(f => f.hely), d.pajzs.hely, d.páncél.hely]).toEqual([undefined, 'külső', 'nincs', 'külső']);
    expect(roundtrip({ ...karakter, pajzs: { méret: 'nagy', hely: 'x' as never } }).pajzs).toEqual({ méret: 'nagy' });
    expect([undefined, false, true].map(úton => roundtrip({ ...karakter, felszerelés: { tárgyak: [], úton } }).felszerelés.úton)).toEqual([false, false, true]);
  });

  it('resets non-shared fields (uid, session) on decode', () => {
    const d = roundtrip(karakter);
    expect(d.uid).toBe('');
    expect(d.napló).toEqual([]);
    expect(d.session).toEqual({ ...DEFAULT_SESSION, aktív_fegyver: 'kard_lovag_1' });
  });

  it('returns an error object for a corrupt hash', () => {
    const result = decodeKarakterFromHash('!!!! not valid base64 !!!!');
    expect('error' in result).toBe(true);
  });

  it('preserves előtörténet.származás_helye', () => {
    const k = { ...karakter, előtörténet: { ...karakter.előtörténet, származás_helye: 'Pyarroni királyság' } };
    const d = roundtrip(k);
    expect(d.előtörténet.származás_helye).toBe('Pyarroni királyság');
  });

  it('omits előtörténet.előtörténet from roundtrip', () => {
    const k = { ...karakter, előtörténet: { ...karakter.előtörténet, előtörténet: 'Hosszú történet...' } };
    const d = roundtrip(k);
    expect(d.előtörténet.előtörténet).toBe('');
  });
});

describe('extractHashFromText', () => {
  it('teljes URL-ből a hash rész', () => {
    expect(extractHashFromText('https://example.com/app/#AbC123')).toBe('AbC123');
  });
  it('több # esetén az első utáni teljes rész', () => {
    expect(extractHashFromText('https://x/#a#b')).toBe('a#b');
  });
  it('önálló hash változatlanul (körülvágott szóközökkel)', () => {
    expect(extractHashFromText('  AbC123  ')).toBe('AbC123');
  });
  it('üres szöveg / csak szóköz → üres', () => {
    expect(extractHashFromText('')).toBe('');
    expect(extractHashFromText('   ')).toBe('');
  });
});

describe('url-share - Tulajdonság order', () => {
  it('TULAJ_ORDER matches konstansok.tulajdonság_sorrend (a change would silently break sent links)', () => {
    const k = JSON.parse(readFileSync(resolve(DATA_ROOT, 'tables/konstansok.json'), 'utf-8'));
    expect([...TULAJ_ORDER]).toEqual(k.tulajdonság_sorrend);
  });
});
