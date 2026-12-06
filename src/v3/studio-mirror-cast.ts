// © 2026 Parminder Singh. All rights reserved.
// Gesture school (4.14): the cast characters as mirror puppets.
// The Blender build tags each moving part with a "rig" role (glTF node extras): arm_screen_left / arm_screen_right
// (pivot at the shoulder), head, eye and mouth, and the mouth has face shapes mouthSmile and jawOpen (surprise).
// 4.18: the remade cast adds mouthFrown on the mouth and eyeSquint on each eye; older models simply lack them.
// A character without arms (Lumi, Buzz, Rezzy, Tino) gets two glowing "hand" orbs beside it, so every move still shows.
import * as THREE from './vendor/three.module.js';
import { makeHand, makeArm, type CastHand } from './cast-hands.js';
import { REST, shape, type HandPose } from './hand-pose.js';
const FIST = shape('fist'), PINCH = shape('pinch');

/** What the game wants the character to do this frame. Angles in radians; the rest from 0 to 1. */
export interface Pose {
  pitch: number; yaw: number; roll: number; eyeX: number; eyeY: number; blink: number; smile: number; surprise: number; frown?: number; squint?: number;
  arms: { a1: number; a2: number; pinch: number; fist: number; hand?: HandPose }[]; now: number;
}
export interface RigInfo { kind: 'cast' | 'classic'; id: string; arms: number; orbs: boolean; head: boolean; eyes: number; morphs: string[]; hands?: number; fingers?: number; addedArms?: boolean }

/** 6 Dec review M8: frees the GPU copies of a character that left the stage (geometry, materials, textures, and the rig's
 *  own extras). Safe if the same model is shown again later: three.js uploads it again on its next draw. */
export function freeObject(o: THREE.Object3D): void {
  o.traverse((x) => {
    const m = x as THREE.Mesh; m.geometry?.dispose?.();
    const mats = m.material ? (Array.isArray(m.material) ? m.material : [m.material]) : [];
    for (const mat of mats) { for (const v of Object.values(mat as unknown as Record<string, unknown>)) if (v && (v as THREE.Texture).isTexture) (v as THREE.Texture).dispose(); mat.dispose(); }
  });
}
export function freeRig(r: Rig): void { try { r.dispose?.(); freeObject(r.g); } catch (e) { /* already gone */ } }
export interface Rig { g: THREE.Group; pose(p: Pose): void; info(): RigInfo; face(): { smile: number; surprise: number }; dispose?(): void }

/** Pure: the game's resting arm angle for each side (index 0 is the arm on the left of the screen). */
export const restAngle = (side: number) => (side === 0 ? -0.25 : 0.25);
/** Pure: how far to turn a cast arm from its modelled pose, from the game's arm angle. Limited so an arm never spins round. */
export function armTurn(a1: number, side: number): number {
  if (!Number.isFinite(a1)) return 0;
  return Math.max(-2.9, Math.min(2.9, a1 - restAngle(side)));
}
/** Pure: the two face shapes from MediaPipe blendshape scores (0 to 1). Small values are treated as a resting face. */
export function faceShapes(sh: Record<string, number | undefined>): { smile: number; surprise: number; frown: number; squint: number } {
  const lift = (v: number, floor: number) => Math.max(0, Math.min(1, (v - floor) / (1 - floor)));
  const smile = lift(((sh.mouthSmileLeft || 0) + (sh.mouthSmileRight || 0)) / 2, 0.15);
  const surprise = lift(Math.max(sh.jawOpen || 0, 0.7 * ((sh.browInnerUp || 0) + (sh.eyeWideLeft || 0) / 2 + (sh.eyeWideRight || 0) / 2) / 2), 0.2);
  const frown = lift(((sh.mouthFrownLeft || 0) + (sh.mouthFrownRight || 0)) / 2, 0.2);
  const squint = lift(((sh.eyeSquintLeft || 0) + (sh.eyeSquintRight || 0)) / 2, 0.3);
  return { smile, surprise, frown, squint };
}

const HEIGHT = 4.6, WIDTH = 4.4, DEPTH = 4.6; // the classic characters fit about this box in the game's scene
/** Pure: the scale that fits a model of this size into the game's box (tall ones by height, long ones by width). */
export function fitScale(x: number, y: number, z: number): number {
  return Math.min(HEIGHT / Math.max(y, 1e-3), WIDTH / Math.max(x, 1e-3), DEPTH / Math.max(z, 1e-3));
}

