// make-board-parts.mjs (set 3, built 2 Dec 2026): boards beyond the Starter Kit, at the same quality as the kit models.
// Arduino Nano, Arduino Mega 2560 Rev3, ESP32-DevKitC V4 and Raspberry Pi Pico, built from three.js primitives (our own models).
// Usage:  node make-board-parts.mjs     (writes out-boards/*.glb, out-boards/manifest.json)
//
// Same conventions and helper code as make-kit-parts.mjs: 1 unit = 1 mm, Y up. Breadboard boards (Nano, ESP32, Pico) have
// their origin on the breadboard surface (y = 0) under the middle of the board, with header pins down to y = -6 on a 2.54 mm
// pitch. The Mega has female headers like the Uno, so its origin is the centre of the bottom face. Every board records
// where its numbers come from.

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
const OUT = path.join(HERE, 'out-boards');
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

// ---------------------------------------------------------------- shared board helpers
const src = (p, status, refs) => { p.extra.source = { status, refs }; };
const smd = (w, d, h, x, z, y0) => box(w, h, d, x, y0 + h / 2, z);

// A board outline as a THREE.Shape in (x, -z) with rounded corners and round holes.
function outline(L, W, r, holes = [], pts = null) {
  const s = new THREE.Shape();
  if (pts) { s.moveTo(pts[0][0], pts[0][1]); for (const [x, y] of pts.slice(1)) s.lineTo(x, y); s.closePath(); }
  else {
    const x0 = -L / 2, x1 = L / 2, y0 = -W / 2, y1 = W / 2;
    s.moveTo(x0 + r, y0); s.lineTo(x1 - r, y0); s.absarc(x1 - r, y0 + r, r, -Math.PI / 2, 0, false);
    s.lineTo(x1, y1 - r); s.absarc(x1 - r, y1 - r, r, 0, Math.PI / 2, false);
    s.lineTo(x0 + r, y1); s.absarc(x0 + r, y1 - r, r, Math.PI / 2, Math.PI, false);
    s.lineTo(x0, y0 + r); s.absarc(x0 + r, y0 + r, r, Math.PI, Math.PI * 1.5, false);
  }
  for (const [hx, hz, hr] of holes) { const h = new THREE.Path(); h.absarc(hx, -hz, hr, 0, Math.PI * 2, true); s.holes.push(h); }
  return s;
}
// The PCB: the outline extruded with a small rounded edge, top face at y0 + T.
function pcbMesh(p, shape, y0, T, colour) {
  const b = 0.12;
  const g = new THREE.ExtrudeGeometry(shape, { depth: T - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: 0, bevelSegments: 2, curveSegments: 16 }).rotateX(-Math.PI / 2).translate(0, y0 + b, 0);
  p.add('pcb', g, mat('pcb', colour, 0, 0.55));
}
// Printed artwork lying on the PCB (top or bottom). Its texture is drawn by silkscreen.py from p.extra.decals and joined by
// apply-decals.mjs. The geometry keeps its UVs (it does not go through norm()), mapping the board's own outline.
function decal(p, name, shape, L, W, y, side, ops, bg, flip = false) {
  const g = new THREE.ShapeGeometry(shape, 16);
  const pos = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) { const v = (pos.getY(i) + W / 2) / W; uv.setXY(i, (pos.getX(i) + L / 2) / L, 1 - v); }   // glTF images start at the top
  if (side === 'top') g.rotateX(-Math.PI / 2); else g.rotateX(Math.PI / 2);
  g.translate(0, y, 0);
  const m = mat(name, 0xffffff, 0, 0.5); m.name = name;
  const mesh = new THREE.Mesh(g, m); mesh.name = name; p.scene.add(mesh);
  (p.extra.decals ||= []).push({ mesh: name, material: name, wMm: L, hMm: W, side, bg, flip, ops });
}
// A small printed label on top of a chip (laser marking), lying flat at height y.
function marking(p, name, w, d, x, z, y, lines, rotY = 0, bg = '#17171a', fg = '#9a9aa2', parent = p.scene, under = false) {
  const g = new THREE.PlaneGeometry(w, d);
  { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i)); }
  g.rotateX(under ? Math.PI / 2 : -Math.PI / 2);
  if (rotY) g.rotateY(rotY);
  g.translate(x, y, z);
  const m = mat(name, 0xffffff, 0, 0.6); m.name = name;
  const mesh = new THREE.Mesh(g, m); mesh.name = name; parent.add(mesh);
  (p.extra.decals ||= []).push({ mesh: name, material: name, wMm: w, hMm: d, side: under ? 'bottom' : 'top', flip: false, bg, ops: lines.map((t, i) => ({ t: 'text', x: 0, z: (i - (lines.length - 1) / 2) * d / (lines.length + 0.6), s: Math.min(d / (lines.length + 0.9), w / (Math.max(t.length, 1) * 0.9)), txt: t, col: fg })) });
}
/** SMD resistor or capacitor (0603 or 0805): a body with tinned ends. */
function passives(p, list, y0) {
  const bodyR = [], bodyC = [], ends = [];
  for (const [kind, x, z, rot = 0, big = false] of list) {
    const l = big ? 2.0 : 1.6, w = big ? 1.25 : 0.8, h = big ? 0.55 : 0.45, e = big ? 0.4 : 0.3;
    const along = rot ? [0, 1] : [1, 0];
    const bx = rot ? w : l, bz = rot ? l : w;
    (kind === 'R' ? bodyR : bodyC).push(box(bx - (rot ? 0 : 2 * e), h, bz - (rot ? 2 * e : 0), x, y0 + h / 2, z));
    for (const s of [-1, 1]) ends.push(box(rot ? w : e, h + 0.02, rot ? e : w, x + along[0] * s * (l / 2 - e / 2), y0 + h / 2, z + along[1] * s * (l / 2 - e / 2)));
  }
  if (bodyR.length) p.add('smd_resistors', merge(bodyR), mat('smd_resistor', 0x1b1b1e, 0, 0.5));
  if (bodyC.length) p.add('smd_capacitors', merge(bodyC), mat('smd_capacitor', 0xb89a6a, 0, 0.55));
  if (ends.length) p.add('smd_ends', merge(ends), mat('smd_tin', 0xd9dbe0, 0.9, 0.3));
}
/** A gull-wing chip (TQFP or SSOP): body, leads on 2 or 4 sides and a pin-1 dot. In a group so it can be turned. */
function chipQ(p, name, { w, d, h = 1.0, pitch, nx, nz, x = 0, z = 0, y0, rot = 0, label = null, under = false }) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot; p.scene.add(g);
  const sgn = under ? -1 : 1, yb = under ? y0 - h : y0;
  const body = p.add(name, smd(w, d, h, 0, 0, yb), mat('chip', 0x1a1a1c, 0, 0.45), g);
  const leads = [], L = 1.0, t = 0.2;
  const yl = under ? y0 - t : y0;
  for (let i = 0; i < nx; i++) { const o = (i - (nx - 1) / 2) * pitch; leads.push(smd(0.22, L, t, o, -d / 2 - L / 2 + 0.2, yl), smd(0.22, L, t, o, d / 2 + L / 2 - 0.2, yl)); }
  for (let i = 0; i < nz; i++) { const o = (i - (nz - 1) / 2) * pitch; leads.push(smd(L, 0.22, t, -w / 2 - L / 2 + 0.2, o, yl), smd(L, 0.22, t, w / 2 + L / 2 - 0.2, o, yl)); }
  p.add(name + '_pins', merge(leads), mat('chip_pins', 0xc8c8cc, 0.9, 0.35), body);
  p.add(name + '_dot', cylY(Math.min(w, d) * 0.06, yb + (under ? -0.01 : h), yb + (under ? -0.04 : h + 0.03), 12, -w / 2 + Math.min(w, d) * 0.18, -d / 2 + Math.min(w, d) * 0.18), mat('pin1_dot', 0x4a4a52, 0, 0.7), body);
  if (label) marking(p, name + '_mark', w * 0.8, d * 0.55, 0, d * 0.08, under ? yb - 0.012 : yb + h + 0.012, label, 0, '#17171a', '#a3a3ab', body, under);
  return g;
}
/** A USB socket: metal shell, a dark mouth with its tongue, and solder tabs. type: 'mini' | 'micro' | 'b'. */
function usbSocket(p, type, x, z, y0, facing = -1) {
  const S = { mini: [9.2, 7.7, 3.9, 6.9, 3.1], micro: [5.6, 7.6, 2.8, 6.9, 1.9], b: [16, 12, 10.9, 8.5, 7.8] }[type];
  const [depth, wide, high, mw, mh] = S, cx = x - facing * 0;
  const g = new THREE.Group(); g.position.set(x, 0, z); p.scene.add(g);
  p.add('usb', smd(depth, wide, high, 0, 0, y0), mat('usb_shell', 0xc8cbd0, 0.9, 0.3), g);
  // the mouth: a trapezoid (mini, micro) or a square with chamfered top corners (B) sunk into the front face
  const hw = mw / 2, hh = mh / 2, ch = type === 'b' ? 1.2 : mh * 0.35;
  const sh = type === 'b'
    ? new THREE.Shape([new THREE.Vector2(-hw, -hh), new THREE.Vector2(hw, -hh), new THREE.Vector2(hw, hh - ch), new THREE.Vector2(hw - ch, hh), new THREE.Vector2(-hw + ch, hh), new THREE.Vector2(-hw, hh - ch)])
    : new THREE.Shape([new THREE.Vector2(-hw + ch, -hh), new THREE.Vector2(hw - ch, -hh), new THREE.Vector2(hw, hh), new THREE.Vector2(-hw, hh)]);
  const mouth = new THREE.ExtrudeGeometry(sh, { depth: depth * 0.75, bevelEnabled: false }).rotateY(facing < 0 ? Math.PI / 2 : -Math.PI / 2).translate(facing * (depth / 2 + 0.02), y0 + high / 2, 0);   // from the front face inwards
  p.add('usb_port', mouth, mat('usb_port', 0x141416, 0, 0.7), g);
  const tw = type === 'b' ? 0.9 : mw * 0.55;
  p.add('usb_tongue', box(depth * 0.7, type === 'b' ? 3.2 : 0.6, tw, facing * (depth * 0.15 + 0.03), y0 + high / 2 + (type === 'b' ? 0 : -0.2), 0), mat('usb_tongue', type === 'b' ? 0xf2f2f0 : 0x2a2a2e, 0, 0.5), g);
  const tabs = [];
  for (const s of [-1, 1]) tabs.push(box(1.6, 0.9, 0.4, -facing * depth * 0.2, y0 + 0.45, s * (wide / 2 + 0.2)), box(1.2, 0.9, 0.4, facing * depth * 0.25, y0 + 0.45, s * (wide / 2 + 0.2)));
  p.add('usb_tabs', merge(tabs), mat('usb_shell_tabs', 0xc8cbd0, 0.9, 0.3), g);
}
/** A tactile switch (6 x 6 or 3 x 4 mm): metal frame, black plunger. */
function tact(p, name, x, z, y0, w = 3.0, d = 4.0, cap = 'dark') {
  p.add(name, smd(w, d, 1.2, x, z, y0), mat('tact_body', 0xeceef1, 0.1, 0.45));
  p.add(name + '_frame', smd(w * 0.92, d * 0.92, 0.12, x, z, y0 + 1.2), mat('tact_frame', 0xc9ccd2, 0.9, 0.3));
  p.add(name + '_cap', cylY(Math.min(w, d) * 0.3, y0 + 1.3, y0 + 1.9, 20, x, z), mat('tact_cap_' + cap, cap === 'white' ? 0xf4f4f2 : 0x26262b, 0, 0.5));
}
/** Male pin headers under the board: one black plastic block per pin, square gold pins with pointed tips. */
function maleHeaders(p, rows, y0, top, colour = 0x151517, pinTip = 0.9) {
  const plastic = [], pins = [], ringsT = [], ringsB = [], sq = [];
  for (const r of rows) {
    const n = r.names.length, span = (n - 1) * PITCH;
    r.names.forEach((nm, i) => {
      const x = -span / 2 + i * PITCH;
      plastic.push(box(PITCH - 0.12, y0, PITCH - 0.1, x, y0 / 2, r.z));
      pins.push(box(0.64, top + pinTip - (LEG_BOTTOM + 0.4), 0.64, x, (LEG_BOTTOM + 0.4 + top + pinTip) / 2, r.z));
      pins.push(norm(new THREE.ConeGeometry(0.45, 0.4, 4).rotateY(Math.PI / 4).rotateX(Math.PI).translate(x, LEG_BOTTOM + 0.2, r.z)));
      ringsT.push(norm(new THREE.CylinderGeometry(0.85, 0.85, 0.05, 12).translate(x, top + 0.025, r.z)));
      ringsB.push(norm(new THREE.CylinderGeometry(0.85, 0.85, 0.05, 12).translate(x, y0 - 0.025, r.z)));
      if (r.square === i) sq.push(box(1.7, 0.06, 1.7, x, top + 0.03, r.z));
      p.legs.push({ name: nm, mesh: 'pins', x: +x.toFixed(3), z: +r.z.toFixed(3), yBottom: LEG_BOTTOM });
    });
  }
  p.add('header_plastic', merge(plastic), mat('header_plastic', colour, 0, 0.6));
  p.add('pins', merge(pins), mat('pins', 0xd4af37, 0.85, 0.32));
  p.add('pads', merge(ringsT, ringsB, sq), mat('pads', 0xd8b25a, 0.9, 0.3));
}
// Silkscreen helpers: every position is in board millimetres (x along the board, z across, like the model).
const T = (x, z, s, txt, rot = 0, extra = {}) => ({ t: 'text', x, z, s, txt, rot, ...extra });
const pinLabels = (names, z, dz, s = 0.95, rot = 90, map = (n) => n) => names.map((n, i) => T(-((names.length - 1) * PITCH) / 2 + i * PITCH, z + dz, s, map(n), rot));
// copper traces: tidy 45-degree runs from a point to each target
function traces(from, targets, lw = 0.25) {
  return targets.map(([tx, tz], i) => {
    const fx = from[0] + ((i % 5) - 2) * 0.5, fz = from[1] + (Math.floor(i / 5) - 1) * 0.5;
    const dz = tz - fz, mx = fx + Math.sign(tx - fx) * Math.min(Math.abs(tx - fx), Math.abs(dz) * 0.5);
    return { t: 'line', pts: [[fx, fz], [mx, fz + Math.sign(dz) * Math.abs(mx - fx)], [mx, tz - Math.sign(dz) * 1.2], [tx, tz]], lw, trace: true };
  });
}


