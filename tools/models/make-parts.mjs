// make-parts.mjs
// Generates small GLB models of common Arduino-kit parts from three.js primitives.
// Usage:  node make-parts.mjs        (writes out/*.glb and out/manifest.json)
//
// Conventions: 1 unit = 1 mm, Y up, origin on the breadboard surface (y = 0) at the
// midpoint between the two outermost legs. Legs go down to y = -6 and sit on a
// 2.54 mm pitch along X.

import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// --- minimal polyfill: GLTFExporter uses FileReader to turn Blobs into ArrayBuffers
globalThis.FileReader = class {
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then((b) => { this.result = b; if (this.onloadend) this.onloadend(); });
  }
  readAsDataURL(blob) {
    blob.arrayBuffer().then((b) => {
      this.result = 'data:' + blob.type + ';base64,' + Buffer.from(b).toString('base64');
      if (this.onloadend) this.onloadend();
    });
  }
};

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'out');
const PITCH = 2.54;
const LEG_BOTTOM = -6;
const WIRE_R = 0.25; // 0.5 mm lead wire

// ---------------------------------------------------------------- helpers
const mat = (name, color, metalness = 0, roughness = 0.6, extra = {}) => {
  const m = new THREE.MeshStandardMaterial({ color, metalness, roughness, ...extra });
  m.name = name;
  return m;
};
const METAL = () => mat('lead_metal', 0xc8c8cc, 0.9, 0.35);

// strip UVs (no textures) and make sure geometry is indexed so pieces can be merged
const norm = (g) => {
  g.deleteAttribute('uv');
  return g.index ? g : mergeVertices(g);
};
const merge = (...gs) => mergeGeometries(gs.flat().map(norm), false);

const box = (w, h, d, x = 0, y = 0, z = 0) => norm(new THREE.BoxGeometry(w, h, d).translate(x, y, z));
// cylinder between y0 and y1 on the Y axis, then moved to x,z
const cylY = (r, y0, y1, seg = 24, x = 0, z = 0, rTop = r) =>
  norm(new THREE.CylinderGeometry(rTop, r, y1 - y0, seg).translate(x, (y0 + y1) / 2, z));
// cylinder between two arbitrary points
const cylBetween = (a, b, r, seg = 8) => {
  const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b);
  const len = va.distanceTo(vb);
  const g = new THREE.CylinderGeometry(r, r, len, seg);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.clone().sub(va).normalize());
  g.applyQuaternion(q);
  g.translate(...va.clone().add(vb).multiplyScalar(0.5).toArray());
  return norm(g);
};
// round wire through a list of points (spheres hide the joints)
const wire = (pts, r = WIRE_R, seg = 8) => {
  const gs = [];
  for (let i = 0; i < pts.length - 1; i++) gs.push(cylBetween(pts[i], pts[i + 1], r, seg));
  for (let i = 1; i < pts.length - 1; i++) gs.push(norm(new THREE.SphereGeometry(r, seg, 6).translate(...pts[i])));
  return merge(gs);
};
// lathe around Y. Sharp profile corners get two extra rings so shading stays crisp.
const lathe = (profile, seg = 32) => {
  const P = profile.map(([r, y]) => new THREE.Vector2(r, y));
  const out = [P[0]];
  const E = 0.02;
  for (let i = 1; i < P.length - 1; i++) {
    const a = P[i].clone().sub(P[i - 1]), b = P[i + 1].clone().sub(P[i]);
    const ang = Math.abs(Math.atan2(a.x * b.y - a.y * b.x, a.dot(b)));
    if (ang > 0.5 && a.length() > 0.1 && b.length() > 0.1) {
      out.push(P[i].clone().addScaledVector(a.clone().normalize(), -E), P[i], P[i].clone().addScaledVector(b.clone().normalize(), E));
    } else out.push(P[i]);
  }
  out.push(P[P.length - 1]);
  return norm(new THREE.LatheGeometry(out, seg));
};
const tris = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;

