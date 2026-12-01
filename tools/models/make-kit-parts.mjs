// make-kit-parts.mjs (set 2, rebuilt 1 Dec 2026)
// The rest of the Arduino Starter Kit (K000007) as small GLB models, built from three.js primitives.
// Usage:  node make-kit-parts.mjs     (writes out-kit/*.glb, out-kit/manifest.json)
//
// Same conventions and helper code as make-parts.mjs: 1 unit = 1 mm, Y up, origin on the breadboard
// surface (y = 0) at the midpoint between the two outermost legs, legs down to y = -6 on a 2.54 mm pitch.
// Board-type parts (no legs) use the centre of the bottom face. Every part records where its numbers come from.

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
const OUT = path.join(HERE, 'out-kit');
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


// Where each number comes from. Every part gets one of these, and the app shows it as a badge.
//   DATASHEET: read from a datasheet in work-copies\datasheet-run-2026-11-26 (page given)
//   KIT-NOTES: from his kit notes (kit-contents-arduino-starter-kit.md), which quote Arduino's own part PDFs
//   ESTIMATED: typical size for this kind of part; measure the real one with a ruler before trusting it
const src = (p, status, refs) => { p.extra.source = { status, refs }; };


// 4.17: printed markings. A flat picture (drawn by silkscreen.py, added by apply-decals.mjs) in place of the old blank strip.
// facing '+z' stands up toward the viewer; '+y' lies on top. The mesh keeps its old name, so hover glows still find it.
function printed(p, meshName, w, h, x, y, z, facing, lines, bg = null, fg = '#b9b9c0') {   // bg null: letters only
  const g = new THREE.PlaneGeometry(w, h);
  { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i)); }   // glTF pictures start at the top
  if (facing === '+y') g.rotateX(-Math.PI / 2);
  g.translate(x, y, z);
  const name = p.name + '_' + meshName, m = mat(name, 0xffffff, 0, 0.6); m.name = name;
  const mesh = new THREE.Mesh(g, m); mesh.name = meshName; p.scene.add(mesh);
  (p.extra.decals ||= []).push({ mesh: meshName, material: name, wMm: w, hMm: h, side: 'top', bg, flip: false,
    ops: lines.map((t, i) => ({ t: 'text', x: 0, z: (i - (lines.length - 1) / 2) * h / (lines.length + 0.4), s: Math.min(h / (lines.length + 1.4), w / (Math.max(t.length, 1) * 1.0)), txt: t, col: fg })) });
}

// bent legs: a leg that leaves the body at (x0, yTop) and goes into the board at (x1, 0) on the breadboard grid
const bentLeg = (p, name, x0, x1, yTop, z = 0, z1 = z, yBottom = LEG_BOTTOM, r = WIRE_R) => {
  const pts = Math.abs(x1 - x0) < 1e-6 && Math.abs(z1 - z) < 1e-6
    ? [[x1, yBottom, z1], [x0, yTop, z]]
    : [[x1, yBottom, z1], [x1, 1.2, z1], [x0, Math.max(1.2, yTop - 1.2), z], [x0, yTop, z]];
  p.add('leg_' + name, wire(pts, r), METAL());
  p.legs.push({ name, mesh: 'leg_' + name, x: +x1.toFixed(3), z: +z1.toFixed(3), yBottom });
};

// ---------------------------------------------------------------- white LED (kit: 1 bright white)
function ledWhite() {
  const p = led('led_white', 0xf4f7ff);
  src(p, 'ESTIMATED', ['Same 5 mm body as led_red etc. (make-parts.mjs).', 'Arduino LED(white).pdf is not in his datasheet folder.']);
  return p;
}

// ---------------------------------------------------------------- RGB LED (kit: 1)
function ledRgb() {
  const p = new Part('led_rgb');
  const R = 2.5, RIM_R = 2.9, RIM_H = 1.0, H = 8.6, yc = H - R;
  const prof = [[R, RIM_H]];
  for (let i = 0; i <= 10; i++) { const a = (i / 10) * Math.PI / 2; prof.push([R * Math.cos(a), yc + R * Math.sin(a)]); }
  prof[prof.length - 1][0] = 0;
  const a0 = Math.acos(R / RIM_R), sh = new THREE.Shape();
  sh.absarc(0, 0, RIM_R, a0, Math.PI * 2 - a0, false); sh.closePath();
  const rim = new THREE.ExtrudeGeometry(sh, { depth: RIM_H, bevelEnabled: false, curveSegments: 28 }).rotateX(-Math.PI / 2);
  p.add('lens', merge(new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 28), rim),
    mat('lens_rgb_diffused', 0xf2f2f2, 0, 0.45, { transparent: true, opacity: 0.88 }));
  // four dies seen through the lens
  p.add('die_red', box(0.5, 0.3, 0.5, -0.6, 4.7, 0), mat('die_red', 0xe0201c, 0, 0.4));
  p.add('die_green', box(0.5, 0.3, 0.5, 0.0, 4.7, 0.5), mat('die_green', 0x1fbf3a, 0, 0.4));
  p.add('die_blue', box(0.5, 0.3, 0.5, 0.6, 4.7, 0), mat('die_blue', 0x2a5cff, 0, 0.4));
  const X = [-1.5 * PITCH, -0.5 * PITCH, 0.5 * PITCH, 1.5 * PITCH];
  const inLens = [-1.35, -0.45, 0.45, 1.35];
  const names = ['red', 'common_cathode', 'green', 'blue'];
  names.forEach((n, i) => bentLeg(p, n, inLens[i], X[i], 1.0, 0, 0, n === 'common_cathode' ? LEG_BOTTOM - 1.5 : (n === 'red' ? LEG_BOTTOM : LEG_BOTTOM + 0.8)));
  p.checks = [{ meshes: ['lens'], expect: [5.4, 8.6, 5.8], what: 'lens incl. rim' }];
  p.notes.push('Legs from -X: red, common cathode (longest), green, blue, spread to the 2.54 mm grid. Flat of the rim on +X.');
  src(p, 'ESTIMATED', ['Pin order and common cathode as in the Arduino Projects Book RGB project; Arduino LED(RGB).pdf not in his folder. Check the longest leg on the real LED.']);
  return p;
}

