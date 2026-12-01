// Kit parts page (4.11): every part of the Arduino Starter Kit as a 3D model, with search, groups and where each size comes from.
// 4.12: soft studio lighting and glossy toy-like finishes (sizes and colours unchanged), and a short animation for each part
// that plays while the pointer is over its card (or the card has keyboard focus) and in the detail view.
// 4.16: four boards beyond the kit (Nano, Mega 2560, ESP32, Pico) and more motions: current flowing through wires, resistors
// and diodes, breadboard rails, the USB plug, the TMP36 warming up, header pins and Wi-Fi waves.
// Loaded only when the Kit parts tab is opened. Reads parts/parts.json (built by tools/models/build-catalogue.py) and parts/*.glb.
import * as THREE from './vendor/three.module.js';
import { GLTFLoader } from './vendor/three-addons/GLTFLoader.js';
import { RoomEnvironment } from './vendor/three-addons/RoomEnvironment.js';

export type PartStatus = 'DATASHEET' | 'KIT-NOTES' | 'ESTIMATED';
export interface KitPart {
  id: string; file: string; name: string; group: string; inKit: number; line: string;
  status: PartStatus; sources: string[]; sizeMm: [number, number, number]; legs: string[]; notes: string;
  /** The main body size the source gives (for example the Uno's PCB), when it differs from the whole model. */
  main?: { what: string; mm: [number, number, number] } | null;
}
export interface KitCatalogue { kit: string; groups: string[]; statusKey: Record<PartStatus, string>; parts: KitPart[] }
export type KitMode = 'parts' | 'uno' | 'compare';
export interface KitApi { shown(): string[]; open(id: string): Promise<void>; close(): void; ready: Promise<void>; mode(m?: KitMode): Promise<KitMode>; uno(): import('./studio-uno').UnoApi | null }

export type Motion = 'glow' | 'rgb' | 'sweep' | 'spin' | 'press' | 'knob' | 'shake' | 'board' | 'rock' | 'screen' | 'charge' | 'fan' | 'chip' | 'hop'
  | 'flow' | 'oneway' | 'rails' | 'plug' | 'warm' | 'pins' | 'wifi' | 'wire' | 'spark';

/** Pure: which little animation a part plays when hovered. */
export function motionFor(id: string): Motion {
  if (id === 'led_rgb') return 'rgb';
  if (id.startsWith('led_') || id === 'phototransistor' || id === 'ldr') return 'glow';
  if (id.startsWith('servo')) return 'sweep';
  if (id.startsWith('dc_motor')) return 'spin';
  if (id === 'push_button') return 'press';
  if (id === 'potentiometer') return 'knob';
  if (id.startsWith('piezo') || id === 'buzzer') return 'shake';
  if (id === 'arduino_uno' || id === 'arduino_nano' || id === 'arduino_mega2560' || id === 'raspberry_pi_pico') return 'board';
  if (id.startsWith('esp32')) return 'wifi';
  if (id === 'resistor' || id === 'jumper_solid') return 'flow';
  if (id.startsWith('diode')) return 'oneway';
  if (id === 'jumper_stranded') return 'wire';
  if (id.startsWith('breadboard')) return 'rails';
  if (id.startsWith('usb_cable')) return 'plug';
  if (id === 'tmp36') return 'warm';
  if (id.startsWith('header')) return 'pins';
  if (id.startsWith('snap')) return 'spark';
  if (id === 'tilt_sensor') return 'rock';
  if (id.startsWith('lcd')) return 'screen';
  if (id.startsWith('capacitor') || id === 'battery_9v') return 'charge';
  if (id === 'colour_gels') return 'fan';
  if (['l293d', 'opto_4n35', 'irf520', 'bc547'].includes(id)) return 'chip';
  return 'hop';
}

const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Glossy toy finish: plastics get a clear coat, metals reflect the room a little more. Colours and sizes stay as built. */
export function polish(obj: THREE.Object3D): void {
  obj.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const swap = (src: THREE.Material): THREE.Material => {
      if (!(src instanceof THREE.MeshStandardMaterial) || src instanceof THREE.MeshPhysicalMaterial) return src;
      const p = new THREE.MeshPhysicalMaterial();
      THREE.MeshStandardMaterial.prototype.copy.call(p, src);
      if (src.metalness < 0.5) { p.clearcoat = 0.55; p.clearcoatRoughness = 0.28; p.roughness = Math.min(src.roughness, 0.6); }
      else p.envMapIntensity = 1.25;
      return p;
    };
    m.material = Array.isArray(m.material) ? m.material.map(swap) : swap(m.material);
  });
}

