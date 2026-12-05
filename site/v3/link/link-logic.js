// Board Talk: the rules for two boards talking over serial (UART) or I2C, with no page code, so Node can test them.
// Boards: Arduino Uno (5 V), ESP32 DevKit (3.3 V), Raspberry Pi Pico 2 W (3.3 V).
// Pins follow the usual Arduino and MicroPython defaults; check the board's own pin map before wiring for real.
// © 2026 Parminder Singh. All rights reserved.

export const BOARDS = {
  uno: { id: 'uno', name: 'Arduino Uno', volts: 5, who: 'watt',
    pins: { tx: 'D11', rx: 'D10', sda: 'A4', scl: 'A5', gnd: 'GND', pwr: '5V' },
    note: 'Serial uses SoftwareSerial on D10 (RX) and D11 (TX), so D0 and D1 stay free for the USB cable.' },
  esp32: { id: 'esp32', name: 'ESP32 DevKit', volts: 3.3, who: 'zip',
    pins: { tx: 'GPIO17', rx: 'GPIO16', sda: 'GPIO21', scl: 'GPIO22', gnd: 'GND', pwr: '3V3' },
    note: 'Serial2 on GPIO16 (RX) and GPIO17 (TX). Pins take 3.3 V at most.' },
  pico: { id: 'pico', name: 'Pico 2 W', volts: 3.3, who: 'lumi',
    pins: { tx: 'GP0', rx: 'GP1', sda: 'GP4', scl: 'GP5', gnd: 'GND', pwr: '3V3' },
    note: 'UART0 on GP0 (TX) and GP1 (RX), I2C0 on GP4 (SDA) and GP5 (SCL). Class rule: 3.3 V only.' },
};
export const ROLES = ['tx', 'rx', 'sda', 'scl', 'gnd', 'pwr'];
export const ROLE_NAME = { tx: 'TX (talks)', rx: 'RX (listens)', sda: 'SDA (I2C data)', scl: 'SCL (I2C clock)', gnd: 'GND (0 V)', pwr: 'power' };
export const VIA = { '': 'straight wire', divider: 'voltage divider (1 kΩ + 2 kΩ)', shifter: 'level shifter module' };
export const BAUDS = [9600, 19200, 57600, 115200];
export const ADDR = 8;

/** A pin end is "a.tx" or "b.gnd" (side a or b, then the role). */
const side = (end) => end.split('.')[0], role = (end) => end.split('.')[1];
const key = (w) => [w.a, w.b].sort().join('|');
const has = (wires, x, y) => wires.find((w) => key(w) === [x, y].sort().join('|'));

/** Adds a wire between two pin ends, or returns the list unchanged with a reason. Same-board wires are refused. */
export function addWire(wires, a, b, via = '') {
  if (!/^[ab]\.(tx|rx|sda|scl|gnd|pwr)$/.test(a) || !/^[ab]\.(tx|rx|sda|scl|gnd|pwr)$/.test(b)) return { wires, why: 'unknown pin' };
  if (side(a) === side(b)) return { wires, why: 'Both ends are on the same board. Join a pin on one board to a pin on the other.' };
  if (has(wires, a, b)) return { wires, why: 'That wire is already there.' };
  return { wires: [...wires, { a, b, via: VIA[via] !== undefined ? via : '' }], why: '' };
}
export const removeWire = (wires, i) => wires.filter((_, k) => k !== i);
export const setVia = (wires, i, via) => wires.map((w, k) => (k === i ? { ...w, via: VIA[via] !== undefined ? via : '' } : w));

