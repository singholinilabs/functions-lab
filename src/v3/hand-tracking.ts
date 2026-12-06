// Precise hand tracking: filtering, stable left/right identity, debounced gestures, calibration.
// Pure functions and classes, no camera, so every part can be tested with recorded or simulated data.
import { dist, clamp } from './gesture-logic.js';
import type { Point, Landmarks, Side, Box, Profile, Tune, Finger, RawGesture, Detection, Track } from './types';

// 3D distance. MediaPipe also gives "world" landmarks in metres, which keep their shape when the hand
// turns toward the camera. Judging fingers in flat 2D made a hand pointing at the screen look like a fist.
export const dist3 = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y, (a.z || 0) - (b.z || 0));
const okWorld = (w: unknown): w is Landmarks => Array.isArray(w) && w.length === 21 && w[0] && Number.isFinite(w[0].x);
// Angle at joint b (degrees) between a and c. 180 = straight finger, under 110 = curled.
export function jointAngle(a: Point, b: Point, c: Point): number {
  const u = [a.x - b.x, a.y - b.y, (a.z || 0) - (b.z || 0)], v = [c.x - b.x, c.y - b.y, (c.z || 0) - (b.z || 0)];
  const n = Math.hypot(...u) * Math.hypot(...v) || 1e-9;
  return Math.acos(Math.max(-1, Math.min(1, (u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) / n))) * 180 / Math.PI;
}
export function shapeLm(lm: Landmarks, world?: Landmarks | null): Landmarks { return okWorld(world) ? world : lm; }
export function pinchRatio3(s: Landmarks): number { return dist3(s[4], s[8]) / (dist3(s[0], s[9]) || 1e-6); }

// ---- 1€ filter (Casiez, Roussel and Vogel, CHI 2012) ----
// Strong smoothing when the hand is still (no jitter), light smoothing when it moves fast (no lag).
export class OneEuro {
  minCutoff!: number; beta!: number; dCutoff!: number; x: number | null; dx: number; t: number | null;
  constructor(minCutoff = 1.2, beta = 0.02, dCutoff = 1.0) { Object.assign(this, { minCutoff, beta, dCutoff }); this.x = null; this.dx = 0; this.t = null; }
  static alpha(cutoff: number, dt: number): number { const tau = 1 / (2 * Math.PI * cutoff); return 1 / (1 + tau / dt); }
  filter(x: number, tMs: number): number {
    if (this.x == null) { this.x = x; this.t = tMs; return x; }
    const dt = Math.max(1e-3, (tMs - this.t!) / 1000); this.t = tMs;
    const dx = (x - this.x) / dt;
    this.dx += OneEuro.alpha(this.dCutoff, dt) * (dx - this.dx);
    const cutoff = this.minCutoff + this.beta * Math.abs(this.dx);
    this.x += OneEuro.alpha(cutoff, dt) * (x - this.x);
    return this.x;
  }
  reset(): void { this.x = null; this.dx = 0; this.t = null; }
}

// ---- Hand shapes from landmarks ----
const TIP: Record<Finger | 'thumb', number> = { thumb: 4, index: 8, middle: 12, ring: 16, pinky: 20 }, PIP: Record<Finger, number> = { index: 6, middle: 10, ring: 14, pinky: 18 };
export const ANGLE_OUT = 100; // degrees; real curled fingers measured 50 to 107, real straight ones 145 to 178
export function fingersOut(lm: Landmarks): Record<Finger | 'thumb', boolean> {
  // A finger is out when its tip is further from the wrist than its middle joint AND the finger is not folded.
  const MCP: Record<Finger, number> = { index: 5, middle: 9, ring: 13, pinky: 17 };
  const out = {} as Record<Finger | 'thumb', boolean>; for (const f of ['index', 'middle', 'ring', 'pinky'] as Finger[]) out[f] = dist3(lm[TIP[f]], lm[0]) > dist3(lm[PIP[f]], lm[0]) * 1.05 && jointAngle(lm[MCP[f]], lm[PIP[f]], lm[TIP[f]]) > ANGLE_OUT;
  // Thumb is out when its tip is well away from the index knuckle.
  out.thumb = dist3(lm[4], lm[5]) > dist3(lm[0], lm[9]) * 0.55;
  return out;
}

