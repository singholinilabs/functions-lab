// Tests the KiCad coverage script on a small fake library. (c) 2026 Parminder Singh. All rights reserved.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { execFileSync, spawnSync } from 'node:child_process';
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'kicad-'));
const lib = path.join(tmp, 'lib'), out = path.join(tmp, 'out'); fs.mkdirSync(out);
for (const f of ['Module.3dshapes/Arduino_UNO_R3.step', 'Package_TO_SOT_THT.3dshapes/TO-92_Inline.wrl', 'Package_DIP.3dshapes/DIP-16_W7.62mm.step', 'LED_THT.3dshapes/LED_D5.0mm.step', 'Other.3dshapes/readme.txt']) {
  fs.mkdirSync(path.dirname(path.join(lib, f)), { recursive: true }); fs.writeFileSync(path.join(lib, f), 'x');
}
const run = a => spawnSync('node', ['tools/kicad/coverage.mjs', ...a], { encoding: 'utf8' });
ok(run([]).status === 2, 'no args gives usage and exit 2');
ok(run(['--models', path.join(tmp, 'nothing'), '--out', out]).status === 1, 'empty folder exits 1');
const r = run(['--models', lib, '--out', out]);
ok(r.status === 0, 'run ok: ' + r.stderr);
const csv = fs.readFileSync(path.join(out, 'kicad-coverage.csv'), 'utf8');
const md = fs.readFileSync(path.join(out, 'kicad-coverage.md'), 'utf8');
const parts = JSON.parse(fs.readFileSync('site/v3/parts/parts.json', 'utf8')).parts;
ok(csv.trim().split('\n').length === parts.length + 1, 'one csv row per part (' + parts.length + ')');
const row = id => csv.split('\n').find(l => l.startsWith('"' + id + '"'));
ok(/"found"/.test(row('arduino_uno')), 'arduino_uno found');
ok(/"found"/.test(row('bc547')), 'bc547 found via TO-92');
ok(/"found"/.test(row('l293d')), 'l293d found via DIP-16');
ok(/"found"/.test(row('led_red')), 'led_red found');
ok(/"none found"/.test(row('raspberry_pi_pico')), 'pico none found in fake lib');
ok(/"not expected"/.test(row('breadboard_400')), 'breadboard not expected');
ok(md.includes('CC BY-SA 4.0 with the KiCad libraries exception'), 'licence text present');
ok(!md.includes('—'), 'no em dash in output');
ok(fs.readFileSync(path.join(out, 'kicad-files-seen.txt'), 'utf8').split('\n').length === 4, 'readme.txt ignored, 4 model files');
const map = JSON.parse(fs.readFileSync('tools/kicad/kicad-map.json', 'utf8'));
const ids = new Set(parts.map(p => p.id));
for (const k of Object.keys(map.patterns)) ok(ids.has(k), 'map id exists in parts.json: ' + k);
for (const p of parts) ok(p.id in map.patterns, 'part has a map entry: ' + p.id);
console.log(`test_kicad ${pass}/${pass + fail}`); process.exit(fail ? 1 : 0);