// ---------------------------------------------------------------- TO-92 parts (TMP36, BC547)
// onsemi BC547 TO-92 drawing: body width 4.45 to 5.20, height 4.32 to 5.33, depth 3.18 to 4.19 mm; used 4.8 x 4.8 x 3.8.
function to92(name, pins, bodyColor, label) {
  const p = new Part(name);
  const W = 4.8, H = 4.8, D = 3.8, Y0 = 3.0; // body sits 3 mm above the board on its legs
  const sh = new THREE.Shape();
  // D shape: flat face at +Z (toward the viewer), round back at -Z
  sh.moveTo(-W / 2, D / 2 - 0.0); sh.lineTo(W / 2, D / 2);
  sh.absarc(0, D / 2 - W / 2 + 0.0001, W / 2, 0, Math.PI, true);
  sh.closePath();
  const body = new THREE.ExtrudeGeometry(sh, { depth: H, bevelEnabled: false, curveSegments: 20 }).rotateX(-Math.PI / 2).translate(0, Y0, 0);
  // clip the round back to depth D by scaling Z
  body.computeBoundingBox(); const bb = body.boundingBox; const s = D / (bb.max.z - bb.min.z);
  body.translate(0, 0, -(bb.max.z)).scale(1, 1, s).translate(0, 0, D / 2);
  body.rotateY(Math.PI);   // 4.17 fix: the flat face now really faces +Z (before, the round back did)
  p.add('body', body, mat(name + '_body', bodyColor, 0, 0.55));
  printed(p, 'label', 3.6, 2.2, 0, Y0 + H * 0.62, D / 2 + 0.015, '+z', label === 'TMP36' ? ['TMP36', 'GZ'] : [label, 'B 2236']);
  pins.forEach((n, i) => bentLeg(p, n, (i - 1) * 1.27, (i - 1) * PITCH, Y0, 0, 0));
  p.extra.flatFace = '+Z'; p.extra.marking = label;
  p.checks = [{ meshes: ['body'], expect: [W, H, D], what: 'TO-92 body' }];
  p.notes.push(`Flat face toward +Z. Seen from the flat face, legs left to right (-X to +X): ${pins.join(', ')}. Legs leave the body 1.27 mm apart and are bent out to 2.54 mm for the breadboard.`);
  return p;
}
function tmp36() {
  const p = to92('tmp36', ['plus_vs', 'vout', 'gnd'], 0x1d1d1f, 'TMP36');
  p.extra.signal = '10 mV per degree C, 500 mV at 0 degrees C';
  src(p, 'ESTIMATED', ['Package size from the onsemi TO-92 drawing (BC547-onsemi.pdf).', 'Pin order +Vs, Vout, GND from his kit notes; Analog Devices TMP36 datasheet not in his folder.']);
  return p;
}
function bc547() {
  const p = to92('bc547', ['collector', 'base', 'emitter'], 0x1d1d1f, 'BC547');
  src(p, 'DATASHEET', ['BC547-onsemi.pdf: TO-92 body size range and pinout C, B, E with the flat face toward you.']);
  return p;
}

// ---------------------------------------------------------------- phototransistor (kit list says 6)
function phototransistor() {
  const p = led('phototransistor', 0xeef3ff);
  p.legs.length = 0; p.scene.remove(p.scene.getObjectByName('leg_anode')); p.scene.remove(p.scene.getObjectByName('leg_cathode'));
  p.leg('collector', -PITCH / 2, 0, 1.0, LEG_BOTTOM + 1.5);
  p.leg('emitter', PITCH / 2, 0, 1.0, LEG_BOTTOM);
  p.notes.length = 0;
  p.notes.push('Clear 5 mm body. Which leg is longer differs between makers: here the emitter is longer. Arduino lists 6 "phototransistors" but links a photoresistor PDF; the kit may hold LDRs (ldr.glb in set 1) instead. Check the real parts.');
  src(p, 'ESTIMATED', ['No phototransistor datasheet in his folder. Kit list (Arduino store) names 6 phototransistors.']);
  return p;
}

// ---------------------------------------------------------------- tilt sensor BL-XT660
function tiltSensor() {
  const p = new Part('tilt_sensor');
  const L = 9.8, W = 6.7, H = 6.0; // kit notes: 9.8 x 6.7 x 6.0 mm, 4 legs, 4.0 mm ball
  p.add('body', box(L, H, W, 0, H / 2 + 0.3, 0), mat('tilt_body', 0x202022, 0, 0.6));
  p.add('ball_window', cylY(2.0, H + 0.3, H + 0.36, 20), mat('tilt_window', 0x6a6f78, 0.3, 0.4));
  let i = 1;
  for (const sz of [-1, 1]) for (const sx of [-1, 1]) p.leg(String(i++), sx * PITCH / 2, sz * PITCH / 2, 0.3);
  p.checks = [{ meshes: ['body'], expect: [L, H, W], what: 'body' }];
  p.notes.push('Four legs on a 2.54 mm square. Inside is a 4 mm ball that closes the switch when the part is upright. Leg layout and inside are guesses.');
  src(p, 'KIT-NOTES', ['Size 9.8 x 6.7 x 6.0 mm and 4 legs from his kit notes (Arduino TiltSensor.PDF, image only).', 'Leg positions ESTIMATED.']);
  return p;
}

