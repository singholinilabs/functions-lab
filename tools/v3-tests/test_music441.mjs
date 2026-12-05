// 4.41 electronic music in the dance party: four new beats with a synth lead, made live with oscillators (no sound files).
//   CHROME=/usr/bin/google-chrome node tools/v3-tests/test_music441.mjs [http://127.0.0.1:8795/functions-lab/]
// © 2026 Parminder Singh. All rights reserved.
import { chromium } from 'playwright-core';
let pass = 0, fail = 0;
const ok = (m, c, d = '') => { if (c) { pass++; console.log('PASS ' + m); } else { fail++; console.log('FAIL ' + m + (d ? '  :: ' + d : '')); } };
const base = process.argv[2] || 'http://127.0.0.1:8795/functions-lab/';
const { BEATS } = await import('../../site/v3/studio-dance.js').catch(() => ({ BEATS: null }));
const ELEC = ['synth-kiwi', 'techno', 'edm-drop', 'dnb'];
if (BEATS) {
  const e = BEATS.filter((b) => ELEC.includes(b.id));
  ok('four electronic beats, each with a 16-step synth lead', e.length === 4 && e.every((b) => b.lead && b.lead.length === 16 && b.bass.length === 16 && [b.kick, b.snare, b.hat].every((s) => s.length === 16)));
  ok('tempos from 118 to 172 beats a minute', e.every((b) => b.bpm >= 118 && b.bpm <= 172));
  ok('the older beats are all still there', ['bounce', 'funk', 'robot', 'slow', 'phonk-drift', 'phonk-cowbell', 'phonk-ride', 'phonk-bounce'].every((id) => BEATS.some((b) => b.id === id)));
}
const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e)));
await p.addInitScript(() => { try { localStorage.setItem('fms-skip-home', '1'); sessionStorage.setItem('fm-poweron', '1'); } catch (e) {} });
await p.goto(base + 'v3/', { waitUntil: 'load' }); await p.waitForFunction(() => window.FMReady === true && typeof window.FMDanceOpen === 'function', null, { timeout: 30000 });
await p.evaluate(() => window.FMDanceOpen());
await p.waitForSelector('#dpBeat', { timeout: 15000 });
ok('the beat list offers the electronic beats', (await p.$$eval('#dpBeat option', (o) => o.map((x) => x.value))).filter((v) => ELEC.includes(v)).length === 4);
for (const id of ELEC) {
  await p.selectOption('#dpBeat', id);
  if (!(await p.evaluate(() => window.FMDance.state().playing))) await p.click('#dpPlay');
  await p.waitForTimeout(1200);
  const st = await p.evaluate(() => window.FMDance.state());
  ok(id + ': plays and the beat counts up', st.playing && st.beat === id && st.beatNow > 1, JSON.stringify({ playing: st.playing, beat: st.beat, beatNow: st.beatNow }));
}
ok('no page errors', errs.length === 0, errs.slice(0, 3).join(' | '));
await b.close();
console.log((fail ? 'FAILED ' : '') + 'music441: ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
