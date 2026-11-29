// Pure gesture maths. No camera, no DOM, so it can be tested with plain numbers.
import type { Point, Landmarks, Side, HandFlags } from './types';
export const PINCH_ON = 0.35;   // thumb tip to index tip, as a share of hand size: closes below this
export const PINCH_OFF = 0.5;   // re-opens above this (hysteresis stops flicker at the edge)
export const LIGHT_TOP = 0.15;  // index fingertip height (0 = top of frame) that gives full light
export const LIGHT_BOTTOM = 0.85;

export const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
export const dist = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);

// Hand size: wrist (0) to middle-finger knuckle (9). Keeps the pinch ratio the same near and far from the camera.
export function handScale(lm: Landmarks): number { return dist(lm[0], lm[9]) || 1e-6; }

export function pinchRatio(lm: Landmarks): number { return dist(lm[4], lm[8]) / handScale(lm); }

export function nextPinch(wasPinched: boolean, ratio: number): boolean {
  return wasPinched ? ratio < PINCH_OFF : ratio < PINCH_ON;
}

// Index fingertip high in the frame means bright light. Returns 0 to 100, the studio's light scale.
export function lightFromHand(lm: Landmarks): number {
  const t = (lm[8].y - LIGHT_TOP) / (LIGHT_BOTTOM - LIGHT_TOP);
  return clamp(100 * (1 - t), 0, 100);
}

// Exponential smoothing so the light slider does not jitter.
export function smooth(prev: number | null | undefined, next: number, a = 0.35): number {
  return prev == null ? next : prev + a * (next - prev);
}

// Hand left to right turns the 3D view between -60 and +60 degrees (radians returned).
export function yawFromHand(lm: Landmarks): number {
  const t = (lm[9].x - 0.25) / 0.5;
  return clamp(t, 0, 1) * (2 * Math.PI / 3) - Math.PI / 3;
}

// ---- Two hands ----
// MediaPipe labels hands as if the picture were a mirror (selfie). A plain webcam is not mirrored,
// so its "Left" is the student's right hand. `swap` flips this if a camera behaves the other way.
export function userSide(label: string, swap = false): Side {
  const s: Side = label === 'Left' ? 'right' : 'left';
  return swap ? (s === 'right' ? 'left' : 'right') : s;
}

// A finger is folded when its tip is closer to the wrist than its middle joint.
const FINGERS: [number, number][] = [[8, 6], [12, 10], [16, 14], [20, 18]];
export function curledCount(lm: Landmarks): number {
  return FINGERS.filter(([tip, pip]) => dist(lm[tip], lm[0]) < dist(lm[pip], lm[0])).length;
}
// Fist with hysteresis: needs all four fingers folded to start, stays a fist while three are folded.
export function nextFist(wasFist: boolean, lm: Landmarks): boolean {
  const n = curledCount(lm);
  return wasFist ? n >= 3 : n >= 4;
}

export function palmCenter(lm: Landmarks): Point {
  const ids = [0, 5, 9, 13, 17];
  return { x: ids.reduce((s, i) => s + lm[i].x, 0) / 5, y: ids.reduce((s, i) => s + lm[i].y, 0) / 5 };
}

// Pointer between thumb tip and index tip: it stays still while the fingers pinch together.
// x is mirrored so moving the hand right moves the pointer right on screen.
export const POINTER_BOX = 0.15; // the middle 70% of the camera picture covers the whole screen
export function pointerFromHand(lm: Landmarks, box = POINTER_BOX): Point {
  const x = 1 - (lm[4].x + lm[8].x) / 2, y = (lm[4].y + lm[8].y) / 2;
  return { x: clamp((x - box) / (1 - 2 * box), 0, 1), y: clamp((y - box) / (1 - 2 * box), 0, 1) };
}

// Two-hand zoom: ratio of the distance between palms now and when the zoom started.
export function zoomFactor(startSpan: number, span: number): number {
  return startSpan > 1e-6 ? clamp(span / startSpan, 0.25, 4) : 1;
}

// In a fist the thumb rests on the index finger, which looks like a pinch. A pinch needs the
// index finger out (tip further from the wrist than its middle joint); a fist needs it folded.
export function indexExtended(lm: Landmarks): boolean { return dist(lm[8], lm[0]) > dist(lm[6], lm[0]); }
export function classifyHand(prev: HandFlags, lm: Landmarks): HandFlags {
  const fist = nextFist(prev.fist, lm) && !indexExtended(lm);
  const pinched = !fist && indexExtended(lm) && nextPinch(prev.pinched, pinchRatio(lm));
  return { fist, pinched };
}