// ---------------------------------------------------------------- DIP chips
function dip(name, n, bodyL, bodyW, bodyH, pinNames, label, color = 0x1a1a1c) {
  const p = new Part(name);
  const STAND = 0.5, ROW = 7.62;
  p.add('body', box(bodyL, bodyH, bodyW, 0, STAND + bodyH / 2, 0), mat(name + '_body', color, 0, 0.5));
  p.add('notch', cylY(0.9, STAND + bodyH - 0.3, STAND + bodyH + 0.01, 16, -bodyL / 2 + 0.2, 0), mat(name + '_notch', 0x0c0c0d, 0, 0.6));
  p.add('pin1_dot', cylY(0.45, STAND + bodyH, STAND + bodyH + 0.02, 12, -bodyL / 2 + 1.6, ROW / 2 - 1.6), mat(name + '_dot', 0x3a3a3e, 0, 0.6));
  printed(p, 'marking', Math.min(bodyL * 0.7, 12), Math.min(bodyW * 0.62, 3.6), 0.8, STAND + bodyH + 0.012, 0.3, '+y', label === 'L293D' ? ['L293DNE', '2241 e4'] : [label, '2236'], null, color === 0x1a1a1c ? '#b9b9c0' : '#55555c');
  const half = n / 2;
  for (let i = 0; i < n; i++) {
    const row = i < half ? 1 : -1; // pins 1..n/2 along +Z (toward you, notch on the left), then back along -Z
    const k = i < half ? i : n - 1 - i;
    const x = (k - (half - 1) / 2) * PITCH, z = row * ROW / 2;
    const g = merge(box(0.5, 0.3, (ROW - bodyW) / 2 + 0.4, x, STAND + 0.9, row * (bodyW / 2 + (ROW - bodyW) / 4 - 0.2)),
      box(0.5, STAND + 0.9 - LEG_BOTTOM, 0.25, x, (STAND + 0.9 + LEG_BOTTOM) / 2, z));
    p.leg(String(i + 1), x, z, STAND + 0.9, LEG_BOTTOM, g);
  }
  p.extra.pinNames = pinNames; p.extra.marking = label;
  p.checks = [{ meshes: ['body'], expect: [bodyL, bodyH, bodyW], what: 'body' }];
  p.notes.push(`Notch on -X. Pin 1 at the notch end on the +Z row, numbers go along +Z then back along -Z (as seen from above). Rows 7.62 mm apart. Legs are named by pin number; extra.pinNames gives each one's job.`);
  return p;
}
function l293d() {
  const p = dip('l293d', 16, 19.8, 6.35, 3.9,
    { 1: '1,2EN', 2: '1A', 3: '1Y', 4: 'GND', 5: 'GND', 6: '2Y', 7: '2A', 8: 'VCC2 (motor)', 9: '3,4EN', 10: '3A', 11: '3Y', 12: 'GND', 13: 'GND', 14: '4Y', 15: '4A', 16: 'VCC1 (5 V logic)' }, 'L293D');
  src(p, 'DATASHEET', ['L293D-TI.pdf: N (PDIP-16) package, body 19.80 mm long max, 6.35 mm wide, rows 7.62 mm; pin functions from the pin table.', 'Body height ESTIMATED (3.9 mm).']);
  return p;
}
function opto4n35() {
  const p = dip('opto_4n35', 6, 8.6, 6.5, 3.4, { 1: 'anode', 2: 'cathode', 3: 'NC', 4: 'emitter', 5: 'collector', 6: 'base' }, '4N35', 0xf1f1ee);
  src(p, 'DATASHEET', ['4N35-Vishay.pdf: DIP-6 pin functions (1 anode, 2 cathode, 3 NC, 4 emitter, 5 collector, 6 base).', 'Body 8.6 x 6.5 x 3.4 mm ESTIMATED from the usual DIP-6 drawing; check against the Vishay package page.']);
  p.notes.push('White body, as Vishay 4N35 parts usually are.');
  return p;
}

// ---------------------------------------------------------------- IRF520 TO-220 (kit: 2)
function irf520() {
  const p = new Part('irf520');
  const W = 10.16, BH = 9.0, BD = 4.5, TAB_H = 6.5, TAB_T = 1.3, Y0 = 3.5;
  p.add('body', box(W, BH, BD, 0, Y0 + BH / 2, 0.6), mat('irf_body', 0x1a1a1c, 0, 0.5));
  const tab = new THREE.Shape(); tab.moveTo(-W / 2, 0); tab.lineTo(W / 2, 0); tab.lineTo(W / 2, TAB_H); tab.lineTo(-W / 2, TAB_H); tab.closePath();
  const hole = new THREE.Path(); hole.absarc(0, TAB_H - 2.8, 1.85, 0, Math.PI * 2, true); tab.holes.push(hole);
  p.add('tab', new THREE.ExtrudeGeometry(tab, { depth: TAB_T, bevelEnabled: false, curveSegments: 20 }).translate(0, Y0 + BH, -BD / 2 + 0.6),
    mat('irf_tab', 0xc8c8cc, 0.9, 0.35));
  p.add('backplate', box(W, BH, TAB_T, 0, Y0 + BH / 2, -BD / 2 + 0.6 + TAB_T / 2), mat('irf_back', 0xc8c8cc, 0.9, 0.35));
  printed(p, 'marking', 8.2, 4.2, 0, Y0 + BH * 0.5, 0.6 + BD / 2 + 0.02, '+z', ['IRF520N', '2236', 'G D S'], null, '#b9b9c0');
  ['gate', 'drain', 'source'].forEach((n, i) => {
    const x = (i - 1) * PITCH;
    p.add('leg_' + n, merge(box(0.8, Y0 - LEG_BOTTOM, 0.5, x, (Y0 + LEG_BOTTOM) / 2, 0.6)), METAL());
    p.legs.push({ name: n, mesh: 'leg_' + n, x: +x.toFixed(3), z: 0.6, yBottom: LEG_BOTTOM });
  });
  p.checks = [{ meshes: ['body'], expect: [W, BH, BD], what: 'body' }];
  p.notes.push('Stands upright, printed face toward +Z, metal tab at the back (-Z) and on top. Legs G, D, S from -X. The tab is joined to the drain.');
  src(p, 'DATASHEET', ['IRF520-Vishay.pdf: TO-220AB, pins G, D, S; tab is the drain.', 'Outline 10.16 mm wide from the usual TO-220AB drawing; heights ESTIMATED.']);
  return p;
}

// ---------------------------------------------------------------- 1N4007 diode (kit: 5)
function diode1n4007() {
  const p = new Part('diode_1n4007');
  const L = 5.0, R = 1.3, AX = 2.0, HALF = 2 * PITCH;
  p.add('body', new THREE.CylinderGeometry(R, R, L, 20).rotateZ(-Math.PI / 2).translate(0, AX, 0), mat('diode_body', 0x18181a, 0, 0.45));
  p.add('band', new THREE.CylinderGeometry(R + 0.02, R + 0.02, 0.7, 20).rotateZ(-Math.PI / 2).translate(L / 2 - 0.6, AX, 0), mat('diode_band', 0xd8d8dc, 0.6, 0.4));
  for (const s of [-1, 1]) {
    const x = s * HALF, b = 0.8;
    const pts = [[x, LEG_BOTTOM, 0], [x, AX - b, 0]];
    for (let i = 1; i <= 3; i++) { const a = (i / 4) * Math.PI / 2; pts.push([x - s * b * (1 - Math.cos(a)), AX - b + b * Math.sin(a), 0]); }
    pts.push([x - s * b, AX, 0], [s * L / 2, AX, 0]);
    p.add('leg_' + (s < 0 ? 'anode' : 'cathode'), wire(pts, 0.4), METAL());
    p.legs.push({ name: s < 0 ? 'anode' : 'cathode', mesh: 'leg_' + (s < 0 ? 'anode' : 'cathode'), x: +x.toFixed(3), z: 0, yBottom: LEG_BOTTOM });
  }
  p.checks = [{ meshes: ['body'], expect: [L, 2 * R, 2 * R], what: 'DO-41 body' }];
  p.notes.push('Lies flat, axis 2 mm above the board, legs 10.16 mm apart. Silver band = cathode, at +X. Lead diameter 0.8 mm.');
  src(p, 'DATASHEET', ['1N4001-1N4007-Vishay.pdf: DO-204AL (DO-41) body 4.1 to 5.2 mm long, 2.0 to 2.7 mm across, leads 0.71 to 0.86 mm; band marks the cathode.']);
  return p;
}