class Part {
  constructor(name) {
    this.name = name;
    this.scene = new THREE.Scene();
    this.scene.name = name;
    this.legs = [];
    this.extra = {};
    this.notes = [];
  }
  add(name, geo, material, parent = this.scene) {
    const m = new THREE.Mesh(norm(geo), material);
    m.name = name;
    parent.add(m);
    return m;
  }
  // straight round leg from yTop down to yBottom at (x, z)
  leg(name, x, z, yTop, yBottom = LEG_BOTTOM, geo = null) {
    this.add('leg_' + name, geo || cylY(WIRE_R, yBottom, yTop, 8, x, z), METAL());
    this.legs.push({ name, mesh: 'leg_' + name, x: +x.toFixed(3), z: +z.toFixed(3), yBottom });
  }
}

// ---------------------------------------------------------------- 1. LEDs
function led(name, color) {
  const p = new Part(name);
  const R = 2.5, RIM_R = 2.9, RIM_H = 1.0, H = 8.6;
  // dome: straight side then hemisphere
  const prof = [[R, RIM_H]];
  const yc = H - R;
  for (let i = 0; i <= 10; i++) { const a = (i / 10) * Math.PI / 2; prof.push([R * Math.cos(a), yc + R * Math.sin(a)]); }
  prof[prof.length - 1][0] = 0;
  const dome = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 28);
  // rim with a flat on the cathode (+X) side
  const a0 = Math.acos(R / RIM_R);
  const sh = new THREE.Shape();
  sh.absarc(0, 0, RIM_R, a0, Math.PI * 2 - a0, false);
  sh.closePath();
  const rim = new THREE.ExtrudeGeometry(sh, { depth: RIM_H, bevelEnabled: false, curveSegments: 28 }).rotateX(-Math.PI / 2);
  p.add('lens', merge(dome, rim), mat('lens_' + name, color, 0, 0.25, { transparent: true, opacity: 0.82 }));
  // lead frame visible inside the lens: small post (anode) and larger anvil (cathode)
  p.add('leadframe', merge(
    box(0.5, 3.4, 0.5, -1.27, 2.7, 0), box(0.9, 0.5, 0.5, -0.95, 4.6, 0),
    box(0.5, 3.2, 0.5, 1.27, 2.6, 0), box(1.9, 1.0, 0.6, 0.75, 4.6, 0)), mat('leadframe', 0xb8b8bc, 0.9, 0.4));
  p.leg('anode', -PITCH / 2, 0, 1.0, LEG_BOTTOM);          // longer leg
  p.leg('cathode', PITCH / 2, 0, 1.0, LEG_BOTTOM + 1.5);   // shorter leg, flat side of rim
  p.checks = [{ meshes: ['lens'], expect: [5.4, 8.6, 5.8], what: 'lens incl. rim (rim 5.8 mm, flat side trims X to 5.4)' }];
  p.notes.push('Anode at -X reaches y=-6; cathode at +X is 1.5 mm shorter (y=-4.5). Flat of rim is on the cathode (+X) side.');
  return p;
}