/** Ready-made wirings. kind 'uart' or 'i2c'; safe adds the right parts for mixed voltages. */
export function preset(kind, safe = true) {
  if (kind === 'uart') return [{ a: 'a.tx', b: 'b.rx', via: '' }, { a: 'b.tx', b: 'a.rx', via: '' }, { a: 'a.gnd', b: 'b.gnd', via: '' }].map((w) => ({ ...w, via: safe ? 'auto' : '' }));
  if (kind === 'i2c') return [{ a: 'a.sda', b: 'b.sda', via: '' }, { a: 'a.scl', b: 'b.scl', via: '' }, { a: 'a.gnd', b: 'b.gnd', via: '' }].map((w) => ({ ...w, via: safe ? 'auto' : '' }));
  return [];
}
/** Replaces via 'auto' with what this pair of boards needs (a divider for 5 V into 3.3 V serial, a shifter for mixed I2C). */
export function settle(wires, A, B) {
  const v = { a: BOARDS[A].volts, b: BOARDS[B].volts }, mixed = v.a !== v.b;
  return wires.map((w) => {
    if (w.via !== 'auto') return w;
    const r = role(w.a), from = role(w.a) === 'tx' ? side(w.a) : role(w.b) === 'tx' ? side(w.b) : '';
    if (!mixed || r === 'gnd') return { ...w, via: '' };
    if (r === 'sda' || r === 'scl') return { ...w, via: 'shifter' };
    return { ...w, via: from && v[from] === 5 ? 'divider' : '' };
  });
}

