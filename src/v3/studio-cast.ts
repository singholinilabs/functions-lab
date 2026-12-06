// The character cast (4.12): twelve animated characters made in Blender (see cast/cast.json).
// A Stage draws a few of them on one canvas. They breathe gently while the user is busy and play their
// full idle animation when nobody has touched anything for a few seconds; hovering one makes it say hello.
// The Buddy is one small character that pops up in a corner of the studio after a longer quiet spell.
import * as THREE from './vendor/three.module.js';
import { GLTFLoader } from './vendor/three-addons/GLTFLoader.js';
import { RoomEnvironment } from './vendor/three-addons/RoomEnvironment.js';
import { codeClips, LOOPING, EXTRA_CLIPS } from './cast-clips.js';

export interface CastMember { id: string; name: string; part: string; teaches: string; hello: string; story?: string; friends?: string[]; working?: string }
export interface StageApi {
  /** Put these characters on the stage, left to right (loads them the first time). */
  show(ids: string[]): Promise<void>;
  /** Play the hello animation of one character. */
  hello(id: string): void;
  /** Play any clip by name on one character (wave, cheer, think, oops, celebrate, sleep, dance, blink). Returns false if it has none. */
  play(id: string, clip: string): boolean;
  /** For tests: clip names one character on stage can play. */
  clips(id: string): string[];
  /** Ids on stage now. */
  onStage(): string[];
  /** For tests: the weight the idle animation has right now (0 to 1). */
  idleLevel(): number;
  /** Stop or restart drawing (a hidden stage must not keep the graphics card busy). */
  setRunning(on: boolean): void;
  /** For tests: whether the stage is drawing frames now. */
  running(): boolean;
  /** For tests: how many pixels of the canvas the characters cover after a fresh draw. */
  coverage(): number;
  dispose(): void;
}

const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const game = () => typeof document !== 'undefined' && document.body.classList.contains('fms-game');

/** Pure: how strongly the idle animation plays, from the time since the last input.
 *  While the user is busy the characters only breathe (0.35); after `quietAfter` ms it rises to 1 over 0.8 s. */
export function idleWeight(msSinceInput: number, quietAfter = 4000): number {
  if (msSinceInput <= quietAfter) return 0.35;
  return Math.min(1, 0.35 + 0.65 * (msSinceInput - quietAfter) / 800);
}

/** Pure: x positions for n characters spaced `gap` apart, centred on 0. */
export function lineUp(n: number, gap = 1.95): number[] {
  return Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * gap);
}

