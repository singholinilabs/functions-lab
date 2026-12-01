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
/** A flat rectangle of a given colour laid on the board top: silkscreen blocks, pads, labels. */
const flat = (w, d, x, z, y, h = 0.05) => box(w, h, d, x, y + h / 2, z);

/**
 * A breadboard-style board: PCB on a black header spacer, male pins going down into the breadboard.
 * Origin: breadboard surface (y = 0) under the middle of the board. Rows of pins run along X.
 * rows: [{ z, names }] pins are numbered from -X to +X.
 */
function pinBoard(p, { L, W, T, rows, spacer = 2.5, colour, pinTip = 0.9 }) {
  const y0 = spacer, top = y0 + T;
  p.add('pcb', box(L, T, W, 0, y0 + T / 2, 0), mat('pcb', colour, 0, 0.55));
  const plastic = [], pins = [], pads = [];
  for (const r of rows) {
    const n = r.names.length, span = (n - 1) * PITCH;
    plastic.push(box(span + PITCH, spacer, PITCH, 0, spacer / 2, r.z));
    r.names.forEach((nm, i) => {
      const x = -span / 2 + i * PITCH;
      pins.push(box(0.64, top + pinTip - LEG_BOTTOM, 0.64, x, (LEG_BOTTOM + top + pinTip) / 2, r.z));
      pads.push(cylY(0.95, top, top + 0.04, 12, x, r.z));
      p.legs.push({ name: nm, mesh: 'pins', x: +x.toFixed(3), z: +r.z.toFixed(3), yBottom: LEG_BOTTOM });
    });
  }
  p.add('header_plastic', merge(plastic), mat('header_plastic', 0x151517, 0, 0.6));
  p.add('pins', merge(pins), mat('pins', 0xd4af37, 0.85, 0.35));
  p.add('pads', merge(pads), mat('pads', 0xd8b25a, 0.9, 0.3));
  return { y0, top };
}

