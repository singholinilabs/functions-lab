// © 2026 Parminder Singh. All rights reserved.
// 4.15 Dance party (opened from Learn the moves). A whole class dances with the characters:
//  - up to 30 different dancers: the 12 cast characters first, then kit parts (LEDs, the servo, the Uno...), no repeats;
//  - beats made in the app with the Web Audio API (no sound files, nothing to licence or download);
//  - set dance routines called out on screen, or free dance;
//  - the camera can follow up to 6 bodies at once: those students steer the front dancers, the rest follow the routine;
//  - Record saves a video of the characters and the music. The camera picture is never in the video.
import * as THREE from './vendor/three.module.js';
import { GLTFLoader } from './vendor/three-addons/GLTFLoader.js';
import { RoomEnvironment } from './vendor/three-addons/RoomEnvironment.js';
import { castRig, restAngle, freeObject, type Rig } from './studio-mirror-cast.js';
import type { Landmarks, Activity } from './types';
import { facing, unwrapAngle } from './body-logic.js';
export { facing, unwrapAngle };

// ---------------------------------------------------------------- beats (pure data)
export interface Beat { id: string; name: string; bpm: number; kick: string; snare: string; hat: string; bass: number[]; /** A cowbell tune (phonk style): a note number for each step, 0 = rest. */ bell?: number[]; /** 4.41 a synth lead (electronic styles): note numbers above A220, 0 = rest. */ lead?: number[]; /** 4.41 the lead's filter opens and closes over the bar (a sweep) */ sweep?: boolean }
/** 16 steps to a bar. x = hit. Bass: a note number for each step (0 = rest), as semitones above low A. */
export const BEATS: Beat[] = [
  { id: 'bounce', name: 'Kiwi bounce', bpm: 100, kick: 'x...x...x...x...', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', bass: [1, 0, 0, 1, 0, 0, 8, 0, 1, 0, 0, 1, 0, 0, 6, 0] },
  { id: 'funk', name: 'Circuit funk', bpm: 112, kick: 'x..x..x...x.x...', snare: '....x.......x..x', hat: 'xxx.xxx.xxx.xxx.', bass: [1, 0, 1, 0, 0, 4, 0, 1, 0, 0, 6, 0, 4, 0, 0, 0] },
  { id: 'robot', name: 'Robot pop', bpm: 124, kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..x...x...x...x.', bass: [1, 1, 0, 1, 0, 1, 13, 0, 1, 1, 0, 1, 0, 8, 6, 0] },
  { id: 'slow', name: 'Slow groove', bpm: 88, kick: 'x.......x.x.....', snare: '....x.......x...', hat: 'x...x...x...x...', bass: [1, 0, 0, 0, 0, 0, 5, 0, 8, 0, 0, 0, 0, 0, 5, 0] },
  // Phonk style: a cowbell tune over a heavy bass. These are our own patterns, written for this app. No existing song is copied.
  { id: 'phonk-drift', name: 'Phonk: night drift', bpm: 130, kick: 'x..x..x.x..x..x.', snare: '....x.......x...', hat: 'x.xxx.xxx.xxx.xx', bass: [1, 0, 0, 1, 0, 0, 1, 0, 4, 0, 0, 4, 0, 0, 3, 0], bell: [13, 0, 13, 16, 0, 13, 0, 11, 13, 0, 13, 16, 0, 18, 16, 0] },
  { id: 'phonk-cowbell', name: 'Phonk: cowbell cruise', bpm: 120, kick: 'x.....x.x.....x.', snare: '....x.......x...', hat: 'xxxxxxxxxxxxxxxx', bass: [1, 0, 0, 0, 0, 0, 1, 0, 6, 0, 0, 0, 0, 0, 4, 0], bell: [8, 8, 0, 11, 0, 8, 0, 6, 8, 8, 0, 11, 0, 13, 11, 0] },
  { id: 'phonk-ride', name: 'Phonk: fast ride', bpm: 145, kick: 'x...x..x..x.x...', snare: '....x.......x...', hat: 'x.x.x.xxx.x.x.xx', bass: [1, 0, 1, 0, 0, 1, 0, 0, 3, 0, 3, 0, 0, 5, 0, 0], bell: [13, 0, 16, 0, 13, 0, 18, 16, 13, 0, 16, 0, 20, 18, 16, 0] },
  // 4.41 electronic styles (his request for electronic music): our own patterns, made live with oscillators. No samples, no existing song.
  { id: 'synth-kiwi', name: 'Electronic: synth sunrise', bpm: 118, kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..x...x...x...x.', bass: [1, 0, 1, 0, 1, 0, 1, 0, 6, 0, 6, 0, 8, 0, 8, 0], lead: [13, 0, 17, 0, 20, 0, 17, 0, 18, 0, 22, 0, 25, 0, 22, 0], sweep: true },
  { id: 'techno', name: 'Electronic: techno pulse', bpm: 128, kick: 'x...x...x...x...', snare: '........x.......', hat: '..x...x...x...x.', bass: [1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 0], lead: [13, 0, 0, 13, 0, 0, 16, 0, 13, 0, 0, 13, 0, 0, 11, 0], sweep: true },
  { id: 'edm-drop', name: 'Electronic: big drop', bpm: 126, kick: 'x...x...x...x...', snare: '....x.......x...', hat: 'xxxxxxxxxxxxxxxx', bass: [1, 0, 13, 0, 1, 0, 13, 0, 6, 0, 18, 0, 8, 0, 20, 0], lead: [25, 25, 0, 25, 0, 23, 0, 20, 25, 25, 0, 25, 0, 27, 0, 23] },
  { id: 'dnb', name: 'Electronic: drum and bass rush', bpm: 172, kick: 'x.........x.....', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', bass: [1, 0, 0, 0, 0, 0, 1, 0, 4, 0, 0, 0, 3, 0, 0, 0], lead: [13, 0, 0, 0, 16, 0, 0, 0, 18, 0, 0, 0, 16, 0, 13, 0], sweep: true },
  { id: 'phonk-bounce', name: 'Phonk: carnival bounce', bpm: 130, kick: 'x..x..x.x..x..x.', snare: '..x...x...x...x.', hat: 'x.x.x.x.x.x.x.x.', bass: [1, 0, 0, 1, 0, 0, 5, 0, 1, 0, 0, 1, 0, 0, 8, 0], bell: [0, 13, 0, 13, 15, 0, 13, 0, 0, 13, 0, 13, 17, 0, 15, 0] },
];
export interface Move { id: string; name: string; say: string }
export const MOVES: Move[] = [
  { id: 'bounce', name: 'Bounce', say: 'Bend your knees and bounce' },
  { id: 'sway', name: 'Sway', say: 'Lean left, lean right' },
  { id: 'wave', name: 'Wave', say: 'Wave one hand, then the other' },
  { id: 'clap', name: 'Clap', say: 'Clap on the beat' },
  { id: 'reach', name: 'Reach', say: 'Both hands up high' },
  { id: 'twist', name: 'Twist', say: 'Twist side to side' },
  { id: 'robot', name: 'Robot', say: 'Stiff robot arms' },
  { id: 'jump', name: 'Jump', say: 'Jump on the beat' },
];
export interface Routine { id: string; name: string; moves: string[] }
export const ROUTINES: Routine[] = [
  { id: 'warmup', name: 'Warm up', moves: ['bounce', 'sway', 'wave', 'clap'] },
  { id: 'electric', name: 'Electric shuffle', moves: ['bounce', 'clap', 'twist', 'reach', 'sway', 'jump'] },
  { id: 'robots', name: 'Robot rally', moves: ['robot', 'twist', 'robot', 'jump', 'wave', 'reach'] },
  { id: 'free', name: 'Free dance', moves: [] },
];
export const BEATS_PER_MOVE = 8, MAX_DANCERS = 30, MAX_BODIES = 6;

// ---------------------------------------------------------------- pure helpers
/** Which move a routine is on at this beat, how far into it, and what comes next. Free dance has no moves. */
export function moveAt(routine: Routine, beat: number): { move: string | null; next: string | null; count: number } {
  const n = routine.moves.length; if (!n) return { move: null, next: null, count: 0 };
  const k = Math.floor(Math.max(0, beat) / BEATS_PER_MOVE);
  return { move: routine.moves[k % n]!, next: routine.moves[(k + 1) % n]!, count: Math.floor(Math.max(0, beat)) % BEATS_PER_MOVE + 1 };
}
export interface DancePose { armL: number; armR: number; hop: number; tilt: number; turn: number; squash: number }
/** The shape of one move at this beat (a fraction: 2.5 is halfway between beats 2 and 3). Arms: 0 is down, 2.6 is straight up. */
export function movePose(move: string | null, beat: number, index = 0): DancePose {
  const t = beat * Math.PI, s = Math.sin(t), down = Math.abs(Math.sin(t)), half = Math.floor(beat) % 2 === 0, alt = index % 2 === 0 ? 1 : -1;
  const p: DancePose = { armL: 0.2, armR: 0.2, hop: 0.12 * down, tilt: 0, turn: 0, squash: 1 - 0.06 * (1 - down) };
  switch (move) {
    case 'sway': p.tilt = 0.28 * Math.sin(t / 2) * alt; p.armL = 0.5; p.armR = 0.5; break;
    case 'wave': if (Math.floor(beat / 2) % 2 === 0) p.armR = 2.3 + 0.35 * s; else p.armL = 2.3 + 0.35 * s; break;
    case 'clap': p.armL = p.armR = half ? 1.5 : 1.0; p.hop = 0.2 * down; break;
    case 'reach': p.armL = p.armR = 2.5 + 0.1 * s; p.hop = 0.3 * down; break;
    case 'twist': p.turn = 0.7 * Math.sin(t / 2) * alt; p.armL = 0.9; p.armR = 0.9; break;
    case 'robot': p.armL = half ? 1.57 : 0.3; p.armR = half ? 0.3 : 1.57; p.turn = half ? 0.25 : -0.25; p.hop = 0; p.squash = 1; break;
    case 'jump': p.hop = 0.9 * down; p.armL = p.armR = 1.2 + 1.2 * down; p.squash = 1 + 0.08 * down; break;
    case null: p.armL = 0.6 + 0.5 * Math.sin(t / 2 + index); p.armR = 0.6 + 0.5 * Math.cos(t / 2 + index * 1.7); p.tilt = 0.15 * Math.sin(t / 2 + index); p.turn = 0.3 * Math.sin(t / 4 + index); break;
  }
  return p;
}
/** Where n dancers stand: rows from the front (z = 0) to the back, each row centred. Returns x and z in grid steps. */
export function partyGrid(n: number): { x: number; z: number }[] {
  n = Math.max(1, Math.min(MAX_DANCERS, Math.round(n)));
  const perRow = n <= 4 ? n : n <= 10 ? Math.ceil(n / 2) : n <= 18 ? Math.ceil(n / 3) : Math.ceil(n / 4);
  const out: { x: number; z: number }[] = [];
  for (let i = 0; i < n; i++) { const row = Math.floor(i / perRow), inRow = Math.min(perRow, n - row * perRow), col = i - row * perRow; out.push({ x: col - (inRow - 1) / 2, z: -row }); }
  return out;
}
/** Which n different dancers come: the cast first, then kit parts. Never the same one twice. */
export function pickDancers(n: number, cast: string[], parts: string[]): { id: string; cast: boolean }[] {
  const all = [...cast.map((id) => ({ id, cast: true })), ...parts.map((id) => ({ id, cast: false }))];
  return all.slice(0, Math.max(1, Math.min(MAX_DANCERS, Math.round(n), all.length)));
}
/** Kit parts that dance, in the order they join (the ones children know best first). The cast already covers some parts. */
export const PART_ORDER = ['led_red', 'servo_sm_s2309s', 'arduino_uno', 'led_green', 'push_button', 'potentiometer', 'led_blue', 'dc_motor_280', 'led_rgb', 'piezo_pkm22epp', 'lcd_jhd659', 'led_yellow', 'battery_9v', 'tmp36', 'led_white', 'capacitor_100uf', 'resistor', 'ldr', 'l293d', 'bc547', 'diode_1n4007', 'tilt_sensor', 'irf520', 'opto_4n35'];
export interface BodyPose { cx: number; armL: number; armR: number; tilt: number; hipY: number; /** 4.19: how much each elbow is bent, 0 straight */ elbowL: number; elbowR: number; /** 4.19: which way the body faces, radians: 0 facing the camera, about ±π with the back to it */ yaw: number }
const ASPECT = 4 / 3;
/** One tracked body as a dancer sees it. The picture is mirrored, so the player's left arm is on the left of the screen. */
export function bodyPose(P: Landmarks | null | undefined, W?: Landmarks | null): BodyPose | null {
  if (!P || P.length < 25) return null;
  const okAt = (i: number, v: number) => !!P[i] && (P[i]!.visibility == null || P[i]!.visibility! > v), ok = (i: number) => okAt(i, 0.35);
  if (!(ok(11) && ok(12))) return null;
  const m = (i: number) => ({ x: 1 - P[i]!.x, y: P[i]!.y });
  // how far the arm is lifted from hanging straight down: 0 down, about 1.57 level, about 3.1 straight up
  const lift = (s: number, w: number) => { const S = m(s), Wr = m(w); return Math.abs(Math.atan2((Wr.x - S.x) * ASPECT, Wr.y - S.y)); };
  const L = m(11), R = m(12);
  // 4.18.1: raised hands often leave the top of a laptop picture or come back faint, so a faint wrist still counts
  // and a missing wrist falls back to the elbow (an elbow above the shoulder means the arm is up)
  const arm = (s: number, e: number, w: number) => okAt(w, 0.15) ? lift(s, w) : okAt(e, 0.2) ? Math.min(3.1, lift(s, e) * 1.1) : 0.2;
  // 4.19: the bend at the elbow: 0 for a straight arm, about 1.57 for a right angle
  const bend = (s: number, e: number, w: number) => {
    if (!(okAt(e, 0.2) && okAt(w, 0.15))) return 0;
    const S = m(s), E = m(e), Wr = m(w), ax = (S.x - E.x) * ASPECT, ay = S.y - E.y, bx = (Wr.x - E.x) * ASPECT, by = Wr.y - E.y;
    const c = (ax * bx + ay * by) / (Math.hypot(ax, ay) * Math.hypot(bx, by) || 1);
    return Math.max(0, Math.min(2.6, Math.PI - Math.acos(Math.max(-1, Math.min(1, c)))));
  };
  return { cx: (L.x + R.x) / 2, armL: arm(11, 13, 15), armR: arm(12, 14, 16), elbowL: bend(11, 13, 15), elbowR: bend(12, 14, 16),
    tilt: Math.max(-0.5, Math.min(0.5, Math.atan2(R.y - L.y, Math.abs(R.x - L.x) * ASPECT))), hipY: ok(23) && ok(24) ? (P[23]!.y + P[24]!.y) / 2 : (L.y + R.y) / 2 + 0.25,
    yaw: facing(P, W) };
}
/** Bodies in screen order, left to right, so each student keeps the dancer in front of them. At most 6. */
export function orderBodies(poses: (Landmarks | null | undefined)[], worlds?: (Landmarks | null | undefined)[]): BodyPose[] {
  return poses.map((p, i) => bodyPose(p, worlds ? worlds[i] : null)).filter((b): b is BodyPose => !!b).sort((a, b) => a.cx - b.cx).slice(0, MAX_BODIES);
}
/** 4.19: one step of smoothing that does not depend on the frame rate: covers about 63% of the gap in tau seconds. */
export const follow = (from: number, to: number, dt: number, tau = 0.06) => from + (to - from) * (1 - Math.exp(-Math.max(0, dt) / tau));
/** 4.18.1: what the party says about the camera, so a dancer knows why the characters are not following. */
export function seenText(cameraOn: boolean, bodyData: boolean, seen: number): string {
  if (!cameraOn) return 'Camera off: the characters dance the routine. Press "Turn the camera on" to lead them.';
  if (!bodyData) return 'Camera on, but body tracking is not answering. Wait a moment; if it stays, turn gestures off and on.';
  if (!seen) return 'The camera cannot see you yet: step back until your shoulders and hands are in the picture.';
  return seen === 1 ? 'Following 1 dancer. Raise your arms and the front character copies you.' : `Following ${seen} dancers, left to right.`;
}
/** The file name for a recording made on this date. */
export const recordingName = (d: Date, ext: string) => `dance-party-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}-${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}.${ext}`;

// ---------------------------------------------------------------- the party
export interface DanceApi {
  open(): Promise<void>; close(): void; isOpen(): boolean;
  state(): { open: boolean; playing: boolean; beat: string; routine: string; size: number; loaded: number; dancers: string[]; move: string | null; beatNow: number; bodies: number; people: number; facing: number[]; shown: ({ armL: number; armR: number; elbowL: number; elbowR: number; tilt: number; hop: number; yaw: number; x: number } | null)[]; recording: boolean; audio: string; has3d: boolean };
  setSize(n: number): Promise<void>; setBeat(id: string): void; setRoutine(id: string): void; play(): void; pause(): void;
  startRecording(): boolean; stopRecording(): Promise<{ bytes: number; type: string; name: string } | null>;
  /** For tests: how many pixels of the stage the dancers cover. */ coverage(): number;
}
interface Options { activity?: Pick<Activity, 'log'> | null; cameraOn?: () => boolean; startCamera?: () => void; onClose?: () => void }
interface Dancer { id: string; cast: boolean; g: THREE.Group; rig: Rig | null; step: ((t: number) => void) | null; baseY: number }

export function startDance({ activity = null, cameraOn = () => false, startCamera = () => {}, onClose = () => {} }: Options = {}): DanceApi {
  const css = document.createElement('style'); css.textContent = `
#danceParty{position:fixed;inset:0;z-index:8600;display:none;background:#070a1f;color:#fff;font:500 16px/1.5 system-ui,Segoe UI,Arial,sans-serif}
#danceParty.on{display:grid;grid-template-columns:1fr 340px;grid-template-rows:auto 1fr}
#danceParty .dp-top{grid-column:1/3;display:flex;gap:12px;align-items:center;padding:12px 18px}
#danceParty h2{margin:0;font-size:20px;flex:1;color:#fff}
#danceParty button,#danceParty select,#danceParty input{font:inherit}
#danceParty button{font-weight:700;border:0;border-radius:14px;padding:10px 16px;min-height:46px;cursor:pointer;background:rgba(255,255,255,.12);color:#fff}
#danceParty button:hover{background:rgba(255,255,255,.2)}
#danceParty button.gold{background:linear-gradient(180deg,#fcd34d,#f59e0b);color:#3b2300}
#danceParty button.rec[aria-pressed=true]{background:#dc2626;color:#fff}
#danceParty :is(button,select,input,a):focus-visible{outline:3px solid #fde047!important;outline-offset:2px;box-shadow:none}
#dpStage{position:relative;min-height:0;min-width:0}#dpCanvas{width:100%;height:100%;display:block}
#dpCall{position:absolute;left:0;right:0;top:10px;text-align:center;pointer-events:none}
#dpCall b{display:inline-block;background:rgba(7,10,31,.72);border:1px solid rgba(252,211,77,.6);border-radius:999px;padding:8px 22px;font-size:26px;color:#fde68a}
#dpCall small{display:block;margin-top:6px;color:#e0e7ff;font-size:15px;text-shadow:0 1px 3px #000}
#dpSide{padding:4px 18px 18px;overflow:auto;display:flex;flex-direction:column;gap:12px}#dpSide>*{flex:none}
#dpSide label{display:flex;flex-direction:column;gap:4px;font-size:14px;color:#c7d2fe;font-weight:600}
#dpSide select,#dpSide input[type=number]{min-height:44px;border-radius:12px;border:1px solid rgba(255,255,255,.25);background:#11183f;color:#fff;padding:6px 10px}
#dpSizeRow{display:flex;gap:8px;align-items:center}#dpSizeRow input{width:76px;text-align:center}#dpSizeRow button{min-width:46px;padding:0}
#dpRow{display:flex;gap:8px;flex-wrap:wrap}#dpRow button{flex:1}
#dpSay{min-height:24px;font-weight:700;color:#a7f3d0}
#dpEnergy{height:12px;border-radius:99px;background:rgba(255,255,255,.14);overflow:hidden}#dpEnergy b{display:block;height:100%;width:0;background:linear-gradient(90deg,#34d399,#fde047,#f472b6);transition:width .2s}
#dpNote{font-size:13px;color:#c7d2fe;margin:0}
#dpSave a{color:#fde68a;font-weight:800}
@media(max-width:860px){#danceParty.on{grid-template-columns:1fr;grid-template-rows:auto 46vh 1fr}#danceParty .dp-top{grid-column:1}#dpCall b{font-size:20px}}
@media(prefers-reduced-motion:reduce){#dpEnergy b{transition:none}}`;
  document.head.appendChild(css);
  const root = document.createElement('div'); root.id = 'danceParty'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', 'Dance party');
  root.innerHTML = `<div class="dp-top"><h2>🎵 Dance party</h2><button type="button" id="dpClose">Close ✕</button></div>
<div id="dpStage"><canvas id="dpCanvas" role="img" aria-label="The characters dancing"></canvas><div id="dpCall" aria-hidden="true"><b id="dpMove"></b><small id="dpNext"></small></div></div>
<div id="dpSide">
 <div id="dpRow"><button type="button" class="gold" id="dpPlay" aria-pressed="false">▶ Start the music</button><button type="button" class="rec" id="dpRec" aria-pressed="false">⏺ Record</button></div>
 <label>Beat<select id="dpBeat">${BEATS.map((b) => `<option value="${b.id}">${b.name} (${b.bpm} beats a minute)</option>`).join('')}</select></label>
 <label>Dance<select id="dpRoutine">${ROUTINES.map((r) => `<option value="${r.id}">${r.name}</option>`).join('')}</select></label>
 <label for="dpSize">How many dancers (1 to ${MAX_DANCERS})</label>
 <div id="dpSizeRow"><button type="button" id="dpLess" aria-label="One dancer fewer">−</button><input type="number" id="dpSize" min="1" max="${MAX_DANCERS}" value="6" inputmode="numeric"><button type="button" id="dpMore" aria-label="One more dancer">+</button></div>
 <label>People in front of the camera<select id="dpPeople">${[1, 2, 3, 4, 5, 6].map((n) => `<option value="${n}">${n === 1 ? '1 (fastest)' : n}</option>`).join('')}</select></label>
 <button type="button" id="dpCam">📷 Turn the camera on</button>
 <div id="dpSay" role="status" aria-live="polite"></div>
 <p id="dpSeen" aria-live="polite" style="margin:0 0 6px;font-size:13px"></p><div><label for="dpEnergyBar" style="margin-bottom:4px">Class energy</label><div id="dpEnergy" role="progressbar" aria-label="Class energy" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><b id="dpEnergyBar"></b></div></div>
 <div id="dpSave" role="status"></div>
 <p id="dpNote">The camera can follow up to ${MAX_BODIES} people at once (pick how many above: fewer is faster). They steer the front dancers and copy their arms, elbows, jumps and turns, even a full spin; the others follow the dance. A recording shows the characters and the music only, never the camera picture, and stays on this device.</p>
</div>`;
  document.body.appendChild(root);
  const $ = <T extends HTMLElement = HTMLElement>(id: string) => root.querySelector<T>('#' + id)!;
  const log = (what: string, data: Record<string, unknown> = {}) => { try { activity && activity.log && activity.log('dance', { what, ...data }); } catch (e) {} };
  const say = (t: string) => { $('dpSay').textContent = t; };
  let open = false, playing = false, raf = 0, size = 6, people = 1, beat = BEATS[0]!, routine = ROUTINES[0]!, lastFocus: HTMLElement | null = null;
  try { const sv = JSON.parse(localStorage.getItem('fms-dance') || '{}'); if (sv.size) size = Math.max(1, Math.min(MAX_DANCERS, sv.size | 0)); if (sv.people) people = Math.max(1, Math.min(MAX_BODIES, sv.people | 0)); beat = BEATS.find((b) => b.id === sv.beat) || beat; routine = ROUTINES.find((r) => r.id === sv.routine) || routine; } catch (e) {}
  const save = () => { try { localStorage.setItem('fms-dance', JSON.stringify({ size, people, beat: beat.id, routine: routine.id })); } catch (e) {} };

  // ---- sound: a small drum machine. Everything is made here, so it works offline and needs no licence.
  let ctx: AudioContext | null = null, master: GainNode | null = null, tap: MediaStreamAudioDestinationNode | null = null, noise: AudioBuffer | null = null, audioState = 'off';
  let t0 = 0, nextStep = 0, pausedBeat = 0, wall0 = 0;
  const stepLen = () => 60 / beat.bpm / 4;
  function audio(): boolean {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext; if (!AC) throw new Error('no AudioContext');
      ctx = new AC(); master = ctx.createGain(); master.gain.value = 0.55; master.connect(ctx.destination);
      try { tap = ctx.createMediaStreamDestination(); master.connect(tap); } catch (e) { tap = null; }
      noise = ctx.createBuffer(1, ctx.sampleRate * 0.3, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      audioState = 'ready'; return true;
    } catch (e) { audioState = 'none'; ctx = null; return false; }
  }
  function hit(kind: 'kick' | 'snare' | 'hat' | 'bass' | 'bell' | 'lead', when: number, note = 0, open = 0.5) {
    if (!ctx || !master) return; const g = ctx.createGain(); g.connect(master);
    if (kind === 'kick') { const o = ctx.createOscillator(); o.frequency.setValueAtTime(150, when); o.frequency.exponentialRampToValueAtTime(45, when + 0.12); g.gain.setValueAtTime(1, when); g.gain.exponentialRampToValueAtTime(0.001, when + 0.22); o.connect(g); o.start(when); o.stop(when + 0.24); }
    else if (kind === 'bell') { const f = 220 * 2 ** ((note - 1) / 12), bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f * 2; bp.Q.value = 3; bp.connect(g);
      for (const m of [1, 1.48]) { const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = f * m; o.connect(bp); o.start(when); o.stop(when + 0.2); }
      g.gain.setValueAtTime(0.32, when); g.gain.exponentialRampToValueAtTime(0.001, when + 0.18); }
    else if (kind === 'lead') {   // 4.41 two slightly detuned saw waves through a low-pass filter: a classic synth lead
      const f = 220 * 2 ** ((note - 1) / 12), lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 6; lp.frequency.setValueAtTime(600 + 3400 * open, when); lp.frequency.exponentialRampToValueAtTime(400, when + stepLen() * 1.5); lp.connect(g);
      for (const d of [-7, 7]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = d; o.connect(lp); o.start(when); o.stop(when + stepLen() * 1.6); }
      g.gain.setValueAtTime(0.0001, when); g.gain.exponentialRampToValueAtTime(0.16, when + 0.01); g.gain.exponentialRampToValueAtTime(0.001, when + stepLen() * 1.5); }
    else if (kind === 'bass') { const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = 55 * 2 ** ((note - 1) / 12); g.gain.setValueAtTime(0.45, when); g.gain.exponentialRampToValueAtTime(0.001, when + stepLen() * 1.8); o.connect(g); o.start(when); o.stop(when + stepLen() * 2); }
    else { const s = ctx.createBufferSource(); s.buffer = noise; const f = ctx.createBiquadFilter(); f.type = kind === 'hat' ? 'highpass' : 'bandpass'; f.frequency.value = kind === 'hat' ? 7000 : 1800;
      const len = kind === 'hat' ? 0.04 : 0.16; g.gain.setValueAtTime(kind === 'hat' ? 0.25 : 0.6, when); g.gain.exponentialRampToValueAtTime(0.001, when + len); s.connect(f); f.connect(g); s.start(when); s.stop(when + len + 0.02); }
  }
  function schedule() {
    if (!ctx || !playing) return;
    // 6 Dec review H9: after the tab was hidden, the steps it missed are skipped (they all played at once, a loud burst)
    if (t0 + nextStep * stepLen() < ctx.currentTime - 0.05) nextStep = Math.ceil((ctx.currentTime - t0) / stepLen());
    while (t0 + nextStep * stepLen() < ctx.currentTime + 0.15) {
      const when = Math.max(ctx.currentTime, t0 + nextStep * stepLen()), k = nextStep % 16;
      if (beat.kick[k] === 'x') hit('kick', when); if (beat.snare[k] === 'x') hit('snare', when); if (beat.hat[k] === 'x') hit('hat', when); if (beat.bass[k]) hit('bass', when, beat.bass[k]); if (beat.bell && beat.bell[k]) hit('bell', when, beat.bell[k]); if (beat.lead && beat.lead[k]) hit('lead', when, beat.lead[k], beat.sweep ? 0.15 + 0.85 * Math.abs(Math.sin(Math.PI * k / 16)) : 0.6);
      nextStep++;
    }
  }
  /** The beat right now (a fraction), from the sound clock when there is one. */
  const beatNow = () => !playing ? pausedBeat : ctx && audioState === 'playing' ? Math.max(0, (ctx.currentTime - t0) * beat.bpm / 60) : (performance.now() - wall0) / 1000 * beat.bpm / 60;
  function play() {
    if (playing) return; const from = pausedBeat;
    if (audio() && ctx) { void ctx.resume().catch(() => {}); t0 = ctx.currentTime + 0.06 - from * 60 / beat.bpm; nextStep = Math.ceil(from * 4); audioState = 'playing'; }
    wall0 = performance.now() - from * 60000 / beat.bpm; playing = true;
    $('dpPlay').textContent = '⏸ Pause the music'; $('dpPlay').setAttribute('aria-pressed', 'true'); say(audioState === 'playing' ? 'Music on. Dance!' : 'This device cannot play sound here, but the dancers keep the beat.'); log('play', { beat: beat.id, routine: routine.id, size });
  }
  function pause() { if (!playing) return; pausedBeat = beatNow(); playing = false; if (audioState === 'playing') audioState = 'ready'; $('dpPlay').textContent = '▶ Start the music'; $('dpPlay').setAttribute('aria-pressed', 'false'); say('Paused.'); }

  // ---- stage
  const canvas = $<HTMLCanvasElement>('dpCanvas'); let renderer: THREE.WebGLRenderer | null = null, scene: THREE.Scene | null = null, camera: THREE.PerspectiveCamera | null = null;
  const dancers: Dancer[] = [], lights: THREE.PointLight[] = []; let ring: THREE.Mesh | null = null, want = 0, castIds: string[] = [], partFiles = new Map<string, string>(), lists: Promise<void> | null = null;
  const loader = new GLTFLoader(), SPACE = 5.2, ROWGAP = 5.6;
  let glAway = false;
  function initScene() {
    const lite = (() => { try { return matchMedia('(pointer: coarse)').matches; } catch (e) { return false; } })();
    renderer = new THREE.WebGLRenderer({ canvas, antialias: !lite, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: false }); renderer.setPixelRatio(Math.min(devicePixelRatio || 1, lite ? 1 : 1.5));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    scene = new THREE.Scene(); scene.background = new THREE.Color(0x0b1030); scene.fog = new THREE.Fog(0x0b1030, 40, 110);
    try { const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose(); } catch (e) {}
    // H6: a render-target environment is lost with the context, so it is made again when the context comes back
    canvas.addEventListener('webglcontextrestored', () => { if (!renderer || !scene) return; try { const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose(); } catch (e) {} });
    camera = new THREE.PerspectiveCamera(34, 1, 0.1, 300);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x1e2a78, 0.9)); const d = new THREE.DirectionalLight(0xffffff, 1.2); d.position.set(6, 14, 12); scene.add(d);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(60, 64), new THREE.MeshStandardMaterial({ color: 0x141b4d, roughness: 0.55, metalness: 0.2 })); floor.rotation.x = -Math.PI / 2; scene.add(floor);
    ring = new THREE.Mesh(new THREE.RingGeometry(0.96, 1, 96), new THREE.MeshBasicMaterial({ color: 0xfcd34d, transparent: true, opacity: 0.5, side: THREE.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.02; scene.add(ring);
    for (const [i, c] of [0xf472b6, 0x38bdf8, 0xfcd34d].entries()) { const l = new THREE.PointLight(c, 0, 80, 1.6); l.position.set((i - 1) * 16, 12, 6); scene.add(l); lights.push(l); }
  }
  function frameCamera() {
    if (!camera) return; const pos = partyGrid(size), xs = pos.map((p) => p.x * SPACE), rows = 1 - Math.min(...pos.map((p) => p.z));
    const halfW = Math.max(...xs.map(Math.abs)) + SPACE * 0.75, depth = (rows - 1) * ROWGAP, aspect = camera.aspect || 1.6;
    const tanV = Math.tan(camera.fov * Math.PI / 360), dist = Math.max(halfW / (tanV * aspect), (3.4 + depth * 0.5) / tanV) * 1.0;
    camera.position.set(0, 5 + depth * 1.1 + dist * 0.32, dist * 0.8 + 3); camera.lookAt(0, 1.6, -depth * 0.55);   // high enough to see every row
    if (ring) { ring.scale.setScalar(Math.max(halfW, depth / 2 + 4) + 1.5); ring.position.z = -depth / 2; }
  }
  async function loadLists() {
    lists ||= (async () => {
      try { const j = await (await fetch('./cast/cast.json')).json() as { cast: { id: string }[] }; castIds = j.cast.map((c) => c.id); } catch (e) { castIds = []; }
      try { const j = await (await fetch('./parts/parts.json')).json() as { parts: { id: string; file: string }[] }; for (const p of j.parts) partFiles.set(p.id, p.file); } catch (e) {}
    })();
    return lists;
  }
  const FIT = 4.6;
  async function makeDancer(id: string, cast: boolean): Promise<Dancer | null> {
    try {
      if (cast) { const mc = await import('./studio-cast.js'); const m = await mc.castModel(id); const rig = castRig(id, m.scene, 0xfcd34d); return { id, cast, g: rig.g, rig, step: null, baseY: 0 }; }
      const mk = await import('./studio-kit.js'); const gltf = await loader.loadAsync('./parts/' + partFiles.get(id)!);
      const a = mk.animated(gltf.scene, mk.motionFor(id)); const g = new THREE.Group(), inner = new THREE.Group(); g.add(inner); inner.add(a.root);
      a.root.updateMatrixWorld(true); const box = new THREE.Box3().setFromObject(a.root), sz = box.getSize(new THREE.Vector3());
      const s = Math.min(FIT * 0.8 / Math.max(sz.y, 1e-3), 4.2 / Math.max(sz.x, 1e-3), 4.2 / Math.max(sz.z, 1e-3));
      inner.scale.setScalar(s); inner.position.set(-(box.min.x + box.max.x) / 2 * s, -box.min.y * s + 0.35, -(box.min.z + box.max.z) / 2 * s);
      return { id, cast, g, rig: null, step: a.step, baseY: 0 };
    } catch (e) { console.error(e); return null; }
  }
  async function setSize(n: number) {
    size = Math.max(1, Math.min(MAX_DANCERS, Math.round(n) || 1)); ($('dpSize') as HTMLInputElement).value = String(size); save();
    if (!scene) return; const my = ++want; await loadLists();
    const picks = pickDancers(size, castIds, PART_ORDER.filter((id) => partFiles.has(id))), pos = partyGrid(picks.length);
    for (let i = dancers.length - 1; i >= 0; i--) if (!picks.some((p) => p.id === dancers[i]!.id)) { scene.remove(dancers[i]!.g); dancers[i]!.rig?.dispose?.(); freeObject(dancers[i]!.g); dancers.splice(i, 1); }
    frameCamera();
    const place = () => { picks.forEach((p, i) => { const d = dancers.find((x) => x.id === p.id); if (d) { d.g.position.x = pos[i]!.x * SPACE; d.g.userData.baseX = d.g.position.x; d.g.position.z = pos[i]!.z * ROWGAP; d.g.userData.slot = i; } }); dancers.sort((a, b) => (a.g.userData.slot as number) - (b.g.userData.slot as number)); };
    place(); say(`Getting ${picks.length} dancer${picks.length === 1 ? '' : 's'} ready...`);
    const missing = picks.filter((p) => !dancers.some((d) => d.id === p.id));
    await Promise.all([0, 1, 2].map(async (lane) => { for (let i = lane; i < missing.length; i += 3) { const p = missing[i]!; const d = await makeDancer(p.id, p.cast); if (my !== want || !scene) return; if (d) { scene.add(d.g); dancers.push(d); place(); } } }));
    if (my !== want) return;
    say(picks.length < size ? `${picks.length} dancers is everyone we have.` : `${dancers.length} dancers on the floor, all different.`);
  }

  // ---- bodies from the camera
  let bodies: BodyPose[] = [], bodiesAt = 0, energy = 0; const prev: BodyPose[] = [], rest: number[] = [], restX: number[] = [], yawU: (number | null)[] = [];
  let bodyMsgAt = 0;
  // 4.19: what each front dancer is showing right now; it glides towards the camera's latest reading every screen frame,
  // so the dancers move smoothly between camera readings instead of jumping
  interface Shown { armL: number; armR: number; elbowL: number; elbowR: number; tilt: number; hop: number; yaw: number; x: number }
  const shown: Shown[] = [];
  const onBody = (e: Event) => {
    if (!open) return; bodyMsgAt = performance.now(); const d = (e as CustomEvent).detail as { pose?: Landmarks | null; poses?: Landmarks[]; world?: Landmarks | null; worlds?: Landmarks[] } | null; if (!d) return;
    const many = !!(d.poses && d.poses.length), next = orderBodies(many ? d.poses! : [d.pose], many ? d.worlds : [d.world]); if (!next.length && d.pose === undefined && !d.poses) return;
    let moved = 0; next.forEach((b, i) => { const p = prev[i]; if (p) moved += Math.abs(b.armL - p.armL) + Math.abs(b.armR - p.armR) + 6 * Math.abs(b.hipY - p.hipY) + 0.5 * Math.abs(unwrapAngle(p.yaw, b.yaw) - p.yaw); prev[i] = b;
      rest[i] = rest[i] == null ? b.hipY : rest[i]! * 0.97 + b.hipY * 0.03; restX[i] = restX[i] == null ? b.cx : restX[i]! * 0.995 + b.cx * 0.005;
      yawU[i] = unwrapAngle(yawU[i], b.yaw); b.yaw = yawU[i]!; });
    for (let i = next.length; i < yawU.length; i++) yawU[i] = null;
    if (next.length) energy = Math.min(1, energy * 0.9 + Math.min(1, moved / next.length) * 0.5);
    bodies = next; bodiesAt = performance.now();
  };

  let lastT = 0, lastCall = '', lastFrame = 0;
  function frame() {
    if (!open) return; raf = requestAnimationFrame(frame); if (!renderer || !scene || !camera) return;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (w && h && (canvas.width !== Math.round(w * renderer.getPixelRatio()) || canvas.height !== Math.round(h * renderer.getPixelRatio()))) { renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); frameCamera(); }
    schedule();
    const now = performance.now(), b = beatNow(), mv = moveAt(routine, b), fresh = now - bodiesAt < 700, pulse = playing ? 1 - (b % 1) : 0.2;
    const dt = lastFrame ? Math.min(0.1, (now - lastFrame) / 1000) : 0; lastFrame = now;
    dancers.forEach((d, i) => {
      const body = fresh && i < bodies.length ? bodies[i]! : null, p = movePose(playing ? mv.move : null, playing ? b - (d.g.userData.slot as number % 4) * 0 : now / 1500, i);
      const amp = playing || body ? 1 : 0.35, baseX = (d.g.userData.baseX as number | undefined) ?? d.g.position.x;
      if (body) {
        // 4.19: the dancer copies arms, elbows, lean, jumps, a step to the side and which way the body faces (a full turn
        // too). The picture is a mirror, so turning your left shoulder away turns the dancer's left side away.
        const target: Shown = { armL: body.armL, armR: body.armR, elbowL: body.elbowL, elbowR: body.elbowR, tilt: -body.tilt,
          hop: Math.min(1.2, Math.max(0, (rest[i] ?? body.hipY) - body.hipY) * 9), yaw: -body.yaw, x: Math.max(-1.2, Math.min(1.2, (body.cx - (restX[i] ?? body.cx)) * 5)) * SPACE * 0.4 };
        let sh = shown[i]; if (!sh) { sh = shown[i] = { ...target }; }
        if (Math.abs(target.yaw - sh.yaw) > 3 * Math.PI) sh.yaw = target.yaw;   // a new person stepped in: no long spin to catch up
        for (const k of Object.keys(target) as (keyof Shown)[]) sh[k] = follow(sh[k], target[k], dt, k === 'hop' ? 0.04 : 0.06);
        d.g.position.y = Math.max(sh.hop, p.hop * 0.4); d.g.position.x = baseX + sh.x; d.g.rotation.z = sh.tilt; d.g.rotation.y = sh.yaw; d.g.scale.set(1, 1, 1);
      } else {
        if (shown[i] && !fresh) shown[i] = undefined as unknown as Shown;
        d.g.position.y = p.hop * amp; d.g.position.x = baseX; d.g.rotation.z = p.tilt * amp; d.g.rotation.y = p.turn * amp; d.g.scale.set(1 / Math.sqrt(p.squash), p.squash, 1 / Math.sqrt(p.squash));
      }
      const sh = body ? shown[i]! : null, aL = sh ? sh.armL : p.armL * amp, aR = sh ? sh.armR : p.armR * amp;
      if (d.rig) d.rig.pose({ pitch: 0, yaw: 0, roll: 0, eyeX: 0, eyeY: 0, blink: (now / 1000 + i * 0.37) % 3.1 < 0.12 ? 1 : 0, smile: playing ? 0.7 + 0.3 * pulse : 0.2, surprise: mv.move === 'jump' && playing && pulse > 0.8 ? 0.6 : 0,
        arms: [{ a1: restAngle(0) - aL, a2: sh ? -sh.elbowL : 0, pinch: 0, fist: 0 }, { a1: restAngle(1) + aR, a2: sh ? sh.elbowR : 0, pinch: 0, fist: 0 }], now });
      if (d.step) d.step(now / 1000);
    });
    lights.forEach((l, i) => { l.intensity = playing ? 260 * (0.25 + 0.75 * pulse) * ((Math.floor(b) + i) % 3 === 0 ? 1 : 0.35) : 40; });
    if (ring) (ring.material as THREE.MeshBasicMaterial).opacity = 0.2 + 0.5 * pulse;
    renderer.render(scene, camera);
    const m = mv.move ? MOVES.find((x) => x.id === mv.move)! : null, call = playing ? (m ? `${m.name}|${m.say} · ${mv.count} of ${BEATS_PER_MOVE} · next: ${MOVES.find((x) => x.id === mv.next)!.name}` : 'Free dance|Your own moves') : 'Ready?|Press Start the music';
    if (call !== lastCall) { lastCall = call; const [a, c] = call.split('|'); $('dpMove').textContent = a!; $('dpNext').textContent = c!; }
    if (now - lastT > 250) { lastT = now; if (!fresh) energy *= 0.8; const pc = Math.round(energy * 100); $('dpEnergyBar').style.width = pc + '%'; $('dpEnergy').setAttribute('aria-valuenow', String(pc));
      const cam = cameraOn(); $('dpCam').hidden = cam; window.FMCrowd = cam ? people : 1;
      $('dpSeen').textContent = seenText(cam, now - bodyMsgAt < 2000, fresh ? bodies.length : 0); }
  }

  // ---- recording: the stage canvas and the music, never the camera
  let rec: MediaRecorder | null = null, chunks: Blob[] = [], recDone: ((v: { bytes: number; type: string; name: string } | null) => void) | null = null, lastUrl = '';
  function startRecording(): boolean {
    if (rec || !renderer || typeof MediaRecorder === 'undefined' || !canvas.captureStream) { if (!rec) say('This browser cannot record video here.'); return false; }
    audio(); const stream = canvas.captureStream(30); if (tap) for (const t of tap.stream.getAudioTracks()) stream.addTrack(t);
    const type = ['video/mp4;codecs=avc1,mp4a', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].find((t) => MediaRecorder.isTypeSupported(t)) || '';
    try { rec = new MediaRecorder(stream, type ? { mimeType: type, videoBitsPerSecond: 4_000_000 } : undefined); } catch (e) { rec = null; say('This browser cannot record video here.'); return false; }
    chunks = []; rec.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
    rec.onstop = () => {
      const mime = (rec && rec.mimeType) || type || 'video/webm', blob = new Blob(chunks, { type: mime }), name = recordingName(new Date(), /mp4/.test(mime) ? 'mp4' : 'webm');
      if (lastUrl) URL.revokeObjectURL(lastUrl); lastUrl = URL.createObjectURL(blob);
      $('dpSave').innerHTML = blob.size ? `Recording ready: <a href="${lastUrl}" download="${name}">Save the video (${(blob.size / 1048576).toFixed(1)} MB)</a>` : 'The recording was empty. Try again.';
      for (const t of stream.getVideoTracks()) t.stop(); rec = null; $('dpRec').textContent = '⏺ Record'; $('dpRec').setAttribute('aria-pressed', 'false');
      log('record', { bytes: blob.size }); if (recDone) { recDone(blob.size ? { bytes: blob.size, type: mime, name } : null); recDone = null; }
    };
    rec.start(500); $('dpRec').textContent = '⏹ Stop recording'; $('dpRec').setAttribute('aria-pressed', 'true'); $('dpSave').textContent = 'Recording the characters and the music...'; if (!playing) play();
    return true;
  }
  const stopRecording = () => new Promise<{ bytes: number; type: string; name: string } | null>((res) => { if (!rec || rec.state === 'inactive') return res(null); recDone = res; rec.stop(); });

  // ---- controls
  $('dpPlay').addEventListener('click', () => (playing ? pause() : play()));
  $('dpRec').addEventListener('click', () => { if (rec) void stopRecording(); else startRecording(); });
  $('dpBeat').addEventListener('change', (e) => setBeat((e.target as HTMLSelectElement).value));
  $('dpRoutine').addEventListener('change', (e) => setRoutine((e.target as HTMLSelectElement).value));
  $('dpSize').addEventListener('change', (e) => void setSize(+(e.target as HTMLInputElement).value));
  $('dpPeople').addEventListener('change', (e) => { people = Math.max(1, Math.min(MAX_BODIES, +(e.target as HTMLSelectElement).value || 1)); save(); say(people === 1 ? 'Following one person: the fastest setting.' : `Looking for up to ${people} people.`); });
  $('dpLess').addEventListener('click', () => void setSize(size - 1)); $('dpMore').addEventListener('click', () => void setSize(size + 1));
  $('dpCam').addEventListener('click', () => { startCamera(); say('Starting the camera. Stand back so it can see your arms.'); });
  $('dpClose').addEventListener('click', () => close());
  root.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  function setBeat(id: string) { const b = BEATS.find((x) => x.id === id); if (!b) return; const was = playing; if (was) pause(); pausedBeat = Math.floor(pausedBeat); beat = b; ($('dpBeat') as HTMLSelectElement).value = id; save(); if (was) play(); }
  function setRoutine(id: string) { const r = ROUTINES.find((x) => x.id === id); if (!r) return; routine = r; ($('dpRoutine') as HTMLSelectElement).value = id; save(); }

  async function openParty() {
    if (open) return; open = true; lastFocus = document.activeElement as HTMLElement | null; root.classList.add('on'); window.FMModal?.open(root); document.body.classList.add('fms-game');
    ($('dpBeat') as HTMLSelectElement).value = beat.id; ($('dpRoutine') as HTMLSelectElement).value = routine.id; ($('dpPeople') as HTMLSelectElement).value = String(people); $('dpCam').hidden = cameraOn();
    try { if (!renderer) initScene(); else if (glAway) { glAway = false; renderer.forceContextRestore(); } } catch (e) { say('This device cannot draw 3D, so the dancers are hidden. The music still plays.'); }
    addEventListener('fms-body', onBody); log('open', { size }); $('dpClose').focus();
    if (renderer) { frame(); await setSize(size); }
  }
  function close() {
    if (!open) return; if (rec) void stopRecording(); pause(); pausedBeat = 0; open = false; root.classList.remove('on'); window.FMModal?.close(root); cancelAnimationFrame(raf); document.body.classList.remove('fms-game');
    // 6 Dec review H6: the graphics context is handed back to the phone when this closes (Android allows only a few at once;
    // the oldest one was dropped and the 3D lab went blank) and asked for again on the next open. three.js re-uploads the scene.
    if (renderer && !glAway) { try { renderer.forceContextLoss(); glAway = true; } catch (e) {} }
    removeEventListener('fms-body', onBody); window.FMCrowd = 1; log('close'); onClose(); if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  function coverage(): number {
    if (!renderer || !scene || !camera) return 0; renderer.render(scene, camera);
    const gl = renderer.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, px = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
    let n = 0; for (let i = 0; i < px.length; i += 16) if (px[i]! + px[i + 1]! + px[i + 2]! > 330) n++; return n;
  }
  return { open: openParty, close, isOpen: () => open, setSize, setBeat, setRoutine, play, pause, startRecording, stopRecording, coverage,
    state: () => ({ open, playing, beat: beat.id, routine: routine.id, size, loaded: dancers.length, dancers: dancers.map((d) => d.id), move: playing ? moveAt(routine, beatNow()).move : null, beatNow: beatNow(), bodies: performance.now() - bodiesAt < 700 ? bodies.length : 0, people, facing: bodies.map((x) => x.yaw), shown: shown.map((x) => x ? { ...x } : null), recording: !!rec, audio: audioState, has3d: !!renderer }) };
}