/** Reads the wiring. Returns the mode, which way messages can go, and problems (danger, error, warn, info) with fixes. */
export function analyse(wires, A, B, setup = {}) {
  const bd = { a: BOARDS[A], b: BOARDS[B] }, problems = [], say = (level, code, text, fix) => problems.push({ level, code, text, fix });
  const pairs = wires.map((w) => ({ w, r: [role(w.a), role(w.b)].sort().join('-'), ends: [w.a, w.b] }));
  const gnd = pairs.some((p) => p.r === 'gnd-gnd');
  const uartWires = pairs.filter((p) => ['rx-tx', 'tx-tx', 'rx-rx'].includes(p.r));
  const i2cWires = pairs.filter((p) => ['sda-sda', 'scl-scl', 'scl-sda'].includes(p.r));
  const mode = uartWires.length && !i2cWires.length ? 'uart' : i2cWires.length && !uartWires.length ? 'i2c' : uartWires.length ? 'mixed' : 'none';
  const dirs = { ab: false, ba: false };

  for (const p of pairs) {
    const [x, y] = p.ends, rx = role(x), ry = role(y);
    if (p.r === 'pwr-pwr') {
      if (bd[side(x)].volts !== bd[side(y)].volts) say('danger', 'power-mix', `${bd[side(x)].name} ${bd[side(x)].pins.pwr} is joined to ${bd[side(y)].name} ${bd[side(y)].pins.pwr}. A 5 V supply pushed into a 3.3 V supply can damage both boards.`, 'Remove this wire. Power each board from its own USB cable and share only GND.');
      else say('warn', 'power-join', 'Two power pins are joined. Two supplies fighting each other can heat a regulator.', 'Remove it unless one board is meant to power the other. Share only GND.');
    } else if (['gnd-gnd', 'rx-tx', 'tx-tx', 'rx-rx', 'sda-sda', 'scl-scl', 'scl-sda'].indexOf(p.r) < 0) {
      say('error', 'odd-wire', `${pinLabel(x, A, B)} to ${pinLabel(y, A, B)} does nothing useful.`, 'Serial joins TX to RX. I2C joins SDA to SDA and SCL to SCL. Both need GND to GND.');
    }
    if (p.r === 'tx-tx') say('error', 'tx-tx', 'TX is joined to TX: two talkers and no listener.', 'Cross the wires: TX of one board goes to RX of the other.');
    if (p.r === 'rx-rx') say('error', 'rx-rx', 'RX is joined to RX: two listeners and no talker.', 'Cross the wires: TX of one board goes to RX of the other.');
    if (p.r === 'scl-sda') say('error', 'i2c-cross', 'SDA is joined to SCL. I2C does not cross over like serial.', 'Join SDA to SDA and SCL to SCL.');
    if (p.r === 'rx-tx') {
      const t = rx === 'tx' ? x : y, r = rx === 'tx' ? y : x, from = side(t), to = side(r);
      dirs[from + to] = true;
      if (bd[from].volts === 5 && bd[to].volts < 5) {
        if (!p.w.via) say('danger', 'over-volt', `${bd[from].name} TX sends 5 V into ${bd[to].name} RX, which takes 3.3 V at most. It may work for a while, then the pin can fail for good.`, 'Put a voltage divider on this wire (1 kΩ from TX, 2 kΩ to GND gives about 3.3 V), or use a level shifter module.');
      } else if (bd[from].volts < 5 && bd[to].volts === 5 && !p.w.via) {
        say('info', 'low-high', `${bd[to].name} reads ${bd[from].name}'s 3.3 V as HIGH (it needs at least 3.0 V), so this works with a small margin.`, 'For long wires or noisy rooms, a level shifter gives more margin.');
      }
      if (p.w.via === 'divider' && bd[from].volts < 5) say('warn', 'divider-low', `A divider on a 3.3 V signal brings it down to about 2.2 V, which ${bd[to].name} may not read as HIGH.`, 'Use a straight wire here. A divider is only for 5 V going into 3.3 V.');
    }
    if ((p.r === 'sda-sda' || p.r === 'scl-scl') && bd.a.volts !== bd.b.volts && p.w.via !== 'shifter') {
      say('warn', 'i2c-mix', `I2C between a 5 V board and a 3.3 V board without a level shifter. The Uno's Wire library turns on pull-ups to 5 V, which push the ${bd.a.volts === 5 ? bd.b.name : bd.a.name} pins past 3.3 V.`, 'Put a two-way level shifter module (for example one built on BSS138 parts) on SDA and SCL.');
    }
    if ((p.r === 'sda-sda' || p.r === 'scl-scl') && p.w.via === 'divider') say('error', 'i2c-divider', 'A voltage divider on an I2C line breaks it, because I2C data goes both ways.', 'Use a two-way level shifter module instead.');
  }
  if (mode === 'mixed') say('warn', 'mixed', 'Serial wires and I2C wires are both here. This bench shows one at a time.', 'Remove one set, or use the presets.');
  if ((mode === 'uart' || mode === 'i2c' || mode === 'mixed') && !gnd) say('error', 'no-gnd', 'No GND wire between the boards. Each board measures its signals from its own 0 V, so they do not agree on what HIGH means.', 'Join GND to GND.');
  if (mode === 'uart') {
    const ba = setup.baud || {}, x = ba.a || 9600, y = ba.b || 9600;
    if (x !== y) say('error', 'baud', `The boards use different speeds (${x} and ${y} baud), so the letters arrive as nonsense.`, 'Set the same baud on both boards.');
    for (const s of ['a', 'b']) if (bd[s].id === 'uno' && (s === 'a' ? x : y) > 57600) say('warn', 'soft-fast', `SoftwareSerial on the Uno is not reliable above 57600 baud.`, 'Use 9600 or 19200 for the Uno link.');
    if (!dirs.ab && !dirs.ba) say('error', 'no-path', 'No TX goes to an RX, so nothing can be sent.', 'Join TX of one board to RX of the other.');
  }
  let i2c = null;
  if (mode === 'i2c') {
    const sda = pairs.some((p) => p.r === 'sda-sda'), scl = pairs.some((p) => p.r === 'scl-scl');
    if (!sda || !scl) say('error', 'i2c-half', 'I2C needs both lines: SDA (data) and SCL (clock).', 'Join SDA to SDA and SCL to SCL.');
    const controller = setup.controller === 'b' ? 'b' : 'a', target = controller === 'a' ? 'b' : 'a';
    if (bd[target].id === 'pico') say('error', 'pico-target', 'In this bench the Pico is always the controller (it starts every message). Plain MicroPython code here does not act as an I2C target.', 'Make the Pico the controller: swap the roles.');
    if (!setup.pullups && !pairs.some((p) => p.w.via === 'shifter')) say('warn', 'pullups', 'I2C lines need pull-up resistors. The boards turn on weak ones inside the chip, which can fail on longer wires.', 'Add a 4.7 kΩ resistor from SDA to 3.3 V and another from SCL to 3.3 V (a level shifter module usually has them).');
    i2c = { controller, target, address: ADDR };
  }
  const order = { danger: 0, error: 1, warn: 2, info: 3 };
  problems.sort((p, q) => order[p.level] - order[q.level]);
  const blocking = problems.some((p) => p.level === 'error');
  return { mode, gnd, dirs, i2c, problems, ok: !blocking && !problems.some((p) => p.level === 'danger') && mode !== 'none', blocking };
}

