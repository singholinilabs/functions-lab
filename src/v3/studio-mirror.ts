// © 2026 Parminder Singh. All rights reserved.
// Gesture school: a small 3D character copies the player, and each level teaches one control the studio really uses.
// A level is passed only when the same signals the studio acts on arrive (pinch, fist, pointer, eye direction, lean),
// so what a child learns here is exactly what works on the workbench.
// Characters: the cast made in Blender (cast/*.glb, see studio-mirror-cast.ts). Bolt, Mochi and Pip were removed in 4.30.
// One plain unnamed helper shape stays hidden and shows only if a cast model cannot load. No pictures or sound leave the device.
import * as THREE from './vendor/three.module.js';
import { headPose, shapes, eyeDirection, lean, facing, unwrapAngle } from './body-logic.js';
import type { Point, Landmarks, FaceCategory, Activity } from './types';
import { castRig, faceShapes, freeRig, type Rig, type Pose } from './studio-mirror-cast.js';
import { handPose, wristBend, easeHand, shape, REST, type HandPose } from './hand-pose.js';
import { RoomEnvironment } from './vendor/three-addons/RoomEnvironment.js';
/** One hand as the game reads it. Tests pass only the fields a level needs, so every field is optional. */
interface GameHand { pointer?: Point; pinched?: boolean; fist?: boolean; palm?: Point; lm?: Landmarks; world?: Landmarks | null; real?: string }
interface GameHands { right?: GameHand | null; left?: GameHand | null }
interface GameBody { face?: { landmarks?: Landmarks; blendshapes?: FaceCategory[] } | null; pose?: Landmarks | null; world?: Landmarks | null }
/** What the judge remembers about the level being played. spots and view are set by the page for the star level. */
interface JudgeState { level: number; t0: number; seenMs: number; stars: number; pinches: number; wasPinch: boolean; fistX: number | null; fistMove: number; zoom0: number | null; zoom: number; eyeL: boolean; eyeR: boolean; eyeHold: number; eyeDir: string; base: { n: number; sum: number; size: number }; leanMs: number; last: number; spots?: Point[] | null; view?: { w: number; h: number } }
/** One arm of the character: its joints, where it is (a1, a2) and where it is heading (t1, t2). */
interface ArmParts { sh: THREE.Group; el: THREE.Group; palm: THREE.Mesh; thumb: THREE.Mesh; index: THREE.Mesh; spark: THREE.Mesh }
/** The game's state for one arm: where it is (a1, a2) and where it is heading (t1, t2). Kept when the character changes. */
interface Arm { a1: number; a2: number; t1: number; t2: number; pinch: number; fist: number; tp: number; tf: number; hand: HandPose; th: HandPose; thAt?: number; dir?: number; sho?: Point; shoAt?: number; bend?: number; bendAt?: number; handAt?: number }
type Character = { id: string; name: string; kind: string; body: number; belly: number; accent: number; say: string };
/** One button in the character picker: a cast member (loaded from cast/*.glb). */
export interface Choice { id: string; name: string; say: string; cast: boolean; accent: number }
/** Accent colours for the cast's floating hands and glow, picked from each model's own palette. */
const CAST_ACCENT: Record<string, number> = { ohm: 0x60a5fa, watt: 0xf59e0b, zip: 0x38bdf8, tinker: 0x34d399, lumi: 0xf472b6, sweep: 0x94a3b8, blinky: 0xef4444, buzz: 0xfacc15, rezzy: 0xa3e635, dot: 0xe5e7eb, tino: 0x14b8a6, sunny: 0xfbbf24, kora: 0xffd166, bree: 0xd7263d, tiko: 0x4cc9f0, nova: 0x39ff88, rev: 0xf97316, lexi: 0x9be7ff, tap: 0xd7263d, toasty: 0xff7b54, duo: 0xc0c7cf, jumpy: 0xfacc15 };
/** Pure: the picker list, in cast.json order. */
export function roster(cast: { id: string; name: string; part: string }[]): Choice[] {
  return cast.map((c) => ({ id: c.id, name: c.name, say: c.part, cast: true, accent: CAST_ACCENT[c.id] ?? 0xfcd34d }));
}
/** Pure: which character to start with. Only a choice the player made by pressing a button counts (picked: true);
 *  otherwise Watt. Before 4.15 the game saved its own starting character, so those old saves are not a choice. */
export function startPick(list: Choice[], saved: { id?: string; char?: number; picked?: boolean } | null): number {
  const at = (id: string) => list.findIndex((p) => p.id === id);
  if (saved && saved.picked === true && typeof saved.id === 'string' && at(saved.id) >= 0) return at(saved.id);
  return Math.max(0, at('watt'));
}
interface MirrorOptions { activity?: Pick<Activity, 'log'> | null; onClose?: () => void; onFinish?: () => void; cameraOn?: () => boolean; startCamera?: () => void; onDance?: () => void }

/** The hidden fallback: a plain shape, never in the picker. It draws only when a cast model cannot load. */
export const CHARACTERS = [
  { id: 'plain', name: 'Helper', kind: 'plain', body: 0x94a3b8, belly: 0xe2e8f0, accent: 0xfcd34d, say: 'a plain helper' },
];

// Each level: what to do, and test(state) which returns progress 0..1 (1 = passed).
export const LEVELS = [
  { id: 'hello', title: 'Say hello', how: 'Hold one hand up where the camera can see it.', teaches: 'The camera finds your hand.' },
  { id: 'point', title: 'Point', how: 'Move your hand to touch each star with the ring.', teaches: 'Your hand moves the ring, like a mouse.' },
  { id: 'pinch', title: 'Pinch to pick up', how: 'Touch thumb and first finger together, then open. Do it 3 times.', teaches: 'A pinch is a click. It also picks up parts.' },
  { id: 'fist', title: 'Fist to turn', how: 'Make a fist and slide it sideways.', teaches: 'A fist turns the 3D workbench.' },
  { id: 'zoom', title: 'Two hands to zoom', how: 'Pinch with both hands, then pull them apart.', teaches: 'Two pinches zoom in and out.' },
  { id: 'eyes', title: 'Look left, look right', how: 'Keep your head still. Look left with your eyes, then right.', teaches: 'The studio can see where you look.' },
  { id: 'lean', title: 'Lean in', how: 'Lean toward the screen.', teaches: 'Leaning in zooms the big workbench.' },
];

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const mat = (color: number, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, ...o });

