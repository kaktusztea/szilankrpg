/**
 * Headless sim CLI - JSON in, JSON out (for tester AIs and scripts). Build: `npm run sim:build` → dist-sim/sim.mjs.
 *
 *   node sim.mjs run     <forgatókönyv.json> <lépések.json> [--naplo napló.json]
 *   node sim.mjs step    <forgatókönyv.json> [--naplo napló.json]   one JSON step per stdin line → one JSON result line;
 *                                                                   an existing --naplo is replayed first (resume)
 *   node sim.mjs replay  <forgatókönyv.json> <napló.json>            exit 1 if the current rules give a different result
 *   node sim.mjs allapot <forgatókönyv.json> <napló.json> [--lepes N] [--harcos id]
 *                                                                   world after N entries; --harcos: that karakter JSON (webapp-importable)
 *   node sim.mjs auto    <forgatókönyv.json> [--strategia a=taktikai_ai,b=kulso] [--max-kor 40] [--haldoklas-kor 0] [--naplo napló.json]
 *                                                                   automatic fight; a `kulso` harcos: one JSON question per stdout line,
 *                                                                   one JSON answer per stdin line (sim/auto.ts); last line: the result
 *   node sim.mjs nezet   <forgatókönyv.json> [napló.json]           compact scene view for an agent (sim/strategia.ts jelenet)
 *   node sim.mjs monte   <forgatókönyv.json> [--n 1000] [--seed-tol 1] [--max-kor 40] [--haldoklas-kor 0]
 *                        [--naplo-seed S --naplo napló.json]          Monte Carlo: N automatic fights (taktikai_ai), statistics
 *   node sim.mjs ellenoriz <csapat.json | forgatókönyv.json>         per harcos: creation limits (KP, tulajdonság pont, képzettség
 *                                                                   szint, ...; engine/keret) + main combat values; exit 1 on a broken limit
 *   node sim.mjs kombo   <forgatókönyv.json> --ki a [--szabaly mai|negy_kerdes|szabad] [--n 100] [--top 8] [--n-donto 200]
 *                                                                   taktika combo search (sim/kombo.ts): ranking JSON
 *   node sim.mjs strategia-kereses <helyzetkészlet mappa | forgatókönyv> --ki a [--szabaly mai|negy_kerdes|szabad] [--n 40]
 *                        [--jelolt 15] [--n-vegso 300]                state-dependent strategy search (sim/strategia-kereses.ts)
 *   monte --strategia a=strat.json: a state-dependent strategy (sim/szabaly-strategia.ts)
 *   --tiszta (auto, monte, kombo): every harcos starts unhurt, no situations / tactics / státuszok (sim/montecarlo.ts tisztaVilág)
 *   --szigoru: a broken creation limit is an error (default: a warning on stderr)
 *   <forgatókönyv.json>: a scenario (`harcosok` and / or `csapatok: [{oldal, fájl}]`) or a team file (data/schemas/csapat.yaml)
 * Common: --data <repo data/ folder> (default: next to the bundle, ../../../data).
 */
import { readFileSync, readdirSync, statSync, writeFileSync, existsSync } from 'fs';
import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';
import { createInterface } from 'readline';
import type { GameData } from '../engine/data-loader';
import { loadGameDataSync } from './load-gamedata';
import { autoHarc, harcÖsszegzés, type Irányító, type Válasz } from './auto';
import { jelenet, keretFigyelmeztetések, keretJelentés } from './strategia';
import { kezdőForgatókönyv, monteCarlo } from './montecarlo';
import { kombóKeresés, kombóSzabály } from './kombo';
import { stratégiaEllenőrzés, type Stratégia } from './szabaly-strategia';
import { stratégiaKeresés } from './strategia-kereses';
import { argumentumok, nemNegatívEgész, számOpció, type Opciók } from './cli-argumentumok';
import { SimHiba } from './kocka';
import { forgatókönyvFájl, harcos, type Világ } from './vilag';
import { futtat, végrehajt, visszajátszik, type Lépés, type NaplóBejegyzés } from './feloldas';

// ---------------------------------------------------------------- arguments

/** One command's call: the loaded data, the options and the positional files. */
interface Hívás {
  data: GameData;
  o: Opciók;
  tiszta: boolean;
  fájl: string;
  másik?: string;
}

const futásOpciók = (o: Hívás['o']) => ({ maxKör: számOpció(o['--max-kor']), haldoklásKör: számOpció(o['--haldoklas-kor']) });

