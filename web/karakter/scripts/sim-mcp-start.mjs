// Start the headless sim MCP server (.mcp.json): check Node + node_modules, build dist-sim, then run dist-sim/sim-mcp.mjs.
// No dependencies, so it runs on a fresh clone too. If something is missing (or the build fails), a minimal MCP server
// starts instead, with one tool whose description says what is wrong and what to do - so the agent can tell the user
// (a failed process would only show "failed" in the client). stdout carries only JSON-RPC; build output goes to stderr.
import { existsSync } from 'fs';
import { dirname, resolve } from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import { spawnSync } from 'child_process';
import { createInterface } from 'readline';

const karakter = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const NODE_MIN = 20;

function hiba() {
  const major = Number(process.versions.node.split('.')[0]);
  if (major < NODE_MIN) return `Node ${process.versions.node} túl régi: legalább Node ${NODE_MIN} kell (ajánlott 22).`;
  if (!existsSync(resolve(karakter, 'node_modules/vite/package.json'))) {
    return 'Hiányzik a web/karakter/node_modules (friss clone?). Teendő: cd web/karakter && npm ci - utána az MCP szerver újraindítása (Claude Code: /mcp).';
  }
  const b = spawnSync(process.execPath, ['scripts/build-sim.mjs'], { cwd: karakter, encoding: 'utf-8' });
  process.stderr.write((b.stdout ?? '') + (b.stderr ?? ''));
  if (b.status !== 0) {
    const ok = (b.stderr || b.stdout || String(b.error ?? '')).trim().split('\n').slice(0, 8).join('\n');
    return `A sim build (npm run sim:build, web/karakter) elbukott:\n${ok}\nTeendő: a hiba javítása (gyakran: cd web/karakter && npm ci), utána az MCP szerver újraindítása.`;
  }
  return null;
}

const ok = hiba();
if (!ok) {
  await import(pathToFileURL(resolve(karakter, 'dist-sim/sim-mcp.mjs')).href);
} else {
  process.stderr.write(`szilank-sim: ${ok}\n`);
  const eszköz = { name: 'szilank_sim_nem_elerheto', description: `A szilank-sim MCP szerver nem indult. ${ok}`,
    inputSchema: { type: 'object', properties: {} } };
  const ki = (v) => process.stdout.write(JSON.stringify(v) + '\n');
  for await (const sor of createInterface({ input: process.stdin })) {
    if (!sor.trim()) continue;
    let k;
    try { k = JSON.parse(sor); } catch { ki({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'JSON parse hiba' } }); continue; }
    if (k?.id === undefined) continue;
    const válasz = (result) => ki({ jsonrpc: '2.0', id: k.id, result });
    if (k.method === 'initialize') {
      válasz({ protocolVersion: k.params?.protocolVersion ?? '2025-06-18', capabilities: { tools: {} },
        serverInfo: { name: 'szilank-sim', version: '0.0.0-nem-elerheto' }, instructions: eszköz.description });
    } else if (k.method === 'ping') válasz({});
    else if (k.method === 'tools/list') válasz({ tools: [eszköz] });
    else if (k.method === 'tools/call') válasz({ content: [{ type: 'text', text: ok }], isError: true });
    else ki({ jsonrpc: '2.0', id: k.id, error: { code: -32601, message: `ismeretlen metódus: ${k.method}` } });
  }
}