// ---------------------------------------------------------------- 1. Arduino Nano (classic, ATmega328P)
function nano() {
  const p = new Part('arduino_nano');
  const L = 45, W = 18, T = 1.6;
  const rowA = ['D13', '3V3', 'AREF', 'A0', 'A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7', '5V', 'RST_A', 'GND_A', 'VIN'];
  const rowB = ['D12', 'D11', 'D10', 'D9', 'D8', 'D7', 'D6', 'D5', 'D4', 'D3', 'D2', 'GND_B', 'RST_B', 'RX0', 'TX1'];
  const { top } = pinBoard(p, { L, W, T, colour: 0x0b6e8e, rows: [{ z: -7.62, names: rowA }, { z: 7.62, names: rowB }] });
  // mini-USB B at the -X end, overhanging the edge a little
  p.add('usb', smd(9.2, 7.7, 3.9, -L / 2 + 3.6, 0, top), mat('usb_shell', 0xc4c7cc, 0.9, 0.35));
  p.add('usb_port', box(0.3, 2.6, 6.6, -L / 2 - 1.0, top + 1.95, 0), mat('usb_port', 0x232326, 0, 0.7));
  // ATmega328P TQFP-32 (7 x 7 mm body, 9 x 9 mm over the pins), turned 45 degrees like on the real board
  const chip = new THREE.Group(); chip.position.set(4, 0, 0); chip.rotation.y = Math.PI / 4; p.scene.add(chip);
  p.add('chip', smd(7, 7, 1.0, 0, 0, top), mat('chip', 0x1a1a1c, 0, 0.5), chip);
  const leads = [];
  for (let i = 0; i < 8; i++) { const o = -2.8 + i * 0.8; leads.push(smd(1, 0.35, 0.2, -4, o, top), smd(1, 0.35, 0.2, 4, o, top), smd(0.35, 1, 0.2, o, -4, top), smd(0.35, 1, 0.2, o, 4, top)); }
  p.add('chip_pins', merge(leads), mat('chip_pins', 0xc8c8cc, 0.9, 0.4), chip);
  p.add('pin1_dot', cylY(0.35, top + 1.0, top + 1.03, 10, -2.6, -2.6), mat('pin1_dot', 0x5a5a60, 0, 0.6), chip);
  // USB to serial chip, crystal/resonator, regulator, reset button, four LEDs and the ICSP pads
  p.add('usb_chip', smd(5.3, 5.3, 1.2, -9.5, 0, top), mat('usb_chip', 0x1a1a1c, 0, 0.5));
  p.add('crystal', smd(3.2, 1.6, 0.9, 10.5, 3.5, top), mat('crystal', 0xd9c9a3, 0, 0.5));
  p.add('regulator', smd(3.0, 3.6, 1.2, -14.2, -4.3, top), mat('regulator', 0x1a1a1c, 0, 0.5));
  p.add('reset_button', smd(3.2, 4.2, 1.6, -1.0, -5.5, top), mat('reset_base', 0xe8e8ea, 0.2, 0.5));
  p.add('reset_cap', cylY(1.0, top + 1.6, top + 2.2, 14, -1.0, -5.5), mat('reset_cap', 0x2a2a2e, 0, 0.6));
  p.add('led_tx', smd(1.6, 0.8, 0.5, -3.2, 4.8, top), mat('led_tx', 0xff5030, 0, 0.4));
  p.add('led_rx', smd(1.6, 0.8, 0.5, -3.2, 3.6, top), mat('led_rx', 0xff5030, 0, 0.4));
  p.add('led_power', smd(1.6, 0.8, 0.5, -3.2, 2.4, top), mat('led_power', 0x2fd05a, 0, 0.4));
  p.add('led_l', smd(1.6, 0.8, 0.5, -3.2, 1.2, top), mat('led_l', 0xf2a01e, 0, 0.4));
  const icsp = [];
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) icsp.push(cylY(0.5, top, top + 0.05, 10, L / 2 - 2.6 - j * PITCH, (i - 1) * PITCH));
  p.add('icsp_pads', merge(icsp), mat('icsp_pads', 0xd8b25a, 0.9, 0.3));
  p.checks = [{ meshes: ['pcb'], expect: [45, 1.6, 18], what: 'PCB' }];
  src(p, 'DATASHEET', [
    'Arduino Nano A000005 docs and datasheet (docs.arduino.cc/hardware/nano): board 18 x 45 mm, weight 7 g, Mini-B USB, ATmega328 at 16 MHz. Checked 2 Dec 2026.',
    'Two rows of 15 pins, 0.6 inch (15.24 mm) apart, 2.54 mm pitch (DIP-30 footprint).',
    'Chip, LED and button positions are approximate; PCB thickness 1.6 mm is the usual value, not from the datasheet.']);
  p.notes.push('Origin is the breadboard surface under the middle of the board; pins go down to y = -6 into the breadboard. USB at -X. Row D13...VIN at -Z, row D12...TX1 at +Z, numbered from the USB end.');
  return p;
}