// ---------------------------------------------------------------- piezo PKM22EPP-4001-B0
function piezo() {
  const p = new Part('piezo_pkm22epp');
  const R = 11.0, FOOT = 1.2, H = 7.0;
  p.add('body', lathe([[0, FOOT], [R, FOOT], [R, FOOT + H - 1.0], [R - 0.3, FOOT + H - 0.3], [R - 1.0, FOOT + H], [1.4, FOOT + H], [1.4, FOOT + H - 1.5], [0, FOOT + H - 1.5]], 40),
    mat('piezo_body', 0x1b1b1d, 0, 0.55));
  p.add('feet', merge([0, 1, 2, 3].map((i) => { const a = Math.PI / 4 + i * Math.PI / 2; return cylY(0.8, 0, FOOT, 10, 8.2 * Math.cos(a), 8.2 * Math.sin(a)); })), mat('piezo_feet', 0x1b1b1d, 0, 0.55));
  for (const [n, s] of [['1', -1], ['2', 1]]) {
    const x = s * 5.0, xb = s * 2 * PITCH;
    p.add('leg_' + n, merge(box(0.8, FOOT + 0.2, 0.3, x, FOOT / 2 + 0.1, 0), box(Math.abs(xb - x) + 0.8, 0.3, 0.3, (x + xb) / 2, 0.15, 0),
      box(0.8, -LEG_BOTTOM, 0.3, xb, LEG_BOTTOM / 2, 0)), METAL());
    p.legs.push({ name: n, mesh: 'leg_' + n, x: +xb.toFixed(3), z: 0, yBottom: LEG_BOTTOM });
  }
  p.checks = [{ meshes: ['body'], expect: [22.0, H, 22.0], what: 'case' }, { meshes: null, expect: [22.0, 8.2 + 6, 22.0], what: 'with feet and legs' }];
  p.notes.push('Murata drawing: 22.0 mm across, case 7.0 mm high on 1.2 mm feet (8.2 mm over all), two flat 0.8 mm leads 10.0 mm apart, 6.5 mm long. On a breadboard the leads are nudged to 10.16 mm (4 holes). The 2 x 1.2 mm on the drawing are holes for the PCB, not the lead size.');
  src(p, 'DATASHEET', ['PKM22EPPH4001-Murata.pdf page 10 (catalogue p.10): PKM22EPP-4001-B0 outline.']);
  return p;
}

// ---------------------------------------------------------------- servo SM-S2309S
function servo() {
  const p = new Part('servo_sm_s2309s');
  const L = 22.9, W = 12.3, H = 22.2;
  const blue = mat('servo_case', 0x1f4fa8, 0, 0.5);
  p.add('case', box(L, H, W, 0, H / 2, 0), blue);
  p.add('flange', box(L + 9.6, 2.5, W, 0, 15.9, 0), blue);
  const fh = []; for (const s of [-1, 1]) fh.push(cylY(1.0, 15.6, 17.2, 12, s * (L / 2 + 2.4), 0));
  p.add('flange_holes', merge(fh), mat('servo_holes', 0x0a0a0a, 0, 0.8));
  p.add('gear_top', cylY(5.9, H, H + 3.8, 28, L / 2 - 5.9, 0), blue);
  p.add('shaft', cylY(2.4, H + 3.8, H + 5.2, 20, L / 2 - 5.9, 0), mat('servo_shaft', 0xf2f2f2, 0, 0.5));
  const horn = p.add('horn', merge(cylY(3.5, H + 5.2, H + 6.6, 24), box(18, 1.4, 5, 0, H + 5.9, 0)), mat('servo_horn', 0xf4f4f0, 0, 0.5));
  horn.position.x = L / 2 - 5.9;
  const cols = [['wire_brown', 0x5a3a22, 'GND'], ['wire_red', 0xc02020, '+5V'], ['wire_orange', 0xe8891c, 'signal']];
  cols.forEach(([n, c], i) => p.add(n, wire([[-L / 2, 4, (i - 1) * 1.1], [-L / 2 - 8, 3, (i - 1) * 1.1], [-L / 2 - 30, 1.2, (i - 1) * 1.1]], 0.5), mat(n, c, 0, 0.6)));
  p.add('connector', box(2.6, 7.6, 3.6, -L / 2 - 31.3, 1.8, 0), mat('servo_plug', 0x111111, 0, 0.6));
  p.extra.wires = cols.map(([n, , j]) => ({ mesh: n, job: j }));
  p.checks = [{ meshes: ['case'], expect: [L, H, W], what: 'case' }];
  p.notes.push('Origin: centre of the bottom of the case. Output shaft toward +X, cable leaves at -X. Horn is its own mesh so it can turn about Y. Flange, gear top and horn sizes are typical micro-servo values. 3-pin plug at the end of a 30 mm stub of cable (the real cable is longer).');
  src(p, 'KIT-NOTES', ['Case 22.9 x 12.3 x 22.2 mm from his kit notes (Arduino servoMotor.PDF, SpringRC SM-S2309S).', 'Flange, top, horn and cable ESTIMATED. SG90-datasheet.pdf (23.0 x 12.2, 29.0 high with shaft) is close if the kit has an SG90.']);
  return p;
}

