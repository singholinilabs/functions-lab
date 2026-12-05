// Makes the cast characters made in code (ten in 4.32, thirteen more in 4.41) as GLB files from three.js shapes, so no Blender is needed.
// Each model carries the same rig roles as the Blender cast (arm_screen_left/right pivots at the shoulder, head, eye, mouth)
// and face shapes (mouthSmile, jawOpen, mouthFrown on the mouth, eyeSquint on each eye). Moves (idle, hello, wave, cheer and
// the rest) are made in the app from those roles (src/v3/cast-clips.ts), so the files hold only shapes.
// Run: npm install --no-save three@0.187.0 && node tools/cast-build/make-cast.mjs   (writes site/v3/cast/<id>.glb)
// Original designs. © 2026 Parminder Singh. All rights reserved.
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import fs from 'node:fs';

globalThis.FileReader = class { readAsArrayBuffer(b) { b.arrayBuffer().then((x) => { this.result = x; this.onloadend && this.onloadend(); }); } };
const OUT = new URL('../../site/v3/cast/', import.meta.url);

const mats = new Map();
const mat = (color, o = {}) => { const k = color + JSON.stringify(o); if (!mats.has(k)) mats.set(k, new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0, ...o })); return mats.get(k); };
const mesh = (geo, m, name, pos = [0, 0, 0], rot = [0, 0, 0], sc = [1, 1, 1]) => { const x = new THREE.Mesh(geo, m); x.name = name; x.position.set(...pos); x.rotation.set(...rot); x.scale.set(...sc); return x; };
const group = (name, pos = [0, 0, 0], rig) => { const g = new THREE.Group(); g.name = name; g.position.set(...pos); if (rig) g.userData.rig = rig; return g; };
const rbox = (w, h, d, r = 0.06, s = 3) => { // rounded box from a box with pushed-in corners (cheap, few triangles)
  const g = new THREE.BoxGeometry(w, h, d, s, s, s), p = g.attributes.position, v = new THREE.Vector3(), hx = w / 2 - r, hy = h / 2 - r, hz = d / 2 - r;
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const c = new THREE.Vector3(Math.max(-hx, Math.min(hx, v.x)), Math.max(-hy, Math.min(hy, v.y)), Math.max(-hz, Math.min(hz, v.z))); const n = v.clone().sub(c); if (n.lengthSq() > 0) v.copy(c.add(n.normalize().multiplyScalar(r))); p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); return g; };

/** A mouth: a thin oval with face shapes. smile lifts the ends, jawOpen opens it, frown drops the ends. */
function mouth(w, color = 0x1f2937) {
  const g = new THREE.SphereGeometry(1, 20, 10); g.scale(w / 2, w * 0.09, w * 0.12);
  const p = g.attributes.position, base = p.array.slice(), smile = [], open = [], frown = [];
  for (let i = 0; i < p.count; i++) {
    const x = base[i * 3], y = base[i * 3 + 1], z = base[i * 3 + 2], k = (x / (w / 2)) ** 2;
    smile.push(x * 1.12, y + k * w * 0.22 - (1 - k) * w * 0.02, z);
    open.push(x * 0.75, y * 4.2 - w * 0.08, z);
    frown.push(x, y - k * w * 0.2 + (1 - k) * w * 0.02, z);
  }
  g.morphAttributes.position = [smile, open, frown].map((a) => new THREE.Float32BufferAttribute(a, 3));
  const m = mesh(g, mat(color), 'mouth_shape'); m.morphTargetDictionary = { mouthSmile: 0, jawOpen: 1, mouthFrown: 2 }; m.morphTargetInfluences = [0, 0, 0];
  const holder = group('mouth', [0, 0, 0], 'mouth'); holder.add(m); return holder;
}
/** One eye: white, a dark pupil and a highlight; eyeSquint flattens the white from the top. */
function eye(name, r) {
  const holder = group(name, [0, 0, 0], 'eye');
  const g = new THREE.SphereGeometry(r, 20, 14), p = g.attributes.position, sq = [];
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); sq.push(p.getX(i), y > 0 ? y * 0.35 : y, p.getZ(i)); }
  g.morphAttributes.position = [new THREE.Float32BufferAttribute(sq, 3)];
  const white = mesh(g, mat(0xffffff, { roughness: 0.25 }), name + '_white', [0, 0, 0], [0, 0, 0], [1, 1, 0.55]); white.morphTargetDictionary = { eyeSquint: 0 }; white.morphTargetInfluences = [0];
  holder.add(white, mesh(new THREE.SphereGeometry(r * 0.55, 16, 12), mat(0x111827, { roughness: 0.2 }), name + '_pupil', [0, -r * 0.05, r * 0.38], [0, 0, 0], [1, 1, 0.5]),
    mesh(new THREE.SphereGeometry(r * 0.17, 10, 8), mat(0xffffff, { emissive: 0xffffff, emissiveIntensity: 0.6 }), name + '_shine', [r * 0.2, r * 0.18, r * 0.62]));
  return holder;
}
/** Face on a head: two eyes and a mouth at the front (z), centred at y. */
function face(head, y, z, spread, eyeR, mouthW) {
  for (const [s, n] of [[-1, 'eye_l'], [1, 'eye_r']]) { const e = eye(n, eyeR); e.position.set(s * spread, y, z); head.add(e); }
  const m = mouth(mouthW); m.position.set(0, y - eyeR * 2.1, z + 0.01); head.add(m);
}
/** An arm that hangs from the shoulder at (x, y): pivot group with the rig role, a rounded upper arm and a ball hand. */
function arm(side, x, y, len, color, hand) {
  const pv = group(side < 0 ? 'arm_l' : 'arm_r', [x, y, 0], side < 0 ? 'arm_screen_left' : 'arm_screen_right');
  pv.rotation.z = side * 0.18;
  pv.add(mesh(new THREE.CapsuleGeometry(0.07, len, 4, 10), mat(color), (side < 0 ? 'arm_l' : 'arm_r') + '_limb', [0, -len / 2 - 0.05, 0]),
    mesh(new THREE.SphereGeometry(0.1, 14, 10), mat(hand), (side < 0 ? 'hand_l' : 'hand_r'), [0, -len - 0.12, 0]));
  return pv;
}
const legs = (root, xs, color, h = 0.28) => xs.forEach((x, i) => { root.add(mesh(new THREE.CylinderGeometry(0.045, 0.045, h, 10), mat(color, { metalness: 0.8, roughness: 0.3 }), 'leg_' + i, [x, h / 2, 0]));
  root.add(mesh(new THREE.SphereGeometry(0.09, 12, 8), mat(0x334155), 'foot_' + i, [x, 0.04, 0.03], [0, 0, 0], [1, 0.55, 1.4])); });