// ---------------------------------------------------------------- 2. Arduino Mega 2560 Rev3
function mega() {
  const p = new Part('arduino_mega2560');
  const BW = 101.52, BD = 53.34, T = 1.6, cx = BW / 2, cy = BD / 2;
  const X = (xb) => xb - cx, Z = (yb) => -(yb - cy);
  const bbox = (xb0, xb1, yb0, yb1, y0, y1) => box(xb1 - xb0, y1 - y0, yb1 - yb0, X((xb0 + xb1) / 2), (y0 + y1) / 2, Z((yb0 + yb1) / 2));
  // same left-hand shape as the Uno (shield compatible), longer to the right
  const outline = [[0, 0], [99.06, 0], [101.52, 2.54], [101.52, 50.8], [99.06, 53.34], [0, 53.34]];
  const sh = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x - cx, y - cy)));
  for (const [hx, hy] of [[13.97, 2.54], [15.24, 50.8], [66.04, 7.62], [66.04, 35.56], [90.17, 50.8], [96.52, 2.54]]) {
    const h = new THREE.Path(); h.absarc(hx - cx, hy - cy, 1.6, 0, Math.PI * 2, true); sh.holes.push(h);
  }
  p.add('pcb', new THREE.ExtrudeGeometry(sh, { depth: T, bevelEnabled: false, curveSegments: 10 }).rotateX(-Math.PI / 2), mat('pcb', 0x00878f, 0, 0.55));
  const HH = 8.5, mil = 0.0254;
  const D = (a, b) => Array.from({ length: Math.abs(b - a) + 1 }, (_, i) => 'D' + (a < b ? a + i : a - i));
  const rows = [
    { yb: 50.8, x0: 740 * mil, names: ['SCL', 'SDA', 'AREF', 'GND', ...D(13, 8)] },
    { yb: 50.8, x0: 1800 * mil, names: D(7, 0) },
    { yb: 50.8, x0: 2600 * mil, names: D(14, 21) },
    { yb: 2.54, x0: 1100 * mil, names: ['NC', 'IOREF', 'RESET', '3V3', '5V', 'GND1', 'GND2', 'VIN'] },
    { yb: 2.54, x0: 2000 * mil, names: Array.from({ length: 8 }, (_, i) => 'A' + i) },
    { yb: 2.54, x0: 2400 * mil, names: Array.from({ length: 8 }, (_, i) => 'A' + (8 + i)) }];
  const hdr = [], hol = [], pins = [];
  for (const r of rows) {
    const n = r.names.length;
    hdr.push(bbox(r.x0 - 1.27, r.x0 + (n - 1) * PITCH + 1.27, r.yb - 1.27, r.yb + 1.27, T, T + HH));
    r.names.forEach((nm, i) => { const xb = r.x0 + i * PITCH; hol.push(box(1.0, 0.04, 1.0, X(xb), T + HH + 0.01, Z(r.yb))); pins.push({ name: nm, x: +X(xb).toFixed(3), z: +Z(r.yb).toFixed(3), yTop: T + HH }); });
  }
  // the double row at the right-hand end: 5V, 22 to 53, GND (2 x 18)
  const dx = [3800 * mil, 3900 * mil], dy0 = 47.0;
  hdr.push(bbox(dx[0] - 1.27, dx[1] + 1.27, dy0 - 17 * PITCH - 1.27, dy0 + 1.27, T, T + HH));
  for (let i = 0; i < 18; i++) for (let j = 0; j < 2; j++) {
    const nm = i === 0 ? (j ? '5V_B' : '5V_A') : i === 17 ? (j ? 'GND_D' : 'GND_C') : 'D' + (22 + (i - 1) * 2 + j);
    const xb = dx[j], yb = dy0 - i * PITCH;
    hol.push(box(1.0, 0.04, 1.0, X(xb), T + HH + 0.01, Z(yb))); pins.push({ name: nm, x: +X(xb).toFixed(3), z: +Z(yb).toFixed(3), yTop: T + HH });
  }
  p.add('headers', merge(hdr), mat('header_plastic', 0x151517, 0, 0.6));
  p.add('header_holes', merge(hol), mat('header_holes', 0x6d6248, 0.6, 0.5));
  p.add('usb', bbox(-6.2, 9.8, 32.1, 44.1, T, T + 10.9), mat('usb_shell', 0xc4c7cc, 0.9, 0.35));
  p.add('usb_port', bbox(-6.25, -5.9, 34.0, 42.2, T + 2.2, T + 9.4), mat('usb_port', 0x232326, 0, 0.7));
  p.add('barrel_jack', bbox(-1.8, 11.4, 3.1, 12.1, T, T + 10.9), mat('jack_plastic', 0x161618, 0, 0.6));
  p.add('barrel_jack_hole', new THREE.CylinderGeometry(3.1, 3.1, 0.3, 20).rotateZ(Math.PI / 2).translate(X(-1.85), T + 6.4, Z(7.6)), mat('jack_hole', 0x4a4a50, 0.5, 0.5));
  // ATmega2560 TQFP-100 (14 x 14 mm body), turned 45 degrees
  const chip = new THREE.Group(); chip.position.set(X(55), 0, Z(25)); chip.rotation.y = Math.PI / 4; p.scene.add(chip);
  p.add('chip', smd(14, 14, 1.0, 0, 0, T), mat('chip', 0x1a1a1c, 0, 0.5), chip);
  const leads = [];
  for (let i = 0; i < 25; i++) { const o = -6 + i * 0.5; leads.push(smd(1, 0.22, 0.2, -7.5, o, T), smd(1, 0.22, 0.2, 7.5, o, T), smd(0.22, 1, 0.2, o, -7.5, T), smd(0.22, 1, 0.2, o, 7.5, T)); }
  p.add('chip_pins', merge(leads), mat('chip_pins', 0xc8c8cc, 0.9, 0.4), chip);
  p.add('pin1_dot', cylY(0.6, T + 1.0, T + 1.03, 12, -5.5, -5.5), mat('pin1_dot', 0x5a5a60, 0, 0.6), chip);
  p.add('usb_chip', bbox(19.5, 25.5, 34.5, 40.5, T, T + 1.0), mat('usb_chip', 0x1a1a1c, 0, 0.5));
  p.add('crystal', bbox(34.0, 37.7, 20.0, 31.0, T, T + 3.5), mat('crystal', 0xcfd2d6, 0.9, 0.3));
  p.add('reset_button', bbox(3.2, 9.2, 46.3, 52.3, T, T + 3.0), mat('reset_base', 0xb9bcc2, 0.9, 0.4));
  p.add('reset_cap', cylY(1.6, T + 3.0, T + 4.3, 16, X(6.2), Z(49.3)), mat('reset_cap', 0xb5651d, 0, 0.6));
  p.add('capacitors', merge(cylY(3.15, T, T + 6.0, 20, X(14.5), Z(18.0)), cylY(3.15, T, T + 6.0, 20, X(21.5), Z(18.0))), mat('smd_cap', 0xc4c7cc, 0.85, 0.35));
  p.add('icsp', bbox(84.0, 89.1, 24.1, 31.8, T, T + 2.5), mat('icsp_plastic', 0x151517, 0, 0.6));
  const ip = [];
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) ip.push(bbox(84.98 + j * PITCH, 85.62 + j * PITCH, 25.08 + i * PITCH, 25.72 + i * PITCH, T + 2.5, T + 8.3));
  p.add('icsp_pins', merge(ip), mat('icsp_pins', 0xc9a227, 0.8, 0.35));
  p.add('led_power', bbox(72.0, 73.8, 37.0, 37.9, T, T + 0.6), mat('led_power', 0x35d05a, 0, 0.4));
  p.add('led_l', bbox(27.0, 28.8, 43.2, 44.1, T, T + 0.6), mat('led_l', 0xf2a01e, 0, 0.4));
  p.extra.pins = pins;
  p.checks = [{ meshes: ['pcb'], expect: [101.52, 1.6, 53.34], what: 'PCB' }];
  src(p, 'DATASHEET', [
    'Arduino Mega 2560 Rev3 (A000067) tech specs: length 101.52 mm, width 53.3 mm, weight 37 g; 54 digital pins (15 PWM), 16 analog inputs. Checked 2 Dec 2026.',
    'Left half uses the Uno R3 shape and header positions (shield compatible); the extra headers and the right-hand double row follow the standard Mega layout. Chip and part positions are approximate.']);
  p.notes.push('Origin is the centre of the bottom face of the PCB, like the Uno. USB and barrel jack at -X. Header pin names are in extra.pins.');
  return p;
}

