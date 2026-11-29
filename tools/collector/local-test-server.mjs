// Runs worker.js on this computer with a real SQLite file, for testing. Not for production.
// node tools/collector/local-test-server.mjs [port]
import http from 'node:http'; import fs from 'node:fs'; import { DatabaseSync } from 'node:sqlite';
import worker from './worker.js';
const port = +process.argv[2] || 8791;
const db = new DatabaseSync(':memory:'); db.exec(fs.readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));
const stmt = (sql, args = []) => ({ sql, args,
  bind: (...a) => stmt(sql, a),
  first: async () => db.prepare(sql).get(...args) ?? null,
  run: async () => { db.prepare(sql).run(...args); return { success: true }; },
  all: async () => ({ results: db.prepare(sql).all(...args) }) });
const DB = { prepare: (sql) => stmt(sql), batch: async (list) => { db.exec('BEGIN'); try { for (const s of list) db.prepare(s.sql).run(...s.args); db.exec('COMMIT'); } catch (e) { db.exec('ROLLBACK'); throw e; } } };
export const issues = [];
const realFetch = globalThis.fetch;
globalThis.fetch = async (u, o) => { if (String(u).startsWith('https://api.github.com/')) { issues.push({ url: String(u), body: JSON.parse(o.body) }); return new Response(JSON.stringify({ number: issues.length }), { status: 201 }); } return realFetch(u, o); };
const env = { DB, ALLOW_ORIGINS: 'http://127.0.0.1:8777', ADMIN_KEY: 'test-key', GITHUB_TOKEN: 'fake', GITHUB_REPO: 'owner/repo' };
http.createServer(async (req, res) => {
  const chunks = []; for await (const c of req) chunks.push(c);
  if (req.url === '/_issues') { res.setHeader('Content-Type', 'application/json'); return res.end(JSON.stringify(issues)); }
  if (req.url === '/_prune') { const p = []; await worker.scheduled({}, env, { waitUntil: (x) => p.push(x) }); await Promise.all(p); return res.end('ok'); }
  const pending = [];
  const r = await worker.fetch(new Request('http://127.0.0.1:' + port + req.url, { method: req.method, headers: req.headers, body: ['GET', 'HEAD', 'OPTIONS'].includes(req.method) ? undefined : Buffer.concat(chunks) }), env, { waitUntil: (p) => pending.push(p) });
  await Promise.all(pending);
  res.writeHead(r.status, Object.fromEntries(r.headers)); res.end(Buffer.from(await r.arrayBuffer()));
}).listen(port, '127.0.0.1', () => console.log('collector test server on ' + port));
