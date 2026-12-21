import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { createReadStream, existsSync, readFileSync, statSync, readdirSync } from 'fs';
import { execSync } from 'child_process';
import type { Plugin } from 'vite';
import { BASE_PATH, REPO_BLOB_BASE, REPO_RAW_BASE } from './site.config';

/** Check if generated tables are newer than all inputs (YAML / JSON sources + generator code, incl. code/fegyvergenerator) */
function tablesAreFresh(dataDir: string): boolean {
  const marker = path.join(dataDir, 'tables', '.generated_marker');
  if (!existsSync(marker)) return false;
  const markerMtime = statSync(marker).mtimeMs;

  // Find newest YAML source mtime (recursive)
  const sourcesDir = path.join(dataDir, 'sources');
  function newestYaml(dir: string): number {
    let newest = 0;
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) newest = Math.max(newest, newestYaml(full));
      else if (entry.name.endsWith('.yaml') || entry.name.endsWith('.yml') || entry.name.endsWith('.json'))
        newest = Math.max(newest, statSync(full).mtimeMs);
    }
    return newest;
  }

  // A generátor kód (generate_tables.py + gen/*.py + code/fegyvergenerator/*.py + parameterek.yaml) változása is elavulttá teszi a táblákat
  function newestGeneratorCode(): number {
    let newest = statSync(path.join(dataDir, 'generate_tables.py')).mtimeMs;
    const dirs: [string, (n: string) => boolean][] = [
      [path.join(dataDir, 'gen'), n => n.endsWith('.py')],
      [path.join(dataDir, '..', 'code', 'fegyvergenerator'), n => n.endsWith('.py') || n === 'parameterek.yaml'],
    ];
    for (const [dir, illik] of dirs) {
      if (!existsSync(dir)) continue;
      for (const entry of readdirSync(dir)) {
        if (illik(entry)) newest = Math.max(newest, statSync(path.join(dir, entry)).mtimeMs);
      }
    }
    return newest;
  }

  return markerMtime > Math.max(newestYaml(sourcesDir), newestGeneratorCode());
}

function serveDataPlugin(): Plugin {
  const dataDir = path.resolve(__dirname, '../../data');
  const generateScript = path.join(dataDir, 'generate_tables.py');
  const metadataScript = path.resolve(__dirname, 'scripts/generate_metadata.py');
  const metaPath = path.resolve(__dirname, 'public/metadata.json');

  return {
    name: 'serve-data',
    config() {
      // Generate tables + metadata BEFORE define is resolved - skip if already fresh
      if (existsSync(generateScript)) {
        if (tablesAreFresh(dataDir)) {
          console.log('[serve-data] Tables are fresh, skipping generation.');
        } else {
          console.log('[serve-data] Generating tables from YAML sources...');
          execSync(`python3 "${generateScript}"`, { cwd: dataDir, stdio: 'inherit' });
        }
      }
      if (existsSync(metadataScript)) {
        execSync(`python3 "${metadataScript}"`, { cwd: __dirname, stdio: 'inherit' });
      }

      // Read version and inject as define
      let version = '?';
      if (existsSync(metaPath)) {
        try {
          const meta = JSON.parse(readFileSync(metaPath, 'utf-8'));
          version = meta.version ?? '?';
        } catch { /* ignore */ }
      }

      return {
        define: {
          __APP_VERSION__: JSON.stringify(version),
          __REPO_BLOB_BASE__: JSON.stringify(REPO_BLOB_BASE),
          __REPO_RAW_BASE__: JSON.stringify(REPO_RAW_BASE),
        },
      };
    },
    configureServer(server) {
      server.middlewares.use(`${BASE_PATH}data`, (req, res, next) => {
        // A query stringet (pl. a cache-busting `?v=`) le kell vágni a fájl feloldás előtt
        const urlPath = (req.url ?? '').split('?')[0];
        const filePath = path.join(dataDir, urlPath);
        if (existsSync(filePath)) {
          const ext = path.extname(filePath);
          const mime: Record<string, string> = { '.json': 'application/json', '.yaml': 'text/yaml', '.yml': 'text/yaml' };
          res.setHeader('Content-Type', mime[ext] ?? 'text/plain');
          createReadStream(filePath).pipe(res);
        } else {
          next();
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), serveDataPlugin()],
  base: BASE_PATH,
  // Single-bundle app (~810 kB minified): raise Vite's 500 kB chunk warning threshold
  build: { chunkSizeWarningLimit: 1000 },
  server: {
    host: true,
    watch: { usePolling: true, interval: 500 },
  },
});
