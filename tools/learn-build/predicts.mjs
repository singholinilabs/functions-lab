// Writes site/learn/<folder>/predicts.json: each chapter's Predict question and options, so the teacher portal can show
// "the ideas your class believes" (6 Dec idea 4) without loading the whole lab. Run by build_lab.py; plain text only.
// © 2026 Parminder Singh. All rights reserved.
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, '../..');
const kit = fs.readFileSync(path.join(here, 'kit.js'), 'utf8');
const plain = (s) => String(s || '').replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').trim();
let n = 0;
for (const f of fs.readdirSync(path.join(here, 'terms')).filter((x) => x.endsWith('.js') && !x.endsWith('.teacher.js')).sort()) {
  const src = fs.readFileSync(path.join(here, 'terms', f), 'utf8');
  const meta = JSON.parse(/\/\*META(.*?)META\*\//s.exec(src)[1]);
  const win = {}, ctx = vm.createContext({ window: win, document: { addEventListener() {}, querySelector() { return null; }, createElement() { return { getContext() { return null; }, style: {} }; } }, console, navigator: {}, location: { hostname: '' }, matchMedia: () => ({ matches: false, addEventListener() {} }), localStorage: { getItem() { return null; }, setItem() {} }, setTimeout, clearTimeout, requestAnimationFrame: () => 0, performance: { now: () => 0 } });
  ctx.self = win; ctx.globalThis = ctx;
  if (meta.kit) vm.runInContext(kit, ctx);
  vm.runInContext(src, ctx);
  const T = win.TERM || ctx.TERM; if (!T || !T.chapters) { console.error('no TERM in', f); process.exitCode = 1; continue; }
  const out = { unit: T.id, chapters: T.chapters.map((c, i) => ({ mission: 'm' + (i + 1), id: c.id, title: plain(c.title), q: plain(c.predict && c.predict.q), options: ((c.predict && c.predict.options) || []).map(plain), answer: c.predict ? c.predict.answer : null, comic: c.comic || null })) };
  fs.writeFileSync(path.join(root, 'site', 'learn', meta.folder, 'predicts.json'), JSON.stringify(out, null, 1) + '\n'); n++;
}
console.log('predicts.json written for', n, 'terms');