// ---------- level logic (pure: no drawing), so it can be tested with plain data ----------
export function makeJudge() {
  const s: JudgeState = { level: 0, t0: 0, seenMs: 0, stars: 0, pinches: 0, wasPinch: false, fistX: null, fistMove: 0, zoom0: null, zoom: 0, eyeL: false, eyeR: false, eyeHold: 0, eyeDir: '', base: { n: 0, sum: 0, size: 0 }, leanMs: 0, last: 0 };
  const STARS = [{ x: 0.25, y: 0.35 }, { x: 0.75, y: 0.35 }, { x: 0.5, y: 0.7 }];
  const reset = (i: number) => Object.assign(s, { level: i, seenMs: 0, stars: 0, pinches: 0, wasPinch: false, fistX: null, fistMove: 0, zoom0: null, zoom: 0, eyeL: false, eyeR: false, eyeHold: 0, eyeDir: '', leanMs: 0 });
  function hands(h: GameHands, now: number) {
    const dt = clamp(now - (s.last || now), 0, 200); s.last = now;
    const R = h.right, L = h.left, any = R || L, id = LEVELS[s.level] && LEVELS[s.level].id;
    if (id === 'hello') { s.seenMs = any ? s.seenMs + dt : Math.max(0, s.seenMs - dt); return clamp(s.seenMs / 900, 0, 1); }
    if (id === 'point') {   // either hand counts. With a real view the distance is measured in screen pixels, so a tall phone screen is judged fairly.
      const p = (R && R.pointer) || (L && L.pointer), st = (s.spots || STARS)[s.stars], v = s.view;
      if (p && st) { const d = v ? Math.hypot((p.x - st.x) * v.w, (p.y - st.y) * v.h) : Math.hypot(p.x - st.x, p.y - st.y); if (d < (v ? 0.09 * Math.min(v.w, v.h) + 26 : 0.09)) s.stars++; }
      return s.stars / STARS.length; }
    if (id === 'pinch') { const p = !!(R && R.pinched) || !!(L && L.pinched && !R); if (s.wasPinch && !p) s.pinches++; s.wasPinch = p; return clamp(s.pinches / 3, 0, 1); }
    if (id === 'fist') { const f = (L && L.fist && L) || (R && R.fist && R); if (f) { const x = f.palm ? f.palm.x : 0.5; if (s.fistX == null) s.fistX = x; s.fistMove = Math.max(s.fistMove, Math.abs(x - s.fistX)); } else s.fistX = null; return clamp(s.fistMove / 0.15, 0, 1); }
    if (id === 'zoom') { if (R && L && R.pinched && L.pinched && R.palm && L.palm) { const d = Math.hypot(R.palm.x - L.palm.x, R.palm.y - L.palm.y); if (s.zoom0 == null) s.zoom0 = d; s.zoom = Math.max(s.zoom, Math.abs(d - s.zoom0)); } else s.zoom0 = null; return clamp(s.zoom / 0.15, 0, 1); }
    return null;
  }
  function body(b: GameBody | null | undefined, now: number) {
    const id = LEVELS[s.level] && LEVELS[s.level].id, f = b && b.face;
    if (!f || !f.landmarks) return null;
    const hp = headPose(f.landmarks);
    if (s.base.n < 12) { s.base.n++; s.base.sum += hp.size; s.base.size = s.base.sum / s.base.n; }
    if (id === 'eyes') {
      const d = eyeDirection(shapes(f.blendshapes));
      if (d === s.eyeDir) s.eyeHold++; else { s.eyeDir = d; s.eyeHold = 1; }
      if (s.eyeHold >= 3) { if (d === 'left') s.eyeL = true; if (d === 'right') s.eyeR = true; }
      return (s.eyeL ? 0.5 : 0) + (s.eyeR ? 0.5 : 0);
    }
    if (id === 'lean') { if (s.base.n >= 12 && lean(hp, s.base) === 'in') s.leanMs += 100; return clamp(s.leanMs / 600, 0, 1); }
    return null;
  }
  return { s, STARS, reset, hands, body };
}

