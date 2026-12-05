// Checks robots.txt, sitemap.xml and llms.txt. (c) 2026 Parminder Singh. All rights reserved.
import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
const rd = f => fs.readFileSync(path.join(root, f), 'utf8');
const BASE = 'https://singholinilabs.github.io/functions-lab/';
const robots = rd('site/robots.txt'), sitemap = rd('site/sitemap.xml'), llms = rd('site/llms.txt');

// robots groups
const groups = {}; let cur = null;
for (const line of robots.split('\n')) {
  const m = line.match(/^User-agent:\s*(.+)$/i); if (m) { cur = m[1].trim(); groups[cur] = groups[cur] || []; continue; }
  const r = line.match(/^(Allow|Disallow):\s*(.*)$/i); if (r && cur) groups[cur].push([r[1], r[2]]);
}
for (const bot of ['GPTBot', 'ClaudeBot', 'Google-Extended', 'CCBot'])
  ok(groups[bot]?.length === 1 && groups[bot][0][0] === 'Disallow' && groups[bot][0][1] === '/', bot + ' fully disallowed');
for (const bot of ['Googlebot', 'bingbot', 'OAI-SearchBot', 'PerplexityBot']) {
  ok(groups[bot]?.some(x => x[0] === 'Allow' && x[1] === '/'), bot + ' allowed');
  for (const d of ['teach/', 'school/', 'owner/', 'v3/home/'])
    for (const pre of ['/functions-lab/', '/'])
      ok(groups[bot]?.some(x => x[0] === 'Disallow' && x[1] === pre + d), `${bot} disallows ${pre}${d}`);
}
ok(!!groups['*'] && !groups['*'].some(x => x[1] === '/'), 'wildcard group does not block everything');
ok(groups['*'].some(x => x[1] === '/functions-lab/teach/'), 'wildcard group keeps private paths out');
ok(new RegExp('^Sitemap: ' + BASE + 'sitemap.xml$', 'm').test(robots), 'Sitemap line');

// sitemap
const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc><lastmod>([^<]+)<\/lastmod>/g)];
ok(locs.length === 3 + JSON.parse(fs.readFileSync(path.join(root, 'site/learn/curriculum.json'), 'utf8')).years.flatMap((y) => y.terms).filter((t) => t.folder).length, 'sitemap has public pages: ' + locs.length);
ok(sitemap.includes(BASE + 'kits/'), 'kit guide in sitemap');
ok(new Set(locs.map(l => l[1])).size === locs.length, 'no duplicate urls');
for (const [, u, d] of locs) {
  ok(/^\d{4}-\d{2}-\d{2}$/.test(d), 'lastmod format ' + d);
  ok(u.startsWith(BASE), 'base ' + u);
  const rel = u.slice(BASE.length), f = 'site/' + (rel === '' ? 'index.html' : rel.endsWith('/') ? rel + 'index.html' : rel);
  ok(fs.existsSync(path.join(root, f)), 'file exists for ' + u);
  if (fs.existsSync(path.join(root, f))) ok(!/noindex/i.test(rd(f)), 'listed page is not noindex: ' + u);
  ok(!/\/(teach|school|owner)\/|\/v3\//.test(u), 'no private or app url: ' + u);
}
// private pages really are noindex (this is what works while on github.io)
for (const f of ['site/teach/index.html', 'site/school/index.html', 'site/owner/index.html']) ok(/name="robots"[^>]*noindex/i.test(rd(f)), f + ' has noindex');

// llms.txt links resolve
const links = [...llms.matchAll(/\]\((https:[^)]+)\)/g)].map(m => m[1]);
ok(links.length === locs.length, 'llms.txt links: ' + links.length);
for (const u of links) { const rel = u.slice(BASE.length), f = 'site/' + (rel.endsWith('/') ? rel + 'index.html' : rel); ok(u.startsWith(BASE) && fs.existsSync(path.join(root, f)), 'llms link resolves ' + u); }
ok(links.some(l => l.endsWith('/kits/')) && links.some(l => l.endsWith('curriculum.json')), 'llms.txt points to kit guide and curriculum');
for (const [n, t] of [['robots', robots], ['sitemap', sitemap], ['llms', llms]]) ok(!/[—–]/.test(t), n + ' has no em or en dash');
ok(!/(key|token|secret|password)\s*[:=]/i.test(robots + llms), 'no secrets');
ok(spawnSync('python3', ['tools/seo-build/build_seo.py', '--check'], { cwd: root }).status === 0, 'files are up to date with the generator');
console.log(`seo: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
