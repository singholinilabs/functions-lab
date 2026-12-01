// © 2026 Parminder Singh. All rights reserved.
// 3D electronics workbench: breadboard, Arduino header, resistors, LEDs, a capacitor and jumper wires.
// 4.16: twelve header pins (D3, D6, D8, D13 and A1 added), a TMP36 temperature sensor and a servo, with a guided project each.
// Parts are picked up and wired with the right hand (pinch = grab), the left hand turns and zooms the view.
// Mouse and touch work too. Circuit rules live in circuit-logic.js.
import * as THREE from './vendor/three.module.js';
import { COLS, ROWS, HEADER, evaluate, netOfHole } from './circuit-logic.js';
import { buildNetlist, readOp, describe } from './circuit-netlist.js';
import { zoomFactor, clamp } from './gesture-logic.js';
import type { Part, Sources, EvalResult, Real, Built, Point } from './types';
type XZ = { x: number; z: number };
type XYZ = { x: number; z: number; y: number };
/** The hole a leg sits in, or null when the leg is in the air or in the tray. */
type Hole = string | null;
interface Step { part: string; holes: string[]; text: string }
/** One thing on the bench. The first line is true for every part. The fields after it exist only on some kinds
 *  (the code checks kind before it reads them): home, pos and obj on everything except wires; ends, endHome, endObj,
 *  tubeMat and tube on wires; the rest on the one kind that needs it. */
interface BenchPart {
  id: string; kind: string; span: number; legs: Hole[]; axis: 'x' | 'z'; hidden?: boolean; ohms: number; farads?: number; color: number;
  home: XZ; pos: XYZ; obj: THREE.Group;
  ends: XYZ[]; endHome: XZ[]; endObj: THREE.Mesh[]; tubeMat: THREE.MeshStandardMaterial; tube?: THREE.Mesh;
  pressed: boolean; knob: number; buzzing?: boolean; temp: number; angle: number | null; angles: number[]; horn: THREE.Group; tempMat: THREE.MeshStandardMaterial;
  glow: THREE.MeshStandardMaterial; cap: THREE.Mesh; capMat: THREE.MeshStandardMaterial; turn: THREE.Group; buzzMat: THREE.MeshStandardMaterial; face: THREE.MeshStandardMaterial; lens: THREE.MeshStandardMaterial; light: THREE.PointLight;
}
/** What a part starts as, before the bench fills in the rest. */
interface PartSeed { id: string; kind: string; span?: number; ohms?: number; farads?: number; color?: number; pressed?: boolean; knob?: number; home?: XZ; ends?: XZ[]; legs?: Hole[]; axis?: 'x' | 'z' }
/** A part in the hand (or under the ring). end, prev and offset are set when it is picked up; end is for wires only. */
interface HeldPrev { x: number; z: number; y: number; hole: Hole; pos: XYZ; legs: Hole[]; axis: 'x' | 'z' }
interface Held { part: BenchPart; end: number; prev: HeldPrev; offset: XZ }
/** Where a held part would go if it were let go now. */
interface Landing { ok: boolean; holes: string[]; axis?: 'x' | 'z'; pos?: XZ; tray?: boolean; used?: boolean }
interface GuideState { id: string; name: string; step: number; total: number; done: boolean; steps: { text: string; done: boolean; now: boolean }[] }
interface BenchOptions { getSources?: () => { sources: Sources; duty: Record<string, number>; pulse?: Record<string, number> }; getLight?: () => number | string; onStatus?: (lines: string[], result: EvalResult | null) => void; onGuide?: (guide: GuideState) => void }
interface BenchHand { x: number; y: number; palm: Point; pinched?: boolean; fist?: boolean }
interface Drag { mode: string; x: number; y: number; yaw: number; pitch: number }
type NetlistBuilt = Extract<Built, { netlist: string }>;
/** A bench part reduced to what the circuit rules need. */
interface PlainPart { id: string; kind: string; legs: Hole[]; ohms?: number; farads?: number }

const ROW_Z: Record<string, number> = { tp: -8, tn: -7, a: -5, b: -4, c: -3, d: -2, e: -1, f: 1, g: 2, h: 3, i: 4, j: 5, bp: 7, bn: 8 };
// The first seven pins keep their places from before 4.16 (hands and tests rely on them); the new ones follow A0.
const HEADER_X = -19.5, HEADER_Z: Record<string, number> = { '5V': -6, GND: -4, D2: -2, D9: 0, D10: 2, D11: 4, A0: 6, A1: 8, D3: 10, D6: 12, D8: 14, D13: 16 };
const PROBES = ['H:D2', 'H:A0', 'H:A1'];
/** Parts with three legs: legs[0] and legs[1] are the outer legs, legs[2] the middle one. */
const THREE_LEGS = ['pot', 'tmp36', 'servo'];
/** Pure: the TMP36 output for a temperature: 10 mV per degree C, 500 mV at 0 degrees C (Analog Devices datasheet). */
export const tmp36Volts = (c: number) => 0.5 + c / 100;
/** Pure: a servo's angle from the share of time its signal pin is HIGH, for 50 Hz pulses of 0.5 to 2.5 ms (Servo library
 *  defaults: 544 to 2400 us). Anything else (steady HIGH, analogWrite at 490 Hz) is not a servo signal: null. */
export function servoAngle(duty: number | undefined, hz = 50, pulseUs?: number): number | null {
  const us = pulseUs && pulseUs > 0 ? pulseUs : duty != null && duty > 0 && duty < 1 ? duty / hz * 1e6 : 0;   // the measured pulse is exact; duty is an average
  if (us < 500 || us > 2500) return null;
  return Math.round(clamp((us - 544) / (2400 - 544) * 180, 0, 180));
}
// A light sensor (LDR): about 1k in bright light, about 200k in the dark.
export const ldrOhms = (light: number) => Math.round(1000 * Math.pow(10, 2.3 * (1 - clamp(light, 0, 100) / 100)));
const TRAY_Y = -0.55, HOLD_Y = 1.6, SNAP = 1.1;
const PICK_MOUSE = 1.6, PICK_HAND = 2.8;   // how close the ring must be to pick something up (hands shake, so they get more room)
const MAGNET = 3.4;                        // a part for the current step jumps to its marked holes from this far away
const RELEASE_MS = 220, LOST_MS = 800;     // a pinch must stay open this long before the part is dropped; same idea when the hand leaves the picture

