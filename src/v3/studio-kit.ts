// Kit parts page (4.11): every part of the Arduino Starter Kit as a 3D model, with search, groups and where each size comes from.
// Loaded only when the Kit parts tab is opened. Reads parts/parts.json (built by tools/models/build-catalogue.py) and parts/*.glb.
import * as THREE from './vendor/three.module.js';
import { GLTFLoader } from './vendor/three-addons/GLTFLoader.js';

export type PartStatus = 'DATASHEET' | 'KIT-NOTES' | 'ESTIMATED';
export interface KitPart {
  id: string; file: string; name: string; group: string; inKit: number; line: string;
  status: PartStatus; sources: string[]; sizeMm: [number, number, number]; legs: string[]; notes: string;
  /** The main body size the source gives (for example the Uno's PCB), when it differs from the whole model. */
  main?: { what: string; mm: [number, number, number] } | null;
}
export interface KitCatalogue { kit: string; groups: string[]; statusKey: Record<PartStatus, string>; parts: KitPart[] }
export interface KitApi { shown(): string[]; open(id: string): Promise<void>; close(): void; ready: Promise<void> }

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
    if (!m) { m = loader.loadAsync(base + p.file).then((g) => g.scene); cache.set(p.id, m); }
    return m;
  };
  let cat: KitCatalogue | null = null, group = 'All', text = '', kitOnly = false, shownIds: string[] = [];

  // one small renderer draws every thumbnail, then copies it into the card's own canvas
  const thumbR = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  thumbR.setSize(220, 160, false);
  const light = (s: THREE.Scene) => { s.add(new THREE.HemisphereLight(0xffffff, 0x334455, 2.2)); const d = new THREE.DirectionalLight(0xffffff, 2.4); d.position.set(3, 5, 4); s.add(d); };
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
        const scene = new THREE.Scene(); light(scene); scene.add((await model(p)).clone());
        const cam = new THREE.PerspectiveCamera(30, 220 / 160); frame(scene, cam, VIEW);
        thumbR.render(scene, cam);
        const g = canvas.getContext('2d'); if (g) { g.clearRect(0, 0, 220, 160); g.drawImage(thumbR.domElement, 0, 0); }
        canvas.dataset.drawn = '1';
      } catch (e) { canvas.dataset.drawn = 'error'; console.warn('kit thumbnail', p.id, e); }
    });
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
  root.append(head, grid, detail);

  const render = () => {
    if (!cat) return;
    const list = filterParts(cat.parts, text, group, kitOnly);
    shownIds = list.map((p) => p.id);
    count.textContent = list.length === cat.parts.length ? `${list.length} parts` : `${list.length} of ${cat.parts.length} parts`;
    for (const card of Array.from(grid.children) as HTMLElement[]) card.hidden = !shownIds.includes(card.dataset.id!);
    for (const b of Array.from(chips.children) as HTMLElement[]) b.setAttribute('aria-pressed', String(b.dataset.group === group));
  };

  // ---------------------------------------------------------------- detail view with its own turntable
  const detR = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  detR.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  const detCam = new THREE.PerspectiveCamera(30, 4 / 3);
  let detScene: THREE.Scene | null = null, yaw = 0.6, pitch = 0.45, zoom = 1, center = new THREE.Vector3(), dist = 50, raf = 0, lastFocus: HTMLElement | null = null;
  const place = () => {
    const d = dist / zoom;
    detCam.position.set(center.x + d * Math.cos(pitch) * Math.sin(yaw), center.y + d * Math.sin(pitch), center.z + d * Math.cos(pitch) * Math.cos(yaw));
    detCam.lookAt(center);
  };
  const draw = () => { raf = 0; if (detScene) { place(); detR.render(detScene, detCam); } };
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
    detail.hidden = true; detScene = null; grid.hidden = false; head.hidden = false;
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
    dc.setAttribute('aria-label', '3D model of the ' + p.name);
    const side = el('div', 'kit-side'); side.append(h, badge, line, facts, src);
    const viewWrap = el('div', 'kit-viewwrap'); viewWrap.append(dc, help);
    const body = el('div', 'kit-body'); body.append(viewWrap, side);
    detail.append(back, body);
    grid.hidden = true; head.hidden = true; detail.hidden = false;
    ro?.observe(dc);
    if (!ro) { detR.setSize(480, 360, false); }
    const scene = new THREE.Scene(); light(scene);
    try { scene.add((await model(p)).clone()); } catch (e) { line.textContent = 'This model could not be loaded. Check the internet connection and try again.'; return; }
    detScene = scene; yaw = 0.6; pitch = 0.45; zoom = 1;
    const f = frame(scene, detCam, VIEW); center = f.c; dist = f.dist;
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
      card.onclick = () => { void open(p.id); };
      grid.append(card);
      drawThumb(p, cv);
    }
    render();
  }).catch((e) => { count.textContent = 'The parts list could not be loaded (' + String(e) + '). Check the internet connection, then open this tab again.'; });

  search.addEventListener('input', () => { text = search.value; render(); });
  onlyBox.addEventListener('change', () => { kitOnly = onlyBox.checked; render(); });

  return { shown: () => shownIds.slice(), open, close, ready };
}