// Calibration profile: thresholds measured on this student's hand. Defaults suit most hands.
// v: 2 means the pinch numbers were measured in 3D. Older saved fits (2D) are ignored by the page.
export const DEFAULT_PROFILE: Profile = { v: 3, pinchOn: 0.37, pinchOff: 0.50, box: { x0: 0.2, x1: 0.8, y0: 0.18, y1: 0.78 } };

// One frame's raw shape, before any steadiness check.
// lm: image landmarks (for "up" on screen). world: optional 3D landmarks for the finger shapes.
export function rawGesture(lm: Landmarks, profile: Profile = DEFAULT_PROFILE, wasPinched = false, world: Landmarks | null = null): RawGesture {
  const s = shapeLm(lm, world);
  const f = fingersOut(s), curled = (['index', 'middle', 'ring', 'pinky'] as Finger[]).filter(k => !f[k]).length;
  const pr = pinchRatio3(s);
  // Pinch = thumb tip on index tip while at least two of the other three fingers stay open (the "OK" shape).
  // Measured on 800 real hand photos (28 Nov 2026): a real pinch bends the index finger, so asking for a
  // straight index missed 60% of pinches, and a fist also has thumb near index, so the other fingers decide.
  const openOthers = [[9, 10, 12], [13, 14, 16], [17, 18, 20]].filter(([m, p, t]) => jointAngle(s[m], s[p], s[t]) > 125).length;
  if (openOthers >= 2 && (wasPinched ? pr < profile.pinchOff : pr < profile.pinchOn)) return 'pinch';
  const size = dist(lm[0], lm[9]) || 1e-6;
  if (curled === 4) return f.thumb && lm[4].y < lm[5].y - 0.5 * size ? 'thumbsUp' : 'fist'; // thumb tip clearly above the knuckles
  // A fist seen from the back can show the index knuckle as if the finger were out. If the other three are
  // folded and the index tip sits close to its own knuckle, it is still a fist (real pointing: 0.75 and up).
  if (!f.middle && !f.ring && !f.pinky && dist3(s[8], s[5]) / (dist3(s[0], s[9]) || 1e-6) < 0.68) return 'fist';
  if (f.index && f.middle && !f.ring && !f.pinky) return 'victory';
  if (f.index && !f.middle && !f.ring && !f.pinky) return 'point';
  if (curled === 0) return 'open';
  return 'other';
}

// A gesture only counts after it has been seen for a short time; it ends the same way.
// 6 Dec review H2: times in milliseconds, not frames, so it feels the same at 30 or 9 hand reads a second. Leaving a
// gesture needs only "not that gesture" for the off time (before, it needed several frames of the SAME new shape, so a
// release that flickered between shapes stuck for up to a second). Pinch reacts fastest, the mode gestures slowest.
export const MS_ON: Record<string, number> = { pinch: 50, fist: 90, point: 60, open: 60, victory: 200, thumbsUp: 200, other: 90 };
export const MS_OFF: Record<string, number> = { pinch: 120, fist: 150 }; // a fist that flickers for a moment keeps scrolling
export class GestureStabiliser {
  stable: string; cand: string | null; candAt: number; lastStableAt: number; since: number;
  constructor() { this.stable = 'none'; this.cand = null; this.candAt = 0; this.lastStableAt = 0; this.since = 0; }
  update(raw: string, now: number): string {
    if (raw === this.stable) { this.cand = null; this.lastStableAt = now; return this.stable; }
    if (raw !== this.cand) { this.cand = raw; this.candAt = now; }
    const away = now - this.lastStableAt, offOk = away >= (MS_OFF[this.stable] ?? 0);
    if (offOk && now - this.candAt >= (MS_ON[raw] ?? 90)) { this.stable = raw; this.since = now; this.lastStableAt = now; this.cand = null; }
    else if (offOk && this.stable in MS_OFF && away >= MS_OFF[this.stable]! + 60) { this.stable = 'other'; this.since = now; this.lastStableAt = now; }
    return this.stable;
  }
  heldMs(now: number): number { return now - this.since; }
}

