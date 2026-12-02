// Head, eyes, face and whole-body rules. Pure functions: tested with plain numbers, no camera.
import { clamp, dist } from './gesture-logic.js';
import type { Point, Shapes, HeadPose, Expressions, BodyInfo, EyeDirection, Landmarks } from './types';

// Face landmark ids (MediaPipe Face Landmarker, 478 points).
const NOSE = 1, FOREHEAD = 10, CHIN = 152, EYE_R = 33, EYE_L = 263;

// Head pose from landmarks: pitch grows when the head tips down, yaw when it turns.
export function headPose(f: Point[]): HeadPose {
  const eye = { x: (f[EYE_R].x + f[EYE_L].x) / 2, y: (f[EYE_R].y + f[EYE_L].y) / 2 };
  const faceH = dist(f[FOREHEAD], f[CHIN]) || 1e-6, eyeW = dist(f[EYE_R], f[EYE_L]) || 1e-6;
  return {
    pitch: (f[NOSE].y - eye.y) / faceH,          // compare with the straight-ahead value
    yaw: (f[NOSE].x - eye.x) / eyeW,
    x: 1 - eye.x, y: eye.y,                      // head position, mirrored to match the screen
    size: eyeW,                                  // bigger when leaning toward the screen
  };
}

// Blendshapes arrive as [{categoryName, score}]. Turn them into a plain lookup.
export function shapes(list?: { categoryName: string; score: number }[] | null): Shapes { const o: Shapes = {}; for (const c of list || []) o[c.categoryName] = c.score; return o; }
const avg = (s: Shapes, a: string, b: string): number => ((s[a] || 0) + (s[b] || 0)) / 2;

// Where the student is looking, up (negative) or down (positive): head tilt plus eye direction.
export const LOOK_DEADZONE = 0.35;
export function lookScore(pose: HeadPose, base: Pick<HeadPose, 'pitch'>, s: Shapes): number {
  const head = (pose.pitch - base.pitch) / 0.06;
  const eyes = avg(s, 'eyeLookDownLeft', 'eyeLookDownRight') - avg(s, 'eyeLookUpLeft', 'eyeLookUpRight');
  return head + 1.2 * eyes;
}
// Pixels to scroll this frame. Nothing inside the dead zone, so normal reading does not move the page.
export function scrollFromLook(score: number, maxPx = 28): number {
  const a = Math.abs(score) - LOOK_DEADZONE;
  return a <= 0 ? 0 : Math.sign(score) * Math.min(maxPx, a * 22);
}

// Facial expressions the app reacts to.
export function expressions(s: Shapes): Expressions {
  return {
    smile: avg(s, 'mouthSmileLeft', 'mouthSmileRight') > 0.5,
    puzzled: avg(s, 'browDownLeft', 'browDownRight') > 0.45 || ((s.mouthPressLeft || 0) + (s.mouthPressRight || 0)) / 2 > 0.5,
    surprised: (s.browInnerUp || 0) > 0.6 && (s.jawOpen || 0) > 0.25,
    eyesClosed: avg(s, 'eyeBlinkLeft', 'eyeBlinkRight') > 0.6,
  };
}

// Leaning in or back, from how big the face looks compared with straight ahead.
export function lean(pose: HeadPose, base: Pick<HeadPose, 'size'>): 'in' | 'back' | 'still' { const r = pose.size / (base.size || pose.size); return r > 1.18 ? 'in' : r < 0.82 ? 'back' : 'still'; }

// Hold a state for a while before acting on it, so a passing expression does nothing.
export function holdTimer(ms: number): (on: boolean, now: number) => boolean {
  let since: number | null = null;
  return (on, now) => { if (!on) { since = null; return false; } if (since == null) since = now; return now - since >= ms; };
}

