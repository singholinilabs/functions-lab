import { V, VRE } from './studio-version.mjs';
// Version 4.20 checks: Low light boost (camera-boost.js), speed limit, Studio Doctor return-to-tab fix.
//   Part 1 runs the pure rules and the boost runner in Node with a pretend camera.
//   Part 2 opens the real studio in Chromium with Chrome's fake camera (it has no exposure control, so the boost
//   reports "not supported" there; the real exposure switch can only be checked on a real webcam).
// Run (site/ served like GitHub Pages):
//   python3 -m http.server 8795 --directory /tmp/pages   (with site/ copied to /tmp/pages/functions-lab/)
//   node tools/v3-tests/test_v420.mjs [http://127.0.0.1:8795/functions-lab/]
import { chromium } from 'playwright-core';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const B = await import(pathToFileURL(path.join(root, 'site/v3/camera-boost.js')).href);
const base = process.argv[2] || 'http://127.0.0.1:8795/functions-lab/';
let pass = 0, fail = 0;
const ok = (name, cond, detail = '') => { if (cond) { pass++; console.log('PASS ' + name); } else { fail++; console.log('FAIL ' + name + (detail ? '  :: ' + detail : '')); } };

// ---------- Part 1: rules ----------
// His webcam (Integrated Webcam 0bda:5650, 4 Dec 2026): exposureTime 9.765625 to 625 in steps of 9.765625, up to 30 fps.
const HIS = { exposureMode: ['continuous', 'manual'], exposureTime: { min: 9.765625, max: 625, step: 9.765625 }, frameRate: { min: 0, max: 30 } };
const c = B.candidatesMs(HIS, 30);
ok('candidates: longest first', c.every((v, i) => i === 0 || v < c[i - 1]), JSON.stringify(c));
ok('candidates: all fit inside one 30 fps frame (33.3 ms)', c.every(v => v > 0 && v < 33.4), JSON.stringify(c));
ok('candidates: on the camera\'s own steps', c.every(v => Math.abs(v / 0.9765625 - Math.round(v / 0.9765625)) < 0.02), JSON.stringify(c));
ok('candidates: 3 or 4 tries', c.length >= 3 && c.length <= 4, JSON.stringify(c));
ok('canBoost: his webcam yes', B.canBoost(HIS));
ok('canBoost: no exposure control no', !B.canBoost({}) && !B.canBoost({ exposureMode: ['continuous'], exposureTime: { max: 100 } }));
ok('targetFps: 30, 15, and 30 when unknown', B.targetFps(HIS) === 30 && B.targetFps({ frameRate: { max: 15 } }) === 15 && B.targetFps({}) === 30);
ok('needsBoost: 10 of 30 yes, 28 of 30 no', B.needsBoost({ fps: 10, luma: 90 }, 30) && !B.needsBoost({ fps: 28, luma: 90 }, 30));
const his = B.pickExposure({ fps: 10, luma: 95 }, [{ ms: 26.37, fps: 15, luma: 90 }, { ms: 16.6, fps: 15, luma: 70 }, { ms: 9.77, fps: 29.7, luma: 55 }], 30);
ok('pick: his readings choose the 10 ms exposure (full speed)', his.ms === 9.77 && his.why === 'full speed', JSON.stringify(his));
const two = B.pickExposure({ fps: 10, luma: 95 }, [{ ms: 16.6, fps: 29, luma: 80 }, { ms: 9.77, fps: 30, luma: 60 }], 30);
ok('pick: brightest of the full-speed tries', two.ms === 16.6, JSON.stringify(two));
const dark = B.pickExposure({ fps: 10, luma: 30 }, [{ ms: 16.6, fps: 30, luma: 20 }, { ms: 9.77, fps: 30, luma: 12 }], 30);
ok('pick: too dark keeps automatic', dark.ms === null && dark.why === 'too dark', JSON.stringify(dark));
const none = B.pickExposure({ fps: 10, luma: 90 }, [{ ms: 16.6, fps: 10, luma: 80 }, { ms: 9.77, fps: 11, luma: 60 }], 30);
ok('pick: no gain keeps automatic', none.ms === null && none.why === 'no gain', JSON.stringify(none));
const faster = B.pickExposure({ fps: 10, luma: 90 }, [{ ms: 16.6, fps: 15, luma: 80 }, { ms: 9.77, fps: 14, luma: 60 }], 30);
ok('pick: 50 % faster is kept even below full speed', faster.ms === 16.6 && faster.why === 'faster', JSON.stringify(faster));

