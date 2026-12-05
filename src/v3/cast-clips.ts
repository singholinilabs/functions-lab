// © 2026 Parminder Singh. All rights reserved.
// Character clips made in code (4.32): wave, cheer, think, oops, celebrate, sleep, dance and blink, plus idle and hello when a
// model has none. They are built from the rig roles every cast model carries (arm_screen_left, arm_screen_right, head, eye,
// mouth with face shapes), so the same moves work on the twelve Blender characters and the new ones made in code.
// A character without arms still bounces, turns its head and changes its face. Pass the THREE namespace in, so Node can
// use this file with any copy of three.js.
import type * as T from './vendor/three.module.js';

type Three = typeof T;
export const EXTRA_CLIPS = ['wave', 'cheer', 'think', 'oops', 'celebrate', 'sleep', 'dance', 'blink', 'work', 'teach'] as const;
export type ClipName = (typeof EXTRA_CLIPS)[number] | 'idle' | 'hello';
/** Clips that loop until stopped; the rest play once. */
export const LOOPING: ReadonlySet<string> = new Set(['idle', 'sleep', 'dance']);

/** Pure: samples a list of [time, value] keys at even steps (linear between keys). Used to build smooth tracks. */
export function sample(keys: [number, number][], step: number): { times: number[]; values: number[] } {
  const end = keys[keys.length - 1]![0], times: number[] = [], values: number[] = [];
  for (let t = 0; t <= end + 1e-9; t += step) {
    let i = 0; while (i < keys.length - 2 && keys[i + 1]![0] < t) i++;
    const [t0, v0] = keys[i]!, [t1, v1] = keys[Math.min(i + 1, keys.length - 1)]!;
    const k = t1 > t0 ? Math.min(1, Math.max(0, (t - t0) / (t1 - t0))) : 1, e = k * k * (3 - 2 * k);   // smoothstep: soft starts and stops
    times.push(+t.toFixed(4)); values.push(v0 + (v1 - v0) * e);
  }
  return { times, values };
}
/** Pure: a wobble between two values, n times, from t0 to t1 (for waving and pumping). */
export function wobble(t0: number, t1: number, n: number, a: number, b: number): [number, number][] {
  const out: [number, number][] = []; for (let i = 0; i <= n * 2; i++) out.push([t0 + (t1 - t0) * i / (n * 2), i % 2 ? b : a]); return out;
}

/** Each clip as key lists. Angles in radians: arm 0 = rest, about 2.6 = straight up. lift = jump height as a share of body height. */
interface Plan { dur: number; armL?: [number, number][]; armR?: [number, number][]; pitch?: [number, number][]; roll?: [number, number][]; yaw?: [number, number][];
  lift?: [number, number][]; spin?: [number, number][]; eyes?: [number, number][]; workSpin?: [number, number][]; smile?: [number, number][]; open?: [number, number][]; frown?: [number, number][] }