// Guided projects. Each step names one part and the two holes its legs go in (for an LED the first hole is the long leg).
// Only the parts a project needs are put in the tray.
export const PROJECTS: Record<string, { name: string; steps: Step[] }> = {
  free: { name: 'Free build (all the parts)', steps: [] },
  led5v: { name: 'Project 1: light an LED', steps: [
    { part: 'W1', holes: ['H:5V', 'tp1'], text: 'Red wire: Arduino 5V to the top + rail.' },
    { part: 'W3', holes: ['H:GND', 'tn1'], text: 'Black wire: Arduino GND to the top - rail.' },
    { part: 'W5', holes: ['tp8', 'a8'], text: 'Orange wire: top + rail down to column 8.' },
    { part: 'R1', holes: ['c8', 'c12'], text: '220 ohm resistor: column 8 to column 12.' },
    { part: 'LED1', holes: ['d12', 'd13'], text: 'Red LED: long leg (+) in column 12, short leg in column 13.' },
    { part: 'W6', holes: ['e13', 'tn13'], text: 'Green wire: column 13 to the top - rail. The LED lights.' }] },
  pin9: { name: 'Project 2: LED on pin 9 (runs your code)', steps: [
    { part: 'W3', holes: ['H:GND', 'tn1'], text: 'Black wire: Arduino GND to the top - rail.' },
    { part: 'W5', holes: ['H:D9', 'a8'], text: 'Orange wire: Arduino pin 9 to column 8.' },
    { part: 'R1', holes: ['c8', 'c12'], text: '220 ohm resistor: column 8 to column 12.' },
    { part: 'LED1', holes: ['d12', 'd13'], text: 'Red LED: long leg (+) in column 12, short leg in column 13.' },
    { part: 'W6', holes: ['e13', 'tn13'], text: 'Green wire: column 13 to the top - rail. Now run a blink program.' }] },
  two: { name: 'Project 3: two LEDs on pins 9 and 10', steps: [
    { part: 'W3', holes: ['H:GND', 'tn1'], text: 'Black wire: Arduino GND to the top - rail.' },
    { part: 'W5', holes: ['H:D9', 'a8'], text: 'Orange wire: Arduino pin 9 to column 8.' },
    { part: 'R1', holes: ['c8', 'c12'], text: 'First 220 ohm resistor: column 8 to column 12.' },
    { part: 'LED1', holes: ['d12', 'd13'], text: 'Red LED: long leg (+) in column 12, short leg in column 13.' },
    { part: 'W6', holes: ['e13', 'tn13'], text: 'Green wire: column 13 to the top - rail.' },
    { part: 'W7', holes: ['H:D10', 'a18'], text: 'Blue wire: Arduino pin 10 to column 18.' },
    { part: 'R2', holes: ['c18', 'c22'], text: 'Second 220 ohm resistor: column 18 to column 22.' },
    { part: 'LED2', holes: ['d22', 'd23'], text: 'Green LED: long leg (+) in column 22, short leg in column 23.' },
    { part: 'W4', holes: ['e23', 'tn23'], text: 'Black wire: column 23 to the top - rail.' }] },
  button: { name: 'Project 5: push button on pin 2', steps: [
    { part: 'W1', holes: ['H:5V', 'tp1'], text: 'Red wire: Arduino 5V to the top + rail.' },
    { part: 'W3', holes: ['H:GND', 'tn1'], text: 'Black wire: Arduino GND to the top - rail.' },
    { part: 'BTN1', holes: ['c8', 'c10'], text: 'Push button: column 8 to column 10.' },
    { part: 'W5', holes: ['tp8', 'a8'], text: 'Orange wire: top + rail to column 8 (5 V to one side of the button).' },
    { part: 'W7', holes: ['H:D2', 'a10'], text: 'Blue wire: Arduino pin 2 to column 10. Pin 2 is floating until the next step.' },
    { part: 'R4', holes: ['d10', 'd14'], text: '10k resistor: column 10 to column 14 (the pull-down).' },
    { part: 'W6', holes: ['e14', 'tn14'], text: 'Green wire: column 14 to the top - rail. Tap the button: pin 2 goes HIGH.' }] },
  ldr: { name: 'Project 6: light sensor on A0', steps: [
    { part: 'W1', holes: ['H:5V', 'tp1'], text: 'Red wire: Arduino 5V to the top + rail.' },
    { part: 'W3', holes: ['H:GND', 'tn1'], text: 'Black wire: Arduino GND to the top - rail.' },
    { part: 'LDR1', holes: ['c8', 'c10'], text: 'Light sensor: column 8 to column 10.' },
    { part: 'W5', holes: ['tp8', 'a8'], text: 'Orange wire: top + rail to column 8.' },
    { part: 'W7', holes: ['H:A0', 'a10'], text: 'Blue wire: Arduino A0 to column 10 (the middle of the voltage divider).' },
    { part: 'R4', holes: ['d10', 'd14'], text: '10k resistor: column 10 to column 14.' },
    { part: 'W6', holes: ['e14', 'tn14'], text: 'Green wire: column 14 to the top - rail. Move the light slider and watch A0.' }] },
  knob: { name: 'Project 7: knob (potentiometer) on A0', steps: [
    { part: 'W1', holes: ['H:5V', 'tp1'], text: 'Red wire: Arduino 5V to the top + rail.' },
    { part: 'W3', holes: ['H:GND', 'tn1'], text: 'Black wire: Arduino GND to the top - rail.' },
    { part: 'POT1', holes: ['c8', 'c10'], text: 'Knob: its three legs go in columns 8, 9 and 10.' },
    { part: 'W5', holes: ['tp8', 'a8'], text: 'Orange wire: top + rail to column 8 (one outer leg to 5 V).' },
    { part: 'W6', holes: ['e10', 'tn10'], text: 'Green wire: column 10 to the top - rail (other outer leg to GND).' },
    { part: 'W7', holes: ['H:A0', 'a9'], text: 'Blue wire: Arduino A0 to column 9 (the middle leg). Tap the knob to turn it.' }] },
  buzzer: { name: 'Project 8: buzzer on pin 9', steps: [
    { part: 'W3', holes: ['H:GND', 'tn1'], text: 'Black wire: Arduino GND to the top - rail.' },
    { part: 'BUZ1', holes: ['c8', 'c10'], text: 'Buzzer: + leg in column 8, other leg in column 10.' },
    { part: 'W5', holes: ['H:D9', 'a8'], text: 'Orange wire: Arduino pin 9 to column 8.' },
    { part: 'W6', holes: ['e10', 'tn10'], text: 'Green wire: column 10 to the top - rail. Run a blink program: it beeps.' }] },
  tmp36: { name: 'Project 9: temperature sensor (TMP36) on A1', steps: [
    { part: 'W1', holes: ['H:5V', 'tp1'], text: 'Red wire: Arduino 5V to the top + rail.' },
    { part: 'W3', holes: ['H:GND', 'tn1'], text: 'Black wire: Arduino GND to the top - rail.' },
    { part: 'TMP1', holes: ['c8', 'c10'], text: 'TMP36, flat face toward you: +Vs in column 8, Vout in column 9, GND in column 10.' },
    { part: 'W5', holes: ['tp8', 'a8'], text: 'Orange wire: top + rail to column 8 (+Vs to 5 V).' },
    { part: 'W6', holes: ['e10', 'tn10'], text: 'Green wire: column 10 to the top - rail (GND).' },
    { part: 'W7', holes: ['H:A1', 'a9'], text: 'Blue wire: Arduino A1 to column 9 (Vout). Tap the sensor to warm it and watch A1.' }] },
  servo: { name: 'Project 10: servo on pin 9', steps: [
    { part: 'W1', holes: ['H:5V', 'tp1'], text: 'Red wire: Arduino 5V to the top + rail.' },
    { part: 'W3', holes: ['H:GND', 'tn1'], text: 'Black wire: Arduino GND to the top - rail.' },
    { part: 'SRV1', holes: ['c8', 'c10'], text: 'Servo plug: brown (GND) in column 8, red (5V) in column 9, orange (signal) in column 10.' },
    { part: 'W6', holes: ['e8', 'tn8'], text: 'Green wire: column 8 to the top - rail (brown to GND).' },
    { part: 'W5', holes: ['tp9', 'a9'], text: 'Orange wire: top + rail to column 9 (red to 5 V).' },
    { part: 'W7', holes: ['H:D9', 'a10'], text: 'Blue wire: Arduino pin 9 to column 10 (signal). Run a sweep program with the Servo library.' }] },
  cap: { name: 'Project 4: charge a capacitor', steps: [
    { part: 'W1', holes: ['H:5V', 'tp1'], text: 'Red wire: Arduino 5V to the top + rail.' },
    { part: 'W3', holes: ['H:GND', 'tn1'], text: 'Black wire: Arduino GND to the top - rail.' },
    { part: 'W5', holes: ['tp8', 'a8'], text: 'Orange wire: top + rail down to column 8.' },
    { part: 'R3', holes: ['c8', 'c12'], text: '1k resistor: column 8 to column 12.' },
    { part: 'C1', holes: ['d12', 'd14'], text: 'Capacitor: column 12 to column 14.' },
    { part: 'W6', holes: ['e14', 'tn14'], text: 'Green wire: column 14 to the top - rail. The capacitor charges.' }] },
};
const key = (x: number, z: number) => `${x.toFixed(1)},${z.toFixed(1)}`;

// Every hole: id -> position, and position -> id.
const HOLES = new Map<string, XZ>(), AT = new Map<string, string>();
for (const r of ROWS) for (let c = 1; c <= COLS; c++) { const p = { x: c - (COLS + 1) / 2, z: ROW_Z[r] }; HOLES.set(r + c, p); AT.set(key(p.x, p.z), r + c); }
for (const h of HEADER) { const p = { x: HEADER_X, z: HEADER_Z[h] }; HOLES.set('H:' + h, p); AT.set(key(p.x, p.z), 'H:' + h); }