// ---------- Part 1: runner with a pretend camera ----------
// A camera that slows to 10 fps on automatic in dim light, gives 30 fps at 12 ms or less, 15 fps above.
function fakeCamera({ caps = HIS, autoFps = 10, autoLuma = 95, fastUpTo = 12, refuse = false } = {}) {
  const cam = { calls: [], mode: 'continuous', ms: null, lumaScale: 4 };
  cam.track = {
    getCapabilities: () => caps,
    applyConstraints: async (c) => { const a = (c.advanced || [])[0] || {}; cam.calls.push({ ...a }); if (refuse && a.exposureMode === 'manual') throw new Error('OverconstrainedError'); cam.mode = a.exposureMode || cam.mode; cam.ms = a.exposureTime != null ? a.exposureTime / 10 : cam.ms; },
  };
  cam.sample = () => cam.mode === 'manual' ? { fps: cam.ms <= fastUpTo ? 29.8 : 15, luma: Math.round(cam.ms * cam.lumaScale + 10) } : { fps: autoFps, luma: autoLuma };
  cam.measure = async () => cam.sample();
  return cam;
}
const FAST = { base: 5, settle: 5, trial: 5, watch: 20, cooldown: 0 };
{
  const cam = fakeCamera(); const b = B.startBoost(cam.track, { mode: 'auto', measure: cam.measure, timing: FAST }); await b.ready;
  const s = b.state();
  ok('runner auto: slow camera gets boosted to full speed', s.active && s.boostFps >= 29 && s.exposureMs <= 12, JSON.stringify(s));
  ok('runner auto: starts by setting automatic exposure', cam.calls[0] && cam.calls[0].exposureMode === 'continuous', JSON.stringify(cam.calls[0]));
  ok('runner auto: exposure sent in 100 microsecond units', cam.calls.some(x => x.exposureMode === 'manual' && Number.isInteger(x.exposureTime) && x.exposureTime > 50 && x.exposureTime < 340), JSON.stringify(cam.calls));
  await b.stop();
  ok('runner: stop gives automatic exposure back', cam.calls.at(-1).exposureMode === 'continuous' && !b.state().active, JSON.stringify(cam.calls.at(-1)));
}
{
  const cam = fakeCamera({ autoFps: 30 }); const b = B.startBoost(cam.track, { mode: 'auto', measure: cam.measure, timing: FAST }); await b.ready;
  ok('runner auto: fast camera is left alone', b.state().why === 'not needed' && !cam.calls.some(x => x.exposureMode === 'manual'), JSON.stringify(b.state()));
  await b.stop();
}
{
  const cam = fakeCamera({ autoFps: 30 }); const b = B.startBoost(cam.track, { mode: 'on', measure: cam.measure, timing: FAST }); await b.ready;
  ok('runner on: tries the boost even on a fast camera', cam.calls.some(x => x.exposureMode === 'manual'), JSON.stringify(cam.calls));
  await b.stop();
}
{
  const cam = fakeCamera(); const b = B.startBoost(cam.track, { mode: 'off', measure: cam.measure, timing: FAST }); await b.ready;
  ok('runner off: never sets manual, resets to automatic', b.state().why === 'off' && cam.calls.length === 1 && cam.calls[0].exposureMode === 'continuous', JSON.stringify(cam.calls));
}
{
  const cam = fakeCamera({ caps: { frameRate: { max: 30 } } }); const b = B.startBoost(cam.track, { mode: 'auto', measure: cam.measure, timing: FAST }); await b.ready;
  ok('runner: camera without exposure control is not touched', b.state().why === 'not supported' && cam.calls.length === 0, JSON.stringify(b.state()));
}
{
  const cam = fakeCamera({ refuse: true }); const b = B.startBoost(cam.track, { mode: 'auto', measure: cam.measure, timing: FAST }); await b.ready;
  ok('runner: camera that refuses is handed back to automatic', b.state().why === 'camera refused' && !b.state().active && cam.calls.at(-1).exposureMode === 'continuous', JSON.stringify(cam.calls));
}
{
  const cam = fakeCamera(); cam.lumaScale = 1; // every manual picture far too dark
  const b = B.startBoost(cam.track, { mode: 'auto', measure: cam.measure, timing: FAST }); await b.ready;
  ok('runner: too dark keeps automatic exposure', b.state().why === 'too dark' && cam.calls.at(-1).exposureMode === 'continuous', JSON.stringify(b.state()));
}
{
  const cam = fakeCamera(); let lumaNow = null;
  const b = B.startBoost(cam.track, { mode: 'auto', measure: cam.measure, now: () => lumaNow == null ? cam.sample() : { fps: 29.8, luma: lumaNow }, timing: FAST }); await b.ready;
  lumaNow = 5; await new Promise(r => setTimeout(r, 200));
  ok('runner watch: lights going off makes it choose again', b.state().probes >= 2, JSON.stringify(b.state()));
  await b.stop();
}
{
  const cam = fakeCamera(); const slow = { ...FAST, trial: 60 };
  const b = B.startBoost(cam.track, { mode: 'auto', measure: async (ms) => { await new Promise(r => setTimeout(r, ms)); return cam.sample(); }, timing: slow });
  await new Promise(r => setTimeout(r, 90)); await b.stop(); await b.ready; await new Promise(r => setTimeout(r, 150));
  ok('runner: stopping in the middle of a try leaves automatic exposure', !b.state().active && cam.calls.at(-1).exposureMode === 'continuous', JSON.stringify(cam.calls));
}

