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
import { autoHarc, type Irányító, type Válasz } from './auto';
import { jelenet, keretJelentés } from './strategia';
import { monteCarlo, tisztaVilág } from './montecarlo';
import { KOMBÓ_SZABÁLYOK, kombóKeresés, type KombóSzabály } from './kombo';
import { stratégiaEllenőrzés, type Stratégia } from './szabaly-strategia';
import { stratégiaKeresés } from './strategia-kereses';
import { SimHiba } from './kocka';
import { forgatókönyvFájl, harcos, type Világ } from './vilag';
import { keretHibaSzöveg, keretHibák } from '../engine/keret/szabalyhuseg';
import { futtat, végrehajt, visszajátszik, type Lépés, type NaplóBejegyzés } from './feloldas';

const olvasJson = (p: string): unknown => JSON.parse(readFileSync(p, 'utf-8'));
const ki = (x: unknown) => process.stdout.write(JSON.stringify(x, null, 2) + '\n');

function opció(args: string[], név: string): string | undefined {
  const i = args.indexOf(név);
  if (i < 0) return undefined;
  const v = args[i + 1];
  if (v === undefined) throw new SimHiba(`${név}: érték hiányzik`);
  args.splice(i, 2);
  return v;
}

/** Fast-forward a world through a journal (its dice forced). Throws if the current rules disagree. */
function előreteker(világ: Világ, napló: NaplóBejegyzés[], data: GameData): Világ {
  for (const b of napló) világ = végrehajt(világ, b.lépés, b.n, data, b.dobások.map(d => d.érték)).világ;
  return világ;
}

