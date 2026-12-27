import { describe, it, expect } from 'vitest';
import { argumentumok, nemNegatívEgész, számOpció } from './cli-argumentumok';
import { SimHiba } from './kocka';

describe('CLI argumentumok', () => {
  it('fájlok, értékes opciók és kapcsolók tetszőleges sorrendben', () => {
    const { helyek, érték, kapcsoló } = argumentumok(['monte', '--n', '50', 'a.json', '--tiszta', '--ki', 'a', 'b.json']);
    expect(helyek).toEqual(['monte', 'a.json', 'b.json']);
    expect(érték).toEqual({ '--n': '50', '--ki': 'a' });
    expect([...kapcsoló]).toEqual(['--tiszta']);
  });
  it('értékes opció érték nélkül: hiba (a sor végén és másik opció előtt is)', () => {
    expect(() => argumentumok(['monte', '--n'])).toThrow(/--n: érték hiányzik/);
    expect(() => argumentumok(['monte', '--n', '--tiszta'])).toThrow(SimHiba);
  });
  it('számok: hiányzó opciónál az alap; nem negatív egész kell', () => {
    expect([számOpció(undefined), számOpció('40')]).toEqual([undefined, 40]);
    expect([nemNegatívEgész({}, '--top', 8), nemNegatívEgész({ '--top': '0' }, '--top', 8)]).toEqual([8, 0]);
    for (const rossz of ['-1', '1.5', 'x']) expect(() => nemNegatívEgész({ '--top': rossz }, '--top', 8)).toThrow(/--top: nem negatív egész/);
  });
});