// The pointer comes from the top of the palm (index and middle knuckles), which barely moves when
// the fingers pinch. This stops the "Heisenberg" jump where pinching moves the pointer off its target.
export function anchorOf(lm: Landmarks): Point { return { x: (lm[5].x + lm[9].x) / 2, y: (lm[5].y + lm[9].y) / 2 }; }
export function toScreen(a: Point, box: Box = DEFAULT_PROFILE.box): Point {
  return { x: clamp((1 - a.x - (1 - box.x1)) / (box.x1 - box.x0), 0, 1), y: clamp((a.y - box.y0) / (box.y1 - box.y0), 0, 1) };
}

// ---- Hand feel: speed, steadiness and trackpad mode (saved per device by studio-tune.js) ----
// speed: 1 is normal. Below 1 the ring moves less for the same hand movement, above 1 it moves more.
// steady: 0 to 100. 50 is the tuned normal. Higher is calmer (less shake, a little more lag on slow moves).
// clutch: trackpad mode. The ring moves by how far the hand moved, not where it is, and a fist "lifts the finger"
//         so the hand can come back to a comfortable place without moving the ring.
export const DEFAULT_TUNE: Tune = { speed: 1, steady: 50, clutch: false };
export function safeTune(t?: Partial<Tune> | null): Tune {
  const n = (v: unknown, d: number, lo: number, hi: number): number => (Number.isFinite(+(v as number)) ? clamp(+(v as number), lo, hi) : d);
  if (!t || typeof t !== 'object') return { ...DEFAULT_TUNE };
  return { speed: n(t.speed, 1, 0.3, 2.5), steady: n(t.steady, 50, 0, 100), clutch: !!t.clutch };
}
// The 1 euro filter settings for a steadiness value. 50 gives the tuned 0.8 and 10.
export function filterFor(steady: number): { minCutoff: number; beta: number } { const k = 50 - clamp(+steady || 0, 0, 100); return { minCutoff: 0.8 * 2 ** (k / 20), beta: 10 * 2 ** (k / 40) }; }
// The reach box made bigger (slower ring) or smaller (faster ring) around its centre. It never leaves the camera
// picture, because a box wider than the picture would put the screen edges out of reach.
export function scaledBox(box: Box = DEFAULT_PROFILE.box, speed = 1): Box {
  if (speed === 1) return box;
  const cx = (box.x0 + box.x1) / 2, cy = (box.y0 + box.y1) / 2;
  const hx = Math.min((box.x1 - box.x0) / 2 / speed, cx - 0.02, 0.98 - cx), hy = Math.min((box.y1 - box.y0) / 2 / speed, cy - 0.02, 0.98 - cy);
  return { x0: cx - hx, x1: cx + hx, y0: cy - hy, y1: cy + hy };
}
// Trackpad mode: one step of the ring. pos and the hand anchor a (already mirrored) are shares of the screen and the
// picture. Slow hand movement is scaled down and fast movement up, the way a mouse pointer behaves, so a small
// target can be reached with small careful moves.
export function clutchStep(pos: Point, prev: Point | null, a: Point, dtMs: number, box: Box = DEFAULT_PROFILE.box, speed = 1, lifted = false): Point {
  if (!prev || lifted || !(dtMs > 0) || dtMs > 400) return { x: pos.x, y: pos.y };
  const dx = a.x - prev.x, dy = a.y - prev.y, v = Math.hypot(dx, dy) / (dtMs / 1000); // picture widths a second
  const accel = clamp(0.55 + v * 1.4, 0.55, 1.6);
  return { x: clamp(pos.x + dx * speed * accel / (box.x1 - box.x0), 0, 1), y: clamp(pos.y + dy * speed * accel / (box.y1 - box.y0), 0, 1) };
}

