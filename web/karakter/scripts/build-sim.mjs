// Bundle the headless sim CLI (src/sim/cli.ts) into one Node ESM file: dist-sim/sim.mjs.
// configFile: false - the app's vite.config (table generation, build counter) must not run here.
import { build } from 'vite';

await build({
  configFile: false,
  logLevel: 'warn',
  publicDir: false,
  build: {
    ssr: 'src/sim/cli.ts',
    outDir: 'dist-sim',
    emptyOutDir: false,
    target: 'node20',
    rollupOptions: { output: { entryFileNames: 'sim.mjs' } },
  },
});
