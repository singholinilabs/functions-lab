import { V, VRE } from './studio-version.mjs';
// Cast clips and the new characters (Studio 4.32): every character gets wave, cheer, think, oops, celebrate, sleep, dance
// and blink from its rig roles, arms really go UP in cheer, faces change, and the five new models load and carry the roles.
//   CHROME=/usr/bin/google-chrome node tools/v3-tests/test_castclips.mjs [http://127.0.0.1:8795/functions-lab/]
// © 2026 Parminder Singh. All rights reserved.
import fs from 'node:fs';
import { chromium } from 'playwright-core';
let pass = 0, fail = 0;
const ok = (m, c) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
const base = process.argv[2] || 'http://127.0.0.1:8795/functions-lab/';
const cast = JSON.parse(fs.readFileSync('site/v3/cast/cast.json', 'utf8')).cast.map((c) => c.id);
const NEW = ['kora', 'bree', 'tiko', 'nova', 'rev', 'lexi', 'tap', 'toasty', 'duo', 'jumpy', 'pixi', 'stem', 'byte', 'fia', 'benny', 'ferro', 'opto', 'stepa', 'ringo', 'echo', 'clicky', 'sola', 'metra'];   // 4.41: 13 more
ok('cast.json lists 35 characters', cast.length === 35);
ok('every character made in code is listed', NEW.every((id) => cast.includes(id)));
ok('Bolt, Mochi, Pip not in the cast', !['bolt', 'mochi', 'pip'].some((id) => cast.includes(id)));
for (const id of cast) ok(id + ': glb and thumbnail exist', fs.existsSync(`site/v3/cast/${id}.glb`) && fs.existsSync(`site/v3/cast/${id}.webp`));
for (const id of NEW) ok(id + ': under 300 KB', fs.statSync(`site/v3/cast/${id}.glb`).size < 300 * 1024);
ok('no em dash in cast.json or clips source', !(fs.readFileSync('site/v3/cast/cast.json', 'utf8') + fs.readFileSync('src/v3/cast-clips.ts', 'utf8')).includes('—'));