function kiKell(o: Hívás['o']): string {
  if (!o['--ki']) throw new SimHiba('--ki <harcos id> kell');
  return o['--ki'];
}

/** `--strategia a=x,b=y` as pairs; every id must be a harcos of the scene. */
function stratégiaPárok(o: Hívás['o'], világ: Világ): [id: string, érték: string, eredeti: string][] {
  return (o['--strategia'] ?? '').split(',').filter(Boolean).map(x => {
    const [id, érték] = x.split('=');
    harcos(világ, id);
    return [id, érték, x];
  });
}

// ---------------------------------------------------------------- input / output

const olvasJson = (p: string): unknown => JSON.parse(readFileSync(p, 'utf-8'));
const olvasNapló = (p: string | undefined) => (p ? olvasJson(p) as NaplóBejegyzés[] : []);
const ír = (x: unknown) => process.stdout.write(JSON.stringify(x, null, 2) + '\n');
const írSor = (x: unknown) => process.stdout.write(JSON.stringify(x) + '\n');
const összefoglaló = (sorok: string[]) => process.stderr.write(sorok.join('\n') + '\n');
const százalék = (x: number, tizedes = 1) => `${(x * 100).toFixed(tizedes)}%`;
const naplótÍr = (o: Hívás['o'], napló: NaplóBejegyzés[]) => {
  if (o['--naplo']) writeFileSync(o['--naplo'], JSON.stringify(napló, null, 2) + '\n');
};

/** Fast-forward a world through a journal (its dice forced). Throws if the current rules disagree. */
function előreteker(világ: Világ, napló: NaplóBejegyzés[], data: GameData): Világ {
  for (const b of napló) világ = végrehajt(világ, b.lépés, b.n, data, b.dobások.map(d => d.érték)).világ;
  return világ;
}

const kezdő = (h: Hívás) => kezdőForgatókönyv(h.fájl, h.data, h.tiszta);

// ---------------------------------------------------------------- commands: (call) → exit code

function run(h: Hívás): number {
  if (!h.másik) throw new SimHiba('run: lépések.json kell');
  const lépések = olvasJson(h.másik) as Lépés[];
  if (!Array.isArray(lépések)) throw new SimHiba('lépések.json: tömb kell');
  const { napló } = futtat(kezdő(h), lépések, h.data);
  naplótÍr(h.o, napló);
  ír(napló);
  return 0;
}

async function step(h: Hívás): Promise<number> {
  const út = h.o['--naplo'];
  const napló = olvasNapló(út && existsSync(út) ? út : undefined);
  let világ = előreteker(kezdő(h), napló, h.data);
  for await (const sor of createInterface({ input: process.stdin })) {
    if (!sor.trim()) continue;
    try {
      const r = végrehajt(világ, JSON.parse(sor) as Lépés, napló.length, h.data);
      világ = r.világ;
      napló.push(r.bejegyzés);
      naplótÍr(h.o, napló);
      írSor(r.bejegyzés);
    } catch (e) {
      if (!(e instanceof SimHiba) && !(e instanceof SyntaxError)) throw e;
      írSor({ hiba: e.message });
    }
  }
  return 0;
}

function replay(h: Hívás): number {
  if (!h.másik) throw new SimHiba('replay: napló.json kell');
  const eltérések = visszajátszik(kezdő(h), olvasNapló(h.másik), h.data);
  const rendben = eltérések.length === 0;
  ír({ rendben, eltérések });
  return rendben ? 0 : 1;
}

function allapot(h: Hívás): number {
  const lépésN = h.o['--lepes'];
  const napló = olvasNapló(h.másik);
  const világ = előreteker(kezdő(h), lépésN === undefined ? napló : napló.slice(0, Number(lépésN)), h.data);
  const id = h.o['--harcos'];
  ír(id ? harcos(világ, id).karakter : világ);
  return 0;
}

function nezet(h: Hívás): number {
  ír(jelenet(előreteker(kezdő(h), olvasNapló(h.másik), h.data), h.data));
  return 0;
}

function ellenoriz(h: Hívás): number {
  const jelentés = keretJelentés(kezdő(h), h.data);
  ír(jelentés);
  return jelentés.some(x => x.hibák.length) ? 1 : 0;
}

/** An unparsable answer counts as a wrong one: the same question comes again. */
function válaszSor(sor: string): Válasz {
  try { return JSON.parse(sor) as Válasz; } catch { return null as unknown as Válasz; }
}

