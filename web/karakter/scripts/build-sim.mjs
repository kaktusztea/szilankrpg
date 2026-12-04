// Bundle the headless sim CLI (src/sim/cli.ts → dist-sim/sim.mjs) and MCP server (src/sim/mcp-main.ts → dist-sim/sim-mcp.mjs),
// Node ESM; shared code goes to dist-sim/chunks/.
// configFile: false - the app's vite.config (table generation, build counter) must not run here.
import { build } from 'vite';

await build({
  configFile: false,
  logLevel: 'warn',
  publicDir: false,
  build: {
    ssr: true,
    outDir: 'dist-sim',
    emptyOutDir: false,
    target: 'node20',
    rollupOptions: {
      input: { sim: 'src/sim/cli.ts', 'sim-mcp': 'src/sim/mcp-main.ts' },
      output: { entryFileNames: '[name].mjs', chunkFileNames: 'chunks/[name]-[hash].mjs' },
    },
  },
});