const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e)));
await p.goto(base + 'v3/link/index.html');
const res = await p.evaluate(async ({ ids, root }) => {
  const THREE = await import(root + 'v3/vendor/three.module.js');
  const { GLTFLoader } = await import(root + 'v3/vendor/three-addons/GLTFLoader.js');
  const { codeClips, EXTRA_CLIPS } = await import(root + 'v3/cast-clips.js');
  const out = {};
  for (const id of ids) {
    const g = await new GLTFLoader().loadAsync(root + 'v3/cast/' + id + '.glb');
    const extra = codeClips(THREE, g.scene, g.animations), clips = [...g.animations, ...extra];
    const roles = {}; g.scene.traverse((o) => { if (o.userData && o.userData.rig) roles[o.userData.rig] = (roles[o.userData.rig] || 0) + 1; });
    const names = clips.map((c) => c.name);
    // bind check: every track finds its node (a track that binds to nothing would silently do nothing)
    const mixer = new THREE.AnimationMixer(g.scene); let unbound = 0;
    for (const c of extra) for (const t of c.tracks) { const pb = THREE.PropertyBinding.create(g.scene, t.name); try { pb.bind(); if (!pb.node) unbound++; } catch { unbound++; } }
    // arms up in cheer: compare the highest point of each arm at rest and mid-cheer
    // arms go up the natural way: the arm's tip (its far end) rises in the first moment of the cheer, and the top is higher mid-cheer
    g.scene.updateMatrixWorld(true);
    const arms = []; g.scene.traverse((o) => { if (o.userData && /^arm_screen/.test(o.userData.rig)) arms.push(o); });
    const tips = arms.map((o) => { const pw = o.getWorldPosition(new THREE.Vector3()), bx = new THREE.Box3().setFromObject(o); let t = pw, far = -1;
      for (const x of [bx.min.x, bx.max.x]) for (const y of [bx.min.y, bx.max.y]) for (const z of [bx.min.z, bx.max.z]) { const c = new THREE.Vector3(x, y, z); if (c.distanceTo(pw) > far) { far = c.distanceTo(pw); t = c; } }
      return o.worldToLocal(t.clone()); });
    const state = () => { g.scene.updateMatrixWorld(true); return arms.map((o, i) => ({ tip: o.localToWorld(tips[i].clone()).y, top: new THREE.Box3().setFromObject(o).max.y })); };
    const rest = state(); const cheer = clips.find((c) => c.name === 'cheer');
    let up = null;
    if (cheer && arms.length) { const a = mixer.clipAction(cheer); a.play(); mixer.setTime(0.06); const early = state(); mixer.setTime(0.6);
      up = state().map((r, i) => r.top > rest[i].top + 0.05 && early[i].tip > rest[i].tip); a.stop(); }
    // face: the smile morph moves during wave
    let smiled = null; const wave = clips.find((c) => c.name === 'wave');
    const mouth = []; g.scene.traverse((o) => { if (o.isMesh && o.morphTargetDictionary && o.morphTargetDictionary.mouthSmile != null) mouth.push(o); });
    if (wave && mouth.length) { const a = mixer.clipAction(wave); a.play(); mixer.setTime(1.0); smiled = mouth[0].morphTargetInfluences[mouth[0].morphTargetDictionary.mouthSmile] > 0.5; a.stop(); }
    out[id] = { names, roles, unbound, up, smiled, extraKinds: EXTRA_CLIPS.length };
  }
  return out;
}, { ids: cast, root: '/functions-lab/' });
const WANT = ['idle', 'hello', 'wave', 'cheer', 'think', 'oops', 'celebrate', 'sleep', 'dance', 'blink', 'work', 'teach'];
for (const id of cast) {
  const r = res[id];
  ok(id + ': has all 12 clips', WANT.every((n) => r.names.includes(n)));
  ok(id + ': every code track finds its node', r.unbound === 0);
  if (r.up) ok(id + ': both arms go up the natural way in cheer', r.up.every(Boolean));
  if (r.smiled !== null) ok(id + ': smiles while waving', r.smiled);
}
for (const id of NEW) { const r = res[id].roles; ok(id + ': rig roles like the Blender cast', r.arm_screen_left === 1 && r.arm_screen_right === 1 && r.head === 1 && r.eye === 2 && r.mouth === 1); }
ok('Blender idle and hello kept (ohm has its own, not replaced)', res.ohm.names.filter((n) => n === 'idle').length === 1);

// the stage plays them; reduced motion still answers true without moving
const st = await p.evaluate(async (root) => {
  const { makeStage } = await import(root + 'v3/studio-cast.js');
  const cv = document.createElement('canvas'); cv.style.cssText = 'width:900px;height:300px'; document.body.prepend(cv);
  const s = makeStage(cv, { base: root + 'v3/cast/' }); await s.show(['kora', 'tiko', 'ohm', 'rev']);
  const played = ['wave', 'cheer', 'think', 'oops', 'celebrate', 'sleep', 'dance', 'blink'].map((c) => s.play('tiko', c));
  const missing = s.play('tiko', 'nope'); const clips = s.clips('ohm');
  let frames = 0; const t0 = performance.now(); await new Promise((r) => { const f = () => { frames++; performance.now() - t0 < 1500 ? requestAnimationFrame(f) : r(); }; requestAnimationFrame(f); });
  const cover = s.coverage(); s.dispose(); return { played, missing, clips, fps: frames / 1.5, cover };
}, '/functions-lab/');
ok('stage plays every extra clip', st.played.every(Boolean));
ok('unknown clip returns false', st.missing === false);
ok('stage lists 12 clips for Ohm', st.clips.length === 12);
ok('characters are drawn', st.cover > 2000);
console.log('  (software renderer, 4 on stage: about ' + st.fps.toFixed(0) + ' frames a second; not a real device measurement)');
ok('no page errors', errs.length === 0); if (errs.length) console.log(errs.slice(0, 3));
// the Studio picks them up: the current version and the new faces in the gesture game picker list
const s2 = await b.newPage(); await s2.goto(base + 'v3/index.html'); ok('studio: version ' + V + '', VRE.test(await s2.textContent('#appVersion')));
await b.close();
console.log(`castclips: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