// ---------------------------------------------------------------- 0. Arduino Uno R3 (the kit board), rebuilt with full detail in 4.17
// Same size, origin, header pin positions and part names as the set 1 model, so the Uno page, the quiz and the workbench still fit.
function uno() {
  const p = new Part('arduino_uno');
  const BW = 68.58, BD = 53.34, TH = 1.6, cx = BW / 2, cy = BD / 2;
  const X = (xb) => xb - cx, Z = (yb) => -(yb - cy);
  const bbox = (xb0, xb1, yb0, yb1, y0, y1) => box(xb1 - xb0, y1 - y0, yb1 - yb0, X((xb0 + xb1) / 2), (y0 + y1) / 2, Z((yb0 + yb1) / 2));
  const pts = [[0, 0], [64.52, 0], [66.04, 1.52], [66.04, 12.95], [68.58, 15.49], [68.58, 48.26], [66.04, 50.8], [66.04, 51.82], [64.52, 53.34], [0, 53.34]].map(([x, y]) => [x - cx, y - cy]);
  const holeList = [[13.97, 2.54], [15.24, 50.8], [66.04, 7.62], [66.04, 35.56]].map(([x, y]) => [X(x), Z(y), 1.6]);
  const sh = outline(BW, BD, 0, holeList, pts), MASK = 0x00878f;
  pcbMesh(p, sh, 0, TH, MASK);
  const HH = 8.5, mil = 0.0254;
  const rows = [
    { yb: 50.8, x0: 740 * mil, names: ['SCL', 'SDA', 'AREF', 'GND', 'D13', 'D12', 'D11', 'D10', 'D9', 'D8'] },
    { yb: 50.8, x0: 1800 * mil, names: ['D7', 'D6', 'D5', 'D4', 'D3', 'D2', 'D1', 'D0'] },
    { yb: 2.54, x0: 1100 * mil, names: ['NC', 'IOREF', 'RESET', '3V3', '5V', 'GND1', 'GND2', 'VIN'] },
    { yb: 2.54, x0: 2000 * mil, names: ['A0', 'A1', 'A2', 'A3', 'A4', 'A5'] }];
  const hdr = [], hol = [], pins = [], ops = [];
  const PWM = ['D3', 'D5', 'D6', 'D9', 'D10', 'D11'];
  const lbl = (nm) => (PWM.includes(nm) ? '~' : '') + nm.replace(/^D/, '').replace(/^GND\d$/, 'GND').replace('3V3', '3.3V').replace('VIN', 'Vin').replace('NC', '');
  for (const r of rows) {
    r.names.forEach((nm, i) => {
      const xb = r.x0 + i * PITCH;
      hdr.push(bbox(xb - 1.22, xb + 1.22, r.yb - 1.25, r.yb + 1.25, TH, TH + HH));
      hol.push(box(0.9, 0.04, 0.9, X(xb), TH + HH + 0.01, Z(r.yb)));
      pins.push({ name: nm, x: +X(xb).toFixed(3), z: +Z(r.yb).toFixed(3), yTop: TH + HH });
      const t = lbl(nm); if (t) ops.push(T(X(xb), Z(r.yb) + (r.yb > 26 ? 2.7 : -2.7), 0.95, nm === 'D1' ? 'TX>1' : nm === 'D0' ? 'RX<0' : t, 90));
    });
  }
  p.add('headers', merge(hdr), mat('header_plastic', 0x151517, 0, 0.6));
  p.add('header_holes', merge(hol), mat('header_holes', 0x2a2620, 0.3, 0.6));
  usbSocket(p, 'b', X(1.8), Z(38.1), TH, -1);
  p.add('barrel_jack', bbox(-1.8, 12.4, 3.1, 12.1, TH, TH + 10.9), mat('jack_plastic', 0x161618, 0, 0.55));
  p.add('barrel_jack_hole', new THREE.CylinderGeometry(3.1, 3.1, 8, 28).rotateZ(Math.PI / 2).translate(X(1.95), TH + 6.4, Z(7.6)), mat('jack_hole', 0x060607, 0, 0.8));
  p.add('barrel_jack_pin', new THREE.CylinderGeometry(1.0, 1.0, 8.4, 16).rotateZ(Math.PI / 2).translate(X(2.3), TH + 6.4, Z(7.6)), mat('jack_pin', 0xc8c8cc, 0.9, 0.3));
  // ATmega328P in its DIP-28 socket: the socket stays on the board when "Take it apart" lifts the chip
  const c0 = 28.6, c1 = 64.1, cyb = 12.7, cxm = X((c0 + c1) / 2);
  p.add('chip_socket', bbox(c0 - 0.8, c1 + 0.8, cyb - 5.0, cyb + 5.0, TH, TH + 1.9), mat('socket', 0x202024, 0, 0.6));
  const notch = new THREE.CylinderGeometry(1.0, 1.0, 0.4, 20, 1, false, 0, Math.PI).rotateY(-Math.PI / 2).translate(X(c1) - 0.02, TH + 1.9 + 3.3 - 0.18, Z(cyb));
  const chip = p.add('chip', merge(bbox(c0, c1, cyb - 3.7, cyb + 3.7, TH + 2.4, TH + 2.4 + 3.3)), mat('chip', 0x1a1a1c, 0, 0.42));
  p.add('chip_notch', notch, mat('chip_notch', 0x0c0c0e, 0, 0.6), chip);
  const cp = [];
  for (let i = 0; i < 14; i++) for (const s2 of [-1, 1]) {
    const xb = (c0 + c1) / 2 + (i - 6.5) * PITCH, zc = Z(cyb + s2 * 3.81);
    cp.push(box(1.3, 0.25, 0.5, X(xb), TH + 3.4, Z(cyb + s2 * 3.95)), box(0.46, 2.2, 0.25, X(xb), TH + 2.35, zc));
  }
  p.add('chip_pins', merge(cp), mat('chip_pins', 0xc8c8cc, 0.9, 0.35));
  marking(p, 'chip_mark', 22, 4.2, cxm - 2, Z(cyb), TH + 2.4 + 3.31, ['ATMEGA328P-PU', '2236'], 0, '#1a1a1c', '#a3a3ab', chip);
  chipQ(p, 'usb_chip', { w: 5, d: 5, h: 0.9, pitch: 0.5, nx: 8, nz: 8, x: X(22.5), z: Z(37.5), y0: TH, rot: Math.PI / 4, label: ['16U2'] });
  p.add('crystal', merge(box(3.7, 3.5, 9.0, X(15.35), TH + 1.75, Z(31.5)), cylY(1.85, TH, TH + 3.5, 20, X(15.35), Z(27.0)), cylY(1.85, TH, TH + 3.5, 20, X(15.35), Z(36.0))), mat('crystal_can', 0xd4d7dc, 0.9, 0.28));
  marking(p, 'crystal_mark', 7, 2.2, X(15.35), Z(31.5), TH + 3.52, ['16.000'], Math.PI / 2, '#d4d7dc', '#55585e', p.scene.getObjectByName('crystal'));
  tact(p, 'reset_button', X(6.2), Z(49.3), TH, 6, 6);
  p.scene.getObjectByName('reset_button_cap').name = 'reset_cap';
  p.add('capacitors', merge(cylY(3.15, TH, TH + 6.0, 28, X(14.5), Z(18.0)), cylY(3.15, TH, TH + 6.0, 28, X(21.5), Z(18.0))), mat('smd_cap', 0xc4c7cc, 0.85, 0.32));
  p.add('capacitor_tops', merge(cylY(3.0, TH + 6.0, TH + 6.05, 28, X(14.5), Z(18.0)), cylY(3.0, TH + 6.0, TH + 6.05, 28, X(21.5), Z(18.0))), mat('cap_top', 0x1b1b1e, 0, 0.5), p.scene.getObjectByName('capacitors'));
  p.add('regulator', bbox(8.5, 15.0, 22.0, 25.5, TH, TH + 1.6), mat('regulator', 0x1a1a1c, 0, 0.5));
  p.add('regulator_tab', bbox(10.2, 13.3, 25.5, 26.7, TH, TH + 0.2), mat('regulator_tab', 0xc8c8cc, 0.9, 0.35));
  chipQ(p, 'opamp', { w: 4.9, d: 3.9, h: 1.5, pitch: 1.27, nx: 4, nz: 0, x: X(25.0), z: Z(24.0), y0: TH, label: ['LM358'] });
  p.add('resonator', bbox(46.0, 49.2, 20.5, 21.8, TH, TH + 1.0), mat('resonator', 0x3a8fd6, 0, 0.45));
  p.add('polyfuse', bbox(6.0, 9.2, 28.0, 29.6, TH, TH + 1.0), mat('polyfuse', 0x2e7d32, 0, 0.5));
  const icsp = (name, x0, y0b) => {
    p.add(name, bbox(x0 - 0.98, x0 + 3.52, y0b - 0.98, y0b + 6.06, TH, TH + 2.5), mat('icsp_plastic', 0x151517, 0, 0.6));
    const ip = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) ip.push(bbox(x0 + j * PITCH - 0.32, x0 + j * PITCH + 0.32, y0b + i * PITCH - 0.32, y0b + i * PITCH + 0.32, TH + 2.5, TH + 8.3));
    p.add(name + '_pins', merge(ip), mat('icsp_pins', 0xd4af37, 0.85, 0.32));
  };
  icsp('icsp', 62.7, 25.4); icsp('icsp_usb', 30.5, 41.0);
  p.add('led_power', bbox(57.6, 59.4, 37.0, 37.9, TH, TH + 0.6), mat('led_power', 0x35d05a, 0, 0.35));
  p.add('led_l', bbox(27.0, 28.8, 43.2, 44.1, TH, TH + 0.6), mat('led_l', 0xf2a01e, 0, 0.35));
  p.add('led_tx', bbox(27.0, 28.8, 36.8, 37.7, TH, TH + 0.6), mat('led_tx', 0xf2a01e, 0, 0.35));
  p.add('led_rx', bbox(27.0, 28.8, 34.8, 35.7, TH, TH + 0.6), mat('led_rx', 0xf2a01e, 0, 0.35));
  passives(p, [['R', X(30.6), Z(43.6), 0], ['R', X(30.6), Z(37.2), 0], ['R', X(30.6), Z(35.2), 0], ['R', X(55.4), Z(37.4), 0], ['C', X(44), Z(19.5), 1], ['C', X(51), Z(19.5), 1], ['R', X(18.8), Z(42.5), 1], ['R', X(18.8), Z(40), 1], ['C', X(26), Z(31.5), 0], ['C', X(9.0), Z(31.5), 0, true], ['R', X(41), Z(28.5), 0], ['C', X(37), Z(31), 1], ['R', X(60.5), Z(21.5), 1], ['C', X(33.8), Z(21.5), 0]], TH);
  ops.push(T(X(52.5), Z(45.6), 1.6, 'DIGITAL (PWM~)', 0), T(X(36.8), Z(8.4), 1.5, 'POWER', 0), T(X(57.2), Z(8.4), 1.5, 'ANALOG IN', 0),
    T(X(47), Z(40.4), 5.0, 'UNO', 0), T(X(47), Z(35.4), 1.6, 'R3', 0), T(X(58.5), Z(39.4), 0.9, 'ON'), T(X(25.0), Z(43.6), 0.9, 'L'), T(X(25.0), Z(37.2), 0.9, 'TX'), T(X(25.0), Z(35.2), 0.9, 'RX'),
    T(X(64.2), Z(33.9), 1.0, 'ICSP', 90), T(X(6.2), Z(44.8), 0.9, 'RESET'), T(X(32.2), Z(48.0), 0.8, 'ICSP', 0),
    { t: 'rect', x: X(46.35), z: Z(12.7), w: 37.6, h: 10.6, lw: 0.2 }, { t: 'rect', x: X(14.5), z: Z(18), w: 7.2, h: 7.2, lw: 0.2 }, { t: 'rect', x: X(21.5), z: Z(18), w: 7.2, h: 7.2, lw: 0.2 },
    ...traces([X(46), Z(12.7)], pins.filter((_, i) => i % 2 === 0).map((q) => [q.x, q.z])), ...traces([X(22.5), Z(37.5)], [[X(1), Z(38)], [X(30), Z(12)], [X(31), Z(44)]]));
  decal(p, 'silk_top', sh, BW, BD, TH + 0.006, 'top', ops, '#' + MASK.toString(16).padStart(6, '0'));
  decal(p, 'silk_bottom', sh, BW, BD, -0.006, 'bottom', [T(0, -2, 3.0, 'UNO R3'), T(0, 3, 1.4, 'MADE IN ITALY'), ...traces([0, 0], pins.filter((_, i) => i % 2 === 1).map((q) => [q.x, q.z]))], '#' + MASK.toString(16).padStart(6, '0'), false);
  p.extra.pins = pins;
  p.extra.pcbSizeMm = [68.6, 1.6, 53.4];
  p.checks = [{ meshes: ['pcb'], expect: [68.58, 1.6, 53.34], what: 'PCB' }];
  src(p, 'DATASHEET', ['Arduino-Uno-R3-A000066.pdf page 11: board 68.58 x 53.34 mm, holes at (13.97, 2.54), (15.24, 50.80), (66.04, 7.62), (66.04, 35.56). Checked 1 Dec 2026.',
    'Rebuilt with full detail on 2 Dec 2026 (4.17): ATmega328P in its DIP-28 socket, 16U2, 16 MHz crystal, regulator, LM358, ICSP headers, LEDs and the printed labels. Header pin positions follow the standard Uno R3 footprint; other part positions follow photos of the board and are approximate.']);
  p.notes.push('Origin is the centre of the bottom face of the PCB. USB/barrel jack are at -X and overhang the PCB edge; digital header row is at -Z, power/analog row at +Z. Pin names and positions are in extra.pins.');
  return p;
}

