// Checks the public kit guide (site/kits). (c) 2026 Parminder Singh. All rights reserved.
import fs from 'node:fs'; import path from 'node:path'; import { execSync } from 'node:child_process';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
const rd = f => fs.readFileSync(path.join(root, f), 'utf8');
const html = rd('site/kits/index.html'), K = JSON.parse(rd('site/kits/kits.json')), S = JSON.parse(rd('site/kits/suppliers.json')).suppliers;
const P = new Set(JSON.parse(rd('site/v3/parts/parts.json')).parts.map(p => p.id));

ok(!/<noindex|name="robots"[^>]*noindex/i.test(html), 'page must not be noindex');
ok(/<link rel="canonical"/.test(html), 'canonical link');
ok(!/<script(?![^>]*ld\+json)[^>]*>/i.test(html), 'no scripts other than JSON-LD (text first)');
const ldm = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/); ok(!!ldm, 'JSON-LD present');
let ld = null; try { ld = JSON.parse(ldm[1]); } catch { }
ok(!!ld, 'JSON-LD parses');
const types = (ld?.['@graph'] || []).map(x => x['@type']);
ok(types.includes('ItemList') && types.includes('FAQPage') && types.includes('WebPage'), 'ItemList, FAQPage and WebPage in JSON-LD');
const faq = ld['@graph'].find(x => x['@type'] === 'FAQPage');
ok(faq.mainEntity.length === K.faq.length, 'FAQ count matches data');
ok(!/"Offer"|"price"/.test(ldm[1]), 'no schema Offer or price (prices change; not claimed as live offers)');

ok(/Disclosure/.test(html), 'disclosure line present');
const di = html.indexOf('Disclosure'), li = html.indexOf('<a href="http');
ok(di > -1 && di < li, 'disclosure comes before the first shop link');
const anyAff = S.some(s => s.affiliate_url);
ok(anyAff || !/rel="sponsored/.test(html), 'no sponsored rel when no affiliate link is set');
for (const m of html.matchAll(/<a href="(https?:[^"]+)"([^>]*)>/g)) {
  ok(/rel="[^"]*(noopener)/.test(m[2]), 'external link has rel noopener: ' + m[1]);
  if (S.some(s => s.affiliate_url && m[1] === s.affiliate_url)) ok(/sponsored/.test(m[2]), 'affiliate link is sponsored');
}
ok(S.every(s => s.affiliate_url === '' || /^https:\/\//.test(s.affiliate_url)), 'affiliate urls are https or empty');

ok(!/—|–/.test(html + rd('site/kits/kits.json') + rd('site/kits/suppliers.json')), 'no em or en dashes');
ok(!/sk-[A-Za-z0-9]{10,}|api[_-]?key|token\s*[:=]/i.test(html + JSON.stringify(K)), 'no key or token text');
ok(/2026-12-05/.test(html), 'checked date shown');
ok(/K000007/.test(html) && /K000007_R4/.test(html), 'K000007 and the R4 warning present');
ok(/WROOM-32E/.test(html) && /GPIO 6 to 11/.test(html) && /5 V/.test(html), 'ESP32 warnings present');
ok(/Pico 2 W/.test(html) && /separate 4 x AA/.test(html), 'Pico and battery rule present');
ok(/charge/i.test(html), 'charge-only USB-C warning present');
ok(/All rights reserved/.test(html), 'licence line');
ok(K.kits.length === 3 && K.kits.map(k => k.id).join() === 'y9,y10,y11', 'three kits y9,y10,y11');
for (const k of K.kits) {
  ok(k.prices.length > 0 && k.prices.every(p => p.seen && p.text), k.id + ' prices have shop, text and date');
  ok(k.not_buy.length > 0 && k.warnings.length > 0, k.id + ' has not-buy and warnings');
  for (const p of k.parts) ok(P.has(p.id), 'part id exists in parts.json: ' + p.id);
}
ok(execSync('python3 tools/kits-build/build_kits.py --check || echo STALE', { cwd: root }).toString().trim() === '', 'index.html is up to date with the data');

// No shop links inside logged-in student screens (site/v3, site/learn, site/teach, site/school, site/owner).
const doms = S.map(s => s.domain);
let bad = [];
for (const dir of ['site/v3', 'site/learn', 'site/teach', 'site/school', 'site/owner']) {
  const walk = d => { for (const e of fs.readdirSync(path.join(root, d), { withFileTypes: true })) {
    const p = d + '/' + e.name;
    if (e.isDirectory()) { if (e.name !== 'vendor' && e.name !== 'node_modules') walk(p); }
    else if (/\.(html|js)$/.test(e.name) && !/\.glb$/.test(e.name)) { const t = rd(p); if (doms.some(x => new RegExp('https?://[^"\\s]*' + x.replace('.', '\\.')).test(t))) bad.push(p); } } };
  if (fs.existsSync(path.join(root, dir))) walk(dir);
}
ok(bad.length === 0, 'no shop links in student screens: ' + bad.slice(0, 5).join(', '));
console.log(`kits: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