function label(text: string, color = '#1f2937', size = 64) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128;
  const g = c.getContext('2d')!; g.font = `bold ${size}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = color; g.fillText(text, 128, 64);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false }));
  s.scale.set(2, 1, 1); return s;
}
const mat = (color: number, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.05, ...extra });
const cyl = <M extends THREE.Material>(r: number, h: number, m: M) => new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 16), m);
const METAL = mat(0xb8bcc4, { metalness: 0.8, roughness: 0.3 });

// Part shapes are built along local +x from leg 0 (x = 0) to leg 1 (x = span).
function legs(g: THREE.Group, span: number, h = 0.9) {
  for (const x of [0, span]) { const l = cyl(0.06, h, METAL); l.position.set(x, h / 2, 0); g.add(l); }
  const top = cyl(0.06, span, METAL); top.rotation.z = Math.PI / 2; top.position.set(span / 2, h, 0); g.add(top);
}
const BAND: Record<number, number> = { 0: 0x111111, 1: 0x7a4a1c, 2: 0xd62828, 3: 0xf77f00, 4: 0xfcbf49 };
function bandsFor(ohms: number) { const s = String(ohms), d = s.length - 2; return [+s[0], +s[1], d]; }

function makePart(p: BenchPart) {
  const g = new THREE.Group();
  if (p.kind === 'resistor') {
    legs(g, p.span, 0.8);
    const body = cyl(0.3, 2.2, mat(0xd9c39a)); body.rotation.z = Math.PI / 2; body.position.set(p.span / 2, 0.8, 0); g.add(body);
    bandsFor(p.ohms).forEach((b, i) => { const m = cyl(0.31, 0.16, mat(BAND[b])); m.rotation.z = Math.PI / 2; m.position.set(p.span / 2 - 0.7 + i * 0.45, 0.8, 0); g.add(m); });
    const gold = cyl(0.31, 0.16, mat(0xd4af37, { metalness: 0.7 })); gold.rotation.z = Math.PI / 2; gold.position.set(p.span / 2 + 0.8, 0.8, 0); g.add(gold);
    const t = label(p.ohms >= 1000 ? p.ohms / 1000 + 'k' : String(p.ohms)); t.position.set(p.span / 2, 1.7, 0); g.add(t);
  } else if (p.kind === 'capacitor') {
    legs(g, p.span, 0.7);
    const can = cyl(0.6, 1.5, mat(0x2a4d9c)); can.position.set(p.span / 2, 1.45, 0); g.add(can);
    const top = cyl(0.61, 0.08, mat(0xc0c6d0, { emissive: 0x3a7bd5, emissiveIntensity: 0 })); top.position.set(p.span / 2, 2.22, 0); g.add(top); p.glow = top.material;
    const t = label('1000uF', '#1e3a8a', 52); t.position.set(p.span / 2, 2.9, 0); g.add(t);
  } else if (p.kind === 'button') {
    legs(g, p.span, 0.5);
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.7, 1.8), mat(0x1f2937)); body.position.set(p.span / 2, 0.75, 0); g.add(body);
    const capMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, emissive: 0x2563eb, emissiveIntensity: 0.05, roughness: 0.4 });
    const cap = cyl(0.62, 0.5, capMat); cap.position.set(p.span / 2, 1.3, 0); g.add(cap); p.cap = cap; p.capMat = capMat;
    const t = label('BUTTON', '#1e3a8a', 44); t.scale.set(3, 1.5, 1); t.position.set(p.span / 2, 2.4, 0); g.add(t);
  } else if (p.kind === 'pot') {
    legs(g, p.span, 0.5);
    const midLeg = cyl(0.06, 0.5, METAL); midLeg.position.set(p.span / 2, 0.25, 0); g.add(midLeg);
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.8, 2.2), mat(0x2f6fb5)); body.position.set(p.span / 2, 0.9, 0); g.add(body);
    const dial = cyl(0.8, 0.5, mat(0xe9e9e4)); dial.position.set(p.span / 2, 1.5, 0); g.add(dial);
    const mark = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, 0.75), mat(0x374151)); mark.position.set(0, 0.28, -0.35);
    const turn = new THREE.Group(); turn.position.set(p.span / 2, 1.5, 0); turn.add(mark); g.add(turn); p.turn = turn;
    const t = label('KNOB', '#1e3a8a', 44); t.scale.set(3, 1.5, 1); t.position.set(p.span / 2, 2.7, 0); g.add(t);
  } else if (p.kind === 'buzzer') {
    legs(g, p.span, 0.6);
    const bm = new THREE.MeshStandardMaterial({ color: 0x111827, emissive: 0xf59e0b, emissiveIntensity: 0, roughness: 0.5 });
    const body = cyl(1.05, 0.9, bm); body.position.set(p.span / 2, 1.05, 0); g.add(body); p.buzzMat = bm;
    const hole = cyl(0.22, 0.92, mat(0x000000)); hole.position.set(p.span / 2, 1.06, 0); g.add(hole);
    const plus = label('+', '#b91c1c', 80); plus.scale.set(1, 0.5, 1); plus.position.set(0, 1.9, 0); g.add(plus);
    const t = label('BUZZER', '#1e3a8a', 44); t.scale.set(3, 1.5, 1); t.position.set(p.span / 2, 2.6, 0); g.add(t);
  } else if (p.kind === 'ldr') {
    legs(g, p.span, 0.9);
    const disc = cyl(0.75, 0.3, mat(0xd97706)); disc.position.set(p.span / 2, 1.2, 0); g.add(disc);
    const face = cyl(0.6, 0.31, new THREE.MeshStandardMaterial({ color: 0xfde68a, emissive: 0xfde68a, emissiveIntensity: 0.1 })); face.position.set(p.span / 2, 1.21, 0); g.add(face); p.face = face.material;
    for (const dz of [-0.3, 0, 0.3]) { const z = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.02, 0.08), mat(0x7c2d12)); z.position.set(p.span / 2, 1.38, dz); g.add(z); }
    const t = label('LIGHT', '#92400e', 44); t.scale.set(3, 1.5, 1); t.position.set(p.span / 2, 2.4, 0); g.add(t);
  } else if (p.kind === 'tmp36') {
    // TO-92: flat face toward the student. Legs left to right: +Vs, Vout (middle), GND.
    legs(g, p.span, 0.7);
    const midLeg = cyl(0.06, 0.7, METAL); midLeg.position.set(p.span / 2, 0.35, 0); g.add(midLeg);
    const tm = new THREE.MeshStandardMaterial({ color: 0x1f2937, emissive: 0x3b82f6, emissiveIntensity: 0.15, roughness: 0.45 });
    const half = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 1.5, 24, 1, false, -Math.PI / 2, Math.PI), tm); half.position.set(p.span / 2, 1.45, 0); g.add(half);
    const face = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.5, 0.02), tm); face.position.set(p.span / 2, 1.45, 0); g.add(face);
    p.tempMat = tm;
    const t = label('TMP36', '#1e3a8a', 44); t.scale.set(3, 1.5, 1); t.position.set(p.span / 2, 2.8, 0); g.add(t);
  } else if (p.kind === 'servo') {
    // The three-pin plug sits in the breadboard (brown GND, red 5V in the middle, orange signal); the motor rests behind it.
    legs(g, p.span, 0.5);
    const midLeg = cyl(0.06, 0.5, METAL); midLeg.position.set(p.span / 2, 0.25, 0); g.add(midLeg);
    const plug = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.6, 0.8), mat(0x111111)); plug.position.set(p.span / 2, 0.75, 0); g.add(plug);
    [0x6b3e1f, 0xd62828, 0xf77f00].forEach((c, i) => { const w = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 2.4), mat(c)); w.position.set(i * p.span / 2, 0.9, 1.5); g.add(w); });
    const body = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.8, 1.6), mat(0x1d4ed8)); body.position.set(p.span / 2, 1.4, 3.6); g.add(body);
    const ears = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.25, 1.6), mat(0x1d4ed8)); ears.position.set(p.span / 2, 2.1, 3.6); g.add(ears);
    const horn = new THREE.Group(); horn.position.set(p.span / 2 + 0.7, 2.95, 3.6); g.add(horn);
    const shaft = cyl(0.3, 0.3, mat(0xf3f4f6)); horn.add(shaft);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.16, 2.6), mat(0xf3f4f6)); arm.position.set(0, 0.2, -1.0); horn.add(arm);
    p.horn = horn;
    const t = label('SERVO', '#1e3a8a', 44); t.scale.set(3, 1.5, 1); t.position.set(p.span / 2, 4.6, 3.6); g.add(t);
  } else if (p.kind === 'led') {
    legs(g, p.span, 0.9);
    const lens = new THREE.MeshStandardMaterial({ color: p.color, emissive: p.color, emissiveIntensity: 0.05, transparent: true, opacity: 0.85, roughness: 0.2 });
    const base = cyl(0.42, 0.55, lens); base.position.set(p.span / 2, 1.2, 0); g.add(base);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), lens); dome.position.set(p.span / 2, 1.47, 0); g.add(dome);
    const glow = new THREE.PointLight(p.color, 0, 8); glow.position.set(p.span / 2, 1.6, 0); g.add(glow);
    const plus = label('+', '#b91c1c', 80); plus.scale.set(1, 0.5, 1); plus.position.set(0, 2.1, 0); g.add(plus);
    p.lens = lens; p.light = glow;
  }
  return g;
}

export function startBench(canvas: HTMLCanvasElement, { getSources = () => ({ sources: { 'H:5V': 5, 'H:GND': 0 }, duty: {} }), getLight = () => 80, onStatus = () => {}, onGuide = () => {} }: BenchOptions = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xeef2f7);
  const camera = new THREE.PerspectiveCamera(42, 2, 0.1, 400);
  const view = { yaw: 0, pitch: 0.95, r: 44, user: false, target: new THREE.Vector3(-2, 0, 4.2) };
  // Fit the whole bench (Arduino on the left, wires on the right) unless the student has zoomed.
  const fitR = () => { const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)); return Math.max(36, 23.5 / (t * camera.aspect) + 5, 17 / t); };
  const placeCamera = () => {
    const { yaw, pitch, r, target } = view;
    camera.position.set(target.x + r * Math.sin(yaw) * Math.cos(pitch), target.y + r * Math.sin(pitch), target.z + r * Math.cos(yaw) * Math.cos(pitch));
    camera.lookAt(target);
  };
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8899aa, 1.6));
  const sun = new THREE.DirectionalLight(0xffffff, 1.4); sun.position.set(10, 30, 15); scene.add(sun);

  // Table, tray, breadboard and Arduino header.
  const table = new THREE.Mesh(new THREE.BoxGeometry(70, 0.4, 44), mat(0xc8a678)); table.position.set(0, -0.8, 3); scene.add(table);
  const tray = new THREE.Mesh(new THREE.BoxGeometry(44, 0.1, 8.4), mat(0xdfe5ec)); tray.position.set(5, TRAY_Y - 0.05, 14.2); scene.add(tray);
  const trayLabel = label('Parts tray', '#475569', 48); trayLabel.scale.set(4, 2, 1); trayLabel.position.set(-12.5, 0.6, 18.9); scene.add(trayLabel);
  const board = new THREE.Mesh(new THREE.BoxGeometry(COLS + 2, 0.6, 19), mat(0xf8f8f4)); board.position.set(0, -0.3, 0); scene.add(board);
  const groove = new THREE.Mesh(new THREE.BoxGeometry(COLS + 2, 0.02, 0.6), mat(0xd6d6d0)); groove.position.set(0, 0.01, 0); scene.add(groove);
  for (const [z, c] of [[-8.6, 0xd62828], [-6.4, 0x1d4ed8], [6.4, 0xd62828], [8.6, 0x1d4ed8]]) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(COLS, 0.02, 0.08), mat(c)); s.position.set(0, 0.02, z); scene.add(s);
  }
  for (const [z, t, c] of [[-8, '+', '#d62828'], [-7, '-', '#1d4ed8'], [7, '+', '#d62828'], [8, '-', '#1d4ed8']] as [number, string, string][]) { const l = label(t, c, 90); l.scale.set(1.2, 0.6, 1); l.position.set(-(COLS + 3) / 2, 0.4, z); scene.add(l); }
  for (const c of [1, 5, 10, 15, 20, 25, 30]) { const l = label(String(c), '#64748b', 56); l.scale.set(1.2, 0.6, 1); l.position.set(c - (COLS + 1) / 2, 0.4, -9.4); scene.add(l); }
  for (const r of 'abcdefghij') { const l = label(r, '#64748b', 56); l.scale.set(1, 0.5, 1); l.position.set((COLS + 3) / 2, 0.4, ROW_Z[r]); scene.add(l); }
  const uno = new THREE.Mesh(new THREE.BoxGeometry(6, 0.6, 27), mat(0x0f7c8c)); uno.position.set(HEADER_X - 1.5, -0.3, 5); scene.add(uno);
  const unoLabel = label('Arduino', '#ffffff', 46); unoLabel.scale.set(4, 2, 1); unoLabel.position.set(HEADER_X - 2, 0.4, -7.7); scene.add(unoLabel);
  const hdr = new THREE.Mesh(new THREE.BoxGeometry(1, 0.5, 24), mat(0x1f2937)); hdr.position.set(HEADER_X, 0.25, 5); scene.add(hdr);
  for (const h of HEADER) { const l = label(h, '#ffffff', 58); l.scale.set(2, 1, 1); l.position.set(HEADER_X - 2.4, 0.5, HEADER_Z[h]); scene.add(l); }

  const holeGeo = new THREE.BoxGeometry(0.34, 0.04, 0.34), holeMesh = new THREE.InstancedMesh(holeGeo, mat(0x333333), HOLES.size);
  let n = 0; const m4 = new THREE.Matrix4();
  for (const [id, p] of HOLES) { m4.makeTranslation(p.x, id.startsWith('H:') ? 0.51 : 0.01, p.z); holeMesh.setMatrixAt(n++, m4); }
  scene.add(holeMesh);
  const holeY = (id: Hole | undefined) => (id && id.startsWith('H:') ? 0.5 : 0);

  // Parts in the tray.
  const parts: BenchPart[] = [];
  // Most parts have two legs. The knob, the TMP36 and the servo have three: legs[0] and legs[1] are the outer legs, legs[2] the middle one.
  const blank = (p: { kind: string }): Hole[] => (THREE_LEGS.includes(p.kind) ? [null, null, null] : [null, null]);
  const add = (p: PartSeed) => { p.legs = blank(p); p.axis = 'x'; p.span = p.span || 1; parts.push(p as unknown as BenchPart); return p; };
  add({ id: 'R1', kind: 'resistor', ohms: 220, span: 4, home: { x: -15, z: 13 } });
  add({ id: 'R2', kind: 'resistor', ohms: 220, span: 4, home: { x: -9, z: 13 } });
  add({ id: 'R3', kind: 'resistor', ohms: 1000, span: 4, home: { x: -3, z: 13 } });
  add({ id: 'LED1', kind: 'led', color: 0xff2a2a, span: 1, home: { x: 3, z: 13 } });
  add({ id: 'LED2', kind: 'led', color: 0x22dd55, span: 1, home: { x: 6, z: 13 } });
  add({ id: 'C1', kind: 'capacitor', farads: 0.001, span: 2, home: { x: 9, z: 13 } });
  add({ id: 'R4', kind: 'resistor', ohms: 10000, span: 4, home: { x: -15, z: 16.4 } });
  add({ id: 'BTN1', kind: 'button', span: 2, pressed: false, home: { x: -8, z: 16.4 } });
  add({ id: 'LDR1', kind: 'ldr', span: 2, home: { x: -2, z: 16.4 } });
  add({ id: 'POT1', kind: 'pot', ohms: 10000, knob: 50, span: 2, home: { x: 3.5, z: 16.4 } });
  add({ id: 'BUZ1', kind: 'buzzer', span: 2, home: { x: 8.5, z: 16.4 } });
  add({ id: 'TMP1', kind: 'tmp36', span: 2, home: { x: 13, z: 16.4 } });
  add({ id: 'SRV1', kind: 'servo', span: 2, home: { x: 21, z: 10.6 } });
  const WIRE_COLORS = [0xd62828, 0xd62828, 0x111827, 0x111827, 0xf59e0b, 0x16a34a, 0x2563eb, 0xf8fafc];
  WIRE_COLORS.forEach((c, i) => add({ id: 'W' + (i + 1), kind: 'wire', color: c, ends: [{ x: 12.5 + i * 0.8, z: 11 }, { x: 12.5 + i * 0.8, z: 15 }] }));

  for (const p of parts) {
    if (p.kind === 'wire') {
      p.endHome = p.ends.map(e => ({ ...e }));
      p.endObj = p.ends.map(() => { const pin = cyl(0.13, 0.9, mat(p.color)); scene.add(pin); return pin; });
      p.tubeMat = mat(p.color, { roughness: 0.5 });
      p.ends.forEach(e => { e.y = TRAY_Y; });
    } else {
      p.obj = makePart(p); scene.add(p.obj);
      p.pos = { ...p.home, y: TRAY_Y };
      if (p.kind === 'tmp36') p.temp = 20;
      if (p.kind === 'servo') { p.angle = null; p.angles = []; }
    }
  }

  function drawPart(p: BenchPart) {
    if (p.kind === 'wire') {
      p.ends.forEach((e, i) => p.endObj[i].position.set(e.x, e.y + 0.45, e.z));
      const a = new THREE.Vector3(p.ends[0].x, p.ends[0].y + 0.9, p.ends[0].z), b = new THREE.Vector3(p.ends[1].x, p.ends[1].y + 0.9, p.ends[1].z);
      const mid = a.clone().add(b).multiplyScalar(0.5); mid.y += 1 + a.distanceTo(b) * 0.12;
      const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
      if (p.tube) { scene.remove(p.tube); p.tube.geometry.dispose(); }
      p.tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.11, 8, false), p.tubeMat); p.tube.visible = !p.hidden; scene.add(p.tube);
    } else {
      p.obj.position.set(p.pos.x, p.pos.y, p.pos.z);
      p.obj.rotation.y = p.axis === 'z' ? -Math.PI / 2 : 0;
    }
  }
  parts.forEach(drawPart);

  // Where a part's legs land: leg 0 at (x, z), leg 1 one span further along its axis.
  const legPos = (p: BenchPart, x: number, z: number) => [{ x, z }, p.axis === 'x' ? { x: x + p.span, z } : { x, z: z + p.span }];
  const centerOf = (p: BenchPart) => { const [a, b] = legPos(p, p.pos.x, p.pos.z); return { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }; };
  // The nearest hole, with a little "stickiness": the hole chosen last time is kept until another one is clearly
  // closer. Without it a hand resting between two holes made the green marks flip from one to the other.
  let stickyHole: string | null = null; const STICK = 0.3;
  const nearestHole = (x: number, z: number) => {
    let best: string | null = null, bd = SNAP;
    for (const [id, h] of HOLES) { const d = Math.hypot(h.x - x, h.z - z); if (d < bd) { bd = d; best = id; } }
    if (best && stickyHole && stickyHole !== best) { const h = HOLES.get(stickyHole)!, d = h ? Math.hypot(h.x - x, h.z - z) : Infinity; if (d < SNAP && d - bd < STICK) return stickyHole; }
    stickyHole = best; return best;
  };
  const used = (except: { part?: BenchPart; end?: number } | null) => {
    const s = new Set<string>();
    for (const p of parts) {
      if (p.kind === 'wire') p.legs.forEach((l, i) => { if (l && !(except && except.part === p && except.end === i)) s.add(l); });
      else if (p !== (except && except.part)) p.legs.forEach(l => l && s.add(l));
    }
    return s;
  };

  // ---- Grab, move, drop ----
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), hit = new THREE.Vector3();
  const cursor = new THREE.Mesh(new THREE.RingGeometry(0.35, 0.6, 32), new THREE.MeshBasicMaterial({ color: 0x16a34a, side: THREE.DoubleSide, depthTest: false, transparent: true, opacity: 0.9 }));
  cursor.rotation.x = -Math.PI / 2; cursor.renderOrder = 10; cursor.visible = false; scene.add(cursor);
  let held: Held | null = null, hover: Held | null = null, note = '';
  // Helpers you can see: a yellow disc under the part the ring would pick up, cyan posts on the holes for the
  // current step, a bouncing arrow over the part to fetch, and green or red squares where a held part will land.
  const flat = (geo: THREE.BufferGeometry, color: number, opacity = 0.85) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthTest: false, side: THREE.DoubleSide })); m.renderOrder = 9; m.visible = false; scene.add(m); return m; };
  const halo = flat(new THREE.CircleGeometry(1.5, 32), 0xfacc15, 0.45); halo.rotation.x = -Math.PI / 2;
  const tgt = [0, 1].map(() => flat(new THREE.CylinderGeometry(0.34, 0.34, 1.6, 16), 0x06b6d4, 0.75));
  const land = [0, 1].map(() => flat(new THREE.BoxGeometry(0.8, 0.08, 0.8), 0x16a34a, 0.9));
  const arrow = flat(new THREE.ConeGeometry(0.7, 1.6, 16), 0xf59e0b, 0.95); arrow.rotation.x = Math.PI;
  let projId = 'free', steps: Step[] = [], stepIdx = 0, guideKey = '';
  const byId = (id: string) => parts.find(q => q.id === id);
  const sameNets = (legs: Hole[], holes: string[], ordered: boolean) => { if (!legs[0] || !legs[1]) return false; const n = (legs as string[]).map(netOfHole), t = holes.map(netOfHole); return (n[0] === t[0] && n[1] === t[1]) || (!ordered && n[0] === t[1] && n[1] === t[0]); };
  const stepDone = (st: Step) => { const p = byId(st.part)!; return sameNets(p.legs, st.holes, ['led', 'tmp36', 'servo'].includes(p.kind)); };
  const cur = () => (stepIdx < steps.length ? steps[stepIdx] : null);
  const spot = (p: BenchPart, end?: number) => (p.kind === 'wire' ? p.ends[end || 0] : centerOf(p));
  function updateGuide() {
    let i = 0; while (i < steps.length && stepDone(steps[i])) i++;
    stepIdx = i;
    const st = cur();
    tgt.forEach((m, k) => { m.visible = !!st; if (st) { const q = HOLES.get(st.holes[k])!; m.position.set(q.x, holeY(st.holes[k]) + 0.8, q.z); } });
    const p = st && byId(st.part), waiting = p && !held && !(p.legs[0] || p.legs[1]);
    arrow.visible = !!waiting; if (waiting) { const c = spot(p, 0); arrow.userData.at = { x: c.x, z: c.z }; }
    const k = projId + ':' + i + ':' + steps.map(stepDone).join('');
    if (k !== guideKey) { guideKey = k; onGuide(guideState()); }
  }
  const guideState = (): GuideState => ({ id: projId, name: PROJECTS[projId].name, step: stepIdx, total: steps.length, done: steps.length > 0 && stepIdx >= steps.length, steps: steps.map((st, i) => ({ text: st.text, done: stepDone(st), now: i === stepIdx })) });
  function showLanding() {
    const L = held ? landing(held) : null;
    land.forEach((m, k) => { const id = L && L.holes[k]; m.visible = !!id; if (id) { const q = HOLES.get(id)!; m.position.set(q.x, holeY(id) + 0.06, q.z); m.material.color.set(L.ok ? 0x16a34a : 0xdc2626); } });
  }
  function showHover() {
    halo.visible = !held && !!hover;
    if (halo.visible) { const c = spot(hover!.part, hover!.end); halo.position.set(c.x, (hover!.part.kind === 'wire' ? (c as XYZ).y : hover!.part.pos.y) + 0.1, c.z); }
  }

  function toTable(u: number, v: number) {
    ndc.set(u * 2 - 1, -(v * 2 - 1)); ray.setFromCamera(ndc, camera);
    return ray.ray.intersectPlane(plane, hit) ? { x: hit.x, z: hit.z } : null;
  }
  function pick(pt: XZ, reach = PICK_MOUSE) {
    let best = null as Held | null, bd = reach;
    const st = cur();
    for (const p of parts) {
      if (p.hidden) continue;
      const want = st && st.part === p.id ? 0.6 : 1;   // the part for the current step is easier to catch
      if (p.kind === 'wire') p.ends.forEach((e, i) => { const d = Math.hypot(e.x - pt.x, e.z - pt.z) * 0.8 * want; if (d < bd) { bd = d; best = { part: p, end: i } as Held; } });
      else { const c = centerOf(p); const d = Math.hypot(c.x - pt.x, c.z - pt.z) * want; if (d < bd) { bd = d; best = { part: p } as Held; } }
    }
    return best;
  }
  function grab(pt: XZ, reach?: number) {
    stickyHole = null;
    const h = pick(pt, reach); if (!h) return false;
    const p = h.part;
    if (p.kind === 'wire') { h.prev = { ...p.ends[h.end], hole: p.legs[h.end] } as HeldPrev; p.legs[h.end] = null; p.ends[h.end].y = HOLD_Y; }
    else { const c = centerOf(p); h.offset = { x: c.x - pt.x, z: c.z - pt.z }; h.prev = { pos: { ...p.pos }, legs: [...p.legs], axis: p.axis } as HeldPrev; p.legs = blank(p); p.pos.y = HOLD_Y; }
    held = h; drawPart(p); evaluateNow(); showHover(); showLanding(); return true;
  }
  function moveHeld(pt: XZ) {
    const p = held!.part;
    if (p.kind === 'wire') { Object.assign(p.ends[held!.end], { x: pt.x, z: pt.z }); }
    else {
      const cx = pt.x + held!.offset.x, cz = pt.z + held!.offset.z;
      p.pos.x = p.axis === 'x' ? cx - p.span / 2 : cx; p.pos.z = p.axis === 'z' ? cz - p.span / 2 : cz;
    }
    drawPart(p); showLanding();
  }
  // The knob's middle leg sits in the hole half way between its outer legs. Returns null when there is no hole there.
  function withMid(p: BenchPart, holes: string[]): string[] | null {
    if (!THREE_LEGS.includes(p.kind)) return [holes[0], holes[1]];
    const A = HOLES.get(holes[0])!, B = HOLES.get(holes[1])!, m = AT.get(key((A.x + B.x) / 2, (A.z + B.z) / 2));
    return m ? [holes[0], holes[1], m] : null;
  }
  const setKnob = (p: BenchPart, v: number) => { p.knob = clamp(v, 0, 100); p.turn.rotation.y = -(p.knob - 50) / 50 * 2.3; };
  const setTemp = (p: BenchPart, c: number) => { p.temp = clamp(c, -40, 125); const k = clamp((p.temp - 15) / 30, 0, 1); p.tempMat.emissive.setRGB(0.25 + 0.75 * k, 0.3 * (1 - k), 1 - k); p.tempMat.emissiveIntensity = 0.15 + 0.45 * k; };
  // Where the held part would go if it were let go right now. Used for the green and red squares and for the drop itself.
  function landing(h: Held): Landing {
    const p = h.part, taken = used(h), st = cur(), head = (id: string) => id && id.startsWith('H:');
    if (p.kind === 'wire') {
      const e = p.ends[h.end], other = p.legs[1 - h.end];
      if (st && st.part === p.id) {
        let best: string | null = null, bd = MAGNET;
        for (const id of st.holes) {
          if (taken.has(id) || (other && netOfHole(other) === netOfHole(id))) continue;
          const q = HOLES.get(id)!, d = Math.hypot(q.x - e.x, q.z - e.z); if (d < bd) { bd = d; best = id; }
        }
        if (best) return { ok: true, holes: [best] };
      }
      const id = nearestHole(e.x, e.z);
      if (id && !taken.has(id)) return { ok: true, holes: [id] };
      return { ok: false, holes: id ? [id] : [], tray: (e.z > 9.6 && e.z < 18.6), used: !!id };
    }
    if (st && st.part === p.id) {
      const A = HOLES.get(st.holes[0])!, B = HOLES.get(st.holes[1])!, c = centerOf(p);
      if (Math.hypot(c.x - (A.x + B.x) / 2, c.z - (A.z + B.z) / 2) < MAGNET && !taken.has(st.holes[0]) && !taken.has(st.holes[1]))
        { const hs3 = withMid(p, st.holes); if (hs3 && !(hs3[2] && taken.has(hs3[2]))) return { ok: true, holes: hs3, axis: Math.abs(A.z - B.z) < 0.01 ? 'x' : 'z', pos: { x: A.x, z: A.z } }; }
    }
    const a = nearestHole(p.pos.x, p.pos.z);
    const b = a && AT.get(key(...((): [number, number] => { const [, l1] = legPos(p, HOLES.get(a)!.x, HOLES.get(a)!.z); return [l1.x, l1.z]; })()));
    if (a && b && !taken.has(a) && !taken.has(b) && !head(a) && !head(b)) { const hs3 = withMid(p, [a, b]); if (hs3 && !(hs3[2] && taken.has(hs3[2]))) return { ok: true, holes: hs3, axis: p.axis, pos: { ...HOLES.get(a)! } }; }
    return { ok: false, holes: [a, b].filter(Boolean) as string[], tray: (p.pos.z > 9.6 && p.pos.z < 18.6) && !a, used: !!a };
  }
  function drop() {
    const h = held; if (!h) return;
    const p = h.part, L = landing(h); held = null;
    if (p.kind === 'wire') {
      const e = p.ends[h.end];
      if (L.ok) { const id = L.holes[0], q = HOLES.get(id)!; Object.assign(e, { x: q.x, z: q.z, y: holeY(id) }); p.legs[h.end] = id; note = ''; }
      else if (L.tray) { e.y = TRAY_Y; note = ''; }   // back in the tray
      else { Object.assign(e, { x: h.prev.x, z: h.prev.z, y: h.prev.y }); p.legs[h.end] = h.prev.hole; note = L.used ? 'That hole is already used. Pick another.' : 'Drop the wire end into a hole.'; }
    } else {
      if (L.ok) {
        // A button that is put back in the holes it came from was tapped, not moved: press or release it.
        if (p.kind === 'pot' && h.prev.legs[0] && h.prev.legs[0] === L.holes[0] && h.prev.legs[1] === L.holes[1]) setKnob(p, p.knob >= 100 ? 0 : p.knob + 25);   // tapped: turn it a quarter
        if (p.kind === 'tmp36' && h.prev.legs[0] && h.prev.legs[0] === L.holes[0] && h.prev.legs[1] === L.holes[1]) setTemp(p, p.temp >= 40 ? 20 : p.temp + 5);   // tapped: a warm finger
        if (p.kind === 'button' && h.prev.legs[0] && h.prev.legs[0] === L.holes[0] && h.prev.legs[1] === L.holes[1]) { p.pressed = !p.pressed; p.cap.position.y = p.pressed ? 1.12 : 1.3; p.capMat.emissiveIntensity = p.pressed ? 0.9 : 0.05; }
        p.axis = L.axis!; p.pos = { x: L.pos!.x, z: L.pos!.z, y: 0 }; p.legs = [...L.holes]; note = '';
      }
      else if (L.tray) { p.pos.y = TRAY_Y; note = ''; }
      else { p.pos = h.prev.pos; p.legs = h.prev.legs; p.axis = h.prev.axis; note = L.used ? 'Both legs need free holes on the breadboard. Try another spot or turn it.' : 'Put parts on the breadboard, or back in the tray.'; }
    }
    drawPart(p); evaluateNow(); showLanding();
  }
  function turnHeld() {
    if (!held || held.part.kind === 'wire') return;
    const p = held.part, c = centerOf(p);
    p.axis = p.axis === 'x' ? 'z' : 'x';
    p.pos.x = p.axis === 'x' ? c.x - p.span / 2 : c.x; p.pos.z = p.axis === 'z' ? c.z - p.span / 2 : c.z;
    drawPart(p); showLanding();
  }

  // ---- Real physics: ngspice in a worker gives measured volts and milliamps a moment after the quick rules ----
  const real: { key: string; shownFor: string; lines: string[]; values: Real | null; worker: Worker | null; seq: number; failed: boolean; pending: { id: number; key: string; built: Built } | null; state: string } = { key: '', shownFor: '', lines: [], values: null, worker: null, seq: 0, failed: false, pending: null, state: 'idle' };
  function askSpice(plain: Part[], sources: Sources) {
    if (real.failed) return;
    let built: Built; try { built = buildNetlist(plain, sources, PROBES); } catch (e) { return; }
    const key = built.netlist || '';
    if (key === real.key) return;
    real.key = key; real.lines = []; real.values = null;
    if (!key) { real.state = 'idle'; return; }
    try {
      if (!real.worker) {
        real.worker = new Worker(new URL(/* @vite-ignore */ './spice-worker.js', import.meta.url), { type: 'module' });
        real.worker.onmessage = (e) => {
          const p = real.pending; if (!p || e.data.id !== p.id) return; // an older circuit: ignore
          real.pending = null;
          if (!e.data.ok) { real.state = 'error'; console.error(new Error('ngspice: ' + e.data.error)); return; }
          if (p.key !== real.key) return;
          try { real.values = readOp(e.data.result, p.built as NetlistBuilt); real.lines = describe(real.values); real.shownFor = p.key; real.state = 'ready'; lastKey = ''; } catch (err) { console.error(err); }
        };
        real.worker.onerror = (e) => { real.failed = true; real.state = 'off'; console.error(new Error('The circuit physics engine could not start: ' + (e.message || 'worker error'))); };
      }
      const id = ++real.seq; real.pending = { id, key, built }; real.state = 'solving';
      real.worker.postMessage({ id, netlist: key });
    } catch (e) { real.failed = true; real.state = 'off'; console.error(e); }
  }

  // ---- Circuit ----
  let result: EvalResult | null = null, lastKey = '';
  let readings: Record<string, { floating?: boolean; v?: number; high?: boolean; value?: number }> = {};
  // The buzzer's sound. Browsers only allow sound after a click or tap, so it stays silent until then.
  let audio: AudioContext | null = null, osc: OscillatorNode | null = null, soundOn = true;
  function beep(on: boolean) {
    try {
      if (on && soundOn && !osc) {
        audio = audio || new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
        if (audio.state !== 'running') { audio.resume().catch(() => {}); if ((audio.state as string) !== 'running') return; }
        const g = audio.createGain(); g.gain.value = 0.03; g.connect(audio.destination);
        osc = audio.createOscillator(); osc.type = 'square'; osc.frequency.value = 2000; osc.connect(g); osc.start();
      } else if ((!on || !soundOn) && osc) { osc.stop(); osc.disconnect(); osc = null; }
    } catch (e) { osc = null; }
  }
  // Is an input pin held by the circuit? True when it is joined, through any parts, to 5 V, GND or an output pin.
  function holds(plain: Part[], sources: Sources, pin: string, value = false): number | boolean | null {
    const adj = new Map<string, string[]>(), link = (a: string, b: string) => { (adj.get(a) || adj.set(a, []).get(a)!).push(b); (adj.get(b) || adj.set(b, []).get(b)!).push(a); };
    for (const p of plain) if (p.legs[0] && p.legs[1] && p.kind !== 'capacitor') link(netOfHole(p.legs[0]), netOfHole(p.legs[1]));
    const seen = new Set([pin]), q = [pin];
    while (q.length) { const n = q.shift()!; if (n !== pin && n in sources) return value ? sources[n] : true; for (const m of adj.get(n) || []) if (!seen.has(m)) { seen.add(m); q.push(m); } }
    return value ? null : false;
  }
  function evaluateNow() {
    const { sources, duty, pulse = {} } = getSources();
    const light = clamp(+getLight() || 0, 0, 100);
    // For the circuit rules a pressed button is a wire, a released one is a gap, and the light sensor is a resistor.
    const plain = parts.flatMap<PlainPart>(p => {
      const base = { id: p.id, legs: p.legs, ohms: p.ohms, farads: p.farads };
      if (p.kind === 'button') return p.pressed ? [{ ...base, kind: 'wire' }] : [];
      if (p.kind === 'pot') { const k = p.knob / 100; return p.legs[2] ? [{ id: p.id + 'a', kind: 'resistor', legs: [p.legs[0], p.legs[2]], ohms: Math.round(p.ohms * (1 - k)) + 1 }, { id: p.id + 'b', kind: 'resistor', legs: [p.legs[2], p.legs[1]], ohms: Math.round(p.ohms * k) + 1 }] : []; }
      if (p.kind === 'buzzer') return [{ ...base, kind: 'resistor', ohms: 250 }];
      // TMP36 as a divider that puts tmp36Volts(temp) on the middle leg when +Vs is at 5 V and GND at 0 V
      if (p.kind === 'tmp36') { if (!p.legs[2]) return []; const f = clamp(tmp36Volts(p.temp) / 5, 0.01, 0.99); return [{ id: p.id + 'a', kind: 'resistor', legs: [p.legs[0], p.legs[2]], ohms: Math.round(20000 * (1 - f)) }, { id: p.id + 'b', kind: 'resistor', legs: [p.legs[2], p.legs[1]], ohms: Math.round(20000 * f) }]; }
      if (p.kind === 'servo') return [];
      if (p.kind === 'ldr') { p.face.emissiveIntensity = 0.05 + light / 100; return [{ ...base, kind: 'resistor', ohms: ldrOhms(light) }]; }
      return [{ ...base, kind: p.kind }];
    }) as Part[];
    result = evaluate(plain, sources, duty);
    for (const p of parts) {
      if (p.kind === 'led') { const r = result.leds[p.id]; p.lens.emissiveIntensity = r.lit ? 0.4 + 2.6 * r.brightness : 0.05; p.light.intensity = r.lit ? 12 * r.brightness : 0; p.lens.color.set(r.burnt ? 0x444444 : p.color); }
      if (p.kind === 'capacitor') p.glow.emissiveIntensity = result.caps[p.id].charged ? 0.9 : 0;
    }
    const lines = [...result.messages];
    for (const p of parts) {
      if (p.kind === 'led' && p.legs[0]) lines.push(`${p.id === 'LED1' ? 'Red' : 'Green'} LED: ${result.leds[p.id].msg}`);
      if (p.kind === 'capacitor' && p.legs[0]) lines.push(`Capacitor: ${result.caps[p.id].msg}`);
    }
    updateGuide();
    askSpice(plain, sources);
    if (real.lines.length && real.key === real.shownFor) lines.push(...real.lines);
    // Buzzer: sounds when its + leg is joined by wires to 5 V or a HIGH pin and its other leg to GND.
    for (const p of parts) if (p.kind === 'buzzer') {
      let on = false, d = 1;
      if (p.legs[0] && p.legs[1] && !result.short) {
        const wires = plain.filter(q => q.kind === 'wire'), hi = holds(wires, sources, netOfHole(p.legs[0]), true), lo = holds(wires, sources, netOfHole(p.legs[1]), true);
        on = hi != null && lo != null && (hi as number) - (lo as number) >= 3;
      }
      p.buzzing = on; p.buzzMat.emissiveIntensity = on ? 1.2 : 0; beep(on);
      if (p.legs[0]) lines.push(on ? 'Buzzer: sounding.' : 'Buzzer: quiet. It sounds when its + leg is at 5 V and its other leg at GND.');
    }
    for (const p of parts) if (p.kind === 'pot' && p.legs[2]) lines.push(`Knob: turned to ${p.knob}%. Tap it to turn.`);
    const wiresOnly = plain.filter(q => q.kind === 'wire'), at = (hole: Hole) => (hole ? holds(wiresOnly, sources, netOfHole(hole), true) as number | null : null);
    for (const p of parts) if (p.kind === 'tmp36' && p.legs[2]) {
      const vs = at(p.legs[0]), gnd = at(p.legs[1]);
      if (vs != null && gnd != null && vs < gnd) lines.push('TMP36: it is the wrong way round and would get hot! Flat face toward you, the legs are +Vs, Vout, GND.');
      else lines.push(`TMP36: ${p.temp} °C, so its middle leg gives ${tmp36Volts(p.temp).toFixed(2)} V. Tap it to warm it up.`);
    }
    for (const p of parts) if (p.kind === 'servo') {
      const powered = at(p.legs[2]) === 5 && at(p.legs[0]) === 0, sig = p.legs[1] ? netOfHole(p.legs[1]) : null;
      let pin: string | null = null;
      if (sig) for (const [h] of Object.entries(sources)) if (h.startsWith('H:D') && holds(wiresOnly, { [h]: 1 }, sig)) pin = h;
      // one 50 ms report can catch part of a pulse, so use the middle of the last few readings (as the session projects do)
      const raw = powered && pin ? servoAngle(duty[pin], 50, pulse[pin]) : null;
      if (raw == null) p.angles = []; else { p.angles.push(raw); if (p.angles.length > 7) p.angles.shift(); }
      p.angle = p.angles.length >= 3 ? [...p.angles].sort((x, y) => x - y)[p.angles.length >> 1] : null;
      if (p.angle != null) p.horn.rotation.y = (p.angle - 90) * Math.PI / 180;
      if (!p.legs[0]) continue;
      lines.push(!powered ? 'Servo: no power. Brown wire to GND and red (middle) to 5V.' : !pin ? 'Servo: its orange signal wire is not joined to a pin.' : p.angle == null ? `Servo: powered, waiting for Servo library pulses on pin ${pin.slice(3)}. Run a sweep program.` : `Servo: turned to ${p.angle} degrees.`);
    }
    // Input pins: what the Arduino would read on pin 2 and A0.
    readings = {};
    const inUse = used(null);
    for (const pin of PROBES) {
      if (!inUse.has(pin)) continue;
      const name = pin.slice(2), held = holds(plain, sources, pin);
      let v = real.values && real.key === real.shownFor && real.values.probes ? real.values.probes[name] : null;
      if (v == null && held) { const w = holds(plain.filter(p => p.kind === 'wire'), sources, pin, true); if (w != null) v = w as number; }   // joined by wires only: no sum to do
      if (!held) { readings[name] = { floating: true }; lines.push(`${name === 'D2' ? 'Pin 2' : name} is floating: nothing holds it HIGH or LOW, so a real Arduino reads random values. Add a 10k resistor to GND.`); }
      else if (v != null) {
        readings[name] = { v: +v.toFixed(2), high: v > 3, value: Math.round(clamp(v, 0, 5) / 5 * 1023) };
        lines.push(name === 'D2' ? `Pin 2 reads ${v > 3 ? 'HIGH' : v < 1.5 ? 'LOW' : 'in between HIGH and LOW'} (${v.toFixed(2)} V).` : `${name} reads ${readings[name].value} of 1023 (${v.toFixed(2)} V).` + (name === 'A0' && parts.some(q => q.kind === 'ldr' && q.legs[0]) ? ` Light sensor: about ${Math.round(ldrOhms(light) / 100) / 10} k ohms.` : '') + (name === 'A1' && parts.some(q => q.kind === 'tmp36' && q.legs[2]) ? ` That is about ${Math.round((v * 1000 - 500) / 10)} °C.` : ''));
      }
    }
    if (note) lines.unshift(note);
    const k = lines.join('|');
    if (k !== lastKey) { lastKey = k; onStatus(lines, result); }
  }
  setInterval(evaluateNow, 150);

  // ---- Mouse and touch ----
  let drag: Drag | null = null;
  const uv = (e: MouseEvent): [number, number] => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    const pt = toTable(...uv(e));
    if (e.button === 0 && pt && grab(pt)) { drag = { mode: 'part' } as Drag; return; }
    drag = { mode: 'orbit', x: e.clientX, y: e.clientY, yaw: view.yaw, pitch: view.pitch };
  });
  canvas.addEventListener('pointermove', (e) => {
    const pt = toTable(...uv(e));
    if (drag && drag.mode === 'part' && pt && held) moveHeld(pt);
    else if (drag && drag.mode === 'orbit') { view.yaw = drag.yaw - (e.clientX - drag.x) * 0.006; view.pitch = clamp(drag.pitch + (e.clientY - drag.y) * 0.005, 0.3, 1.5); }
    else if (pt) { hover = pick(pt); showHover(); }
  });
  const end = () => { if (drag && drag.mode === 'part') drop(); drag = null; };
  canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); view.user = true; view.r = clamp(view.r * (e.deltaY > 0 ? 1.08 : 0.92), 14, 90); }, { passive: false });
  canvas.addEventListener('dblclick', (e) => { const pt = toTable(...uv(e)); if (pt && grab(pt)) { turnHeld(); drop(); } });
  canvas.tabIndex = 0;
  canvas.addEventListener('keydown', (e) => { if (e.key === 'r' || e.key === 'R') turnHeld(); });

  // ---- Hands ----
  // hand({ right: {x, y (canvas 0..1), palm, pinched, fist} | null, left: {palm:{x,y}, pinched, fist} | null })
  const hs: { rPinch: boolean; lPinch: boolean; lFist: { x: number; y: number; yaw: number; pitch: number } | null; zoom: { span: number; r: number } | null; byHand: boolean; lastPinch: number; lastSeen: number; sm: XZ | null; open: number; gone?: number } = { rPinch: false, lPinch: false, lFist: null, zoom: null, byHand: false, lastPinch: 0, lastSeen: 0, sm: null, open: 0 };
  function hand({ right, left }: { right?: BenchHand | null; left?: Omit<BenchHand, 'x' | 'y'> | null }) {
    const now = performance.now();
    let pt = right ? toTable(clamp(right.x, 0, 1), clamp(right.y, 0, 1)) : null;
    // While a part is held the ring glides instead of jumping, so a shaky hand does not shake the part.
    if (pt && held && hs.sm) { pt = { x: hs.sm.x + (pt.x - hs.sm.x) * 0.5, z: hs.sm.z + (pt.z - hs.sm.z) * 0.5 }; }
    hs.sm = pt || hs.sm;
    cursor.visible = !!pt;
    if (pt) {
      hs.lastSeen = now;
      cursor.position.set(pt.x, 0.08, pt.z);
      if (held) moveHeld(pt); else { hover = pick(pt, PICK_HAND); showHover(); }
      cursor.material.color.set(held ? 0xdc2626 : hover ? 0xf59e0b : 0x16a34a);
    }
    const rp = !!(right && right.pinched), lp = !!(left && left.pinched);
    if (rp) { hs.lastPinch = now; hs.open = 0; } else if (right) hs.open++;
    const span = () => Math.hypot(right!.palm.x - left!.palm.x, right!.palm.y - left!.palm.y);
    // Right pinch: grab. Left pinch while holding: turn the part. Both pinched with nothing held: zoom.
    if (rp && !hs.rPinch && !lp && pt && !held) { if (grab(pt, PICK_HAND)) hs.byHand = true; }
    // Let go only when the pinch has stayed open for a moment: one bad camera frame must not drop the part.
    if (held && hs.byHand && right && !rp && (hs.open >= 2 || now - hs.lastPinch > RELEASE_MS)) { drop(); hs.byHand = false; }
    if (lp && !hs.lPinch && held) turnHeld();
    if (rp && lp && !held && right!.palm) { if (!hs.zoom) hs.zoom = { span: span(), r: view.r }; view.user = true; view.r = clamp(hs.zoom.r / zoomFactor(hs.zoom.span, span()), 14, 90); }
    else hs.zoom = null;
    if (left && left.fist) {
      if (!hs.lFist) hs.lFist = { x: left.palm.x, y: left.palm.y, yaw: view.yaw, pitch: view.pitch };
      view.yaw = hs.lFist.yaw - (left.palm.x - hs.lFist.x) * 4;
      view.pitch = clamp(hs.lFist.pitch + (left.palm.y - hs.lFist.y) * 3, 0.3, 1.5);
    } else hs.lFist = null;
    if (!right) hs.gone = (hs.gone || 0) + 1; else hs.gone = 0;
    if (!right && held && hs.byHand && (hs.gone >= 12 || now - hs.lastSeen > LOST_MS)) { drop(); hs.byHand = false; } // hand left the camera for a while: let go
    if (!right) { halo.visible = false; }
    hs.rPinch = rp; hs.lPinch = lp;
  }

  // ---- Projects ----
  function setProject(id: string) {
    if (!PROJECTS[id]) id = 'free';
    projId = id; steps = PROJECTS[id].steps; held = null; note = ''; guideKey = '';
    const need = new Set(steps.map(st => st.part));
    for (const p of parts) {
      p.hidden = steps.length > 0 && !need.has(p.id);
      p.legs = blank(p); p.axis = 'x';
      if (p.kind === 'pot') setKnob(p, 50);
      if (p.kind === 'tmp36') setTemp(p, 20);
      if (p.kind === 'servo') { p.angle = null; p.angles = []; p.horn.rotation.y = 0; }
      if (p.kind === 'button') { p.pressed = false; p.cap.position.y = 1.3; p.capMat.emissiveIntensity = 0.05; }
      if (p.kind === 'wire') { p.ends.forEach((e, i) => Object.assign(e, p.endHome[i], { y: TRAY_Y })); p.endObj.forEach(o => { o.visible = !p.hidden; }); }
      else { p.pos = { ...p.home, y: TRAY_Y }; p.obj.visible = !p.hidden; }
      drawPart(p); if (p.tube) p.tube.visible = !p.hidden;
    }
    evaluateNow(); showLanding(); showHover();
  }
  // Put the part for the current step in place (for learners who cannot use the hand or mouse controls).
  function autoStep() {
    stickyHole = null;
    const st = cur(); if (!st) return false;
    const p = byId(st.part)!, taken = used({ part: p, end: 0 }); held = null;
    if (p.kind === 'wire') { p.legs = [null, null]; st.holes.forEach((id, i) => { const q = HOLES.get(id)!; Object.assign(p.ends[i], { x: q.x, z: q.z, y: holeY(id) }); p.legs[i] = id; }); }
    else { if (st.holes.some(id => taken.has(id))) { note = 'Those holes are used. Move the part that is in the way.'; evaluateNow(); return false; }
      const A = HOLES.get(st.holes[0])!, B = HOLES.get(st.holes[1])!; p.axis = Math.abs(A.z - B.z) < 0.01 ? 'x' : 'z'; p.pos = { x: A.x, z: A.z, y: 0 }; p.legs = withMid(p, st.holes)!; }
    note = ''; drawPart(p); evaluateNow(); showLanding(); return true;
  }

  // ---- Render ----
  const resize = () => { const w = canvas.clientWidth, h = canvas.clientHeight; if (w && h && (canvas.width !== Math.round(w * renderer.getPixelRatio()) || canvas.height !== Math.round(h * renderer.getPixelRatio()))) { renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); } if (!view.user) view.r = fitR(); };
  let running = true;
  // Only draw while the workbench can be seen: an off-screen 3D view still costs the graphics card every frame.
  let onScreen = true; try { new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; }).observe(canvas); } catch (e) {}
  // On a slow laptop (body class fms-light, set by the Studio Doctor) the bench draws every third frame,
  // leaving the graphics card to the hand tracking.
  let tick = 0, lastDraw = 0;
  const loop = () => { if (!running) return; tick++; const light = document.body.classList.contains('fms-light') && tick % 3; if (!light && !document.body.classList.contains('fms-game') && (onScreen || document.body.classList.contains('bigbench'))) { const tF = performance.now(), PF = window.FMPerf; if (PF && lastDraw && tF - lastDraw < 2000) PF.add('workbenchGap', tF - lastDraw); lastDraw = tF; resize(); placeCamera(); { const w = performance.now() / 300, k = 1 + 0.18 * Math.sin(w * 2); tgt.forEach(m => m.scale.set(k, 1, k)); if (arrow.visible) { const at = arrow.userData.at; arrow.position.set(at.x, 3.4 + 0.5 * Math.sin(w * 2), at.z); } } renderer.render(scene, camera); if (PF) PF.add('workbench', performance.now() - tF); } else lastDraw = 0; requestAnimationFrame(loop); };
  placeCamera(); evaluateNow(); loop();

  return {
    // For the tests: walks a point from one hole toward the next and reports which hole is chosen on the way.
    test: { sticky() { stickyHole = null; const a = HOLES.get('a5')!, b = HOLES.get('a6')!, at = (k: number) => nearestHole(a.x + (b.x - a.x) * k, a.z); const first = at(0), mid = at(0.6); let flips = 0, last = mid; for (const k of [0.58, 0.62, 0.6, 0.63, 0.59, 0.61]) { const h = at(k); if (h !== last) { flips++; last = h; } } const past = at(0.9); stickyHole = null; return { first, mid, past, flips }; } },
    hand,
    holding: () => !!held,
    setProject, autoStep, project: () => guideState(), projects: () => Object.entries(PROJECTS).map(([id, p]) => ({ id, name: p.name })),
    real: () => ({ state: real.state, values: real.values, lines: [...real.lines] }),
    reset() { setProject(projId); },
    view,
    // Augmented reality: hide the table and background so the camera picture behind the canvas shows through.
    setAR(on: boolean) { table.visible = !on; scene.background = on ? null : new THREE.Color(0xeef2f7); renderer.setClearColor(0x000000, on ? 0 : 1); },
    zoomBy(f: number) { view.user = true; view.r = clamp(view.r * f, 14, 90); },
    turnBy(a: number) { view.yaw += a; },
    resetView() { view.yaw = 0; view.pitch = 0.95; view.user = false; view.r = fitR(); },
    // For tests and guides: where something is on the canvas, 0..1.
    screenOf(target: string) {
      let x: number, z: number, y = 0;
      if (HOLES.has(target)) ({ x, z } = HOLES.get(target)!), y = holeY(target);
      else { const [id, end] = target.split(':'); const p = parts.find(q => q.id === id)!; if (p.kind === 'wire') ({ x, z, y } = p.ends[+end || 0]); else ({ x, z } = centerOf(p)), y = p.pos.y; }
      placeCamera(); camera.updateMatrixWorld();
      const v = new THREE.Vector3(x, 0, z).project(camera); return { x: (v.x + 1) / 2, y: (1 - v.y) / 2 };
    },
    parts: () => parts.map(p => ({ id: p.id, kind: p.kind, legs: [...p.legs], axis: p.axis, hidden: !!p.hidden })),
    result: () => result,
    readings: () => ({ ...readings }),
    turnKnob(id: string, v: number) { const p = byId(id); if (p && p.kind === 'pot') { setKnob(p, v); evaluateNow(); } },
    buzzing: () => parts.some(p => p.kind === 'buzzer' && p.buzzing),
    /** 4.16: warm or cool the TMP36 (degrees C), and read the servo's angle (null while it has no servo pulses). */
    setTemp(id: string, c: number) { const p = byId(id); if (p && p.kind === 'tmp36') { setTemp(p, c); evaluateNow(); } },
    servo: (id = 'SRV1') => { const p = byId(id); return p && p.kind === 'servo' ? p.angle : null; },
    setSound(v: unknown) { soundOn = !!v; if (!v) beep(false); },
    press(id: string, on?: boolean | null) { const p = byId(id); if (p && p.kind === 'button') { p.pressed = on == null ? !p.pressed : !!on; p.cap.position.y = p.pressed ? 1.12 : 1.3; p.capMat.emissiveIntensity = p.pressed ? 0.9 : 0.05; evaluateNow(); } },
    stop() { running = false; renderer.dispose(); },
  };
}