/** Soft studio light from a little virtual room, made once per renderer. */
export function studioLight(r: THREE.WebGLRenderer, scene: THREE.Scene, envs: WeakMap<THREE.WebGLRenderer, THREE.Texture>): void {
  let env = envs.get(r);
  if (!env) { const pm = new THREE.PMREMGenerator(r); env = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose(); envs.set(r, env); }
  scene.environment = env; scene.environmentIntensity = 0.85;
  const d = new THREE.DirectionalLight(0xfff4e0, 1.4); d.position.set(3, 5, 4); scene.add(d);
}

/** A soft round shadow under the part. */
export function softShadow(obj: THREE.Object3D): THREE.Mesh {
  const box = new THREE.Box3().setFromObject(obj), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const g = cv.getContext('2d');
  if (g) { const gr = g.createRadialGradient(32, 32, 2, 32, 32, 31); gr.addColorStop(0, 'rgba(10,14,40,0.35)'); gr.addColorStop(1, 'rgba(10,14,40,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size.x * 1.5 + 1, size.z * 1.5 + 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.set(c.x, box.min.y - 0.05, c.z); m.name = 'soft_shadow';
  return m;
}

/** Wraps a fresh copy of a part so it can move without touching the shared model. Returns the wrapper and a step(t) function. */
export function animated(src: THREE.Object3D, motion: Motion): { root: THREE.Group; step: (t: number) => void } {
  const body = src.clone(true);
  body.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.material = Array.isArray(m.material) ? m.material.map((x) => x.clone()) : m.material.clone(); });
  const root = new THREE.Group(); root.add(body);
  const box = new THREE.Box3().setFromObject(body), size = box.getSize(new THREE.Vector3()), big = Math.max(size.x, size.y, size.z);
  const get = (n: string) => body.getObjectByName(n) as THREE.Mesh | undefined;
  const mats = (o?: THREE.Object3D) => { const out: THREE.MeshStandardMaterial[] = []; o?.traverse((x) => { const m = (x as THREE.Mesh).material; for (const mm of Array.isArray(m) ? m : m ? [m] : []) if (mm instanceof THREE.MeshStandardMaterial) out.push(mm); }); return out; };
  const glow = (o: THREE.Object3D | undefined, k: number, colour?: THREE.Color) => { for (const m of mats(o)) { m.emissive.copy(colour || m.color); m.emissiveIntensity = k; } };
  /** Put objects on a pivot through the centre of `ref`, so they can turn about it. */
  const pivot = (ref: THREE.Object3D | undefined, ...move: (THREE.Object3D | undefined)[]) => {
    if (!ref || !ref.parent) return null;
    const c = new THREE.Box3().setFromObject(ref).getCenter(new THREE.Vector3());
    const p = new THREE.Group(); ref.parent.add(p); p.position.copy(ref.parent.worldToLocal(c.clone()));
    for (const o of [ref, ...move]) if (o) p.attach(o);
    return p;
  };
  const axisOf = (o?: THREE.Object3D) => { const s = new THREE.Box3().setFromObject(o || body).getSize(new THREE.Vector3()); return s.x >= s.y && s.x >= s.z ? 'x' : s.y >= s.z ? 'y' : 'z'; };
  const wave = (t: number, hz: number) => Math.sin(t * Math.PI * 2 * hz);
  const hop = (t: number) => { root.position.y = Math.max(0, wave(t, 0.8)) * big * 0.06; root.rotation.y = wave(t, 0.25) * 0.35; };
  let step: (t: number) => void = hop;
  switch (motion) {
    case 'glow': { const lens = get('lens') || get('body'); step = (t) => { hop(t); glow(lens, 0.35 + 0.65 * (0.5 + 0.5 * wave(t, 1.2))); }; break; }
    case 'rgb': { const lens = get('lens'); const c = new THREE.Color(); step = (t) => { hop(t); c.setHSL((t * 0.3) % 1, 1, 0.55); glow(lens, 0.9, c); }; break; }
    case 'sweep': { const p = pivot(get('shaft'), get('horn')); step = (t) => { root.rotation.y = wave(t, 0.2) * 0.25; if (p) p.rotation.y = wave(t, 0.5) * 1.3; }; break; }
    case 'spin': { const shaft = get('shaft'); const ax = axisOf(shaft); const p = pivot(shaft); step = (t) => { if (p) p.rotation[ax] = t * 18; root.position.x = wave(t, 23) * big * 0.004; root.rotation.y = wave(t, 0.2) * 0.3; }; break; }
    case 'press': { const cap = get('cap'); const y0 = cap ? cap.position.y : 0; const d = size.y * 0.12; step = (t) => { root.rotation.y = wave(t, 0.2) * 0.3; if (cap) cap.position.y = y0 - d * Math.max(0, wave(t, 1.1)); }; break; }
    case 'knob': { const p = pivot(get('knob'), get('knob_pointer')); step = (t) => { root.rotation.y = wave(t, 0.2) * 0.3; if (p) p.rotation.y = wave(t, 0.4) * 2.2; }; break; }
    case 'shake': { step = (t) => { root.position.x = wave(t, 18) * big * 0.012; root.rotation.y = wave(t, 0.25) * 0.3; const s = 1 + 0.03 * Math.max(0, wave(t, 2)); root.scale.set(s, s, s); }; break; }
    case 'board': { const l = get('led_l'), on = get('led_power'), tx = get('led_tx'), rx = get('led_rx'); glow(on, 1.2); step = (t) => { root.rotation.y = wave(t, 0.15) * 0.4; glow(l, wave(t, 1) > 0 ? 1.4 : 0.05); glow(tx, wave(t, 7) > 0.6 ? 1.3 : 0.05); glow(rx, wave(t, 5.3) > 0.7 ? 1.3 : 0.05); }; break; }
    case 'rock': { step = (t) => { root.rotation.z = wave(t, 0.9) * 0.35; }; break; }
    case 'screen': { const cells = get('character_cells'), view = get('viewing_area'); const blue = new THREE.Color(0x7cc4ff); step = (t) => { root.rotation.y = wave(t, 0.2) * 0.3; glow(view, 0.5, blue); glow(cells, 0.4 + 0.6 * (0.5 + 0.5 * wave(t, 3))); }; break; }
    case 'charge': { step = (t) => { hop(t); const s = 1 + 0.05 * (0.5 + 0.5 * wave(t, 1)); body.scale.set(1, s, 1); }; break; }
    case 'fan': { const gs = ['gel_red', 'gel_green', 'gel_blue'].map(get); const ps = gs.map((g) => pivot(g)); step = (t) => { root.rotation.y = wave(t, 0.2) * 0.3; ps.forEach((p, i) => { if (p) p.rotation.y = (i - 1) * 0.5 * (0.5 + 0.5 * wave(t, 0.5)); }); }; break; }
    case 'flow': case 'oneway': {
      // a bright bead of current travels in at one leg, through the part and out of the other
      const legs = [...(body.children as THREE.Object3D[])].filter((o) => o.name.startsWith('leg')).sort((a, b) => new THREE.Box3().setFromObject(a).min.x - new THREE.Box3().setFromObject(b).min.x);
      const ends = (o: THREE.Object3D) => { const b = new THREE.Box3().setFromObject(o), c = b.getCenter(new THREE.Vector3()); return [new THREE.Vector3(c.x, b.min.y, c.z), new THREE.Vector3(c.x, b.max.y, c.z)]; };
      const path = legs.length >= 2 ? [...ends(legs[0]), ...ends(legs[legs.length - 1]).reverse()] : [box.min.clone(), box.max.clone()];
      const bead = new THREE.Mesh(new THREE.SphereGeometry(big * 0.035, 12, 8), new THREE.MeshBasicMaterial({ color: 0xfff1a8 }));
      bead.name = 'current_bead'; root.add(bead);
      const lens = path.slice(1).map((q, i) => q.distanceTo(path[i])), total = lens.reduce((a, b) => a + b, 0) || 1;
      const at = (f: number) => { let d = f * total; for (let i = 0; i < lens.length; i++) { if (d <= lens[i] || i === lens.length - 1) return path[i].clone().lerp(path[i + 1], Math.min(1, d / (lens[i] || 1))); d -= lens[i]; } return path[0]; };
      const mid = get('body') || get('insulation'), band = get('band');
      step = (t) => {
        root.rotation.y = wave(t, 0.2) * 0.35;
        const f = (t * 0.45) % 1; bead.position.copy(at(f));
        const inside = f > 0.3 && f < 0.7;
        if (motion === 'flow') glow(mid, inside ? 0.45 : 0.08, new THREE.Color(0xff7a2a));
        else { glow(band, inside ? 1.1 : 0.1, new THREE.Color(0xffffff)); }
      };
      break;
    }
    case 'wire': { const ins = get('insulation'); step = (t) => { hop(t); glow(ins, 0.15 + 0.5 * Math.max(0, wave(t, 1.4))); }; break; }
    case 'rails': { const r = get('rail_red'), b = get('rail_blue'), h = get('holes'); const gold = new THREE.Color(0xffd34d); step = (t) => { root.rotation.y = wave(t, 0.15) * 0.3; glow(r, wave(t, 0.8) > 0 ? 1.2 : 0.05); glow(b, wave(t, 0.8) > 0 ? 0.05 : 1.2); glow(h, 0.15 + 0.25 * (0.5 + 0.5 * wave(t, 1.6)), gold); }; break; }
    case 'plug': {
      const plug = [get('plug_b_metal'), get('plug_b_mould')].filter(Boolean) as THREE.Object3D[];
      const pb = plug.length ? new THREE.Box3().setFromObject(plug[0]) : null, cb = new THREE.Box3().setFromObject(body);
      const dir = new THREE.Vector3(); if (pb) { const c = pb.getCenter(new THREE.Vector3()), m = cb.getCenter(new THREE.Vector3()); dir.subVectors(c, m); const ax = Math.abs(dir.x) >= Math.abs(dir.z) ? 'x' : 'z'; dir.set(ax === 'x' ? Math.sign(dir.x) : 0, 0, ax === 'z' ? Math.sign(dir.z) : 0); }
      const start = plug.map((o) => o.position.clone());
      step = (t) => { root.rotation.y = wave(t, 0.2) * 0.3; const k = Math.max(0, wave(t, 0.6)) * big * 0.08; plug.forEach((o, i) => o.position.copy(start[i]).addScaledVector(dir, k)); };
      break;
    }
    case 'warm': { const b = get('body'); const c = new THREE.Color(); step = (t) => { hop(t); const k = 0.5 + 0.5 * wave(t, 0.35); c.setRGB(0.2 + 0.8 * k, 0.35 * (1 - k) + 0.1, 1 - k); glow(b, 0.55, c); }; break; }
    case 'pins': { const pa = get('pins_above'); const gold = new THREE.Color(0xffd34d); step = (t) => { hop(t); glow(pa, 0.2 + 0.8 * (0.5 + 0.5 * wave(t, 1.3)), gold); }; break; }
    case 'spark': { const a = get('terminal_positive'), b = get('terminal_negative'); step = (t) => { hop(t); glow(a, wave(t, 1) > 0 ? 1.0 : 0.05, new THREE.Color(0xff4030)); glow(b, wave(t, 1) > 0 ? 0.05 : 1.0, new THREE.Color(0x60a0ff)); }; break; }
    case 'wifi': {
      const ant = get('antenna'), on = get('led_power'); glow(on, 1.2);
      const ab = new THREE.Box3().setFromObject(ant || body), ac = ab.getCenter(new THREE.Vector3());
      const rings = [0, 1, 2].map(() => { const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.025, 6, 40, Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x7cc4ff, transparent: true, opacity: 0 })); m.rotation.set(0, Math.PI / 2, Math.PI / 4); m.position.set(ac.x, ab.max.y + 0.5, ac.z); m.name = 'wifi_ring'; root.add(m); return m; });
      step = (t) => {
        root.rotation.y = wave(t, 0.15) * 0.4;
        glow(ant, 0.3 + 0.7 * (0.5 + 0.5 * wave(t, 1.2)), new THREE.Color(0xffd34d));
        rings.forEach((m, i) => { const f = (t * 0.6 + i / 3) % 1, r = big * (0.04 + 0.14 * f); m.scale.set(r, r, r); (m.material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - f); });
      };
      break;
    }
    case 'chip': { const dot = get('pin1_dot') || get('label') || get('marking'); const gold = new THREE.Color(0xffd34d); step = (t) => { hop(t); glow(dot, 0.3 + 0.9 * (0.5 + 0.5 * wave(t, 1.5)), gold); }; break; }
  }
  return { root, step };
}