// ---------------------------------------------------------------- DC motor TFK-280SA-22125
function dcMotor() {
  const p = new Part('dc_motor_280');
  const D = 24.4, FLAT = 18.0, L = 30.5;
  const sh = new THREE.Shape(); const a = Math.acos(FLAT / 2 / (D / 2));
  sh.absarc(0, 0, D / 2, a, Math.PI - a, false); sh.absarc(0, 0, D / 2, Math.PI + a, 2 * Math.PI - a, false); sh.closePath();
  // can lies along X, flats face up and down
  const can = new THREE.ExtrudeGeometry(sh, { depth: L, bevelEnabled: false, curveSegments: 28 }).rotateY(Math.PI / 2).rotateX(Math.PI / 2).translate(-L / 2, FLAT / 2, 0);
  p.add('can', can, mat('motor_can', 0xc9ccd1, 0.85, 0.35));
  p.add('end_cap', box(4.0, FLAT - 1, D - 4, -L / 2 - 2.0, FLAT / 2, 0), mat('motor_cap', 0xe8e2d0, 0, 0.6));
  p.add('bearing', new THREE.CylinderGeometry(3.3, 3.3, 1.6, 20).rotateZ(Math.PI / 2).translate(L / 2 + 0.8, FLAT / 2, 0), mat('motor_bearing', 0xc9ccd1, 0.85, 0.35));
  p.add('shaft', new THREE.CylinderGeometry(1.0, 1.0, 10, 16).rotateZ(Math.PI / 2).translate(L / 2 + 6.6, FLAT / 2, 0), mat('motor_shaft', 0xe2e4e8, 0.9, 0.3));
  for (const s of [-1, 1]) p.add('terminal_' + (s < 0 ? 'a' : 'b'), box(0.4, 4.0, 2.0, -L / 2 - 4.2, FLAT / 2 + s * 4.5, 0), mat('motor_tab', 0xc9a227, 0.8, 0.35));
  p.extra.terminals = [{ name: 'a', mesh: 'terminal_a' }, { name: 'b', mesh: 'terminal_b' }];
  p.extra.rating = '6.0 V DC, 7500 rpm +/- 10% (no load)';
  p.checks = [{ meshes: ['can'], expect: [L, FLAT, D], what: 'can' }];
  p.notes.push('Origin: centre of the bottom flat. Shaft toward +X, the two solder tabs at -X. Size of the 280 can is typical, not confirmed for this motor.');
  src(p, 'ESTIMATED', ['Rating 6.0 V, 7500 rpm from his kit notes (Arduino DCmotor.PDF, TFK-280SA-22125).', 'Can 24.4 x 18.0 x 30.5 mm is the usual 280 size; measure the real motor.']);
  return p;
}

// ---------------------------------------------------------------- LCD JHD659 (16x2)
function lcd() {
  const p = new Part('lcd_jhd659');
  const PW = 80, PD = 36, T = 1.6, cx = 0, Z = (zTop) => -PD / 2 + zTop; // zTop = mm from the top edge (header side)
  const sh = new THREE.Shape(); sh.moveTo(-PW / 2, -PD / 2); sh.lineTo(PW / 2, -PD / 2); sh.lineTo(PW / 2, PD / 2); sh.lineTo(-PW / 2, PD / 2); sh.closePath();
  for (const [hx, hy] of [[-37.5, -15.5], [37.5, -15.5], [-37.5, 15.5], [37.5, 15.5]]) { const h = new THREE.Path(); h.absarc(hx, hy, 1.45, 0, Math.PI * 2, true); sh.holes.push(h); }
  p.add('pcb', new THREE.ExtrudeGeometry(sh, { depth: T, bevelEnabled: false, curveSegments: 12 }).rotateX(-Math.PI / 2), mat('lcd_pcb', 0x1f6b2e, 0, 0.55));
  const BW = 70.7, BD = 23.8, BH = 9.0 - T; // bezel 70.70 x 23.80 on the drawing; front 9.0 mm from the back of the PCB
  const bz = Z(36 - 2.5 - BD / 2) * 0; // bezel is centred on the PCB in the drawing
  p.add('bezel', box(BW, BH - 0.4, BD, cx, T + (BH - 0.4) / 2, bz), mat('lcd_bezel', 0x2b2d31, 0.7, 0.4));
  p.add('glass', box(66.0, 0.4, 17.0, cx, T + BH - 0.2, bz), mat('lcd_glass', 0x9fb59a, 0.1, 0.25));
  p.add('viewing_area', box(64.5, 0.05, 14.5, cx, T + BH + 0.03, bz), mat('lcd_view', 0x7fa070, 0, 0.3));
  // 32 character cells (5x8 dots each, cell 2.95 x 4.35, pitch 3.65 x 5.05)
  const cells = [];
  for (let r = 0; r < 2; r++) for (let c = 0; c < 16; c++) cells.push(box(2.95, 0.03, 4.35, -57.7 / 2 + 2.95 / 2 + c * 3.65, T + BH + 0.06, bz + (r === 0 ? -1 : 1) * 5.05 / 2));
  p.add('character_cells', merge(cells), mat('lcd_cells', 0x6f9361, 0, 0.35));
  const hdr = [], pins = [], NAMES = ['VSS', 'VDD', 'V0', 'RS', 'RW', 'E', 'DB0', 'DB1', 'DB2', 'DB3', 'DB4', 'DB5', 'DB6', 'DB7', 'LEDA', 'LEDK'];
  for (let i = 0; i < 16; i++) {
    const x = -PW / 2 + 8.0 + i * PITCH, z = Z(2.5);
    hdr.push(cylY(0.9, T, T + 0.04, 12, x, z));
    pins.push({ pin: i + 1, name: NAMES[i], x: +x.toFixed(3), z: +z.toFixed(3) });
  }
  p.add('header_pads', merge(hdr), mat('lcd_pads', 0xc9a227, 0.8, 0.35));
  p.extra.pins = pins; p.extra.mountingHoles = 'four 2.9 mm holes, 75.0 x 31.0 mm apart';
  p.checks = [{ meshes: ['pcb'], expect: [80, 1.6, 36], what: 'PCB' }, { meshes: ['viewing_area'], expect: [64.5, 0.05, 14.5], what: 'viewing area' }];
  p.notes.push('Origin: centre of the bottom of the PCB. Pin 1 (VSS) is 8.0 mm from the left edge, 2.5 mm from the top edge (-Z), 16 pads 2.54 mm apart. Display faces up (+Y). The drawing gives 70.70 x 23.80 for the metal frame, 64.50 x 14.50 for the viewing area and 57.70 x 9.40 for the active (dot) area; the earlier note "active area 70.70 x 16.00" mixed these up. Heights of the frame are ESTIMATED from the side view.');
  src(p, 'DATASHEET', ['JHD659-datasheet.pdf page 15, outline drawing: PCB 80.0 x 36.0, holes 75.0 x 31.0 (2.9 mm), frame 70.70 x 23.80, viewing area 64.50 x 14.50, active area 57.70 x 9.40, 13.5 mm max thick, pin table.']);
  return p;
}

