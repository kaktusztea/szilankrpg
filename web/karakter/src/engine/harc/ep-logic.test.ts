import { describe, it, expect } from 'vitest';
import { buildRubrikák, toSebzések, getNextSorszám, applySeb, applyGyógy, calcSérültFok } from './ep-logic';

describe('buildRubrikák', () => {
  it('creates array of correct length', () => {
    const r = buildRubrikák([], 5);
    expect(r).toHaveLength(5);
    expect(r.every(x => x.típus === '')).toBe(true);
  });
  it('fills from existing sebzések', () => {
    const r = buildRubrikák([{ típus: 'S', sorszám: 1 }], 3);
    expect(r[0]).toEqual({ típus: 'S', sorszám: 1 });
    expect(r[1].típus).toBe('');
  });
});

describe('toSebzések', () => {
  it('filters empty rubrikák', () => {
    const rubrikák = [{ típus: 'S' as const, sorszám: 1 }, { típus: '' as const, sorszám: 0 }];
    expect(toSebzések(rubrikák)).toEqual([{ típus: 'S', sorszám: 1 }]);
  });
});

describe('getNextSorszám', () => {
  it('returns 1 for empty', () => {
    expect(getNextSorszám([{ típus: '', sorszám: 0 }])).toBe(1);
  });
  it('finds gap', () => {
    expect(getNextSorszám([{ típus: 'S', sorszám: 1 }, { típus: 'V', sorszám: 3 }])).toBe(2);
  });
});

describe('applySeb', () => {
  it('fills FP slots first for non-FP damage', () => {
    const rubrikák = [
      { típus: 'FP' as const, sorszám: 1 },
      { típus: '' as const, sorszám: 0 },
      { típus: '' as const, sorszám: 0 },
    ];
    const result = applySeb(rubrikák, 'S', 2);
    expect(result[0].típus).toBe('S');
    expect(result[1].típus).toBe('S');
  });
  it('FP damage does not overwrite FP', () => {
    const rubrikák = [
      { típus: 'FP' as const, sorszám: 1 },
      { típus: '' as const, sorszám: 0 },
    ];
    const result = applySeb(rubrikák, 'FP', 1);
    expect(result[0].típus).toBe('FP');
    expect(result[1].típus).toBe('FP');
  });
  it('túlcsordult FP: a tele táblán az FP-ket balról Zúzott sebbé írja (md/061_02)', () => {
    const rubrikák = [
      { típus: 'V' as const, sorszám: 1 },
      { típus: 'FP' as const, sorszám: 2 },
      { típus: 'FP' as const, sorszám: 2 },
    ];
    const result = applySeb(rubrikák, 'FP', 1);
    expect(result.map(r => r.típus)).toEqual(['V', 'Z', 'FP']);
    expect(result[1].sorszám).toBe(3);
  });
});

describe('applyGyógy', () => {
  it('heals FP from the end', () => {
    const rubrikák = [
      { típus: 'FP' as const, sorszám: 1 },
      { típus: 'FP' as const, sorszám: 1 },
      { típus: '' as const, sorszám: 0 },
    ];
    const result = applyGyógy(rubrikák, 'FP', 1);
    const fpCount = result.filter(r => r.típus === 'FP').length;
    expect(fpCount).toBe(1);
  });
  it('heals ÉP from the end', () => {
    const rubrikák = [
      { típus: 'S' as const, sorszám: 1 },
      { típus: 'V' as const, sorszám: 2 },
      { típus: '' as const, sorszám: 0 },
    ];
    const result = applyGyógy(rubrikák, 'ÉP', 1);
    const epCount = result.filter(r => r.típus !== '' && r.típus !== 'FP').length;
    expect(epCount).toBe(1);
  });
});

describe('calcSérültFok', () => {
  it('returns 0 below threshold', () => {
    expect(calcSérültFok(4, 5, 4)).toBe(0);
  });
  it('returns 1 above 2x', () => {
    expect(calcSérültFok(11, 5, 4)).toBe(1);
  });
  it('returns 2 above 3x', () => {
    expect(calcSérültFok(16, 5, 4)).toBe(2);
    expect(calcSérültFok(19, 5, 4)).toBe(2);
  });
  it('returns 3 (Haldoklás) when every box is filled - ÉP 0', () => {
    expect(calcSérültFok(20, 5, 4)).toBe(3);
    expect(calcSérültFok(15, 5, 3)).toBe(3);
  });

  it('a küszöbök a kategóriaszámból jönnek: az utolsó előtti kategória 1, az utolsó 2', () => {
    // 3 kategória, oszlop 5: S2 (6-10) → 1, S3 (11-14) → 2
    expect(calcSérültFok(5, 5, 3)).toBe(0);
    expect(calcSérültFok(6, 5, 3)).toBe(1);
    expect(calcSérültFok(11, 5, 3)).toBe(2);
  });
});
