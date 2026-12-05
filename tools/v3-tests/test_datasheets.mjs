// Checks site/kits/datasheets.json. (c) 2026 Parminder Singh. All rights reserved.
import fs from 'node:fs'; import path from 'node:path'; import { spawnSync, execSync } from 'node:child_process';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
const rd = f => fs.readFileSync(path.join(root, f), 'utf8');
const D = JSON.parse(rd('site/kits/datasheets.json')), P = JSON.parse(rd('site/v3/parts/parts.json')).parts;
const hosts = ['docs.arduino.cc', 'www.analog.com', 'www.onsemi.com', 'www.ti.com', 'www.vishay.com', 'documentation.espressif.com', 'pip-assets.raspberrypi.com', 'cpc.farnell.com'];
ok(D.parts.length === P.length, 'every part in parts.json is listed');
for (const p of P) {
  const r = D.parts.find(x => x.id === p.id); ok(!!r, 'listed: ' + p.id); if (!r) continue;
  ok(JSON.stringify(r.model_sizeMm) === JSON.stringify(p.sizeMm), 'size matches parts.json for ' + p.id);
  ok(r.status === p.status, 'status matches parts.json for ' + p.id);
  if (r.checked) {
    ok(/^\d{4}-\d{2}-\d{2}$/.test(r.checked), 'date ' + p.id);
    const u = new URL(r.url); ok(u.protocol === 'https:' && hosts.includes(u.host), 'official https host for ' + p.id + ': ' + u.host);
    ok(r.owner && r.title && r.datasheet_dims && r.size_verdict && r.licence, 'fields for ' + p.id);
  } else ok(!r.url && /Not checked/.test(r.note), 'unchecked part has no link: ' + p.id);
}
ok(D.parts.filter(r => r.checked).length >= 7, 'at least 7 parts checked');
ok(!/R4/.test(D.parts.map(r => r.url || '').join()), 'no R4 link used as a part source');
ok(/K000007_R4/.test(D.kit.note) && /not use/i.test(D.kit.note), 'kit note warns about R4');
ok(D.parts.find(r => r.id === 'raspberry_pi_pico').licence.includes('BY-ND'), 'Pico licence note');
ok(D.parts.find(r => r.id === 'esp32_devkitc').datasheet_dims.startsWith('Not found'), 'ESP32 38-pin size not invented');
const pdfs = execSync("find . -path ./node_modules -prune -o -iname '*.pdf' -print | head", { cwd: root }).toString().trim();
ok(pdfs === '', 'no PDFs in the repo: ' + pdfs);
ok(!/[—–]/.test(rd('site/kits/datasheets.json')), 'no em or en dash');
ok(spawnSync('python3', ['tools/kits-build/build_datasheets.py', '--check'], { cwd: root }).status === 0, 'up to date with generator');
console.log(`datasheets: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
