/**
 * MCP stdio server (F4f): one JSON-RPC message per stdin line, one response per stdout line (nothing else on stdout).
 * Build: `npm run sim:build` → dist-sim/sim-mcp.mjs; config: the repo's .mcp.json. Core: sim/mcp.ts.
 *   node sim-mcp.mjs [--data <repo data/ folder>]   (default: next to the bundle, ../../../data)
 */
import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';
import { createInterface } from 'readline';
import { loadGameDataSync } from './load-gamedata';
import { mcpKezelő, type Kérés } from './mcp';

const args = process.argv.slice(2);
const i = args.indexOf('--data');
// The bundle is web/karakter/dist-sim/sim-mcp.mjs: relative paths in tool calls mean the repo root, whatever the
// client's working directory is (Claude Desktop does not start servers in the repo).
const repó = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const data = loadGameDataSync(i >= 0 ? args[i + 1] : resolve(repó, 'data'));
const kezel = mcpKezelő(data, repó);

for await (const sor of createInterface({ input: process.stdin })) {
  if (!sor.trim()) continue;
  let k: Kérés;
  try { k = JSON.parse(sor) as Kérés; } catch {
    process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'JSON parse hiba' } }) + '\n');
    continue;
  }
  let v: Record<string, unknown> | null;
  try { v = kezel(k); } catch (e) {
    v = { jsonrpc: '2.0', id: k?.id ?? null, error: { code: -32603, message: (e as Error).message } };
  }
  if (v) process.stdout.write(JSON.stringify(v) + '\n');
}