// ---- Stable left/right identity ----
// MediaPipe guesses left or right fresh each frame and sometimes flips. Each track keeps its side
// unless most of the last 15 guesses disagree, and new detections join the nearest existing track.
export class HandTracks {
  tracks: Track[]; nextId: number; swap: () => boolean;
  constructor({ swap = () => false }: { swap?: () => boolean } = {}) { this.tracks = []; this.nextId = 1; this.swap = swap; }
  update(dets: Detection[], now: number): Track[] {
    // dets: [{ lm, label: 'Left'|'Right', score }]
    const used = new Set<number>(), out: Track[] = [];
    for (const t of this.tracks) {
      let best = -1, bd = 0.25;
      dets.forEach((d, i) => { if (!used.has(i)) { const dd = dist(d.lm[0], t.wrist); if (dd < bd) { bd = dd; best = i; } } });
      if (best >= 0) { used.add(best); this._feed(t, dets[best], now); out.push(t); }
    }
    dets.forEach((d, i) => { if (!used.has(i)) { const t = { id: this.nextId++, votes: [], side: null, born: now } as unknown as Track; this._feed(t, d, now); this.tracks.push(t); out.push(t); } });
    this.tracks = this.tracks.filter(t => now - t.seen < 500); // forget hands gone for 0.5 s (camera dropouts in dim rooms)
    // Two tracks cannot share a side: the one with weaker votes takes the other side.
    const [a, b] = out;
    // Two hands clearly apart: the camera picture is not mirrored, so the hand further to the image's left
    // is the student's right hand. Position is far steadier than MediaPipe's left/right guess.
    if (a && b && Math.abs(a.wrist.x - b.wrist.x) > 0.12) {
      let [r, l] = a.wrist.x < b.wrist.x ? [a, b] : [b, a]; if (this.swap()) [r, l] = [l, r];
      r.side = 'right'; l.side = 'left';
    } else if (a && b && a.side === b.side) { const weaker = a.conf < b.conf ? a : b; weaker.side = weaker.side === 'right' ? 'left' : 'right'; }
    return out;
  }
  _feed(t: Track, d: Detection, now: number): void {
    t.wrist = d.lm[0]; t.lm = d.lm; t.world = d.world || null; t.seen = now;
    // Measured 29 Nov 2026 with this exact model on 700 photos of real right hands, not mirrored (the same view
    // a webcam has): the model answered "Right" for 99%. So the label is the student's real hand.
    // (The first version assumed the opposite, which made a single right hand act as the left hand.)
    let guess: Side = d.label === 'Right' ? 'right' : 'left'; if (this.swap()) guess = guess === 'right' ? 'left' : 'right';
    t.votes.push(guess === 'right' ? (d.score ?? 1) : -(d.score ?? 1)); if (t.votes.length > 15) t.votes.shift();
    const sum = t.votes.reduce((s, v) => s + v, 0), n = t.votes.reduce((s, v) => s + Math.abs(v), 0) || 1;
    t.conf = Math.abs(sum) / n;
    if (!t.side) t.side = sum >= 0 ? 'right' : 'left';
    else if (t.side === 'right' && sum / n < -0.6) t.side = 'left';
    else if (t.side === 'left' && sum / n > 0.6) t.side = 'right';
  }
}

export function safeProfile(p?: Profile | null): Profile {
  if (!p || typeof p !== 'object') return DEFAULT_PROFILE;
  const b = p.box, okBox = b && [b.x0, b.x1, b.y0, b.y1].every(Number.isFinite) && b.x1 - b.x0 > 0.05 && b.y1 - b.y0 > 0.05;
  const okPinch = Number.isFinite(p.pinchOn) && Number.isFinite(p.pinchOff) && p.pinchOn > 0 && p.pinchOff > p.pinchOn;
  if (okBox && okPinch) return p;
  return { ...DEFAULT_PROFILE, ...(okPinch ? { pinchOn: p.pinchOn, pinchOff: p.pinchOff } : {}), ...(okBox ? { box: b } : {}) };
}