// ---- last input, shared by every stage and the buddy
let lastInput = typeof performance !== 'undefined' ? performance.now() : 0;
const touch = () => { lastInput = performance.now(); };
if (typeof addEventListener === 'function') for (const ev of ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart'] as const) addEventListener(ev, touch, { passive: true, capture: true });
export const quietFor = () => performance.now() - lastInput;

let castList: Promise<CastMember[]> | null = null;
export function loadCast(base = './cast/'): Promise<CastMember[]> {
  if (!castList) castList = fetch(base + 'cast.json').then((r) => { if (!r.ok) throw new Error('cast.json ' + r.status); return r.json(); }).then((j: { cast: CastMember[] }) => j.cast);
  return castList;
}

const loader = new GLTFLoader();
const models = new Map<string, Promise<{ scene: THREE.Group; animations: THREE.AnimationClip[]; pristine: THREE.Group }>>();
const loadModel = (base: string, id: string) => {
  let m = models.get(id);
  if (!m) {
    // 4.25: try twice (a weak school or phone connection often fails once), and forget a failed load so the next pick tries again
    const url = base + id + '.glb', once = () => loader.loadAsync(url);
    m = once().catch(() => new Promise<void>((r) => setTimeout(r, 700)).then(once))
      .then((g) => { const extra = codeClips(THREE, g.scene, g.animations);   // 4.32: wave, cheer, think and the rest, from the rig roles
        return { scene: g.scene, animations: [...g.animations, ...extra], pristine: g.scene.clone(true) }; });   // pristine: the rest pose, before any animation moves it
    models.set(id, m); m.catch(() => { if (models.get(id) === m) models.delete(id); });
  }
  return m;
};
/** A private copy of one character (shared geometry and materials), for a view that moves its parts itself (gesture school). */
export async function castModel(id: string, base = './cast/'): Promise<{ scene: THREE.Object3D; animations: THREE.AnimationClip[] }> {
  const m = await loadModel(base, id);
  return { scene: m.pristine.clone(true), animations: m.animations };
}

/** A soft round shadow under a character (a radial gradient on a flat plane). */
let shadowTex: THREE.CanvasTexture | null = null;
function shadow(size: number): THREE.Mesh {
  if (!shadowTex) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d')!; const gr = g.createRadialGradient(64, 64, 4, 64, 64, 62);
    gr.addColorStop(0, 'rgba(0,0,0,0.42)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    shadowTex = new THREE.CanvasTexture(c);
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size * 0.55), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.005; m.renderOrder = -1;
  return m;
}

interface Actor { id: string; root: THREE.Group; mixer: THREE.AnimationMixer; idle?: THREE.AnimationAction; hi?: THREE.AnimationAction; lastHi: number; acts: Map<string, THREE.AnimationAction>; busy?: THREE.AnimationAction; nextBlink: number }
/** One-off moves the cast does on their own after a long quiet spell (never under reduced motion). */
const FIDGETS = ['wave', 'think', 'cheer', 'dance', 'oops', 'work', 'teach'];   // 4.41: working and teaching too

export function makeStage(canvas: HTMLCanvasElement, opts: { base?: string; onHover?: (id: string) => void; onPick?: (id: string) => void; quietAfter?: number } = {}): StageApi {
  const base = opts.base || './cast/';
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  r.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.95;
  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(r); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.75; pm.dispose();
  const key = new THREE.DirectionalLight(0xfff4e0, 1.5); key.position.set(-3, 6, 5); scene.add(key);
  const rim = new THREE.DirectionalLight(0xbcd7ff, 0.8); rim.position.set(3, 4, -4); scene.add(rim);
  const cam = new THREE.PerspectiveCamera(28, 1, 0.1, 100);
  const actors: Actor[] = [];
  const clock = new THREE.Clock();
  let raf = 0, visible = true, onScreen = true, level = 0.35, enabled = true, nextFidget = performance.now() + 9000;

  const fit = () => {
    const w = canvas.clientWidth || 320, h = canvas.clientHeight || 240;
    r.setSize(w, h, false); cam.aspect = w / h;
    const n = Math.max(1, actors.length), width = n * 1.95 + 0.3, height = 2.3;
    const fov = THREE.MathUtils.degToRad(cam.fov), distH = height / 2 / Math.tan(fov / 2), distW = width / 2 / Math.tan(fov / 2) / cam.aspect;
    const d = Math.max(distH, distW) * 1.02;
    cam.position.set(0, 1.05 + d * 0.1, d); cam.lookAt(0, 0.98, 0); cam.updateProjectionMatrix();
  };
  const draw = () => { r.render(scene, cam); };
  const tick = () => {
    raf = 0;
    const dt = Math.min(0.05, clock.getDelta());
    level = idleWeight(quietFor(), opts.quietAfter);
    const now = performance.now(), quiet = quietFor();
    for (const a of actors) {
      const moving = (a.hi && a.hi.isRunning()) || (a.busy && a.busy.isRunning());
      if (a.idle && !moving) a.idle.setEffectiveWeight(level);
      if (now > a.nextBlink) { a.nextBlink = now + 2500 + Math.random() * 3500; const b = a.acts.get('blink'); if (b) b.reset().play(); }
      a.mixer.update(dt);
    }
    // after a long quiet spell, one character does something now and then (every 7 to 12 s)
    if (actors.length && quiet > (opts.quietAfter ?? 4000) + 6000 && now > nextFidget) { nextFidget = now + 7000 + Math.random() * 5000;
      const a = actors[Math.floor(Math.random() * actors.length)]!; play(a.id, FIDGETS[Math.floor(Math.random() * FIDGETS.length)]!); }
    draw();
    if (visible && enabled && !game() && !reduced()) raf = requestAnimationFrame(tick);
  };
  const start = () => { if (!raf && visible && enabled && !game() && !reduced()) { clock.getDelta(); raf = requestAnimationFrame(tick); } };
  // the gesture school marks the page with 'fms-game' so other 3D views pause and leave it the whole frame budget
  const bodyWatch = new MutationObserver(() => { if (game()) { cancelAnimationFrame(raf); raf = 0; } else start(); });
  bodyWatch.observe(document.body, { attributes: true, attributeFilter: ['class'] });
  const io = typeof IntersectionObserver !== 'undefined' ? new IntersectionObserver((es) => { onScreen = es.some((e) => e.isIntersecting); visible = onScreen && document.visibilityState === 'visible'; if (visible) start(); }) : null;
  io?.observe(canvas);
  // 6 Dec review H5: coming back to the tab only restarts drawing if the stage is still on screen
  const onVis = () => { visible = onScreen && document.visibilityState === 'visible'; if (visible) start(); };
  document.addEventListener('visibilitychange', onVis);
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => { fit(); draw(); }) : null;
  ro?.observe(canvas);

  const hello = (id: string) => {
    const a = actors.find((x) => x.id === id); if (!a || !a.hi) return;
    const now = performance.now(); if (now - a.lastHi < 1800) return; a.lastHi = now;
    if (reduced()) return;
    a.hi.reset().setEffectiveWeight(1).play();
    a.idle?.setEffectiveWeight(0.2);
  };

  const play = (id: string, clip: string) => {
    const a = actors.find((x) => x.id === id), act = a && a.acts.get(clip); if (!a || !act) return false;
    if (reduced()) return true;   // still pose under reduced motion
    if (a.busy && a.busy !== act) a.busy.fadeOut(0.2);
    act.reset().setEffectiveWeight(1).fadeIn(0.2).play(); a.busy = act; a.idle?.setEffectiveWeight(0.15);
    return true;
  };

  // hover and pick by ray
  const ray = new THREE.Raycaster(), pt = new THREE.Vector2();
  const hit = (e: PointerEvent): Actor | null => {
    const b = canvas.getBoundingClientRect(); pt.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1);
    ray.setFromCamera(pt, cam);
    const h = ray.intersectObjects(actors.map((a) => a.root), true)[0];
    if (!h) return null;
    return actors.find((a) => { let o: THREE.Object3D | null = h.object; while (o) { if (o === a.root) return true; o = o.parent; } return false; }) || null;
  };
  let hovered = '';
  canvas.addEventListener('pointermove', (e) => { const a = hit(e); const id = a ? a.id : ''; canvas.style.cursor = a ? 'pointer' : ''; if (id && id !== hovered) { hello(id); opts.onHover?.(id); } hovered = id; });
  canvas.addEventListener('pointerleave', () => { hovered = ''; canvas.style.cursor = ''; });
  canvas.addEventListener('click', (e) => { const a = hit(e); if (a) { hello(a.id); opts.onPick?.(a.id); } });

  const show = async (ids: string[]) => {
    const want = ids.slice();
    const loaded = await Promise.all(want.map((id) => loadModel(base, id).then((m) => ({ id, m })).catch(() => null)));
    for (const a of actors.splice(0)) { scene.remove(a.root); a.mixer.stopAllAction(); a.mixer.uncacheRoot(a.root); } // M8: models stay cached for the next line-up; their animation data is freed
    const xs = lineUp(loaded.filter(Boolean).length);
    let i = 0;
    for (const item of loaded) {
      if (!item) continue;
      const root = new THREE.Group(); root.name = item.id;
      const body = item.m.scene.clone(true); root.add(body); root.add(shadow(1.6));
      root.position.x = xs[i++]; root.rotation.y = -root.position.x * 0.08;
      scene.add(root);
      const mixer = new THREE.AnimationMixer(body);
      const ic = THREE.AnimationClip.findByName(item.m.animations, 'idle'), hc = THREE.AnimationClip.findByName(item.m.animations, 'hello');
      const idle = ic ? mixer.clipAction(ic) : undefined, hi = hc ? mixer.clipAction(hc) : undefined;
      if (idle) { idle.play(); idle.time = Math.random() * ic!.duration; idle.setEffectiveWeight(level); }
      if (hi) { hi.setLoop(THREE.LoopOnce, 1); hi.clampWhenFinished = false; }
      const acts = new Map<string, THREE.AnimationAction>();
      for (const name of EXTRA_CLIPS) { const c = THREE.AnimationClip.findByName(item.m.animations, name); if (!c) continue;
        const act = mixer.clipAction(c); if (!LOOPING.has(name)) { act.setLoop(THREE.LoopOnce, 1); act.clampWhenFinished = false; } acts.set(name, act); }
      mixer.addEventListener('finished', () => { idle?.setEffectiveWeight(level); });
      actors.push({ id: item.id, root, mixer, idle, hi, lastHi: 0, acts, nextBlink: performance.now() + 1500 + Math.random() * 3000 });
    }
    fit(); for (const a of actors) a.mixer.update(0); draw(); start();
  };

  return {
    show, hello, play,
    clips: (id: string) => { const a = actors.find((x) => x.id === id); return a ? [...(a.idle ? ['idle'] : []), ...(a.hi ? ['hello'] : []), ...a.acts.keys()] : []; },
    onStage: () => actors.map((a) => a.id),
    idleLevel: () => level,
    setRunning: (on: boolean) => { enabled = on; if (on) start(); else { cancelAnimationFrame(raf); raf = 0; } },
    running: () => raf !== 0,
    coverage: () => {
      draw(); const gl = r.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, px = new Uint8Array(w * h * 4);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
      let n = 0; for (let i = 3; i < px.length; i += 4) if (px[i] > 10) n++;
      return n;
    },
    dispose: () => { cancelAnimationFrame(raf); raf = 0; io?.disconnect(); bodyWatch.disconnect(); ro?.disconnect(); document.removeEventListener('visibilitychange', onVis); r.dispose(); },
  };
}