// ---------- the character ----------
function buildCharacter(c: Character) {
  const g = new THREE.Group(), M = mat(c.body), B = mat(c.belly), A = mat(c.accent), dark = mat(0x1f2937), white = mat(0xffffff, { roughness: 0.3 });
  const sphere = (r: number, m: THREE.Material, sx = 1, sy = 1, sz = 1) => { const o = new THREE.Mesh(new THREE.SphereGeometry(r, 28, 20), m); o.scale.set(sx, sy, sz); return o; };
  const cap = (r: number, l: number, m: THREE.Material) => new THREE.Mesh(new THREE.CapsuleGeometry(r, l, 6, 14), m);
  const box = (w: number, h: number, d: number, m: THREE.Material) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const torso = c.kind === 'robot' ? box(2.3, 2.4, 1.6, M) : sphere(1.35, M, 1, 1.05, 0.9); torso.position.y = 1.9; g.add(torso);
  const belly = sphere(0.85, B, 1, 1, 0.5); belly.position.set(0, 1.8, 0.62 * (c.kind === 'robot' ? 1.15 : 1)); g.add(belly);
  for (const sx of [-0.6, 0.6]) { const f = sphere(0.45, M, 1, 0.6, 1.3); f.position.set(sx, 0.3, 0.2); g.add(f); }
  // head
  const head = new THREE.Group(); head.position.y = 3.3; g.add(head);
  const skull = c.kind === 'robot' ? box(2.4, 1.9, 1.8, M) : sphere(1.25, M, 1.05, 0.95, 0.95); skull.position.y = 0.95; head.add(skull);
  const eyes: THREE.Mesh[] = [], lids: THREE.Group[] = [];
  for (const sx of [-0.48, 0.48]) {
    const eye = new THREE.Group(); eye.position.set(sx, 1.05, c.kind === 'robot' ? 0.92 : 1.02); head.add(eye);
    eye.add(sphere(0.3, white, 1, 1, 0.5)); const pupil = sphere(0.14, dark, 1, 1, 0.5); pupil.position.z = 0.12; eye.add(pupil);
    eyes.push(pupil); lids.push(eye);
  }
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.06, 8, 20, Math.PI), dark); mouth.rotation.z = Math.PI; mouth.position.set(0, 0.55, c.kind === 'robot' ? 0.93 : 1.08); head.add(mouth);
  if (c.kind === 'robot') { const st = cap(0.05, 0.5, dark); st.position.y = 2.2; head.add(st); const bulb = sphere(0.17, mat(c.accent, { emissive: c.accent, emissiveIntensity: 0.6 })); bulb.position.y = 2.6; head.add(bulb);
    for (const sx of [-1.3, 1.3]) { const e = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.2, 16), A); e.rotation.z = Math.PI / 2; e.position.set(sx, 0.95, 0); head.add(e); } }
  if (c.kind === 'sprout') { const stem = cap(0.05, 0.4, A); stem.position.y = 2.2; head.add(stem); for (const sx of [-1, 1]) { const leaf = sphere(0.32, A, 1.5, 0.35, 0.8); leaf.position.set(sx * 0.4, 2.5, 0); leaf.rotation.z = sx * -0.5; head.add(leaf); }
    for (const sx of [-0.75, 0.75]) { const ck = sphere(0.16, mat(0xf9a8d4), 1, 0.7, 0.4); ck.position.set(sx, 0.72, 1.0); head.add(ck); } }
  if (c.kind === 'dragon') { for (const sx of [-0.55, 0.55]) { const horn = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.6, 12), B); horn.position.set(sx, 2.15, 0); horn.rotation.z = sx * -0.35; head.add(horn); }
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.35, 1.6, 12), M); tail.position.set(1.2, 1.0, -0.6); tail.rotation.z = -1.9; g.add(tail);
    for (let i = 0; i < 3; i++) { const sp = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.35, 8), A); sp.position.set(0, 2.5 - i * 0.55, -0.85); sp.rotation.x = -0.6; g.add(sp); } }
  // arms: shoulder pivot -> upper arm -> elbow pivot -> forearm -> hand. Index 0 is the arm on the left of the screen.
  const arms = [-1, 1].map((sx): ArmParts => {
    const sh = new THREE.Group(); sh.position.set(sx * (c.kind === 'robot' ? 1.35 : 1.25), 2.7, 0); g.add(sh);
    const up = cap(0.24, 0.8, M); up.position.y = -0.6; sh.add(up);
    const el = new THREE.Group(); el.position.y = -1.2; sh.add(el);
    const fo = cap(0.21, 0.7, M); fo.position.y = -0.5; el.add(fo);
    const hand = new THREE.Group(); hand.position.y = -1.1; el.add(hand);
    const palm = sphere(0.33, B); hand.add(palm);
    const thumb = cap(0.08, 0.25, B), index = cap(0.08, 0.3, B); thumb.position.set(-0.22, -0.28, 0.1); index.position.set(0.22, -0.3, 0.1); hand.add(thumb, index);
    const spark = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.05, 8, 20), mat(0xfde047, { emissive: 0xfde047, emissiveIntensity: 1 })); spark.position.y = -0.5; spark.visible = false; hand.add(spark);
    return { sh, el, palm, thumb, index, spark };
  });
  return { g, head, eyes, lids, mouth, arms, torso };
}
/** A classic character as a Rig, so the game drives it exactly like a cast member. */
function classicRig(c: Character): Rig {
  const ch = buildCharacter(c); let face = { smile: 0, surprise: 0 };
  return { g: ch.g, face: () => face,
    info: () => ({ kind: 'classic', id: c.id, arms: 2, orbs: false, head: true, eyes: 2, morphs: [] }),
    pose(p: Pose) {
      ch.head.rotation.set(p.pitch, p.yaw, p.roll);
      ch.eyes.forEach((e) => { e.position.x = 0.11 * p.eyeX; e.position.y = 0.09 * p.eyeY; }); ch.lids.forEach((e) => { e.scale.y = 1 - 0.9 * p.blink; });
      ch.mouth.scale.set(1 + 0.5 * p.smile - 0.3 * p.surprise, 1 + 0.8 * p.smile + 1.2 * p.surprise, 1); face = { smile: p.smile, surprise: p.surprise };
      ch.arms.forEach((a, i) => { const st = p.arms[i]!; a.sh.rotation.z = st.a1; a.el.rotation.z = st.a2;
        a.thumb.position.x = -0.22 + 0.2 * st.pinch; a.index.position.x = 0.22 - 0.2 * st.pinch; a.spark.visible = st.pinch > 0.6; a.spark.rotation.z = p.now / 200;
        const f = 1 - 0.3 * st.fist; a.palm.scale.setScalar(f + 0.25 * st.fist); a.thumb.visible = a.index.visible = st.fist < 0.5; });
    } };
}

// ---------- the game ----------
// How far a value moves toward its target in one frame. It depends on the time since the last frame, not on the
// number of frames, so the character answers just as quickly on a slow device that draws 20 frames a second as on a
// fast one that draws 60. (Before 4.7 it was a fixed share per frame, which made slow devices three times laggier.)
export function easeK(dtMs: number, tauMs: number) { return 1 - Math.exp(-Math.max(0, Math.min(dtMs, 250)) / tauMs); }
export const EASE = { head: 45, arm: 40, grip: 30 }; // milliseconds to cover about two thirds of the way