// ---- Everything for one hand, frame by frame ----
export class HandState {
  profile: Profile; stab: GestureStabiliser; fx: OneEuro; fy: OneEuro; history: { t: number; x: number; y: number }[];
  gesture: string; clickPointer: Point | null; clickAt = 0; tune: Tune | null; prevA: Point | null; prevT: number;
  constructor(profile: Profile = DEFAULT_PROFILE) {
    this.profile = profile; this.stab = new GestureStabiliser();
    this.fx = new OneEuro(0.8, 10); this.fy = new OneEuro(0.8, 10); // tuned: 1.3 px shake, under 30 px lag in a fast reach
    this.history = []; this.gesture = 'none'; this.clickPointer = null;
    this.tune = null; this.prevA = null; this.prevT = 0; // tune: shared settings object; it also keeps the trackpad position
  }
  update(lm: Landmarks, now: number, world: Landmarks | null = null) {
    // No saved fit, or a damaged one: fall back to the defaults. A missing profile used to crash every frame.
    this.profile = safeProfile(this.profile);
    const raw = rawGesture(lm, this.profile, this.gesture === 'pinch', world);
    const ratio = pinchRatio3(shapeLm(lm, world));
    const prev = this.gesture; this.gesture = this.stab.update(raw, now);
    const tune = this.tune, a = anchorOf(lm); let s: Point;
    if (tune) { const f = filterFor(tune.steady); this.fx.minCutoff = this.fy.minCutoff = f.minCutoff; this.fx.beta = this.fy.beta = f.beta; }
    if (tune && tune.clutch) {
      // Trackpad mode. The position lives on the shared settings, so the ring stays put when the hand leaves and returns.
      const m = { x: 1 - a.x, y: a.y }, pos = tune.pos || (tune.pos = { x: 0.5, y: 0.5 });
      s = tune.pos = clutchStep(pos, this.prevA, m, now - this.prevT, this.profile.box, tune.speed, this.gesture === 'fist' || raw === 'fist');
      this.prevA = m; this.prevT = now;
    } else { s = toScreen(a, scaledBox(this.profile.box, tune ? tune.speed : 1)); this.prevA = null; if (tune) tune.pos = { x: s.x, y: s.y }; }
    const pointer = { x: this.fx.filter(s.x, now), y: this.fy.filter(s.y, now) };
    this.history.push({ t: now, ...pointer }); while (this.history.length && now - this.history[0].t > 400) this.history.shift();
    // On the frame a pinch starts, click where the pointer was 150 ms earlier, before the fingers moved.
    if (this.gesture === 'pinch' && prev !== 'pinch') { const h = this.history.find(p => p.t >= now - 150) || this.history[0]; this.clickPointer = { x: h.x, y: h.y }; this.clickAt = now; }
    // 6 Dec review H1: the click point is only used right at the start of a pinch, never later (a stale one pressed twice)
    if (this.clickPointer && now - this.clickAt > 300) this.clickPointer = null;
    if (this.gesture !== 'pinch') this.clickPointer = null;
    const pc = { x: (lm[0].x + lm[5].x + lm[9].x + lm[13].x + lm[17].x) / 5, y: (lm[0].y + lm[5].y + lm[9].y + lm[13].y + lm[17].y) / 5 };
    return { pointer, clickPointer: this.clickPointer || pointer, gesture: this.gesture, raw, ratio, heldMs: this.stab.heldMs(now),
      pinched: this.gesture === 'pinch', fist: this.gesture === 'fist', palm: { x: 1 - pc.x, y: pc.y }, filtered: true, lifted: !!(tune && tune.clutch && this.gesture === 'fist') };
  }
}

// ---- Calibration from samples recorded while the student follows the prompts ----
// open: pinch ratios with the hand open; pinch: ratios while pinching; reach: palm anchors while moving around.
export function calibrate({ open = [], pinch = [], reach = [] }: { open?: number[]; pinch?: number[]; reach?: Point[] }): Profile {
  const p = { ...DEFAULT_PROFILE, box: { ...DEFAULT_PROFILE.box } };
  const med = (a: number[]): number | null => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : null; };
  const o = med(open), c = med(pinch);
  // Kept inside the range real hands need: real pinches measure up to 0.34, real open shapes from 0.56.
  if (o != null && c != null && o - c > 0.15) { p.pinchOn = clamp(c + 0.4 * (o - c), 0.30, 0.45); p.pinchOff = clamp(c + 0.65 * (o - c), p.pinchOn + 0.08, 0.56); }
  if (reach.length > 20) {
    const xs = reach.map(a => a.x).sort((a, b) => a - b), ys = reach.map(a => a.y).sort((a, b) => a - b);
    const q = (s: number[], f: number): number => s[Math.floor(f * (s.length - 1))];
    const x0 = q(xs, 0.05), x1 = q(xs, 0.95), y0 = q(ys, 0.05), y1 = q(ys, 0.95);
    if (x1 - x0 > 0.15 && y1 - y0 > 0.12) p.box = { x0, x1, y0, y1 };
  }
  return p;
}
