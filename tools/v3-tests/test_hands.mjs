import { V, VRE } from './studio-version.mjs';
// Hands with wrists and fingers (Studio 4.33): the maths in Node, then the gesture game in Chrome.
//   CHROME=/usr/bin/google-chrome node tools/v3-tests/test_hands.mjs [http://127.0.0.1:8795/functions-lab/]
// © 2026 Parminder Singh. All rights reserved.
import fs from 'node:fs';
import { chromium } from 'playwright-core';
import * as H from '../../site/v3/hand-pose.js';
let pass = 0, fail = 0;
const ok = (m, c, d = '') => { if (c) pass++; else { fail++; console.log('FAIL', m, d); } };
const base = process.argv[2] || 'http://127.0.0.1:8795/functions-lab/';

// Synthetic right hand in picture coordinates (x right, y down), palm to the camera, fingers up.
// Each finger: knuckle row at y 0.6, then 3 more points. curl folds the last three points toward the camera and down.
function hand({ curl = [0, 0, 0, 0, 0], palmToCamera = true } = {}) {
  const lm = []; lm[0] = { x: 0.5, y: 0.8, z: 0 };
  const xs = palmToCamera ? [0.6, 0.56, 0.5, 0.45, 0.4] : [0.4, 0.44, 0.5, 0.55, 0.6];   // thumb side on picture right for a right palm
  for (let f = 0; f < 5; f++) {
    const c = curl[f], baseY = f === 0 ? 0.72 : 0.6, step = f === 0 ? 0.05 : 0.06;
    let x = xs[f], y = baseY, z = 0, ang = 0;
    for (let j = 0; j < 4; j++) {
      lm[1 + f * 4 + j] = { x, y, z };
      ang += c * (f === 0 ? 0.6 : 1.25);   // bend at each joint, the knuckle too
      y -= step * Math.cos(ang); z -= step * Math.sin(ang); if (f === 0) x += 0.02 * (palmToCamera ? 1 : -1);
    }
  }
  return lm;
}
{
  const open = H.fingerCurls(hand()), fist = H.fingerCurls(hand({ curl: [1, 1, 1, 1, 1] }));
  ok('open hand: fingers nearly straight', open.slice(1).every((c) => c < 0.15), JSON.stringify(open));
  ok('fist: fingers curled', fist.slice(1).every((c) => c > 0.75), JSON.stringify(fist));
  const point = H.fingerCurls(hand({ curl: [0.8, 0, 1, 1, 1] }));
  ok('pointing: index straight, others curled', point[1] < 0.15 && point[2] > 0.75 && point[3] > 0.75 && point[4] > 0.75, JSON.stringify(point));
  ok('palm to camera faces +1', H.wristPose(hand(), 'right').facing > 0.5);
  ok('back of hand faces -1', H.wristPose(hand({ palmToCamera: false }), 'right').facing < -0.5);
  ok('fingers up point at pi/2 on screen', Math.abs(H.wristPose(hand()).dir - Math.PI / 2) < 0.05);
  ok('wrist bend kept within a real range', H.wristBend(3, 0) === 0.8 && H.wristBend(-3, 0) === -0.8 && Math.abs(H.wristBend(Math.PI / 2 + 0.2, Math.PI / 2) - 0.2) < 1e-9);
  ok('broken landmark set gives null', H.handPose([{ x: NaN, y: 0 }]) === null && H.handPose(null) === null);
  ok('easeHand moves part way', Math.abs(H.easeHand(H.REST, H.shape('fist'), 0.5).curl[2] - 0.575) < 1e-9);
  ok('no em dash in sources', !['src/v3/hand-pose.ts', 'src/v3/cast-hands.ts', 'src/v3/studio-mirror-cast.ts'].some((f) => fs.readFileSync(f, 'utf8').includes('—')));
}