// ---------------------------------------------------------------- 1. Arduino Nano (classic, ATmega328P)
function nano() {
  const p = new Part('arduino_nano');
  const L = 45, W = 18, TH = 1.6, y0 = 2.5, top = y0 + TH;
  const rowA = ['D13', '3V3', 'AREF', 'A0', 'A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7', '5V', 'RST_A', 'GND_A', 'VIN'];
  const rowB = ['D12', 'D11', 'D10', 'D9', 'D8', 'D7', 'D6', 'D5', 'D4', 'D3', 'D2', 'GND_B', 'RST_B', 'RX0', 'TX1'];
  const holes = [[-L / 2 + 1.27, -W / 2 + 1.27, 0.86], [L / 2 - 1.27, -W / 2 + 1.27, 0.86], [-L / 2 + 1.27, W / 2 - 1.27, 0.86], [L / 2 - 1.27, W / 2 - 1.27, 0.86]];
  const sh = outline(L, W, 0.6, holes), MASK = 0x0e5c8c;
  pcbMesh(p, sh, y0, TH, MASK);
  maleHeaders(p, [{ z: -7.62, names: rowA, square: 0 }, { z: 7.62, names: rowB, square: 14 }], y0, top);
  const pinX = (i) => -17.78 + i * PITCH;
  usbSocket(p, 'mini', -L / 2 + 3.4, 0, top, -1);
  chipQ(p, 'chip', { w: 7, d: 7, pitch: 0.8, nx: 8, nz: 8, x: 5.5, z: 0, y0: top, rot: Math.PI / 4, label: ['ATMEGA328P', 'AU 2236'] });
  tact(p, 'reset_button', -2.6, -3.6, top, 3.0, 4.0);
  p.add('crystal', smd(3.2, 1.3, 0.8, -3.0, 3.6, top), mat('crystal', 0xd9c9a3, 0, 0.5));
  p.add('led_tx', smd(1.6, 0.8, 0.5, -9.0, 4.4, top), mat('led_tx', 0xff5030, 0, 0.35));
  p.add('led_rx', smd(1.6, 0.8, 0.5, -9.0, 2.9, top), mat('led_rx', 0xff5030, 0, 0.35));
  p.add('led_power', smd(1.6, 0.8, 0.5, -9.0, -2.9, top), mat('led_power', 0x2fd05a, 0, 0.35));
  p.add('led_l', smd(1.6, 0.8, 0.5, -9.0, -4.4, top), mat('led_l', 0xf2a01e, 0, 0.35));
  passives(p, [['R', -9.0, 1.2, 0], ['R', -9.0, -1.2, 0], ['R', -6.4, 4.4, 1], ['R', -6.4, -4.4, 1], ['C', 1.2, 4.6, 0], ['C', 1.2, -4.6, 0], ['C', 10.4, 4.0, 1], ['C', 10.4, -4.0, 1], ['R', 12.3, 0, 1], ['C', -12.3, 3.8, 1, true]], top);
  const icsp = [];
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) icsp.push(norm(new THREE.CylinderGeometry(0.85, 0.85, 0.05, 12).translate(L / 2 - 4.0 + j * PITCH, top + 0.025, (i - 1) * PITCH)));
  p.add('icsp_pads', merge(icsp), mat('icsp_pads', 0xd8b25a, 0.9, 0.3));
  // underside: USB to serial chip, regulator, Schottky diode, more passives
  chipQ(p, 'usb_chip', { w: 10.2, d: 5.3, h: 1.6, pitch: 0.65, nx: 14, nz: 0, x: 4.5, z: 0, y0, under: true, label: ['FT232RL', '2213-C'] });
  p.add('regulator', smd(6.5, 3.5, 1.6, -9.5, 2.5, y0 - 1.6), mat('regulator', 0x1a1a1c, 0, 0.5));
  p.add('regulator_tab', smd(3.0, 1.2, 0.2, -9.5, 4.9, y0 - 0.2), mat('regulator_tab', 0xc8c8cc, 0.9, 0.35));
  marking(p, 'regulator_mark', 5, 2.2, -9.5, 2.5, y0 - 1.612, ['LM1117', 'IMP-5.0'], 0, '#17171a', '#9a9aa2', p.scene, true);
  p.add('diode', smd(3.6, 1.6, 1.0, -9.5, -3.0, y0 - 1.0), mat('diode', 0x1a1a1c, 0, 0.5));
  passives(p, [['C', -3.6, 4.4, 1], ['C', -3.6, -4.4, 1], ['R', 12, 3.6, 0], ['R', 12, -3.6, 0]], y0 - 0.45);
  for (const n of ['smd_resistors', 'smd_capacitors', 'smd_ends']) { const all = p.scene.children.filter((o) => o.name === n); if (all.length > 1) all[1].name = n + '_bottom'; }
  // printed artwork
  const pads = [...rowA.map((_, i) => [pinX(i), -7.62]), ...rowB.map((_, i) => [pinX(i), 7.62])];
  const topOps = [
    ...traces([5.5, 0], pads.filter((_, i) => i % 2 === 0)),
    ...pinLabels(rowA, -7.62, 2.75, 0.8, 90, (n) => n.replace(/_.$/, '').replace('RST', 'RST')),
    ...pinLabels(rowB, 7.62, -2.75, 0.8, 90, (n) => n.replace(/_.$/, '')),
    T(-9.0, 5.6, 0.7, 'TX'), T(-9.0, 1.7 + 0.4, 0.7, 'RX', 0, { dz: 0 }), T(-11.2, -2.9, 0.7, 'POW'), T(-11.0, -4.4, 0.7, 'L'),
    T(L / 2 - 2.7, -4.2, 0.7, 'ICSP'), T(-2.6, -6.0, 0.7, 'RESET'),
    { t: 'rect', x: 5.5, z: 0, w: 11.5, h: 11.5, lw: 0.15, rot: 45 },
  ];
  const botOps = [...traces([4.5, 0], pads.filter((_, i) => i % 2 === 1)), T(-3.6, -4.6, 1.0, 'NANO V3.0'), T(-9.5, -5.4, 0.8, '5V REG'),
    ...pinLabels(rowA, -7.62, 2.75, 0.8, 90, (n) => n.replace(/_.$/, '')), ...pinLabels(rowB, 7.62, -2.75, 0.8, 90, (n) => n.replace(/_.$/, ''))];
  decal(p, 'silk_top', sh, L, W, top + 0.006, 'top', topOps, '#' + MASK.toString(16).padStart(6, '0'));
  decal(p, 'silk_bottom', sh, L, W, y0 - 0.006, 'bottom', botOps, '#' + MASK.toString(16).padStart(6, '0'), false);
  p.checks = [{ meshes: ['pcb'], expect: [45, 1.6, 18], what: 'PCB' }];
  src(p, 'DATASHEET', [
    'Arduino Nano A000005 docs and datasheet (docs.arduino.cc/hardware/nano): board 18 x 45 mm, weight 7 g, Mini-B USB, ATmega328 at 16 MHz. Checked 2 Dec 2026.',
    'Two rows of 15 pins, 0.6 inch (15.24 mm) apart, 2.54 mm pitch (DIP-30 footprint); pin names printed as on the board.',
    'Chip, LED and button positions follow photos of the classic board and are approximate; PCB thickness 1.6 mm is the usual value, not from the datasheet.']);
  p.notes.push('Origin is the breadboard surface under the middle of the board; pins go down to y = -6 into the breadboard. USB at -X. Row D13...VIN at -Z, row D12...TX1 at +Z, numbered from the USB end. The FT232RL USB chip and the regulator are on the underside, as on the real board.');
  return p;
}