// ---------------------------------------------------------------- 2. resistor
function resistor() {
  const p = new Part('resistor');
  const AX = 3.0;          // axis height above board
  const HALF = 2 * PITCH;  // legs 10.16 mm apart
  const body = lathe([[0.3, -3.15], [0.9, -3.1], [1.15, -2.8], [1.15, -1.85], [1.0, -1.5], [1.0, 1.5], [1.15, 1.85], [1.15, 2.8], [0.9, 3.1], [0.3, 3.15]], 20)
    .rotateZ(-Math.PI / 2).translate(0, AX, 0);
  p.add('body', body, mat('resistor_body', 0xd9c08f, 0, 0.7));
  const band = (n, x, r, color, metal = 0) => {
    const g = new THREE.CylinderGeometry(r, r, 0.55, 20).rotateZ(-Math.PI / 2).translate(x, AX, 0);
    p.add('band' + n, g, mat('band' + n, color, metal, metal ? 0.4 : 0.6));
  };
  band(1, -2.32, 1.19, 0xd01c1c);       // red
  band(2, -0.95, 1.04, 0xd01c1c);       // red
  band(3, 0.0, 1.04, 0x6b3a1e);         // brown
  band(4, 2.32, 1.19, 0xc9a227, 0.7);   // gold
  for (const s of [-1, 1]) {
    const x = s * HALF, b = 0.7;
    const pts = [[x, LEG_BOTTOM, 0], [x, AX - b, 0]];
    for (let i = 1; i <= 3; i++) { const a = (i / 4) * Math.PI / 2; pts.push([x - s * b * (1 - Math.cos(a)), AX - b + b * Math.sin(a), 0]); }
    pts.push([x - s * b, AX, 0], [s * 3.0, AX, 0]);
    p.leg(s < 0 ? 'a' : 'b', x, 0, AX, LEG_BOTTOM, wire(pts));
  }
  p.extra.bands = { band1: 'red', band2: 'red', band3: 'brown', band4: 'gold', value: '220 ohm 5%' };
  p.checks = [{ meshes: ['body'], expect: [6.3, 2.3, 2.3], what: 'body' }];
  p.notes.push('Body axis is 3 mm above the board. band1..band3 are at the -X end, band4 (tolerance) at +X.');
  return p;
}

// ---------------------------------------------------------------- 3. electrolytic capacitor
function capacitor() {
  const p = new Part('capacitor_electrolytic');
  const R = 4, H = 12;
  p.add('can', lathe([[3.6, 0.45], [3.75, 0.45], [4, 0.7], [4, 1.5], [3.75, 1.8], [4, 2.1], [4, H - 0.3], [3.7, H], [3.4, H]], 32),
    mat('cap_sleeve', 0x16245c, 0.1, 0.45));
  p.add('top', cylY(3.45, H - 0.25, H - 0.02, 32), mat('cap_top', 0xbfc3c8, 0.9, 0.4));
  p.add('base', cylY(3.65, 0, 0.5, 32), mat('cap_bung', 0x151515, 0, 0.8));
  // lighter stripe on the negative (+X) side, with minus marks
  const span = 0.9;
  const stripe = new THREE.CylinderGeometry(R + 0.03, R + 0.03, 9.0, 12, 1, true, Math.PI / 2 - span / 2, span).translate(0, 6.9, 0);
  p.add('stripe', stripe, mat('cap_stripe', 0x9fb4e8, 0, 0.5, { side: THREE.DoubleSide }));
  p.add('minus_marks', merge([4.2, 6.9, 9.6].map((y) => box(0.22, 0.5, 1.5, R + 0.02, y, 0))), mat('cap_minus', 0x16245c, 0, 0.5));
  p.leg('positive', -PITCH / 2, 0, 0.3);
  p.leg('negative', PITCH / 2, 0, 0.3);
  p.checks = [{ meshes: ['can', 'top', 'base'], expect: [8, 12, 8], what: 'can' }];
  p.notes.push('Leg spacing is 2.54 mm (a real 8 mm can has 3.5 mm lead spacing, which is normally bent to 2.54 on a breadboard). Stripe and negative leg are on +X.');
  return p;
}

// ---------------------------------------------------------------- 4. push button
function pushButton() {
  const p = new Part('push_button');
  p.add('body', box(6, 3.3, 6, 0, 1.65, 0), mat('button_body', 0x1c1c1e, 0, 0.6));
  p.add('top_plate', box(6, 0.2, 6, 0, 3.4, 0), mat('button_plate', 0xb9bcc2, 0.9, 0.4));
  p.add('cap', cylY(1.75, 3.5, 5.0, 24), mat('button_cap', 0x2b2b2f, 0, 0.5));
  const LX = 3 * PITCH / 2, LZ = PITCH; // 7.62 x 5.08
  let n = 1;
  for (const sz of [-1, 1]) for (const sx of [-1, 1]) {
    const x = sx * LX, z = sz * LZ;
    const g = merge(
      box(1.11, 0.3, 0.7, sx * (3 + 1.11 / 2 - 0.15), 1.0, z),   // out of the body side
      box(0.3, 1.15 - LEG_BOTTOM, 0.7, x, (1.15 + LEG_BOTTOM) / 2, z)); // down into the board
    p.leg(String(n++), x, z, 1.15, LEG_BOTTOM, g);
  }
  p.checks = [{ meshes: ['body', 'top_plate'], expect: [6, 3.5, 6], what: 'body' }, { meshes: ['cap'], expect: [3.5, 1.5, 3.5], what: 'cap' }];
  p.notes.push('Legs are flat strips (0.3 x 0.7 mm). Leg spacing 7.62 mm in X, 5.08 mm in Z. Cap travels along Y.');
  return p;
}