const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block' }); const p = await ctx.newPage();
const errs = []; p.on('pageerror', (e) => errs.push(String(e)));
await p.goto(base + 'v3/', { waitUntil: 'load' }); await p.waitForSelector('#homeScreen.on', { timeout: 15000 });
ok('page: version ' + V + '', VRE.test(await p.textContent('#homeScreen')));
await (async (pg) => { if (await pg.$('#homeWorkshop[hidden]')) await pg.click('#homeWorkBtn'); })(p); await p.click('#homeScreen .hero [data-home="game"]');
await p.waitForFunction(() => window.FMMirror && document.querySelectorAll('#mgWho button').length > 20, null, { timeout: 20000 });
const pick = async (id) => { await p.click(`#mgWho button[data-id="${id}"]`); return p.waitForFunction((i) => window.FMMirror.shown() === i, id, { timeout: 20000 }).then(() => true, () => false); };
for (const id of ['ohm', 'lumi', 'kora', 'buzz', 'zip']) {
  const shown = await pick(id), r = await p.evaluate(() => window.FMMirror.rig());
  ok(`${id}: drawn with two hands and ten fingers`, shown && r && r.hands === 2 && r.fingers === 10, JSON.stringify(r));
}
const lumi = await (async () => { await pick('lumi'); return p.evaluate(() => window.FMMirror.rig()); })();
ok('lumi (no arms in the model) gets plain arms', lumi.addedArms === true && lumi.arms === 2);
await pick('kora');
// send a fist from the right hand, again and again like a camera would
const fist = hand({ curl: [1, 1, 1, 1, 1] }), open = hand();
const send = (lm) => p.evaluate((L) => window.dispatchEvent(new CustomEvent('fms-hands', { detail: { right: { pointer: { x: 0.6, y: 0.4 }, palm: { x: 0.6, y: 0.4 }, pinched: false, fist: true, lm: L, world: null, real: 'right' }, left: null } })), lm);
for (let i = 0; i < 25; i++) { await send(fist); await p.waitForTimeout(30); }
const a1 = await p.evaluate(() => window.FMMirror.arms());
ok('fist: the character curls its fingers', a1[1] && a1[1].curl.slice(1).every((c) => c > 0.6), JSON.stringify(a1[1] && a1[1].curl));
ok('fist: palm faces the camera like the player', a1[1].facing > 0.3, String(a1[1].facing));
for (let i = 0; i < 25; i++) { await send(open); await p.waitForTimeout(30); }
const a2 = await p.evaluate(() => window.FMMirror.arms());
ok('open: the character opens its fingers', a2[1].curl.slice(1).every((c) => c < 0.3), JSON.stringify(a2[1].curl));
const back = hand({ palmToCamera: false });
for (let i = 0; i < 25; i++) { await send(back); await p.waitForTimeout(30); }
ok('back of hand: the character turns its hand over', (await p.evaluate(() => window.FMMirror.arms()))[1].facing < -0.3);
// nobody there: after 8 s the character dances on its own (arms move and fingers wiggle)
await p.waitForTimeout(9000);
const d1 = await p.evaluate(() => window.FMMirror.arms()); await p.waitForTimeout(600); const d2 = await p.evaluate(() => window.FMMirror.arms());
ok('idle: the character dances by itself', Math.abs(d1[0].a1 - d2[0].a1) + Math.abs(d1[1].a1 - d2[1].a1) + Math.abs(d1[0].a2 - d2[0].a2) + Math.abs(d1[1].a2 - d2[1].a2) > 0.15,   /* 4.41: elbows too: in the arms-up bar only the elbows move */ JSON.stringify([d1[0].a1, d2[0].a1, d1[1].a1, d2[1].a1]));
ok('idle: fingers wiggle while dancing', Math.abs(d1[0].curl[2] - d2[0].curl[2]) + Math.abs(d1[1].curl[3] - d2[1].curl[3]) > 0.02);
await p.screenshot({ path: '/tmp/hands-game.png' });
ok('no page errors', errs.length === 0, errs.slice(0, 2).join(' | '));
await b.close();
console.log(`hands: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