const MAKERS = {
  // Kora the potentiometer: blue body, a big turning knob for a head with a pointer line, three pins for legs
  kora() {
    const r = group('kora'); legs(r, [-0.25, 0, 0.25], 0xc0c7cf);
    r.add(mesh(rbox(0.9, 0.62, 0.55, 0.08), mat(0x1b6ca8), 'body', [0, 0.6, 0]));
    const head = group('head', [0, 0.92, 0], 'head'); r.add(head);
    head.add(mesh(new THREE.CylinderGeometry(0.46, 0.5, 0.62, 32), mat(0x1f2937, { roughness: 0.35 }), 'knob', [0, 0.31, 0]),
      mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.07, 32), mat(0xc0c7cf, { metalness: 0.7, roughness: 0.3 }), 'knob_ring', [0, 0.04, 0]),
      mesh(new THREE.BoxGeometry(0.06, 0.04, 0.34), mat(0xffd166, { emissive: 0xffd166, emissiveIntensity: 0.3 }), 'pointer', [0, 0.63, 0.2]));
    face(head, 0.36, 0.47, 0.17, 0.09, 0.2);
    r.add(arm(-1, -0.48, 0.82, 0.32, 0x1b6ca8, 0xffd166), arm(1, 0.48, 0.82, 0.32, 0x1b6ca8, 0xffd166));
    return r;
  },
  // Bree the breadboard: a white board with red and blue power rails and rows of holes, face in the middle
  bree() {
    const r = group('bree'); legs(r, [-0.2, 0.2], 0x94a3b8, 0.22);
    const head = group('head', [0, 0.22, 0], 'head'); r.add(head);
    head.add(mesh(rbox(1.05, 1.25, 0.32, 0.07), mat(0xf7f8fa, { roughness: 0.7 }), 'board', [0, 0.62, 0]));
    for (const [y, c, n] of [[1.13, 0xd7263d, 'rail_red'], [1.06, 0x1b6ca8, 'rail_blue'], [0.18, 0xd7263d, 'rail_red2'], [0.11, 0x1b6ca8, 'rail_blue2']]) head.add(mesh(new THREE.BoxGeometry(0.9, 0.025, 0.01), mat(c), n, [0, y, 0.165]));
    const holes = new THREE.InstancedMesh(new THREE.BoxGeometry(0.035, 0.035, 0.01), mat(0x16202a), 40); holes.name = 'holes'; let k = 0; const m4 = new THREE.Matrix4();
    for (const y of [0.98, 0.26]) for (let i = 0; i < 20; i++) holes.setMatrixAt(k++, m4.makeTranslation(-0.43 + i * 0.045, y, 0.165));
    head.add(holes); face(head, 0.7, 0.17, 0.2, 0.1, 0.26);
    r.add(arm(-1, -0.56, 1.05, 0.34, 0xe2e8f0, 0x237a30), arm(1, 0.56, 1.05, 0.34, 0xe2e8f0, 0xd7263d));
    return r;
  },
  // Tiko the ESP32 board: dark board body, a silver module head with a gold antenna zigzag, USB-C port at the feet
  tiko() {
    const r = group('tiko'); legs(r, [-0.22, 0.22], 0xc0c7cf);
    r.add(mesh(rbox(0.72, 0.7, 0.16, 0.04), mat(0x16202a, { roughness: 0.45 }), 'body', [0, 0.63, 0]),
      mesh(rbox(0.22, 0.08, 0.1, 0.03), mat(0x94a3b8, { metalness: 0.8, roughness: 0.3 }), 'usb_c', [0, 0.27, 0.06]));
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) r.add(mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.02, 8), mat(0xd4af37, { metalness: 0.9, roughness: 0.25 }), 'pin_' + (s < 0 ? 'l' : 'r') + i, [s * 0.32, 0.4 + i * 0.09, 0.085], [Math.PI / 2, 0, 0]));
    const head = group('head', [0, 0.98, 0], 'head'); r.add(head);
    head.add(mesh(rbox(0.72, 0.6, 0.3, 0.05), mat(0xcbd5e1, { metalness: 0.75, roughness: 0.28 }), 'can', [0, 0.3, 0]));
    const pts = [], n = 7; for (let i = 0; i <= n; i++) pts.push(new THREE.Vector3(-0.3 + i * 0.6 / n, 0.68 + (i % 2) * 0.1, 0));
    head.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0), 40, 0.022, 6), mat(0xd4af37, { metalness: 0.9, roughness: 0.25 }), 'antenna'));
    face(head, 0.36, 0.155, 0.15, 0.085, 0.2);
    r.add(arm(-1, -0.4, 0.88, 0.32, 0x16202a, 0x4cc9f0), arm(1, 0.4, 0.88, 0.32, 0x16202a, 0x4cc9f0));
    return r;
  },
  // Nova the Pico 2 W: a green board, a small black chip head with gold edge pads and a status LED
  nova() {
    const r = group('nova'); legs(r, [-0.18, 0.18], 0xc0c7cf);
    r.add(mesh(rbox(0.55, 0.85, 0.12, 0.03), mat(0x237a30, { roughness: 0.5 }), 'body', [0, 0.7, 0]),
      mesh(new THREE.SphereGeometry(0.035, 10, 8), mat(0x39ff88, { emissive: 0x39ff88, emissiveIntensity: 1.2 }), 'led', [0.17, 1.0, 0.07]));
    for (const s of [-1, 1]) for (let i = 0; i < 7; i++) r.add(mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.02, 8), mat(0xd4af37, { metalness: 0.9, roughness: 0.25 }), 'pad_' + (s < 0 ? 'l' : 'r') + i, [s * 0.255, 0.35 + i * 0.1, 0.065], [Math.PI / 2, 0, 0]));
    const head = group('head', [0, 1.13, 0], 'head'); r.add(head);
    head.add(mesh(rbox(0.6, 0.56, 0.24, 0.05), mat(0x111827, { roughness: 0.4 }), 'chip', [0, 0.28, 0]));
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) head.add(mesh(new THREE.BoxGeometry(0.05, 0.03, 0.2), mat(0xd4af37, { metalness: 0.9, roughness: 0.25 }), 'leg' + (s < 0 ? 'l' : 'r') + i, [s * 0.32, 0.1 + i * 0.09, 0], [0, 0, Math.PI / 2]));
    face(head, 0.33, 0.125, 0.14, 0.08, 0.18);
    r.add(arm(-1, -0.33, 0.98, 0.3, 0x237a30, 0xffd166), arm(1, 0.33, 0.98, 0.3, 0x237a30, 0xffd166));
    return r;
  },
  // Rev the DC motor: a silver can body with an orange label, the end cap as a head with a spinning shaft and a little fan
  rev() {
    const r = group('rev'); legs(r, [-0.22, 0.22], 0xc0c7cf);
    r.add(mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.72, 32), mat(0xcbd5e1, { metalness: 0.8, roughness: 0.3 }), 'can', [0, 0.64, 0]),
      mesh(new THREE.CylinderGeometry(0.425, 0.425, 0.28, 32, 1, true), mat(0xf97316, { roughness: 0.55 }), 'label', [0, 0.62, 0]));
    const head = group('head', [0, 1.0, 0], 'head'); r.add(head);
    head.add(mesh(new THREE.SphereGeometry(0.42, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2), mat(0xe2e8f0, { metalness: 0.6, roughness: 0.35 }), 'cap', [0, 0, 0], [0, 0, 0], [1, 0.75, 1]),
      mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.22, 10), mat(0x94a3b8, { metalness: 0.9, roughness: 0.2 }), 'shaft', [0, 0.38, 0]));
    const fan = group('fan', [0, 0.5, 0], 'work'); for (let i = 0; i < 3; i++) fan.add(mesh(new THREE.BoxGeometry(0.34, 0.02, 0.09), mat(0xfacc15), 'blade' + i, [0.17 * Math.cos(i * 2.094), 0, 0.17 * Math.sin(i * 2.094)], [0.3, -i * 2.094, 0]));
    head.add(fan); face(head, 0.17, 0.36, 0.15, 0.085, 0.2);
    r.add(arm(-1, -0.44, 0.85, 0.3, 0xcbd5e1, 0xf97316), arm(1, 0.44, 0.85, 0.3, 0xcbd5e1, 0xf97316));
    return r;
  },
  // Lexi the 16 x 2 LCD: a wide green-blue screen head on a green board, with a row of 16 header pins on top
  lexi() {
    const r = group('lexi'); legs(r, [-0.22, 0.22], 0xc0c7cf);
    r.add(mesh(rbox(0.6, 0.55, 0.3, 0.06), mat(0x1e3a5f), 'body', [0, 0.55, 0]));
    const head = group('head', [0, 0.84, 0], 'head'); r.add(head);
    head.add(mesh(rbox(1.2, 0.62, 0.14, 0.03), mat(0x237a30, { roughness: 0.5 }), 'pcb', [0, 0.31, 0]),
      mesh(rbox(1.0, 0.44, 0.06, 0.02), mat(0x9be7ff, { emissive: 0x2a9fd6, emissiveIntensity: 0.35, roughness: 0.2 }), 'screen', [0, 0.3, 0.08]));
    for (let i = 0; i < 16; i++) head.add(mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.1, 6), mat(0xd4af37, { metalness: 0.9, roughness: 0.25 }), 'hpin' + i, [-0.38 + i * 0.05, 0.66, 0]));
    face(head, 0.34, 0.12, 0.2, 0.08, 0.24);
    r.add(arm(-1, -0.36, 0.76, 0.28, 0x1e3a5f, 0x9be7ff), arm(1, 0.36, 0.76, 0.28, 0x1e3a5f, 0x9be7ff));
    return r;
  },
  // Tap the push button: a black square base with four legs and a big round red cap for a head
  tap() {
    const r = group('tap'); legs(r, [-0.3, -0.1, 0.1, 0.3], 0xc0c7cf, 0.22);
    r.add(mesh(rbox(0.85, 0.5, 0.7, 0.06), mat(0x1f2937, { roughness: 0.45 }), 'base', [0, 0.47, 0]));
    const head = group('head', [0, 0.72, 0], 'head'); r.add(head);
    head.add(mesh(new THREE.CylinderGeometry(0.4, 0.44, 0.55, 32), mat(0xd7263d, { roughness: 0.35 }), 'cap', [0, 0.28, 0]),
      mesh(new THREE.SphereGeometry(0.4, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat(0xd7263d, { roughness: 0.35 }), 'dome', [0, 0.55, 0], [0, 0, 0], [1, 0.35, 1]));
    face(head, 0.32, 0.42, 0.15, 0.085, 0.2);
    r.add(arm(-1, -0.46, 0.62, 0.3, 0x1f2937, 0xd7263d), arm(1, 0.46, 0.62, 0.3, 0x1f2937, 0xd7263d));
    return r;
  },
  // Toasty the TMP36: the black half-round TO-92 shape with a flat face and three legs, a thermometer scarf in red
  toasty() {
    const r = group('toasty'); legs(r, [-0.2, 0, 0.2], 0xc0c7cf, 0.34);
    const head = group('head', [0, 0.34, 0], 'head'); r.add(head);
    head.add(mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.0, 32, 1, false, Math.PI / 2, Math.PI), mat(0x111827, { roughness: 0.4 }), 'shell', [0, 0.5, -0.02]),
      mesh(new THREE.BoxGeometry(0.84, 1.0, 0.04), mat(0x1f2937, { roughness: 0.5 }), 'flat', [0, 0.5, 0]),
      mesh(new THREE.TorusGeometry(0.33, 0.06, 8, 24, Math.PI), mat(0xd7263d), 'scarf', [0, 0.2, 0.02], [0, 0, Math.PI]));
    face(head, 0.68, 0.03, 0.17, 0.09, 0.22);
    r.add(arm(-1, -0.42, 0.78, 0.3, 0x111827, 0xff7b54), arm(1, 0.42, 0.78, 0.3, 0x111827, 0xff7b54));
    return r;
  },
  // Duo the L293D motor driver: a long black DIP-16 chip standing up, eight silver legs a side, a notch on top
  duo() {
    const r = group('duo'); legs(r, [-0.18, 0.18], 0xc0c7cf);
    const head = group('head', [0, 0.28, 0], 'head'); r.add(head);
    head.add(mesh(rbox(0.62, 1.3, 0.3, 0.05), mat(0x111827, { roughness: 0.4 }), 'chip', [0, 0.65, 0]),
      mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.32, 16, 1, false, 0, Math.PI), mat(0x0b1220), 'notch', [0, 1.3, 0], [Math.PI / 2, 0, 0]));
    for (let i = 0; i < 8; i++) for (const s of [-1, 1]) head.add(mesh(new THREE.BoxGeometry(0.14, 0.04, 0.06), mat(0xc0c7cf, { metalness: 0.85, roughness: 0.3 }), 'dleg' + (s < 0 ? 'l' : 'r') + i, [s * 0.36, 0.18 + i * 0.14, 0]));
    face(head, 0.95, 0.155, 0.14, 0.08, 0.2);
    r.add(arm(-1, -0.44, 0.95, 0.3, 0x111827, 0xc0c7cf), arm(1, 0.44, 0.95, 0.3, 0x111827, 0xc0c7cf));
    return r;
  },
  // Jumpy the jumper wire: a bendy yellow wire body with a black plug for a head and a plug foot
  jumpy() {
    const r = group('jumpy');
    const pts = [[0, 0.12], [0.12, 0.35], [-0.12, 0.6], [0.08, 0.85], [0, 1.0]].map(([x, y]) => new THREE.Vector3(x, y, 0));
    r.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.12, 12), mat(0xfacc15, { roughness: 0.45 }), 'wire'),
      mesh(rbox(0.3, 0.2, 0.3, 0.05), mat(0x111827), 'foot_plug', [0, 0.1, 0]),
      mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.14, 8), mat(0xc0c7cf, { metalness: 0.9, roughness: 0.2 }), 'foot_pin', [0, -0.03, 0]));
    const head = group('head', [0, 1.0, 0], 'head'); r.add(head);
    head.add(mesh(rbox(0.6, 0.6, 0.45, 0.08), mat(0x111827, { roughness: 0.4 }), 'plug', [0, 0.3, 0]),
      mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.2, 8), mat(0xc0c7cf, { metalness: 0.9, roughness: 0.2 }), 'pin', [0, 0.68, 0]));
    face(head, 0.32, 0.23, 0.13, 0.08, 0.18);
    r.add(arm(-1, -0.2, 0.75, 0.28, 0xfacc15, 0x111827), arm(1, 0.2, 0.75, 0.28, 0xfacc15, 0x111827));
    return r;
  },
  // ---- 4.41: thirteen more, for Years 7 to 13 and the Saboteur's bench. A part marked 'work' turns in the "working" clip. ----
  // Pixi the LED-grid board (Years 7 and 8): a dark square board, a 5 x 5 grid of red lights on the chest, a radio ring on top
  pixi() {
    const r = group('pixi'); legs(r, [-0.22, 0.22], 0xc0c7cf);
    r.add(mesh(rbox(0.8, 0.75, 0.12, 0.05), mat(0x111827), 'board', [0, 0.65, 0]));
    const grid = new THREE.InstancedMesh(new THREE.BoxGeometry(0.07, 0.07, 0.03), mat(0xff4d4d, { emissive: 0xff2d2d, emissiveIntensity: 0.8 }), 25); grid.name = 'leds'; const m4 = new THREE.Matrix4(); let k = 0;
    for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) grid.setMatrixAt(k++, m4.makeTranslation(-0.2 + x * 0.1, 0.45 + y * 0.1, 0.07));
    r.add(grid);
    const head = group('head', [0, 1.02, 0], 'head'); r.add(head);
    head.add(mesh(rbox(0.7, 0.5, 0.2, 0.06), mat(0x1f2937), 'top', [0, 0.25, 0]));
    const ring = group('radio', [0, 0.62, 0], 'work'); ring.add(mesh(new THREE.TorusGeometry(0.2, 0.025, 8, 24), mat(0x4cc9f0, { emissive: 0x4cc9f0, emissiveIntensity: 0.6 }), 'wave', [0, 0, 0], [Math.PI / 2.4, 0, 0])); head.add(ring);
    face(head, 0.28, 0.105, 0.15, 0.08, 0.2);
    r.add(arm(-1, -0.45, 0.9, 0.3, 0x111827, 0xffd166), arm(1, 0.45, 0.9, 0.3, 0x111827, 0xffd166));
    return r;
  },
  // Stem the development board (Year 12): a white board with a blue reset button head and a small debugger box with a gear
  stem() {
    const r = group('stem'); legs(r, [-0.25, 0.25], 0xc0c7cf);
    r.add(mesh(rbox(0.85, 0.9, 0.12, 0.04), mat(0xf1f5f9, { roughness: 0.6 }), 'board', [0, 0.72, 0]),
      mesh(rbox(0.36, 0.36, 0.12, 0.03), mat(0x111827), 'mcu', [0, 0.62, 0.08]));
    const head = group('head', [0, 1.17, 0], 'head'); r.add(head);
    head.add(mesh(rbox(0.75, 0.5, 0.26, 0.06), mat(0x1e40af), 'button_body', [0, 0.25, 0]),
      mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.08, 20), mat(0x93c5fd), 'button', [0, 0.54, 0]));
    const gear = group('gear', [0.3, 0.56, 0], 'work'); for (let i = 0; i < 8; i++) gear.add(mesh(new THREE.BoxGeometry(0.05, 0.05, 0.05), mat(0xd4af37, { metalness: 0.8, roughness: 0.3 }), 'tooth' + i, [0.08 * Math.cos(i * 0.785), 0, 0.08 * Math.sin(i * 0.785)]));
    gear.add(mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.05, 16), mat(0xd4af37, { metalness: 0.8, roughness: 0.3 }), 'hub')); head.add(gear);
    face(head, 0.26, 0.135, 0.16, 0.08, 0.2);
    r.add(arm(-1, -0.48, 1.05, 0.32, 0xf1f5f9, 0x1e40af), arm(1, 0.48, 1.05, 0.32, 0xf1f5f9, 0x1e40af));
    return r;
  },
  // Byte the tiny computer (Year 13): a slim green board, a silver processor head and a little cooling fan on top
  byte() {
    const r = group('byte'); legs(r, [-0.2, 0.2], 0xc0c7cf);
    r.add(mesh(rbox(0.95, 0.5, 0.1, 0.04), mat(0x166534, { roughness: 0.5 }), 'board', [0, 0.55, 0]));
    for (let i = 0; i < 10; i++) r.add(mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.08, 6), mat(0xd4af37, { metalness: 0.9, roughness: 0.25 }), 'gpio' + i, [-0.4 + i * 0.09, 0.82, 0]));
    const head = group('head', [0, 0.86, 0], 'head'); r.add(head);
    head.add(mesh(rbox(0.6, 0.5, 0.22, 0.05), mat(0xcbd5e1, { metalness: 0.7, roughness: 0.3 }), 'cpu', [0, 0.25, 0]));
    const fan = group('fan', [0, 0.56, 0], 'work'); for (let i = 0; i < 4; i++) fan.add(mesh(new THREE.BoxGeometry(0.26, 0.015, 0.07), mat(0x334155), 'blade' + i, [0.13 * Math.cos(i * 1.571), 0, 0.13 * Math.sin(i * 1.571)], [0.3, -i * 1.571, 0]));
    head.add(fan); face(head, 0.26, 0.115, 0.14, 0.075, 0.18);
    r.add(arm(-1, -0.5, 0.7, 0.3, 0x166534, 0xcbd5e1), arm(1, 0.5, 0.7, 0.3, 0x166534, 0xcbd5e1));
    return r;
  },
  // Fia the logic chip (Year 13 FPGA): a purple square chip head with a ring of little logic blocks circling it
  fia() {
    const r = group('fia'); legs(r, [-0.2, 0.2], 0xc0c7cf);
    r.add(mesh(rbox(0.6, 0.55, 0.3, 0.06), mat(0x4c1d95), 'body', [0, 0.55, 0]));
    const head = group('head', [0, 0.85, 0], 'head'); r.add(head);
    head.add(mesh(rbox(0.7, 0.62, 0.24, 0.05), mat(0x1f2937), 'chip', [0, 0.31, 0]));
    const ring = group('blocks', [0, 0.31, 0], 'work'); const cols = [0xff4d4d, 0xffd166, 0x39ff88, 0x4cc9f0];
    for (let i = 0; i < 8; i++) ring.add(mesh(new THREE.BoxGeometry(0.08, 0.08, 0.08), mat(cols[i % 4], { emissive: cols[i % 4], emissiveIntensity: 0.4 }), 'cell' + i, [0.5 * Math.cos(i * 0.785), 0, 0.5 * Math.sin(i * 0.785)]));
    head.add(ring); face(head, 0.36, 0.125, 0.15, 0.08, 0.2);
    r.add(arm(-1, -0.36, 0.75, 0.3, 0x4c1d95, 0xc4b5fd), arm(1, 0.36, 0.75, 0.3, 0x4c1d95, 0xc4b5fd));
    return r;
  },
  // Benny the small transistor: a grey-blue half-round body with three legs and a little switch arrow on top
  benny() {
    const r = group('benny'); legs(r, [-0.18, 0, 0.18], 0xc0c7cf, 0.36);
    const head = group('head', [0, 0.36, 0], 'head'); r.add(head);
    head.add(mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.85, 32, 1, false, Math.PI / 2, Math.PI), mat(0x334155, { roughness: 0.4 }), 'shell', [0, 0.42, -0.02]),
      mesh(new THREE.BoxGeometry(0.76, 0.85, 0.04), mat(0x475569, { roughness: 0.5 }), 'flat', [0, 0.42, 0]));
    const sw = group('switch', [0, 0.92, 0], 'work'); sw.add(mesh(new THREE.ConeGeometry(0.07, 0.18, 10), mat(0x39ff88, { emissive: 0x39ff88, emissiveIntensity: 0.5 }), 'arrow', [0.14, 0, 0], [0, 0, -Math.PI / 2])); head.add(sw);
    face(head, 0.56, 0.03, 0.15, 0.085, 0.2);
    r.add(arm(-1, -0.38, 0.72, 0.28, 0x334155, 0x39ff88), arm(1, 0.38, 0.72, 0.28, 0x334155, 0x39ff88));
    return r;
  },
  // Ferro the power switch (MOSFET): a black block body with a silver tab head that has a hole, and three thick legs
  ferro() {
    const r = group('ferro'); legs(r, [-0.2, 0, 0.2], 0xc0c7cf, 0.3);
    r.add(mesh(rbox(0.7, 0.6, 0.3, 0.05), mat(0x111827), 'body', [0, 0.6, 0]));
    const head = group('head', [0, 0.9, 0], 'head'); r.add(head);
    head.add(mesh(rbox(0.72, 0.62, 0.08, 0.04), mat(0xcbd5e1, { metalness: 0.85, roughness: 0.25 }), 'tab', [0, 0.31, -0.06]),
      mesh(new THREE.TorusGeometry(0.08, 0.025, 8, 20), mat(0x94a3b8, { metalness: 0.9, roughness: 0.2 }), 'hole', [0, 0.5, -0.01]));
    const bolt = group('bolt', [0, 0.5, 0.02], 'work'); bolt.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.06, 6), mat(0xfacc15, { metalness: 0.6 }), 'nut', [0, 0, 0], [Math.PI / 2, 0, 0])); head.add(bolt);
    face(head, 0.26, 0.0, 0.15, 0.08, 0.2);
    r.add(arm(-1, -0.42, 0.8, 0.3, 0x111827, 0xcbd5e1), arm(1, 0.42, 0.8, 0.3, 0x111827, 0xcbd5e1));
    return r;
  },
  // Opto the light-coupled switch: a white six-legged chip with a glowing window, and a beam that turns in the window
  opto() {
    const r = group('opto'); legs(r, [-0.18, 0.18], 0xc0c7cf);
    const head = group('head', [0, 0.28, 0], 'head'); r.add(head);
    head.add(mesh(rbox(0.66, 0.95, 0.3, 0.05), mat(0xf8fafc, { roughness: 0.6 }), 'chip', [0, 0.48, 0]),
      mesh(rbox(0.36, 0.2, 0.04, 0.03), mat(0xfde68a, { emissive: 0xfbbf24, emissiveIntensity: 0.6 }), 'window', [0, 0.25, 0.16]));
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) head.add(mesh(new THREE.BoxGeometry(0.14, 0.04, 0.06), mat(0xc0c7cf, { metalness: 0.85, roughness: 0.3 }), 'oleg' + (s < 0 ? 'l' : 'r') + i, [s * 0.38, 0.2 + i * 0.25, 0]));
    const beam = group('beam', [0, 0.25, 0.19], 'work'); beam.add(mesh(new THREE.BoxGeometry(0.28, 0.03, 0.02), mat(0xfbbf24, { emissive: 0xfbbf24, emissiveIntensity: 1 }), 'ray')); head.add(beam);
    face(head, 0.7, 0.155, 0.14, 0.08, 0.2);
    r.add(arm(-1, -0.44, 0.85, 0.3, 0xe2e8f0, 0xfbbf24), arm(1, 0.44, 0.85, 0.3, 0xe2e8f0, 0xfbbf24));
    return r;
  },
  // Stepa the stepper motor: a square black and silver motor head with a toothed gear on the shaft
  stepa() {
    const r = group('stepa'); legs(r, [-0.24, 0.24], 0xc0c7cf);
    r.add(mesh(rbox(0.7, 0.45, 0.6, 0.06), mat(0x1f2937), 'body', [0, 0.48, 0]));
    const head = group('head', [0, 0.72, 0], 'head'); r.add(head);
    head.add(mesh(rbox(0.75, 0.62, 0.62, 0.05), mat(0x9ca3af, { metalness: 0.7, roughness: 0.35 }), 'case', [0, 0.31, 0]));
    const gear = group('gear', [0, 0.72, 0], 'work'); gear.add(mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.06, 24), mat(0xf59e0b, { metalness: 0.5 }), 'disc'));
    for (let i = 0; i < 12; i++) gear.add(mesh(new THREE.BoxGeometry(0.06, 0.06, 0.05), mat(0xf59e0b, { metalness: 0.5 }), 'tooth' + i, [0.19 * Math.cos(i * 0.524), 0, 0.19 * Math.sin(i * 0.524)], [0, -i * 0.524, 0]));
    head.add(gear); face(head, 0.34, 0.315, 0.16, 0.085, 0.22);
    r.add(arm(-1, -0.46, 0.65, 0.3, 0x1f2937, 0x9ca3af), arm(1, 0.46, 0.65, 0.3, 0x1f2937, 0x9ca3af));
    return r;
  },
  // Ringo the colour light ring: a ring of rainbow lights around a round face, on a small black stand
  ringo() {
    const r = group('ringo'); legs(r, [-0.18, 0.18], 0xc0c7cf);
    r.add(mesh(rbox(0.5, 0.45, 0.3, 0.06), mat(0x111827), 'stand', [0, 0.5, 0]));
    const head = group('head', [0, 0.72, 0], 'head'); r.add(head);
    head.add(mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.1, 32), mat(0x1f2937), 'disc', [0, 0.46, 0], [Math.PI / 2, 0, 0]));
    const ring = group('ring', [0, 0.46, 0.06], 'work'); ring.rotation.x = Math.PI / 2; const cols = [0xff4d4d, 0xff9f1c, 0xffd166, 0x39ff88, 0x4cc9f0, 0x7b2cbf];
    for (let i = 0; i < 12; i++) ring.add(mesh(new THREE.SphereGeometry(0.05, 10, 8), mat(cols[i % 6], { emissive: cols[i % 6], emissiveIntensity: 0.9 }), 'px' + i, [0.38 * Math.cos(i * 0.524), 0, 0.38 * Math.sin(i * 0.524)]));
    head.add(ring); face(head, 0.5, 0.06, 0.13, 0.075, 0.18);
    r.add(arm(-1, -0.32, 0.65, 0.3, 0x111827, 0xff9f1c), arm(1, 0.32, 0.65, 0.3, 0x111827, 0x4cc9f0));
    return r;
  },
  // Echo the distance sensor: a blue board head with two big silver round sound cans either side of its face, and sound rings
  echo() {
    const r = group('echo'); legs(r, [-0.22, 0.22], 0xc0c7cf);
    r.add(mesh(rbox(0.55, 0.5, 0.3, 0.06), mat(0x1d4ed8), 'body', [0, 0.52, 0]));
    const head = group('head', [0, 0.78, 0], 'head'); r.add(head);
    head.add(mesh(rbox(1.15, 0.5, 0.1, 0.03), mat(0x1e40af), 'pcb', [0, 0.25, 0]));
    for (const s of [-1, 1]) head.add(mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.18, 24), mat(0xcbd5e1, { metalness: 0.8, roughness: 0.3 }), 'can' + (s < 0 ? 'l' : 'r'), [s * 0.38, 0.25, 0.1], [Math.PI / 2, 0, 0]));
    const waves = group('waves', [0, 0.25, 0.25], 'work'); for (let i = 0; i < 2; i++) waves.add(mesh(new THREE.TorusGeometry(0.12 + i * 0.1, 0.015, 6, 20, Math.PI), mat(0x93c5fd, { emissive: 0x93c5fd, emissiveIntensity: 0.4 }), 'arc' + i, [0, 0, i * 0.06]));
    head.add(waves); face(head, 0.3, 0.06, 0.09, 0.06, 0.14);
    r.add(arm(-1, -0.36, 0.7, 0.3, 0x1d4ed8, 0xcbd5e1), arm(1, 0.36, 0.7, 0.3, 0x1d4ed8, 0xcbd5e1));
    return r;
  },
  // Clicky the relay: a blue box head with a clear window showing a copper coil, and a little switch lever inside
  clicky() {
    const r = group('clicky'); legs(r, [-0.2, 0.2], 0xc0c7cf);
    r.add(mesh(rbox(0.55, 0.45, 0.3, 0.06), mat(0x0f172a), 'body', [0, 0.5, 0]));
    const head = group('head', [0, 0.74, 0], 'head'); r.add(head);
    head.add(mesh(rbox(0.8, 0.7, 0.5, 0.06), mat(0x2563eb, { roughness: 0.4 }), 'box', [0, 0.35, 0]),
      mesh(new THREE.TorusGeometry(0.09, 0.04, 8, 16), mat(0xb45309, { metalness: 0.6 }), 'coil', [-0.22, 0.52, 0.26]));
    const lever = group('lever', [0.22, 0.52, 0.27], 'work'); lever.add(mesh(new THREE.BoxGeometry(0.16, 0.03, 0.03), mat(0xfacc15, { metalness: 0.6 }), 'arm', [0.08, 0, 0])); head.add(lever);
    face(head, 0.26, 0.255, 0.16, 0.08, 0.2);
    r.add(arm(-1, -0.44, 0.68, 0.3, 0x0f172a, 0x2563eb), arm(1, 0.44, 0.68, 0.3, 0x0f172a, 0x2563eb));
    return r;
  },
  // Sola the solar panel: a dark blue panel head with silver grid lines, tilted to the sky, with a little sun turning above
  sola() {
    const r = group('sola'); legs(r, [-0.2, 0.2], 0xc0c7cf);
    r.add(mesh(rbox(0.45, 0.5, 0.3, 0.06), mat(0x94a3b8, { metalness: 0.6 }), 'post', [0, 0.52, 0]));
    const head = group('head', [0, 0.78, 0], 'head'); r.add(head);
    head.add(mesh(rbox(1.0, 0.7, 0.06, 0.02), mat(0x1e3a8a, { roughness: 0.25, metalness: 0.3 }), 'panel', [0, 0.35, 0], [-0.25, 0, 0]));
    for (let i = 1; i < 4; i++) head.add(mesh(new THREE.BoxGeometry(0.005, 0.68, 0.01), mat(0xe2e8f0), 'vline' + i, [-0.5 + i * 0.25, 0.35, 0.035], [-0.25, 0, 0]));
    const sun = group('sun', [0.42, 0.88, 0], 'work'); sun.add(mesh(new THREE.SphereGeometry(0.09, 14, 10), mat(0xffd166, { emissive: 0xffb703, emissiveIntensity: 1 }), 'core'));
    for (let i = 0; i < 6; i++) sun.add(mesh(new THREE.BoxGeometry(0.07, 0.02, 0.02), mat(0xffd166, { emissive: 0xffb703, emissiveIntensity: 1 }), 'ray' + i, [0.14 * Math.cos(i * 1.047), 0, 0.14 * Math.sin(i * 1.047)], [0, -i * 1.047, 0]));
    head.add(sun); face(head, 0.36, 0.1, 0.16, 0.08, 0.22);
    r.add(arm(-1, -0.34, 0.7, 0.3, 0x94a3b8, 0x1e3a8a), arm(1, 0.34, 0.7, 0.3, 0x94a3b8, 0x1e3a8a));
    return r;
  },
  // Metra the multimeter: a yellow body with a big round dial, a grey screen head and red and black probe hands
  metra() {
    const r = group('metra'); legs(r, [-0.24, 0.24], 0xc0c7cf);
    r.add(mesh(rbox(0.8, 0.75, 0.3, 0.08), mat(0xfacc15, { roughness: 0.5 }), 'body', [0, 0.65, 0]));
    const dial = group('dial', [0, 0.6, 0.17], 'work'); dial.rotation.x = Math.PI / 2;
    dial.add(mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.06, 24), mat(0x1f2937), 'knob'), mesh(new THREE.BoxGeometry(0.04, 0.07, 0.18), mat(0xf8fafc), 'mark', [0, 0.02, 0.08])); r.add(dial);
    const head = group('head', [0, 1.02, 0], 'head'); r.add(head);
    head.add(mesh(rbox(0.8, 0.5, 0.3, 0.08), mat(0xfacc15, { roughness: 0.5 }), 'top', [0, 0.25, 0]),
      mesh(rbox(0.62, 0.32, 0.04, 0.02), mat(0xa3b8a0, { roughness: 0.3 }), 'screen', [0, 0.27, 0.16]));
    face(head, 0.3, 0.19, 0.15, 0.075, 0.2);
    r.add(arm(-1, -0.46, 0.9, 0.32, 0x111827, 0x111827), arm(1, 0.46, 0.9, 0.32, 0xd7263d, 0xd7263d));
    return r;
  },
};

const exporter = new GLTFExporter(), sizes = {};
for (const [id, make] of Object.entries(MAKERS)) {
  const root = make(); root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root), sz = box.getSize(new THREE.Vector3());
  root.scale.setScalar(2.0 / sz.y);   // the Blender cast stands about 1.9 to 2.2 units tall (Ohm 2.19)
  const buf = Buffer.from(await exporter.parseAsync(root, { binary: true }));
  fs.writeFileSync(new URL(id + '.glb', OUT), buf); sizes[id] = buf.length;
}
console.log(JSON.stringify(sizes));