// ---------------------------------------------------------------- 100 uF capacitor (kit: 3)
function capacitor100uf() {
  const p = new Part('capacitor_100uf');
  const R = 3.15, H = 11;
  p.add('can', lathe([[2.8, 0.45], [2.95, 0.45], [R, 0.7], [R, 1.4], [2.95, 1.65], [R, 1.9], [R, H - 0.3], [2.9, H], [2.6, H]], 32), mat('cap100_sleeve', 0x16245c, 0.1, 0.45));
  p.add('top', cylY(2.65, H - 0.25, H - 0.02, 32), mat('cap100_top', 0xbfc3c8, 0.9, 0.4));
  p.add('base', cylY(2.85, 0, 0.5, 32), mat('cap100_bung', 0x151515, 0, 0.8));
  const span = 0.9;
  p.add('stripe', new THREE.CylinderGeometry(R + 0.03, R + 0.03, 8.0, 12, 1, true, Math.PI / 2 - span / 2, span).translate(0, 6.2, 0), mat('cap100_stripe', 0x9fb4e8, 0, 0.5, { side: THREE.DoubleSide }));
  p.leg('positive', -PITCH / 2, 0, 0.3);
  p.leg('negative', PITCH / 2, 0, 0.3, LEG_BOTTOM + 1.5);
  p.checks = [{ meshes: ['can', 'top', 'base'], expect: [6.3, 11, 6.3], what: 'can' }];
  p.notes.push('Kit value is 100 uF (the set 1 model is a larger 8 x 12 mm can). Stripe and shorter negative leg on +X. Legs 2.54 mm apart (real 6.3 mm cans have 2.5 mm spacing).');
  src(p, 'ESTIMATED', ['100 uF x 3 from the Arduino kit list. 6.3 x 11 mm is a common size for 100 uF 16 to 25 V; read the voltage on the real can.']);
  return p;
}

// ---------------------------------------------------------------- breadboard, 400 points
function breadboard() {
  const p = new Part('breadboard_400');
  const L = 82.5, W = 54.5, H = 8.5, COLS = 30;
  p.add('body', box(L, H, W, 0, H / 2, 0), mat('bb_body', 0xf3f3ef, 0, 0.75));
  p.add('channel', box(COLS * PITCH, 0.2, 2.2, 0, H + 0.01, 0), mat('bb_channel', 0xd9d9d3, 0, 0.8));
  const holes = [], grid = { pitchMm: PITCH, columns: COLS, rows: 'a-e above the channel, f-j below', rails: 'two rails each side, 25 holes in groups of 5' };
  const x0 = -(COLS - 1) / 2 * PITCH;
  const rowZ = (r) => (r < 5 ? -(1.27 + 2.54 * (5 - r) - 1.27) - 2.54 * 0.5 : 2.54 * 0.5 + 1.27 + 2.54 * (r - 5) - 1.27) * 1;
  const zOf = {}; 'abcdefghij'.split('').forEach((ch, r) => { zOf[ch] = +(r < 5 ? -(3.81 + (4 - r) * PITCH) : 3.81 + (r - 5) * PITCH).toFixed(3); });
  for (let c = 0; c < COLS; c++) for (const ch of 'abcdefghij') holes.push(box(1.0, 0.1, 1.0, x0 + c * PITCH, H - 0.02, zOf[ch]));
  const railZ = [-(W / 2 - 3.0), -(W / 2 - 3.0 - PITCH), W / 2 - 3.0 - PITCH, W / 2 - 3.0];
  for (const z of railZ) for (let g = 0; g < 5; g++) for (let k = 0; k < 5; k++) holes.push(box(1.0, 0.1, 1.0, x0 + PITCH * (1 + g * 6 + k), H - 0.02, z));
  p.add('holes', merge(holes), mat('bb_holes', 0x2a2a2a, 0, 0.9));
  const stripe = (z, c) => box(L - 6, 0.04, 0.5, 0, H + 0.01, z);
  p.add('rail_red', merge(stripe(-(W / 2 - 1.2)), stripe(W / 2 - 3.0 - PITCH - 1.9)), mat('bb_red', 0xd42020, 0, 0.6));
  p.add('rail_blue', merge(stripe(-(W / 2 - 3.0 - PITCH - 1.9)), stripe(W / 2 - 1.2)), mat('bb_blue', 0x2050d0, 0, 0.6));
  grid.holeZ = zOf; grid.railZ = railZ.map((z) => +z.toFixed(3)); grid.firstColumnX = +x0.toFixed(3); grid.topY = H;
  p.extra.grid = grid;
  p.checks = [{ meshes: ['body'], expect: [L, H, W], what: 'body' }];
  p.notes.push('Origin: centre of the bottom face. Top surface at y = 8.5. 30 columns x 10 rows (a to j) with the centre channel, plus 4 power rails of 25 holes = 400. extra.grid gives every hole position, so parts can snap to it.');
  src(p, 'ESTIMATED', ['400 points (30 x 10 + 4 x 25) from the Arduino kit list.', 'Outside size 82.5 x 54.5 x 8.5 mm is the usual 400-point board; Arduino BreadboardSolidWire.pdf is not in his folder.']);
  return p;
}

// ---------------------------------------------------------------- jumper wires
function jumperSolid() {
  const p = new Part('jumper_solid');
  const span = 4 * PITCH, Hh = 2.0, r = 0.32;
  p.add('insulation', wire([[-span / 2, 0.4, 0], [-span / 2, Hh - 0.3, 0], [-span / 2 + 0.3, Hh, 0], [span / 2 - 0.3, Hh, 0], [span / 2, Hh - 0.3, 0], [span / 2, 0.4, 0]], r + 0.25), mat('jumper_insulation', 0x2a7de1, 0, 0.5));
  p.leg('a', -span / 2, 0, 0.4, LEG_BOTTOM, cylY(r, LEG_BOTTOM, 0.4, 8, -span / 2, 0));
  p.leg('b', span / 2, 0, 0.4, LEG_BOTTOM, cylY(r, LEG_BOTTOM, 0.4, 8, span / 2, 0));
  p.extra.recolour = 'insulation material colour; the kit has 70 in several colours and lengths';
  p.checks = [{ meshes: ['insulation'], expect: [span + 1.14, 2.17, 1.14], what: 'insulation' }];
  p.notes.push('One solid-core jumper spanning 4 holes (10.16 mm). Stretch the middle along X for longer ones.');
  src(p, 'ESTIMATED', ['70 solid-core jumpers from the Arduino kit list; lengths and colours vary.']);
  return p;
}
function jumperStranded() {
  const p = new Part('jumper_stranded');
  const pts = [[-40, 9, 0], [-30, 16, 6], [-10, 20, 10], [10, 20, 10], [30, 16, 6], [40, 9, 0]];
  const curve = new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q)));
  p.add('insulation', new THREE.TubeGeometry(curve, 40, 0.75, 8, false), mat('stranded_insulation', 0xc02020, 0, 0.55));
  for (const [n, x] of [['a', -40], ['b', 40]]) {
    p.add('housing_' + n, box(2.6, 9, 2.6, x, 4.5 + 0.5, 0), mat('stranded_housing', 0x111111, 0, 0.6));
    p.leg(n, x, 0, 0.5, LEG_BOTTOM, box(0.64, 0.5 - LEG_BOTTOM, 0.64, x, (0.5 + LEG_BOTTOM) / 2, 0));
  }
  p.extra.recolour = 'insulation: red or black (the kit has one bundle of each)';
  p.checks = [{ meshes: null, expect: [82.6, 27.23, 12.53], what: 'whole wire (shortened)' }];
  p.notes.push('Flexible wire with a male pin in a black housing at each end, pins 80 mm apart in this model. Recolour the insulation for black.');
  src(p, 'ESTIMATED', ['Stranded jumper wires (red, black) from the Arduino kit list; length shortened for the bench.']);
  return p;
}

