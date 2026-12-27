import { describe, it, expect } from 'vitest';
import { mkdtempSync } from 'fs';
import { tmpdir } from 'os';
import { join, resolve } from 'path';
import { loadGameDataSync } from '../__tests__/load-gamedata';
import { mcpKezelő } from './mcp';

const data = loadGameDataSync();
const DIR = resolve(__dirname, '__golden__');

describe('MCP szerver (F4f): JSON-RPC kezelő', () => {
  const kezel = mcpKezelő(data, DIR);
  let id = 0;
  type Válasz = { result: { protocolVersion: string; tools: { name: string }[]; content: { text: string }[]; isError?: boolean }; error: { code: number } };
  const hív = (method: string, params?: Record<string, unknown>) => kezel({ jsonrpc: '2.0', id: ++id, method, params }) as unknown as Válasz;
  const eszköz = (name: string, args: Record<string, unknown>) => {
    const r = hív('tools/call', { name, arguments: args }).result;
    return { hiba: !!r.isError, adat: JSON.parse(r.content[0].text) };
  };

  it('initialize, tools/list, notification, ismeretlen metódus', () => {
    expect(hív('initialize', { protocolVersion: '2025-06-18' }).result.protocolVersion).toBe('2025-06-18');
    expect(hív('tools/list').result.tools.map((t: { name: string }) => t.name)).toContain('harc_indit');
    expect(kezel({ jsonrpc: '2.0', method: 'notifications/initialized' })).toBeNull();
    expect(hív('nincs/ilyen').error.code).toBe(-32601);
  });

  it('betolt → lepes → nezet → allapot; hibás lépés: eszköz-hiba, az állapot marad', () => {
    const { adat } = eszköz('betolt', { fajl: 'harc-alap.forgatokonyv.json', tiszta: true });
    const m = adat.munkamenet;
    expect(adat.jelenet.harcosok.length).toBe(2);
    expect(eszköz('lepes', { munkamenet: m, lepes: { lépés: 'repül' } }).hiba).toBe(true);
    const b = eszköz('lepes', { munkamenet: m, lepes: { lépés: 'kezdeményezés' } });
    expect([b.hiba, b.adat.n]).toEqual([false, 0]);
    expect(eszköz('nezet', { munkamenet: m }).adat.következő).not.toBeNull();
    expect(eszköz('allapot', { munkamenet: m }).adat.harcosok.map((h: { id: string }) => h.id)).toEqual(['a', 'b']);
    expect(eszköz('allapot', { munkamenet: m, harcos: 'a' }).adat.név).toBe(data.testKarakter.név);
  });

  it('harc: külső irányító kérdez, a válasz viszi tovább; mentett napló visszajátszható', () => {
    const m = eszköz('betolt', { fajl: 'harc-alap.forgatokonyv.json', tiszta: true }).adat.munkamenet;
    let r = eszköz('harc_indit', { munkamenet: m, iranyitas: { a: 'kulso' }, max_kor: 3 }).adat;
    for (let i = 0; r.kérdés && i < 50; i++) {
      const k = r.kérdés;
      const válasz = k.fajta === 'kör' ? {} : k.fajta === 'ellenMp' ? 0
        : { lépés: 'támadás', ki: k.ki, cél: k.jelenet.harcosok.find((h: { id: string }) => h.id !== k.ki).id };
      r = eszköz('harc_valasz', { munkamenet: m, valasz: válasz }).adat;
    }
    expect(r.eredmény).toBeDefined();
    const fájl = join(mkdtempSync(join(tmpdir(), 'mcp-')), 'n.json');
    expect(eszköz('naplo_mentes', { munkamenet: m, fajl: fájl }).adat.bejegyzések).toBeGreaterThan(0);
    expect(eszköz('replay', { fajl: 'harc-alap.forgatokonyv.json', naplo: fájl, tiszta: true }).adat.rendben).toBe(true);
  });

  it('ellenoriz, monte (n korlát)', () => {
    expect(eszköz('ellenoriz', { fajl: 'pelda.csapat.json' }).adat.length).toBe(2);
    expect(eszköz('monte', { fajl: 'harc-alap.forgatokonyv.json', n: 100000 }).hiba).toBe(true);
    expect(eszköz('monte', { fajl: 'harc-alap.forgatokonyv.json', n: 2, tiszta: true, max_kor: 10 }).adat.n).toBe(2);
    expect(eszköz('kombo', { fajl: 'harc-alap.forgatokonyv.json', ki: 'a', n: 1, top: 0, tiszta: true, max_kor: 3 }).adat.kombóSzám).toBeGreaterThan(1);
  });
});