async function main(argv: string[]): Promise<number> {
  const args = [...argv];
  const dataRoot = opció(args, '--data') ?? resolve(dirname(fileURLToPath(import.meta.url)), '../../../data');
  const naplóÚt = opció(args, '--naplo');
  const lépésN = opció(args, '--lepes');
  const harcosId = opció(args, '--harcos');
  const stratégia = opció(args, '--strategia');
  const maxKör = opció(args, '--max-kor');
  const haldoklásKör = opció(args, '--haldoklas-kor');
  const n = opció(args, '--n');
  const seedTól = opció(args, '--seed-tol');
  const naplóSeed = opció(args, '--naplo-seed');
  const kiId = opció(args, '--ki');
  const szabály = opció(args, '--szabaly');
  const top = opció(args, '--top');
  const nDöntő = opció(args, '--n-donto');
  const jelölt = opció(args, '--jelolt');
  const nVégső = opció(args, '--n-vegso');
  const kapcsoló = (név: string) => { const i = args.indexOf(név); if (i >= 0) args.splice(i, 1); return i >= 0; };
  const tiszta = kapcsoló('--tiszta');
  const szigorú = kapcsoló('--szigoru');
  const [parancs, fkÚt, másik] = args;
  if (!parancs || !fkÚt) throw new SimHiba('használat: run | step | replay | allapot <forgatókönyv.json> ... (l. cli.ts fejléc)');
  const data = loadGameDataSync(dataRoot);
  if (parancs === 'strategia-kereses') {
    // fkÚt: a folder of *.forgatokonyv.json (the helyzetkészlet) or one file.
    const fájlok = statSync(fkÚt).isDirectory()
      ? readdirSync(fkÚt).filter(f => f.endsWith('.forgatokonyv.json')).sort().map(f => resolve(fkÚt, f)) : [fkÚt];
    if (!kiId) throw new SimHiba('--ki <harcos id> kell');
    const sz = (szabály ?? 'mai') as KombóSzabály;
    if (!KOMBÓ_SZABÁLYOK.includes(sz)) throw new SimHiba(`--szabaly: ${KOMBÓ_SZABÁLYOK.join(' / ')}`);
    const helyzetek = fájlok.map(f => ({ név: f.split('/').pop()!.replace('.forgatokonyv.json', ''), világ: forgatókönyvFájl(f, data) }));
    for (const h of helyzetek) harcos(h.világ, kiId);
    const e = stratégiaKeresés(data, { helyzetek, ki: kiId, szabály: sz, n: n ? Number(n) : 40, jelölt: jelölt ? Number(jelölt) : 15,
      nVégső: nVégső ? Number(nVégső) : 300, maxKör: maxKör ? Number(maxKör) : undefined });
    process.stderr.write(`${sz}: ${e.kombóSzám} kombó, stratégia:\n${Object.entries(e.stratégia).map(([á, k]) => `  ${á}: ${k}`).join('\n')}\n`
      + e.helyzetek.map(h => `  ${h.helyzet}: nincs ${(h.nincs * 100).toFixed(0)}%, taktikai_ai ${(h.taktikai_ai * 100).toFixed(0)}%, stratégia ${(h.stratégia * 100).toFixed(0)}%`).join('\n')
      + `\n  átlag: nincs ${(e.átlag.nincs * 100).toFixed(1)}%, taktikai_ai ${(e.átlag.taktikai_ai * 100).toFixed(1)}%, stratégia ${(e.átlag.stratégia * 100).toFixed(1)}%\n`);
    ki(e);
    return 0;
  }
  const betöltött = forgatókönyvFájl(fkÚt, data);
  const kezdő = tiszta ? tisztaVilág(betöltött, data) : betöltött;
  if (parancs !== 'ellenoriz') {
    const hibák = betöltött.harcosok.flatMap(h => keretHibák(data, h.karakter).map(x => `${h.id}: ${keretHibaSzöveg(x)}`));
    if (hibák.length && szigorú) throw new SimHiba(`keret-túllépés (--szigoru): ${hibák.join('; ')}`);
    if (hibák.length) process.stderr.write(`figyelmeztetés - keret-túllépés (részletek: ellenoriz):\n  ${hibák.join('\n  ')}\n`);
  }

  switch (parancs) {
    case 'run': {
      if (!másik) throw new SimHiba('run: lépések.json kell');
      const lépések = olvasJson(másik) as Lépés[];
      if (!Array.isArray(lépések)) throw new SimHiba('lépések.json: tömb kell');
      const { napló } = futtat(kezdő, lépések, data);
      if (naplóÚt) writeFileSync(naplóÚt, JSON.stringify(napló, null, 2) + '\n');
      ki(napló);
      return 0;
    }
    case 'step': {
      const napló: NaplóBejegyzés[] = naplóÚt && existsSync(naplóÚt) ? olvasJson(naplóÚt) as NaplóBejegyzés[] : [];
      let világ = előreteker(kezdő, napló, data);
      for await (const sor of createInterface({ input: process.stdin })) {
        if (!sor.trim()) continue;
        try {
          const r = végrehajt(világ, JSON.parse(sor) as Lépés, napló.length, data);
          világ = r.világ;
          napló.push(r.bejegyzés);
          if (naplóÚt) writeFileSync(naplóÚt, JSON.stringify(napló, null, 2) + '\n');
          process.stdout.write(JSON.stringify(r.bejegyzés) + '\n');
        } catch (e) {
          if (!(e instanceof SimHiba) && !(e instanceof SyntaxError)) throw e;
          process.stdout.write(JSON.stringify({ hiba: e.message }) + '\n');
        }
      }
      return 0;
    }
    case 'replay': {
      if (!másik) throw new SimHiba('replay: napló.json kell');
      const eltérések = visszajátszik(kezdő, olvasJson(másik) as NaplóBejegyzés[], data);
      ki({ rendben: eltérések.length === 0, eltérések });
      return eltérések.length === 0 ? 0 : 1;
    }
    case 'allapot': {
      const napló = másik ? olvasJson(másik) as NaplóBejegyzés[] : [];
      const világ = előreteker(kezdő, lépésN === undefined ? napló : napló.slice(0, Number(lépésN)), data);
      ki(harcosId ? harcos(világ, harcosId).karakter : világ);
      return 0;
    }
    case 'auto': {
      const irányítás = Object.fromEntries((stratégia ?? '').split(',').filter(Boolean).map(x => {
        const [id, s] = x.split('=');
        if (s !== 'taktikai_ai' && s !== 'egyszeru' && s !== 'kulso') throw new SimHiba(`--strategia ${x}: taktikai_ai / egyszeru / kulso`);
        harcos(kezdő, id);
        return [id, s as Irányító];
      }));
      const it = autoHarc(kezdő, data, { irányítás, maxKör: maxKör ? Number(maxKör) : undefined, haldoklásKör: haldoklásKör ? Number(haldoklásKör) : undefined });
      let r = it.next();
      const sorok = createInterface({ input: process.stdin })[Symbol.asyncIterator]();
      while (!r.done) {
        process.stdout.write(JSON.stringify({ kérdés: r.value }) + '\n');
        const sor = await sorok.next();
        if (sor.done) throw new SimHiba('auto: a külső irányító nem válaszolt (stdin vége)');
        let válasz: Válasz;
        try { válasz = JSON.parse(sor.value) as Válasz; } catch { válasz = null as unknown as Válasz; }
        r = it.next(válasz);
      }
      const { világ, napló, győztes, kör } = r.value;
      if (naplóÚt) writeFileSync(naplóÚt, JSON.stringify(napló, null, 2) + '\n');
      process.stdout.write(JSON.stringify({ eredmény: { győztes, kör, lépések: napló.length, harcosok: jelenet(világ, data).harcosok.map(h => ({ id: h.id, oldal: h.oldal, halott: h.halott, harcképtelen: h.harcképtelen, ÉP: h.ÉP })) } }) + '\n');
      return 0;
    }
    case 'monte': {
      if (naplóSeed !== undefined && !naplóÚt) throw new SimHiba('--naplo-seed mellé --naplo kell');
      const darab = n ? Number(n) : 1000;
      if (!Number.isInteger(darab) || darab < 1) throw new SimHiba('--n: pozitív egész');
      // id=fajl.json: a state-dependent strategy (sim/szabaly-strategia.ts), the harcos is egyszeru otherwise.
      const stratégiák: Record<string, Stratégia> = {};
      const irányítás = Object.fromEntries((stratégia ?? '').split(',').filter(Boolean).map(x => {
        const [id, st] = x.split('=');
        harcos(kezdő, id);
        if (st?.endsWith('.json')) { stratégiák[id] = stratégiaEllenőrzés(JSON.parse(readFileSync(st, 'utf-8'))); return [id, 'egyszeru' as Irányító]; }
        if (st !== 'taktikai_ai' && st !== 'egyszeru') throw new SimHiba(`--strategia ${x}: taktikai_ai / egyszeru / <stratégia>.json`);
        return [id, st as Irányító];
      }));
      const eredmény = monteCarlo(kezdő, data, {
        irányítás, stratégia: stratégiák, n: darab, seedTól: seedTól ? Number(seedTól) : undefined,
        maxKör: maxKör ? Number(maxKör) : undefined, haldoklásKör: haldoklásKör ? Number(haldoklásKör) : undefined,
        futásonként: (seed, r) => { if (naplóÚt && String(seed) === naplóSeed) writeFileSync(naplóÚt, JSON.stringify(r.napló, null, 2) + '\n'); },
      });
      const sor = (x: Record<string, number>) => Object.entries(x).map(([k, v]) => `${k} ${(v * 100).toFixed(1)}%`).join(', ');
      process.stderr.write(`${eredmény.n} harc - győzelem: ${sor(eredmény.győzelem)}; kör: átlag ${eredmény.körök.átlag}, medián ${eredmény.körök.medián}\n`
        + Object.entries(eredmény.oldalak).map(([o, s]) => `  oldal ${o} (${s.létszám} fő): talpon átl. ${s.átlagTalpon}, kiesett átl. ${s.átlagKiesett}, átl. ÉP ${(s.átlagÉpArány * 100).toFixed(0)}%`).join('\n') + '\n'
        + Object.entries(eredmény.harcosok).map(([id, h]) => `  ${id} (oldal ${h.oldal}): túlélt ${(h.túlélt * 100).toFixed(1)}%, halott ${(h.halott * 100).toFixed(1)}%, átl. ÉP ${(h.átlagÉpArány * 100).toFixed(0)}%`).join('\n') + '\n');
      ki(eredmény);
      return 0;
    }
    case 'kombo': {
      if (!kiId) throw new SimHiba('--ki <harcos id> kell');
      harcos(kezdő, kiId);
      const sz = (szabály ?? 'mai') as KombóSzabály;
      if (!KOMBÓ_SZABÁLYOK.includes(sz)) throw new SimHiba(`--szabaly: ${KOMBÓ_SZABÁLYOK.join(' / ')}`);
      const szám = (x: string | undefined, alap: number, név: string) => {
        const v = x === undefined ? alap : Number(x);
        if (!Number.isInteger(v) || v < 0) throw new SimHiba(`${név}: nem negatív egész`);
        return v;
      };
      const eredmény = kombóKeresés(kezdő, data, { ki: kiId, szabály: sz, n: szám(n, 100, '--n') || 1, top: szám(top, 8, '--top'),
        nDöntő: szám(nDöntő, 200, '--n-donto') || 1, maxKör: maxKör ? Number(maxKör) : undefined, seedTól: seedTól ? Number(seedTól) : undefined });
      process.stderr.write(`${eredmény.kombóSzám} kombó (${sz}), legjobb 10:\n`
        + eredmény.szűrés.slice(0, 10).map(s => `  ${(s.győzelem * 100).toFixed(1)}% ±${(s.hibahatár * 100).toFixed(1)}  ${s.kombó}`).join('\n') + '\n'
        + (eredmény.döntő ? `körmérkőzés:\n${eredmény.döntő.rangsor.map(r => `  ${(r.átlagGyőzelem * 100).toFixed(1)}%  ${r.kombó}`).join('\n')}\n` : ''));
      ki(eredmény);
      return 0;
    }
    case 'nezet': {
      const napló = másik ? olvasJson(másik) as NaplóBejegyzés[] : [];
      ki(jelenet(előreteker(kezdő, napló, data), data));
      return 0;
    }
    case 'ellenoriz': {
      const jelentés = keretJelentés(kezdő, data);
      ki(jelentés);
      return jelentés.some(h => h.hibák.length) ? 1 : 0;
    }
    default: throw new SimHiba(`ismeretlen parancs: "${parancs}"`);
  }
}

main(process.argv.slice(2)).then(code => { process.exitCode = code; }, (e: unknown) => {
  process.stderr.write(JSON.stringify({ hiba: e instanceof Error ? e.message : String(e) }) + '\n');
  process.exitCode = e instanceof SimHiba ? 2 : 3;
});