// ---------------------------------------------------------------- USB cable (A to B)
function usbCable() {
  const p = new Part('usb_cable_ab');
  const metal = mat('usb_metal', 0xc8c8cc, 0.9, 0.35), mold = mat('usb_mold', 0x1b1b1d, 0, 0.6);
  // USB-A plug at -X: metal 12.0 x 4.5, 12 mm long; overmould 16 x 8 x 22
  p.add('plug_a_metal', box(12, 4.5, 12, -70, 4.0, 0).rotateY(0), metal);
  p.add('plug_a_mould', box(22, 8, 16, -53, 4.0, 0), mold);
  // USB-B plug at +X: metal 8.0 wide, 7.3 high, 9 mm long; overmould 13 x 12 x 22
  p.add('plug_b_metal', box(9, 7.3, 8, 70, 6.0, 0), metal);
  p.add('plug_b_mould', box(22, 12, 13, 54.5, 6.0, 0), mold);
  const curve = new THREE.CatmullRomCurve3([[-42, 4, 0], [-25, 3, 14], [0, 2.5, 20], [25, 3, 14], [43.5, 6, 0]].map((q) => new THREE.Vector3(...q)));
  p.add('cable', new THREE.TubeGeometry(curve, 48, 2.0, 10, false), mold);
  p.extra.ends = { a: { mesh: 'plug_a_metal', x: -76 }, b: { mesh: 'plug_b_metal', x: 74.5, fitsUno: 'usb on arduino_uno.glb' } };
  p.checks = [{ meshes: ['plug_b_metal'], expect: [9, 7.3, 8], what: 'B plug metal' }];
  p.notes.push('Origin: centre of the bottom. USB-A end at -X (computer), USB-B end at +X (Uno). The cable is shortened to about 150 mm so it fits the bench.');
  src(p, 'ESTIMATED', ['USB A to B from the Arduino kit list. Plug sizes are the usual USB 2.0 shapes; Arduino USBcable.PDF is not in his folder.']);
  return p;
}

// ---------------------------------------------------------------- 9 V snap
function snap9v() {
  const p = new Part('snap_9v');
  const cap = mat('snap_cap', 0x161618, 0, 0.6), metal = mat('snap_metal', 0xc8c8cc, 0.9, 0.35);
  p.add('cap', box(25.5, 6.5, 13.5, 0, 3.25, 0), cap);
  p.add('terminal_positive', new THREE.CylinderGeometry(4.0, 4.0, 2.5, 6).rotateZ(Math.PI / 2).translate(-12.75 - 1.2, 3.25, -6.35 * 0 + 0, 0).translate(0, 0, 0), metal);
  p.scene.getObjectByName('terminal_positive').position.z = -6.35 * 0;
  p.add('terminal_negative', new THREE.CylinderGeometry(2.9, 2.9, 2.5, 18).rotateZ(Math.PI / 2).translate(-12.75 - 1.2, 3.25, 0), metal);
  p.scene.getObjectByName('terminal_positive').position.z = -3.2;
  p.scene.getObjectByName('terminal_negative').position.z = 3.2;
  const wireTo = (n, c, z) => p.add(n, wire([[12.75, 3.25, z], [20, 3, z], [45, 1.2, z * 2]], 0.6), mat(n, c, 0, 0.55));
  wireTo('wire_red', 0xc02020, -1.6); wireTo('wire_black', 0x151515, 1.6);
  for (const [n, z] of [['red_tip', -3.2], ['black_tip', 3.2]]) p.add(n, cylBetween([45, 1.2, z], [52, 1.0, z], 0.35), metal);
  p.extra.mates = 'battery_9v terminals: the snap\'s hexagonal crown fits the battery\'s small round stud (+), and the round socket fits the battery\'s hex crown (-)';
  p.checks = [{ meshes: ['cap'], expect: [25.5, 6.5, 13.5], what: 'cap' }];
  p.notes.push('Origin: centre of the bottom of the cap. Snap terminals at -X, wires leave at +X with tinned ends (red +, black -). On the snap the hexagonal crown is the positive connection.');
  src(p, 'ESTIMATED', ['9 V battery snap from the Arduino kit list; Arduino 9vBatterySnap.PDF not in his folder. Terminal spacing matches battery_9v.glb (12.7 mm).']);
  return p;
}

// ---------------------------------------------------------------- 40 x 1 male header
function header40() {
  const p = new Part('header_40');
  const N = 40, PL = 2.5, ABOVE = 6.0, BELOW = 3.0;
  const len = N * PITCH;
  const plastic = [];
  for (let i = 0; i < N; i++) plastic.push(box(PITCH - 0.06, PL, 2.5, (i - (N - 1) / 2) * PITCH, PL / 2, 0));
  p.add('plastic', merge(plastic), mat('header_plastic', 0x151517, 0, 0.6));
  const tops = [];
  for (let i = 0; i < N; i++) {
    const x = (i - (N - 1) / 2) * PITCH;
    tops.push(box(0.64, ABOVE, 0.64, x, PL + ABOVE / 2, 0));
    p.legs.push({ name: String(i + 1), mesh: 'pins_below', x: +x.toFixed(3), z: 0, yBottom: -BELOW });
  }
  p.add('pins_above', merge(tops), mat('header_pins', 0xc9a227, 0.8, 0.35));
  p.add('pins_below', merge(p.legs.map((l) => box(0.64, BELOW, 0.64, l.x, -BELOW / 2, 0))), mat('header_pins_b', 0xc9a227, 0.8, 0.35));
  p.checks = [{ meshes: ['plastic'], expect: [len - 0.06, PL, 2.5], what: 'plastic strip' }];
  p.notes.push('40 square pins (0.64 mm), 2.54 mm apart; 6.0 mm above and 3.0 mm below a 2.5 mm plastic strip. One mesh for all the pins below (named in legs). Snap off any length.');
  src(p, 'ESTIMATED', ['Male pins strip (40 x 1) from the Arduino kit list. Pin lengths are the common standard ones.']);
  return p;
}