const PLANS: Record<ClipName, Plan> = {
  idle: { dur: 4, lift: [[0, 0], [2, 0.012], [4, 0]], roll: [[0, 0], [2, 0.04], [4, 0]], armL: [[0, 0], [2, 0.08], [4, 0]], armR: [[0, 0], [2, 0.08], [4, 0]] },
  hello: { dur: 1.6, armR: [[0, 0], [0.25, 2.4], ...wobble(0.3, 1.25, 2, 2.4, 2.0), [1.6, 0]], roll: [[0, 0], [0.4, 0.12], [1.3, 0.12], [1.6, 0]], smile: [[0, 0], [0.3, 1], [1.4, 1], [1.6, 0]] },
  wave: { dur: 2.2, armR: [[0, 0], [0.3, 2.6], ...wobble(0.35, 1.85, 4, 2.6, 2.05), [2.2, 0]], roll: [[0, 0], [0.4, -0.1], [1.8, -0.1], [2.2, 0]], smile: [[0, 0], [0.3, 1], [1.9, 1], [2.2, 0]] },
  cheer: { dur: 1.6, armL: [[0, 0], [0.25, 2.8], ...wobble(0.3, 1.2, 2, 2.8, 2.3), [1.6, 0]], armR: [[0, 0], [0.25, 2.8], ...wobble(0.3, 1.2, 2, 2.8, 2.3), [1.6, 0]],
    lift: [[0, 0], [0.35, 0.1], [0.55, 0], [0.8, 0.1], [1.0, 0], [1.6, 0]], smile: [[0, 0], [0.2, 1], [1.4, 1], [1.6, 0]], open: [[0, 0], [0.25, 0.6], [1.2, 0.6], [1.6, 0]] },
  think: { dur: 2.6, armR: [[0, 0], [0.5, 1.7], [2.1, 1.7], [2.6, 0]], roll: [[0, 0], [0.5, 0.22], [2.1, 0.22], [2.6, 0]], pitch: [[0, 0], [0.5, -0.12], [2.1, -0.12], [2.6, 0]],
    yaw: [[0, 0], [0.8, 0.25], [1.4, -0.15], [2.0, 0.2], [2.6, 0]], frown: [[0, 0], [0.5, 0.35], [2.1, 0.35], [2.6, 0]] },
  oops: { dur: 1.4, armL: [[0, 0], [0.2, 1.0], [1.0, 1.0], [1.4, 0]], armR: [[0, 0], [0.2, 1.0], [1.0, 1.0], [1.4, 0]], roll: [[0, 0], [0.25, -0.25], [1.0, -0.25], [1.4, 0]],
    lift: [[0, 0], [0.12, -0.03], [0.3, 0], [1.4, 0]], open: [[0, 0], [0.15, 0.9], [0.9, 0.5], [1.4, 0]] },
  celebrate: { dur: 2.4, spin: [[0, 0], [1.2, Math.PI * 2], [2.4, Math.PI * 2]], lift: [[0, 0], [0.3, 0.14], [0.6, 0], [1.5, 0], [1.75, 0.12], [2.0, 0], [2.4, 0]],
    armL: [[0, 0], [0.3, 2.7], [2.0, 2.7], [2.4, 0]], armR: [[0, 0], [0.3, 2.7], [2.0, 2.7], [2.4, 0]], smile: [[0, 0], [0.2, 1], [2.2, 1], [2.4, 0]], open: [[0, 0], [0.3, 0.5], [2.0, 0.5], [2.4, 0]] },
  sleep: { dur: 4, pitch: [[0, 0.32], [2, 0.38], [4, 0.32]], roll: [[0, 0.1], [4, 0.1]], lift: [[0, 0], [2, -0.015], [4, 0]], eyes: [[0, 0.12], [4, 0.12]], armL: [[0, 0.05], [4, 0.05]], armR: [[0, 0.05], [4, 0.05]] },
  // 120 beats a minute: one beat every 0.5 s, so 2 s is one bar of four
  dance: { dur: 2, lift: [[0, 0], [0.25, 0.05], [0.5, 0], [0.75, 0.05], [1, 0], [1.25, 0.05], [1.5, 0], [1.75, 0.05], [2, 0]],
    armL: [[0, 0.5], [0.5, 1.6], [1, 0.5], [1.5, 1.6], [2, 0.5]], armR: [[0, 1.6], [0.5, 0.5], [1, 1.6], [1.5, 0.5], [2, 1.6]],
    roll: [[0, 0.15], [0.5, -0.15], [1, 0.15], [1.5, -0.15], [2, 0.15]], yaw: [[0, 0.2], [1, -0.2], [2, 0.2]], smile: [[0, 1], [2, 1]] },
  blink: { dur: 0.24, eyes: [[0, 1], [0.1, 0.1], [0.24, 1]] },
  // 4.41 working: the part the character is named after does its job (anything with the rig role 'work' turns: a fan, a
  // gear, a dial, a ring of lights), while both hands tap busily and the head nods along. Characters with no 'work' part
  // still tap and nod.
  work: { dur: 3, workSpin: [[0, 0], [3, Math.PI * 4]], armL: [[0, 0.9], ...wobble(0, 3, 6, 0.9, 1.25)], armR: [[0, 1.25], ...wobble(0, 3, 6, 1.25, 0.9)],
    pitch: [[0, 0.05], [0.75, 0.12], [1.5, 0.05], [2.25, 0.12], [3, 0.05]], smile: [[0, 0.6], [3, 0.6]] },
  // 4.41 teaching while idle: one arm points out to the side (at the board or the lesson), the head turns to the class
  // and back, the mouth talks.
  teach: { dur: 4, armR: [[0, 0], [0.4, 1.5], [3.4, 1.5], [4, 0]], armL: [[0, 0], [1.6, 0.5], [2.4, 0.2], [4, 0]], yaw: [[0, 0], [0.6, -0.35], [1.8, -0.35], [2.4, 0.2], [3.4, 0.2], [4, 0]],
    open: [[0, 0], ...wobble(0.5, 3.3, 7, 0, 0.45), [4, 0]], smile: [[0, 0.3], [4, 0.3]] },
};

