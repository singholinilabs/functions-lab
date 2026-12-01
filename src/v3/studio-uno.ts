// © 2026 Parminder Singh. All rights reserved.
// 4.16 Uno page (12 blocks), the Find the part game and the compare tables. Our own words and our own 3D model
// (parts/arduino_uno.glb from tools/models/make-parts.mjs). Loaded only when the Uno page or Compare is opened on the Kit tab.
// Figures are from the Arduino Uno R3 datasheet and tech specs (A000066), checked 2 Dec 2026.
import * as THREE from './vendor/three.module.js';
import { GLTFLoader } from './vendor/three-addons/GLTFLoader.js';
import { polish, studioLight, softShadow } from './studio-kit.js';
import { BOARDS, badgeText } from './studio-chipschool.js';

// ---------------------------------------------------------------- data (pure)
export type PinType = 'power' | 'ground' | 'digital' | 'pwm' | 'analog' | 'bus' | 'control' | 'nc';
export const PIN_COLOURS: Record<PinType, string> = { power: '#ef4444', ground: '#334155', digital: '#3b82f6', pwm: '#8b5cf6', analog: '#10b981', bus: '#f59e0b', control: '#ec4899', nc: '#9ca3af' };
export const PIN_WORDS: Record<PinType, string> = { power: 'Power', ground: 'Ground', digital: 'Digital', pwm: 'Digital with PWM (~)', analog: 'Analog input', bus: 'Bus (I2C)', control: 'Control', nc: 'Not connected' };

/** Pure: what kind of pin a header name is. */
export function pinType(name: string): PinType {
  if (/^GND/.test(name)) return 'ground';
  if (['5V', '3V3', 'VIN', 'IOREF'].includes(name)) return 'power';
  if (name === 'SCL' || name === 'SDA') return 'bus';
  if (name === 'RESET' || name === 'AREF') return 'control';
  if (name === 'NC') return 'nc';
  if (/^A\d$/.test(name)) return 'analog';
  const d = /^D(\d+)$/.exec(name);
  if (d) return [3, 5, 6, 9, 10, 11].includes(+d[1]) ? 'pwm' : 'digital';
  return 'nc';
}

/** Pure: what a pin does, in a few plain words. */
export function pinJob(name: string): string {
  const extra: Record<string, string> = { D0: 'also RX, shared with USB', D1: 'also TX, shared with USB', D2: 'interrupt 0', D3: 'interrupt 1, PWM', D10: 'PWM, SPI SS', D11: 'PWM, SPI MOSI', D12: 'SPI MISO', D13: 'SPI SCK and the L LED', A4: 'also SDA', A5: 'also SCL',
    '5V': '5 V out to your circuit', '3V3': '3.3 V out, 50 mA at most', VIN: 'the barrel jack voltage', IOREF: 'tells shields the logic level (5 V)', RESET: 'pull LOW to restart the program', AREF: 'reference for analogRead', SCL: 'I2C clock (same as A5)', SDA: 'I2C data (same as A4)', NC: 'not connected' };
  return PIN_WORDS[pinType(name)] + (extra[name] ? ', ' + extra[name] : '');
}

