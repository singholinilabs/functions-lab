// © 2026 Parminder Singh. All rights reserved.
// 4.15 Session projects: every project from teaching Sessions 1 to 3, inside the studio.
// Each project has its breadboard picture (projects/*.svg, drawn by tools/diagrams/gen_projects.py in the style of the
// Lesson 3 circuit guide), the program from the mission cards, and a Run button: the code is compiled by the in-app
// Arduino compiler and runs on the emulated Uno chip, with a button, a light slider and a temperature slider as inputs.
import type { PinSnap, ChipSnap, ChipCommand, CompileDone } from './types';

/** How the push button is wired: 'down' rests at 0 and reads 1 when pressed; 'up' rests at 1 and reads 0; 'float' has no resistor. */
export type ButtonWiring = 'down' | 'up' | 'float';
export interface Lamp { pin: number; name: string; colour: string }
export interface Project {
  id: string; session: 1 | 2 | 3; title: string; skill: string; read: string; decide: string; act: string;
  picture: string | null; steps: string[]; code: string; lamps: Lamp[];
  button?: ButtonWiring; light?: boolean; temp?: boolean; servo?: number; buzzer?: number; tryIt: string[];
}

const G = '#22c55e', A = '#f59e0b', R = '#ef4444', W = '#f8fafc', B = '#3b82f6';
const TRAFFIC: Lamp[] = [{ pin: 9, name: 'Green', colour: G }, { pin: 10, name: 'Amber', colour: A }, { pin: 11, name: 'Red', colour: R }];