async function auto(h: Hívás): Promise<number> {
  const világ = kezdő(h);
  const irányítás = Object.fromEntries(stratégiaPárok(h.o, világ).map(([id, s, eredeti]) => {
    if (s !== 'taktikai_ai' && s !== 'egyszeru' && s !== 'kulso') throw new SimHiba(`--strategia ${eredeti}: taktikai_ai / egyszeru / kulso`);
    return [id, s as Irányító];
  }));
  const harc = autoHarc(világ, h.data, { irányítás, ...futásOpciók(h.o) });
  const sorok = createInterface({ input: process.stdin })[Symbol.asyncIterator]();
  let r = harc.next();
  while (!r.done) {
    írSor({ kérdés: r.value });
    const sor = await sorok.next();
    if (sor.done) throw new SimHiba('auto: a külső irányító nem válaszolt (stdin vége)');
    r = harc.next(válaszSor(sor.value));
  }
  naplótÍr(h.o, r.value.napló);
  írSor({ eredmény: harcÖsszegzés(r.value, h.data) });
  return 0;
}

function monte(h: Hívás): number {
  const naplóSeed = h.o['--naplo-seed'];
  if (naplóSeed !== undefined && !h.o['--naplo']) throw new SimHiba('--naplo-seed mellé --naplo kell');
  const n = számOpció(h.o['--n']) ?? 1000;
  if (!Number.isInteger(n) || n < 1) throw new SimHiba('--n: pozitív egész');
  const világ = kezdő(h);
  // id=fajl.json: a state-dependent strategy (sim/szabaly-strategia.ts), the harcos is egyszeru otherwise.
  const stratégia: Record<string, Stratégia> = {};
  const irányítás: Record<string, Irányító> = {};
  for (const [id, s, eredeti] of stratégiaPárok(h.o, világ)) {
    if (s?.endsWith('.json')) {
      stratégia[id] = stratégiaEllenőrzés(olvasJson(s));
      irányítás[id] = 'egyszeru';
    } else if (s === 'taktikai_ai' || s === 'egyszeru') {
      irányítás[id] = s;
    } else {
      throw new SimHiba(`--strategia ${eredeti}: taktikai_ai / egyszeru / <stratégia>.json`);
    }
  }
  const eredmény = monteCarlo(világ, h.data, {
    irányítás, stratégia, n, seedTól: számOpció(h.o['--seed-tol']), ...futásOpciók(h.o),
    futásonként: (seed, r) => { if (String(seed) === naplóSeed) naplótÍr(h.o, r.napló); },
  });
  const győzelem = Object.entries(eredmény.győzelem).map(([k, v]) => `${k} ${százalék(v)}`).join(', ');
  összefoglaló([
    `${eredmény.n} harc - győzelem: ${győzelem}; kör: átlag ${eredmény.körök.átlag}, medián ${eredmény.körök.medián}`,
    ...Object.entries(eredmény.oldalak).map(([oldal, s]) =>
      `  oldal ${oldal} (${s.létszám} fő): talpon átl. ${s.átlagTalpon}, kiesett átl. ${s.átlagKiesett}, átl. ÉP ${százalék(s.átlagÉpArány, 0)}`),
    ...Object.entries(eredmény.harcosok).map(([id, s]) =>
      `  ${id} (oldal ${s.oldal}): túlélt ${százalék(s.túlélt)}, halott ${százalék(s.halott)}, átl. ÉP ${százalék(s.átlagÉpArány, 0)}`),
  ]);
  ír(eredmény);
  return 0;
}

function kombo(h: Hívás): number {
  const világ = kezdő(h);
  const ki = kiKell(h.o);
  harcos(világ, ki);
  const szabály = kombóSzabály(h.o['--szabaly'], '--szabaly');
  const eredmény = kombóKeresés(világ, h.data, {
    ki, szabály, maxKör: számOpció(h.o['--max-kor']), seedTól: számOpció(h.o['--seed-tol']),
    n: nemNegatívEgész(h.o, '--n', 100) || 1, top: nemNegatívEgész(h.o, '--top', 8), nDöntő: nemNegatívEgész(h.o, '--n-donto', 200) || 1,
  });
  összefoglaló([
    `${eredmény.kombóSzám} kombó (${szabály}), legjobb 10:`,
    ...eredmény.szűrés.slice(0, 10).map(s => `  ${százalék(s.győzelem)} ±${(s.hibahatár * 100).toFixed(1)}  ${s.kombó}`),
    ...(eredmény.döntő ? ['körmérkőzés:', ...eredmény.döntő.rangsor.map(r => `  ${százalék(r.átlagGyőzelem)}  ${r.kombó}`)] : []),
  ]);
  ír(eredmény);
  return 0;
}

