// 3D oscilloscope and pin meters, built with three.js r187. Reads the instrument history the studio page records.
import * as THREE from './vendor/three.module.js';
import type { PinHistory } from './types';

const PIN_COLORS: Record<number, number> = { 9: 0xFF4A4F, 10: 0xFFB020, 11: 0x3DDC84, 2: 0x5AA9E6 };
const PINS = [9, 10, 11, 2];
const WIN = 20000;      // ms of history shown
const SPAN = 20;        // scene units across the time window

export function startScope3D(canvas: HTMLCanvasElement, { getHistory, getNow }: { getHistory: () => PinHistory; getNow: () => number }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(1.5, window.devicePixelRatio || 1));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 200);
  camera.position.set(0, 9, 30);
  camera.lookAt(0, 2, 0);
  scene.add(new THREE.AmbientLight(0xffffff, 0.7));
  const sun = new THREE.DirectionalLight(0xffffff, 0.8); sun.position.set(5, 10, 8); scene.add(sun);

  const rig = new THREE.Group(); scene.add(rig);
  const grid = new THREE.GridHelper(SPAN + 4, 20, 0x2A4A5C, 0x1B3343);
  grid.position.y = 0; rig.add(grid);

  const MAX = 4000; // line vertices per pin
  const lanes: Record<number, { geo: THREE.BufferGeometry; pos: Float32Array; z: number }> = {}, meters: Record<number, THREE.Mesh> = {};
  PINS.forEach((p, i) => {
    const z = (i - (PINS.length - 1) / 2) * 3;
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(MAX * 3);
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setDrawRange(0, 0);
    const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: PIN_COLORS[p] }));
    line.position.z = z; rig.add(line);
    lanes[p] = { geo, pos, z };
    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(1.2, 1, 1.2),
      new THREE.MeshStandardMaterial({ color: PIN_COLORS[p], roughness: 0.4, metalness: 0.1 })
    );
    bar.position.set(SPAN / 2 + 3.5, 0.5, z);
    rig.add(bar);
    meters[p] = bar;
  });

  let yaw = 0, drag: { x: number; yaw: number } | null = null, raf = 0, stopped = false;
  canvas.addEventListener('pointerdown', e => { drag = { x: e.clientX, yaw }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => { if (drag) yaw = Math.max(-1.1, Math.min(1.1, drag.yaw + (e.clientX - drag.x) * 0.005)); });
  const endDrag = () => { drag = null; };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  function resize() {
    const w = canvas.clientWidth || 640, h = canvas.clientHeight || 300;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  function update() {
    const now = getNow(), hist = getHistory();
    PINS.forEach(p => {
      const h = (hist[p] || []).filter(s => now - s.t <= WIN);
      const L = lanes[p]; let n = 0;
      const put = (t: number, v: number) => {
        if (n >= MAX) return;
        const x = (t - (now - WIN)) / WIN * SPAN - SPAN / 2;
        L.pos[n * 3] = x; L.pos[n * 3 + 1] = v * 4; L.pos[n * 3 + 2] = 0; n++;
      };
      for (let i = 0; i < h.length; i++) {
        const a = h[i], b = h[i + 1];
        put(a.t, a.v);
        put(b ? b.t : now, a.v);            // flat run to the next change
        if (b) put(b.t, b.v);                // vertical riser
      }
      L.geo.attributes.position!.needsUpdate = true;
      L.geo.setDrawRange(0, n);
      const last = h.length ? h[h.length - 1].v : 0;
      meters[p].scale.y = Math.max(0.05, last) * 5;
      meters[p].position.y = Math.max(0.05, last) * 2.5;
    });
    rig.rotation.y = yaw;
  }
  let onScreen = true; try { new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; }).observe(canvas); } catch (e) {}
  let tick = 0;
  function loop() {
    if (stopped) return;
    tick++; if (onScreen && !document.body.classList.contains('fms-game') && !(document.body.classList.contains('fms-light') && tick % 3)) { update(); renderer.render(scene, camera); }
    raf = requestAnimationFrame(loop);
  }
  resize();
  window.addEventListener('resize', resize);
  loop();
  return {
    setYaw(v: number) { yaw = v; },
    getYaw() { return yaw; },
    stop() { stopped = true; cancelAnimationFrame(raf); renderer.dispose(); window.removeEventListener('resize', resize); },
  };
}
