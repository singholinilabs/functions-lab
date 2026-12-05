#!/usr/bin/env node
// Lists which parts in site/v3/parts/parts.json have a model in the official KiCad 3D library.
// Run on the laptop (the cloud cannot reach kicad.org):  node tools/kicad/coverage.mjs --models "C:\Program Files\KiCad" [--out .]
// Reads only. Changes nothing in the KiCad folder. (c) 2026 Parminder Singh. All rights reserved.
import fs from 'node:fs'; import path from 'node:path';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '../..');
const arg = n => { const i = process.argv.indexOf(n); return i > -1 ? process.argv[i + 1] : null; };
const models = arg('--models'), out = arg('--out') || '.';
if (!models) { console.log('Usage: node tools/kicad/coverage.mjs --models "<folder that contains the *.3dshapes folders, or a parent of it>" [--out <folder>]'); process.exit(2); }
const files = [];
(function walk(d, inShapes) {
  let es; try { es = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
  for (const e of es) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p, inShapes || e.name.toLowerCase().endsWith('.3dshapes'));
    else if (inShapes && /\.(step|stp|wrl)$/i.test(e.name)) {
      const parts = p.split(path.sep); const i = parts.findIndex(s => s.toLowerCase().endsWith('.3dshapes'));
      files.push(parts.slice(i).join('/'));
    }
  }
})(models, false);
const parts = JSON.parse(fs.readFileSync(path.join(root, 'site/v3/parts/parts.json'), 'utf8')).parts;
const map = JSON.parse(fs.readFileSync(path.join(root, 'tools/kicad/kicad-map.json'), 'utf8'));
const LIC = 'CC BY-SA 4.0 with the KiCad libraries exception (https://www.kicad.org/libraries/license/)';
export function rows(files, parts, map) {
  const low = files.map(f => [f, f.toLowerCase()]);
  return parts.map(p => {
    const pats = map.patterns[p.id] || [];
    const hit = new Set();
    for (const words of pats) for (const [f, l] of low) if (words.every(w => l.includes(w.toLowerCase()))) hit.add(f);
    const list = [...hit].sort();
    const expected = map.not_expected.includes(p.id);
    return { id: p.id, name: p.name, count: list.length, files: list.slice(0, 3), verdict: list.length ? 'found' : expected ? 'not expected' : 'none found', licence: list.length ? LIC : '-' };
  });
}
if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]))) {
  if (!files.length) { console.log('No .step or .wrl files found under', models, '. Point --models at the folder that holds the *.3dshapes folders.'); process.exit(1); }
  const r = rows(files, parts, map);
  const date = new Date().toISOString().slice(0, 10);
  const md = ['# KiCad 3D library coverage', '', `Checked ${date}. Library files seen: ${files.length}. Patterns are unverified guesses (see tools/kicad/kicad-map.json); "none found" does not prove KiCad has no model.`, '',
    '| Part id | Name | Verdict | KiCad files (first 3, count) | Licence |', '|---|---|---|---|---|',
    ...r.map(x => `| ${x.id} | ${x.name} | ${x.verdict} | ${x.files.join('<br>') || '-'}${x.count > 3 ? ' (' + x.count + ' total)' : ''} | ${x.licence} |`), ''].join('\n');
  fs.writeFileSync(path.join(out, 'kicad-coverage.md'), md);
  fs.writeFileSync(path.join(out, 'kicad-coverage.csv'), ['id,name,verdict,count,first_file', ...r.map(x => [x.id, x.name, x.verdict, x.count, x.files[0] || ''].map(v => '"' + String(v).replace(/"/g, '""') + '"').join(','))].join('\n'));
  fs.writeFileSync(path.join(out, 'kicad-files-seen.txt'), files.sort().join('\n'));
  const c = v => r.filter(x => x.verdict === v).length;
  console.log(`parts ${r.length}: found ${c('found')}, none found ${c('none found')}, not expected ${c('not expected')}. Wrote kicad-coverage.md, kicad-coverage.csv, kicad-files-seen.txt in ${path.resolve(out)}`);
}