// ---------------------------------------------------------------- 3. ESP32-DevKitC V4 (ESP32-WROOM-32E)
function esp32() {
  const p = new Part('esp32_devkitc');
  const L = 54.4, W = 27.9, T = 1.6;
  const j2 = ['3V3', 'EN', 'VP', 'VN', 'IO34', 'IO35', 'IO32', 'IO33', 'IO25', 'IO26', 'IO27', 'IO14', 'IO12', 'GND_J2', 'IO13', 'D2', 'D3', 'CMD', '5V'];
  const j3 = ['GND_1', 'IO23', 'IO22', 'TX', 'RX', 'IO21', 'GND_2', 'IO19', 'IO18', 'IO5', 'IO17', 'IO16', 'IO4', 'IO0', 'IO2', 'IO15', 'D1', 'D0', 'CLK'];
  // pin 1 is at the antenna end (+X), pin 19 by the USB (-X): list them from -X to +X
  const { top } = pinBoard(p, { L, W, T, colour: 0x141416, rows: [{ z: -12.7, names: [...j2].reverse() }, { z: 12.7, names: [...j3].reverse() }] });
  // the module: 18 x 25.5 x 3.1 mm. Metal can over the chip, PCB antenna at the end
  const mx = L / 2 - 25.5 / 2 + 0.5;
  p.add('module_pcb', smd(25.5, 18, 0.8, mx, 0, top), mat('module_pcb', 0x1b2a6b, 0, 0.55));
  p.add('shield', smd(17.6, 16.0, 2.3, mx - 25.5 / 2 + 0.6 + 8.8, 0, top + 0.8), mat('shield', 0xd2d5da, 0.95, 0.28));
  const ant = []; // meander antenna trace on the module end
  for (let i = 0; i < 6; i++) ant.push(flat(0.5, 14, mx + 25.5 / 2 - 1.2 - i * 1.1, 0, top + 0.8));
  for (let i = 0; i < 5; i++) ant.push(flat(1.1, 0.5, mx + 25.5 / 2 - 1.75 - i * 1.1, (i % 2 ? -1 : 1) * 6.75, top + 0.8));
  p.add('antenna', merge(ant), mat('antenna', 0xd8b25a, 0.9, 0.3));
  p.add('usb', smd(5.8, 7.6, 2.8, -L / 2 + 2.6, 0, top), mat('usb_shell', 0xc4c7cc, 0.9, 0.35));
  p.add('usb_port', box(0.3, 1.8, 6.6, -L / 2 - 0.4, top + 1.4, 0), mat('usb_port', 0x232326, 0, 0.7));
  p.add('usb_chip', smd(5, 5, 0.9, -12.5, 4.5, top), mat('usb_chip', 0x1a1a1c, 0, 0.5));
  p.add('regulator', smd(6.5, 7, 1.6, -14.5, -4.8, top), mat('regulator', 0x1a1a1c, 0, 0.5));
  const btn = (n, z) => { p.add(n + '_button', smd(4.2, 3.2, 1.4, -L / 2 + 4.5, z, top), mat(n + '_base', 0xe8e8ea, 0.2, 0.5)); p.add(n + '_cap', smd(2.2, 1.6, 0.6, -L / 2 + 4.5, z, top + 1.4), mat(n + '_cap', 0x2a2a2e, 0, 0.6)); };
  btn('en', -8.5); btn('boot', 8.5);
  p.add('led_power', smd(1.6, 0.8, 0.5, -6.0, -6.5, top), mat('led_power', 0xff3b30, 0, 0.4));
  p.checks = [{ meshes: ['pcb'], expect: [54.4, 1.6, 27.9], what: 'PCB' }, { meshes: ['module_pcb', 'shield'], expect: [25.5, 2.3 + 0.8, 18], what: 'ESP32-WROOM-32E module' }];
  src(p, 'ESTIMATED', [
    'Module size 18.0 x 25.5 x 3.1 mm from the Espressif ESP32-WROOM-32E datasheet, Table 1. Checked 2 Dec 2026.',
    'Pin names and order (J2, J3) from the Espressif ESP32-DevKitC V4 user guide. The guide gives the board size only as a drawing, so 54.4 x 27.9 mm and the 25.4 mm row spacing are typical values: measure your board.']);
  p.notes.push('Origin is the breadboard surface under the middle of the board. USB at -X, antenna end at +X. Pins numbered from the USB end here; on the board pin 1 (3V3 and GND) is at the antenna end. This board is 3.3 V: never put 5 V on a GPIO pin.');
  return p;
}