// ---------------------------------------------------------------- 2. Arduino Mega 2560 Rev3
function mega() {
  const p = new Part('arduino_mega2560');
  const BW = 101.52, BD = 53.34, TH = 1.6, cx = BW / 2, cy = BD / 2;
  const X = (xb) => xb - cx, Z = (yb) => -(yb - cy);
  const bbox = (xb0, xb1, yb0, yb1, y0, y1) => box(xb1 - xb0, y1 - y0, yb1 - yb0, X((xb0 + xb1) / 2), (y0 + y1) / 2, Z((yb0 + yb1) / 2));
  const pts = [[0, 0], [99.06, 0], [101.52, 2.54], [101.52, 50.8], [99.06, 53.34], [0, 53.34]].map(([x, y]) => [x - cx, y - cy]);
  const holeList = [[13.97, 2.54], [15.24, 50.8], [66.04, 7.62], [66.04, 35.56], [90.17, 50.8], [96.52, 2.54]].map(([x, y]) => [X(x), Z(y), 1.6]);
  const sh = outline(BW, BD, 0, holeList, pts), MASK = 0x00808a;
  pcbMesh(p, sh, 0, TH, MASK);
  const HH = 8.5, mil = 0.0254;
  const D = (a, b) => Array.from({ length: Math.abs(b - a) + 1 }, (_, i) => 'D' + (a < b ? a + i : a - i));
  const rows = [
    { yb: 50.8, x0: 740 * mil, names: ['SCL', 'SDA', 'AREF', 'GND', ...D(13, 8)] },
    { yb: 50.8, x0: 1800 * mil, names: D(7, 0) },
    { yb: 50.8, x0: 2600 * mil, names: D(14, 21) },
    { yb: 2.54, x0: 1100 * mil, names: ['NC', 'IOREF', 'RESET', '3V3', '5V', 'GND1', 'GND2', 'VIN'] },
    { yb: 2.54, x0: 2000 * mil, names: Array.from({ length: 8 }, (_, i) => 'A' + i) },
    { yb: 2.54, x0: 2400 * mil, names: Array.from({ length: 8 }, (_, i) => 'A' + (8 + i)) }];
  const hdr = [], hol = [], pins = [], ops = [];
  const lbl = (nm) => nm.replace(/^D/, '').replace(/^GND\d$/, 'GND').replace('3V3', '3.3V').replace('VIN', 'Vin');
  for (const r of rows) {
    const n = r.names.length;
    hdr.push(bbox(r.x0 - 1.27, r.x0 + (n - 1) * PITCH + 1.27, r.yb - 1.27, r.yb + 1.27, TH, TH + HH));
    r.names.forEach((nm, i) => { const xb = r.x0 + i * PITCH; hol.push(box(0.9, 0.04, 0.9, X(xb), TH + HH + 0.01, Z(r.yb))); pins.push({ name: nm, x: +X(xb).toFixed(3), z: +Z(r.yb).toFixed(3), yTop: TH + HH }); ops.push(T(X(xb), Z(r.yb) + (r.yb > 26 ? 2.6 : -2.6), 0.9, lbl(nm), 90)); });
  }
  const dx = [3800 * mil, 3900 * mil], dy0 = 47.0;
  hdr.push(bbox(dx[0] - 1.27, dx[1] + 1.27, dy0 - 17 * PITCH - 1.27, dy0 + 1.27, TH, TH + HH));
  for (let i = 0; i < 18; i++) for (let j = 0; j < 2; j++) {
    const nm = i === 0 ? (j ? '5V_B' : '5V_A') : i === 17 ? (j ? 'GND_D' : 'GND_C') : 'D' + (22 + (i - 1) * 2 + j);
    const xb = dx[j], yb = dy0 - i * PITCH;
    hol.push(box(0.9, 0.04, 0.9, X(xb), TH + HH + 0.01, Z(yb))); pins.push({ name: nm, x: +X(xb).toFixed(3), z: +Z(yb).toFixed(3), yTop: TH + HH });
    ops.push(T(X(xb) + (j ? 2.4 : -2.4), Z(yb), 0.85, nm.replace(/_.$/, '').replace(/^D/, ''), 0));
  }
  p.add('headers', merge(hdr), mat('header_plastic', 0x151517, 0, 0.6));
  p.add('header_holes', merge(hol), mat('header_holes', 0x2a2620, 0.3, 0.6));
  usbSocket(p, 'b', X(1.8), Z(38.1), TH, -1);
  // barrel jack: black body with a round mouth and the centre pin
  p.add('barrel_jack', bbox(-1.8, 12.4, 3.1, 12.1, TH, TH + 10.9), mat('jack_plastic', 0x161618, 0, 0.55));
  p.add('barrel_jack_hole', new THREE.CylinderGeometry(3.1, 3.1, 8, 28).rotateZ(Math.PI / 2).translate(X(1.95), TH + 6.4, Z(7.6)), mat('jack_hole', 0x060607, 0, 0.8));
  p.add('barrel_jack_pin', new THREE.CylinderGeometry(1.0, 1.0, 8.4, 16).rotateZ(Math.PI / 2).translate(X(2.3), TH + 6.4, Z(7.6)), mat('jack_pin', 0xc8c8cc, 0.9, 0.3));
  chipQ(p, 'chip', { w: 14, d: 14, pitch: 0.5, nx: 25, nz: 25, x: X(55), z: Z(25), y0: TH, rot: Math.PI / 4, label: ['ATMEGA2560', '16AU 2241'] });
  chipQ(p, 'usb_chip', { w: 5, d: 5, h: 0.9, pitch: 0.5, nx: 8, nz: 8, x: X(22.5), z: Z(37.5), y0: TH, label: ['16U2'] });
  p.add('crystal', merge(box(11.4, 3.5, 4.6, X(42), TH + 1.75, Z(18)), cylY(2.3, TH, TH + 3.5, 20, X(36.3), Z(18)), cylY(2.3, TH, TH + 3.5, 20, X(47.7), Z(18))), mat('crystal_can', 0xd4d7dc, 0.9, 0.28));
  marking(p, 'crystal_mark', 8, 2.4, X(42), Z(18), TH + 3.52, ['16.000'], 0, '#d4d7dc', '#55585e');
  tact(p, 'reset_button', X(6.2), Z(49.3), TH, 6, 6);
  p.add('capacitors', merge(cylY(3.15, TH, TH + 6.0, 28, X(14.5), Z(18.0)), cylY(3.15, TH, TH + 6.0, 28, X(21.5), Z(18.0))), mat('smd_cap', 0xc4c7cc, 0.85, 0.32));
  p.add('capacitor_tops', merge(cylY(3.0, TH + 6.0, TH + 6.05, 28, X(14.5), Z(18.0)), cylY(3.0, TH + 6.0, TH + 6.05, 28, X(21.5), Z(18.0))), mat('cap_top', 0x1b1b1e, 0, 0.5));
  p.add('regulator', bbox(8.5, 15.0, 22.8, 26.3, TH, TH + 1.6), mat('regulator', 0x1a1a1c, 0, 0.5));
  p.add('polyfuse', bbox(28.0, 31.2, 44.0, 45.6, TH, TH + 1.0), mat('polyfuse', 0x2e7d32, 0, 0.5));
  const icsp = (name, x0, y0b) => {
    p.add(name, bbox(x0 - 0.98, x0 + 4.1, y0b - 0.98, y0b + 6.6, TH, TH + 2.5), mat('icsp_plastic', 0x151517, 0, 0.6));
    const ip = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) ip.push(bbox(x0 + j * PITCH - 0.32, x0 + j * PITCH + 0.32, y0b + i * PITCH - 0.32, y0b + i * PITCH + 0.32, TH + 2.5, TH + 8.3));
    p.add(name + '_pins', merge(ip), mat('icsp_pins', 0xd4af37, 0.85, 0.32));
  };
  icsp('icsp', 85.0, 25.4); icsp('icsp_usb', 30.5, 42.0);
  p.add('led_power', bbox(72.0, 73.8, 37.0, 37.9, TH, TH + 0.6), mat('led_power', 0x35d05a, 0, 0.35));
  p.add('led_l', bbox(27.0, 28.8, 31.0, 31.9, TH, TH + 0.6), mat('led_l', 0xf2a01e, 0, 0.35));
  p.add('led_tx', bbox(27.0, 28.8, 29.0, 29.9, TH, TH + 0.6), mat('led_tx', 0xf2a01e, 0, 0.35));
  p.add('led_rx', bbox(27.0, 28.8, 27.0, 27.9, TH, TH + 0.6), mat('led_rx', 0xf2a01e, 0, 0.35));
  passives(p, [['R', X(31), Z(31.4), 0], ['R', X(31), Z(29.4), 0], ['R', X(31), Z(27.4), 0], ['R', X(75), Z(37.4), 0], ['C', X(46), Z(33), 1], ['C', X(64), Z(33), 1], ['C', X(46), Z(14), 1], ['C', X(64), Z(14), 1], ['R', X(18.5), Z(31), 0], ['R', X(18.5), Z(29), 0], ['C', X(26), Z(34), 0], ['C', X(9.5), Z(29.5), 0, true], ['R', X(80), Z(30), 1], ['C', X(55), Z(36), 0]], TH);
  ops.push(T(X(24), Z(44), 2.2, 'DIGITAL (PWM~)', 0), T(X(77), Z(44), 1.8, 'COMMUNICATION', 0), T(X(36.8), Z(8.6), 1.6, 'POWER', 0), T(X(62), Z(8.6), 1.6, 'ANALOG IN', 0),
    T(X(62), Z(42.5), 4.0, 'MEGA 2560', 0, { bold: true }), T(X(73), Z(39.3), 0.9, 'ON'), T(X(25.5), Z(31.4), 0.9, 'L'), T(X(25.5), Z(29.4), 0.9, 'TX'), T(X(25.5), Z(27.4), 0.9, 'RX'),
    T(X(87), Z(33.5), 1.0, 'ICSP'), T(X(6.2), Z(44.6), 1.0, 'RESET'),
    { t: 'rect', x: X(55), z: Z(25), w: 22, h: 22, lw: 0.2, rot: 45 }, { t: 'rect', x: X(14.5), z: Z(18), w: 7.2, h: 7.2, lw: 0.2 }, { t: 'rect', x: X(21.5), z: Z(18), w: 7.2, h: 7.2, lw: 0.2 },
    ...traces([X(55), Z(25)], pins.filter((_, i) => i % 3 === 0).map((q) => [q.x, q.z])));
  decal(p, 'silk_top', sh, BW, BD, TH + 0.006, 'top', ops, '#' + MASK.toString(16).padStart(6, '0'));
  decal(p, 'silk_bottom', sh, BW, BD, -0.006, 'bottom', [T(0, 0, 3.0, 'MEGA 2560 REV3'), T(0, 5, 1.6, 'MADE IN ITALY'), ...traces([0, 0], pins.filter((_, i) => i % 3 === 1).map((q) => [q.x, q.z]))], '#' + MASK.toString(16).padStart(6, '0'), false);
  p.extra.pins = pins;
  p.checks = [{ meshes: ['pcb'], expect: [101.52, 1.6, 53.34], what: 'PCB' }];
  src(p, 'DATASHEET', [
    'Arduino Mega 2560 Rev3 (A000067) tech specs: length 101.52 mm, width 53.3 mm, weight 37 g; 54 digital pins (15 PWM), 16 analog inputs. Checked 2 Dec 2026.',
    'Left half uses the Uno R3 shape and header positions (shield compatible); the extra headers and the right-hand double row follow the standard Mega layout. Chip and part positions follow photos of the board and are approximate.']);
  p.notes.push('Origin is the centre of the bottom face of the PCB, like the Uno. USB and barrel jack at -X. Header pin names are in extra.pins.');
  return p;
}