/** Builds the code clips for one loaded model (in its rest pose). Clips the model already has (by name) are left out.
 *  Duplicate node names are made unique first, because tracks find their nodes by name. Returns the new clips. */
export function codeClips(THREE: Three, model: T.Object3D, have: { name: string }[] = [], step = 1 / 15): T.AnimationClip[] {
  const by = (role: string) => { const out: T.Object3D[] = []; model.traverse((o) => { if (o.userData && o.userData.rig === role) out.push(o); }); return out; };
  const seen = new Set<string>(); let n = 0;
  model.traverse((o) => { if (o === model) return; if (!o.name || seen.has(o.name)) o.name = (o.name || 'node') + '_c' + (n++); seen.add(o.name); });
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model), height = Math.max(1e-3, box.max.y - box.min.y);
  const Z = new THREE.Vector3(0, 0, 1), Y = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), e = new THREE.Euler();

  // which way each arm goes up: the way a small turn lifts the arm's far end (its tip). A hanging arm tilted out swings
  // out and up; an arm that already sticks out sideways lifts over the head. (Height of the whole arm is not enough:
  // both ways lift a hanging arm a little, and one of them goes in through the body.)
  const armOf = (role: string) => {
    const p = by(role)[0]; if (!p) return null;
    const base = p.quaternion.clone(), pw = p.getWorldPosition(new THREE.Vector3()), wb = new THREE.Box3().setFromObject(p);
    let tipW = pw.clone(), far = -1;
    for (const x of [wb.min.x, wb.max.x]) for (const y of [wb.min.y, wb.max.y]) for (const z of [wb.min.z, wb.max.z]) { const c = new THREE.Vector3(x, y, z), d = c.distanceTo(pw); if (d > far) { far = d; tipW = c; } }
    const tip = p.worldToLocal(tipW.clone());
    const lift = (ang: number) => { p.quaternion.copy(base).premultiply(q.setFromAxisAngle(Z, ang)); model.updateMatrixWorld(true); return p.localToWorld(tip.clone()).y; };
    const plus = lift(0.25), minus = lift(-0.25);
    p.quaternion.copy(base); model.updateMatrixWorld(true);
    return { p, base, sign: plus >= minus ? 1 : -1 };
  };
  const armL = armOf('arm_screen_left'), armR = armOf('arm_screen_right');
  const head = by('head')[0] || null, headBase = head ? head.quaternion.clone() : null;
  const eyes = by('eye').map((o) => ({ o, s: o.scale.clone() }));
  const mouths: T.Mesh[] = []; for (const m of by('mouth')) m.traverse((o) => { const mm = o as T.Mesh; if (mm.isMesh && mm.morphTargetDictionary) mouths.push(mm); });
  const rootPos = model.position.clone(), rootQ = model.quaternion.clone();
  const workers = by('work').map((o) => ({ o, base: o.quaternion.clone() }));

  const out: T.AnimationClip[] = [];
  for (const name of Object.keys(PLANS) as ClipName[]) {
    if (have.some((c) => c.name === name)) continue;
    const plan = PLANS[name], tracks: T.KeyframeTrack[] = [];
    const armTrack = (a: typeof armL, keys?: [number, number][]) => {
      if (!a || !keys) return;
      const s = sample(keys, step), vals: number[] = [];
      for (const v of s.values) { const r = new THREE.Quaternion().setFromAxisAngle(Z, v * a.sign); const w = a.base.clone().premultiply(r); vals.push(w.x, w.y, w.z, w.w); }
      tracks.push(new THREE.QuaternionKeyframeTrack(a.p.name + '.quaternion', s.times, vals));
    };
    armTrack(armL, plan.armL); armTrack(armR, plan.armR);
    if (plan.pitch || plan.roll || plan.yaw) {
      const ks = [plan.pitch, plan.roll, plan.yaw].map((k) => (k ? sample(k, step) : null)), times = (ks.find(Boolean) as { times: number[] }).times;
      const at = (i: number, j: number) => { const s = ks[i]; return s ? s.values[Math.min(j, s.values.length - 1)]! : 0; };
      const vals: number[] = [];
      times.forEach((_, j) => {
        e.set(at(0, j), at(2, j), at(1, j));
        if (head && headBase) { const w = headBase.clone().multiply(q.setFromEuler(e)); vals.push(w.x, w.y, w.z, w.w); }
        else { e.set(at(0, j) * 0.4, at(2, j) * 0.6, at(1, j) * 0.6); const w = rootQ.clone().multiply(q.setFromEuler(e)); vals.push(w.x, w.y, w.z, w.w); }
      });
      tracks.push(new THREE.QuaternionKeyframeTrack((head ? head.name : '') + '.quaternion', times, vals));
    }
    if (plan.spin) {
      const s = sample(plan.spin, step), vals: number[] = [];
      for (const v of s.values) { const w = rootQ.clone().premultiply(q.setFromAxisAngle(Y, v)); vals.push(w.x, w.y, w.z, w.w); }
      tracks.push(new THREE.QuaternionKeyframeTrack('.quaternion', s.times, vals));
    }
    if (plan.workSpin) for (const w of workers) { const s = sample(plan.workSpin, step), vals: number[] = []; for (const v of s.values) { const r = w.base.clone().multiply(q.setFromAxisAngle(Y, v)); vals.push(r.x, r.y, r.z, r.w); } tracks.push(new THREE.QuaternionKeyframeTrack(w.o.name + '.quaternion', s.times, vals)); }
    if (plan.lift) { const s = sample(plan.lift, step), vals: number[] = []; for (const v of s.values) vals.push(rootPos.x, rootPos.y + v * height, rootPos.z); tracks.push(new THREE.VectorKeyframeTrack('.position', s.times, vals)); }
    if (plan.eyes) for (const { o, s: sc } of eyes) { const s = sample(plan.eyes, step), vals: number[] = []; for (const v of s.values) vals.push(sc.x, sc.y * v, sc.z); tracks.push(new THREE.VectorKeyframeTrack(o.name + '.scale', s.times, vals)); }
    for (const [k, morph] of [['smile', 'mouthSmile'], ['open', 'jawOpen'], ['frown', 'mouthFrown']] as const) {
      const keys = plan[k]; if (!keys) continue;
      for (const m of mouths) if (m.morphTargetDictionary![morph] != null) { const s = sample(keys, step); tracks.push(new THREE.NumberKeyframeTrack(m.name + '.morphTargetInfluences[' + morph + ']', s.times, s.values)); }
    }
    if (!tracks.length) continue;
    const clip = new THREE.AnimationClip(name, plan.dur, tracks); clip.optimize(); out.push(clip);
  }
  return out;
}