/** The studio buddy: after `quietMs` without input (and no camera video playing), one character pops up in a corner. */
export function startBuddy(opts: { base?: string; quietMs?: number; canShow?: () => boolean } = {}): { shown(): boolean; drawing(): boolean; dispose(): void } {
  const quietMs = opts.quietMs ?? 30000;
  const box = document.createElement('div'); box.id = 'castBuddy'; box.setAttribute('aria-hidden', 'true');
  const cv = document.createElement('canvas'); const tip = document.createElement('p');
  box.append(cv, tip); document.body.append(box);
  let stage: StageApi | null = null, on = false, turn = 0, cast: CastMember[] = [];
  void loadCast(opts.base).then((c) => { cast = c; }).catch(() => {});
  const hide = () => { if (!on) return; on = false; box.classList.remove('on'); stage?.setRunning(false); };
  const show = async () => {
    if (on || !cast.length) return;
    on = true;
    const who = cast[turn++ % cast.length];
    tip.textContent = who.hello;
    if (!stage) stage = makeStage(cv, { base: opts.base, quietAfter: 0 });
    stage.setRunning(true);
    box.classList.add('on');
    await stage.show([who.id]);
    stage.hello(who.id);
  };
  const timer = setInterval(() => {
    const busy = Array.from(document.querySelectorAll('video')).some((v) => !v.paused);
    if (quietFor() > quietMs && document.visibilityState === 'visible' && !busy && !reduced() && (!opts.canShow || opts.canShow())) void show();
    else if (quietFor() < 500) hide();
  }, 400);
  return { shown: () => on, drawing: () => !!stage && stage.running(), dispose: () => { clearInterval(timer); stage?.dispose(); box.remove(); } };
}