export interface UnoPart { n: number; id: string; name: string; words: string; warn: string; meshes: string[]; at?: [number, number]; hint: string }
// at: board coordinates in mm (from the lower-left corner, USB on the left), for parts that share one mesh
export const UNO_PARTS: UnoPart[] = [
  { n: 1, id: 'chip', name: 'ATmega328P microcontroller', meshes: ['chip', 'chip_pins', 'chip_socket'], words: 'The brain. It holds your program in its flash memory and switches the pins on and off.', warn: 'It sits in a socket, so a damaged chip can be swapped. Lift it out only with the power off.', hint: 'The long black chip with 28 legs.' },
  { n: 2, id: 'usb', name: 'USB-B socket', meshes: ['usb', 'usb_port'], words: 'Brings 5 V from the computer and carries your program and Serial messages.', warn: 'A computer port gives about 500 mA. Big motors need their own supply.', hint: 'The big silver box on the left edge.' },
  { n: 3, id: 'jack', name: 'Barrel jack', meshes: ['barrel_jack', 'barrel_jack_hole'], words: 'Power from a battery or adapter when the board is away from the computer.', warn: 'Use 7 to 12 V. Below 7 V the board can misbehave; above 12 V it gets hot.', hint: 'The black round socket next to the USB.' },
  { n: 4, id: 'usbchip', name: 'USB chip (ATmega16U2)', meshes: ['usb_chip'], words: 'A second small chip that turns USB into the serial signal the main chip understands.', warn: 'You never program it in class. If the board vanishes from the port list, try another cable first.', hint: 'A small square chip just behind the USB socket.' },
  { n: 5, id: 'crystal', name: '16 MHz clock', meshes: ['crystal'], words: 'Ticks 16 million times a second. Every instruction and every delay() is timed from it.', warn: 'Change the clock and every delay changes too.', hint: 'A small shiny oval can near the USB chip.' },
  { n: 6, id: 'reset', name: 'Reset button', meshes: ['reset_button', 'reset_cap'], words: 'Restarts your program from the beginning of setup(). Your program stays saved.', warn: 'Reset does not erase anything; upload a new sketch to change it.', hint: 'A small button in the top left corner.' },
  { n: 7, id: 'digital', name: 'Digital pins 0 to 13', meshes: ['headers', 'header_holes'], at: [41, 50.8], words: 'Each pin can be an output (HIGH or LOW) or an input. Pins marked ~ can also do PWM.', warn: 'About 20 mA per pin. Always use a resistor with an LED.', hint: 'The long row of black sockets along the top edge.' },
  { n: 8, id: 'power', name: 'Power pins', meshes: ['headers', 'header_holes'], at: [36.8, 2.54], words: '5 V, 3.3 V, GND and VIN to feed your breadboard.', warn: 'Never join 5 V straight to GND: that is a short circuit.', hint: 'The bottom row of sockets, on the left side.' },
  { n: 9, id: 'analog', name: 'Analog inputs A0 to A5', meshes: ['headers', 'header_holes'], at: [57.2, 2.54], words: 'Measure a voltage from 0 to 5 V as a number from 0 to 1023.', warn: 'Never put more than 5 V on an analog pin.', hint: 'The bottom row of sockets, on the right side.' },
  { n: 10, id: 'icsp', name: 'ICSP header', meshes: ['icsp', 'icsp_pins'], words: 'Six pins to program the chip directly with a programmer, without the USB.', warn: 'Not needed for normal uploads.', hint: 'Six gold pins standing up near the right edge.' },
  { n: 11, id: 'on', name: 'ON light', meshes: ['led_power'], words: 'Glows green whenever the board has power.', warn: 'If it is off, check the cable before anything else.', hint: 'A tiny green light on the right.' },
  { n: 12, id: 'l', name: 'L light (pin 13)', meshes: ['led_l'], words: 'A tiny LED joined to pin 13. Blink lights it with no wiring at all.', warn: 'It may flicker during an upload. That is normal.', hint: 'A tiny orange light near the digital pins.' },
  { n: 13, id: 'caps', name: 'Smoothing capacitors', meshes: ['capacitors'], words: 'Two small cans that store charge and keep the supply steady.', warn: 'They can be warm if the board is overloaded: unplug and check your circuit.', hint: 'Two silver cans near the barrel jack.' },
];

/** Pure: which Uno part a click hit, from the mesh name and the hit point in board millimetres. */
export function partFromHit(mesh: string, xb: number, yb: number): UnoPart | null {
  if (mesh === 'headers' || mesh === 'header_holes') return UNO_PARTS.find((p) => p.id === (yb > 26.67 ? 'digital' : xb < 48.5 ? 'power' : 'analog')) || null;
  const hit = UNO_PARTS.find((p) => p.meshes.includes(mesh));
  if (hit) return hit;
  // 4.17 model: small pieces belong to the part they are named after (usb_tongue, barrel_jack_pin, reset_button_frame, crystal_mark...)
  const base = mesh.replace(/_(tongue|tabs|pins?|frame|mark|notch|dot|tops?)$/, '');
  return base !== mesh ? partFromHit(base, xb, yb) || partFromHit(base + 's', xb, yb) : null;
}

export const UNO_STATS: [string, string][] = [['Clock', '16 MHz'], ['Flash', '32 KB'], ['RAM', '2 KB'], ['Pins', '14 digital, 6 analog'], ['Logic level', '5 V'], ['Weight', '25 g']];
export const UNO_SPECS: [string, string, 'datasheet' | 'estimated'][] = [
  ['Microcontroller', 'ATmega328P (8-bit AVR)', 'datasheet'], ['Clock speed', '16 MHz', 'datasheet'], ['Flash memory', '32 KB, of which 0.5 KB holds the bootloader', 'datasheet'],
  ['SRAM and EEPROM', '2 KB SRAM, 1 KB EEPROM', 'datasheet'], ['Digital pins', '14, of which 6 can do PWM (3, 5, 6, 9, 10, 11)', 'datasheet'], ['Analog inputs', '6 (A0 to A5), 10-bit', 'datasheet'],
  ['Logic voltage', '5 V', 'datasheet'], ['Power in', 'USB 5 V, or 7 to 12 V into the barrel jack (recommended)', 'datasheet'], ['Current per pin', '20 mA (3.3 V pin: 50 mA)', 'datasheet'],
  ['Interfaces', 'UART on 0 and 1, I2C on A4 and A5, SPI on 10 to 13', 'datasheet'], ['Size and weight', '68.6 x 53.4 mm, 25 g', 'datasheet']];