// ---------------------------------------------------------------- 3. ESP32-DevKitC V4 (ESP32-WROOM-32E)
function esp32() {
  const p = new Part('esp32_devkitc');
  const L = 54.4, W = 27.9, TH = 1.6, y0 = 2.5, top = y0 + TH;
  const j2 = ['3V3', 'EN', 'VP', 'VN', 'IO34', 'IO35', 'IO32', 'IO33', 'IO25', 'IO26', 'IO27', 'IO14', 'IO12', 'GND_J2', 'IO13', 'D2', 'D3', 'CMD', '5V'];
  const j3 = ['GND_1', 'IO23', 'IO22', 'TX', 'RX', 'IO21', 'GND_2', 'IO19', 'IO18', 'IO5', 'IO17', 'IO16', 'IO4', 'IO0', 'IO2', 'IO15', 'D1', 'D0', 'CLK'];
  const rA = [...j2].reverse(), rB = [...j3].reverse();
  const holes = [[-L / 2 + 2.0, -W / 2 + 2.0, 1.1], [-L / 2 + 2.0, W / 2 - 2.0, 1.1]];
  const sh = outline(L, W, 1.0, holes), MASK = 0x121214;
  pcbMesh(p, sh, y0, TH, MASK);
  maleHeaders(p, [{ z: -12.7, names: rA, square: 18 }, { z: 12.7, names: rB, square: 18 }], y0, top);
  // the module: 18 x 25.5 x 3.1 mm. Blue PCB, metal can over the chip, printed antenna at the end
  const mx = L / 2 - 25.5 / 2 + 0.5;
  p.add('module_pcb', smd(25.5, 18, 0.8, mx, 0, top), mat('module_pcb', 0x22305e, 0, 0.5));
  const cx0 = mx - 25.5 / 2 + 0.6 + 8.8;
  p.add('shield', merge(smd(17.6, 16.0, 2.2, cx0, 0, top + 0.8), smd(17.2, 15.6, 0.1, cx0, 0, top + 3.0)), mat('shield', 0xd8dbe0, 0.95, 0.24));
  marking(p, 'shield_mark', 15, 10, cx0, 0, top + 3.11, ['ESP32-WROOM-32E', '', 'Wi-Fi + Bluetooth', '', 'N4'], -Math.PI / 2, '#d8dbe0', '#4b4e55');
  const castM = [];
  for (let i = 0; i < 14; i++) for (const s of [-1, 1]) castM.push(box(0.9, 0.82, 0.5, mx - 25.5 / 2 + 1.5 + i * 1.27, top + 0.41, s * 8.85));
  p.add('module_pads', merge(castM), mat('module_pads', 0xd8b25a, 0.9, 0.3));
  const ant = [];
  for (let i = 0; i < 6; i++) ant.push(box(0.5, 0.03, 14, mx + 25.5 / 2 - 1.2 - i * 1.1, top + 0.815, 0));
  for (let i = 0; i < 5; i++) ant.push(box(1.1, 0.03, 0.5, mx + 25.5 / 2 - 1.75 - i * 1.1, top + 0.815, (i % 2 ? -1 : 1) * 6.75));
  p.add('antenna', merge(ant), mat('antenna', 0xd8b25a, 0.9, 0.3));
  usbSocket(p, 'micro', -L / 2 + 2.4, 0, top, -1);
  chipQ(p, 'usb_chip', { w: 4, d: 4, h: 0.85, pitch: 0.5, nx: 6, nz: 6, x: -13.0, z: 5.2, y0: top, label: ['CP2102N'] });
  p.add('regulator', smd(6.5, 3.5, 1.6, -15.5, -5.6, top), mat('regulator', 0x1a1a1c, 0, 0.5));
  p.add('regulator_tab', smd(3.0, 1.2, 0.2, -15.5, -8.0, top), mat('regulator_tab', 0xc8c8cc, 0.9, 0.35));
  marking(p, 'regulator_mark', 5, 2.2, -15.5, -5.6, top + 1.612, ['AMS1117', '3.3']);
  tact(p, 'en_button', -L / 2 + 5.5, -8.0, top, 3.6, 4.6, 'dark');
  tact(p, 'boot_button', -L / 2 + 5.5, 8.0, top, 3.6, 4.6, 'dark');
  p.add('led_power', smd(1.6, 0.8, 0.5, -7.0, -7.2, top), mat('led_power', 0xff3b30, 0, 0.35));
  passives(p, [['R', -7.0, -5.6, 0], ['C', -9.4, -2.0, 1], ['C', -9.4, 2.0, 1], ['R', -5.5, 3.4, 0], ['R', -5.5, 5.0, 0], ['C', -18.8, -1.6, 1, true], ['C', -12.0, -2.4, 0], ['R', -3.4, -3.4, 1], ['R', -3.4, 3.4, 1], ['C', -4.0, 0, 1], ['R', -20.4, 5.4, 1], ['R', -20.4, -5.4, 1]], top);
  const lbl = (n) => n.replace(/_.*$/, '').replace(/^IO/, '');
  const topOps = [...pinLabels(rA, -12.7, 2.2, 1.0, 90, lbl), ...pinLabels(rB, 12.7, -2.2, 1.0, 90, lbl),
    T(-L / 2 + 5.5, -11.0 + 0.4, 0.9, 'EN'), T(-L / 2 + 5.5, 10.6, 0.9, 'BOOT'), T(-7.0, -8.8, 0.8, 'PWR'),
    ...traces([-13.0, 5.2], [[-L / 2 + 6, 0], [cx0 - 9, 2], [cx0 - 9, -2]]), ...traces([-15.5, -5.6], [[pinX19(18), -12.7], [-4, 0]])];
  function pinX19(i) { return -9 * PITCH + i * PITCH; }
  decal(p, 'silk_top', sh, L, W, top + 0.006, 'top', topOps, '#' + MASK.toString(16).padStart(6, '0'));
  decal(p, 'silk_bottom', sh, L, W, y0 - 0.006, 'bottom', [T(0, -2, 2.0, 'ESP32-DevKitC V4'), ...pinLabels(rA, -12.7, 2.2, 1.0, 90, lbl), ...pinLabels(rB, 12.7, -2.2, 1.0, 90, lbl)], '#' + MASK.toString(16).padStart(6, '0'), false);
  p.checks = [{ meshes: ['pcb'], expect: [54.4, 1.6, 27.9], what: 'PCB' }, { meshes: ['module_pcb', 'shield'], expect: [25.5, 3.1, 18], what: 'ESP32-WROOM-32E module' }];
  src(p, 'ESTIMATED', [
    'Module size 18.0 x 25.5 x 3.1 mm from the Espressif ESP32-WROOM-32E datasheet, Table 1. Checked 2 Dec 2026.',
    'Pin names and order (J2, J3) from the Espressif ESP32-DevKitC V4 user guide. The guide gives the board size only as a drawing, so 54.4 x 27.9 mm and the 25.4 mm row spacing are typical values: measure your board.']);
  p.notes.push('Origin is the breadboard surface under the middle of the board. USB at -X, antenna end at +X. Pins numbered from the USB end here; on the board pin 1 (3V3 and GND) is at the antenna end. This board is 3.3 V: never put 5 V on a GPIO pin.');
  return p;
}