export const PROJECTS: Project[] = [
  { id: 's1-blink', session: 1, title: 'Blink', skill: 'Your first program: switch a light on and off',
    read: 'Nothing yet.', decide: 'Nothing yet.', act: 'The L light on the board goes on for 1 second, off for 1 second.',
    picture: null, steps: ['Nothing to wire. The L light is built onto the board and joined to pin 13.', 'Plug in the USB cable and upload.'],
    lamps: [{ pin: 13, name: 'L light', colour: A }],
    tryIt: ['Make the light blink twice as fast.', 'Make a heartbeat: two quick blinks, then a longer pause.'],
    code: `void setup() {                 // runs once
  pinMode(LED_BUILTIN, OUTPUT);   // the L light, pin 13
}

void loop() {                  // runs forever
  digitalWrite(LED_BUILTIN, HIGH);
  delay(1000);
  digitalWrite(LED_BUILTIN, LOW);
  delay(1000);
}
` },
  { id: 's2-traffic', session: 2, title: 'Traffic light', skill: 'Controlling several outputs in a sequence',
    read: 'Nothing yet. This project only acts.', decide: 'Nothing yet. It always does the same thing.', act: 'Green on 3 s, amber on 1 s, red on 3 s, then repeat.',
    picture: 's2-traffic', lamps: TRAFFIC,
    steps: ['Pin 9 to the green LED long leg, pin 10 to amber, pin 11 to red.', 'Each LED short leg: 220 Ω resistor, then the GND rail.', 'Arduino GND to the GND rail.'],
    tryIt: ['Make the green last 5 seconds. Which number did you change?', 'Add a walking signal for people: a green LED on pin 6 and a red LED on pin 7.'],
    code: `const int GREEN = 9;
const int AMBER = 10;
const int RED = 11;

void setup() {              // runs once
  pinMode(GREEN, OUTPUT);
  pinMode(AMBER, OUTPUT);
  pinMode(RED, OUTPUT);
}

void loop() {               // runs forever
  // ACT: green, then amber, then red
  digitalWrite(GREEN, HIGH); delay(3000);
  digitalWrite(GREEN, LOW);
  digitalWrite(AMBER, HIGH); delay(1000);
  digitalWrite(AMBER, LOW);
  digitalWrite(RED, HIGH);   delay(3000);
  digitalWrite(RED, LOW);
}
` },
  { id: 's2-crossing', session: 2, title: 'Pedestrian crossing button', skill: 'Reading a button and making a decision',
    read: 'Is the button pressed? digitalRead(2) gives HIGH or LOW.', decide: 'if it is pressed ... otherwise ...', act: 'Pressed: amber, then red for 4 s so people can cross. Otherwise: stay green.',
    picture: 's2-crossing', lamps: TRAFFIC, button: 'down',
    steps: ['Keep the traffic light circuit.', 'Button across the middle gap. 5 V rail to one side of the button.', 'Other side of the button to pin 2, and a 10 kΩ resistor from that side to the GND rail.', 'Why the 10 kΩ? It holds pin 2 at LOW until you press. Without it the pin floats.'],
    tryIt: ['Give people 6 seconds to cross instead of 4.', 'Point to the Read, the Decide and the Act in the code.'],
    code: `const int GREEN = 9, AMBER = 10, RED = 11;

void setup() {
  pinMode(GREEN, OUTPUT);
  pinMode(AMBER, OUTPUT);
  pinMode(RED, OUTPUT);
  pinMode(2, INPUT);
  Serial.begin(9600);
}

void loop() {
  // READ
  int pressed = digitalRead(2);
  Serial.println(pressed);
  // DECIDE
  if (pressed == HIGH) {
    // ACT: stop the cars so people can cross
    digitalWrite(GREEN, LOW);
    digitalWrite(AMBER, HIGH); delay(1000);
    digitalWrite(AMBER, LOW);
    digitalWrite(RED, HIGH);   delay(4000);
    digitalWrite(RED, LOW);
  }
  // otherwise, keep the cars moving
  digitalWrite(GREEN, HIGH);
}
` },
  { id: 's2-lamp', session: 2, title: 'Automatic street lamp', skill: 'Reading a light sensor (a range of numbers)',
    read: 'How bright is it? analogRead(A0) gives a number from 0 to 1023.', decide: 'if the number is below your threshold, it is dark.', act: 'Dark: lamp on. Otherwise: lamp off.',
    picture: 's2-lamp', lamps: [{ pin: 8, name: 'Lamp', colour: A }], light: true,
    steps: ['Light sensor legs in e21 and e23. Jumper from a21 to the 5 V rail.', 'A0 to c23, and a 10 kΩ resistor from a23 to the GND rail.', 'Lamp LED long leg in e27, short leg in e28. Pin 8 to c27. 220 Ω from a28 to the GND rail.'],
    tryIt: ['Slide the light down. At what reading does the lamp come on?', 'Make it the other way round: a lamp that comes on when it is bright. Which symbol did you change?'],
    code: `const int LAMP = 8;

void setup() {
  pinMode(LAMP, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  // READ
  int light = analogRead(A0);
  Serial.println(light);
  // DECIDE
  if (light < 300) {
    digitalWrite(LAMP, HIGH);   // ACT: dark, lamp on
  } else {
    digitalWrite(LAMP, LOW);    // ACT: light, lamp off
  }
  delay(100);
}
` },
  { id: 's2-smart', session: 2, title: 'Bonus: smart crossing at night', skill: 'Putting all three together',
    read: 'The button on pin 2 and the light sensor on A0.', decide: 'Is it dark? Is the button pressed?', act: 'The street lamp follows the light. The crossing waits for the button.',
    picture: 's2-smart', lamps: [...TRAFFIC, { pin: 8, name: 'Lamp', colour: W }], button: 'down', light: true,
    steps: ['Build the crossing (pins 9, 10, 11 and the button on pin 2).', 'Add the light sensor on A0 and the lamp LED on pin 8 beside it.', 'Plan it first: write your own Read, Decide and Act. The code here is one possible answer.'],
    tryIt: ['Make it dark, then press the button. Does the lamp stay on while people cross?', 'The lamp cannot change while the crossing waits in delay(). Why not?'],
    code: `// One possible answer. Start from the crossing code and add the lamp.
const int GREEN = 9, AMBER = 10, RED = 11, LAMP = 8;

void setup() {
  pinMode(GREEN, OUTPUT);
  pinMode(AMBER, OUTPUT);
  pinMode(RED, OUTPUT);
  pinMode(LAMP, OUTPUT);
  pinMode(2, INPUT);
  Serial.begin(9600);
}

void loop() {
  // READ
  int light = analogRead(A0);
  int pressed = digitalRead(2);
  // DECIDE and ACT: the street lamp
  if (light < 300) {
    digitalWrite(LAMP, HIGH);
  } else {
    digitalWrite(LAMP, LOW);
  }
  // DECIDE and ACT: the crossing
  if (pressed == HIGH) {
    digitalWrite(GREEN, LOW);
    digitalWrite(AMBER, HIGH); delay(1000);
    digitalWrite(AMBER, LOW);
    digitalWrite(RED, HIGH);   delay(4000);
    digitalWrite(RED, LOW);
  }
  digitalWrite(GREEN, HIGH);
}
` },
  ...(([['s3-pulldown', 'Button circuit 1: pull-down resistor', 'down', 'INPUT', 'The pin rests at GND. Path: 5 V, button, pin 2, 10 kΩ, GND.',
      ['Button legs in e24, f24, e26, f26 (across the centre gap).', 'Pin 2 to the left legs (the guide uses j24; b24 in this picture is the same strip through the button).', 'Jumper from the 5 V rail to a26.', '10 kΩ from c24 to the GND rail.'], 'At rest it reads 0. Pressed it reads 1.'],
    ['s3-floating', 'Button circuit 2: floating input', 'float', 'INPUT', 'Take the 10 kΩ out. Nothing holds the pin, so it floats.',
      ['Exactly the same as circuit 1, with the 10 kΩ removed.', 'Pin 2 now connects only to the left legs of the button.'], 'At rest the reading jumps between 0 and 1 by itself. That is why inputs need a resistor.'],
    ['s3-pullup', 'Button circuit 3: pull-up resistor', 'up', 'INPUT', 'Flip it: the resistor goes to 5 V and the button goes to GND. Path: 5 V, 10 kΩ, pin 2, button, GND.',
      ['Pin 2 stays on the left legs.', '10 kΩ from c24 to the 5 V rail.', 'Move the a26 jumper to the GND rail.', 'Unplug the USB while you move parts.'], 'At rest it reads 1. Pressed it reads 0. It is upside down.'],
    ['s3-inputpullup', 'Button circuit 4: INPUT_PULLUP', 'up', 'INPUT_PULLUP', 'The chip has a pull-up resistor built in. Turn it on in code. No resistor needed.',
      ['Remove the 10 kΩ completely.', 'Pin 2 to the left legs, jumper from a26 to the GND rail.', 'No 5 V wire is needed for this circuit.'], 'At rest it reads 1. Pressed it reads 0, with no resistor on the board.']] as [string, string, ButtonWiring, string, string, string[], string][])
    .map(([id, title, button, mode, act, steps, note]): Project => ({ id, session: 3, title, skill: 'Giving an input pin a definite resting voltage',
      read: 'digitalRead(2), printed to the Serial Monitor.', decide: 'Nothing yet. We only look at the reading.', act, picture: id, steps, lamps: [{ pin: 13, name: 'L light follows pin 2', colour: A }], button,
      tryIt: [note, 'Safety rule: never join the pin 2 side of the button to 5 V or GND with a plain wire.'],
      code: `void setup() {
  pinMode(2, ${mode});
  pinMode(LED_BUILTIN, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  int reading = digitalRead(2);        // READ
  Serial.println(reading);
  digitalWrite(LED_BUILTIN, reading);  // show it on the L light
  delay(100);
}
` }))),
  { id: 's3-lamp-v1', session: 3, title: 'Street lamp, version 1: one threshold', skill: 'Voltage divider and calibration',
    read: 'The light level on A0 (0 to 1023).', decide: 'Is it darker than DARK?', act: 'Lamp on pin 6 on or off.',
    picture: 's3-lamp', lamps: [{ pin: 6, name: 'White lamp', colour: W }], light: true,
    steps: ['Light sensor legs in e21 and e23 (either way round).', 'Jumper from a21 to the 5 V rail. A0 to c23. 10 kΩ from a23 to the GND rail.', 'White LED: long leg in e27, short leg in e28. Pin 6 to c27. 220 Ω from a28 to the GND rail (560 Ω on an Uno R4).'],
    tryIt: ['Set DARK halfway between your bright reading and your covered reading.', 'Hold the light at dusk level, close to DARK. What does the lamp do?'],
    code: `// Project 1 · Street lamp · Version 1: one threshold
const int SENSOR = A0;   // light sensor + 10 k divider
const int LAMP = 6;      // white LED, PWM pin (marked ~)
const int DARK = 300;    // change this to YOUR halfway reading

void setup() {
  pinMode(LAMP, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  int light = analogRead(SENSOR);   // READ: 0 to 1023
  Serial.println(light);
  if (light < DARK) {               // DECIDE: dark enough?
    digitalWrite(LAMP, HIGH);       // ACT: lamp on
  } else {
    digitalWrite(LAMP, LOW);        // ACT: lamp off
  }
  delay(100);
}
` },
  { id: 's3-lamp-v2', session: 3, title: 'Street lamp, version 2: no flicker at dusk', skill: 'Hysteresis: two thresholds and a memory',
    read: 'The light level on A0.', decide: 'Off and darker than ON_BELOW? On and lighter than OFF_ABOVE?', act: 'The lamp remembers its state between the two numbers.',
    picture: 's3-lamp', lamps: [{ pin: 6, name: 'White lamp', colour: W }], light: true,
    steps: ['Same circuit as version 1.'],
    tryIt: ['Move the light slowly through dusk. Does the lamp still flicker?', 'What happens if ON_BELOW and OFF_ABOVE are the same number?'],
    code: `// Project 1 · Street lamp · Version 2: hysteresis
const int SENSOR = A0;
const int LAMP = 6;
const int ON_BELOW = 280;    // darker than this: switch on
const int OFF_ABOVE = 360;   // lighter than this: switch off
bool lampOn = false;         // memory: is the lamp on now?

void setup() {
  pinMode(LAMP, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  int light = analogRead(SENSOR);
  if (lampOn == false && light < ON_BELOW) {
    lampOn = true;
  }
  if (lampOn == true && light > OFF_ABOVE) {
    lampOn = false;
  }
  if (lampOn) {
    digitalWrite(LAMP, HIGH);
  } else {
    digitalWrite(LAMP, LOW);
  }
  Serial.println(light);
  delay(100);
}
` },
  { id: 's3-lamp-v3', session: 3, title: 'Street lamp, version 3: dimming', skill: 'PWM: analogWrite and map()',
    read: 'The light level on A0.', decide: 'How bright should the lamp be? map() turns the reading into 0 to 255.', act: 'analogWrite dims the lamp on pin 6.',
    picture: 's3-lamp', lamps: [{ pin: 6, name: 'White lamp', colour: W }], light: true,
    steps: ['Same circuit as version 1. Pin 6 is a PWM pin (marked ~).'],
    tryIt: ['Predict, then try: what happens if you swap 255 and 0 in map()?', 'Why do we need constrain() after map()?'],
    code: `// Project 1 · Street lamp · Version 3: dimming
const int SENSOR = A0;
const int LAMP = 6;          // must be a PWM pin (~)
const int DARKEST   = 60;    // your reading with the sensor covered
const int BRIGHTEST = 700;   // your reading in normal light

void setup() {
  pinMode(LAMP, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  int light = analogRead(SENSOR);
  int level = map(light, DARKEST, BRIGHTEST, 255, 0);
  level = constrain(level, 0, 255);   // map() does not clip
  analogWrite(LAMP, level);           // 0 = off, 255 = full
  Serial.print("light:"); Serial.print(light);
  Serial.print(",level:"); Serial.println(level);
  delay(50);
}
` },
  { id: 's3-comfort', session: 3, title: 'Classroom comfort monitor', skill: 'TMP36, converting a reading to °C, float',
    read: 'The TMP36 on A1.', decide: 'Too cold, just right, or too warm?', act: 'Blue, green or red LED.',
    picture: 's3-comfort', lamps: [{ pin: 3, name: 'Blue: too cold', colour: B }, { pin: 4, name: 'Green: just right', colour: G }, { pin: 7, name: 'Red: too warm', colour: R }], temp: true,
    steps: ['Hold the TMP36 with the flat face towards you: left leg 5 V, middle leg A1, right leg GND.', 'Blue LED on pin 3, green on pin 4, red on pin 7, each through 220 Ω to GND.', 'If the TMP36 gets hot it is wired backwards: unplug at once.'],
    tryIt: ['Slide the temperature. At which numbers do the lights change?', 'Change 5.0 to 5 and store the answer in an int. What happens, and why?'],
    code: `// Project 2 · Classroom comfort monitor (TMP36)
const int TEMP_PIN = A1;
const int BLUE = 3, GREEN = 4, RED = 7;
const float LOW_C = 18.0;     // "just right" starts here
const float HIGH_C = 24.0;    // "just right" ends here

void setup() {
  pinMode(BLUE, OUTPUT);
  pinMode(GREEN, OUTPUT);
  pinMode(RED, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  int reading = analogRead(TEMP_PIN);       // READ
  float volts = reading * 5.0 / 1024.0;     // use 3.3 on a 3.3 V board
  float celsius = (volts - 0.5) * 100.0;
  Serial.print("temp_C:"); Serial.println(celsius);
  digitalWrite(BLUE, LOW);                  // all off first
  digitalWrite(GREEN, LOW);
  digitalWrite(RED, LOW);
  if (celsius < LOW_C) {                    // DECIDE
    digitalWrite(BLUE, HIGH);               // ACT: too cold
  } else if (celsius > HIGH_C) {
    digitalWrite(RED, HIGH);                // too warm
  } else {
    digitalWrite(GREEN, HIGH);              // just right
  }
  delay(1000);
}
` },
  { id: 's3-barrier', session: 3, title: 'Level-crossing barrier', skill: 'Servo, tone() and INPUT_PULLUP',
    read: 'The button on pin 2 (pressed reads LOW).', decide: 'Is a train coming?', act: 'Flash and beep, lower the arm slowly, wait, lift it again.',
    picture: 's3-barrier', lamps: [{ pin: 11, name: 'Red A', colour: R }, { pin: 12, name: 'Red B', colour: R }], button: 'up', servo: 9, buzzer: 8,
    steps: ['Servo: brown or black wire to GND, red to 5 V, orange or yellow to pin 9.', '100 µF capacitor across 5 V and GND near the servo, stripe to GND.', 'Piezo from pin 8 to GND. Button from pin 2 to GND (no resistor: INPUT_PULLUP).', 'Red LEDs on pins 11 and 12, each through 220 Ω to GND.'],
    tryIt: ['Why does the arm move one degree at a time with delay(15), instead of jumping?', 'Lower it more slowly, add a fourth warning flash, change the beep to 800 Hz.'],
    code: `// Project 3 · Level-crossing barrier
#include <Servo.h>
Servo arm;
const int BUTTON = 2;        // button from pin 2 to GND
const int BUZZER = 8;        // piezo
const int LIGHT_A = 11, LIGHT_B = 12;
const int UP = 90, DOWN = 0; // adjust to suit your arm
bool flip = false;

void setup() {
  pinMode(BUTTON, INPUT_PULLUP);   // built-in pull-up
  pinMode(LIGHT_A, OUTPUT);
  pinMode(LIGHT_B, OUTPUT);
  arm.attach(9);                   // servo signal on pin 9
  arm.write(UP);
}

void flashAndBeep() {
  flip = !flip;                    // swap the two lights
  digitalWrite(LIGHT_A, flip);
  digitalWrite(LIGHT_B, !flip);
  tone(BUZZER, 1000, 100);         // 1000 Hz for 100 ms
  delay(300);
}

void loop() {
  if (digitalRead(BUTTON) == LOW) {                 // pressed = LOW
    for (int i = 0; i < 3; i++) flashAndBeep();     // warn
    for (int a = UP; a >= DOWN; a--) {              // lower slowly
      arm.write(a);
      delay(15);
    }
    for (int i = 0; i < 10; i++) flashAndBeep();    // wait
    for (int a = DOWN; a <= UP; a++) {              // lift slowly
      arm.write(a);
      delay(15);
    }
    digitalWrite(LIGHT_A, LOW);
    digitalWrite(LIGHT_B, LOW);
  }
}
` },
];