const BADGE: Record<PartStatus, string> = { DATASHEET: 'From the datasheet', 'KIT-NOTES': 'From Arduino part sheet', ESTIMATED: 'Typical size' };

/** Pure: which parts match a search text and a group ('All' for every group). Kit-only hides parts that are not in the box. */
export function filterParts(parts: KitPart[], text: string, group: string, kitOnly: boolean): KitPart[] {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  return parts.filter((p) => (group === 'All' || p.group === group) && (!kitOnly || p.inKit > 0) &&
    words.every((w) => (p.name + ' ' + p.id + ' ' + p.group + ' ' + p.line).toLowerCase().includes(w)));
}

/** Pure: a size in plain words, largest first ("68.6 x 53.3 x 12.5 mm"). */
export function sizeText(s: [number, number, number]): string {
  return [...s].sort((a, b) => b - a).map((v) => (Math.round(v * 10) / 10).toString()).join(' x ') + ' mm';
}

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e;
};

export function startKit(root: HTMLElement, base = './parts/'): KitApi {
  const loader = new GLTFLoader();
  const cache = new Map<string, Promise<THREE.Group>>();
  const model = (p: KitPart) => {
    let m = cache.get(p.id);
    if (!m) { m = loader.loadAsync(base + p.file).then((g) => { polish(g.scene); return g.scene; }); cache.set(p.id, m); }
    return m;
  };
  let cat: KitCatalogue | null = null, group = 'All', text = '', kitOnly = false, shownIds: string[] = [];

  // one small renderer draws every thumbnail, then copies it into the card's own canvas
  const envs = new WeakMap<THREE.WebGLRenderer, THREE.Texture>();
  const tone = (r: THREE.WebGLRenderer) => { r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.0; return r; };
  const thumbR = tone(new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }));
  thumbR.setSize(220, 160, false);
  const light = (s: THREE.Scene, r: THREE.WebGLRenderer) => studioLight(r, s, envs);
  const frame = (obj: THREE.Object3D, cam: THREE.PerspectiveCamera, dir: THREE.Vector3) => {
    const box = new THREE.Box3().setFromObject(obj), c = box.getCenter(new THREE.Vector3()), r = box.getSize(new THREE.Vector3()).length() / 2;
    const dist = r / Math.sin(THREE.MathUtils.degToRad(cam.fov / 2)) * 1.05;
    cam.near = dist / 100; cam.far = dist * 10; cam.position.copy(c).addScaledVector(dir.clone().normalize(), dist); cam.lookAt(c); cam.updateProjectionMatrix();
    return { c, dist };
  };
  const VIEW = new THREE.Vector3(0.75, 0.62, 1.0);
  let thumbChain = Promise.resolve();
  const drawThumb = (p: KitPart, canvas: HTMLCanvasElement) => {
    thumbChain = thumbChain.then(async () => {
      try {
        const scene = new THREE.Scene(); light(scene, thumbR); const obj = (await model(p)).clone(); scene.add(obj, softShadow(obj));
        const cam = new THREE.PerspectiveCamera(30, 220 / 160); frame(obj, cam, VIEW);
        thumbR.render(scene, cam);
        const g = canvas.getContext('2d'); if (g) { g.clearRect(0, 0, 220, 160); g.drawImage(thumbR.domElement, 0, 0); }
        canvas.dataset.drawn = '1';
      } catch (e) { canvas.dataset.drawn = 'error'; console.warn('kit thumbnail', p.id, e); }
    });
  };

  // ---------------------------------------------------------------- hover: the part plays its little animation in its own card
  const hoverR = tone(new THREE.WebGLRenderer({ antialias: true, alpha: true }));
  hoverR.setSize(220, 160, false);
  let hover: { id: string; raf: number } | null = null;
  const stopHover = () => {
    if (!hover) return;
    cancelAnimationFrame(hover.raf);
    const card = grid.querySelector<HTMLElement>(`.kit-card[data-id="${hover.id}"]`); card?.classList.remove('playing');
    hover = null;
  };
  const startHover = async (p: KitPart, canvas: HTMLCanvasElement) => {
    if (reducedMotion() || hover?.id === p.id) return;
    stopHover();
    const me = { id: p.id, raf: 0 }; hover = me;
    let src: THREE.Group; try { src = await model(p); } catch { return; }
    if (hover !== me) return;
    const scene = new THREE.Scene(); light(scene, hoverR);
    const a = animated(src, motionFor(p.id)); scene.add(a.root, softShadow(a.root));
    const cam = new THREE.PerspectiveCamera(30, 220 / 160); frame(a.root, cam, VIEW);
    canvas.closest('.kit-card')?.classList.add('playing');
    const t0 = performance.now(), g = canvas.getContext('2d');
    const loop = () => {
      if (hover !== me) return;
      a.step((performance.now() - t0) / 1000); hoverR.render(scene, cam);
      if (g) { g.clearRect(0, 0, 220, 160); g.drawImage(hoverR.domElement, 0, 0); }
      canvas.dataset.frames = String(+(canvas.dataset.frames || 0) + 1);
      me.raf = requestAnimationFrame(loop);
    };
    loop();
  };

  // ---------------------------------------------------------------- page
  root.textContent = '';
  const head = el('div', 'kit-head');
  const search = el('input'); search.type = 'search'; search.id = 'kitSearch'; search.placeholder = 'Search the kit (for example: motor, sensor, LED)'; search.setAttribute('aria-label', 'Search the kit parts');
  const only = el('label', 'kit-only'); const onlyBox = el('input'); onlyBox.type = 'checkbox'; onlyBox.id = 'kitOnly'; only.append(onlyBox, document.createTextNode(' Only parts in the kit box'));
  const chips = el('div', 'kit-chips'); chips.setAttribute('role', 'group'); chips.setAttribute('aria-label', 'Part groups');
  const legend = el('p', 'note kit-legend');
  const count = el('p', 'note'); count.id = 'kitCount'; count.setAttribute('aria-live', 'polite');
  head.append(search, only, chips, legend, count);
  const grid = el('div', 'kit-grid'); grid.id = 'kitGrid';
  const detail = el('div', 'kit-detail'); detail.id = 'kitDetail'; detail.hidden = true; detail.setAttribute('role', 'dialog'); detail.setAttribute('aria-modal', 'false'); detail.setAttribute('aria-labelledby', 'kitDetailName');
  // 4.16: three views on one tab: every part, the full Uno page, and the compare tables
  const modes = el('div', 'kit-modes'); modes.setAttribute('role', 'group'); modes.setAttribute('aria-label', 'What to show');
  const MODES: [KitMode, string][] = [['parts', 'All parts'], ['uno', 'Uno page'], ['compare', 'Compare']];
  const modeBtns = MODES.map(([m, t]) => { const b = el('button', 'kit-chip', t); b.type = 'button'; b.dataset.mode = m; b.setAttribute('aria-pressed', String(m === 'parts')); modes.append(b); return b; });
  const unoRoot = el('div', 'kit-uno'); unoRoot.id = 'unoRoot'; unoRoot.hidden = true;
  const cmpRoot = el('div', 'kit-compare'); cmpRoot.id = 'compareRoot'; cmpRoot.hidden = true;
  root.append(modes, head, grid, detail, unoRoot, cmpRoot);
  let curMode: KitMode = 'parts', unoApi: import('./studio-uno').UnoApi | null = null, extra: Promise<typeof import('./studio-uno')> | null = null;
  const logA = (what: string, data?: Record<string, unknown>) => { try { window.FMActivity?.log(what, data); } catch { /* never break the page */ } };
  const setMode = async (m: KitMode): Promise<KitMode> => {
    curMode = m; modeBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === m)));
    if (m !== 'parts') { stopHover(); detail.hidden = true; detScene = null; detAnim = null; }
    head.hidden = grid.hidden = m !== 'parts'; unoRoot.hidden = m !== 'uno'; cmpRoot.hidden = m !== 'compare';
    if (m === 'parts') return m;
    try {
      const mod = await (extra || (extra = import('./studio-uno.js')));
      const openPart = (id: string) => { void setMode('parts').then(() => open(id)); };
      if (m === 'uno' && !unoApi) unoApi = mod.startUnoPage(unoRoot, { base, openPart, onLog: logA });
      if (m === 'compare' && !cmpRoot.dataset.ready) { mod.startCompare(cmpRoot, openPart); cmpRoot.dataset.ready = '1'; }
    } catch (e) { (m === 'uno' ? unoRoot : cmpRoot).textContent = 'This page could not be loaded. Check the internet connection and try again.'; console.error(e); }
    logA('kit-mode', { mode: m });
    return m;
  };
  modeBtns.forEach((b) => b.addEventListener('click', () => { void setMode(b.dataset.mode as KitMode); }));

  const render = () => {
    if (!cat) return;
    const list = filterParts(cat.parts, text, group, kitOnly);
    shownIds = list.map((p) => p.id);
    count.textContent = list.length === cat.parts.length ? `${list.length} parts` : `${list.length} of ${cat.parts.length} parts`;
    for (const card of Array.from(grid.children) as HTMLElement[]) card.hidden = !shownIds.includes(card.dataset.id!);
    for (const b of Array.from(chips.children) as HTMLElement[]) b.setAttribute('aria-pressed', String(b.dataset.group === group));
  };

  // ---------------------------------------------------------------- detail view with its own turntable
  const detR = tone(new THREE.WebGLRenderer({ antialias: true, alpha: true }));
  detR.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  const detCam = new THREE.PerspectiveCamera(30, 4 / 3);
  let detAnim: { step: (t: number) => void; t0: number } | null = null, playing = !reducedMotion();
  let detScene: THREE.Scene | null = null, yaw = 0.6, pitch = 0.45, zoom = 1, center = new THREE.Vector3(), dist = 50, raf = 0, lastFocus: HTMLElement | null = null;
  const place = () => {
    const d = dist / zoom;
    detCam.position.set(center.x + d * Math.cos(pitch) * Math.sin(yaw), center.y + d * Math.sin(pitch), center.z + d * Math.cos(pitch) * Math.cos(yaw));
    detCam.lookAt(center);
  };
  const draw = () => {
    raf = 0; if (!detScene) return;
    if (detAnim && playing) detAnim.step((performance.now() - detAnim.t0) / 1000);
    place(); detR.render(detScene, detCam);
    if (detAnim && playing && !detail.hidden) raf = requestAnimationFrame(draw);
  };
  const redraw = () => { if (!raf) raf = requestAnimationFrame(draw); };
  const dc = detR.domElement; dc.className = 'kit-view'; dc.setAttribute('role', 'img'); dc.tabIndex = 0;
  let drag: { x: number; y: number } | null = null;
  dc.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY }; dc.setPointerCapture(e.pointerId); });
  dc.addEventListener('pointermove', (e) => { if (!drag) return; yaw -= (e.clientX - drag.x) * 0.01; pitch = Math.max(-1.4, Math.min(1.4, pitch + (e.clientY - drag.y) * 0.01)); drag = { x: e.clientX, y: e.clientY }; redraw(); });
  dc.addEventListener('pointerup', () => { drag = null; });
  dc.addEventListener('wheel', (e) => { e.preventDefault(); zoom = Math.max(0.5, Math.min(4, zoom * (e.deltaY < 0 ? 1.1 : 0.9))); redraw(); }, { passive: false });
  dc.addEventListener('keydown', (e) => {
    const k: Record<string, () => void> = { ArrowLeft: () => { yaw += 0.15; }, ArrowRight: () => { yaw -= 0.15; }, ArrowUp: () => { pitch = Math.min(1.4, pitch + 0.15); }, ArrowDown: () => { pitch = Math.max(-1.4, pitch - 0.15); }, '+': () => { zoom = Math.min(4, zoom * 1.15); }, '-': () => { zoom = Math.max(0.5, zoom / 1.15); } };
    const f = k[e.key]; if (f) { e.preventDefault(); f(); redraw(); }
  });
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => { const w = dc.clientWidth || 480; detR.setSize(w, Math.round(w * 0.75), false); detCam.aspect = 4 / 3; detCam.updateProjectionMatrix(); redraw(); }) : null;

  const close = () => {
    detail.hidden = true; detScene = null; detAnim = null; grid.hidden = false; head.hidden = false;
    if (lastFocus) lastFocus.focus();
  };
  const open = async (id: string) => {
    const p = cat?.parts.find((x) => x.id === id); if (!p) return;
    lastFocus = (document.activeElement as HTMLElement) || null;
    detail.textContent = '';
    const back = el('button', 'kit-back', '← All parts'); back.type = 'button'; back.onclick = close;
    const h = el('h3', '', p.name); h.id = 'kitDetailName';
    const badge = el('span', 'kit-badge ' + p.status.toLowerCase(), BADGE[p.status]);
    const line = el('p', '', p.line);
    const facts = el('dl', 'kit-facts');
    const fact = (k: string, v: string) => { facts.append(el('dt', '', k), el('dd', '', v)); };
    fact('Group', p.group);
    fact('In the kit box', p.inKit > 0 ? String(p.inKit) : 'Not in the Starter Kit');
    const typ = p.status === 'ESTIMATED' ? ' (typical, not measured)' : '';
    if (p.main) { fact('Size of the ' + p.main.what, sizeText(p.main.mm) + typ); fact('Whole model', sizeText(p.sizeMm)); }
    else fact('Size', sizeText(p.sizeMm) + typ);
    if (p.legs.length) fact('Legs', p.legs.length > 8 ? `${p.legs.length} pins, 2.54 mm apart` : p.legs.map((l) => l.replace(/_/g, ' ')).join(', '));
    const src = el('details', 'kit-src'); src.append(el('summary', '', 'Where these numbers come from'));
    const ul = el('ul'); p.sources.forEach((s) => ul.append(el('li', '', s))); src.append(ul);
    if (p.notes) src.append(el('p', 'note', p.notes));
    const help = el('p', 'note', 'Drag the model to turn it, or use the arrow keys. Scroll or press + and - to zoom.');
    const play = el('button', 'kit-play'); play.type = 'button'; play.id = 'kitPlay';
    const label = () => { play.textContent = playing ? '⏸ Pause the animation' : '▶ Show how it moves'; play.setAttribute('aria-pressed', String(playing)); };
    play.onclick = () => { playing = !playing; if (detAnim) detAnim.t0 = performance.now(); label(); redraw(); }; label();
    dc.setAttribute('aria-label', '3D model of the ' + p.name);
    const side = el('div', 'kit-side'); side.append(h, badge, line, facts, src);
    const viewWrap = el('div', 'kit-viewwrap'); viewWrap.append(dc, play, help);
    const body = el('div', 'kit-body'); body.append(viewWrap, side);
    detail.append(back, body);
    grid.hidden = true; head.hidden = true; detail.hidden = false;
    ro?.observe(dc);
    if (!ro) { detR.setSize(480, 360, false); }
    const scene = new THREE.Scene(); light(scene, detR);
    let part: THREE.Group;
    try { part = await model(p); } catch (e) { line.textContent = 'This model could not be loaded. Check the internet connection and try again.'; return; }
    const a = animated(part, motionFor(p.id)); scene.add(a.root, softShadow(a.root));
    detAnim = { step: a.step, t0: performance.now() };
    detScene = scene; yaw = 0.6; pitch = 0.45; zoom = 1;
    const f = frame(a.root, detCam, VIEW); center = f.c; dist = f.dist;
    redraw();
    back.focus();
  };
  detail.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); close(); } });

  // ---------------------------------------------------------------- data
  const ready = fetch(base + 'parts.json').then((r) => { if (!r.ok) throw new Error('parts.json ' + r.status); return r.json() as Promise<KitCatalogue>; }).then((c) => {
    cat = c;
    legend.textContent = 'Badges show where each size comes from: ' + (Object.keys(BADGE) as PartStatus[]).map((k) => `${BADGE[k]} = ${c.statusKey[k]}`).join('; ') + '.';
    for (const g of ['All', ...c.groups]) {
      const b = el('button', 'kit-chip', g); b.type = 'button'; b.dataset.group = g;
      b.onclick = () => { group = g; render(); };
      chips.append(b);
    }
    for (const p of c.parts) {
      const card = el('button', 'kit-card'); card.type = 'button'; card.dataset.id = p.id;
      card.setAttribute('aria-label', `${p.name}. ${p.group}. ${BADGE[p.status]}.`);
      const cv = el('canvas'); cv.width = 220; cv.height = 160; cv.setAttribute('aria-hidden', 'true');
      const nm = el('span', 'kit-name', p.name);
      const meta = el('span', 'kit-meta');
      meta.append(el('span', '', p.group + (p.inKit > 0 ? ' · ' + p.inKit + ' in kit' : ' · not in kit')), el('span', 'kit-badge ' + p.status.toLowerCase(), BADGE[p.status]));
      card.append(cv, nm, meta);
      card.onclick = () => { stopHover(); void open(p.id); };
      card.addEventListener('pointerenter', () => { void startHover(p, cv); });
      card.addEventListener('focus', () => { void startHover(p, cv); });
      const settle = () => { if (hover?.id === p.id) { stopHover(); drawThumb(p, cv); } };
      card.addEventListener('pointerleave', settle);
      card.addEventListener('blur', settle);
      grid.append(card);
      drawThumb(p, cv);
    }
    render();
  }).catch((e) => { count.textContent = 'The parts list could not be loaded (' + String(e) + '). Check the internet connection, then open this tab again.'; });

  search.addEventListener('input', () => { text = search.value; render(); });
  onlyBox.addEventListener('change', () => { kitOnly = onlyBox.checked; render(); });

  return { shown: () => shownIds.slice(), open, close, ready, mode: (m) => (m ? setMode(m) : Promise.resolve(curMode)), uno: () => unoApi };
}
