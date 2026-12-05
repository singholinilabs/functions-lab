// © 2026 Parminder Singh. All rights reserved.
// Hand pose for the characters (4.33): how bent each finger is, how the wrist turns, and how far the fingers spread,
// from the 21 MediaPipe hand landmarks. Pure maths, so Node tests it. World landmarks (in metres, 3D) give the truest
// bends; the picture landmarks are used when they are missing.
import type { Landmarks } from './types';

export const FINGERS = ['thumb', 'index', 'middle', 'ring', 'pinky'] as const;
/** Landmark numbers for each finger, from the knuckle nearest the wrist to the tip (wrist is 0). */
export const CHAIN: Record<(typeof FINGERS)[number], number[]> = { thumb: [1, 2, 3, 4], index: [5, 6, 7, 8], middle: [9, 10, 11, 12], ring: [13, 14, 15, 16], pinky: [17, 18, 19, 20] };
/** Sum of the three joint bends of a fully curled finger (radians). A thumb folds less. */
const FULL = { thumb: 1.9, index: 3.6, middle: 3.7, ring: 3.6, pinky: 3.4 };
const OPEN = { thumb: 0.35, index: 0.25, middle: 0.25, ring: 0.3, pinky: 0.35 };   // a relaxed open hand is never perfectly straight

/** curl per finger (thumb first, 0 straight to 1 curled); roll: wrist bend from the arm's line (radians, screen CCW);
 *  facing: 1 palm to camera, -1 back of hand; spread 0 to 1; dir: where the fingers point on the mirrored screen
 *  (radians from screen right, CCW), used by the game to work out roll against its arm. */
export interface HandPose { curl: number[]; roll: number; facing: number; spread: number; dir?: number }
type P = { x: number; y: number; z?: number };
const sub = (a: P, b: P) => ({ x: a.x - b.x, y: a.y - b.y, z: (a.z || 0) - (b.z || 0) });
const len = (v: P) => Math.hypot(v.x, v.y, v.z || 0);
const angle = (a: P, b: P) => { const la = len(a), lb = len(b); if (!la || !lb) return 0; const c = (a.x * b.x + a.y * b.y + (a.z || 0) * (b.z || 0)) / (la * lb); return Math.acos(Math.max(-1, Math.min(1, c))); };
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const okSet = (lm: Landmarks | null | undefined) => !!lm && lm.length >= 21 && lm.every((p) => p && Number.isFinite(p.x) && Number.isFinite(p.y));

/** How bent each finger is, 0 (straight) to 1 (curled into the palm), thumb first. */
export function fingerCurls(lm: Landmarks, world: Landmarks | null = null): number[] {
  const L = okSet(world) ? world! : lm;
  return FINGERS.map((f) => {
    const c = CHAIN[f], pts = [L[f === 'thumb' ? 0 : 0]!, ...c.map((i) => L[i]!)];
    let bend = 0; for (let k = 1; k < pts.length - 1; k++) bend += angle(sub(pts[k]!, pts[k - 1]!), sub(pts[k + 1]!, pts[k]!));
    return clamp01((bend - OPEN[f]) / (FULL[f] - OPEN[f]));
  });
}

/** The wrist on screen. dir: where the fingers point on the mirrored screen, radians from screen right, counter-clockwise
 *  (pointing up is about pi/2). facing: 1 when the palm faces the camera, -1 when the back of the hand does. side 'right' or 'left'
 *  is the hand MediaPipe reports, which decides which way round the palm normal points. */
export function wristPose(lm: Landmarks, side: 'right' | 'left' = 'right'): { dir: number; facing: number } {
  const w = lm[0]!, m = lm[9]!, a = lm[5]!, b = lm[17]!;
  const dir = Math.atan2(-(m.y - w.y), -(m.x - w.x));   // mirrored x (the player sees a mirror), screen y up
  const u = sub(a, w), v = sub(b, w), nz = u.x * v.y - u.y * v.x, n = Math.hypot(u.x * v.y - u.y * v.x, (u.z || 0) * v.x - u.x * (v.z || 0), u.y * (v.z || 0) - (u.z || 0) * v.y) || 1;
  const facing = Math.max(-1, Math.min(1, (nz / n) * (side === 'right' ? -1 : 1)));
  return { dir, facing };
}

/** How far the fingers fan out: 0 together, 1 wide open (index to pinky angle). */
export function spread(lm: Landmarks): number { return clamp01((angle(sub(lm[8]!, lm[5]!), sub(lm[20]!, lm[17]!)) - 0.1) / 0.6); }

/** Everything the character's hand needs, or null for a broken landmark set. */
export function handPose(lm: Landmarks | null | undefined, world: Landmarks | null = null, side: 'right' | 'left' = 'right'): HandPose | null {
  if (!okSet(lm)) return null;
  const wr = wristPose(lm!, side);
  return { curl: fingerCurls(lm!, world), roll: 0, facing: wr.facing, spread: spread(lm!), dir: wr.dir };
}

/** A resting hand: fingers a little bent, palm facing in. */
export const REST: HandPose = { curl: [0.25, 0.15, 0.15, 0.2, 0.25], roll: 0, facing: 0, spread: 0.3 };
/** Shapes for the demos and the dance: fist, pinch, open, point and a wiggle by time t (ms). */
export function shape(name: 'fist' | 'pinch' | 'open' | 'point' | 'wiggle', t = 0): HandPose {
  if (name === 'fist') return { curl: [0.8, 1, 1, 1, 1], roll: 0, facing: 0.3, spread: 0 };
  if (name === 'pinch') return { curl: [0.55, 0.55, 0.15, 0.2, 0.25], roll: 0, facing: 0.2, spread: 0.3 };
  if (name === 'point') return { curl: [0.7, 0, 1, 1, 1], roll: 0, facing: 0.2, spread: 0 };
  if (name === 'wiggle') return { curl: [0, 1, 2, 3, 4].map((i) => 0.15 + 0.35 * (0.5 + 0.5 * Math.sin(t / 140 + i * 0.9))), roll: 0.15 * Math.sin(t / 500), facing: 0.6, spread: 0.6 };
  return { curl: [0.05, 0, 0, 0, 0.05], roll: 0, facing: 1, spread: 0.8 };
}
/** The wrist bend against the arm: finger direction minus arm direction (both screen CCW), kept within a real wrist's range. */
export function wristBend(dir: number, armDir: number): number { let d = dir - armDir; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return Math.max(-0.8, Math.min(0.8, d)); }
/** Moves a toward b by k (0 to 1), joint by joint. */
export function easeHand(a: HandPose, b: HandPose, k: number): HandPose {
  return { curl: a.curl.map((c, i) => c + (b.curl[i]! - c) * k), roll: a.roll + (b.roll - a.roll) * k, facing: a.facing + (b.facing - a.facing) * k, spread: a.spread + (b.spread - a.spread) * k };
}