// ---------------------------------------------------------------- 4. Raspberry Pi Pico (RP2040)
function pico() {
  const p = new Part('raspberry_pi_pico');
  const L = 51, W = 21, TH = 1.0, y0 = 2.5, top = y0 + TH;
  const left = ['GP0', 'GP1', 'GND_3', 'GP2', 'GP3', 'GP4', 'GP5', 'GND_8', 'GP6', 'GP7', 'GP8', 'GP9', 'GND_13', 'GP10', 'GP11', 'GP12', 'GP13', 'GND_18', 'GP14', 'GP15'];
  const right = ['VBUS', 'VSYS', 'GND_38', '3V3_EN', '3V3', 'ADC_VREF', 'GP28', 'AGND', 'GP27', 'GP26', 'RUN', 'GP22', 'GND_28', 'GP21', 'GP20', 'GP19', 'GP18', 'GND_23', 'GP17', 'GP16'];
  // 4 mounting holes 2.1 mm, 4.8 mm from the ends and 11.4 mm apart (Pico datasheet mechanical drawing)
  const holes = [[-L / 2 + 2.0, -5.7, 1.05], [-L / 2 + 2.0, 5.7, 1.05], [L / 2 - 2.0, -5.7, 1.05], [L / 2 - 2.0, 5.7, 1.05]];
  // castellations: half holes cut into the long edges
  const sh = outline(L, W, 0.5, holes), MASK = 0x1d7a3a;
  pcbMesh(p, sh, y0, TH, MASK);
  maleHeaders(p, [{ z: 8.89, names: left, square: 0 }, { z: -8.89, names: right, square: 0 }], y0, top, 0x151517, 0.6);
  const cast = [];
  for (const z of [10.5, -10.5]) for (let i = 0; i < 20; i++) { const x = -24.13 + i * PITCH; cast.push(norm(new THREE.CylinderGeometry(0.75, 0.75, TH + 0.06, 8, 1, true, z > 0 ? Math.PI / 2 : Math.PI * 1.5, Math.PI).translate(x, y0 + TH / 2, z)), box(1.5, 0.05, 0.9, x, top + 0.025, z - Math.sign(z) * 0.45), box(1.5, 0.05, 0.9, x, y0 - 0.025, z - Math.sign(z) * 0.45)); }
  p.add('castellations', merge(cast), mat('castellations', 0xd8b25a, 0.9, 0.3));
  usbSocket(p, 'micro', -L / 2 + 1.9, 0, top, -1);
  chipQ(p, 'chip', { w: 7, d: 7, h: 0.9, pitch: 0.4, nx: 14, nz: 14, x: 1.5, z: 0, y0: top, label: ['RP2-B2', '21/24', 'P64M15.00'] });
  chipQ(p, 'flash_chip', { w: 5.3, d: 5.3, h: 1.7, pitch: 1.27, nx: 4, nz: 0, x: 10.8, z: 0, y0: top, rot: Math.PI / 2, label: ['W25Q16', 'JVSNIQ'] });
  p.add('crystal', smd(3.2, 2.5, 0.8, -6.2, 4.6, top), mat('crystal', 0xd4d7dc, 0.9, 0.3));
  marking(p, 'crystal_mark', 2.8, 1.6, -6.2, 4.6, top + 0.81, ['12.000'], 0, '#d4d7dc', '#55585e');
  tact(p, 'bootsel_button', -12.0, -4.6, top, 3.5, 4.6, 'white');
  p.add('regulator', smd(3.0, 3.0, 1.0, -17.2, 4.2, top), mat('regulator', 0x1a1a1c, 0, 0.5));
  p.add('inductor', smd(4.0, 4.0, 1.6, -11.4, 4.6, top), mat('inductor', 0x2a2a2e, 0.2, 0.5));
  p.add('led_l', smd(1.6, 0.8, 0.5, -20.6, -5.0, top), mat('led_l', 0x35d05a, 0, 0.35));
  passives(p, [['C', -6.2, -1.8, 1], ['C', -4.6, -4.6, 0], ['C', 6.2, 4.4, 0], ['C', 6.2, -4.4, 0], ['R', -20.6, -3.4, 0], ['C', -17.2, 7.0, 0, true], ['C', -14.6, 0.8, 1], ['R', 14.6, 3.2, 1], ['R', 14.6, -3.2, 1], ['C', -2.2, 5.4, 0], ['C', -2.2, -5.4, 0], ['R', 8.0, 0, 1]], top);
  const swdPads = [0, 1, 2].map((i) => norm(new THREE.CylinderGeometry(0.6, 0.6, 0.05, 16).translate(L / 2 - 1.3, top + 0.025, (i - 1) * PITCH)));
  p.add('swd_pads', merge(swdPads), mat('swd_pads', 0xd8b25a, 0.9, 0.3));
  const pinX = (i) => -24.13 + i * PITCH;
  const topOps = [T(pinX(0), 6.0, 0.9, '1'), T(pinX(1), 6.0, 0.9, '2'), T(pinX(0), -6.0, 0.9, '40'), T(pinX(1), -6.0, 0.9, '39'), T(pinX(19), 6.0, 0.9, '20'), T(pinX(19), -6.0, 0.9, '21'),
    T(-12.0, -7.2, 0.8, 'BOOTSEL'), T(-20.6, -6.4, 0.8, 'LED'), T(L / 2 - 3.6, 0, 0.8, 'DEBUG', 90), T(-L / 2 + 4.7, 0, 0.8, 'USB', 90),
    T(15.6, 0, 1.2, 'Raspberry Pi Pico', 90), T(19.5, 0, 0.8, '© 2020', 90),
    ...traces([1.5, 0], [...left.map((_, i) => [pinX(i), 8.89]), ...right.map((_, i) => [pinX(i), -8.89])].filter((_, i) => i % 2 === 0))];
  const lab = (n) => n.replace(/_\d+$/, '').replace('_EN', '_EN').replace('ADC_VREF', 'ADC_VREF');
  const botOps = [...pinLabels(left, 8.89, -2.2, 0.8, 90, lab), ...pinLabels(right, -8.89, 2.2, 0.8, 90, lab), T(0, 0, 1.4, 'Raspberry Pi Pico'), T(0, 2.2, 0.8, 'RP2040')];
  decal(p, 'silk_top', sh, L, W, top + 0.006, 'top', topOps, '#' + MASK.toString(16).padStart(6, '0'));
  decal(p, 'silk_bottom', sh, L, W, y0 - 0.006, 'bottom', botOps, '#' + MASK.toString(16).padStart(6, '0'), false);
  p.checks = [{ meshes: ['pcb'], expect: [51, 1.0, 21], what: 'PCB' }];
  src(p, 'DATASHEET', [
    'Raspberry Pi Pico product brief and datasheet: form factor 21 mm x 51 mm, 1 mm thick PCB, 40 pins on a 0.1 inch pitch with edge castellations, RP2040 with 2 MB QSPI flash, four 2.1 mm mounting holes. Checked 2 Dec 2026.',
    'Pin names from the Pico pinout (GP0 is pin 1, next to the USB); as on the real board, the GP names are printed on the underside. Row spacing 17.78 mm (0.7 inch); part positions follow photos and are approximate.']);
  p.notes.push('Origin is the breadboard surface under the middle of the board; header pins go down to y = -6. USB at -X. This board is 3.3 V: never put 5 V on a GPIO pin.');
  return p;
}