export const UNO_STRENGTHS = ['Hard to break and easy to swap the chip.', 'Most tutorials and shields are made for it.', '5 V pins work straight away with most kit parts.', 'Upload with one USB cable, no extra tools.'];
export const UNO_WATCH = ['About 20 mA per pin: drive motors through a transistor or the L293D.', 'Power a servo from 5 V only if it is a small one, and move it slowly.', 'Pins 0 and 1 are shared with the USB: leave them free while uploading.', '3.3 V modules may need a level shifter on their inputs.', 'Only 2 KB of RAM: long text in a sketch fills it quickly.'];
export const UNO_CODE = `// Blink: the L light on pin 13 turns on and off every second
void setup() {               // runs once, when the board starts
  pinMode(13, OUTPUT);       // pin 13 will send power out
}

void loop() {                // runs again and again, for ever
  digitalWrite(13, HIGH);    // turn the light on (5 V)
  delay(1000);               // wait 1000 ms = 1 second
  digitalWrite(13, LOW);     // turn the light off (0 V)
  delay(1000);               // wait another second
}`;
export const UNO_IDEAS = ['Traffic light with a crossing button (session 2)', 'Street lamp that turns on in the dark (LDR on A0)', 'Comfort monitor with the TMP36 on A1', 'Level-crossing barrier with a servo and a buzzer', 'Colour-mixing lamp with the RGB LED'];
export const UNO_FACTS = ['"Uno" means "one" in Italian. It was named for version 1.0 of the Arduino software in 2010.', 'Arduino started in Ivrea, Italy, as a cheap board for design students.', 'The board is open hardware: anyone may read its circuit and make their own.'];

/** Pure: the quiz score. Only first-try answers with no hint count. */
export function quizScore(log: { tries: number; hint: boolean; skipped: boolean }[]): number {
  return log.filter((q) => q.tries === 1 && !q.hint && !q.skipped).length;
}
/** The six quiz questions, in a fixed order so classes can compare scores. */
export const QUIZ_IDS = ['chip', 'crystal', 'usb', 'analog', 'reset', 'l'];

// ---------------------------------------------------------------- compare tables (pure data)
export const WHICH_SENSOR: { part: string; name: string; senses: string; pin: string; read: string; tip: string }[] = [
  { part: 'ldr', name: 'Light sensor (LDR)', senses: 'How bright it is', pin: 'Analog (A0 to A5)', read: 'analogRead(), with a 10 kΩ resistor as a divider', tip: 'Dark gives a low number with the LDR on the 5 V side.' },
  { part: 'tmp36', name: 'TMP36', senses: 'Temperature', pin: 'Analog', read: 'analogRead(), then (mV - 500) / 10 = °C', tip: 'Flat face toward you: legs are +Vs, Vout, GND.' },
  { part: 'tilt_sensor', name: 'Tilt sensor', senses: 'Standing up or lying down', pin: 'Digital', read: 'digitalRead() with INPUT_PULLUP', tip: 'It bounces: wait a few ms before trusting a change.' },
  { part: 'potentiometer', name: 'Potentiometer', senses: 'How far you turn the knob', pin: 'Analog', read: 'analogRead(), 0 to 1023', tip: 'Outer legs to 5 V and GND, middle leg to the pin.' },
  { part: 'push_button', name: 'Push button', senses: 'Pressed or not', pin: 'Digital', read: 'digitalRead() with a pull-down resistor or INPUT_PULLUP', tip: 'A floating pin reads random values: always pull it up or down.' }];
export const WHICH_OUTPUT: { part: string; name: string; does: string; pin: string; needs: string; code: string }[] = [
  { part: 'led_red', name: 'LED', does: 'Gives light', pin: 'Digital, or PWM to dim', needs: 'A 220 Ω resistor', code: 'digitalWrite() or analogWrite()' },
  { part: 'piezo_pkm22epp', name: 'Piezo', does: 'Makes a tone', pin: 'Digital', needs: 'Nothing extra', code: 'tone(pin, hertz)' },
  { part: 'servo_sm_s2309s', name: 'Servo', does: 'Turns to an angle, 0 to 180°', pin: 'PWM (9 is common)', needs: 'A capacitor across its power helps', code: 'Servo library: write(angle)' },
  { part: 'dc_motor_280', name: 'DC motor', does: 'Spins', pin: 'PWM through a transistor', needs: 'MOSFET or L293D, a diode, its own battery', code: 'analogWrite() for speed' },
  { part: 'lcd_jhd659', name: 'LCD 16 x 2', does: 'Shows two lines of text', pin: '6 digital pins', needs: 'A potentiometer for contrast, a 220 Ω for the backlight', code: 'LiquidCrystal library: print()' }];