export function pinLabel(end, A, B) { const s = side(end), b = BOARDS[s === 'a' ? A : B]; return `${b.name} ${b.pins[role(end)]}`; }

/** Same letters, wrong speed: a fixed scramble so tests and pupils see the same nonsense each time. */
export function garble(text) {
  const junk = '¿§¤ÿþ×øæ±¶';
  return [...String(text)].map((ch, i) => junk[(ch.charCodeAt(0) * 7 + i * 3) % junk.length]).join('');
}

/** What happens when board `from` ('a' or 'b') sends text. Returns { to, got, path, note, level }.
 *  got is null when nothing readable arrives. path lists wire indexes the message travels on (for the animation). */
export function send(from, text, wires, A, B, setup = {}) {
  const an = analyse(wires, A, B, setup), to = from === 'a' ? 'b' : 'a', msg = String(text).slice(0, 64);
  const bd = { a: BOARDS[A], b: BOARDS[B] }, path = [];
  if (!msg) return { to, got: null, path, note: 'Type a message first.', level: 'info' };
  if (an.mode === 'uart') {
    if (!an.dirs[from + to]) return { to, got: null, path, note: `No wire goes from ${bd[from].name} TX to ${bd[to].name} RX, so ${bd[to].name} hears nothing.`, level: 'error' };
    wires.forEach((w, i) => { const rs = [role(w.a), role(w.b)].sort().join('-'); const t = role(w.a) === 'tx' ? w.a : w.b;
      if ((rs === 'rx-tx' && side(t) === from) || rs === 'gnd-gnd') path.push(i); });
    if (!an.gnd) return { to, got: null, path, note: 'Without a shared GND the signal has no common 0 V. Nothing readable arrives.', level: 'error' };
    const ba = setup.baud || {};
    if ((ba.a || 9600) !== (ba.b || 9600)) return { to, got: garble(msg), path, note: 'Different baud: the bits arrive at the wrong speed and turn into nonsense.', level: 'error' };
    const danger = an.problems.find((p) => p.code === 'over-volt' && p.text.startsWith(bd[from].name));
    if (danger) return { to, got: msg, path, note: `It arrived, but ${bd[to].name}'s RX pin took 5 V. Real boards can fail like this without warning. Add a divider.`, level: 'danger' };
    return { to, got: msg, path, note: `${bd[to].name} read "${msg}" at ${(ba.a || 9600)} baud.`, level: 'ok' };
  }
  if (an.mode === 'i2c') {
    const { controller } = an.i2c;
    wires.forEach((w, i) => { const rs = [role(w.a), role(w.b)].sort().join('-'); if (['sda-sda', 'scl-scl', 'gnd-gnd'].includes(rs)) path.push(i); });
    if (from !== controller) return { to, got: null, path: [], note: `${bd[from].name} is the target here. In I2C only the controller starts a message. Swap roles to send from this board.`, level: 'error' };
    if (an.blocking) return { to, got: null, path, note: 'The I2C wiring has a problem (see the list), so the target does not answer.', level: 'error' };
    const warn = an.problems.find((p) => p.code === 'i2c-mix');
    return { to, got: msg, path, note: warn ? `Arrived at address ${ADDR}, but without a level shifter the 3.3 V board's pins are pulled toward 5 V.` : `${bd[to].name} at address ${ADDR} read "${msg}".`, level: warn ? 'warn' : 'ok' };
  }
  if (an.mode === 'mixed') return { to, got: null, path, note: 'Serial and I2C wires are mixed. Pick one.', level: 'error' };
  return { to, got: null, path, note: 'No wires yet. Try a preset or join two pins.', level: 'info' };
}

