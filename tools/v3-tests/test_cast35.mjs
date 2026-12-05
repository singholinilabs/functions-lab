// 4.41 the cast of 35: data (story, friends, working), files, the "working" and "teaching" clips, and the Home picker card.
//   CHROME=/usr/bin/google-chrome node tools/v3-tests/test_cast35.mjs [http://127.0.0.1:8795/functions-lab/]
// © 2026 Parminder Singh. All rights reserved.
import fs from 'node:fs';
import { chromium } from 'playwright-core';
let pass = 0, fail = 0;
const ok = (m, c, d = '') => { if (c) { pass++; console.log('PASS ' + m); } else { fail++; console.log('FAIL ' + m + (d ? '  :: ' + d : '')); } };
const base = process.argv[2] || 'http://127.0.0.1:8795/functions-lab/';
const cast = JSON.parse(fs.readFileSync('site/v3/cast/cast.json', 'utf8')).cast, ids = cast.map((c) => c.id);
ok('35 characters, each id once', ids.length === 35 && new Set(ids).size === 35);
ok('every character has a story, friends and what it does at work', cast.every((c) => c.story && c.story.length > 40 && Array.isArray(c.friends) && c.friends.length >= 2 && c.working));
ok('friends are real cast members, never itself', cast.every((c) => c.friends.every((f) => ids.includes(f) && f !== c.id)));
ok('Bolt, Mochi and Pip stay removed', !['bolt', 'mochi', 'pip'].some((x) => ids.includes(x)));
ok('no em dash in the cast text', !fs.readFileSync('site/v3/cast/cast.json', 'utf8').includes('—'));
ok('every character has a model and a picker picture', ids.every((id) => fs.existsSync(`site/v3/cast/${id}.glb`) && fs.existsSync(`site/v3/cast/${id}.webp`)));
ok('the 13 new models are each under 300 KB', ['pixi', 'stem', 'byte', 'fia', 'benny', 'ferro', 'opto', 'stepa', 'ringo', 'echo', 'clicky', 'sola', 'metra'].every((id) => fs.statSync(`site/v3/cast/${id}.glb`).size < 300 * 1024));

const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e)));
await p.goto(base + 'v3/link/index.html');
const NEW = ['pixi', 'stem', 'byte', 'fia', 'benny', 'ferro', 'opto', 'stepa', 'ringo', 'echo', 'clicky', 'sola', 'metra', 'rev'];
const work = await p.evaluate(async ({ ids, root }) => {
  const THREE = await import(root + 'v3/vendor/three.module.js');
  const { GLTFLoader } = await import(root + 'v3/vendor/three-addons/GLTFLoader.js');
  const { codeClips } = await import(root + 'v3/cast-clips.js');
  const out = {};
  for (const id of ids) {
    const g = await new GLTFLoader().loadAsync(root + 'v3/cast/' + id + '.glb'); const clips = codeClips(THREE, g.scene, g.animations);
    const w = []; g.scene.traverse((o) => { if (o.userData && o.userData.rig === 'work') w.push(o); });
    const clip = clips.find((c) => c.name === 'work'), mixer = new THREE.AnimationMixer(g.scene);
    let turned = false;
    if (clip && w[0]) { const q0 = w[0].quaternion.clone(); const a = mixer.clipAction(clip); a.play(); mixer.setTime(1.2); turned = w[0].quaternion.angleTo(q0) > 0.3; a.stop(); }
    out[id] = { workParts: w.length, hasWork: !!clip, hasTeach: clips.some((c) => c.name === 'teach'), turned };
  }
  return out;
}, { ids: NEW, root: '/functions-lab/' });
for (const id of NEW) ok(id + ': has a working part that turns in the "work" clip, and a "teach" clip', work[id].workParts >= 1 && work[id].hasWork && work[id].hasTeach && work[id].turned, JSON.stringify(work[id]));

// Home picker: 35 buttons; picking Metra brings her on with two friends, plays her job, and the card tells her story
const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
const h = await ctx.newPage(); h.on('pageerror', (e) => errs.push(String(e)));
await h.addInitScript(() => { try { sessionStorage.setItem('fm-poweron', '1'); localStorage.setItem('fms-home-workshop', '1'); } catch (e) {} });
await h.goto(base + 'v3/', { waitUntil: 'load' }); await h.waitForFunction(() => window.FMReady === true, null, { timeout: 30000 });
ok('picker: 35 characters to pick', (await h.locator('#castRow [data-cast]').count()) === 35);
await h.click('#castRow [data-cast="metra"]');
const shown = await h.waitForFunction(() => window.FMCast && window.FMCast.stage && window.FMCast.stage.onStage().includes('metra') && !document.getElementById('castCard').hidden, null, { timeout: 30000 }).then(() => true, () => false);
const on = shown ? await h.evaluate(() => window.FMCast.stage.onStage()) : [];
ok('picker: Metra comes on between two of her friends', shown && on.join() === 'rezzy,metra,watt', on.join());
const card = shown ? await h.textContent('#castCard') : '';
ok('card: name, story, what she teaches, at work and friends', /Metra/.test(card) && /detective/.test(card) && /Teaches:/.test(card) && /At work:/.test(card) && /Friends: Rezzy, Watt, Ohm/.test(card), card.slice(0, 200));
// Gesture school copies the whole body: a jump lifts the character, a crouch squats it
const g = await ctx.newPage(); g.on('pageerror', (e) => errs.push(String(e)));
await g.addInitScript(() => { try { sessionStorage.setItem('fm-poweron', '1'); localStorage.setItem('fms-home-workshop', '1'); } catch (e) {} });
await g.goto(base + 'v3/', { waitUntil: 'load' }); await g.waitForSelector('#homeScreen.on', { timeout: 15000 });
await g.click('#homeScreen .hero [data-home="game"]');
await g.waitForFunction(() => window.FMMirror && window.FMMirror.body && window.FMMirror.body(), null, { timeout: 30000 });
const send = (hip, ms) => g.evaluate(async ({ hip, ms }) => { const P = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 1 }));
  P[11] = { x: 0.6, y: hip - 0.25, visibility: 1 }; P[12] = { x: 0.4, y: hip - 0.25, visibility: 1 }; P[23] = { x: 0.56, y: hip, visibility: 1 }; P[24] = { x: 0.44, y: hip, visibility: 1 };
  P[13] = { x: 0.65, y: hip - 0.1, visibility: 1 }; P[14] = { x: 0.35, y: hip - 0.1, visibility: 1 }; P[15] = { x: 0.66, y: hip, visibility: 1 }; P[16] = { x: 0.34, y: hip, visibility: 1 };
  const t0 = performance.now(); while (performance.now() - t0 < ms) { dispatchEvent(new CustomEvent('fms-body', { detail: { pose: P } })); await new Promise((r) => setTimeout(r, 50)); } }, { hip, ms });
await send(0.62, 2500); const still = await g.evaluate(() => window.FMMirror.body());
await send(0.5, 700); const up = await g.evaluate(() => window.FMMirror.body());
await send(0.62, 2500); await send(0.72, 700); const down = await g.evaluate(() => window.FMMirror.body());
ok('gesture school: when the player jumps, the character lifts', up.y > still.y + 0.2, JSON.stringify({ still, up }));
ok('gesture school: when the player crouches, the character squats', down.sy < down.sx * 0.97, JSON.stringify(down));
ok('no page errors', errs.length === 0, errs.slice(0, 3).join(' | '));
await b.close();
console.log((fail ? 'FAILED ' : '') + 'cast35: ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