// ---------------------------------------------------------------- pure helpers
/** Volts on A0 from the light slider (0 to 100 percent), through the LDR and 10 kΩ divider. */
export const lightVolts = (percent: number) => 5 * Math.max(0, Math.min(100, percent)) / 100;
/** Volts from a TMP36 at this temperature: 0.5 V at 0 °C plus 10 mV per degree. */
export const tmp36Volts = (celsius: number) => Math.max(0, Math.min(5, 0.5 + celsius / 100));
/** What a 10-bit ADC reads for this voltage with a 5 V reference. */
export const adcReading = (volts: number, bits = 10, ref = 5) => Math.max(0, Math.min(2 ** bits - 1, Math.floor(volts / ref * 2 ** bits)));
/** The level to put on pin 2 for this wiring. `noise` (0 to 1) only matters for a floating pin at rest. */
export function buttonLevel(wiring: ButtonWiring, pressed: boolean, noise = 0): boolean {
  if (wiring === 'up') return !pressed;
  if (wiring === 'float') return pressed ? true : noise > 0.5;
  return pressed;
}
/** Servo angle (0 to 180) from the share of time its signal pin was high: pulses of 0.544 to 2.4 ms, 50 times a second. */
export function servoAngle(duty: number): number {
  const ms = duty * 20;
  return Math.round(Math.max(0, Math.min(180, (ms - 0.544) / (2.4 - 0.544) * 180)));
}
/** How bright a lamp is drawn (0 to 1) from the chip's pin report. */
export const lampLevel = (p: PinSnap | undefined) => (!p || p.mode !== 'output' ? 0 : p.pwm ? p.duty : p.high ? 1 : p.duty);