// ---------- Part 2: the real page ----------
const browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 }, permissions: ['camera'] });
const page = await ctx.newPage(); const errs = [];
page.on('pageerror', e => errs.push(String(e))); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
// Chrome's fake camera cannot switch back to automatic exposure (it always reports manual), so every setting the
// studio asks for is recorded here and checked instead. His real webcam did switch back (4 Dec 2026, Test B).
await page.addInitScript(() => { const ac = MediaStreamTrack.prototype.applyConstraints; window.__ac = [];
  MediaStreamTrack.prototype.applyConstraints = function (c) { window.__ac.push(JSON.parse(JSON.stringify((c && c.advanced && c.advanced[0]) || c || {}))); return ac.call(this, c); }; });
await page.addInitScript(() => { try { if (!sessionStorage.getItem('seeded')) { localStorage.clear(); localStorage.setItem('fms-skip-home', '1'); sessionStorage.setItem('seeded', '1'); } } catch (e) {} });
await page.goto(base + 'v3/', { waitUntil: 'load' }); await page.waitForTimeout(1500);
ok('page: version ' + V + '', VRE.test(await page.textContent('#appVersion')));
ok('page: Low light boost defaults to Automatic, no speed limit', await page.$eval('#optBoost', e => e.value) === 'auto' && await page.$eval('#optFpsCap', e => e.value) === '0');
ok('page: camera settings have labels and help text', await page.evaluate(() => ['optBoost', 'optFpsCap'].every(id => { const e = document.getElementById(id); return e.labels && e.labels.length && document.getElementById(e.getAttribute('aria-describedby')); })));
await page.evaluate(() => { const s = document.getElementById('optFpsCap'); s.value = '15'; s.dispatchEvent(new Event('change')); });
await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(1500);
ok('page: speed limit is remembered after reload', await page.$eval('#optFpsCap', e => e.value) === '15');
await page.evaluate(() => { const s = document.getElementById('optFpsCap'); s.value = '0'; s.dispatchEvent(new Event('change')); });