// ---------------------------------------------------------------- page
export interface UnoApi { ready: Promise<void>; flyTo(n: number): void; selected(): number; view(name: 'three' | 'top' | 'bottom' | 'front'): void; labels(on?: boolean): boolean; apart(on?: boolean): boolean;
  pinAt(name: string): { x: number; y: number } | null; hover(): string; quiz: { start(): void; ask(): string | null; answer(id: string): boolean; hint(): string; skip(): void; score(): number; done(): boolean }; dispose(): void }

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' } as Record<string, string>)[c]);
const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export function startUnoPage(root: HTMLElement, opts: { base?: string; openPart?: (id: string) => void; onLog?: (what: string, data?: Record<string, unknown>) => void } = {}): UnoApi {
  const base = opts.base || './parts/';
  root.innerHTML = `
<article class="uno" aria-labelledby="unoName">
 <header class="uno-hero"><p class="uno-maker">Arduino · Italy · 2010 <span class="uno-level">Beginner</span></p><h3 id="unoName">Arduino Uno R3</h3>
  <p class="uno-tag">The board in your kit: tough, simple and ready for your first circuit.</p>
  <button type="button" class="btn" id="unoBench">Open on the workbench</button></header>
 <div class="uno-main">
  <div class="uno-viewcol">
   <div class="uno-stage"><canvas id="unoView" class="uno-view" role="img" aria-label="3D model of the Arduino Uno R3" tabindex="0"></canvas><div class="uno-labels" id="unoLabels" aria-hidden="true"></div><div class="uno-tip" id="unoTip" role="status" aria-live="polite"></div></div>
   <div class="uno-ctl" role="toolbar" aria-label="Model controls">
    <button type="button" class="kit-chip" data-view="three" aria-pressed="true">3/4</button><button type="button" class="kit-chip" data-view="top" aria-pressed="false">Top</button><button type="button" class="kit-chip" data-view="bottom" aria-pressed="false">Bottom</button><button type="button" class="kit-chip" data-view="front" aria-pressed="false">Front</button>
    <button type="button" class="kit-chip" id="unoSpin" aria-pressed="false">Rotate</button><button type="button" class="kit-chip" id="unoLab" aria-pressed="true">Labels</button><button type="button" class="kit-chip" id="unoApart" aria-pressed="false">Take it apart</button><button type="button" class="kit-chip" id="unoQuizGo">Find the part</button></div>
   <p class="note">Drag to turn, scroll to zoom. Point at a pin to see its name.</p>
   <section class="uno-quiz" id="unoQuiz" hidden aria-labelledby="unoQH"><h4 id="unoQH">Find the part</h4><p class="uno-ask" id="unoAsk" role="status" aria-live="polite"></p>
    <div class="ctlrow"><button type="button" class="btn small" id="unoHint">Hint</button><button type="button" class="btn small" id="unoSkip">Skip and show me</button></div>
    <p class="note" id="unoQNote">Click the part on the model, or press its row in the list. Only first tries with no hint score.</p></section>
  </div>
  <div class="uno-text">
   <section aria-labelledby="unoH3"><h4 id="unoH3">In short</h4><p>The Uno runs one program, over and over. It reads switches and sensors on its pins and switches lights, buzzers and motors. Plug it into a computer with one USB cable to upload a sketch.</p>
    <ul class="uno-stats">${UNO_STATS.map(([k, v]) => `<li><b>${v}</b><span>${k}</span></li>`).join('')}</ul></section>
   <section aria-labelledby="unoH4"><h4 id="unoH4">Specs in plain words</h4><table class="uno-specs"><tbody>${UNO_SPECS.map(([k, v, st]) => `<tr><th scope="row">${k}</th><td>${v} <span class="kit-badge ${st}">${st === 'datasheet' ? 'From the datasheet' : 'Typical'}</span></td></tr>`).join('')}</tbody></table></section>
   <section aria-labelledby="unoH5"><h4 id="unoH5">What is on the board</h4><ol class="uno-parts" id="unoParts">${UNO_PARTS.map((p) => `<li><button type="button" data-n="${p.n}" aria-pressed="false"><span class="uno-num">${p.n}</span><b>${p.name}</b><span>${p.words}</span><em>${p.warn}</em></button></li>`).join('')}</ol></section>
  </div>
 </div>
 <div class="uno-more">
  <section aria-labelledby="unoH6"><h4 id="unoH6">Strengths and watch out</h4><div class="uno-two"><div><h5>Strengths</h5><ul>${UNO_STRENGTHS.map((x) => `<li>${x}</li>`).join('')}</ul></div><div><h5>Watch out</h5><ul class="uno-watch">${UNO_WATCH.map((x) => `<li>${x}</li>`).join('')}</ul></div></div></section>
  <section aria-labelledby="unoH7"><h4 id="unoH7">Pins</h4><ul class="uno-legend">${(Object.keys(PIN_WORDS) as PinType[]).map((k) => `<li><i style="background:${PIN_COLOURS[k]}"></i>${PIN_WORDS[k]}</li>`).join('')}</ul>
   <p class="note">Every pin on the model has its colour. Point at one to read its name and job. PWM pins have a ~ printed next to the number on the real board.</p></section>
  <section aria-labelledby="unoH8"><h4 id="unoH8">First code</h4><pre class="uno-code"><code>${esc(UNO_CODE)}</code></pre><button type="button" class="btn small" id="unoCopy">Copy the code</button> <span class="note" id="unoCopied" role="status"></span></section>
  <section aria-labelledby="unoH9"><h4 id="unoH9">Where it shines</h4><ul>${UNO_IDEAS.map((x) => `<li>${x}</li>`).join('')}</ul></section>
  <section aria-labelledby="unoH10"><h4 id="unoH10">Facts</h4><ul>${UNO_FACTS.map((x) => `<li>${x}</li>`).join('')}</ul></section>
  <section aria-labelledby="unoH12"><h4 id="unoH12">Compare the boards</h4><p class="note">How the Uno stacks up. Open Compare at the top of this page for the sensor and output tables too.</p><div class="cs-scroll" id="unoCompare"></div></section>
 </div>
</article>`;
  const $ = <T extends HTMLElement = HTMLElement>(s: string) => root.querySelector<T>(s)!;
  boardTable($('#unoCompare'), opts.openPart);
  const log = (w: string, d?: Record<string, unknown>) => { try { opts.onLog?.(w, d); } catch { /* logging must never break the page */ } };

  // ---- 3D
  const canvas = $<HTMLCanvasElement>('#unoView');
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  r.toneMapping = THREE.ACESFilmicToneMapping; r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  const scene = new THREE.Scene(); studioLight(r, scene, new WeakMap());
  const cam = new THREE.PerspectiveCamera(30, 4 / 3, 1, 2000);
  const BW = 68.58, BD = 53.34, cx = BW / 2, cy = BD / 2, T = 1.6;
  const toWorld = (xb: number, yb: number, y = T + 4) => new THREE.Vector3(xb - cx, y, -(yb - cy));
  let model: THREE.Group | null = null; const meshes = new Map<string, THREE.Mesh>(); const home = new Map<string, THREE.Vector3>();
  let pins: { name: string; p: THREE.Vector3 }[] = [];
  let yaw = 0.55, pitch = 0.62, dist = 150, target = new THREE.Vector3(), want = { yaw, pitch, dist, target: target.clone() };
  let spin = false, showLabels = true, apart = false, apartK = 0, sel = 0, hoverName = '', raf = 0, gone = false;
  const marker = new THREE.Mesh(new THREE.TorusGeometry(4, 0.45, 8, 32), new THREE.MeshBasicMaterial({ color: 0xffd34d }));
  marker.rotation.x = Math.PI / 2; marker.visible = false; scene.add(marker);
  const labelsEl = $('#unoLabels'), tip = $('#unoTip');
  const centreOf = (p: UnoPart) => {
    if (p.at) return toWorld(p.at[0], p.at[1], T + 9);
    const b = new THREE.Box3(); for (const m of p.meshes) { const o = meshes.get(m); if (o) b.expandByObject(o); }
    return b.isEmpty() ? new THREE.Vector3() : b.getCenter(new THREE.Vector3());
  };
  const glowPart = (p: UnoPart | null) => {
    for (const m of meshes.values()) { const mm = m.material as THREE.MeshStandardMaterial; if (mm.emissive) mm.emissiveIntensity = 0; }
    marker.visible = false; if (!p) return;
    if (p.at) { marker.position.copy(centreOf(p)); marker.visible = true; return; }
    for (const n of p.meshes) { const o = meshes.get(n); const mm = o?.material as THREE.MeshStandardMaterial | undefined; if (mm?.emissive) { mm.emissive.set(0xffd34d); mm.emissiveIntensity = 0.55; } }
  };

  const ready = new GLTFLoader().loadAsync(base + 'arduino_uno.glb').then((g) => {
    if (gone) return;
    model = g.scene; polish(model);
    model.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.material = (m.material as THREE.Material).clone(); meshes.set(m.name, m); home.set(m.name, m.position.clone()); } });
    scene.add(model, softShadow(model));
    const ud = model.userData as { pins?: { name: string; x: number; z: number; yTop: number }[] };
    pins = (ud.pins || []).map((q) => ({ name: q.name, p: new THREE.Vector3(q.x, q.yTop + 0.25, q.z) }));
    // coloured pin caps, one instanced mesh per pin type
    const byType = new Map<PinType, THREE.Vector3[]>();
    for (const q of pins) { const t = pinType(q.name); if (!byType.has(t)) byType.set(t, []); byType.get(t)!.push(q.p); }
    for (const [t, list] of byType) {
      const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1.5, 0.35, 1.5), new THREE.MeshBasicMaterial({ color: PIN_COLOURS[t] }), list.length);
      list.forEach((p, i) => im.setMatrixAt(i, new THREE.Matrix4().makeTranslation(p.x, p.y, p.z))); im.name = 'pins_' + t; scene.add(im);
    }
    const box = new THREE.Box3().setFromObject(model); target = box.getCenter(new THREE.Vector3()); want.target = target.clone();
    dist = want.dist = box.getSize(new THREE.Vector3()).length() * 1.45;
    buildLabels(); kick();
  });

  // ---- labels and pins under the pointer
  const buildLabels = () => { labelsEl.innerHTML = UNO_PARTS.map((p) => `<span class="uno-lbl" data-n="${p.n}">${p.n}</span>`).join(''); };
  const project = (v: THREE.Vector3) => { const q = v.clone().project(cam); return { x: (q.x * 0.5 + 0.5) * canvas.clientWidth, y: (-q.y * 0.5 + 0.5) * canvas.clientHeight, front: q.z < 1 }; };
  const placeLabels = () => {
    labelsEl.hidden = !showLabels;
    if (!showLabels) return;
    for (const el of Array.from(labelsEl.children) as HTMLElement[]) {
      const p = UNO_PARTS[+el.dataset.n! - 1], s = project(centreOf(p).add(new THREE.Vector3(0, apartK * offsetFor(p), 0)));
      el.style.transform = `translate(${s.x - 11}px,${s.y - 11}px)`; el.classList.toggle('on', p.n === sel);
    }
  };
  const offsetFor = (p: UnoPart) => (p.at ? 0 : 10 + (p.n % 5) * 4);

  // ---- camera
  const VIEWS = { three: { yaw: 0.55, pitch: 0.62 }, top: { yaw: 0, pitch: 1.5 }, bottom: { yaw: 0, pitch: -1.5 }, front: { yaw: 0, pitch: 0.12 } };
  const place = () => { cam.position.set(target.x + dist * Math.cos(pitch) * Math.sin(yaw), target.y + dist * Math.sin(pitch), target.z + dist * Math.cos(pitch) * Math.cos(yaw)); cam.up.set(0, 1, 0); cam.lookAt(target); };
  const resize = () => { const w = canvas.clientWidth || 640, h = Math.round(w * 0.75); r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); };
  // 4.17: easing by time, not by frame, so a slow laptop settles as quickly as a fast one (0.14 per 60 fps frame)
  let k = 0.14, lastT = 0;
  const ease = (a: number, b: number) => a + (b - a) * (reduced() ? 1 : k);
  const frame = (t: number = performance.now()) => {
    raf = 0; if (gone) return;
    const dt = lastT ? Math.min(250, Math.max(1, t - lastT)) : 16.7; lastT = t;
    k = 1 - Math.pow(0.86, dt / 16.7);
    if (spin) want.yaw += 0.006 * dt / 16.7;
    yaw = ease(yaw, want.yaw); pitch = ease(pitch, want.pitch); dist = ease(dist, want.dist); target.lerp(want.target, reduced() ? 1 : k);
    apartK = ease(apartK, apart ? 1 : 0);
    if (model) for (const p of UNO_PARTS) if (!p.at) for (const n of p.meshes) { const o = meshes.get(n), h = home.get(n); if (o && h) o.position.set(h.x, h.y + apartK * offsetFor(p), h.z); }
    if (marker.visible) marker.rotation.z += 0.03;
    place(); r.render(scene, cam); placeLabels();
    const moving = spin || Math.abs(yaw - want.yaw) > 1e-3 || Math.abs(pitch - want.pitch) > 1e-3 || Math.abs(dist - want.dist) > 0.05 || target.distanceTo(want.target) > 0.02 || Math.abs(apartK - (apart ? 1 : 0)) > 1e-3 || marker.visible;
    if (moving && !root.closest('[hidden]')) kick(); else lastT = 0;
  };
  const kick = () => { if (!raf && !gone) raf = requestAnimationFrame(frame); };
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => { resize(); kick(); }) : null; ro?.observe(canvas); resize();

  let drag: { x: number; y: number; moved: number } | null = null;
  canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, moved: 0 }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => {
    if (drag) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.moved += Math.abs(dx) + Math.abs(dy); want.yaw -= dx * 0.01; want.pitch = Math.max(-1.5, Math.min(1.5, want.pitch + dy * 0.01)); drag.x = e.clientX; drag.y = e.clientY; kick(); return; }
    const rc = canvas.getBoundingClientRect(); showPinNear(e.clientX - rc.left, e.clientY - rc.top);
  });
  canvas.addEventListener('pointerup', (e) => { const was = drag; drag = null; if (was && was.moved < 6) clickAt(e.clientX, e.clientY); });
  canvas.addEventListener('pointerleave', () => { if (!quizOn()) tip.textContent = ''; hoverName = ''; });
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); want.dist = Math.max(40, Math.min(400, want.dist * (e.deltaY < 0 ? 0.9 : 1.1))); kick(); }, { passive: false });
  canvas.addEventListener('keydown', (e) => {
    const k: Record<string, () => void> = { ArrowLeft: () => { want.yaw += 0.15; }, ArrowRight: () => { want.yaw -= 0.15; }, ArrowUp: () => { want.pitch = Math.min(1.5, want.pitch + 0.15); }, ArrowDown: () => { want.pitch = Math.max(-1.5, want.pitch - 0.15); }, '+': () => { want.dist *= 0.87; }, '-': () => { want.dist /= 0.87; } };
    const f = k[e.key]; if (f) { e.preventDefault(); f(); kick(); }
  });
  const showPinNear = (x: number, y: number) => {
    let best = '', bd = 12;
    for (const q of pins) { const s = project(q.p); const d = Math.hypot(s.x - x, s.y - y); if (s.front && d < bd) { bd = d; best = q.name; } }
    hoverName = best;
    if (best) tip.textContent = `${best.replace(/^GND\d$/, 'GND')}: ${pinJob(best)}`; else if (!quizOn()) tip.textContent = '';
  };
  const ray = new THREE.Raycaster();
  const clickAt = (cx2: number, cy2: number) => {
    if (!model) return;
    const rc = canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((cx2 - rc.left) / rc.width) * 2 - 1, -((cy2 - rc.top) / rc.height) * 2 + 1), cam);
    const hit = ray.intersectObject(model, true).find((h) => !/^silk_|^pcb$/.test(h.object.name)) || ray.intersectObject(model, true)[0];
    if (!hit) return;
    let p: UnoPart | null = null;
    for (let o: THREE.Object3D | null = hit.object; o && !p && o !== model; o = o.parent) p = partFromHit(o.name, hit.point.x + cx, -hit.point.z + cy);   // a printed chip top belongs to its chip
    if (quizOn()) { if (p) quiz.answer(p.id); else ask.textContent = 'That is the board itself. ' + (question() ? 'Find: ' + question()!.name : ''); return; }
    if (p) flyTo(p.n);
  };

  // ---- parts list
  const partBtns = Array.from(root.querySelectorAll<HTMLButtonElement>('#unoParts button'));
  const flyTo = (n: number) => {
    const p = UNO_PARTS[n - 1]; if (!p) return;
    sel = n; partBtns.forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.n! === n)));
    glowPart(p); want.target = centreOf(p); want.dist = 75; kick();
    tip.textContent = `${p.n}. ${p.name}`; log('uno-part', { n });
  };
  partBtns.forEach((b) => b.addEventListener('click', () => { const p = UNO_PARTS[+b.dataset.n! - 1]; if (quizOn()) quiz.answer(p.id); else flyTo(p.n); }));

  // ---- controls
  const views = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-view]'));
  const view = (v: keyof typeof VIEWS) => { want.yaw = VIEWS[v].yaw; want.pitch = VIEWS[v].pitch; want.target = model ? new THREE.Box3().setFromObject(model).getCenter(new THREE.Vector3()) : new THREE.Vector3(); want.dist = 150; views.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === v))); kick(); };
  views.forEach((b) => b.addEventListener('click', () => view(b.dataset.view as keyof typeof VIEWS)));
  const toggle = (id: string, get: () => boolean, set: (v: boolean) => void) => { const b = $(id); b.addEventListener('click', () => { set(!get()); b.setAttribute('aria-pressed', String(get())); kick(); }); return b; };
  toggle('#unoSpin', () => spin, (v) => { spin = v && !reduced(); });
  const labBtn = toggle('#unoLab', () => showLabels, (v) => { showLabels = v; labelsEl.hidden = !v; });
  const apartBtn = toggle('#unoApart', () => apart, (v) => { apart = v; log('uno-apart', { on: v }); });
  $('#unoBench').addEventListener('click', () => { document.querySelector<HTMLElement>('[role=tab][data-tab="bench"]')?.click(); });
  $('#unoCopy').addEventListener('click', async () => { try { await navigator.clipboard.writeText(UNO_CODE); $('#unoCopied').textContent = 'Copied.'; } catch { $('#unoCopied').textContent = 'Select the code and copy it.'; } });

  // ---- Find the part
  const qBox = $('#unoQuiz'), ask = $('#unoAsk');
  let qi = -1; let qlog: { tries: number; hint: boolean; skipped: boolean }[] = [];
  const quizOn = () => !qBox.hidden && qi >= 0 && qi < QUIZ_IDS.length;
  const question = () => (qi >= 0 && qi < QUIZ_IDS.length ? UNO_PARTS.find((p) => p.id === QUIZ_IDS[qi])! : null);
  const showQ = () => {
    const q = question();
    if (!q) { const s = quizScore(qlog); ask.textContent = `Finished! You found ${s} of ${QUIZ_IDS.length} on the first try with no hint.`; log('uno-quiz', { score: s }); glowPart(null); return; }
    ask.textContent = `Question ${qi + 1} of ${QUIZ_IDS.length}: find the ${q.name}.`;
  };
  const next = () => { qi++; glowPart(null); showQ(); };
  const quiz = {
    start() { qBox.hidden = false; qi = -1; qlog = QUIZ_IDS.map(() => ({ tries: 0, hint: false, skipped: false })); apart = false; apartBtn.setAttribute('aria-pressed', 'false'); view('three'); next(); qBox.scrollIntoView({ block: 'nearest' }); },
    ask: () => question()?.id ?? null,
    answer(id: string) {
      const q = question(); if (!q) return false;
      qlog[qi].tries++;
      if (id === q.id) { ask.textContent = `Yes! That is the ${q.name}. ${q.words}`; flyTo(q.n); setTimeout(next, reduced() ? 300 : 1600); return true; }
      const wrong = UNO_PARTS.find((p) => p.id === id); ask.textContent = `Not that one${wrong ? `: that is the ${wrong.name}` : ''}. Try again: find the ${q.name}.`; return false;
    },
    hint() { const q = question(); if (!q) return ''; qlog[qi].hint = true; ask.textContent = 'Hint: ' + q.hint; return q.hint; },
    skip() { const q = question(); if (!q) return; qlog[qi].skipped = true; flyTo(q.n); ask.textContent = `Here it is: the ${q.name}.`; setTimeout(next, reduced() ? 300 : 1600); },
    score: () => quizScore(qlog), done: () => qi >= QUIZ_IDS.length,
  };
  $('#unoQuizGo').addEventListener('click', () => quiz.start());
  $('#unoHint').addEventListener('click', () => quiz.hint());
  $('#unoSkip').addEventListener('click', () => quiz.skip());

  return {
    ready: ready.then(() => undefined), flyTo, selected: () => sel, view,
    labels(on) { if (on !== undefined) { showLabels = on; labBtn.setAttribute('aria-pressed', String(on)); kick(); } return showLabels; },
    apart(on) { if (on !== undefined) { apart = on; apartBtn.setAttribute('aria-pressed', String(on)); kick(); } return apart; },
    pinAt(name) { const q = pins.find((x) => x.name === name); if (!q) return null; place(); const s = project(q.p); return { x: s.x, y: s.y }; },
    hover: () => hoverName, quiz,
    dispose() { gone = true; ro?.disconnect(); if (raf) cancelAnimationFrame(raf); r.dispose(); },
  };
}