export function startMirror({ activity = null, onClose = () => {}, onFinish = () => {}, cameraOn = () => false, startCamera = () => {}, onDance }: MirrorOptions = {}) {
  const css = document.createElement('style'); css.textContent = `
#mirrorGame{position:fixed;inset:0;z-index:8500;display:none;background:radial-gradient(1200px 700px at 30% 20%,#1e2a78 0%,#0b1030 55%,#070a1f 100%);color:#fff;font:500 16px/1.5 system-ui,Segoe UI,Arial,sans-serif}
#mirrorGame.on{display:grid;grid-template-columns:1.2fr 1fr;grid-template-rows:auto 1fr}
#mirrorGame .mg-top{grid-column:1/3;display:flex;gap:12px;align-items:center;padding:14px 20px}
#mirrorGame h2{margin:0;font-size:20px;flex:1;color:#fff}
#mirrorGame button{font:inherit;font-weight:700;border:0;border-radius:14px;padding:12px 18px;min-height:48px;cursor:pointer;background:rgba(255,255,255,.12);color:#fff}
#mirrorGame button:hover{background:rgba(255,255,255,.2)}#mirrorGame button:focus-visible{outline:3px solid #fde047;outline-offset:2px}
#mirrorGame button.gold{background:linear-gradient(180deg,#fcd34d,#f59e0b);color:#3b2300}
#mgStage{position:relative;min-height:0}#mgCanvas{width:100%;height:100%;display:block}
#mgStars{position:absolute;inset:0;pointer-events:none}#mgStars i{position:absolute;font-style:normal;font-size:44px;transform:translate(-50%,-50%);filter:drop-shadow(0 0 12px #fde047)}
#mgStars i.got{opacity:.2;filter:none}
#mgSide{padding:8px 24px 24px;overflow:auto;display:flex;flex-direction:column;gap:14px}#mgSide>*{flex:none}
#mgCard{background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.16);border-radius:22px;padding:22px}
#mgCard .step{color:#fcd34d;font-weight:800;letter-spacing:.08em;text-transform:uppercase;font-size:13px}
#mgCard h3{font-size:30px;line-height:1.15;margin:6px 0 10px;color:#fff}#mgCard p{margin:0 0 8px;font-size:18px}#mgCard .why{color:#c7d2fe;font-size:15px}
#mgBar{height:14px;border-radius:99px;background:rgba(255,255,255,.14);overflow:hidden;margin-top:14px}#mgBar b{display:block;height:100%;width:0;border-radius:99px;background:linear-gradient(90deg,#34d399,#fde047);transition:width .15s}
#mgSay{min-height:28px;font-size:18px;font-weight:700;color:#a7f3d0}
#mgDots{display:flex;gap:8px;flex-wrap:wrap}#mgDots span{width:34px;height:34px;border-radius:50%;display:grid;place-items:center;font-weight:800;font-size:14px;background:rgba(255,255,255,.12)}
#mgDots span.done{background:#34d399;color:#053}#mgDots span.now{outline:3px solid #fde047}#mgDots span.skip{background:#64748b}
#mgWho{display:flex;gap:8px;overflow-x:auto;padding:4px 2px 8px;scrollbar-width:thin;scroll-snap-type:x proximity}#mgWho button{flex:none;width:96px;padding:8px 6px!important;display:flex;flex-direction:column;align-items:center;gap:2px;text-align:center;line-height:1.15;scroll-snap-align:start}#mgWho button img{width:52px;height:52px;object-fit:contain;pointer-events:none}#mgWho button .mgi{width:52px;height:52px;border-radius:50%;display:block}#mgWho button small{display:block;font-weight:500;opacity:.8;font-size:12px}#mgWho button[aria-pressed=true]{background:#fff;color:#0b1030}
#mgWhoL{margin:0;font-size:14px;color:#c7d2fe}
#mgWho{-webkit-mask-image:linear-gradient(90deg,#000 88%,transparent);mask-image:linear-gradient(90deg,#000 88%,transparent)}
#mgRow{display:flex;gap:10px;flex-wrap:wrap}
@media(max-width:820px){#mirrorGame.on{grid-template-columns:1fr;grid-template-rows:auto 42vh 1fr}#mirrorGame .mg-top{grid-column:1}#mgCard h3{font-size:24px}}
@media(prefers-reduced-motion:reduce){#mgBar b{transition:none}}`;
  document.head.appendChild(css);
  const root = document.createElement('div'); root.id = 'mirrorGame'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', 'Gesture school');
  root.innerHTML = `<div class="mg-top"><h2>Gesture school: learn the moves</h2><button type="button" id="mgDance" class="gold">🎵 Dance party</button><button type="button" id="mgClose">Close ✕</button></div>
<div id="mgStage"><canvas id="mgCanvas" role="img" aria-label="A 3D character that copies your movements"></canvas><div id="mgStars"></div></div>
<div id="mgSide"><p id="mgWhoL" role="status" aria-live="polite">Pick who copies you</p><div id="mgWho" role="group" aria-label="Choose your character"></div>
<div id="mgCard"><div class="step" id="mgStep"></div><h3 id="mgTitle"></h3><p id="mgHow"></p><p class="why" id="mgWhy"></p><div id="mgBar" role="progressbar" aria-valuemin="0" aria-valuemax="100"><b></b></div></div>
<div id="mgSay" role="status" aria-live="polite"></div>
<div id="mgRow"><button type="button" id="mgCam" class="gold">Turn the camera on</button><button type="button" id="mgSkip">Skip this one</button><button type="button" id="mgAgain">Start again</button></div>
<div id="mgDots" aria-label="Levels"></div></div>`;
  document.body.appendChild(root);
  const $ = (id: string) => root.querySelector<HTMLElement>('#' + id)!;
  const judge = makeJudge(); let results = LEVELS.map(() => ''), open = false, raf = 0, charIx = 0, lastInput = 0, passAt = 0, levelT0 = 0, finished = false;
  let saved: { id?: string; char?: number; picked?: boolean } | null = null; try { saved = JSON.parse(localStorage.getItem('fms-mirror') || '{}'); } catch (e) {}
  let list: Choice[] = roster([]); charIx = startPick(list, saved);
  // Until cast.json arrives the list is empty: draw nothing yet.
  let castKnown = false;
  // The game's own arm state (where each arm is and where it is heading). The character only draws it.
  const AS: Arm[] = [-1, 1].map((sx) => ({ a1: sx * 0.25, a2: 0, t1: sx * 0.25, t2: 0, pinch: 0, fist: 0, tp: 0, tf: 0, hand: { ...REST }, th: { ...REST } }));

  // scene
  const canvas = $('mgCanvas') as HTMLCanvasElement; let renderer: THREE.WebGLRenderer | null = null, scene: THREE.Scene | null = null, camera: THREE.PerspectiveCamera | null = null, ch: Rig | null = null, shown = '', envDone = false;
  let glAway = false;
  function initScene() {
    // Phones and tablets: no edge smoothing and a lower pixel count. The character is big and simple, so it still looks
    // clean, and the graphics chip is left for the camera models.
    const lite = (() => { try { return matchMedia('(pointer: coarse)').matches; } catch (e) { return false; } })();
    renderer = new THREE.WebGLRenderer({ canvas, antialias: !lite, alpha: true, powerPreference: 'high-performance' }); renderer.setPixelRatio(Math.min(devicePixelRatio || 1, lite ? 1.25 : 1.5));
    scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100); camera.position.set(0, 2.9, 13); camera.lookAt(0, 2.5, 0);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x334155, 1.7)); const d = new THREE.DirectionalLight(0xffffff, 1.6); d.position.set(4, 8, 6); scene.add(d);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(3.2, 48), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.08 })); floor.rotation.x = -Math.PI / 2; scene.add(floor);
    setChar(charIx);
  }
  let want = 0;
  async function setChar(i: number, byPlayer = false) {
    charIx = clamp(i, 0, list.length - 1); const pk = list[charIx]; if (!pk) return;
    if (byPlayer) { saved = { id: pk.id, picked: true }; try { localStorage.setItem('fms-mirror', JSON.stringify(saved)); } catch (e) {} }
    markPicked(pk.id);
    if (!scene || (!castKnown && !pk.cast)) return; const my = ++want; let rig: Rig;
    if (pk.cast) {
      try { const mc = await import('./studio-cast.js'); const m = await mc.castModel(pk.id); if (my !== want) return; rig = castRig(pk.id, m.scene, pk.accent); lightForCast(); }
      catch (e) {
        // 4.25: never show a different character silently. Draw the hidden plain helper and say why.
        console.error(e); if (my !== want) return; const fb = CHARACTERS[0]!; rig = classicRig(fb);
        if (!scene) return; if (ch) { scene.remove(ch.g); if (ch !== rig) freeRig(ch); } ch = rig; scene.add(ch.g); shown = fb.id;
        const k = list.findIndex((x) => x.id === fb.id); if (k >= 0) charIx = k;
        markPicked(fb.id); whoNote(pk.name + ' could not load (check the internet). Showing ' + fb.name + ' for now. Tap ' + pk.name + ' to try again.'); nameLine(); return;
      }
    } else rig = classicRig(CHARACTERS.find((c) => c.id === pk.id) || CHARACTERS[0]!);
    if (!scene) return; if (ch) { scene.remove(ch.g); if (ch !== rig) freeRig(ch); } ch = rig; scene.add(ch.g); shown = pk.id; whoNote(''); nameLine();
  }
  /** Marks the picker button of the character id as pressed and scrolls it into view (the strip is wider than a phone). */
  function markPicked(id: string) {
    [...$('mgWho').children].forEach((b) => { const on = (b as HTMLElement).dataset.id === id; b.setAttribute('aria-pressed', String(on));
      if (on) { try { (b as HTMLElement).scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (e) {} } });
  }
  /** The line above the picker: how many characters there are, or why the picked one is not on screen. */
  function whoNote(msg: string) { const l = document.getElementById('mgWhoL'); if (l) l.textContent = msg || 'Pick who copies you (' + list.length + ' characters, scroll for more)'; }
  /** The cast was lit in Blender for soft studio light: give the scene the same kind of light once. */
  function lightForCast() {
    if (envDone || !renderer || !scene) return; envDone = true;
    try { const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose(); } catch (e) { console.error(e); }
    // H6: a render-target environment is lost with the context, so it is made again when the context comes back
    canvas.addEventListener('webglcontextrestored', () => { if (!renderer || !scene) return; try { const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose(); } catch (e) {} });
  }
  /** The line under the card names the character on screen (the list can change while the cast loads). */
  function nameLine() { const who = list[charIx] || { name: CHARACTERS[0]!.name }; if (open && !finished && !passAt && cameraOn()) $('mgSay').textContent = `Watch ${who.name}, then you try.`; }
  function renderWho() {
    $('mgWho').innerHTML = '';
    list.forEach((pk, i) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.id = pk.id; b.setAttribute('aria-pressed', String(i === charIx));
      b.innerHTML = (pk.cast ? `<img src="cast/${pk.id}.webp" alt="" loading="lazy" decoding="async">` : `<span class="mgi" style="background:#${pk.accent.toString(16).padStart(6, '0')}"></span>`) + `${pk.name}<small>${pk.say}</small>`;
      b.addEventListener('click', () => { void setChar(i, true); log('character', { who: pk.id }); }); $('mgWho').appendChild(b); });
  }
  renderWho();
  import('./studio-cast.js').then((mc) => mc.loadCast()).then((cast) => {
    castKnown = true; const keep = list[charIx]?.id, chosen = !!(saved && saved.picked === true); list = roster(cast); renderWho();
    const k = chosen && keep ? list.findIndex((p) => p.id === keep) : -1;
    charIx = k >= 0 ? k : startPick(list, saved); if (list[charIx]) markPicked(list[charIx]!.id); whoNote('');
    if (scene && list[charIx] && shown !== list[charIx]!.id) void setChar(charIx);
  }).catch((e) => { console.error(e); castKnown = true; const f = CHARACTERS[0]!; list = [{ id: f.id, name: f.name, say: f.say, cast: false, accent: f.accent }]; charIx = 0; renderWho(); if (scene && !shown) void setChar(0); });   // no cast list: the plain helper still plays

  // targets driven by the player (or by the demo)
  const T: Record<string, number> = { roll: 0, yaw: 0, pitch: 0, lean: 0, eyeX: 0, eyeY: 0, blink: 0, smile: 0, surprise: 0, frown: 0, squint: 0, jump: 0, tilt: 0, turn: 0 };
  const C: Record<string, number> = { roll: 0, yaw: 0, pitch: 0, lean: 0, eyeX: 0, eyeY: 0, blink: 0, smile: 0, surprise: 0, frown: 0, squint: 0, tilt: 0, turn: 0, body: 0 };
  T.body = 0;   // 4.41 whole body: + when the player jumps (hips higher than usual), - when they crouch
  let hipRest: number | null = null;
  const ASPECT = 4 / 3;
  const armFrom = (S: Point, E: Point, W: Point) => { const a1 = Math.atan2(-(E.y - S.y), (E.x - S.x) * ASPECT) + Math.PI / 2, a2 = Math.atan2(-(W.y - E.y), (W.x - E.x) * ASPECT) + Math.PI / 2; return [a1, a2 - a1]; };
  function onHands(h: GameHands) {
    if (!open) return; const now = lastInput = performance.now();
    const R = h.right, L = h.left;
    { // hands are already mirrored to the screen: the right hand is on the right
      for (const [hand, arm, sx] of [[L, AS[0], 0.4], [R, AS[1], 0.6]] as [GameHand | null | undefined, Arm, number][]) {
        arm.tp = hand && hand.pinched ? 1 : 0; arm.tf = hand && hand.fist ? 1 : 0;
        // A hand that is in view steers its arm on every camera frame. The body model is slower (it runs on some frames
        // only), so waiting for it made the arms trail behind. It still gives the shoulder point and a little elbow bend.
        // 4.33: the fingers, the wrist turn and the wrist bend copy the player's hand
        const hp = hand && hand.lm ? handPose(hand.lm, hand.world || null, hand.real === 'left' || hand.real === 'right' ? hand.real : arm === AS[1] ? 'right' : 'left') : null;
        if (hp) { arm.th = hp; arm.dir = hp.dir; arm.thAt = now; }
        if (hand && hand.palm) { const S = arm.sho && now - arm.shoAt! < 1500 ? arm.sho : { x: sx, y: 0.52 }; arm.t1 = Math.atan2(-(hand.palm.y - S.y), (hand.palm.x - S.x) * ASPECT) + Math.PI / 2; arm.t2 = now - (arm.bendAt || 0) < 500 ? 0.35 * (arm.bend || 0) : 0; arm.handAt = now; }
        else if (!hand && !poseAt()) { arm.t1 = (arm === AS[0] ? -1 : 1) * 0.25; arm.t2 = 0; }
      }
    }
    if (LEVELS[judge.s.level] && LEVELS[judge.s.level].id === 'point') {   // where the stars really are on this screen (the ring is measured across the whole screen)
      const els = [...$('mgStars').children]; judge.s.view = { w: innerWidth, h: innerHeight };
      judge.s.spots = els.length === judge.STARS.length ? els.map(e => { const r = e.getBoundingClientRect(); return { x: (r.left + r.width / 2) / innerWidth, y: (r.top + r.height / 2) / innerHeight }; }) : null;
    }
    const p = judge.hands(h, performance.now()); if (p != null) progress(p);
  }
  let poseSeen = 0, turnU: number | null = null; const poseAt = () => performance.now() - poseSeen < 600;
  function onBody(b: GameBody) {
    if (!open) return; lastInput = performance.now();
    const f = b && b.face, P = b && b.pose;
    if (f && f.landmarks) {
      const lm = f.landmarks, hp = headPose(lm), sh = shapes(f.blendshapes);
      T.roll = clamp(Math.atan2(lm[263].y - lm[33].y, lm[263].x - lm[33].x), -0.6, 0.6);     // image is not mirrored, the character is: same sign works because both flip
      T.yaw = clamp(-hp.yaw * 1.6, -0.7, 0.7); T.pitch = clamp((hp.pitch - 0.3) * 1.5, -0.4, 0.4);
      const d = eyeDirection(sh); T.eyeX = d === 'left' ? -1 : d === 'right' ? 1 : 0; T.eyeY = d === 'up' ? 1 : d === 'down' ? -1 : 0; T.blink = d === 'closed' ? 1 : 0;
      const fs = faceShapes(sh); T.smile = fs.smile; T.surprise = fs.surprise; T.frown = fs.frown; T.squint = fs.squint; T.lean = judge.s.base.n >= 12 && lean(hp, judge.s.base) === 'in' ? 1 : 0;
    }
    if (P && P.length > 16) {
      const m = (i: number) => ({ x: 1 - P[i].x, y: P[i].y }), ok = (i: number) => P[i] && (P[i].visibility == null || P[i].visibility > 0.4);
      poseSeen = performance.now();
      // the player's left arm (11, 13, 15) is on the left of the mirrored picture
      for (const [arm, s, e, w] of [[AS[0], 11, 13, 15], [AS[1], 12, 14, 16]] as [Arm, number, number, number][]) {
        if (!(ok(s) && ok(e) && ok(w))) continue;
        const [a1, a2] = armFrom(m(s), m(e), m(w)); arm.sho = m(s); arm.shoAt = poseSeen; arm.bend = a2; arm.bendAt = poseSeen;
        if (poseSeen - (arm.handAt || 0) > 250) { arm.t1 = a1; arm.t2 = a2; } // the hand, when seen, is newer than the body
      }
      if (ok(11) && ok(12)) T.tilt = clamp(Math.atan2(m(12).y - m(11).y, (m(12).x - m(11).x) * ASPECT), -0.4, 0.4);
      // 4.19: the character turns its whole body the way you turn, a full spin too (mirrored, like the arms)
      if (ok(11) && ok(12)) { turnU = unwrapAngle(turnU, facing(P, b.world)); T.turn = -turnU; }
      // 4.41 whole-body copying: jump and crouch. The hips' usual height is learned slowly; going up lifts the character,
      // going down squats it. Shoulders stand in when the hips are out of the picture.
      const hy = ok(23) && ok(24) ? (P[23]!.y + P[24]!.y) / 2 : ok(11) && ok(12) ? (P[11]!.y + P[12]!.y) / 2 + 0.25 : null;
      if (hy != null) { hipRest = hipRest == null ? hy : hipRest * 0.98 + hy * 0.02; T.body = clamp((hipRest - hy) * 6, -0.6, 1); }
    }
    const p = judge.body(b, performance.now()); if (p != null) progress(p);
  }
  // Before the player moves, the character shows the move.
  function demo(t: number) {
    const id = LEVELS[judge.s.level] ? LEVELS[judge.s.level].id : '', w = Math.sin(t / 260), A0 = AS[0]!, A1 = AS[1]!;
    A0.t1 = -0.25; A0.t2 = 0; A1.t1 = 0.25; A1.t2 = 0; A0.tp = A1.tp = A0.tf = A1.tf = 0; A0.th = { ...REST }; A1.th = { ...REST }; A0.dir = A1.dir = undefined; T.eyeX = T.lean = 0; T.turn = Math.round(T.turn / (2 * Math.PI)) * 2 * Math.PI;   // face the front again (4.19)
    if (id === 'hello') { A1.t1 = 2.5; A1.t2 = 0.4 * w; A1.th = shape('open'); }
    if (id === 'point') { A1.t1 = 1.9 + 0.5 * w; A1.t2 = 0.2; A1.th = shape('point'); }
    if (id === 'pinch') { A1.t1 = 1.7; A1.t2 = 0.5; A1.tp = w > 0 ? 1 : 0; A1.th = w > 0 ? shape('pinch') : shape('open'); }
    if (id === 'fist') { A0.t1 = -1.6 + 0.5 * w; A0.t2 = -0.4; A0.tf = 1; A0.th = shape('fist'); }
    if (id === 'zoom') { A0.t1 = -1.5 - 0.4 * w; A1.t1 = 1.5 + 0.4 * w; A0.tp = A1.tp = 1; A0.th = A1.th = shape('pinch'); }
    if (id === 'eyes') T.eyeX = w > 0 ? 1 : -1;
    if (id === 'lean') T.lean = w > 0 ? 1 : 0;
  }
  const DANCE_AFTER = 8000;
  function dance(t: number) {
    const beat = t / 500, b = Math.sin(beat * Math.PI), A0 = AS[0]!, A1 = AS[1]!, step = Math.floor(beat / 4) % 4;
    // four moves, one bar each: arms up and down, side sway, wave both, roll the arms
    if (step === 0) { A0.t1 = -0.6 - 1.6 * Math.max(0, b); A1.t1 = 0.6 + 1.6 * Math.max(0, -b); A0.t2 = A1.t2 = 0.3; }
    else if (step === 1) { A0.t1 = -1.2 + 0.5 * b; A1.t1 = 1.2 + 0.5 * b; A0.t2 = A1.t2 = 0.6 * b; }
    else if (step === 2) { A0.t1 = -2.5; A1.t1 = 2.5; A0.t2 = 0.4 * b; A1.t2 = -0.4 * b; }
    else { A0.t1 = -1.5 + 0.8 * Math.sin(beat * Math.PI / 2); A1.t1 = 1.5 + 0.8 * Math.cos(beat * Math.PI / 2); A0.t2 = A1.t2 = 1.0; }
    A0.tp = A1.tp = A0.tf = A1.tf = 0; A0.th = shape('wiggle', t); A1.th = shape('wiggle', t + 300); A0.dir = A1.dir = undefined;
    T.roll = 0.18 * b; T.yaw = 0.25 * Math.sin(beat * Math.PI / 4); T.pitch = 0; T.tilt = 0.12 * b; T.smile = 1; T.surprise = 0; T.frown = 0; T.squint = 0; T.lean = 0;
    T.eyeX = Math.sin(beat * Math.PI / 2) > 0.6 ? 1 : Math.sin(beat * Math.PI / 2) < -0.6 ? -1 : 0; T.blink = (beat % 8) > 7.85 ? 1 : 0;
    T.jump = Math.abs(b) * 0.25; dancing = true;
  }
  let dancing = false;
  let lastFrameAt = 0, lastEase = 0;
  function frame() {
    if (!open) return; raf = requestAnimationFrame(frame);
    const tF = performance.now(), PF = window.FMPerf; if (PF && lastFrameAt && tF - lastFrameAt < 2000) PF.add('charactersGap', tF - lastFrameAt); lastFrameAt = tF;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (w && h && (canvas.width !== Math.round(w * renderer!.getPixelRatio()) || canvas.height !== Math.round(h * renderer!.getPixelRatio()))) { renderer!.setSize(w, h, false); camera!.aspect = w / h; camera!.updateProjectionMatrix(); }
    const now = performance.now(), idle = now - lastInput > 1200;
    // 4.33: nobody in front of the camera for 8 s (or the game is finished): the character dances on its own to a 120 BPM beat
    if (now - lastInput > DANCE_AFTER || (finished && idle)) dance(now); else if (idle && !finished) demo(now);
    const dtF = lastEase ? now - lastEase : 16.7; lastEase = now;
    const kH = easeK(dtF, EASE.head), kA = easeK(dtF, EASE.arm), kG = easeK(dtF, EASE.grip);
    for (const k of Object.keys(C)) C[k] += (T[k] - C[k]) * kH;
    for (const a of AS) { a.a1 += (a.t1 - a.a1) * kA; a.a2 += (a.t2 - a.a2) * kA; a.pinch += (a.tp - a.pinch) * kG; a.fist += (a.tf - a.fist) * kG;
      // a hand not seen for 600 ms relaxes; the wrist bend is measured against where the arm points now
      if (a.thAt && now - a.thAt > 600 && !dancing && now - lastInput < 1200) { a.th = { ...REST }; a.dir = undefined; }
      const tgt = a.dir != null ? { ...a.th, roll: wristBend(a.dir, a.a1 - Math.PI / 2) } : a.th;
      a.hand = easeHand(a.hand, tgt, kG); }
    const danceHop = dancing ? T.jump || 0 : 0; dancing = false;
    if (ch) {
      ch.g.rotation.z = C.tilt * 0.5; ch.g.rotation.y = C.turn;
      const s = 1 + 0.16 * C.lean; ch.g.scale.setScalar(s);
      const hop = passAt && now - passAt < 900 ? Math.abs(Math.sin((now - passAt) / 150)) * 0.5 : 0, body = dancing || idle ? 0 : C.body;
      ch.g.position.y = hop + danceHop + 0.04 * Math.sin(now / 600) + Math.max(0, body) * 0.5;
      if (body < 0) ch.g.scale.y = s * (1 + body * 0.25);   // a crouch squashes the character a little
      // face: the player's own smile and surprise; a big smile while it hops after a pass; a short "oh" when a new move starts
      const fresh = !finished && !passAt && now - levelT0 < 700 ? 1 : 0;
      ch.pose({ pitch: C.pitch, yaw: C.yaw, roll: C.roll, eyeX: C.eyeX, eyeY: C.eyeY, blink: C.blink,
        smile: hop ? 1 : C.smile, surprise: hop ? 0 : Math.max(C.surprise, fresh), frown: hop ? 0 : C.frown, squint: hop ? 0 : C.squint,
        arms: AS.map((a) => ({ a1: a.a1, a2: a.a2, pinch: a.pinch, fist: a.fist, hand: a.hand })), now });
    }
    renderer!.render(scene!, camera!);
    if (PF) PF.add('characters', performance.now() - tF);
  }

  // ---------- levels ----------
  const log = (what: string, data: Record<string, unknown> = {}) => { try { activity && activity.log && activity.log('game', { what, ...data }); } catch (e) {} };
  function show() {
    const i = judge.s.level, L = LEVELS[i];
    $('mgDots').innerHTML = LEVELS.map((l, k) => `<span class="${results[k] === 'pass' ? 'done' : results[k] === 'skip' ? 'skip' : ''}${k === i && !finished ? ' now' : ''}" title="${l.title}">${results[k] === 'pass' ? '✓' : k + 1}</span>`).join('');
    $('mgStars').innerHTML = '';
    if (finished) {
      const n = results.filter(r => r === 'pass').length;
      $('mgStep').textContent = 'All done'; $('mgTitle').textContent = n === LEVELS.length ? 'You know every move!' : `You learned ${n} of ${LEVELS.length} moves`;
      $('mgHow').textContent = 'Now use them for real: pick up a part and build your first circuit.'; $('mgWhy').textContent = 'You can come back here any time from the Home screen.';
      ($('mgBar').firstChild as HTMLElement).style.width = '100%'; $('mgSkip').hidden = true; $('mgCam').textContent = 'Go to the workbench'; $('mgCam').hidden = false; $('mgSay').textContent = '';
      return;
    }
    $('mgStep').textContent = `Move ${i + 1} of ${LEVELS.length}`; $('mgTitle').textContent = L.title; $('mgHow').textContent = L.how; $('mgWhy').textContent = 'Why: ' + L.teaches;
    ($('mgBar').firstChild as HTMLElement).style.width = '0%'; $('mgBar').setAttribute('aria-valuenow', '0'); $('mgSkip').hidden = false;
    $('mgCam').textContent = 'Turn the camera on'; $('mgCam').hidden = cameraOn();
    if (L.id === 'point') $('mgStars').innerHTML = judge.STARS.map(s => `<i style="left:${s.x * 100}%;top:${s.y * 100}%">⭐</i>`).join('');
    $('mgSay').textContent = cameraOn() ? `Watch ${(list[charIx] || { name: 'the character' }).name}, then you try.` : 'Turn the camera on to play.';
  }
  function progress(p: number) {
    if (finished || passAt) return;
    ($('mgBar').firstChild as HTMLElement).style.width = Math.round(p * 100) + '%'; $('mgBar').setAttribute('aria-valuenow', String(Math.round(p * 100)));
    if (LEVELS[judge.s.level].id === 'point') [...$('mgStars').children].forEach((el, k) => el.classList.toggle('got', k < judge.s.stars));
    if (p >= 1) { results[judge.s.level] = 'pass'; passAt = performance.now(); $('mgSay').textContent = ['Yes! You got it.', 'Nice one!', 'Ka pai!', 'Perfect.'][judge.s.level % 4]; log('pass', { level: LEVELS[judge.s.level].id, ms: Math.round(passAt - levelT0) }); setTimeout(next, 1100); }
  }
  function next() {
    passAt = 0; const i = judge.s.level + 1;
    if (i >= LEVELS.length) { finished = true; log('finished', { passed: results.filter(r => r === 'pass').length, skipped: results.filter(r => r === 'skip').length }); show(); return; }
    judge.reset(i); levelT0 = performance.now(); show();
  }
  function restart() { results = LEVELS.map(() => ''); finished = false; passAt = 0; judge.reset(0); levelT0 = performance.now(); show(); }
  $('mgSkip').addEventListener('click', () => { if (finished || passAt) return; results[judge.s.level] = 'skip'; log('skip', { level: LEVELS[judge.s.level].id, ms: Math.round(performance.now() - levelT0) }); next(); });
  $('mgAgain').addEventListener('click', () => { log('restart'); restart(); });
  $('mgCam').addEventListener('click', () => { if (finished) { close(); onFinish(); } else { startCamera(); setTimeout(show, 1500); setTimeout(show, 5000); } });
  $('mgClose').addEventListener('click', () => close());
  if (onDance) $('mgDance').addEventListener('click', () => { log('dance'); close(); onDance(); }); else $('mgDance').hidden = true;
  root.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  const hH = (e: Event) => onHands((e as CustomEvent).detail || {}), hB = (e: Event) => onBody((e as CustomEvent).detail || {});
  let lastFocus: HTMLElement | null = null;
  function openGame() {
    if (open) return; open = true; lastFocus = document.activeElement as HTMLElement | null; root.classList.add('on'); window.FMModal?.open(root); lastEase = 0;
    document.body.classList.add('fms-game'); // other 3D views and the slower camera models make room while the game is open
    try { if (!renderer) initScene(); else if (glAway) { glAway = false; renderer.forceContextRestore(); } } catch (e) { $('mgSay').textContent = 'This device cannot draw 3D, so the character is hidden. The levels still work.'; }
    addEventListener('fms-hands', hH); addEventListener('fms-body', hB);
    restart(); log('open', { character: list[charIx]?.id || '' }); if (renderer) frame(); $('mgClose').focus();
  }
  function close() {
    if (!open) return; open = false; root.classList.remove('on'); window.FMModal?.close(root); cancelAnimationFrame(raf); document.body.classList.remove('fms-game');
    // 6 Dec review H6: the graphics context is handed back to the phone when this closes (Android allows only a few at once;
    // the oldest one was dropped and the 3D lab went blank) and asked for again on the next open. three.js re-uploads the scene.
    if (renderer && !glAway) { try { renderer.forceContextLoss(); glAway = true; } catch (e) {} }
    removeEventListener('fms-hands', hH); removeEventListener('fms-body', hB);
    log('close', { level: judge.s.level, passed: results.filter(r => r === 'pass').length }); onClose(); if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  return { open: openGame, close, isOpen: () => open, state: () => ({ open, level: judge.s.level, id: finished ? 'done' : LEVELS[judge.s.level].id, results: [...results], finished, character: list[charIx]?.id || '', has3d: !!renderer }), setCharacter: setChar,
    // For the tests: where the arms are now and where they are heading.
    arms: () => (ch ? AS.map(a => ({ a1: a.a1, t1: a.t1, a2: a.a2, pinch: a.pinch, curl: a.hand.curl.slice(), facing: a.hand.facing, roll: a.hand.roll })) : []),   // empty until a character is drawn, as before 4.14
    // 4.14, for the tests: the picker list, the character drawn now, what its rig has, and its face shapes now.
    roster: () => list.map((p) => p.id), shown: () => shown, body: () => (ch ? { y: ch.g.position.y, sy: ch.g.scale.y, sx: ch.g.scale.x } : null) /* 4.41 test hook: jump and crouch */, rig: () => (ch ? ch.info() : null), face: () => (ch ? ch.face() : null), render: () => (renderer ? { antialias: renderer.getContextAttributes().antialias, pixelRatio: renderer.getPixelRatio() } : null) };
}