// gestures on with the fake camera
await page.evaluate(() => { document.getElementById('gestBtn').click(); });
const started = await page.waitForFunction(() => { const s = window.FMGest && window.FMGest.session(); const st = s && s.stats(); return st && st.camFps > 0 && st.luma != null && st.boost; }, null, { timeout: 60000 }).then(() => true, () => false);
const st1 = await page.evaluate(() => { const s = window.FMGest.session(); return s ? s.stats() : null; });
ok('camera: frames from the camera itself are counted', started && st1.camFps > 0, JSON.stringify(st1 && { camFps: st1.camFps, luma: st1.luma }));
ok('camera: picture brightness is measured (0 to 255)', started && st1.luma >= 0 && st1.luma <= 255, String(st1 && st1.luma));
// Chrome's fake camera does offer exposure control, at most 20 frames a second, and gives about 20: no boost needed
ok('camera: fast enough camera is left alone (auto)', started && st1.boost.supported && st1.boost.why === 'not needed' && !st1.boost.active, JSON.stringify(st1 && st1.boost));
ok('camera: the Camera box explains it', /No boost needed/.test(await page.textContent('#boostNote')), await page.textContent('#boostNote'));
ok('camera: auto asks for automatic exposure and never manual', await page.evaluate(() => window.__ac.length >= 1 && window.__ac.every(c => c.exposureMode === 'continuous')), JSON.stringify(await page.evaluate(() => window.__ac)));
// the Controls tab is not open in this test, so the choice is made the way the menu makes it
const setBoost = (v) => page.evaluate((v) => { const e = document.getElementById('optBoost'); e.value = v; e.dispatchEvent(new Event('change')); }, v);
const boostDone = () => page.waitForFunction(() => { const s = window.FMGest && window.FMGest.session(); const b = s && s.boost(); return b && b.why !== 'starting'; }, null, { timeout: 60000 }).then(() => true, () => false);
// Always on: the real browser applies the chosen exposure to the camera
await setBoost('on'); await page.waitForTimeout(500);
const onDone = await boostDone();
const on = await page.evaluate(() => { const s = window.FMGest.session(); return { b: s.boost(), set: s.stream.getVideoTracks()[0].getSettings() }; });
ok('camera: Always on tries exposures on the real camera track', onDone && on.b.trials.length >= 1 && on.b.probes === 1, JSON.stringify(on.b));
ok('camera: what the track reports matches the choice', on.b.active ? on.set.exposureMode === 'manual' && Math.abs(on.set.exposureTime - on.b.exposureMs * 10) <= 5 : on.set.exposureMode === 'continuous', JSON.stringify({ b: on.b.exposureMs, why: on.b.why, set: [on.set.exposureMode, on.set.exposureTime] }));
await page.evaluate(() => { window.__ac = []; });
await setBoost('off'); await page.waitForTimeout(500); await boostDone();
const off = await page.evaluate(() => { const s = window.FMGest.session(); return { b: s.boost(), ac: window.__ac, note: document.getElementById('boostNote').textContent }; });
ok('camera: switching from Always on asks for automatic exposure back', off.ac.length >= 1 && off.ac.some(c => c.exposureMode === 'continuous') && !off.ac.some(c => c.exposureMode === 'manual'), JSON.stringify(off.ac));
ok('camera: Off says so', off.b.why === 'off' && /off/.test(off.note), off.note);
ok('camera: choice is remembered', await page.evaluate(() => localStorage.getItem('fms-light-boost')) === 'off');
await setBoost('auto'); await page.waitForTimeout(500); await boostDone();

// speed limit: with a limit of 5 the models read at most about 5 frames a second
await page.evaluate(() => { const s = document.getElementById('optFpsCap'); s.value = '5'; }); // not a menu choice: a test-only limit, read on every frame
await page.evaluate(() => { const o = document.createElement('option'); o.value = '5'; document.getElementById('optFpsCap').append(o); document.getElementById('optFpsCap').value = '5'; });
await page.waitForTimeout(4000);
const capped = await page.evaluate(() => { const s = window.FMGest.session(); return s ? s.stats() : { fps: -1, issues: window.FMDoctor.issues().map(i => i.title + ': ' + i.detail) }; });
ok('speed limit: models read no more than the limit', capped.fps <= 6, `${capped.fps} a second (camera ${capped.camFps})`);
await page.evaluate(() => { const s = document.getElementById('optFpsCap'); s.value = '0'; s.querySelector('option[value="5"]').remove(); });

// Doctor: an old last frame right after the tab becomes visible again is not "froze"
const doc = await page.evaluate(async () => {
  const s = window.FMGest.session(), real = s.stats.bind(s), D = window.FMDoctor;
  s.stats = () => ({ ...real(), lastFrameAt: performance.now() - 45000 });
  document.dispatchEvent(new Event('visibilitychange'));
  await D.check(); const early = D.issues().some(i => i.key === 'stall');
  s.stats = real; return { early };
});
ok('doctor: returning to the tab is not reported as frozen', !doc.early, JSON.stringify(doc));
const rep = await page.evaluate(() => window.FMDoctor.report());
ok('doctor: report shows camera speed and boost', /camera gives [\d.]+ fps/.test(rep) && /low light boost auto \(not needed\)/.test(rep), rep.split('\n').find(l => l.startsWith('Camera')));

// turning gestures off leaves no camera running
await page.evaluate(() => document.getElementById('gestBtn').click()); await page.waitForTimeout(800);
ok('camera: off releases the camera', await page.evaluate(() => !window.FMGest.session() && !document.getElementById('gVideo').srcObject?.getTracks().some(t => t.readyState === 'live')));

// the test server answers only GET, so the studio's usage report (POST) gets 501 here; not a studio error
const bad = errs.filter(e => !/Multiple instances of Three|THREE\.Clock|favicon|status of 501/.test(e));
ok('page: no console errors', bad.length === 0, bad.slice(0, 3).join(' | '));
await browser.close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