// ---------------------------------------------------------------- 4. Raspberry Pi Pico (RP2040)
function pico() {
  const p = new Part('raspberry_pi_pico');
  const L = 51, W = 21, T = 1.0;
  const left = ['GP0', 'GP1', 'GND_3', 'GP2', 'GP3', 'GP4', 'GP5', 'GND_8', 'GP6', 'GP7', 'GP8', 'GP9', 'GND_13', 'GP10', 'GP11', 'GP12', 'GP13', 'GND_18', 'GP14', 'GP15'];
  const right = ['VBUS', 'VSYS', 'GND_38', '3V3_EN', '3V3', 'ADC_VREF', 'GP28', 'AGND', 'GP27', 'GP26', 'RUN', 'GP22', 'GND_28', 'GP21', 'GP20', 'GP19', 'GP18', 'GND_23', 'GP17', 'GP16'];
  const { top } = pinBoard(p, { L, W, T, colour: 0x1d7a3a, rows: [{ z: 8.89, names: left }, { z: -8.89, names: right }], pinTip: 0.6 });
  // castellated edges: half-circle notches shown as gold half pads on the board edge
  const cast = [];
  for (const z of [10.5, -10.5]) for (let i = 0; i < 20; i++) cast.push(box(1.1, T + 0.04, 0.5, -24.13 + i * PITCH, 2.5 + T / 2, z));
  p.add('castellations', merge(cast), mat('castellations', 0xd8b25a, 0.9, 0.3));
  p.add('usb', smd(5.6, 7.8, 2.8, -L / 2 + 2.1, 0, top), mat('usb_shell', 0xc4c7cc, 0.9, 0.35));
  p.add('usb_port', box(0.3, 1.8, 6.6, -L / 2 - 0.75, top + 1.4, 0), mat('usb_port', 0x232326, 0, 0.7));
  p.add('chip', smd(7, 7, 0.9, 1.5, 0, top), mat('chip', 0x1a1a1c, 0, 0.5));
  p.add('pin1_dot', cylY(0.35, top + 0.9, top + 0.93, 10, -1.3, -2.8), mat('pin1_dot', 0x5a5a60, 0, 0.6));
  p.add('flash_chip', smd(5.3, 5.3, 1.6, 10.5, 0, top), mat('flash_chip', 0x1a1a1c, 0, 0.5));
  p.add('crystal', smd(3.2, 2.5, 0.8, -6.5, 3.8, top), mat('crystal', 0xcfd2d6, 0.9, 0.3));
  p.add('bootsel_button', smd(3.5, 4.5, 1.6, -12.0, -4.0, top), mat('bootsel_base', 0xe8e8ea, 0.2, 0.5));
  p.add('bootsel_cap', cylY(1.0, top + 1.6, top + 2.2, 14, -12.0, -4.0), mat('bootsel_cap', 0xf4f4f4, 0, 0.5));
  p.add('regulator', smd(3.0, 3.0, 1.0, -16.0, 4.5, top), mat('regulator', 0x1a1a1c, 0, 0.5));
  p.add('led_l', smd(1.6, 0.8, 0.5, -19.5, 4.5, top), mat('led_l', 0x35d05a, 0, 0.4));
  const swd = [0, 1, 2].map((i) => cylY(0.55, top, top + 0.05, 10, L / 2 - 1.3, (i - 1) * PITCH));
  p.add('swd_pads', merge(swd), mat('swd_pads', 0xd8b25a, 0.9, 0.3));
  p.checks = [{ meshes: ['pcb'], expect: [51, 1.0, 21], what: 'PCB' }];
  src(p, 'DATASHEET', [
    'Raspberry Pi Pico product brief and datasheet: form factor 21 mm x 51 mm, 1 mm thick PCB, 40 pins on a 0.1 inch pitch with edge castellations, RP2040 with 2 MB QSPI flash. Checked 2 Dec 2026.',
    'Pin names from the Pico pinout (GP0 is pin 1, next to the USB). Row spacing 17.78 mm (0.7 inch) and part positions are typical values.']);
  p.notes.push('Origin is the breadboard surface under the middle of the board; header pins go down to y = -6. USB at -X. This board is 3.3 V: never put 5 V on a GPIO pin.');
  return p;
}