// ---------------------------------------------------------------- 5. potentiometer
function potentiometer() {
  const p = new Part('potentiometer');
  p.add('body', box(9.5, 5, 9.5, 0, 2.5, 0), mat('pot_body', 0x1f5fd0, 0, 0.5));
  p.add('collar', cylY(3.6, 5.0, 5.4, 28), mat('pot_collar', 0xd8d8dc, 0.6, 0.4));
  const knob = p.add('knob', cylY(3.0, 5.4, 10.0, 28), mat('pot_knob', 0xf0f0ea, 0, 0.5));
  // pointer is a child of knob so it turns with it (rotate knob about Y)
  p.add('knob_pointer', box(0.7, 0.16, 2.7, 0, 10.05, -1.55), mat('pot_pointer', 0x1a1a1a, 0, 0.6), knob);
  p.leg('1', -PITCH, 0, 0.2);
  p.leg('wiper', 0, 0, 0.2);
  p.leg('3', PITCH, 0, 0.2);
  p.checks = [{ meshes: ['body'], expect: [9.5, 5, 9.5], what: 'body' }];
  p.notes.push('Knob axis is the Y axis through the origin; pointer points to -Z at rest. Legs are in one row at z=0 under the centre of the body (real parts vary).');
  return p;
}

// ---------------------------------------------------------------- 6. LDR
function ldr() {
  const p = new Part('ldr');
  const R = 2.5, T = 2, CY = 3.5;
  const disc = new THREE.CylinderGeometry(R, R, T, 28).rotateX(Math.PI / 2).translate(0, CY, 0);
  p.add('body', disc, mat('ldr_body', 0xcfa871, 0, 0.7));
  // serpentine track on the +Z face
  const Rt = 2.05, th = 0.24, zf = T / 2 + 0.03, dz = 0.06;
  const rows = [-1.5, -0.9, -0.3, 0.3, 0.9, 1.5];
  const half = (y) => Math.sqrt(Rt * Rt - y * y);
  const gs = rows.map((y) => box(2 * half(y), th, dz, 0, CY + y, zf));
  for (let i = 0; i < rows.length - 1; i++) {
    const s = i % 2 === 0 ? 1 : -1;
    const hx = Math.min(half(rows[i]), half(rows[i + 1])) - th / 2;
    gs.push(box(th, rows[i + 1] - rows[i], dz, s * hx, CY + (rows[i] + rows[i + 1]) / 2, zf));
  }
  p.add('track', merge(gs), mat('ldr_track', 0xa8321c, 0, 0.6));
  p.leg('1', -PITCH / 2, 0, 1.6);
  p.leg('2', PITCH / 2, 0, 1.6);
  p.checks = [{ meshes: ['body'], expect: [5, 5, 2], what: 'disc' }];
  p.notes.push('Disc stands upright facing +Z, centre 3.5 mm above the board. Track pattern is decorative.');
  return p;
}