/** Starter code for one board in this wiring. lang 'cpp' (Arduino) or 'py' (MicroPython). */
export function codeFor(which, wires, A, B, setup = {}) {
  const an = analyse(wires, A, B, setup), me = BOARDS[which === 'a' ? A : B], baud = (setup.baud || {})[which] || 9600;
  if (an.mode === 'i2c') {
    const isCtl = an.i2c.controller === which;
    if (me.id === 'pico') return { lang: 'py', text: isCtl
      ? `# Pico 2 W, I2C controller: sends to address ${ADDR}\nfrom machine import I2C, Pin\nimport time\ni2c = I2C(0, sda=Pin(4), scl=Pin(5), freq=100000)\nwhile True:\n    i2c.writeto(${ADDR}, b"hello")\n    time.sleep(1)\n`
      : '# The Pico is the controller in this bench. Swap the roles.\n' };
    const begin = me.id === 'esp32' ? 'Wire.begin(21, 22);' : 'Wire.begin();';
    const beginT = me.id === 'esp32' ? `Wire.begin((uint8_t)${ADDR}, 21, 22, 100000);` : `Wire.begin(${ADDR});`;
    return { lang: 'cpp', text: isCtl
      ? `// ${me.name}, I2C controller: sends to address ${ADDR}\n#include <Wire.h>\nvoid setup() { ${begin} }\nvoid loop() {\n  Wire.beginTransmission(${ADDR});\n  Wire.write("hello");\n  Wire.endTransmission();\n  delay(1000);\n}\n`
      : `// ${me.name}, I2C target at address ${ADDR}: prints what arrives\n#include <Wire.h>\nvoid gotData(int n) { while (Wire.available()) Serial.print((char)Wire.read()); Serial.println(); }\nvoid setup() { Serial.begin(115200); ${beginT} Wire.onReceive(gotData); }\nvoid loop() {}\n` };
  }
  if (me.id === 'pico') return { lang: 'py', text: `# Pico 2 W, serial on GP0 (TX) and GP1 (RX)\nfrom machine import UART, Pin\nimport time\nu = UART(0, baudrate=${baud}, tx=Pin(0), rx=Pin(1))\nwhile True:\n    u.write("hello\\n")\n    if u.any():\n        print(u.read())\n    time.sleep(1)\n` };
  if (me.id === 'esp32') return { lang: 'cpp', text: `// ESP32 DevKit, Serial2 on GPIO16 (RX) and GPIO17 (TX)\nvoid setup() {\n  Serial.begin(115200);\n  Serial2.begin(${baud}, SERIAL_8N1, 16, 17);\n}\nvoid loop() {\n  Serial2.println("hello");\n  while (Serial2.available()) Serial.write(Serial2.read());\n  delay(1000);\n}\n` };
  return { lang: 'cpp', text: `// Arduino Uno, SoftwareSerial on D10 (RX) and D11 (TX); D0 and D1 stay for USB\n#include <SoftwareSerial.h>\nSoftwareSerial link(10, 11);  // RX, TX\nvoid setup() {\n  Serial.begin(9600);\n  link.begin(${baud});\n}\nvoid loop() {\n  link.println("hello");\n  while (link.available()) Serial.write(link.read());\n  delay(1000);\n}\n` };
}
