import { readFileSync, writeFileSync } from 'fs';
import { resolve } from 'path';
import type { GameData } from '../engine/data-loader';
import { keretHibaSzöveg, keretHibák } from '../engine/keret/szabalyhuseg';
import { autoHarc, type AutoEredmény, type Irányító, type Kérdés, type Válasz } from './auto';
import { végrehajt, visszajátszik, type Lépés, type NaplóBejegyzés } from './feloldas';
import { SimHiba } from './kocka';
import { monteCarlo, tisztaVilág } from './montecarlo';
import { KOMBÓ_SZABÁLYOK, kombóKeresés, type KombóSzabály } from './kombo';
import { jelenet, keretJelentés } from './strategia';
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

/** Upper bound for `monte` in one call (an MCP client times out on long calls; 6 a 6 ellen ~1 s / harc). */
const MONTE_MAX = 500;

const szöveg = (s: { type: 'string'; description: string }) => s;
const ESZKÖZÖK = [
  { name: 'betolt', description: 'Forgatókönyv vagy csapatfájl betöltése új munkamenetbe. Vissza: munkamenet id, jelenet, keret-figyelmeztetések.',
    inputSchema: { type: 'object', required: ['fajl'], properties: {
      fajl: szöveg({ type: 'string', description: 'forgatókönyv.json vagy *.csapat.json útvonala (relatív: a repó gyökeréhez képest; abszolút is lehet)' }),
      tiszta: { type: 'boolean', description: 'sebek, helyzetek, taktikák, státuszok nélkül indul (mint a CLI --tiszta)' } } } },
  { name: 'lepes', description: 'Egy lépés végrehajtása a munkamenetben (lépés-formátum: sim_spec.md / sim_agent_manual.md 5.). Hibás lépésnél hibaüzenet, az állapot nem változik.',
    inputSchema: { type: 'object', required: ['munkamenet', 'lepes'], properties: {
      munkamenet: szöveg({ type: 'string', description: 'a betolt által adott id' }), lepes: { type: 'object', description: 'egy lépés JSON-ja, pl. {"lépés":"támadás","ki":"a","cél":"b"}' } } } },
  { name: 'nezet', description: 'A munkamenet tömör jelenete (kör, ki következik, harcosonként a döntéshez kellő adatok).',
    inputSchema: { type: 'object', required: ['munkamenet'], properties: { munkamenet: szöveg({ type: 'string', description: 'munkamenet id' }) } } },
  { name: 'allapot', description: 'A teljes világ, vagy egy harcos karakter JSON-ja (a webappba betölthető).',
    inputSchema: { type: 'object', required: ['munkamenet'], properties: {
      munkamenet: szöveg({ type: 'string', description: 'munkamenet id' }), harcos: szöveg({ type: 'string', description: 'opcionális harcos id' }) } } },
  { name: 'naplo_mentes', description: 'A munkamenet naplója fájlba (visszajátszható: replay).',
    inputSchema: { type: 'object', required: ['munkamenet', 'fajl'], properties: {
      munkamenet: szöveg({ type: 'string', description: 'munkamenet id' }), fajl: szöveg({ type: 'string', description: 'cél útvonal' }) } } },
  { name: 'harc_indit', description: 'Automatikus harc a munkamenet állapotából. irányítás: harcos id → taktikai_ai (alap) / egyszeru / kulso. A kulso harcosokról kérdés jön (fajta: kör / támadás / ellenMp, jelenettel) - válasz: harc_valasz. Vége: eredmény.',
    inputSchema: { type: 'object', required: ['munkamenet'], properties: {
      munkamenet: szöveg({ type: 'string', description: 'munkamenet id' }),
      iranyitas: { type: 'object', description: '{ "<harcos id>": "taktikai_ai" | "egyszeru" | "kulso" }' },
      max_kor: { type: 'integer', description: 'alap 40' }, haldoklas_kor: { type: 'integer', description: 'haldoklás-próba N körönként (0: a végén)' } } } },
  { name: 'harc_valasz', description: 'Válasz a harc kérdésére: kör → { lépések?: [...], távharc?: true }; támadás → egy lépés (a kérdezett harcosé); ellenMp → szám. Rossz válasznál ugyanaz a kérdés jön, hibával.',
    inputSchema: { type: 'object', required: ['munkamenet', 'valasz'], properties: {
      munkamenet: szöveg({ type: 'string', description: 'munkamenet id' }), valasz: { description: 'objektum, lépés vagy szám (l. fent)' } } } },
  { name: 'monte', description: `Monte Carlo: N automatikus harc (taktikai_ai / egyszeru) egymást követő seedekkel, statisztika (győzelem, körök, oldalak, harcosok, döntések). n ≤ ${MONTE_MAX}; többet seed_tol-lal részletekben.`,
    inputSchema: { type: 'object', required: ['fajl'], properties: {
      fajl: szöveg({ type: 'string', description: 'forgatókönyv útvonala' }), n: { type: 'integer', description: 'alap 100' }, seed_tol: { type: 'integer', description: 'alap 1' },
      tiszta: { type: 'boolean', description: 'tiszta lappal indul' }, iranyitas: { type: 'object', description: '{ "<id>": "taktikai_ai" | "egyszeru" }' },
      max_kor: { type: 'integer', description: 'alap 40' }, haldoklas_kor: { type: 'integer', description: 'alap 0' } } } },
  { name: 'kombo', description: 'Taktika-kombókereső: a `ki` harcos minden szabályos kombója (közelharc, max 4 taktika, körönként újra bejelentve) n egyszeru párharcot vív, majd a legjobb `top` körmérkőzést (csak 1 v 1, tükrözött karakter). szabaly: mai (mai kombólisták) / negy_kerdes (javaslat) / szabad (csak megkötések, ±VÉ). Lassú: kombónként n harc (~15 ms / harc).',
    inputSchema: { type: 'object', required: ['fajl', 'ki'], properties: {
      fajl: szöveg({ type: 'string', description: 'forgatókönyv útvonala' }), ki: { type: 'string', description: 'harcos id' },
      szabaly: { type: 'string', enum: ['mai', 'negy_kerdes', 'szabad'], description: 'alap mai' }, n: { type: 'integer', description: `alap 100, max ${MONTE_MAX}` },
      top: { type: 'integer', description: 'körmérkőzés mérete, alap 8 (0: nincs)' }, n_donto: { type: 'integer', description: `páronként, alap 200, max ${MONTE_MAX}` },
      tiszta: { type: 'boolean', description: 'tiszta lappal indul' }, max_kor: { type: 'integer', description: 'alap 40' } } } },
  { name: 'ellenoriz', description: 'Karakteralkotási keretek (KP, tulajdonság pont, képzettség szint, CM, HM, faj-határ) és fő harcértékek tagonként - csapatfájlhoz vagy forgatókönyvhöz.',
    inputSchema: { type: 'object', required: ['fajl'], properties: { fajl: szöveg({ type: 'string', description: 'csapatfájl vagy forgatókönyv útvonala' }) } } },
  { name: 'replay', description: 'Egy napló visszajátszása a mai szabályokkal: rendben, vagy az eltérések.',
    inputSchema: { type: 'object', required: ['fajl', 'naplo'], properties: {
      fajl: szöveg({ type: 'string', description: 'forgatókönyv útvonala' }), naplo: szöveg({ type: 'string', description: 'napló útvonala' }),
      tiszta: { type: 'boolean', description: 'ha a munkamenet tiszta lappal indult' } } } },
];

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
  const figyelmeztetések = (v: Világ) => v.harcosok.flatMap(h => keretHibák(data, h.karakter).map(x => `${h.id}: ${keretHibaSzöveg(x)}`));
  const harcLépés = (m: Munkamenet, r: IteratorResult<Kérdés, AutoEredmény>) => {
    if (!r.done) return { kérdés: r.value };
    m.harc = undefined;
    m.világ = r.value.világ;
    m.napló = [...m.napló, ...r.value.napló];
    return { eredmény: { győztes: r.value.győztes, kör: r.value.kör, lépések: r.value.napló.length,
      harcosok: jelenet(m.világ, data).harcosok.map(h => ({ id: h.id, oldal: h.oldal, halott: h.halott, harcképtelen: h.harcképtelen, ÉP: h.ÉP })) } };
  };

  const eszközök: Record<string, (a: Json) => unknown> = {
    betolt: a => {
      const betöltött = forgatókönyvFájl(út(a.fajl), data);
      const világ = a.tiszta ? tisztaVilág(betöltött, data) : betöltött;
      const id = `m${következőId++}`;
      munkamenetek.set(id, { világ, napló: [] });
      return { munkamenet: id, figyelmeztetések: figyelmeztetések(betöltött), jelenet: jelenet(világ, data) };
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
      const it = autoHarc(m.világ, data, {
        irányítás: irányítás(a.iranyitas, true, m.világ), kezdőN: m.napló.length,
        maxKör: a.max_kor === undefined ? undefined : Number(a.max_kor), haldoklásKör: a.haldoklas_kor === undefined ? undefined : Number(a.haldoklas_kor),
      });
      m.harc = it;
      return harcLépés(m, it.next());
    },
    harc_valasz: a => {
      const m = mm(a);
      if (!m.harc) throw new SimHiba('nincs folyamatban lévő harc (harc_indit)');
      return harcLépés(m, m.harc.next(a.valasz as Válasz));
    },
    monte: a => {
      const n = a.n === undefined ? 100 : Number(a.n);
      if (!Number.isInteger(n) || n < 1 || n > MONTE_MAX) throw new SimHiba(`n: 1..${MONTE_MAX} (többet seed_tol-lal részletekben)`);
      const betöltött = forgatókönyvFájl(út(a.fajl), data);
      const kezdő = a.tiszta ? tisztaVilág(betöltött, data) : betöltött;
      return monteCarlo(kezdő, data, { n, seedTól: a.seed_tol === undefined ? undefined : Number(a.seed_tol), irányítás: irányítás(a.iranyitas, false, kezdő),
        maxKör: a.max_kor === undefined ? undefined : Number(a.max_kor), haldoklásKör: a.haldoklas_kor === undefined ? undefined : Number(a.haldoklas_kor) });
    },
    kombo: a => {
      const betöltött = forgatókönyvFájl(út(a.fajl), data);
      const kezdő = a.tiszta ? tisztaVilág(betöltött, data) : betöltött;
      const ki = String(a.ki);
      harcos(kezdő, ki);
      const szabály = (a.szabaly ?? 'mai') as KombóSzabály;
      if (!KOMBÓ_SZABÁLYOK.includes(szabály)) throw new SimHiba(`szabaly: ${KOMBÓ_SZABÁLYOK.join(' / ')}`);
      const egész = (x: unknown, alap: number, min: number, név: string) => {
        const v = x === undefined ? alap : Number(x);
        if (!Number.isInteger(v) || v < min || v > MONTE_MAX) throw new SimHiba(`${név}: ${min}..${MONTE_MAX}`);
        return v;
      };
      return kombóKeresés(kezdő, data, { ki, szabály, n: egész(a.n, 100, 1, 'n'), top: egész(a.top, 8, 0, 'top'), nDöntő: egész(a.n_donto, 200, 1, 'n_donto'),
        maxKör: a.max_kor === undefined ? undefined : Number(a.max_kor) });
    },
    ellenoriz: a => keretJelentés(forgatókönyvFájl(út(a.fajl), data), data),
    replay: a => {
      const betöltött = forgatókönyvFájl(út(a.fajl), data);
      const eltérések = visszajátszik(a.tiszta ? tisztaVilág(betöltött, data) : betöltött, JSON.parse(readFileSync(út(a.naplo), 'utf-8')) as NaplóBejegyzés[], data);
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
