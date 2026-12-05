// © 2026 Parminder Singh. All rights reserved.
// Hands with a wrist and five jointed fingers for every character (4.33), and simple arms for a character that has none.
// The hand is built from a few shared shapes (light: about 30 small meshes per hand, 2 geometries, shared materials).
// pose(HandPose) bends each finger at its three joints, turns the wrist (palm to camera or away) and bends it.
import * as THREE from './vendor/three.module.js';
import type { HandPose } from './hand-pose.js';

export interface CastHand { wrist: THREE.Group; pose(p: HandPose): void; dispose(): void }
let seg: THREE.CapsuleGeometry | null = null, ball: THREE.SphereGeometry | null = null, palmG: THREE.BoxGeometry | null = null;
const shapes = () => {
  if (!seg) { seg = new THREE.CapsuleGeometry(0.5, 1, 3, 8); seg.translate(0, -1, 0); }   // a segment 1 unit long (plus caps) hanging from its joint
  if (!ball) ball = new THREE.SphereGeometry(0.5, 10, 8);
  if (!palmG) { palmG = new THREE.BoxGeometry(1, 1, 1, 2, 2, 1); palmG.translate(0, -0.5, 0); }
  return { seg, ball, palmG };
};
/** Finger layout across the palm (x, from thumb side) and length of each segment, as shares of the hand size. */
const LAYOUT = [
  { x: -0.55, y: -0.25, len: [0.32, 0.26, 0.22], w: 0.255, spread: -0.6 },   // thumb, from the side of the palm
  { x: -0.33, y: -0.95, len: [0.34, 0.22, 0.18], w: 0.210, spread: -0.12 },
  { x: -0.11, y: -1.0, len: [0.38, 0.24, 0.19], w: 0.217, spread: 0 },
  { x: 0.11, y: -0.97, len: [0.35, 0.22, 0.18], w: 0.210, spread: 0.1 },
  { x: 0.32, y: -0.9, len: [0.27, 0.18, 0.15], w: 0.188, spread: 0.22 },
];
const MAX_BEND = [[0.6, 0.6, 0.7], [1.5, 1.6, 1.1], [1.5, 1.7, 1.1], [1.5, 1.6, 1.1], [1.4, 1.5, 1.0]];

/** A hand of overall length about `size`, fingers pointing down its -y, palm toward +z. side -1 is the screen-left hand
 *  (its thumb is on the screen-right side of the palm when the palm faces the camera), 1 the screen-right hand. */
export function makeHand(size: number, color: number, side: number, knuckle = 0xffffff): CastHand {
  const { seg: S, ball: B, palmG: PG } = shapes();
  const skin = new THREE.MeshStandardMaterial({ color, roughness: 0.55 }), dot = new THREE.MeshStandardMaterial({ color: knuckle, roughness: 0.4 });
  const wrist = new THREE.Group(); wrist.name = 'fms_wrist';
  const turn = new THREE.Group(); wrist.add(turn);   // twist (palm to camera or away) happens here, bend on the wrist itself
  const k = size / 1.6, mirror = -side;            // flip the finger order so the thumb sits on the inside for both hands
  const cuff = new THREE.Mesh(B, dot); cuff.scale.set(0.62 * k, 0.3 * k, 0.5 * k); turn.add(cuff);
  const palm = new THREE.Mesh(PG, skin); palm.scale.set(1.05 * k, 1.0 * k, 0.5 * k); palm.position.y = -0.05 * k; turn.add(palm);
  const joints: THREE.Group[][] = [];
  LAYOUT.forEach((f, i) => {
    const chain: THREE.Group[] = []; let parent: THREE.Object3D = turn;
    f.len.forEach((L, j) => {
      const g = new THREE.Group();
      if (j === 0) { g.position.set(f.x * k * mirror, f.y * k, 0); g.rotation.z = (i === 0 ? 0.9 * -mirror : f.spread * mirror); }
      else g.position.y = -f.len[j - 1]! * k * 1.18;
      const m = new THREE.Mesh(S, skin); m.scale.set(f.w * k, L * k * 0.5, f.w * k); g.add(m);
      const kn = new THREE.Mesh(B, j === 0 ? dot : skin); kn.scale.setScalar(f.w * k * 1.15); g.add(kn);
      parent.add(g); chain.push(g); parent = g;
    });
    joints.push(chain);
  });
  return {
    wrist,
    pose(p: HandPose) {
      // bend: fingers curl toward the palm side (+z); the thumb folds across the palm
      joints.forEach((chain, i) => chain.forEach((g, j) => {
        const c = Math.max(0, Math.min(1, p.curl[i] ?? 0)) * MAX_BEND[i]![j]!;
        if (i === 0) { g.rotation.x = c * 0.8; if (j === 0) g.rotation.z = (0.9 - 0.9 * (p.curl[0] ?? 0)) * -mirror; }
        else { g.rotation.x = c; if (j === 0) g.rotation.z = LAYOUT[i]!.spread * mirror * (0.4 + 1.2 * p.spread); }
      }));
      turn.rotation.y = (1 - Math.max(-1, Math.min(1, p.facing))) * Math.PI / 2 * -mirror;
      wrist.rotation.z = Math.max(-0.8, Math.min(0.8, p.roll));
    },
    dispose() { skin.dispose(); dot.dispose(); },
  };
}

/** A plain arm for a character modelled without one: a shoulder pivot with the rig role, an upper arm and a forearm.
 *  It hangs down its -y. Returns the pivot (to add beside the body) and the point at its end (in pivot space) for the hand. */
export function makeArm(length: number, thick: number, color: number, side: number): { pivot: THREE.Group; tip: THREE.Vector3; dispose(): void } {
  const { seg: S, ball: B } = shapes();
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.5 });
  const pivot = new THREE.Group(); pivot.name = side < 0 ? 'fms_arm_l' : 'fms_arm_r'; pivot.userData.rig = side < 0 ? 'arm_screen_left' : 'arm_screen_right';
  const sh = new THREE.Mesh(B, m); sh.scale.setScalar(thick * 1.5); pivot.add(sh);
  const up = new THREE.Mesh(S, m); up.scale.set(thick, length * 0.25, thick); pivot.add(up);
  const el = new THREE.Mesh(B, m); el.scale.setScalar(thick * 1.2); el.position.y = -length * 0.55; pivot.add(el);
  const lo = new THREE.Mesh(S, m); lo.scale.set(thick * 0.9, length * 0.22, thick * 0.9); lo.position.y = -length * 0.55; pivot.add(lo);
  pivot.rotation.z = side * 0.18;
  return { pivot, tip: new THREE.Vector3(0, -length * 1.05, 0), dispose: () => m.dispose() };
}