const FORGATÓKÖNYV_VÉG = '.forgatokonyv.json';

/** `fájl`: a folder of *.forgatokonyv.json (the helyzetkészlet) or one file. */
function strategiaKereses(h: Hívás): number {
  const fájlok = statSync(h.fájl).isDirectory()
    ? readdirSync(h.fájl).filter(f => f.endsWith(FORGATÓKÖNYV_VÉG)).sort().map(f => resolve(h.fájl, f))
    : [h.fájl];
  const ki = kiKell(h.o);
  const szabály = kombóSzabály(h.o['--szabaly'], '--szabaly');
  const helyzetek = fájlok.map(f => ({ név: f.split('/').pop()!.replace(FORGATÓKÖNYV_VÉG, ''), világ: forgatókönyvFájl(f, h.data) }));
  for (const x of helyzetek) harcos(x.világ, ki);
  const e = stratégiaKeresés(h.data, {
    helyzetek, ki, szabály, n: számOpció(h.o['--n']) ?? 40, jelölt: számOpció(h.o['--jelolt']) ?? 15,
    nVégső: számOpció(h.o['--n-vegso']) ?? 300, maxKör: számOpció(h.o['--max-kor']),
  });
  const hármas = (x: { nincs: number; taktikai_ai: number; stratégia: number }, tizedes: number) =>
    `nincs ${százalék(x.nincs, tizedes)}, taktikai_ai ${százalék(x.taktikai_ai, tizedes)}, stratégia ${százalék(x.stratégia, tizedes)}`;
  összefoglaló([
    `${szabály}: ${e.kombóSzám} kombó, stratégia:`,
    ...Object.entries(e.stratégia).map(([állapot, kombó]) => `  ${állapot}: ${kombó}`),
    ...e.helyzetek.map(x => `  ${x.helyzet}: ${hármas(x, 0)}`),
    `  átlag: ${hármas(e.átlag, 1)}`,
  ]);
  ír(e);
  return 0;
}

const PARANCSOK: Record<string, (h: Hívás) => number | Promise<number>> = {
  run, step, replay, allapot, nezet, ellenoriz, auto, monte, kombo, 'strategia-kereses': strategiaKereses,
};
/** These report the creation limits themselves, or work on a prepared scenario set. */
const KERET_ELLENŐRZÉS_NÉLKÜL = ['ellenoriz', 'strategia-kereses'];

function keretEllenőrzés(h: Hívás, szigorú: boolean) {
  const hibák = keretFigyelmeztetések(forgatókönyvFájl(h.fájl, h.data), h.data);
  if (!hibák.length) return;
  if (szigorú) throw new SimHiba(`keret-túllépés (--szigoru): ${hibák.join('; ')}`);
  összefoglaló(['figyelmeztetés - keret-túllépés (részletek: ellenoriz):', ...hibák.map(x => `  ${x}`)]);
}

async function main(argv: string[]): Promise<number> {
  const { helyek: [parancs, fájl, másik], érték: o, kapcsoló } = argumentumok(argv);
  if (!parancs || !fájl) throw new SimHiba('használat: run | step | replay | allapot <forgatókönyv.json> ... (l. cli.ts fejléc)');
  const futtató = PARANCSOK[parancs];
  if (!futtató) throw new SimHiba(`ismeretlen parancs: "${parancs}"`);
  const data = loadGameDataSync(o['--data'] ?? resolve(dirname(fileURLToPath(import.meta.url)), '../../../data'));
  const hívás: Hívás = { data, o, tiszta: kapcsoló.has('--tiszta'), fájl, másik };
  if (!KERET_ELLENŐRZÉS_NÉLKÜL.includes(parancs)) keretEllenőrzés(hívás, kapcsoló.has('--szigoru'));
  return futtató(hívás);
}

main(process.argv.slice(2)).then(code => { process.exitCode = code; }, (e: unknown) => {
  process.stderr.write(JSON.stringify({ hiba: e instanceof Error ? e.message : String(e) }) + '\n');
  process.exitCode = e instanceof SimHiba ? 2 : 3;
});