// ---------------------------------------------------------------- 7. buzzer
function buzzer() {
  const p = new Part('buzzer');
  p.add('body', lathe([[0, 0], [6, 0], [6, 9.2], [5.7, 9.5], [1.1, 9.5], [1.1, 7.5], [0, 7.5]], 36), mat('buzzer_body', 0x19191b, 0, 0.55));
  const px = -3 * PITCH / 2;
  p.add('plus_mark', merge(box(2.0, 0.06, 0.45, px, 9.53, 0), box(0.45, 0.06, 2.0, px, 9.53, 0)), mat('buzzer_plus', 0xf2f2f2, 0, 0.6));
  p.leg('positive', px, 0, 0.2);
  p.leg('negative', -px, 0, 0.2);
  p.checks = [{ meshes: ['body'], expect: [12, 9.5, 12], what: 'body' }];
  p.notes.push('"+" mark is on top, above the positive leg (-X). Sound hole is a real 2.2 mm recess, 2 mm deep.');
  return p;
}

// ---------------------------------------------------------------- 8. 9 V battery
function battery9v() {
  const p = new Part('battery_9v');
  const L = 48.5, W = 26.5, H = 17.5, TERM = 3.0;
  const x0 = -L / 2, x1 = L / 2 - TERM; // body from x0 to x1, terminals to +L/2
  const split = x1 - 15;
  p.add('body', box(split - x0, H, W, (x0 + split) / 2, H / 2, 0), mat('battery_body', 0x1b1b1d, 0.3, 0.45));
  p.add('band', box(x1 - 0.5 - split, H, W, (split + x1 - 0.5) / 2, H / 2, 0), mat('battery_band', 0xb87333, 0.7, 0.35));
  p.add('end_cap', box(0.5, H - 0.6, W - 0.6, x1 - 0.25, H / 2, 0), mat('battery_cap', 0x111111, 0, 0.7));
  const term = (name, z, r, seg) => {
    const g = new THREE.CylinderGeometry(r, r, TERM, seg).rotateZ(-Math.PI / 2).translate(x1 + TERM / 2, H / 2, z);
    p.add(name, g, mat(name, 0xc9ccd1, 0.9, 0.35));
  };
  term('terminal_positive', -6.35, 2.85, 20); // small round stud
  term('terminal_negative', 6.35, 4.1, 6);    // large hex crown
  p.extra.terminals = [
    { name: 'positive', mesh: 'terminal_positive', x: L / 2, y: H / 2, z: -6.35 },
    { name: 'negative', mesh: 'terminal_negative', x: L / 2, y: H / 2, z: 6.35 }];
  p.checks = [{ meshes: null, expect: [L, H, W], what: 'whole part' }];
  p.notes.push('48.5 mm length includes the 3 mm terminals, which point to +X. Origin is the centre of the bottom face of the overall bounding box. No legs.');
  return p;
}