// ---------------------------------------------------------------- compare tables
function boardTable(el: HTMLElement, openPart?: (id: string) => void) {
  el.innerHTML = `<table class="cs-table"><thead><tr><th scope="col">Board</th><th scope="col">Chip</th><th scope="col">Clock</th><th scope="col">Flash</th><th scope="col">RAM</th><th scope="col">ADC</th><th scope="col">Logic</th><th scope="col">Checked</th></tr></thead><tbody>${
    BOARDS.map((b) => `<tr><th scope="row">${b.part && openPart ? `<button type="button" class="linkbtn" data-part="${b.part}">${b.name}</button>` : b.name}</th><td>${b.chip}</td><td>${b.clock}</td><td>${b.flash}</td><td>${b.ram}</td><td>${b.adc}</td><td${b.logic === '3.3 V' ? ' class="cs-warn"' : ''}>${b.logic}</td><td><span class="cs-badge ${b.check.state}">${badgeText(b)}</span></td></tr>`).join('')}</tbody></table>`;
  if (openPart) el.querySelectorAll<HTMLButtonElement>('[data-part]').forEach((b) => b.addEventListener('click', () => openPart(b.dataset.part!)));
}

export function startCompare(root: HTMLElement, openPart?: (id: string) => void): void {
  const link = (part: string, name: string) => (openPart ? `<button type="button" class="linkbtn" data-part="${part}">${name}</button>` : name);
  root.innerHTML = `
<section class="cmp" aria-labelledby="cmpH1"><h3 id="cmpH1">Which sensor?</h3><p class="note">Pick the part that senses what your project needs. Press a name to see it in 3D.</p>
 <div class="cs-scroll"><table class="cs-table"><thead><tr><th scope="col">Part</th><th scope="col">Senses</th><th scope="col">Uno pin</th><th scope="col">How to read it</th><th scope="col">Good to know</th></tr></thead>
 <tbody>${WHICH_SENSOR.map((s) => `<tr><th scope="row">${link(s.part, s.name)}</th><td>${s.senses}</td><td>${s.pin}</td><td>${s.read}</td><td>${s.tip}</td></tr>`).join('')}</tbody></table></div></section>
<section class="cmp" aria-labelledby="cmpH2"><h3 id="cmpH2">Which output?</h3>
 <div class="cs-scroll"><table class="cs-table"><thead><tr><th scope="col">Part</th><th scope="col">Does</th><th scope="col">Uno pin</th><th scope="col">Also needs</th><th scope="col">Code</th></tr></thead>
 <tbody>${WHICH_OUTPUT.map((s) => `<tr><th scope="row">${link(s.part, s.name)}</th><td>${s.does}</td><td>${s.pin}</td><td>${s.needs}</td><td><code>${s.code}</code></td></tr>`).join('')}</tbody></table></div>
 <p class="note"><b>Warning:</b> motors and servos can pull more current than a pin gives. Use a transistor or driver and their own battery.</p></section>
<section class="cmp" aria-labelledby="cmpH3"><h3 id="cmpH3">Which board?</h3><div class="cs-scroll" id="cmpBoards"></div>
 <p class="note">Never put 5 V into a pin of a 3.3 V board. Every row was checked against the maker's datasheet; see the chip page for the sources.</p></section>`;
  boardTable(root.querySelector<HTMLElement>('#cmpBoards')!, openPart);
  if (openPart) root.querySelectorAll<HTMLButtonElement>('.cmp table [data-part]').forEach((b) => { if (!b.closest('#cmpBoards')) b.addEventListener('click', () => openPart(b.dataset.part!)); });
}