export function castRig(id: string, model: THREE.Object3D, accent = 0xfcd34d): Rig {
  const g = new THREE.Group(), inner = new THREE.Group(); g.add(inner); inner.add(model);
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model), size = box.getSize(new THREE.Vector3());
  const s = fitScale(size.x, size.y, size.z), tall = size.y * s;
  inner.scale.setScalar(s); inner.position.set(-(box.min.x + box.max.x) / 2 * s, -box.min.y * s, -(box.min.z + box.max.z) / 2 * s);
  const by = (role: string) => { const out: THREE.Object3D[] = []; model.traverse((o) => { if (o.userData && o.userData.rig === role) out.push(o); }); return out; };
  const glow = (r: number) => new THREE.Mesh(new THREE.SphereGeometry(r, 18, 12), new THREE.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 0.55, roughness: 0.35 }));
  const ring = (r: number) => { const m = new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.17, 8, 24), new THREE.MeshBasicMaterial({ color: 0xfde047 })); m.visible = false; return m; };
  g.updateMatrixWorld(true);

  // arms: the modelled arm turns about the screen axis at its shoulder. 4.33: every arm ends in a real hand with a wrist and
  // five jointed fingers (the model's own ball hand is hidden), and a character modelled without arms gets two plain arms.
  type ArmRig = { pivot: THREE.Object3D; base: THREE.Quaternion; ring: THREE.Mesh; ball: THREE.Mesh; orb: boolean; hand: CastHand };
  const arms: ArmRig[] = [], extras: { dispose(): void }[] = [];
  const left = by('arm_screen_left')[0], right = by('arm_screen_right')[0], added = !(left && right);
  const handColor = (pivot: THREE.Object3D) => { let c: number | null = null; pivot.traverse((o) => { const m = o as THREE.Mesh; if (c == null && m.isMesh && /hand/i.test(o.name + ' ' + (o.parent ? o.parent.name : ''))) c = (m.material as THREE.MeshStandardMaterial).color?.getHex() ?? null; }); return c ?? accent; };
  const attachHand = (pivot: THREE.Object3D, tip: THREE.Vector3, side: number, size: number) => {
    pivot.traverse((o) => { if ((o as THREE.Mesh).isMesh && /^hand/i.test(o.name)) o.visible = false; });   // the model's own ball hand
    const h = makeHand(size, handColor(pivot), side);
    const dir = tip.clone().normalize(); h.wrist.position.copy(tip); h.wrist.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir.lengthSq() ? dir : new THREE.Vector3(0, -1, 0));
    const holder = new THREE.Group(); holder.quaternion.copy(h.wrist.quaternion); holder.position.copy(tip); h.wrist.position.set(0, 0, 0); h.wrist.quaternion.identity(); holder.add(h.wrist);
    pivot.add(holder); h.pose(REST); extras.push(h); return h;
  };
  if (!added) {
    for (const pivot of [left!, right!]) {
      const side = pivot === left ? -1 : 1;
      // the arm's end: the centre of the model's own hand if it has one, else the vertex furthest from the shoulder
      const pw = pivot.getWorldPosition(new THREE.Vector3()), v = new THREE.Vector3(); let tipW: THREE.Vector3 | null = null, far = -1;
      pivot.traverse((o) => { if (!tipW && (o as THREE.Mesh).isMesh && /^hand/i.test(o.name)) tipW = new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3()); });
      if (!tipW) pivot.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh || !m.geometry || !m.geometry.attributes.position) return; const pa = m.geometry.attributes.position;
        for (let i = 0; i < pa.count; i += Math.max(1, Math.floor(pa.count / 400))) { v.fromBufferAttribute(pa, i).applyMatrix4(m.matrixWorld); const d = v.distanceTo(pw); if (d > far) { far = d; tipW = v.clone(); } } });
      const tip = pivot.worldToLocal((tipW || pw).clone()), ws = Math.max(pivot.getWorldScale(new THREE.Vector3()).x, 1e-3);
      const r = ring(0.24 / ws), b = glow(0.17 / ws);   // sizes in scene units, whatever the model's own scale
      r.position.copy(tip); b.position.copy(tip); b.visible = false; pivot.add(r, b);
      const hand = attachHand(pivot, tip, side, 0.62 / ws);
      arms.push({ pivot, base: pivot.quaternion.clone(), ring: r, ball: b, orb: false, hand });
    }
  } else {
    for (const side of [-1, 1]) {   // no arms in the model: plain arms at the shoulders, with hands
      const shoulderY = Math.max(tall * 0.6, 1.5), len = Math.min(1.25, shoulderY - 0.4) * 0.62;
      const a = makeArm(len, 0.13, accent, side); a.pivot.position.set(side * (size.x * s / 2 + 0.05), shoulderY, 0.15); g.add(a.pivot); extras.push(a);
      const r = ring(0.42), b = glow(0.3); r.position.copy(a.tip); b.position.copy(a.tip); b.visible = false; a.pivot.add(r, b);
      const hand = attachHand(a.pivot, a.tip, side, 0.62);
      arms.push({ pivot: a.pivot, base: a.pivot.quaternion.clone(), ring: r, ball: b, orb: false, hand });
    }
  }
  // head: its own pivot when the model has one, otherwise the whole body turns a little
  const head = by('head')[0] || null, headBase = head ? head.quaternion.clone() : null;
  const eyes = by('eye').map((e) => ({ e, p: e.position.clone(), sc: e.scale.clone() }));
  const mouths: THREE.Mesh[] = []; for (const m of by('mouth')) m.traverse((o) => { const mm = o as THREE.Mesh; if (mm.isMesh && mm.morphTargetDictionary) mouths.push(mm); });
  const squints: THREE.Mesh[] = []; for (const { e } of eyes) e.traverse((o) => { const mm = o as THREE.Mesh; if (mm.isMesh && mm.morphTargetDictionary && mm.morphTargetDictionary.eyeSquint != null) squints.push(mm); });
  const morphs = [...new Set([...(mouths.length ? Object.keys(mouths[0]!.morphTargetDictionary!) : []), ...(squints.length ? ['eyeSquint'] : [])])];
  const eyeStep = Math.max(size.x, 0.5) * 0.02;
  let face = { smile: 0, surprise: 0 };
  const qz = new THREE.Quaternion(), qh = new THREE.Quaternion(), eul = new THREE.Euler(), Z = new THREE.Vector3(0, 0, 1);

  function pose(p: Pose) {
    arms.forEach((a, i) => {
      const st = p.arms[i] || { a1: restAngle(i), a2: 0, pinch: 0, fist: 0 };
      const turn = armTurn(st.a1 + (a.orb ? 0 : 0.3 * st.a2), i);
      qz.setFromAxisAngle(Z, turn); a.pivot.quaternion.copy(a.base).premultiply(qz);
      a.ring.visible = st.pinch > 0.6; a.ring.rotation.z = p.now / 200;
      a.ball.visible = false;   // the fingers show a fist now
      a.hand.pose(st.hand || (st.fist > 0.5 ? FIST : st.pinch > 0.6 ? PINCH : REST));
    });
    eul.set(p.pitch, p.yaw, p.roll);
    if (head && headBase) { qh.setFromEuler(eul); head.quaternion.copy(headBase).multiply(qh); }
    else inner.rotation.set(p.pitch * 0.4, p.yaw * 0.6, p.roll * 0.6);
    const wide = 1 + 0.22 * p.surprise;
    for (const { e, p: p0, sc } of eyes) {
      e.position.set(p0.x + eyeStep * p.eyeX, p0.y + eyeStep * 0.7 * p.eyeY, p0.z);
      e.scale.set(sc.x * wide, sc.y * wide * (1 - 0.88 * p.blink), sc.z * wide);
    }
    face = { smile: p.smile, surprise: p.surprise };
    for (const m of mouths) {
      const d = m.morphTargetDictionary!, inf = m.morphTargetInfluences!;
      if (d.mouthSmile != null) inf[d.mouthSmile] = p.smile * (1 - p.surprise);
      if (d.jawOpen != null) inf[d.jawOpen] = p.surprise;
      if (d.mouthFrown != null) inf[d.mouthFrown] = (p.frown || 0) * (1 - p.smile) * (1 - p.surprise);
    }
    for (const m of squints) m.morphTargetInfluences![m.morphTargetDictionary!.eyeSquint!] = (p.squint || 0) * (1 - p.surprise);
  }
  /** The face shapes as drawn: read back from the mouth's morph targets when the model has them. */
  const drawn = () => {
    const m = mouths[0]; if (!m) return face;
    const d = m.morphTargetDictionary!, inf = m.morphTargetInfluences!;
    return { smile: d.mouthSmile != null ? inf[d.mouthSmile]! : 0, surprise: d.jawOpen != null ? inf[d.jawOpen]! : 0 };
  };
  return { g, pose, face: drawn,
    info: () => ({ kind: 'cast', id, arms: arms.length, orbs: false, head: !!head, eyes: eyes.length, morphs, hands: arms.length, fingers: arms.length * 5, addedArms: added }),
    dispose: () => { for (const x of extras) x.dispose(); } };
}