// ---------------------------------------------------------------- 9. Arduino Uno (simplified)
function arduinoUno() {
  const p = new Part('arduino_uno');
  const BW = 68.58, BD = 53.34, T = 1.6;
  const cx = BW / 2, cy = BD / 2;
  // board coords (xb, yb): mm from the lower-left corner, USB on the left, digital header along the top.
  const X = (xb) => xb - cx, Z = (yb) => -(yb - cy);
  const bbox = (xb0, xb1, yb0, yb1, y0, y1) => box(xb1 - xb0, y1 - y0, yb1 - yb0, X((xb0 + xb1) / 2), (y0 + y1) / 2, Z((yb0 + yb1) / 2));

  const outline = [[0, 0], [64.52, 0], [66.04, 1.52], [66.04, 12.95], [68.58, 15.49], [68.58, 48.26], [66.04, 50.8], [66.04, 51.82], [64.52, 53.34], [0, 53.34]];
  const sh = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x - cx, y - cy)));
  const holes = [[13.97, 2.54], [15.24, 50.8], [66.04, 7.62], [66.04, 35.56]];
  for (const [hx, hy] of holes) { const h = new THREE.Path(); h.absarc(hx - cx, hy - cy, 1.6, 0, Math.PI * 2, true); sh.holes.push(h); }
  p.add('pcb', new THREE.ExtrudeGeometry(sh, { depth: T, bevelEnabled: false, curveSegments: 10 }).rotateX(-Math.PI / 2), mat('pcb', 0x00878f, 0, 0.55));

  // female headers (pin x positions from the standard Uno R3 footprint, 100 mil pitch)
  const HH = 8.5, mil = 0.0254;
  const rows = [
    { yb: 50.8, x0: 740 * mil, names: ['SCL', 'SDA', 'AREF', 'GND', 'D13', 'D12', 'D11', 'D10', 'D9', 'D8'] },
    { yb: 50.8, x0: 1800 * mil, names: ['D7', 'D6', 'D5', 'D4', 'D3', 'D2', 'D1', 'D0'] },
    { yb: 2.54, x0: 1100 * mil, names: ['NC', 'IOREF', 'RESET', '3V3', '5V', 'GND1', 'GND2', 'VIN'] },
    { yb: 2.54, x0: 2000 * mil, names: ['A0', 'A1', 'A2', 'A3', 'A4', 'A5'] }];
  const hdr = [], hol = [], pins = [];
  for (const r of rows) {
    const n = r.names.length;
    hdr.push(bbox(r.x0 - 1.27, r.x0 + (n - 1) * PITCH + 1.27, r.yb - 1.27, r.yb + 1.27, T, T + HH));
    r.names.forEach((nm, i) => {
      const xb = r.x0 + i * PITCH;
      hol.push(box(1.0, 0.04, 1.0, X(xb), T + HH + 0.01, Z(r.yb)));
      pins.push({ name: nm, x: +X(xb).toFixed(3), z: +Z(r.yb).toFixed(3), yTop: T + HH });
    });
  }
  p.add('headers', merge(hdr), mat('header_plastic', 0x151517, 0, 0.6));
  p.add('header_holes', merge(hol), mat('header_holes', 0x6d6248, 0.6, 0.5));

  p.add('usb', bbox(-6.2, 9.8, 32.1, 44.1, T, T + 10.9), mat('usb_shell', 0xc4c7cc, 0.9, 0.35));
  p.add('usb_port', bbox(-6.25, -5.9, 34.0, 42.2, T + 2.2, T + 9.4), mat('usb_port', 0x232326, 0, 0.7));
  p.add('barrel_jack', merge(bbox(-1.8, 11.4, 3.1, 12.1, T, T + 10.9)), mat('jack_plastic', 0x161618, 0, 0.6));
  const jackHole = new THREE.CylinderGeometry(3.1, 3.1, 0.3, 20).rotateZ(Math.PI / 2).translate(X(-1.85), T + 6.4, Z(7.6));
  p.add('barrel_jack_hole', jackHole, mat('jack_hole', 0x4a4a50, 0.5, 0.5));

  // ATmega328P DIP-28 (position approximate)
  const c0 = 28.6, c1 = 64.1, cyb = 12.7;
  p.add('chip', bbox(c0, c1, cyb - 3.6, cyb + 3.6, T + 0.6, T + 4.2), mat('chip', 0x1a1a1c, 0, 0.5));
  const cp = [];
  for (let i = 0; i < 14; i++) for (const s of [-1, 1]) {
    const xb = (c0 + c1) / 2 + (i - 6.5) * PITCH;
    cp.push(bbox(xb - 0.4, xb + 0.4, cyb + s * 3.81 - 0.25, cyb + s * 3.81 + 0.25, T, T + 2.6));
  }
  p.add('chip_pins', merge(cp), mat('chip_pins', 0xc8c8cc, 0.9, 0.4));

  // a few landmarks so it reads as an Uno
  p.add('usb_chip', bbox(19.5, 25.5, 34.5, 40.5, T, T + 1.0), mat('usb_chip', 0x1a1a1c, 0, 0.5));
  p.add('crystal', bbox(13.5, 17.2, 26.0, 37.0, T, T + 3.5), mat('crystal', 0xcfd2d6, 0.9, 0.3));
  p.add('reset_button', bbox(3.2, 9.2, 46.3, 52.3, T, T + 3.0), mat('reset_base', 0xb9bcc2, 0.9, 0.4));
  p.add('reset_cap', cylY(1.6, T + 3.0, T + 4.3, 16, X(6.2), Z(49.3)), mat('reset_cap', 0xb5651d, 0, 0.6));
  p.add('capacitors', merge(cylY(3.15, T, T + 6.0, 20, X(14.5), Z(18.0)), cylY(3.15, T, T + 6.0, 20, X(21.5), Z(18.0))), mat('smd_cap', 0xc4c7cc, 0.85, 0.35));
  p.add('icsp', bbox(61.4, 66.5, 24.1, 31.8, T, T + 2.5), mat('icsp_plastic', 0x151517, 0, 0.6));
  const ip = [];
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) ip.push(bbox(62.38 + j * PITCH, 63.02 + j * PITCH, 25.08 + i * PITCH, 25.72 + i * PITCH, T + 2.5, T + 8.3));
  p.add('icsp_pins', merge(ip), mat('icsp_pins', 0xc9a227, 0.8, 0.35));
  p.add('led_power', bbox(57.6, 59.4, 37.0, 37.9, T, T + 0.6), mat('led_power', 0x35d05a, 0, 0.4));
  p.add('led_l', bbox(27.0, 28.8, 43.2, 44.1, T, T + 0.6), mat('led_l', 0xf2a01e, 0, 0.4));

  p.extra.pins = pins;
  p.extra.pcbSizeMm = [68.6, 1.6, 53.4];
  p.checks = [{ meshes: ['pcb'], expect: [68.6, 1.6, 53.4], what: 'PCB' }];
  p.notes.push('Origin is the centre of the bottom face of the PCB. USB/barrel jack are at -X and overhang the PCB edge; digital header row is at -Z, power/analog row at +Z. Header pin positions follow the standard Uno R3 footprint; other component positions are approximate. sizeMm is the whole model including overhangs and component height.');
  return p;
}