// ---------------------------------------------------------------- transparent gels (red, green, blue)
function gels() {
  const p = new Part('colour_gels');
  const S = 40, T = 0.2;
  [['gel_red', 0xff2a2a, -6], ['gel_green', 0x22d04a, 0], ['gel_blue', 0x2a6bff, 6]].forEach(([n, c, o], i) => {
    const m = p.add(n, box(S, T, S, 0, T / 2 + i * 0.25, 0), mat(n, c, 0, 0.2, { transparent: true, opacity: 0.55 }));
    m.position.x = o; m.position.z = -o; m.rotation.y = (i - 1) * 0.12;
  });
  p.checks = [{ meshes: ['gel_green'], expect: [S, T, S], what: 'one gel' }];
  p.notes.push('Three loose coloured filter sheets, used over the phototransistors in the colour-mixing lamp project. Fanned out so all three show.');
  src(p, 'ESTIMATED', ['Transparent gels (red, green, blue) from the Arduino kit list. Real sheet size unknown: measure one.']);
  return p;
}

// ---------------------------------------------------------------- wooden base
function basePlate() {
  const p = new Part('base_plate');
  const L = 180, W = 110, T = 3;
  const sh = new THREE.Shape(); const r = 4;
  sh.moveTo(-L / 2 + r, -W / 2); sh.lineTo(L / 2 - r, -W / 2); sh.absarc(L / 2 - r, -W / 2 + r, r, -Math.PI / 2, 0); sh.lineTo(L / 2, W / 2 - r);
  sh.absarc(L / 2 - r, W / 2 - r, r, 0, Math.PI / 2); sh.lineTo(-L / 2 + r, W / 2); sh.absarc(-L / 2 + r, W / 2 - r, r, Math.PI / 2, Math.PI);
  sh.lineTo(-L / 2, -W / 2 + r); sh.absarc(-L / 2 + r, -W / 2 + r, r, Math.PI, 1.5 * Math.PI);
  // Uno mounting holes (left half), matched to arduino_uno.glb
  const unoX = -L / 2 + 10 + 68.58 / 2, holes = [[13.97, 2.54], [15.24, 50.8], [66.04, 7.62], [66.04, 35.56]];
  for (const [hx, hy] of holes) { const h = new THREE.Path(); h.absarc(unoX + hx - 68.58 / 2, hy - 53.34 / 2, 1.6, 0, Math.PI * 2, true); sh.holes.push(h); }
  p.add('board', new THREE.ExtrudeGeometry(sh, { depth: T, bevelEnabled: false, curveSegments: 12 }).rotateX(-Math.PI / 2), mat('base_wood', 0xd7b98a, 0, 0.8));
  p.add('breadboard_outline', box(82.5, 0.05, 54.5, L / 2 - 10 - 82.5 / 2, T + 0.02, 0), mat('base_mark', 0xb89766, 0, 0.8));
  p.extra.places = { arduino_uno: { x: +unoX.toFixed(2), y: T, z: 0 }, breadboard_400: { x: +(L / 2 - 10 - 82.5 / 2).toFixed(2), y: T, z: 0 } };
  p.checks = [{ meshes: ['board'], expect: [L, T, W], what: 'board' }];
  p.notes.push('Origin: centre of the bottom face. Uno on the left (its four holes are cut), breadboard on the right. Size is a placeholder until measured.');
  src(p, 'ESTIMATED', ['Easy-to-assemble wooden base from the Arduino kit list. No size anywhere in his files: measure the real base (length, width, thickness, hole positions).']);
  return p;
}

// ---------------------------------------------------------------- build + export (same as make-parts.mjs)
const parts = [
  ledWhite(), ledRgb(), phototransistor(), tmp36(), bc547(), tiltSensor(), l293d(), opto4n35(), irf520(), diode1n4007(),
  piezo(), servo(), dcMotor(), lcd(), capacitor100uf(),
  breadboard(), jumperSolid(), jumperStranded(), usbCable(), snap9v(), header40(), gels(), basePlate(),
];

fs.mkdirSync(OUT, { recursive: true });
const exporter = new GLTFExporter();
const r3 = (v) => +v.toFixed(3);
const manifest = {
  generator: 'make-kit-parts.mjs (three.js r' + THREE.REVISION + ')', built: new Date().toISOString().slice(0, 10),
  units: 'mm', up: '+Y', legPitchMm: PITCH,
  origin: 'board surface (y=0), midpoint between the two outermost legs; parts without legs: centre of the bottom face',
  statusKey: { DATASHEET: 'read from a datasheet in his folder', 'KIT-NOTES': 'from his kit notes (Arduino part PDFs)', ESTIMATED: 'typical size, measure before trusting' },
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
  if (decals) fs.writeFileSync(path.join(OUT, p.name + '.decals.json'), JSON.stringify(decals, null, 1));
  const buf = Buffer.from(await exporter.parseAsync(p.scene, { binary: true }));
  const file = p.name + '.glb';
  fs.writeFileSync(path.join(OUT, file), buf);
  manifest.parts[p.name] = { file, status: p.extra.source.status, sizeMm: size.toArray().map(r3), bboxMin: bb.min.toArray().map(r3), bboxMax: bb.max.toArray().map(r3),
    triangles: t, bytes: buf.length, legs: p.legs, meshes, ...rest, checks: measured, notes: p.notes.join(' ') };
  console.log(file.padEnd(26), String(buf.length).padStart(7), 'B', String(t).padStart(6), 'tris', p.extra.source.status.padEnd(10), measured.map((m) => (m.ok ? 'ok ' : 'OFF ') + m.what + ' ' + m.measuredMm.join('x')).join(' | '));
}
fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2));
console.log('wrote', Object.keys(manifest.parts).length, 'parts');