// ---------------------------------------------------------------- build + export (same as make-kit-parts.mjs)
const parts = [nano(), mega(), esp32(), pico()];

fs.mkdirSync(OUT, { recursive: true });
const exporter = new GLTFExporter();
const r3 = (v) => +v.toFixed(3);
const manifest = {
  generator: 'make-board-parts.mjs (three.js r' + THREE.REVISION + ')', built: new Date().toISOString().slice(0, 10),
  units: 'mm', up: '+Y', legPitchMm: PITCH,
  origin: 'breadboard boards: breadboard surface (y=0) under the middle of the board; arduino_mega2560: centre of the bottom face',
  statusKey: { DATASHEET: "read from the maker's published datasheet or spec page", ESTIMATED: 'typical size, measure before trusting' },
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
  p.scene.userData = { units: 'mm', legs: p.legs, ...p.extra };
  const buf = Buffer.from(await exporter.parseAsync(p.scene, { binary: true }));
  const file = p.name + '.glb';
  fs.writeFileSync(path.join(OUT, file), buf);
  manifest.parts[p.name] = { file, status: p.extra.source.status, sizeMm: size.toArray().map(r3), bboxMin: bb.min.toArray().map(r3), bboxMax: bb.max.toArray().map(r3),
    triangles: t, bytes: buf.length, legs: p.legs, meshes, ...p.extra, checks: measured, notes: p.notes.join(' ') };
  console.log(file.padEnd(26), String(buf.length).padStart(7), 'B', String(t).padStart(6), 'tris', p.extra.source.status.padEnd(10), measured.map((m) => (m.ok ? 'ok ' : 'OFF ') + m.what + ' ' + m.measuredMm.join('x')).join(' | '));
}
fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2));
console.log('wrote', Object.keys(manifest.parts).length, 'parts');
