import { readFileSync, writeFileSync } from 'fs';
import { resolve } from 'path';
import type { GameData } from '../engine/data-loader';
import { autoHarc, harcÖsszegzés, type AutoEredmény, type Irányító, type Kérdés, type Válasz } from './auto';
import { végrehajt, visszajátszik, type Lépés, type NaplóBejegyzés } from './feloldas';
import { SimHiba } from './kocka';
import { kezdőForgatókönyv, monteCarlo, tisztaVilág } from './montecarlo';
import { kombóKeresés, kombóSzabály } from './kombo';
import { ESZKÖZÖK, MONTE_MAX } from './mcp-eszkozok';
import { jelenet, keretFigyelmeztetések, keretJelentés } from './strategia';
import { forgatókönyvFájl, harcos, type Világ } from './vilag';

/**
 * MCP server core (F4f): JSON-RPC 2.0 messages → responses, no SDK. The same functions as the CLI (sim/cli.ts); the
 * stdio loop is sim/mcp-main.ts. Sessions (a loaded scene + its journal, or a running automatic fight) live in memory.
 * Relative paths are resolved against `alapKönyvtár` (mcp-main.ts: the repo root, from the bundle's location).
 */

type Json = Record<string, unknown>;
export interface Kérés { jsonrpc?: string; id?: string | number | null; method?: string; params?: Json }

interface Munkamenet {
  világ: Világ;
  napló: NaplóBejegyzés[];
  /** A running automatic fight waiting for an answer (`harc_valasz`). */
  harc?: Generator<Kérdés, AutoEredmény, Válasz>;
}

/** An optional number argument. */
const szám = (x: unknown): number | undefined => (x === undefined ? undefined : Number(x));

function egész(x: unknown, alap: number, min: number, név: string, megjegyzés = ''): number {
  const v = szám(x) ?? alap;
  if (!Number.isInteger(v) || v < min || v > MONTE_MAX) throw new SimHiba(`${név}: ${min}..${MONTE_MAX}${megjegyzés}`);
  return v;
}

const futásOpciók = (a: Json) => ({ maxKör: szám(a.max_kor), haldoklásKör: szám(a.haldoklas_kor) });

