// Vite dev server for the studio (TypeScript step 4).
//   npm run dev     opens http://localhost:5173/ with the studio running straight from the TypeScript in src/v3.
//                   Save a .ts file and the page reloads by itself. Nothing is written to site/v3.
//   npm run build   builds site/v3 for GitHub Pages (tsc, then the inline scripts, then the saved-copy list sw.js).
//
// Why the studio files are NOT bundled by Vite (measured 1 Dec 2026): a Vite/Rolldown build of src/v3 changed the code
// in all 28 files (const became var, imports were reordered, a preload helper was added to every lazy import), so it
// would no longer be the code the 616 tests check. The studio already loads each heavy part only when it is used,
// so each file stays its own request with the same name, and sw.js keeps working. Vite builds new pages (step 5, the
// teacher and admin portals) normally.
import { defineConfig, transformWithOxc, type Plugin } from 'vite';
import fs from 'node:fs';
import path from 'node:path';

const root = import.meta.dirname;
const site = path.join(root, 'site/v3');
const src = path.join(root, 'src/v3');

/** The .ts file a page request is built from, if there is one (site/v3/studio-page.js comes from src/v3/studio-page.ts). */
function sourceOf(id: string): string | null {
  const file = id.split('?')[0];
  if (path.dirname(file) !== site || !file.endsWith('.js')) return null;
  const ts = path.join(src, path.basename(file, '.js') + '.ts');
  return fs.existsSync(ts) ? ts : null;
}

async function compile(ts: string): Promise<string> {
  const out = await transformWithOxc(fs.readFileSync(ts, 'utf8'), ts, { lang: 'ts' });
  return out.code;
}

function studioFromSource(): Plugin {
  return {
    name: 'studio-from-typescript',
    apply: 'serve',
    async load(id) {
      const ts = sourceOf(id);
      return ts ? compile(ts) : null;
    },
    // The small scripts inside index.html come from src/v3/inline-*.ts, the same way "npm run build" puts them in.
    async transformIndexHtml(html) {
      const tags = [...html.matchAll(/(<script\b[^>]*\bdata-src="src\/v3\/(inline-[\w-]+)\.ts"[^>]*>)[\s\S]*?(<\/script>)/g)];
      for (const [all, open, name, close] of tags) {
        const code = (await compile(path.join(src, name + '.ts'))).replace(/\nexport \{\};?\s*$/, '\n');
        html = html.replace(all, () => open + '\n' + code + close);
      }
      return html;
    },
    configureServer(server) {
      server.watcher.add(src);
      server.watcher.on('change', file => {
        if (file.startsWith(src) && file.endsWith('.ts')) server.ws.send({ type: 'full-reload' });
      });
    },
  };
}

export default defineConfig({
  root: site,
  publicDir: false,
  appType: 'mpa',
  plugins: [studioFromSource()],
  server: { port: 5173, open: false, fs: { allow: [root] } },
  optimizeDeps: { noDiscovery: true, include: [] },
});
