import { describe, it, expect } from 'vitest';
import { validateKarakter, isValidKarakter, ismeretlenFortélyFigyelmeztetés, sémaVerzióHiba, KARAKTER_SÉMA_VERZIÓ } from './validate';
import { validKarakter } from '../__tests__/karakter-fixture';
import { loadGameDataSync } from '../__tests__/load-gamedata';

describe('validateKarakter', () => {
  const valid = validKarakter();

  it('accepts valid schema', () => {
    expect(validateKarakter(valid)).toEqual({ valid: true });
    expect(isValidKarakter(valid)).toBe(true);
  });
  it('rejects null', () => {
    const r = validateKarakter(null);
    expect(r.valid).toBe(false);
  });
  it('rejects wrong schema version', () => {
    const r = validateKarakter({ ...valid, schema_version: 1 });
    expect(r.valid).toBe(false);
    if (!r.valid) expect(r.missing).toEqual([sémaVerzióHiba(1)]);   // csak a verzió-hiba, mező-lista nélkül
  });
  it('rejects missing top-level fields', () => {
    const { fortélyok, ...noFort } = valid;
    const r = validateKarakter(noFort);
    expect(r.valid).toBe(false);
    if (!r.valid) expect(r.missing).toContain('fortélyok');
  });
  it('rejects missing session fields', () => {
    const { session, ...rest } = valid;
    const incomplete = { ...rest, session: { szilánk: 1 } };
    const r = validateKarakter(incomplete);
    expect(r.valid).toBe(false);
    if (!r.valid) expect(r.missing).toContain('session.té_dobások');
  });
  it('rejects missing nested fields and a non-object session', () => {
    const r = validateKarakter({ ...valid, felszerelés: {}, session: null });
    expect(r).toEqual({ valid: false, missing: ['session', 'felszerelés.tárgyak'] });
  });
});

describe('sémaVerzióHiba', () => {
  it('aktuális verzió → null; eltérő → a felhasználói üzenet (karaktertárból törlés + migráció)', () => {
    expect(sémaVerzióHiba(KARAKTER_SÉMA_VERZIÓ)).toBeNull();
    expect(sémaVerzióHiba(2)).toBe(`Betöltendő karakter séma verzió: v2\nAktuális verzió: v${KARAKTER_SÉMA_VERZIÓ}\nElavult verzió - a karaktert eltávolítottuk a karaktertárból, kreáld újra.\n(Migrációs eszköz későbbi verzióváltásnál várható)`);
  });
});

describe('ismeretlenFortélyFigyelmeztetés', () => {
  const data = loadGameDataSync();
  const figyelmeztetés = (...fortélyok: [string, number, string][]) =>
    ismeretlenFortélyFigyelmeztetés(validKarakter({ fortélyok: fortélyok.map(([id, fok, elem]) => ({ id, fok, elem })) }), data);

  it('létező és egyedi fortélynál nincs üzenet', () => {
    expect(figyelmeztetés()).toBe('');
    expect(figyelmeztetés(['testőr', 1, ''], ['egyedi', 2, 'Saját'])).toBe('');
  });

  it('csak a hiányzókat sorolja fel, fokkal és elemmel', () => {
    const üzenet = figyelmeztetés(['testőr', 1, ''], ['megszűnt', 2, ''], ['régi_mester', 3, 'Kard']);
    expect(üzenet).toContain('- megszűnt, 2. fok\n- régi_mester (Kard), 3. fok\n');
    expect(üzenet).not.toContain('testőr');
  });
});