export function mcpKezelő(data: GameData, alapKönyvtár = process.cwd()) {
  const munkamenetek = new Map<string, Munkamenet>();
  let következőId = 1;
  const út = (p: unknown) => {
    if (typeof p !== 'string' || !p) throw new SimHiba('fájl útvonal (szöveg) kell');
    return resolve(alapKönyvtár, p);
  };
  const mm = (a: Json) => {
    const m = munkamenetek.get(String(a.munkamenet));
    if (!m) throw new SimHiba(`ismeretlen munkamenet: "${String(a.munkamenet)}" (előbb: betolt)`);
    return m;
  };
  const irányítás = (x: unknown, kulsoIs: boolean, v: Világ): Record<string, Irányító> => {
    if (x === undefined) return {};
    if (!x || typeof x !== 'object') throw new SimHiba('iranyitas: { harcos id: irányító } objektum kell');
    for (const [id, s] of Object.entries(x)) {
      harcos(v, id);
      if (!['taktikai_ai', 'egyszeru', ...(kulsoIs ? ['kulso'] : [])].includes(s as string)) throw new SimHiba(`iranyitas.${id}: taktikai_ai / egyszeru${kulsoIs ? ' / kulso' : ''}`);
    }
    return x as Record<string, Irányító>;
  };
  const kezdő = (a: Json) => kezdőForgatókönyv(út(a.fajl), data, !!a.tiszta);
  const harcLépés = (m: Munkamenet, r: IteratorResult<Kérdés, AutoEredmény>) => {
    if (!r.done) return { kérdés: r.value };
    m.harc = undefined;
    m.világ = r.value.világ;
    m.napló = [...m.napló, ...r.value.napló];
    return { eredmény: harcÖsszegzés(r.value, data) };
  };

  const eszközök: Record<string, (a: Json) => unknown> = {
    betolt: a => {
      const betöltött = forgatókönyvFájl(út(a.fajl), data);
      const világ = a.tiszta ? tisztaVilág(betöltött, data) : betöltött;
      const id = `m${következőId++}`;
      munkamenetek.set(id, { világ, napló: [] });
      return { munkamenet: id, figyelmeztetések: keretFigyelmeztetések(betöltött, data), jelenet: jelenet(világ, data) };
    },
    lepes: a => {
      const m = mm(a);
      if (m.harc) throw new SimHiba('folyamatban lévő automatikus harc: harc_valasz');
      const r = végrehajt(m.világ, a.lepes as Lépés, m.napló.length, data);
      m.világ = r.világ;
      m.napló.push(r.bejegyzés);
      return r.bejegyzés;
    },
    nezet: a => jelenet(mm(a).világ, data),
    allapot: a => (a.harcos ? harcos(mm(a).világ, String(a.harcos)).karakter : mm(a).világ),
    naplo_mentes: a => {
      const m = mm(a);
      writeFileSync(út(a.fajl), JSON.stringify(m.napló, null, 2) + '\n');
      return { fájl: út(a.fajl), bejegyzések: m.napló.length };
    },
    harc_indit: a => {
      const m = mm(a);
      if (m.harc) throw new SimHiba('már fut egy harc ebben a munkamenetben: harc_valasz');
      m.harc = autoHarc(m.világ, data, { irányítás: irányítás(a.iranyitas, true, m.világ), kezdőN: m.napló.length, ...futásOpciók(a) });
      return harcLépés(m, m.harc.next());
    },
    harc_valasz: a => {
      const m = mm(a);
      if (!m.harc) throw new SimHiba('nincs folyamatban lévő harc (harc_indit)');
      return harcLépés(m, m.harc.next(a.valasz as Válasz));
    },
    monte: a => {
      const n = egész(a.n, 100, 1, 'n', ' (többet seed_tol-lal részletekben)');
      const világ = kezdő(a);
      return monteCarlo(világ, data, { n, seedTól: szám(a.seed_tol), irányítás: irányítás(a.iranyitas, false, világ), ...futásOpciók(a) });
    },
    kombo: a => {
      const világ = kezdő(a);
      const ki = String(a.ki);
      harcos(világ, ki);
      return kombóKeresés(világ, data, {
        ki, szabály: kombóSzabály(a.szabaly, 'szabaly'), maxKör: szám(a.max_kor),
        n: egész(a.n, 100, 1, 'n'), top: egész(a.top, 8, 0, 'top'), nDöntő: egész(a.n_donto, 200, 1, 'n_donto'),
      });
    },
    ellenoriz: a => keretJelentés(forgatókönyvFájl(út(a.fajl), data), data),
    replay: a => {
      const eltérések = visszajátszik(kezdő(a), JSON.parse(readFileSync(út(a.naplo), 'utf-8')) as NaplóBejegyzés[], data);
      return { rendben: eltérések.length === 0, eltérések };
    },
  };

  /** One JSON-RPC message → the response (null for a notification). */
  return function kezel(k: Kérés): Json | null {
    const válasz = (eredmény: unknown) => ({ jsonrpc: '2.0', id: k.id ?? null, result: eredmény });
    const hiba = (code: number, message: string) => ({ jsonrpc: '2.0', id: k.id ?? null, error: { code, message } });
    if (k?.jsonrpc !== '2.0' || typeof k.method !== 'string') return hiba(-32600, 'érvénytelen JSON-RPC kérés');
    if (k.id === undefined) return null; // notification (notifications/initialized, cancelled, ...)
    switch (k.method) {
      case 'initialize':
        // Answer with the client's protocol version: the server uses only tools/list + tools/call, unchanged across versions.
        return válasz({ protocolVersion: (k.params?.protocolVersion as string) ?? '2025-06-18', capabilities: { tools: {} },
          serverInfo: { name: 'szilank-sim', version: '1.0.0' },
          instructions: 'Szilánk RPG headless szimulátor. Először: data/docs/SIM_START.md (belépő, 5 perc). Kézikönyv: data/docs/sim_agent_manual.md (lépések, jelenet, csapatfájl).' });
      case 'ping': return válasz({});
      case 'tools/list': return válasz({ tools: ESZKÖZÖK });
      case 'tools/call': {
        const név = String(k.params?.name);
        const f = eszközök[név];
        if (!f) return hiba(-32602, `ismeretlen eszköz: ${név}`);
        try {
          return válasz({ content: [{ type: 'text', text: JSON.stringify(f((k.params?.arguments ?? {}) as Json)) }] });
        } catch (e) {
          // Rule / input errors go back to the agent as a tool error (it can correct and retry), not a protocol error.
          if (!(e instanceof SimHiba) && !(e instanceof SyntaxError) && !(e as NodeJS.ErrnoException)?.code) throw e;
          return válasz({ content: [{ type: 'text', text: JSON.stringify({ hiba: (e as Error).message }) }], isError: true });
        }
      }
      default: return hiba(-32601, `ismeretlen metódus: ${k.method}`);
    }
  };
}
