import { afterEach, describe, it, expect, vi } from 'vitest';
import { shouldReload, buildReloadUrl, reloadIfStale } from './version-check';
import { APP_VERSION } from '../version';

describe('shouldReload', () => {
  it('egyező verzió → nincs újratöltés', () => {
    expect(shouldReload('26.252.43', '26.252.43', null)).toBe(false);
  });

  it('eltérő verzió → újratöltés', () => {
    expect(shouldReload('26.252.44', '26.252.43', null)).toBe(true);
  });

  it('ismeretlen szerver verzió (hiányzó/rossz metadata) → nincs újratöltés', () => {
    expect(shouldReload(undefined, '26.252.43', null)).toBe(false);
    expect(shouldReload('', '26.252.43', null)).toBe(false);
  });

  it('ugyanarra a verzióra nem töltünk újra kétszer (loop védelem)', () => {
    expect(shouldReload('26.252.44', '26.252.43', '26.252.44')).toBe(false);
  });

  it('újabb verzió akkor is elindítja, ha korábban másikra próbáltunk', () => {
    expect(shouldReload('26.252.45', '26.252.43', '26.252.44')).toBe(true);
  });
});

describe('buildReloadUrl', () => {
  const loc = { origin: 'https://kaktusztea.github.io', pathname: '/szilankrpg/', hash: '#AbC123' };

  it('megőrzi a hash-t (a megosztott karakter) és cache-buster query-t tesz rá', () => {
    expect(buildReloadUrl(loc, '26.252.44'))
      .toBe('https://kaktusztea.github.io/szilankrpg/?v=26.252.44#AbC123');
  });

  it('hash nélkül is működik', () => {
    expect(buildReloadUrl({ ...loc, hash: '' }, '26.252.44'))
      .toBe('https://kaktusztea.github.io/szilankrpg/?v=26.252.44');
  });
});

describe('reloadIfStale', () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

  /** A browser with this server version / fetch; returns what it was asked to do. */
  function böngésző(fetchVálasz: () => Promise<unknown>, search = '') {
    const tár = new Map<string, string>();
    const replace = vi.fn(), replaceState = vi.fn();
    vi.stubGlobal('fetch', vi.fn(fetchVálasz));
    vi.stubGlobal('window', { location: { origin: 'https://x.hu', pathname: '/app/', hash: '#k', search, replace } });
    vi.stubGlobal('history', { replaceState });
    vi.stubGlobal('sessionStorage', { getItem: (k: string) => tár.get(k) ?? null, setItem: (k: string, v: string) => tár.set(k, v) });
    return { replace, replaceState };
  }
  const szerver = (version: string) => () => Promise.resolve({ ok: true, json: () => Promise.resolve({ version }) });

  it('újabb verzió: egyszer újratölt, másodszor már nem (ciklus ellen)', async () => {
    const b = böngésző(szerver('99.1.1'));
    expect(await reloadIfStale()).toBe(true);
    expect(b.replace).toHaveBeenCalledExactlyOnceWith('https://x.hu/app/?v=99.1.1#k');
    expect(await reloadIfStale()).toBe(false);
    expect(b.replace).toHaveBeenCalledTimes(1);
  });
  it('azonos verzió: nem tölt újra, a ?v= eltűnik a címsorból (a hash marad)', async () => {
    const b = böngésző(szerver(APP_VERSION), '?v=1');
    expect(await reloadIfStale()).toBe(false);
    expect(b.replaceState).toHaveBeenCalledExactlyOnceWith(null, '', '/app/#k');
    expect(b.replace).not.toHaveBeenCalled();
  });
  it('hálózati hiba, hibás válasz vagy válasz nélküli szerver: csendben tovább', async () => {
    böngésző(() => Promise.reject(new Error('offline')));
    expect(await reloadIfStale()).toBe(false);
    böngésző(() => Promise.resolve({ ok: false }));
    expect(await reloadIfStale()).toBe(false);
    vi.useFakeTimers();
    böngésző(() => new Promise(() => {}));
    const r = reloadIfStale();
    await vi.advanceTimersByTimeAsync(1000);
    expect(await r).toBe(false);
  });
});