// ---------------------------------------------------------------- build + export (same as make-kit-parts.mjs)
const only = process.argv.slice(2);
const parts = [uno, nano, mega, esp32, pico].map((f) => f()).filter((p) => !only.length || only.includes(p.name));

fs.mkdirSync(OUT, { recursive: true });
const exporter = new GLTFExporter();
const r3 = (v) => +v.toFixed(3);
const manifest = {
  generator: 'make-board-parts.mjs (three.js r' + THREE.REVISION + ')', built: new Date().toISOString().slice(0, 10),
  units: 'mm', up: '+Y', legPitchMm: PITCH,
  origin: 'breadboard boards: breadboard surface (y=0) under the middle of the board; arduino_mega2560: centre of the bottom face',
  statusKey: { DATASHEET: "read from the maker's published datasheet or spec page", ESTIMATED: 'typical size, measure before trusting' },
  textures: 'Printed artwork (silkscreen, traces, chip markings) is drawn by silkscreen.py and added by apply-decals.mjs, using the Aileron font (CC0) that ships with Pillow.',
  parts: {},
};
for (const p of parts) {
  p.scene.updateMatrixWorld(true);
  const meshes = []; let t = 0;
  p.scene.traverse((o) => { if (o.isMesh) { meshes.push(o.name); t += tris(o.geometry); } });
  const bb = new THREE.Box3().setFromObject(p.scene), size = bb.getSize(new THREE.Vector3());
  const measured = (p.checks || []).map((c) => {
    const b = new THREE.Box3();
    p.scene.traverse((o) => { if (o.isMesh && (!c.meshes || c.meshes.includes(o.name))) b.expandByObject(o); });
    const s = b.getSize(new THREE.Vector3()).toArray().map(r3);
    return { what: c.what, meshes: c.meshes || 'all', expectMm: c.expect, measuredMm: s, ok: s.every((v, i) => Math.abs(v - c.expect[i]) <= 0.35) };
  });
  const { decals, ...rest } = p.extra;
  p.scene.userData = { units: 'mm', legs: p.legs, ...rest };
  const buf = Buffer.from(await exporter.parseAsync(p.scene, { binary: true }));
  const file = p.name + '.glb';
  fs.writeFileSync(path.join(OUT, file), buf);
  fs.writeFileSync(path.join(OUT, p.name + '.decals.json'), JSON.stringify(decals || [], null, 1));
  manifest.parts[p.name] = { file, status: p.extra.source.status, sizeMm: size.toArray().map(r3), bboxMin: bb.min.toArray().map(r3), bboxMax: bb.max.toArray().map(r3),
    triangles: t, bytes: buf.length, legs: p.legs, meshes, ...rest, checks: measured, notes: p.notes.join(' ') };
  console.log(file.padEnd(26), String(buf.length).padStart(7), 'B', String(t).padStart(6), 'tris', p.extra.source.status.padEnd(10), measured.map((m) => (m.ok ? 'ok ' : 'OFF ') + m.what + ' ' + m.measuredMm.join('x')).join(' | '));
}
if (!only.length) fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2));
console.log('wrote', parts.length, 'parts');