// Whole body (MediaPipe Pose Landmarker, 33 points). The camera is not mirrored, so the
// student's right shoulder (12) and wrist (16) appear on the left of the picture.
const SH_L = 11, SH_R = 12, WR_L = 15, WR_R = 16, NOSE_P = 0;
export const FAR_SHOULDERS = 0.24; // shoulders narrower than this share of the picture: standing back
export function bodyInfo(p: Point[]): BodyInfo | null {
  const seen = (i: number): boolean => !!p[i] && (p[i].visibility == null || p[i].visibility! > 0.5);
  if (!seen(SH_L) || !seen(SH_R)) return null;
  const sw = dist(p[SH_L], p[SH_R]);
  const info: BodyInfo = { shoulderWidth: sw, far: sw < FAR_SHOULDERS, pointer: null, leftUp: false, leftOut: false, bothUp: false };
  if (seen(WR_R)) {
    // The right arm's reach around the right shoulder covers the whole screen.
    const u = (p[WR_R].x - (p[SH_R].x - 1.7 * sw)) / (3.4 * sw), v = (p[WR_R].y - (p[SH_R].y - 1.3 * sw)) / (2.6 * sw);
    info.pointer = { x: clamp(1 - u, 0, 1), y: clamp(v, 0, 1) };
  }
  if (seen(WR_L)) {
    info.leftUp = p[WR_L].y < p[NOSE_P].y;                                                    // left hand above the head
    info.leftOut = Math.abs(p[WR_L].y - p[SH_L].y) < 0.6 * sw && Math.abs(p[WR_L].x - p[SH_L].x) > 1.3 * sw; // arm straight out
  }
  info.bothUp = info.leftUp && seen(WR_R) && p[WR_R].y < p[NOSE_P].y;
  return info;
}

// Dwell click for when the student is too far away to pinch: keep the pointer still to click.
export function dwellClicker(ms = 1300, radius = 0.03): (pt: Point | null | undefined, now: number) => { progress: number; click: boolean } {
  let anchor: Point | null = null, since = 0, fired = false;
  return (pt, now) => {
    if (!pt) { anchor = null; return { progress: 0, click: false }; }
    if (!anchor || Math.hypot(pt.x - anchor.x, pt.y - anchor.y) > radius) { anchor = { ...pt }; since = now; fired = false; }
    const progress = Math.min(1, (now - since) / ms);
    if (progress >= 1 && !fired) { fired = true; return { progress, click: true }; }
    return { progress: fired ? 0 : progress, click: false };
  };
}

// ---- Eyes ----
// Rough direction of the eyes from the face model's eye signals: 'left', 'right', 'up', 'down', 'centre' or
// 'closed'. Left and right are the student's own left and right. This is a direction, not a point on the screen.
export const EYE_TURN = 0.35;
export function eyeDirection(s: Shapes): EyeDirection {
  if (avg(s, 'eyeBlinkLeft', 'eyeBlinkRight') > 0.6) return 'closed';
  const h = avg(s, 'eyeLookOutLeft', 'eyeLookInRight') - avg(s, 'eyeLookInLeft', 'eyeLookOutRight');
  const v = avg(s, 'eyeLookDownLeft', 'eyeLookDownRight') - avg(s, 'eyeLookUpLeft', 'eyeLookUpRight');
  if (Math.abs(h) >= Math.abs(v)) return h > EYE_TURN ? 'left' : h < -EYE_TURN ? 'right' : 'centre';
  return v > EYE_TURN ? 'down' : v < -EYE_TURN ? 'up' : 'centre';
}
/** 4.19: which way a body faces, from the two shoulders. 0 = facing the camera, positive = turned so the left shoulder
 *  is further away, about ±π = back to the camera. Uses the body in metres (world points) when there are any: their
 *  depth is far steadier than the depth of the picture points. */
export function facing(P: Landmarks, W?: Landmarks | null): number {
  const src = W && W.length > 12 && W[11] && W[12] ? W : P, L = src[11]!, R = src[12]!;
  return Math.atan2((L.z ?? 0) - (R.z ?? 0), L.x - R.x);
}
/** 4.19: an angle that keeps counting past half a turn, so a full spin is 2π and not a jump back to the start. */
export function unwrapAngle(prev: number | null | undefined, raw: number): number {
  if (prev == null || !Number.isFinite(prev)) return raw;
  let d = raw - prev; d = d - 2 * Math.PI * Math.round(d / (2 * Math.PI)); return prev + d;
}
