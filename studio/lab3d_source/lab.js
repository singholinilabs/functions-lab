/* Function Machines Studio · 3D lab bench, version 2
   three.js (MIT licence, https://threejs.org), bundled so the file works offline.
   Everything sits on a real 2.54 mm grid: every leg goes into a real breadboard hole and every wire
   runs from the exact header pin to the exact hole. Tap anything to trace its whole connection. */
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

/* a path made of points, walked at even speed (used for the current dots) */
class PolyPath {
  constructor(pts) { this.p = pts; this.c = [0]; for (let i = 1; i < pts.length; i++) this.c.push(this.c[i - 1] + pts[i].distanceTo(pts[i - 1])); this.len = this.c[this.c.length - 1] || 1; }
  at(t, out) { const d = (t % 1) * this.len; let i = 1; while (i < this.c.length - 1 && this.c[i] < d) i++; const a = this.c[i - 1], b = this.c[i]; const k = b > a ? (d - a) / (b - a) : 0; return out.copy(this.p[i - 1]).lerp(this.p[i], k); }
}

export function createLab(host, opts = {}) {
  const RM = !!opts.reducedMotion;
  /* ---------- renderer (throws if WebGL is missing: the app then shows the 2D diagram) ---------- */
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const cv = renderer.domElement; cv.className = 'lab-canvas'; cv.setAttribute('role', 'img'); cv.setAttribute('tabindex', '0');
  host.appendChild(cv);
  const ovl = document.createElement('div'); ovl.className = 'lab-ovl'; host.appendChild(ovl);
  const MAXANI = renderer.capabilities.getMaxAnisotropy();
  const BIGTEX = renderer.capabilities.maxTextureSize >= 4096;

  function canvasTex(w, h, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = MAXANI; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
    t.userData = { g, w, h }; return t;
  }
  function redraw(t, draw) { const { g, w, h } = t.userData; g.clearRect(0, 0, w, h); draw(g, w, h); t.needsUpdate = true; }

  /* software 3D (no graphics chip): start at the lowest quality so lessons stay smooth */
  let soft = false; try { const glc = renderer.getContext(); const ext = glc.getExtension('WEBGL_debug_renderer_info'); const rn = String(ext ? glc.getParameter(ext.UNMASKED_RENDERER_WEBGL) : glc.getParameter(glc.RENDERER)); soft = /swiftshader|llvmpipe|software|basic render/i.test(rn); } catch (e) {}
  if (opts.quality === 'high') soft = false;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#dfe8ee'); scene.fog = new THREE.Fog('#dfe8ee', 60, 120);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.5;

  const camera = new THREE.PerspectiveCamera(36, 16 / 9, 0.05, 300);
  const controls = new OrbitControls(camera, cv);
  controls.enableDamping = !RM; controls.dampingFactor = 0.09; controls.zoomToCursor = true;
  controls.minDistance = 2.5; controls.maxDistance = 70; controls.maxPolarAngle = 1.45;
  controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
  controls.screenSpacePanning = true; controls.rotateSpeed = 0.7;

  /* ---------- light ---------- */
  const hemi = new THREE.HemisphereLight('#ffffff', '#9aa9b4', 0.55); scene.add(hemi);
  const sun = new THREE.DirectionalLight('#ffffff', 1.2); sun.position.set(-10, 26, 16); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 16, bottom: -16, near: 1, far: 80 }); sun.shadow.bias = -0.0005; sun.shadow.radius = 3; scene.add(sun);

  /* ---------- materials and shape helpers ---------- */
  const std = (color, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.55 }, o));
  const M = {
    pcb: std('#0e7c8a', { roughness: 0.42, metalness: 0.1 }), black: std('#16191d', { roughness: 0.5 }), chip: std('#1d2126', { roughness: 0.35, metalness: 0.2 }),
    silver: std('#c9ced3', { roughness: 0.25, metalness: 0.9 }), gold: std('#d8b04a', { roughness: 0.3, metalness: 1 }), leg: std('#c0c7ce', { roughness: 0.28, metalness: 0.9 }),
    resBody: std('#d9c49a', { roughness: 0.6 }), lamp: std('#2a3c4c', { roughness: 0.4, metalness: 0.5 }), laptop: std('#9aa3ad', { roughness: 0.35, metalness: 0.7 }),
    meter: std('#f2b705'), copper: new THREE.MeshStandardMaterial({ color: '#d98a3a', metalness: 0.9, roughness: 0.3, transparent: true, opacity: 0.85 })
  };
  const sh = o => { o.castShadow = true; o.receiveShadow = true; return o; };
  const box = (w, h, d, m, r = 0.05) => sh(new THREE.Mesh(r ? new RoundedBoxGeometry(w, h, d, 2, r) : new THREE.BoxGeometry(w, h, d), m));
  const cyl = (rt, rb, h, m, seg = 18) => sh(new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m));
  function rod(a, b, r, m, seg = 10) { const d = new THREE.Vector3().subVectors(b, a); const c = cyl(r, r, d.length(), m, seg); c.position.copy(a).addScaledVector(d, 0.5); c.quaternion.setFromUnitVectors(V3(0, 1, 0), d.clone().normalize()); return c; }
  function glowTex() { if (glowTex.t) return glowTex.t; glowTex.t = canvasTex(128, 128, (g, w) => { const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w); }); return glowTex.t; }

  /* ---------- bench and anti-static mat ---------- */
  const bench = box(64, 1.2, 34, std('#c9a77c', { roughness: 0.75 }), 0.3); bench.position.set(-1, -0.6, 1); scene.add(bench);
  const matTex = canvasTex(1024, 640, (g, w, h) => { g.fillStyle = '#1f5f73'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(255,255,255,0.10)'; g.lineWidth = 2; for (let x = 0; x < w; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } for (let y = 0; y < h; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } g.fillStyle = 'rgba(255,255,255,0.35)'; g.font = 'bold 26px system-ui,sans-serif'; g.fillText('ESD SAFE WORK AREA', 26, h - 24); });
  const mat = new THREE.Mesh(new THREE.BoxGeometry(46, 0.08, 24), std(null, { map: matTex, roughness: 0.9, color: '#ffffff' })); mat.position.set(-1.5, 0.04, 1); mat.receiveShadow = true; scene.add(mat);
  const Y0 = 0.08;

  /* =====================================================================
     THE BOARD: Uno layout on a 2.54 mm (0.4 unit) grid
     ===================================================================== */
  const BX = -7, BZ = 0.5, BW = 10.8, BD = 8.4, PCB_T = 0.18;
  const boardG = new THREE.Group(); scene.add(boardG);
  const pcb = box(BW, PCB_T, BD, M.pcb, 0.14); pcb.position.set(BX, Y0 + PCB_T / 2, BZ); boardG.add(pcb);
  const PY = Y0 + PCB_T;                     /* top of the board */
  const HDR_H = 0.85, ZT = BZ - BD / 2 + 0.45, ZB = BZ + BD / 2 - 0.45; /* header rows */
  /* pin x positions, like a real Uno: digital header along the back, power and analogue along the front */
  const PINX = {}; const dx0 = -2.6;
  for (let n = 0; n <= 7; n++) PINX['D' + n] = dx0 - n * 0.4;
  const dx8 = dx0 - 7 * 0.4 - 0.64; ['D8', 'D9', 'D10', 'D11', 'D12', 'D13', 'GNDT', 'AREF', 'SDA', 'SCL'].forEach((k, i) => PINX[k] = dx8 - i * 0.4);
  ['NC', 'IOREF', 'RESET', '3V3', '5V', 'GND', 'GND2', 'VIN'].forEach((k, i) => PINX[k] = -10.0 + i * 0.4);
  ['A0', 'A1', 'A2', 'A3', 'A4', 'A5'].forEach((k, i) => PINX[k] = -6.4 + i * 0.4);
  const TOPROW = ['D0', 'D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7', 'D8', 'D9', 'D10', 'D11', 'D12', 'D13', 'GNDT', 'AREF', 'SDA', 'SCL'];
  const BOTROW = ['NC', 'IOREF', 'RESET', '3V3', '5V', 'GND', 'GND2', 'VIN', 'A0', 'A1', 'A2', 'A3', 'A4', 'A5'];
  const PIN = {}; /* world position of the top of each header socket */
  TOPROW.forEach(k => PIN[k] = V3(PINX[k], PY + HDR_H, ZT)); BOTROW.forEach(k => PIN[k] = V3(PINX[k], PY + HDR_H, ZB));
  function header(keys, z) { const xs = keys.map(k => PINX[k]); const x0 = Math.min(...xs) - 0.2, x1 = Math.max(...xs) + 0.2; const h = box(x1 - x0, HDR_H, 0.42, M.black, 0.03); h.position.set((x0 + x1) / 2, PY + HDR_H / 2, z); boardG.add(h);
    keys.forEach(k => { const hole = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.02, 0.16), std('#050607', { roughness: 1 })); hole.position.set(PINX[k], PY + HDR_H + 0.005, z); hole.userData.pin = k; boardG.add(hole); pickables.push(hole); }); }
  const pickables = [];
  header(['D0', 'D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7'], ZT); header(['D8', 'D9', 'D10', 'D11', 'D12', 'D13', 'GNDT', 'AREF', 'SDA', 'SCL'], ZT);
  header(['NC', 'IOREF', 'RESET', '3V3', '5V', 'GND', 'GND2', 'VIN'], ZB); header(['A0', 'A1', 'A2', 'A3', 'A4', 'A5'], ZB);
  /* main chip (DIP-28), crystal, USB socket, power jack, reset button, ICSP, regulator, capacitors, ON / L / TX / RX lights */
  const chip = box(4.2, 0.36, 1.1, M.chip, 0.04); chip.position.set(-4.6, PY + 0.36, BZ + 2.0); boardG.add(chip);
  for (let i = 0; i < 14; i++) for (const s of [-1, 1]) { const l = box(0.1, 0.22, 0.14, M.leg, 0); l.position.set(-4.6 - 2.6 + 0.2 + i * 0.4, PY + 0.12, BZ + 2.0 + s * 0.62); boardG.add(l); }
  const chipTex = canvasTex(1024, 256, () => {});
  const chipTop = new THREE.Mesh(new THREE.PlaneGeometry(4.0, 1.0), std(null, { map: chipTex, transparent: true, roughness: 0.4, color: '#ffffff' })); chipTop.rotation.x = -Math.PI / 2; chipTop.position.set(-4.6, PY + 0.545, BZ + 2.0); boardG.add(chipTop);
  const usb = box(2.0, 1.25, 1.55, M.silver, 0.05); usb.position.set(BX - BW / 2 + 0.6, PY + 0.62, BZ - 2.1); boardG.add(usb);
  const usbHole = box(0.25, 0.75, 1.1, M.black, 0.02); usbHole.position.set(BX - BW / 2 - 0.36, PY + 0.62, BZ - 2.1); boardG.add(usbHole);
  const jack = box(1.8, 1.3, 1.1, M.black, 0.1); jack.position.set(BX - BW / 2 + 0.5, PY + 0.65, BZ + 2.9); boardG.add(jack);
  const xtal = box(1.1, 0.4, 0.42, M.silver, 0.18); xtal.position.set(-6.0, PY + 0.2, BZ + 0.6); boardG.add(xtal);
  const rstBase = box(0.7, 0.3, 0.7, M.silver, 0.05); rstBase.position.set(BX - BW / 2 + 1.0, PY + 0.15, BZ - 3.5); boardG.add(rstBase);
  const rstCap = cyl(0.21, 0.21, 0.2, std('#b91c1c', { roughness: 0.4 }), 16); rstCap.position.set(BX - BW / 2 + 1.0, PY + 0.4, BZ - 3.5); boardG.add(rstCap);
  const icsp = box(0.85, 0.6, 0.6, M.black, 0.03); icsp.position.set(BX + BW / 2 - 0.55, PY + 0.3, BZ + 0.3); boardG.add(icsp);
  for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) { const pn = cyl(0.045, 0.045, 0.55, M.gold, 6); pn.position.set(BX + BW / 2 - 0.75 + i * 0.4, PY + 0.7, BZ - 0.1 + j * 0.4); boardG.add(pn); }
  const reg = box(0.9, 0.4, 0.7, M.chip, 0.03); reg.position.set(BX - BW / 2 + 2.0, PY + 0.2, BZ + 3.3); boardG.add(reg);
  for (const [x, z] of [[BX - 2.3, BZ + 3.1], [BX - 1.6, BZ + 3.1]]) { const c = cyl(0.28, 0.28, 0.7, std('#334155', { roughness: 0.35, metalness: 0.4 }), 18); c.position.set(x, PY + 0.35, z); boardG.add(c); const ct = cyl(0.285, 0.285, 0.02, M.silver, 18); ct.position.set(x, PY + 0.71, z); boardG.add(ct); }
  function smd(color, x, z, on) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.14), std(color, { emissive: color, emissiveIntensity: on })); m.position.set(x, PY + 0.06, z); boardG.add(m); return m; }
  const pwrLed = smd('#20e070', BX - 0.6, BZ - 2.3, 2.2); const lLed = smd('#f59e0b', BX - 0.6, BZ - 2.8, 0.15); smd('#f59e0b', BX - 1.2, BZ - 2.3, 0.1); smd('#f59e0b', BX - 1.2, BZ - 2.8, 0.1);
  /* silkscreen: big printed labels next to every header pin */
  const SW = BIGTEX ? 2560 : 2048, SH = Math.round(SW * BD / BW);
  const silkTex = canvasTex(SW, SH, () => {});
  const silk = new THREE.Mesh(new THREE.PlaneGeometry(BW, BD), std(null, { map: silkTex, transparent: true, roughness: 0.6, color: '#ffffff' })); silk.rotation.x = -Math.PI / 2; silk.position.set(BX, PY + 0.002, BZ); boardG.add(silk);
  const sx = x => (x - (BX - BW / 2)) / BW * SW, sz = z => (z - (BZ - BD / 2)) / BD * SH, PXU = SW / BW;
  const PRETTY = { GNDT: 'GND', GND2: 'GND', NC: '', '3V3': '3.3V', D0: 'RX0', D1: 'TX1' };
  function drawSilk(name, vcc, chipName, pwm) {
    redraw(silkTex, (g) => {
      const W1 = 'rgba(255,255,255,0.96)', HOT = '#fde68a';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      const lab = (k, z, dir) => { let t = PRETTY[k] !== undefined ? PRETTY[k] : k.replace(/^D/, ''); const n = +k.slice(1); if (/^D\d+$/.test(k) && (pwm || []).includes(n)) t = '~' + t;
        const used = ['D2', 'D9', 'D10', 'D11', 'A0', vcc === 5 ? '5V' : '3V3', 'GND'].includes(k); g.fillStyle = used ? HOT : W1;
        g.save(); g.translate(sx(PINX[k]), sz(z) + dir * 0.58 * PXU); g.rotate(-Math.PI / 2); g.font = `800 ${Math.round(0.24 * PXU)}px system-ui,Segoe UI,Arial,sans-serif`; g.fillText(t, 0, 0); g.restore(); };
      TOPROW.forEach(k => lab(k, ZT, 1)); BOTROW.forEach(k => lab(k, ZB, -1));
      g.font = `800 ${Math.round(0.22 * PXU)}px system-ui,sans-serif`; g.fillStyle = W1;
      g.fillText('DIGITAL (PWM ~)', sx(PINX.D9), sz(ZT) + 1.15 * PXU); g.fillText('POWER', sx(PINX['5V']), sz(ZB) - 1.2 * PXU); g.fillText('ANALOG IN', sx(PINX.A2 + 0.2), sz(ZB) - 1.2 * PXU);
      g.textAlign = 'left'; g.font = `900 ${Math.round(0.62 * PXU)}px system-ui,Segoe UI,Arial,sans-serif`; g.fillText('ARDUINO', sx(BX - 2.2), sz(BZ - 0.3));
      g.font = `700 ${Math.round(0.34 * PXU)}px system-ui,sans-serif`; g.fillStyle = 'rgba(255,255,255,0.85)'; g.fillText(name, sx(BX - 2.15), sz(BZ + 0.3));
      rr(g, sx(BX - 2.15), sz(BZ + 0.62), 1.9 * PXU, 0.5 * PXU, 0.12 * PXU); g.fillStyle = vcc === 5 ? '#f59e0b' : '#38bdf8'; g.fill();
      g.fillStyle = '#0b1220'; g.font = `900 ${Math.round(0.3 * PXU)}px system-ui,sans-serif`; g.fillText((vcc === 5 ? '5 V' : '3.3 V') + ' logic', sx(BX - 2.0), sz(BZ + 0.88));
      g.fillStyle = W1; g.font = `800 ${Math.round(0.2 * PXU)}px system-ui,sans-serif`;
      g.fillText('ON', sx(BX - 0.3), sz(BZ - 2.3)); g.fillText('L', sx(BX - 0.3), sz(BZ - 2.8)); g.fillText('TX', sx(BX - 1.8), sz(BZ - 2.3)); g.fillText('RX', sx(BX - 1.8), sz(BZ - 2.8));
      g.fillText('RESET', sx(BX - BW / 2 + 0.55), sz(BZ - 2.9)); g.fillText('ICSP', sx(BX + BW / 2 - 1.15), sz(BZ + 1.15)); g.fillText('USB', sx(BX - BW / 2 + 0.2), sz(BZ - 1.0)); g.fillText('POWER IN', sx(BX - BW / 2 + 0.1), sz(BZ + 3.75));
    });
    redraw(chipTex, (g, w, h) => { g.fillStyle = '#e2e8f0'; g.textAlign = 'center'; g.font = '800 92px ui-monospace,Consolas,monospace'; g.fillText(chipName || 'MCU', w / 2, 120); g.font = '600 46px system-ui,sans-serif'; g.fillStyle = '#94a3b8'; g.fillText('microcontroller · the brain', w / 2, 200); g.beginPath(); g.arc(46, h / 2, 18, 0, Math.PI * 2); g.fillStyle = '#475569'; g.fill(); });
  }

  /* =====================================================================
     THE BREADBOARD: 30 columns, rows a to j, two rails each side
     ===================================================================== */
  const P = 0.4, BBX0 = 1.0, BBZ = 0.5, BB_T = 0.9;
  const BBW = 13.2, BBD = 7.4, BBXC = BBX0 + 14 * 0.4 + 0.2;
  const ROWZ = { a: BBZ + 2.6, b: BBZ + 2.2, c: BBZ + 1.8, d: BBZ + 1.4, e: BBZ + 1.0, f: BBZ - 1.0, g: BBZ - 1.4, h: BBZ - 1.8, i: BBZ - 2.2, j: BBZ - 2.6 };
  const RAILZ = { nm: BBZ + 3.25, np: BBZ + 3.6, fm: BBZ - 3.25, fp: BBZ - 3.6 }; /* near minus, near plus, far minus, far plus */
  const colX = c => BBX0 + (c - 1) * P;
  const bbBody = box(BBW, BB_T, BBD + 0.4, std('#e6e7e2', { roughness: 0.85 }), 0.1); bbBody.position.set(BBXC, Y0 + BB_T / 2, BBZ); scene.add(bbBody);
  const BBY = Y0 + BB_T; /* top surface */
  const hole = (c, r) => V3(colX(c), BBY, ROWZ[r]);
  const railHole = (c, rail) => V3(colX(c), BBY, RAILZ[rail]);
  const TW = BIGTEX ? 4096 : 2048, TH = Math.round(TW * (BBD + 0.4) / BBW);
  const tx = x => (x - (BBXC - BBW / 2)) / BBW * TW, tz = z => (z - (BBZ - (BBD + 0.4) / 2)) / (BBD + 0.4) * TH, TPU = TW / BBW;
  const bbTex = canvasTex(TW, TH, (g, w, h) => {
    g.fillStyle = '#e6e7e2'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#cfd2cb'; g.fillRect(0, tz(BBZ - 0.35), w, 0.7 * TPU); /* centre channel */
    const hs = 0.16 * TPU;
    const dot = (x, z) => { g.fillStyle = '#3f464d'; g.fillRect(tx(x) - hs / 2, tz(z) - hs / 2, hs, hs); };
    for (let c = 1; c <= 30; c++) { for (const r in ROWZ) dot(colX(c), ROWZ[r]); if (c % 6 !== 0) for (const k in RAILZ) dot(colX(c), RAILZ[k]); }
    g.lineWidth = 0.05 * TPU;
    const line = (z, col) => { g.strokeStyle = col; g.beginPath(); g.moveTo(tx(BBX0 - 0.3), tz(z)); g.lineTo(tx(colX(30) + 0.3), tz(z)); g.stroke(); };
    line(RAILZ.nm - 0.2, '#2f6fdb'); line(RAILZ.np + 0.2, '#d13b3b'); line(RAILZ.fm + 0.2, '#2f6fdb'); line(RAILZ.fp - 0.2, '#d13b3b');
    g.font = `900 ${Math.round(0.36 * TPU)}px system-ui,Arial,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const [z, t, col] of [[RAILZ.nm, '−', '#2f6fdb'], [RAILZ.np, '+', '#d13b3b'], [RAILZ.fm, '−', '#2f6fdb'], [RAILZ.fp, '+', '#d13b3b']]) { g.fillStyle = col; g.fillText(t, tx(BBX0 - 0.55), tz(z)); g.fillText(t, tx(colX(30) + 0.5), tz(z)); }
    g.fillStyle = '#5b636b'; g.font = `800 ${Math.round(0.24 * TPU)}px system-ui,Arial,sans-serif`;
    for (const r in ROWZ) { g.fillText(r, tx(BBX0 - 0.55), tz(ROWZ[r])); g.fillText(r, tx(colX(30) + 0.5), tz(ROWZ[r])); }
    for (let c = 1; c <= 30; c++) { g.fillStyle = [3, 4, 9, 10, 15, 16, 20, 22, 26, 28].includes(c) ? '#0f172a' : '#7b838b'; g.font = `${[3, 9, 15, 20, 22, 26, 28].includes(c) ? 900 : 700} ${Math.round(0.2 * TPU)}px system-ui,Arial,sans-serif`;
      g.fillText(String(c), tx(colX(c)), tz(ROWZ.e + 0.45)); g.fillText(String(c), tx(colX(c)), tz(ROWZ.f - 0.45)); }
  });
  const bbTop = new THREE.Mesh(new THREE.PlaneGeometry(BBW, BBD + 0.4), std(null, { map: bbTex, roughness: 0.85, color: '#ffffff' })); bbTop.rotation.x = -Math.PI / 2; bbTop.position.set(BBXC, BBY + 0.003, BBZ); bbTop.receiveShadow = true; scene.add(bbTop);

  /* the hidden metal strips under the holes (X-ray view shows them) */
  const xray = new THREE.Group(); xray.visible = false; scene.add(xray);
  const stripMat = new THREE.MeshBasicMaterial({ color: '#d98a3a', transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false });
  for (let c = 1; c <= 30; c++) for (const [r0, r1] of [['a', 'e'], ['f', 'j']]) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.02, Math.abs(ROWZ[r0] - ROWZ[r1]) + 0.25), stripMat); s.position.set(colX(c), BBY + 0.012, (ROWZ[r0] + ROWZ[r1]) / 2); xray.add(s); }
  for (const k in RAILZ) { const s = new THREE.Mesh(new THREE.BoxGeometry(colX(30) - colX(1) + 0.25, 0.02, 0.2), new THREE.MeshBasicMaterial({ color: k.endsWith('p') ? '#ef4444' : '#3b82f6', transparent: true, opacity: 0.5, depthWrite: false, toneMapped: false })); s.position.set((colX(1) + colX(30)) / 2, BBY + 0.012, RAILZ[k]); xray.add(s); }

  /* =====================================================================
     NETS: every connection, so tapping one part lights up the whole path
     ===================================================================== */
  const NETS = {}; const hlGroup = new THREE.Group(); scene.add(hlGroup);
  function net(id, color) { NETS[id] = NETS[id] || { id, color, items: [], parts: [] }; return NETS[id]; }
  function hl(id, geo, matrix) { const n = NETS[id]; const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: n.color, transparent: true, opacity: 0.8, depthTest: false, depthWrite: false, toneMapped: false })); m.matrixAutoUpdate = false; m.matrix.copy(matrix); m.renderOrder = 20; m.visible = false; hlGroup.add(m); n.items.push(m); }
  function hlMesh(id, mesh) { mesh.updateMatrixWorld(true); hl(id, mesh.geometry, mesh.matrixWorld); }
  function hlStrip(id, c, half) { const [r0, r1] = half === 'top' ? ['f', 'j'] : ['a', 'e']; const g = new THREE.BoxGeometry(0.24, 0.05, Math.abs(ROWZ[r0] - ROWZ[r1]) + 0.3); const m4 = new THREE.Matrix4().makeTranslation(colX(c), BBY + 0.03, (ROWZ[r0] + ROWZ[r1]) / 2); hl(id, g, m4); }
  function hlRail(id, rail, c0 = 1, c1 = 30) { const g = new THREE.BoxGeometry(colX(c1) - colX(c0) + 0.3, 0.05, 0.24); hl(id, g, new THREE.Matrix4().makeTranslation((colX(c0) + colX(c1)) / 2, BBY + 0.03, RAILZ[rail])); }
  function hlPin(id, k) { const g = new THREE.BoxGeometry(0.34, HDR_H + 0.1, 0.38); hl(id, g, new THREE.Matrix4().makeTranslation(PINX[k], PY + HDR_H / 2, TOPROW.includes(k) ? ZT : ZB)); }

  /* ---------- jumper wires: lift straight up, arc over, drop straight into the hole ---------- */
  const wires = {};
  function jumper(key, netId, a, b, color, lift = 1.6, r = 0.075) {
    const h = Math.max(a.y, b.y) + lift + a.distanceTo(b) * 0.08;
    const curve = new THREE.CubicBezierCurve3(a.clone().add(V3(0, 0.35, 0)), V3(a.x, h, a.z), V3(b.x, h, b.z), b.clone().add(V3(0, 0.35, 0)));
    const pts = [a.clone().add(V3(0, -0.1, 0)), ...curve.getPoints(64), b.clone().add(V3(0, -0.1, 0))];
    const path = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    const mat = std(color, { roughness: 0.45, emissive: color, emissiveIntensity: 0 });
    const grp = new THREE.Group(); scene.add(grp);
    const tube = sh(new THREE.Mesh(new THREE.TubeGeometry(path, 160, r, 10, false), mat)); tube.userData.net = netId; tube.userData.wire = key; grp.add(tube); pickables.push(tube);
    /* plastic sleeves and metal pins at both ends, so you can see exactly which hole they go in */
    for (const p of [a, b]) { const sleeve = cyl(r * 1.45, r * 1.45, 0.42, std('#1f2937', { roughness: 0.5 }), 12); sleeve.position.copy(p).add(V3(0, 0.36, 0)); sleeve.userData.net = netId; grp.add(sleeve); pickables.push(sleeve); const pin = cyl(0.028, 0.028, 0.3, M.leg, 6); pin.position.copy(p).add(V3(0, 0.03, 0)); grp.add(pin); }
    hlMesh(netId, tube); NETS[netId].items[NETS[netId].items.length - 1].userData.owner = grp;
    const dots = []; const dm = new THREE.SpriteMaterial({ map: glowTex(), color: '#fff3c4', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    for (let i = 0; i < 6; i++) { const s = new THREE.Sprite(dm); s.scale.set(0.42, 0.42, 1); s.visible = false; scene.add(s); dots.push(s); }
    wires[key] = { curve: path, tube, grp, mat, dots, on: false, until: 0, speed: 0.3, phase: Math.random(), net: netId };
    return wires[key];
  }
  /* ---------- legs: a part's metal lead going down into a hole ---------- */
  function leg(netId, top, holePos, kink) { const pts = kink ? [top, V3(top.x, (top.y + holePos.y) / 2 + 0.15, top.z), V3(holePos.x, (top.y + holePos.y) / 2 - 0.05, holePos.z), holePos.clone().add(V3(0, -0.15, 0))] : [top, holePos.clone().add(V3(0, -0.15, 0))];
    const c = new THREE.CatmullRomCurve3(pts, false, 'centripetal'); const m = sh(new THREE.Mesh(new THREE.TubeGeometry(c, 24, 0.035, 8, false), M.leg)); m.userData.net = netId; scene.add(m); pickables.push(m);
    const fat = new THREE.Mesh(new THREE.TubeGeometry(c, 24, 0.09, 8, false)); hl(netId, fat.geometry, new THREE.Matrix4()); return m; }
  function resistor(netA, netB, pa, pb, bands, partId) {
    const g = new THREE.Group(); const mid = pa.clone().add(pb).multiplyScalar(0.5).add(V3(0, 0.55, 0)); g.position.copy(mid);
    const dir = new THREE.Vector3().subVectors(pb, pa); dir.y = 0; const len = dir.length(); g.rotation.y = -Math.atan2(dir.z, dir.x);
    const body = sh(new THREE.Mesh(new THREE.CapsuleGeometry(0.16, Math.min(0.8, len * 0.5), 6, 14), M.resBody)); body.rotation.z = Math.PI / 2; body.userData.part = partId; g.add(body);
    bands.forEach((c, i) => { const bnd = new THREE.Mesh(new THREE.CylinderGeometry(0.168, 0.168, 0.06, 14), std(c)); bnd.rotation.z = Math.PI / 2; bnd.position.x = -0.26 + i * 0.15 + (i === 3 ? 0.07 : 0); g.add(bnd); });
    scene.add(g); pickables.push(body);
    const half = Math.min(0.8, len * 0.5) / 2 + 0.16; const ea = mid.clone().add(dir.clone().normalize().multiplyScalar(-half)), eb = mid.clone().add(dir.clone().normalize().multiplyScalar(half));
    leg(netA, ea, pa, true); leg(netB, eb, pb, true);
    NETS[netA].parts.push(partId); NETS[netB].parts.push(partId);
    return { g, body };
  }

  /* ---------- the nets and their colours ---------- */
  net('5V', '#ef4444'); net('GND', '#60a5fa'); net('D2', '#3b82f6'); net('A0', '#f59e0b');
  net('D9', '#ff4d4d'); net('D10', '#facc15'); net('D11', '#22c55e'); net('K9', '#fda4af'); net('K10', '#fde68a'); net('K11', '#86efac');

  /* power rails: board 5V to the near + rail, board GND to the near − rail, and a GND link to the far − rail */
  jumper('v5', '5V', PIN['5V'], railHole(1, 'np'), '#dc2626', 1.4); jumper('v33', '5V', PIN['3V3'], railHole(1, 'np'), '#dc2626', 1.5); wires.v33.grp.visible = false; jumper('gnd', 'GND', PIN.GND, railHole(2, 'nm'), '#111827', 1.2);
  jumper('gndLink', 'GND', railHole(30, 'nm'), railHole(30, 'fm'), '#111827', 1.0);
  hlPin('5V', '5V'); hlPin('5V', '3V3'); NETS['5V'].items[NETS['5V'].items.length - 1].userData.v33 = true; NETS['5V'].items[NETS['5V'].items.length - 2].userData.v5 = true; hlPin('GND', 'GND'); hlRail('5V', 'np'); hlRail('GND', 'nm'); hlRail('GND', 'fm');

  /* ---------- three LED circuits: Dn → wire → column (row h) → LED + leg (row f) ; LED − leg → 220 Ω → GND rail ---------- */
  const LEDCOL = { 9: '#ff3b3b', 10: '#ffb300', 11: '#22e06b' }, LEDNAME = { 9: 'red', 10: 'yellow', 11: 'green' }, WCOL = { 9: '#e53935', 10: '#f2b705', 11: '#43a047', 2: '#1e88e5', A0: '#fb8c00' };
  const leds = {}, LEDCOLS = { 9: 3, 10: 9, 11: 15 };
  [9, 10, 11].forEach(p => {
    const cA = LEDCOLS[p], cK = cA + 1, D = 'D' + p, K = 'K' + p;
    jumper(p, D, PIN[D], hole(cA, 'h'), WCOL[p], 2.2 + (p - 9) * 0.35);
    hlPin(D, D); hlStrip(D, cA, 'top'); hlStrip(K, cK, 'top');
    const col = new THREE.Color(LEDCOL[p]);
    const domeMat = new THREE.MeshPhysicalMaterial({ color: col.clone().multiplyScalar(0.55), emissive: col, emissiveIntensity: 0, roughness: 0.18, transparent: true, opacity: 0.93, clearcoat: 1 });
    const g = new THREE.Group(); const cx = (colX(cA) + colX(cK)) / 2; g.position.set(cx, BBY + 1.0, ROWZ.f); scene.add(g);
    const body = cyl(0.42, 0.42, 0.62, domeMat, 32); body.position.y = 0.32; g.add(body);
    const cap = sh(new THREE.Mesh(new THREE.SphereGeometry(0.42, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), domeMat)); cap.position.y = 0.63; g.add(cap);
    /* the rim has a flat edge on the minus side, like a real LED */
    const rim = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.1, 32, 1, false, Math.PI * 0.15, Math.PI * 1.7), domeMat)); rim.rotation.y = Math.PI / 2; g.add(rim);
    [body, cap, rim].forEach(o => { o.userData.part = 'led' + p; pickables.push(o); });
    const light = new THREE.PointLight(col, 0, 9, 2); light.position.y = 0.9; g.add(light);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: col, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })); halo.scale.set(2.8, 2.8, 1); halo.position.y = 0.6; g.add(halo);
    /* legs: the + leg (anode) is longer and bent, the − leg (cathode) is short and straight */
    leg(D, V3(colX(cA) + 0.0, BBY + 0.95, ROWZ.f), hole(cA, 'f'), true); leg(K, V3(colX(cK), BBY + 0.95, ROWZ.f), hole(cK, 'f'), false);
    NETS[D].parts.push('led' + p); NETS[K].parts.push('led' + p);
    resistor(K, 'GND', hole(cK, 'h'), railHole(cK, 'fm'), ['#d32f2f', '#d32f2f', '#6d4c41', '#c9a227'], 'r' + p);
    leds[p] = { g, domeMat, light, halo, col, level: 0, target: 0, cA, cK };
  });
  /* GND rail highlight already covers the far − rail */

  /* ---------- push button on D2: 5V → button → D2 node → 10 kΩ → GND (pull-down) ---------- */
  const BTN_L = 20, BTN_R = 22;
  jumper('j5b', '5V', railHole(BTN_L, 'np'), hole(BTN_L, 'a'), '#dc2626', 0.7, 0.06);
  jumper(2, 'D2', PIN.D2, hole(BTN_R, 'e'), WCOL[2], 2.8);
  hlStrip('5V', BTN_L, 'bottom'); hlStrip('D2', BTN_R, 'bottom'); hlPin('D2', 'D2');
  const btnG = new THREE.Group(); btnG.position.set((colX(BTN_L) + colX(BTN_R)) / 2, BBY, ROWZ.d); scene.add(btnG);
  const btnBase = box(1.25, 0.5, 1.0, M.black, 0.06); btnBase.position.y = 0.55; btnG.add(btnBase);
  const btnRing = cyl(0.42, 0.42, 0.06, M.silver, 24); btnRing.position.y = 0.82; btnG.add(btnRing);
  const capMat = std('#2563eb', { roughness: 0.35, emissive: '#2563eb', emissiveIntensity: 0 });
  const btnCap = cyl(0.34, 0.38, 0.42, capMat, 28); btnCap.position.y = 1.02; btnG.add(btnCap);
  [btnBase, btnCap].forEach(o => { o.userData.part = 'button'; o.userData.hit = 'button'; pickables.push(o); });
  leg('5V', V3(colX(BTN_L), BBY + 0.32, ROWZ.d), hole(BTN_L, 'd'), false); leg('D2', V3(colX(BTN_R), BBY + 0.32, ROWZ.d), hole(BTN_R, 'd'), false);
  NETS['5V'].parts.push('button'); NETS.D2.parts.push('button');
  resistor('D2', 'GND', hole(BTN_R, 'c'), railHole(BTN_R, 'nm'), ['#6d4c41', '#111111', '#ef6c00', '#c9a227'], 'rpd');

  /* ---------- light sensor on A0: 5V → LDR → A0 node → 10 kΩ → GND (the same shape as the button) ---------- */
  const LDR_L = 26, LDR_R = 28;
  jumper('j5l', '5V', railHole(LDR_L, 'np'), hole(LDR_L, 'a'), '#dc2626', 0.7, 0.06);
  jumper('A0', 'A0', PIN.A0, hole(LDR_R, 'e'), WCOL.A0, 2.4);
  hlStrip('5V', LDR_L, 'bottom'); hlStrip('A0', LDR_R, 'bottom'); hlPin('A0', 'A0');
  const ldrTex = canvasTex(256, 256, (g, w) => { g.fillStyle = '#e8d9b5'; g.beginPath(); g.arc(w / 2, w / 2, w / 2 - 4, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#b4342b'; g.lineWidth = 14; g.beginPath(); for (let i = 0; i < 7; i++) { const y = 52 + i * 25; g.moveTo(48, y); g.lineTo(208, y); if (i < 6) g.lineTo(i % 2 ? 48 : 208, y + 25); } g.stroke(); });
  const ldrG = new THREE.Group(); ldrG.position.set((colX(LDR_L) + colX(LDR_R)) / 2, BBY + 1.0, ROWZ.d); scene.add(ldrG);
  const ldrHead = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.22, 32), [std('#e8d9b5'), std(null, { map: ldrTex, roughness: 0.4, color: '#ffffff' }), std('#e8d9b5')])); ldrHead.userData.part = 'ldr'; ldrHead.userData.hit = 'ldr'; ldrG.add(ldrHead); pickables.push(ldrHead);
  leg('5V', V3(colX(LDR_L) + 0.25, BBY + 0.9, ROWZ.d), hole(LDR_L, 'd'), true); leg('A0', V3(colX(LDR_R) - 0.25, BBY + 0.9, ROWZ.d), hole(LDR_R, 'd'), true);
  NETS['5V'].parts.push('ldr'); NETS.A0.parts.push('ldr');
  resistor('A0', 'GND', hole(LDR_R, 'c'), railHole(LDR_R, 'nm'), ['#6d4c41', '#111111', '#ef6c00', '#c9a227'], 'rldr');

  /* ---------- desk lamp over the light sensor ---------- */
  const LB = V3(16.5, Y0, 7.2), LT = V3(16.5, Y0 + 8.4, 7.2), LH = V3(ldrG.position.x + 0.2, Y0 + 7.2, ldrG.position.z + 0.3);
  const lampBase = cyl(1.4, 1.6, 0.4, M.lamp, 32); lampBase.position.copy(LB).add(V3(0, 0.2, 0)); scene.add(lampBase);
  scene.add(rod(LB.clone().add(V3(0, 0.3, 0)), LT, 0.16, M.lamp)); scene.add(rod(LT, LH.clone().add(V3(0, 0.6, 0)), 0.13, M.lamp));
  const joint = sh(new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 10), M.lamp)); joint.position.copy(LT); scene.add(joint);
  const head = sh(new THREE.Mesh(new THREE.ConeGeometry(1.25, 1.5, 32, 1, true), std('#334a5e', { side: THREE.DoubleSide, roughness: 0.35, metalness: 0.55 }))); head.position.copy(LH); head.userData.hit = 'lamp'; scene.add(head);
  const bulbMat = std('#fff8e1', { emissive: '#ffe9a8', emissiveIntensity: 2 });
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.45, 20, 12), bulbMat); bulb.position.copy(LH).add(V3(0, -0.6, 0)); bulb.userData.hit = 'lamp'; scene.add(bulb);
  [head, bulb].forEach(o => pickables.push(o));
  const spot = new THREE.SpotLight('#fff1c9', 0, 24, 0.6, 0.6, 1.4); spot.position.copy(bulb.position); spot.target.position.copy(ldrG.position); spot.castShadow = true; spot.shadow.mapSize.set(512, 512); scene.add(spot, spot.target);

  /* ---------- multimeter with probes on the A0 node and GND ---------- */
  const dmmG = new THREE.Group(); dmmG.position.set(18.5, Y0, -2.5); dmmG.rotation.y = -0.4; scene.add(dmmG);
  const dmmBody = box(3.6, 0.75, 5.8, M.meter, 0.3); dmmBody.position.y = 0.38; dmmG.add(dmmBody);
  const dmmTex = canvasTex(1024, 512, () => {});
  const dmmLcd = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 1.45), new THREE.MeshBasicMaterial({ map: dmmTex, toneMapped: false })); dmmLcd.rotation.x = -Math.PI / 2; dmmLcd.position.set(0, 0.77, -1.5); dmmG.add(dmmLcd);
  const dial = cyl(0.85, 0.85, 0.2, M.black, 32); dial.position.set(0, 0.85, 0.8); dmmG.add(dial);
  dmmG.updateMatrixWorld(true);
  const jackR = V3(0.6, 0.8, 2.3).applyMatrix4(dmmG.matrixWorld), jackK = V3(-0.6, 0.8, 2.3).applyMatrix4(dmmG.matrixWorld);
  function probe(from, to, color) { const tip = to.clone().add(V3(0, 0.05, 0)); const c = new THREE.CubicBezierCurve3(from, from.clone().add(V3(0, 2.5, 2)), tip.clone().add(V3(0, 3, 1.5)), tip.clone().add(V3(0, 1.2, 0)));
    scene.add(sh(new THREE.Mesh(new THREE.TubeGeometry(c, 60, 0.06, 8, false), std(color)))); const handle = cyl(0.12, 0.09, 1.0, std(color), 12); handle.position.copy(tip).add(V3(0, 0.75, 0)); scene.add(handle); const tp = cyl(0.03, 0.01, 0.3, M.silver, 6); tp.position.copy(tip).add(V3(0, 0.12, 0)); scene.add(tp); }
  probe(jackR, hole(LDR_R, 'b'), '#dc2626'); probe(jackK, railHole(29, 'nm'), '#111827');

  /* ---------- laptop with the Serial Monitor, and the USB cable ---------- */
  const lapG = new THREE.Group(); lapG.position.set(-19, Y0, -5.5); lapG.rotation.y = 0.5; scene.add(lapG);
  const lapBase = box(9.6, 0.36, 6.4, M.laptop, 0.2); lapBase.position.y = 0.18; lapG.add(lapBase);
  const kb = new THREE.Mesh(new THREE.PlaneGeometry(8.2, 3.4), std('#2b3138', { roughness: 0.8 })); kb.rotation.x = -Math.PI / 2; kb.position.set(0, 0.37, 0.4); lapG.add(kb);
  const lid = new THREE.Group(); lid.position.set(0, 0.36, -3.2); lid.rotation.x = -0.28; lapG.add(lid);
  const lidBox = box(9.6, 6.4, 0.26, M.laptop, 0.2); lidBox.position.set(0, 3.2, -0.1); lid.add(lidBox);
  const screenTex = canvasTex(1536, 960, () => {});
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(9.0, 5.62), new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false })); screen.position.set(0, 3.2, 0.04); lid.add(screen);
  const usbPort = V3(BX - BW / 2 - 0.5, PY + 0.62, BZ - 2.1);
  lapG.updateMatrixWorld(true); const lapPort = V3(4.9, 0.25, -1.5).applyMatrix4(lapG.matrixWorld);
  const usbCurve = new THREE.CatmullRomCurve3([usbPort, usbPort.clone().add(V3(-1.5, -0.2, 0)), V3(-14.5, 0.35, -1.0), V3(-15, 0.3, -3.2), lapPort], false, 'centripetal');
  scene.add(sh(new THREE.Mesh(new THREE.TubeGeometry(usbCurve, 80, 0.15, 10, false), std('#5f6b76'))));
  const usbPlug = box(0.9, 0.7, 0.9, std('#cbd5e1'), 0.06); usbPlug.position.copy(usbPort).add(V3(-0.4, 0, 0)); scene.add(usbPlug);
  { const dots = []; const dm = new THREE.SpriteMaterial({ map: glowTex(), color: '#bae6fd', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }); for (let i = 0; i < 6; i++) { const s = new THREE.Sprite(dm); s.scale.set(0.5, 0.5, 1); s.visible = false; scene.add(s); dots.push(s); } wires.usb = { curve: usbCurve, dots, on: false, until: 0, speed: 0.4, phase: 0 }; }

  /* ---------- current paths: the whole loop from the pin, through the parts, back to GND ---------- */
  const gndReturn = (c, rail) => [railHole(c, rail).add(V3(0, 0.05, 0)), railHole(30, rail).add(V3(0, 0.05, 0)), ...(rail === 'fm' ? wires.gndLink.curve.getPoints(30).reverse() : []), railHole(2, 'nm').add(V3(0, 0.05, 0)), ...wires.gnd.curve.getPoints(40).reverse()];
  const loops = {};
  [9, 10, 11].forEach(p => { const { cA, cK } = leds[p]; loops[p] = new PolyPath([...wires[p].curve.getPoints(60), hole(cA, 'h').add(V3(0, 0.05, 0)), hole(cA, 'f').add(V3(0, 0.05, 0)), V3(colX(cA), BBY + 1.2, ROWZ.f), V3(colX(cK), BBY + 1.2, ROWZ.f), hole(cK, 'f').add(V3(0, 0.05, 0)), hole(cK, 'h').add(V3(0, 0.6, 0)), railHole(cK, 'fm').add(V3(0, 0.6, 0)), ...gndReturn(cK, 'fm')]); });
  function supplyLoops() { const sw = supply === '3V3' ? wires.v33 : wires.v5;
  loops.btn = new PolyPath([...sw.curve.getPoints(40), railHole(1, 'np').add(V3(0, 0.05, 0)), railHole(BTN_L, 'np').add(V3(0, 0.05, 0)), ...wires.j5b.curve.getPoints(20), hole(BTN_L, 'd'), V3(btnG.position.x, BBY + 0.9, ROWZ.d), hole(BTN_R, 'd'), hole(BTN_R, 'c').add(V3(0, 0.6, 0)), railHole(BTN_R, 'nm').add(V3(0, 0.6, 0)), railHole(BTN_R, 'nm').add(V3(0, 0.05, 0)), railHole(2, 'nm').add(V3(0, 0.05, 0)), ...wires.gnd.curve.getPoints(40).reverse()]);
  loops.ldr = new PolyPath([...sw.curve.getPoints(40), railHole(1, 'np').add(V3(0, 0.05, 0)), railHole(LDR_L, 'np').add(V3(0, 0.05, 0)), ...wires.j5l.curve.getPoints(20), hole(LDR_L, 'd'), V3(ldrG.position.x, BBY + 1.0, ROWZ.d), hole(LDR_R, 'd'), hole(LDR_R, 'c').add(V3(0, 0.6, 0)), railHole(LDR_R, 'nm').add(V3(0, 0.6, 0)), railHole(LDR_R, 'nm').add(V3(0, 0.05, 0)), railHole(2, 'nm').add(V3(0, 0.05, 0)), ...wires.gnd.curve.getPoints(40).reverse()]); }
  let supply = '5V'; supplyLoops();
  const loopDots = {}; const LDM = new THREE.SpriteMaterial({ map: glowTex(), color: '#fff3c4', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  for (const k of [9, 10, 11, 'btn', 'ldr']) { loopDots[k] = []; const n = Math.max(10, Math.round(loops[k].len / 1.6)); for (let i = 0; i < n; i++) { const s = new THREE.Sprite(LDM); s.scale.set(0.38, 0.38, 1); s.visible = false; scene.add(s); loopDots[k].push(s); } }
  /* map the old wire keys (used by the app and tests) to the loops they light up */
  const loopOf = { 9: 9, 10: 10, 11: 11, 2: 'btn', v5: 'btn', A0: 'ldr' };

  /* ---------- floating pin labels and part names (sharp HTML, never overlapping) ---------- */
  const labels = {};
  function tag(key, pos) { const d = document.createElement('div'); d.className = 'lab-tag'; d.dataset.k = key; ovl.appendChild(d); labels[key] = { d, pos, last: '' }; }
  tag(9, V3(leds[9].g.position.x, BBY + 2.3, ROWZ.f)); tag(10, V3(leds[10].g.position.x, BBY + 3.1, ROWZ.f)); tag(11, V3(leds[11].g.position.x, BBY + 2.3, ROWZ.f));
  tag(2, V3(btnG.position.x, BBY + 1.9, ROWZ.d)); tag('A0', V3(ldrG.position.x, BBY + 1.9, ROWZ.d));
  function setTag(key, title, line, color) {
    const L2 = labels[key], sig = title + '|' + line + '|' + color; if (!L2 || L2.last === sig) return; L2.last = sig;
    L2.d.style.setProperty('--c', color); L2.d.innerHTML = '<b></b><span></span>'; L2.d.firstChild.textContent = title; L2.d.lastChild.textContent = line;
    L2.d.title = title + ' · ' + line; const pin = title.split(' · ')[0];
    L2.d.firstChild.dataset.c = key === 'A0' ? 'A0 ' + (line.split('→ ')[1] || '') : (key === 2 || key === '2') ? 'D2 ' + (/pressed/.test(line) ? 'pressed' : 'up') : pin + ' ' + line.split(' ')[0].replace(',', '');
    L2.d.classList.toggle('hot', /on|pressed/.test(line) && !/off|up/.test(line));
  }
  const parts = [];
  function partName(text, pos, minZoom) { const d = document.createElement('div'); d.className = 'lab-part'; d.textContent = text; ovl.appendChild(d); parts.push({ d, pos, minZoom: minZoom || 0 }); return d; }
  partName('Arduino board', V3(BX, PY, BZ + BD / 2 + 0.4)); partName('Breadboard', V3(BBXC + BBW / 2 - 1.2, BBY, BBZ + BBD / 2 + 0.6));
  partName('USB cable', V3(-14.4, 0.6, -1.0)); partName('Laptop: Serial Monitor', V3(-19, 7.4, -8.4)); partName('Multimeter', V3(18.5, 1.2, 1.2)); partName('Desk lamp', V3(16.5, 0.5, 8.9));
  /* close-up labels: appear when you zoom in */
  [9, 10, 11].forEach(p => { partName('+ long leg', V3(colX(leds[p].cA) - 0.2, BBY + 0.45, ROWZ.f + 0.55), 1).classList.add('leg', 'plus'); partName('− short leg', V3(colX(leds[p].cK) + 0.3, BBY + 0.45, ROWZ.f + 0.55), 1).classList.add('leg', 'minus'); partName('220 Ω', V3(colX(leds[p].cK) + 0.1, BBY + 0.8, (ROWZ.h + RAILZ.fm) / 2 - 0.1), 1).classList.add('leg'); });
  partName('10 kΩ pull-down', V3(colX(BTN_R) + 0.2, BBY + 0.8, (ROWZ.c + RAILZ.nm) / 2 + 0.3), 1).classList.add('leg');
  partName('10 kΩ', V3(colX(LDR_R) + 0.2, BBY + 0.8, (ROWZ.c + RAILZ.nm) / 2 + 0.3), 1).classList.add('leg');
  partName('Push button', V3(btnG.position.x, BBY, ROWZ.b + 0.2), 1); partName('Light sensor (LDR)', V3(ldrG.position.x, BBY, ROWZ.b + 0.2), 1);
  const flags = {};
  for (const k of ['D2', 'D9', 'D10', 'D11', 'A0', '5V', '3V3', 'GND']) { const top = TOPROW.includes(k); const d = partName(k === 'D9' || k === 'D10' || k === 'D11' ? '~' + k.slice(1) : k, V3(PINX[k], PY + HDR_H + 0.15, top ? ZT - 0.5 : ZB + 0.55), 1); d.classList.add('pinflag'); flags[k] = d; }
  let showTags = true, showParts = opts.parts !== false;

  /* ---------- the delay timer floats over the board ---------- */
  const timerEl = document.createElement('div'); timerEl.className = 'lab-timer'; timerEl.style.display = 'none'; timerEl.innerHTML = '<svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="50" class="bg"/><circle cx="60" cy="60" r="50" class="fg" pathLength="100" stroke-dasharray="0 100" transform="rotate(-90 60 60)"/></svg><b>0 ms</b><span>delay()</span>'; ovl.appendChild(timerEl);

  /* ---------- trace card: what you tapped and where every leg goes ---------- */
  const card = document.createElement('div'); card.className = 'lab-card'; card.style.display = 'none'; card.setAttribute('role', 'status'); host.appendChild(card);
  let selected = []; let describe = opts.describe || (() => null);
  function selectNets(ids, info) {
    selected = ids.filter(id => NETS[id]);
    for (const id in NETS) NETS[id].items.forEach(m => { m.visible = selected.includes(id) && (!m.userData.owner || m.userData.owner.visible) && !(m.userData.v33 && supply !== '3V3') && !(m.userData.v5 && supply !== '5V'); });
    /* ghost every wire that is not on the traced path, so the path stands out (signalling, Mayer 2021) */
    for (const k in wires) { const w = wires[k]; if (!w.mat) continue; const on = !selected.length || selected.includes(w.net); w.mat.transparent = !on; w.mat.opacity = on ? 1 : 0.18; w.mat.depthWrite = on; w.mat.needsUpdate = true; }
    hemi.intensity = selected.length ? 0.3 : 0.55; scene.environmentIntensity = selected.length ? 0.28 : envBase;
    const html = selected.length ? describe(info || { nets: selected }) : null;
    if (html) { card.innerHTML = html + '<button type="button" class="lab-card-x" aria-label="Close">✕</button>'; card.style.display = ''; card.querySelector('.lab-card-x').onclick = () => selectNets([]); }
    else card.style.display = 'none';
    if (opts.onSelect) opts.onSelect(selected.slice(), info || null);
    dirty = true; kick();
  }

  /* ---------- pings ---------- */
  const pings = [];
  function ping(where) {
    const map = { 9: PIN.D9, 10: PIN.D10, 11: PIN.D11, 2: PIN.D2, A0: PIN.A0, usb: usbPort, button: btnG.position.clone().add(V3(0, 1.3, 0)), ldr: ldrG.position.clone().add(V3(0, 0.3, 0)) };
    const pos = map[where]; if (!pos) return;
    const m = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.06, 10, 40), new THREE.MeshBasicMaterial({ color: '#f59e0b', transparent: true, toneMapped: false, depthTest: false })); m.renderOrder = 25;
    m.rotation.x = -Math.PI / 2; m.position.copy(pos).add(V3(0, 0.1, 0)); scene.add(m); pings.push({ m, t0: performance.now() });
    if (where === 'A0' || where === 'ldr') burst('A0', 2000); if (where === 'usb') burst('usb', 1500);
    dirty = true; kick();
  }

  /* ---------- state from the app ---------- */
  const memo = {}; let S = null, btnPress = 0, btnTarget = 0, lampLevel = 0, lastV = null, lastLines = null, envBase = 0.5;
  function burst(k, ms) { if (wires[k]) { wires[k].until = performance.now() + ms; dirty = true; kick(); } }
  function update(s) {
    S = s;
    const sigL = s.boardName + s.vcc + s.chip + (s.pwm || []).join(); if (sigL !== memo.label) { memo.label = sigL; drawSilk(s.boardName, s.vcc, s.chip, s.pwm); }
    [9, 10, 11].forEach(p => {
      const hi = s.out[p] === 'HIGH', o = s.mode[p] === 'OUTPUT', d = s.duty && s.duty[p] != null ? s.duty[p] : null, pw = hi && o && d != null;
      leds[p].target = hi && o ? (pw ? Math.max(0.06, d / 255) : 1) : hi ? 0.12 : 0; wires[p].on = hi && o;
      wires[p].mat.emissiveIntensity = hi && o ? 0.35 * (pw ? d / 255 : 1) : 0;
      setTag(p, 'D' + p + ' · ' + (pw ? 'PWM' : s.mode[p]), pw ? Math.round(d / 2.55) + ' % · ≈' + (s.vcc * d / 255).toFixed(1) + ' V avg' : hi && o ? 'HIGH · ' + s.vs + ' · on' : hi ? 'HIGH, INPUT · dim' : 'LOW · 0 V · off', LEDCOL[p]);
    });
    const sup = s.vcc === 5 ? '5V' : '3V3'; if (sup !== supply) { supply = sup; wires.v5.grp.visible = sup === '5V'; wires.v33.grp.visible = sup === '3V3'; supplyLoops(); if (selected.length) selectNets(selected); }
    btnTarget = s.held ? 1 : 0;
    wires[2].on = !!s.held && s.mode[2] !== 'OUTPUT'; wires.v5.on = !!s.held; wires.v33.on = false; wires.gnd.on = [9, 10, 11].some(p => s.out[p] === 'HIGH' && s.mode[p] === 'OUTPUT');
    setTag(2, 'D2 · ' + s.mode[2], s.held ? 'button pressed · ' + s.vs : 'button up · 0 V', WCOL[2]);
    if (lastV !== null && Math.abs(lastV - s.ldrV) > 0.005) burst('A0', 2500); lastV = s.ldrV; wires.A0.on = false; wires.A0.speed = 0.08 + 0.4 * s.ldrV / s.vcc;
    setTag('A0', 'A0 · light sensor', s.ldrV.toFixed(2) + ' V → ' + s.ldrRead, WCOL.A0);
    wires.usb.on = false; const nl = (s.serialLines || []).length; if (nl !== lastLines) { if (s.serial != null && lastLines !== null) burst('usb', 1500); lastLines = nl; }
    lampLevel = s.light;
    const sigM = s.ldrV.toFixed(2); if (sigM !== memo.dmm) { memo.dmm = sigM; redraw(dmmTex, (g, w, h) => { g.fillStyle = '#b8c9a3'; g.fillRect(0, 0, w, h); g.fillStyle = '#1b2a12'; g.font = '700 58px ui-monospace,Consolas,monospace'; g.fillText('DC V  · A0 to GND', 40, 86); g.font = '800 250px ui-monospace,Consolas,monospace'; g.textAlign = 'right'; g.fillText(s.ldrV.toFixed(2), w - 60, 400); g.textAlign = 'left'; }); }
    const sigS = (s.serial == null ? 'x' : s.serial) + '|' + s.monitorBaud + '|' + (s.serialLines || []).slice(-8).join('\n') + '|' + (s.serialLines || []).length; if (sigS !== memo.screen) { memo.screen = sigS; drawScreen(); }
    const sum = [9, 10, 11].map(p => LEDNAME[p] + ' LED ' + (leds[p].target >= 1 ? 'on' : leds[p].target > 0 ? 'dim' : 'off')).join(', ');
    const al = '3D lab bench: ' + sum + '. Button ' + (s.held ? 'pressed' : 'not pressed') + '. Light sensor ' + s.ldrV.toFixed(2) + ' volts.'; if (al !== memo.aria) { memo.aria = al; cv.setAttribute('aria-label', al); }
    dirty = true; kick();
  }
  function drawScreen() {
    if (!S) return;
    redraw(screenTex, (g, w, h) => {
      g.fillStyle = '#0b1220'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#1e293b'; g.fillRect(0, 0, w, 104); g.fillStyle = '#e2e8f0'; g.font = '700 48px system-ui,Segoe UI,Arial,sans-serif'; g.fillText('Serial Monitor', 40, 68);
      const ok = S.serial != null && String(S.serial) === String(S.monitorBaud);
      g.font = '600 40px ui-monospace,Consolas,monospace'; g.fillStyle = S.serial == null ? '#94a3b8' : ok ? '#4ade80' : '#f87171'; g.textAlign = 'right';
      g.fillText(S.serial == null ? 'not connected' : S.monitorBaud + ' baud' + (ok ? ' ✓' : ' ✗ mismatch'), w - 40, 68); g.textAlign = 'left';
      const lines = (S.serialLines || []).slice(-8); g.font = '700 76px ui-monospace,Consolas,monospace';
      lines.forEach((t, i) => { g.fillStyle = i === lines.length - 1 ? '#5eead4' : '#94a3b8'; g.fillText(t.length > 28 ? t.slice(0, 27) + '…' : t, 46, 196 + i * 96); });
      if (!lines.length) { g.fillStyle = '#475569'; g.fillText(S.serial == null ? 'Waiting for Serial.begin()…' : 'Waiting for messages…', 46, 210); }
    });
  }
  let timerEnd = 0, dirtyAt = 0, timerOff = 0;
  function setTimer(k, ms) {
    if (k == null) { if (timerEnd) timerOff = performance.now(); timerEnd = 0; } else timerEnd = performance.now() + (1 - k) * (ms || 0);
    if (k == null) { if (timerEl.style.display !== 'none') { timerEl.style.display = 'none'; dirty = true; kick(); } return; }
    timerEl.style.display = ''; timerEl.querySelector('.fg').setAttribute('stroke-dasharray', (k * 100).toFixed(1) + ' 100'); timerEl.querySelector('b').textContent = Math.round(ms * k) + ' ms'; dirty = true; kick();
  }

  /* ---------- cameras ---------- */
  const VIEWS = { bench: { p: [-1, 24, 31], t: [0, 0, 1] }, board: { p: [-7, 11, 12.5], t: [-6.5, 0, 0.5] }, parts: { p: [7, 11, 13.5], t: [7, 0.5, 0.5] }, top: { p: [0, 40, 0.8], t: [0, 0, 0.8] } };
  const VIEWS_N = { bench: { p: [1, 34, 30], t: [1, 0, 1] }, board: { p: [-7, 15, 13], t: [-6.5, 0, 0.5] }, parts: { p: [7, 15, 14], t: [7, 0.5, 0.8] }, top: { p: [0, 52, 0.8], t: [0, 0, 0.8] } };
  let view = 'bench', narrow = false, camTween = null;
  function flyTo(p1, t1, instant) {
    const p0 = camera.position.clone(), t0 = controls.target.clone();
    if (instant || RM) { camera.position.copy(p1); controls.target.copy(t1); controls.update(); dirty = true; kick(); return; }
    const s0 = performance.now(), D = 750; kick();
    camTween = now => { const k = Math.min(1, (now - s0) / D), e = 1 - Math.pow(1 - k, 3); camera.position.lerpVectors(p0, p1, e); controls.target.lerpVectors(t0, t1, e); if (k >= 1) camTween = null; };
  }
  function setView(name, instant) { const V = narrow ? VIEWS_N : VIEWS; const v = V[name] || V.bench; view = name in V ? name : 'bench'; flyTo(V3(...v.p), V3(...v.t), instant); }
  /* frame the traced path: fit its bounding box in view, nudged left because the card sits on the right */
  function frameSelected() { const box = new THREE.Box3(); for (const id of selected) NETS[id].items.forEach(m => { if (m.visible) { m.geometry.computeBoundingBox(); box.union(m.geometry.boundingBox.clone().applyMatrix4(m.matrix)); } }); if (box.isEmpty()) return;
    const c = box.getCenter(V3()), sz = box.getSize(V3()), th = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), wide = camera.aspect > 1.1;
    const W = Math.max((sz.x + 1) / (wide ? 0.55 : 0.9), (sz.z + 1) * 1.25 * camera.aspect, 6), d = Math.max(9, 1.25 * W / (2 * th * camera.aspect));
    const dir = V3(0.05, 0.8, 0.6).normalize(); const t1 = c.clone().add(V3(wide ? W * 0.2 : 0, 0, wide ? 0 : W * 0.18)); flyTo(t1.clone().add(dir.multiplyScalar(d)), t1); view = 'custom'; }
  /* double-tap or double-click a part to fly to it */
  function focusOn(pt) { const dir = camera.position.clone().sub(controls.target).normalize(); flyTo(pt.clone().add(dir.multiplyScalar(7)), pt.clone()); view = 'custom'; }

  /* ---------- tapping: press the button, switch the lamp, trace anything ---------- */
  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
  function pick(e) { const r = cv.getBoundingClientRect(); ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ptr, camera); return ray.intersectObjects(pickables, false).find(h => { let o = h.object; while (o) { if (!o.visible) return false; o = o.parent; } return true; }) || null; }
  let pressing = false, down = null, lastTap = 0;
  cv.addEventListener('pointerdown', e => { const h = pick(e); down = { x: e.clientX, y: e.clientY, t: performance.now(), h };
    if (h && h.object.userData.hit === 'button') { pressing = true; controls.enabled = false; e.stopImmediatePropagation(); try { cv.setPointerCapture(e.pointerId); } catch (_) {} if (navigator.vibrate) try { navigator.vibrate(12); } catch (_) {} opts.onButton && opts.onButton(true); } }, { capture: true });
  const release = () => { if (pressing) { pressing = false; controls.enabled = true; opts.onButton && opts.onButton(false); } };
  /* OrbitControls listens on the canvas too: ours runs first (capture), so pressing the 3D button never spins the view */
  cv.addEventListener('pointerup', e => {
    const wasPress = pressing; release(); if (!down) return; const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8, h = down.h; const now = performance.now(); down = null;
    if (moved || wasPress) return;
    if (now - lastTap < 320 && h) { focusOn(h.point); lastTap = 0; return; } lastTap = now;
    if (!h) { if (selected.length) selectNets([]); return; }
    const u = h.object.userData;
    if (u.hit === 'lamp') { opts.onLamp && opts.onLamp(); return; }
    if (u.part) { const ids = Object.values(NETS).filter(n => n.parts.includes(u.part)).map(n => n.id); selectNets(ids, { part: u.part, nets: ids }); return; }
    if (u.net) { selectNets([u.net], { net: u.net, wire: u.wire || null }); return; }
    if (u.pin) { const id = Object.keys(NETS).find(id => id === u.pin || (u.pin === 'GNDT' || u.pin === 'GND2') && id === 'GND'); if (id) selectNets([id], { net: id, pin: u.pin }); else selectNets([], null), opts.onPin && opts.onPin(u.pin); }
  });
  cv.addEventListener('pointercancel', release); cv.addEventListener('lostpointercapture', release);
  cv.addEventListener('pointermove', e => { if (e.buttons || e.pointerType !== 'mouse') return; const h = pick(e); cv.style.cursor = h ? 'pointer' : 'grab'; });
  cv.addEventListener('keydown', e => { if (e.key === 'Escape' && selected.length) { selectNets([]); e.preventDefault(); } });

  /* ---------- post-processing ---------- */
  const composer = new EffectComposer(renderer); composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.8, 0.4, 1.35); composer.addPass(bloom); composer.addPass(new OutputPass());

  /* ---------- size, quality, render loop ---------- */
  /* tablets, phones and low-power laptops (iPads, Android, Chromebooks) start one step lower: no bloom, sharper-than-needed pixels trimmed.
     The frame-cost check below still lowers quality further, or keeps it, by measuring real frames. */
  let weak = false; try { const nav = navigator, mm = q => !!(window.matchMedia && window.matchMedia(q).matches);
    weak = mm('(pointer: coarse)') || /iPad|iPhone|iPod|Android|CrOS/i.test(nav.userAgent) || (nav.platform === 'MacIntel' && nav.maxTouchPoints > 1) || (nav.hardwareConcurrency || 8) <= 4 || (nav.deviceMemory || 8) <= 4; } catch (e) {}
  if (opts.quality === 'high') weak = false;
  let W = 0, H = 0, quality = opts.quality === 'low' || soft ? 0 : weak ? 1 : 2, cost = 0, lastDraw = 0, dirty = true, last = performance.now(), frames = 0, raf = 0, dead = false;
  const PR = () => quality >= 2 ? Math.min(window.devicePixelRatio || 1, 2) : quality === 1 ? Math.min(window.devicePixelRatio || 1, 1.5) : 0.6;
  let prNow = PR(); renderer.setPixelRatio(prNow);
  function resize() { const r = host.getBoundingClientRect(); const w = Math.max(200, Math.round(r.width)), h = Math.max(160, Math.round(r.height)); if (w === W && h === H) return; W = w; H = h; renderer.setSize(w, h, false); composer.setSize(w, h); camera.aspect = w / h; camera.fov = w / h < 1.25 ? 44 : 36; camera.updateProjectionMatrix(); const n = w / h < 1.25 || w < 560; if (n !== narrow) { narrow = n; if (view !== 'custom') setView(view, true); } dirty = true; kick(); }
  function applyQuality() { renderer.shadowMap.enabled = quality >= 1; scene.traverse(o => { if (o.isMesh && o.material) [].concat(o.material).forEach(m => { m.needsUpdate = true; }); }); prNow = PR(); renderer.setPixelRatio(prNow); W = H = 0; resize(); dirty = true; kick(); }
  let drawn = 0, justDrew = false, prevNow = 0, sharpTimer = 0;
  function feed(c) { drawn++; if (drawn <= 2) return; cost = cost ? cost * 0.6 + c * 0.4 : c; if (quality > 0 && (c > 150 || cost > (quality === 2 ? 30 : 36))) { quality = c > 150 ? 0 : quality - 1; cost = 0; drawn = 0; applyQuality(); } }
  function draw() { const t0 = performance.now(); if (quality >= 2) composer.render(); else renderer.render(scene, camera); justDrew = performance.now() - t0; }
  /* sharp when still: on slow computers, once you stop moving, draw one crisp frame at full resolution */
  function sharpen() { if (dead || quality >= 2 || sharpFrame || soft || cost > 120) return; const want = Math.min(window.devicePixelRatio || 1, 2); if (prNow >= want) return; renderer.setPixelRatio(want); renderer.setSize(W, H, false); renderer.render(scene, camera); placeTags(); sharpFrame = true; frames++; }
  /* leaving sharp mode: back to the fast resolution before the next moving frame */
  function unsharpen() { if (!sharpFrame) return; sharpFrame = false; renderer.setPixelRatio(prNow); renderer.setSize(W, H, false); }
  let sharpFrame = false;
  const ro = new ResizeObserver(resize); ro.observe(host);
  let visible = true; const io = new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible) { dirty = true; kick(); } }); io.observe(host);
  controls.addEventListener('change', () => { dirty = true; kick(); }); controls.addEventListener('start', () => { kick(); if (view !== 'custom') view = 'custom'; });
  const tmp = new THREE.Vector3();
  function placeTags() {
    const r = cv.getBoundingClientRect(); const w = r.width, h = r.height; const boxes = []; const dist = camera.position.distanceTo(controls.target);
    const hit = (x, y, bw, bh) => boxes.some(q => x < q.x + q.w && x + bw > q.x && y < q.y + q.h && y + bh > q.y);
    for (const k in labels) { const L2 = labels[k]; tmp.copy(L2.pos).project(camera); const vis = showTags && tmp.z < 1 && Math.abs(tmp.x) < 1.05 && Math.abs(tmp.y) < 1.05; L2.d.style.display = vis ? '' : 'none'; if (!vis) continue;
      const bw = L2.d.offsetWidth, bh = L2.d.offsetHeight; let x = (tmp.x + 1) / 2 * w - bw / 2, y = (1 - tmp.y) / 2 * h - bh; for (let i = 0; i < 4 && hit(x, y, bw, bh); i++) y -= bh * 0.6 + 2; boxes.push({ x, y, w: bw, h: bh }); L2.d.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; }
    for (const pt of parts) { tmp.copy(pt.pos).project(camera); const close = pt.minZoom ? dist < 13 : true; const vis = showParts && close && tmp.z < 1 && Math.abs(tmp.x) < 1.02 && Math.abs(tmp.y) < 1.02; pt.d.style.display = vis ? '' : 'none'; if (!vis) continue;
      if ((pt.d === flags['5V'] && supply !== '5V') || (pt.d === flags['3V3'] && supply !== '3V3')) { pt.d.style.display = 'none'; continue; }
      const bw = pt.d.offsetWidth, bh = pt.d.offsetHeight; let x = (tmp.x + 1) / 2 * w - bw / 2, y = (1 - tmp.y) / 2 * h; let tries = 0; while (hit(x, y, bw, bh) && tries < 6) { y += bh + 3; tries++; } if (hit(x, y, bw, bh)) { pt.d.style.display = 'none'; continue; } boxes.push({ x, y, w: bw, h: bh }); pt.d.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; }
    if (timerEl.style.display !== 'none') { tmp.set(BX, PY + 3.4, BZ).project(camera); timerEl.style.transform = `translate(${((tmp.x + 1) / 2 * w).toFixed(1)}px, ${((1 - tmp.y) / 2 * h).toFixed(1)}px) translate(-50%, -100%)`; }
  }
  function wantsFlow(now) { if (!showFlow) return false; for (const k in wires) { const wv = wires[k]; if (wv.on || now < wv.until) return true; } return false; }
  function kick() { if (!dead && !raf) raf = requestAnimationFrame(frame); }
  let showFlow = true;
  function frame(now) {
    if (dead) return; raf = 0;
    if (justDrew !== false) { feed(Math.max(justDrew, now - prevNow - 16.7)); justDrew = false; } prevNow = now;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!visible || document.hidden) return;
    let moving = false;
    if (camTween) { camTween(now); moving = true; }
    if (controls.update()) moving = true;
    for (const p of [9, 10, 11]) { const d = leds[p]; const k = RM || soft ? 1 : Math.min(1, dt * 12); const nl = d.level + (d.target - d.level) * k; if (Math.abs(nl - d.level) > 0.001) { d.level = nl; moving = true; } else d.level = d.target; d.domeMat.emissiveIntensity = d.level * 7; d.light.intensity = d.level * 2.5; d.halo.material.opacity = d.level * 0.8; }
    lLed.material.emissiveIntensity = 0.15;
    const nb = btnPress + (btnTarget - btnPress) * (RM || soft ? 1 : Math.min(1, dt * 20)); if (Math.abs(nb - btnPress) > 0.001) { btnPress = nb; moving = true; } else btnPress = btnTarget;
    btnCap.position.y = 1.02 - btnPress * 0.2; capMat.emissiveIntensity = btnPress * 0.6;
    spot.intensity = 0.3 + lampLevel * 5.5; bulbMat.emissiveIntensity = 0.1 + lampLevel * 4; envBase = 0.3 + lampLevel * 0.25; if (!selected.length) scene.environmentIntensity = envBase; sun.intensity = 0.55 + lampLevel * 0.75;
    /* current: dots walk the whole loop, pin → part → resistor → GND */
    const onLoop = {};
    for (const k in wires) { const wv = wires[k]; const on = (wv.on || now < wv.until) && showFlow; if (loopOf[k] !== undefined) { if (on) onLoop[loopOf[k]] = { speed: wv.speed }; continue; } if (k !== 'usb') continue; /* other wires: current is shown by the full loop */
      wv.dots.forEach((d, i) => { d.visible = on; if (on) { const t = ((RM ? 0 : now / 1000 * wv.speed) + wv.phase + i / wv.dots.length) % 1; d.position.copy(wv.curve.getPointAt(t)); } }); if (on && !RM) moving = true; }
    for (const k in loopDots) { const on = !!onLoop[k]; const L2 = loops[k]; const sp = on ? 1.8 / L2.len * (k === 'ldr' ? 0.4 + (onLoop[k].speed || 0.3) * 2 : 1) : 0;
      loopDots[k].forEach((d, i) => { d.visible = on; if (on) L2.at((RM ? 0 : now / 1000 * sp) + i / loopDots[k].length, d.position); }); if (on && !RM) moving = true; }
    for (let i = pings.length - 1; i >= 0; i--) { const pg = pings[i]; const k = (now - pg.t0) / 650; if (k >= 1) { scene.remove(pg.m); pg.m.geometry.dispose(); pg.m.material.dispose(); pings.splice(i, 1); } else { pg.m.scale.setScalar(1 + k * 2.4); pg.m.material.opacity = 1 - k; } moving = true; }
    if (selected.length && !soft) { const a = 0.45 + 0.25 * Math.sin(now / 260); for (const id of selected) NETS[id].items.forEach(m => { m.material.opacity = a; }); if (!RM) moving = true; }
    const onlyFlow = moving && !camTween && !pings.length && !pressing;
    /* slow (software) renderers get a frame budget so the program, the timers and the page stay responsive */
    const minGap = cost > 25 && !camTween && !pressing ? Math.max(soft ? 450 : 0, cost * (dirty ? (soft ? 2.5 : 1.6) : 3)) : soft ? (dirty ? 160 : Math.max(250, cost * 4)) : dirty ? 0 : onlyFlow ? Math.max(quality >= 2 ? 33 : quality === 1 ? 50 : 90, cost * 3) : (quality === 0 ? Math.max(40, cost * 2) : 0);
    const want = moving || dirty || wantsFlow(now) || camTween || pings.length;
    if (want) raf = requestAnimationFrame(frame);
    /* a slow frame must not land just as a delay() ends, or the program's timing slips: wait until the timer has fired */
    if (dirty && !dirtyAt) dirtyAt = now;
    /* and on slow machines a change waits a moment, so the program can finish its step (and start its delay) before a long frame */
    const hold = cost > 40 && !camTween && !pressing && ((timerEnd && timerEnd - now < cost * 1.4 + 20 && timerEnd - now > -30) || (dirtyAt && now - dirtyAt < 150) || (timerOff && now - timerOff < 170));
    if ((moving || dirty) && !hold && now - lastDraw >= minGap) { lastDraw = now; dirtyAt = 0; unsharpen(); draw(); placeTags(); frames++; dirty = false; clearTimeout(sharpTimer); if (quality < 2) sharpTimer = setTimeout(sharpen, 450); }
  }
  setView('bench', true); resize(); if (quality < 2) applyQuality(); kick();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { dirty = true; kick(); } });
  cv.addEventListener('webglcontextrestored', () => { memo.label = memo.dmm = memo.screen = null; if (S) update(S); dirty = true; kick(); });

  return {
    update, ping, setView, setTimer,
    get view() { return view; },
    setLabels(v) { showTags = !!v; dirty = true; kick(); },
    setParts(v) { showParts = !!v; dirty = true; kick(); },
    setFlow(v) { showFlow = !!v; dirty = true; kick(); },
    setXray(v) { xray.visible = !!v; bbTop.material.opacity = v ? 0.55 : 1; bbTop.material.transparent = !!v; bbTop.material.needsUpdate = true; dirty = true; kick(); },
    trace(ids, info) { selectNets([].concat(ids || []), info || null); if (selected.length) frameSelected(); },
    get selected() { return selected.slice(); },
    netIds: () => Object.keys(NETS),
    focus(part) { const at = { board: V3(BX, PY, BZ), breadboard: V3(BBXC, BBY, BBZ), led9: leds[9].g.position, led10: leds[10].g.position, led11: leds[11].g.position, button: btnG.position, ldr: ldrG.position }[part]; if (at) focusOn(at.clone()); },
    resize,
    /* where every wire and leg really goes (used by the app and the tests) */
    wiring() {
      const end = (k) => { const w = wires[k]; const pts = w.curve.points; return [pts[0], pts[pts.length - 1]].map(p => ({ x: +p.x.toFixed(2), z: +p.z.toFixed(2) })); };
      const at = p => { for (const k in PIN) if (Math.abs(PIN[k].x - p.x) < 0.05 && Math.abs(PIN[k].z - p.z) < 0.05) return 'pin:' + k; for (let c = 1; c <= 30; c++) { for (const r in ROWZ) if (Math.abs(colX(c) - p.x) < 0.05 && Math.abs(ROWZ[r] - p.z) < 0.05) return 'hole:' + c + r; for (const rl in RAILZ) if (Math.abs(colX(c) - p.x) < 0.05 && Math.abs(RAILZ[rl] - p.z) < 0.05) return 'rail:' + rl + c; } return 'nowhere'; };
      const out = {}; for (const k in wires) if (k !== 'usb') out[k] = end(k).map(at); return out;
    },
    info() {
      return {
        ok: true, frames, view, quality, soft, weak, cost: +cost.toFixed(1),
        leds: { 9: +leds[9].level.toFixed(2), 10: +leds[10].level.toFixed(2), 11: +leds[11].level.toFixed(2) },
        ledTarget: { 9: leds[9].target, 10: leds[10].target, 11: leds[11].target },
        button: +btnPress.toFixed(2), lamp: +lampLevel.toFixed(2),
        flow: Object.fromEntries(Object.entries(wires).map(([k, v]) => [k, v.on || performance.now() < v.until])),
        timer: timerEl.style.display !== 'none', labels: Object.fromEntries(Object.entries(labels).map(([k, v]) => [k, v.last])),
        screen: S ? (S.serialLines || []).slice(-1)[0] || '' : '', meter: S ? S.ldrV.toFixed(2) : '',
        chipLabel: memo.label || '', pings: pings.length, partsShown: parts.filter(p => p.d.style.display !== 'none').length, tagsShown: Object.values(labels).filter(l => l.d.style.display !== 'none').length,
        overlayNodes: ovl.childElementCount, aria: cv.getAttribute('aria-label') || '', canvas: [cv.width, cv.height], host: [Math.round(host.getBoundingClientRect().width), Math.round(host.getBoundingClientRect().height)],
        selected: selected.slice(), xray: xray.visible, visible, card: card.style.display !== 'none' ? card.textContent : '', dist: +camera.position.distanceTo(controls.target).toFixed(2), pr: prNow, sharp: sharpFrame
      };
    },
    screenPos(part) { const o = { button: btnCap, lamp: bulb, led9: leds[9].g, led10: leds[10].g, led11: leds[11].g, ldr: ldrHead, wire9: null }[part]; let v = new THREE.Vector3(); if (part && part.startsWith('wire')) { const w = wires[part.slice(4)]; if (!w) return null; v = w.curve.getPointAt(0.5); } else if (o) o.getWorldPosition(v); else return null; v.project(camera); const r = cv.getBoundingClientRect(); return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height }; },
    dispose() { dead = true; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); controls.dispose(); renderer.dispose(); cv.remove(); }
  };
}
window.FMLab = { createLab };