// ---------------------------------------------------------------- build + export
const parts = [
  led('led_red', 0xe0201c), led('led_green', 0x1fbf3a), led('led_yellow', 0xf2c918), led('led_blue', 0x2a5cff),
  resistor(), capacitor(), pushButton(), potentiometer(), ldr(), buzzer(), battery9v(), arduinoUno(),
];

fs.mkdirSync(OUT, { recursive: true });
const exporter = new GLTFExporter();
const r3 = (v) => +v.toFixed(3);
const manifest = {
  generator: 'make-parts.mjs (three.js r' + THREE.REVISION + ')',
  units: 'mm', up: '+Y', legPitchMm: PITCH,
  origin: 'board surface (y=0), midpoint between the two outermost legs; battery_9v and arduino_uno: centre of bottom face',
  parts: {},
};

for (const p of parts) {
  p.scene.updateMatrixWorld(true);
  const meshes = [];
  let t = 0;
  p.scene.traverse((o) => { if (o.isMesh) { meshes.push(o.name); t += tris(o.geometry); } });
  const bb = new THREE.Box3().setFromObject(p.scene);
  const size = bb.getSize(new THREE.Vector3());
  p.scene.userData = { units: 'mm', legs: p.legs, ...p.extra };

  const buf = Buffer.from(await exporter.parseAsync(p.scene, { binary: true }));
  const file = p.name + '.glb';
  fs.writeFileSync(path.join(OUT, file), buf);

  manifest.parts[p.name] = {
    file,
    sizeMm: [r3(size.x), r3(size.y), r3(size.z)],
    bboxMin: bb.min.toArray().map(r3), bboxMax: bb.max.toArray().map(r3),
    triangles: t, bytes: buf.length,
    legs: p.legs, meshes,
    ...p.extra,
    nominal: p.checks.map((c) => ({ what: c.what, meshes: c.meshes || 'all', sizeMm: c.expect })),
    notes: p.notes.join(' '),
  };
  console.log(file.padEnd(30), String(buf.length).padStart(7), 'bytes', String(t).padStart(6), 'tris  size', manifest.parts[p.name].sizeMm.join(' x '));
}
fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2));
console.log('wrote', path.join(OUT, 'manifest.json'));