// ---------------------------------------------------------------- the page
type Compile = (code: string, onProgress?: (loaded: number, total: number) => void) => Promise<CompileDone>;
type ChipReply = { type: 'loaded'; size: number } | ({ type: 'state' } & ChipSnap) | { type: 'error'; error: string } | { type: 'stopped' };
export interface ProjectsApi { open(id: string): void; close(): void; current(): string | null; run(): Promise<void>; stop(): void; running(): boolean; pins(): PinSnap[] | null; serial(): string; servo(): number | null; setInputs(i: { pressed?: boolean; light?: number; temp?: number }): void; status(): string }

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

export function startProjects(root: HTMLElement, opts: { compile: Compile; log?: (what: string, data?: Record<string, unknown>) => void }): ProjectsApi {
  const log = opts.log || (() => {});
  const grid = root.querySelector<HTMLElement>('#projGrid')!, detail = root.querySelector<HTMLElement>('#projDetail')!;
  let cur: Project | null = null, worker: Worker | null = null, running = false, pins: PinSnap[] | null = null, serial = '', angle: number | null = null, statusText = '';
  let pressed = false, light = 70, temp = 21, noiseTimer = 0, angles: number[] = [];

  grid.innerHTML = [1, 2, 3].map((s) => `<h3 class="proj-s">Session ${s}</h3><div class="proj-row">${PROJECTS.filter((p) => p.session === s).map((p) =>
    `<button type="button" class="pcard" data-project="${p.id}"><b>${esc(p.title)}</b><small>${esc(p.skill)}</small></button>`).join('')}</div>`).join('');
  grid.addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-project]'); if (b) open(b.dataset.project!); });

  const $ = <T extends HTMLElement = HTMLElement>(s: string) => detail.querySelector<T>(s)!;
  const say = (t: string) => { statusText = t; const el = detail.querySelector('#projStatus'); if (el) el.textContent = t; };
  const send = (m: ChipCommand) => { if (worker) worker.postMessage(m); };
  const pushInputs = () => {
    if (!cur) return;
    if (cur.button) send({ type: 'input', pin: 2, high: buttonLevel(cur.button, pressed, Math.random()) });
    if (cur.light) send({ type: 'analog', channel: 0, volts: lightVolts(light) });
    if (cur.temp) send({ type: 'analog', channel: 1, volts: tmp36Volts(temp) });
  };

  function draw(st: ChipSnap) {
    pins = st.pins;
    for (const el of detail.querySelectorAll<HTMLElement>('.proj-lamp')) el.style.setProperty('--on', lampLevel(st.pins[+el.dataset.pin!]).toFixed(2));
    if (st.serial) { serial = (serial + st.serial).slice(-4000); const o = $('#projSerial'); o.textContent = serial; o.scrollTop = o.scrollHeight; }
    if (cur && cur.servo != null) {
      const p = st.pins[cur.servo]!;
      if (p.mode === 'output' && p.duty > 0.01 && p.duty < 0.2) { angles.push(p.pulseUs && p.pulseUs >= 500 && p.pulseUs <= 2500 ? servoAngle(p.pulseUs / 20000) : servoAngle(p.duty)); /* 4.16: the measured pulse is exact */ if (angles.length > 7) angles.shift(); if (angles.length >= 3) angle = [...angles].sort((x, y) => x - y)[angles.length >> 1]!; }   // the middle of the last few readings: one 50 ms window can catch part of a pulse
      const arm = detail.querySelector<HTMLElement>('#projArm'); if (arm && angle != null) { arm.style.transform = `rotate(${-angle}deg)`; $('#projAngle').textContent = angle + '°'; }
    }
    if (cur && cur.buzzer != null) { const p = st.pins[cur.buzzer]!; detail.querySelector('#projBuzz')?.classList.toggle('on', p.mode === 'output' && p.pwm); }
  }
  function stop(msg = 'Stopped.') {
    if (worker) { worker.terminate(); worker = null; }
    clearInterval(noiseTimer); running = false; pins = null;
    const b = detail.querySelector<HTMLButtonElement>('#projRun'); if (b) { b.textContent = '▶ Run this project'; b.setAttribute('aria-pressed', 'false'); b.disabled = false; }
    for (const el of detail.querySelectorAll<HTMLElement>('.proj-lamp')) el.style.setProperty('--on', '0');
    say(msg);
  }
  async function run() {
    if (!cur) return; const mine = cur; stop('Compiling the program for an Arduino Uno...');
    const btn = $<HTMLButtonElement>('#projRun'), err = $('#projError'); btn.disabled = true; err.hidden = true; serial = ''; $('#projSerial').textContent = ''; angles = []; angle = null;
    const r = await opts.compile(mine.code, (l, t) => say(l < t ? `Getting the Arduino compiler: ${Math.round(100 * l / t)}% (this first time only)...` : 'Compiling the program for an Arduino Uno...'));
    btn.disabled = false; if (cur !== mine) return;
    if (!r.ok) { say(r.reason === 'load' ? 'The Arduino compiler could not be loaded. Check the internet connection and press Run again.' : 'The compiler found a problem:'); if (r.reason !== 'load') { err.textContent = r.text; err.hidden = false; } log('project-run', { id: mine.id, ok: false }); return; }
    worker = new Worker(new URL(/* @vite-ignore */ './avr-worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = (e: MessageEvent<ChipReply>) => {
      const m = e.data;
      if (m.type === 'loaded') { running = true; btn.textContent = '■ Stop'; btn.setAttribute('aria-pressed', 'true'); say(`Running on the chip: ${m.size} bytes of the Uno's 32,256.`); log('project-run', { id: mine.id, ok: true, bytes: m.size }); }
      else if (m.type === 'state') draw(m);
      else if (m.type === 'error') { stop('The chip stopped.'); err.textContent = m.error; err.hidden = false; }
    };
    worker.onerror = () => stop('The chip could not start.');
    const analog: Record<string, number> = {}, inputs: Record<string, boolean> = {};
    if (mine.light) analog[0] = lightVolts(light); if (mine.temp) analog[1] = tmp36Volts(temp);
    if (mine.button) inputs[2] = buttonLevel(mine.button, pressed, Math.random());
    worker.postMessage({ type: 'load', hex: r.hex, analog, inputs } satisfies ChipCommand);
    if (mine.button === 'float') noiseTimer = window.setInterval(() => { if (!pressed) send({ type: 'input', pin: 2, high: buttonLevel('float', false, Math.random()) }); }, 130);
  }

  function open(id: string) {
    const p = PROJECTS.find((x) => x.id === id); if (!p) return; stop(''); cur = p; pressed = false;
    const inputs = [
      p.button ? `<button type="button" class="btn" id="projBtn" aria-pressed="false">👆 Hold the button</button>` : '',
      p.light ? `<label class="proj-in">☀ Light <input type="range" id="projLight" min="0" max="100" value="${light}"><output id="projLightV"></output></label>` : '',
      p.temp ? `<label class="proj-in">🌡 Temperature <input type="range" id="projTemp" min="0" max="40" value="${temp}"><output id="projTempV"></output></label>` : ''].join('');
    detail.innerHTML = `<div class="phead"><button type="button" class="btn" id="projBack">← All projects</button><h3 id="projTitle" tabindex="-1">Session ${p.session}: ${esc(p.title)}</h3></div>
<p class="note">New skill: ${esc(p.skill)}</p>
<table class="proj-rda"><tbody><tr><th scope="row">READ</th><td>${esc(p.read)}</td></tr><tr><th scope="row">DECIDE</th><td>${esc(p.decide)}</td></tr><tr><th scope="row">ACT</th><td>${esc(p.act)}</td></tr></tbody></table>
<div class="proj-cols"><div>
 <h4>The circuit</h4>${p.picture ? `<img class="proj-pic" src="projects/${p.picture}.svg" alt="Breadboard picture of this circuit. The numbered steps below say the same in words." loading="lazy">` : '<p class="proj-nopic">Nothing to wire for this one.</p>'}
 <ol class="proj-steps">${p.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
</div><div>
 <h4>The program <button type="button" class="btn small" id="projCopy">📋 Copy</button></h4>
 <pre class="code proj-code" id="projCode" tabindex="0" aria-label="Arduino program for this project">${esc(p.code)}</pre>
</div></div>
<div class="proj-run"><h4>Try it on the chip</h4>
 <div class="ctlrow"><button type="button" class="btn primary" id="projRun" aria-pressed="false">▶ Run this project</button>${inputs}</div>
 <p class="note" id="projStatus" role="status"></p><pre class="chip-error" id="projError" hidden></pre>
 <div class="proj-out">${p.lamps.map((l) => `<span class="proj-lamp" data-pin="${l.pin}" style="--c:${l.colour}"><i></i>${esc(l.name)} <small>pin ${l.pin}</small></span>`).join('')}
 ${p.servo != null ? `<span class="proj-servo"><span class="proj-dial"><i id="projArm"></i></span>Barrier arm <b id="projAngle">not moving</b> <small>pin ${p.servo}</small></span>` : ''}
 ${p.buzzer != null ? `<span class="proj-buzz" id="projBuzz">🔊 Piezo <small>pin ${p.buzzer}</small></span>` : ''}</div>
 <h4>Serial Monitor</h4><pre class="chip-serial" id="projSerial" role="log" aria-label="What the program printed" tabindex="0"></pre>
</div>
<h4>Investigate and change</h4><ul class="proj-try">${p.tryIt.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>`;
    grid.hidden = true; detail.hidden = false;
    $('#projBack').addEventListener('click', close);
    $('#projRun').addEventListener('click', () => { if (running || worker) stop(); else void run(); });
    $('#projCopy').addEventListener('click', async () => { try { await navigator.clipboard.writeText(p.code); say('Program copied. Paste it into the Arduino IDE.'); } catch (e) { say('Could not copy. Select the program and copy it by hand.'); } });
    const hold = detail.querySelector<HTMLElement>('#projBtn');
    if (hold) { const set = (v: boolean) => { pressed = v; hold.setAttribute('aria-pressed', String(v)); pushInputs(); };
      hold.addEventListener('pointerdown', () => set(true)); for (const ev of ['pointerup', 'pointerleave', 'pointercancel', 'blur']) hold.addEventListener(ev, () => { if (pressed) set(false); });
      hold.addEventListener('keydown', (e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); set(true); } }); hold.addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') set(false); }); }
    const li = detail.querySelector<HTMLInputElement>('#projLight'); if (li) { const show = () => { light = +li.value; $('#projLightV').textContent = `A0 reads about ${adcReading(lightVolts(light))}`; pushInputs(); }; li.addEventListener('input', show); show(); }
    const ti = detail.querySelector<HTMLInputElement>('#projTemp'); if (ti) { const show = () => { temp = +ti.value; $('#projTempV').textContent = `${temp} °C`; pushInputs(); }; ti.addEventListener('input', show); show(); }
    say('Press Run. The program is compiled here in the studio and runs on a copy of the Uno\'s chip.');
    log('project-open', { id }); $('#projTitle').focus();
  }
  function close() { stop(''); cur = null; detail.hidden = true; detail.innerHTML = ''; grid.hidden = false; grid.querySelector<HTMLElement>('.pcard')?.focus(); }

  return { open, close, current: () => (cur ? cur.id : null), run, stop: () => stop(), running: () => running, pins: () => pins, serial: () => serial, servo: () => angle, status: () => statusText,
    setInputs(i) { if (i.pressed != null) pressed = i.pressed; if (i.light != null) light = i.light; if (i.temp != null) temp = i.temp; pushInputs(); } };
}
