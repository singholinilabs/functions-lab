// © 2026 Parminder Singh. All rights reserved.
// 4.15 "How the chip works": the ideas behind the words on a microcontroller's box (8-bit, timer, 10-bit ADC, PWM,
// memory), each with something to try. Written for Years 7 to 10. The numbers for the Uno's chip (ATmega328P) are
// from its datasheet; the board table uses the makers' published figures.
// 4.16: each board row has a datasheet check badge (source and date), the Pico clock was updated, and boards with a 3D model
// open it on the Kit parts page.
import { adcReading } from './studio-projects.js';

/** Pure: the number a row of bits stands for (first item is the left-most, biggest bit). */
export const bitsToValue = (bits: boolean[]) => bits.reduce((v, b) => v * 2 + (b ? 1 : 0), 0);
/** Pure: the biggest number that fits in this many bits. */
export const maxValue = (bits: number) => 2 ** bits - 1;
/** Pure: adding 1 to a full counter wraps it back to 0 (overflow). */
export const addWrap = (value: number, bits: number, add = 1) => (value + add) % 2 ** bits;
/** Pure: how many times a second a timer overflows. An 8-bit timer on a 16 MHz Uno with prescaler 64 gives 976.5625. */
export const timerOverflowHz = (clockHz: number, prescaler: number, bits: number) => clockHz / prescaler / 2 ** bits;
/** Pure: the average voltage of a PWM pin for analogWrite(value). */
export const pwmAverage = (value: number, volts = 5, top = 255) => Math.max(0, Math.min(top, value)) / top * volts;
/** Pure: the size of one ADC step in millivolts. */
export const adcStepMv = (bits: number, ref = 5) => ref * 1000 / 2 ** bits;

/** 4.16: every row was checked against the maker's own datasheet or spec page on 2 Dec 2026. `fixed` marks a figure that changed. */
export type BoardCheck = { state: 'ok' | 'fixed'; source: string; note?: string };
export interface Board { name: string; chip: string; bits: number; clock: string; flash: string; ram: string; adc: string; logic: string; extra: string; part?: string; check: BoardCheck }
export const CHECKED_ON = '2 Dec 2026';
export const BOARDS: readonly Board[] = [
  { name: 'Arduino Uno R3', chip: 'ATmega328P', bits: 8, clock: '16 MHz', flash: '32 KB', ram: '2 KB', adc: '10-bit', logic: '5 V', extra: 'The kit board', part: 'arduino_uno',
    check: { state: 'ok', source: 'Arduino Uno R3 tech specs (A000066): ATmega328P, 16 MHz, 32 KB flash, 2 KB SRAM, 1 KB EEPROM, 68.6 x 53.4 mm' } },
  { name: 'Arduino Nano', chip: 'ATmega328P', bits: 8, clock: '16 MHz', flash: '32 KB', ram: '2 KB', adc: '10-bit', logic: '5 V', extra: 'Same chip, breadboard size', part: 'arduino_nano',
    check: { state: 'ok', source: 'Arduino Nano docs and datasheet (A000005): ATmega328, 16 MHz, 32 KB flash, 2 KB SRAM, 18 x 45 mm, 8 analog inputs' } },
  { name: 'Arduino Mega 2560', chip: 'ATmega2560', bits: 8, clock: '16 MHz', flash: '256 KB', ram: '8 KB', adc: '10-bit', logic: '5 V', extra: '54 digital pins, 16 analog inputs', part: 'arduino_mega2560',
    check: { state: 'ok', source: 'Arduino Mega 2560 Rev3 tech specs (A000067): 256 KB flash (8 KB bootloader), 8 KB SRAM, 4 KB EEPROM, 54 digital pins, 16 analog inputs, 101.52 x 53.3 mm' } },
  { name: 'Arduino Uno R4 Minima', chip: 'Renesas RA4M1', bits: 32, clock: '48 MHz', flash: '256 KB', ram: '32 KB', adc: 'up to 14-bit', logic: '5 V', extra: 'Same shape as the R3',
    check: { state: 'ok', source: 'Arduino UNO R4 Minima datasheet (ABX00080): RA4M1 Arm Cortex-M4 at 48 MHz, 256 KB flash, 32 KB SRAM, 8 KB EEPROM, ADC up to 14-bit, 5 V' } },
  { name: 'ESP32 DevKit', chip: 'ESP32', bits: 32, clock: '240 MHz, 2 cores', flash: '4 MB (typical)', ram: '520 KB', adc: '12-bit', logic: '3.3 V', extra: 'Wi-Fi and Bluetooth built in', part: 'esp32_devkitc',
    check: { state: 'ok', source: 'Espressif ESP32 Series datasheet: dual-core Xtensa LX6 up to 240 MHz, 520 KB SRAM, 12-bit SAR ADC; ESP32-WROOM-32E-N4 module: 4 MB flash' } },
  { name: 'Raspberry Pi Pico', chip: 'RP2040', bits: 32, clock: '133 MHz (rated 200 MHz since 2025), 2 cores', flash: '2 MB', ram: '264 KB', adc: '12-bit', logic: '3.3 V', extra: 'Low cost, MicroPython or C', part: 'raspberry_pi_pico',
    check: { state: 'fixed', source: 'Raspberry Pi Pico product brief: Cortex-M0+ dual core at 133 MHz, 264 KB SRAM, 2 MB flash, 12-bit ADC. Pico SDK 2.1.1 release notes (Feb 2025): RP2040 certified to 200 MHz',
      note: 'Clock updated: Raspberry Pi now rates the RP2040 for 200 MHz (programs still start at the old speed unless you choose it).' } },
];

/** Pure: the text of a board's check badge. */
export const badgeText = (b: Board) => (b.check.state === 'fixed' ? 'Updated ' : 'Checked ') + CHECKED_ON;

export function startChipSchool(root: HTMLElement): { value(): number; set(what: 'bits' | 'adc' | 'pwm' | 'prescaler', v: number): void; read(): Record<string, string> } {
  root.innerHTML = `
<p class="note">A microcontroller is a tiny computer on one chip. The Uno's chip is an ATmega328P. These are the words on its datasheet, and what they mean.</p>
<div class="cs-grid">
 <section class="cs-card" aria-labelledby="csH1"><h3 id="csH1">8-bit: how big a number fits</h3>
  <p>A bit is one switch: off (0) or on (1). The Uno's chip works with 8 bits at a time, so one of its boxes holds 0 to 255.</p>
  <div class="cs-bits" id="csBits" role="group" aria-label="Eight bits. Press a bit to flip it."></div>
  <p class="cs-big" id="csVal" role="status"></p>
  <div class="ctlrow"><button type="button" class="btn small" id="csPlus">Add 1</button><button type="button" class="btn small" id="csFull">Fill to 255</button></div>
  <p class="note">Try it: fill to 255, then add 1. The counter wraps back to 0. That is called overflow.</p></section>
 <section class="cs-card" aria-labelledby="csH2"><h3 id="csH2">10-bit ADC: measuring a voltage</h3>
  <p>The analog to digital converter (ADC) turns a voltage into a number. With 10 bits it has 1,024 steps, so analogRead gives 0 to 1023.</p>
  <label class="proj-in">Voltage on A0 <input type="range" id="csVolt" min="0" max="5" step="0.01" value="2.5"><output id="csVoltV"></output></label>
  <label class="proj-in">ADC size <select id="csAdcBits"><option value="8">8-bit</option><option value="10" selected>10-bit (Uno)</option><option value="12">12-bit (ESP32, Pico)</option></select></label>
  <p class="cs-big" id="csAdc" role="status"></p>
  <p class="note">More bits means smaller steps, so a finer measurement.</p></section>
 <section class="cs-card" aria-labelledby="csH3"><h3 id="csH3">Timers: how the chip keeps time</h3>
  <p>A timer is a counter that adds 1 on every tick of the clock. The Uno has two 8-bit timers and one 16-bit timer. Timer 0 runs millis() and delay().</p>
  <label class="proj-in">Prescaler (count every Nth clock tick) <select id="csPre"><option>1</option><option>8</option><option selected>64</option><option>256</option><option>1024</option></select></label>
  <p class="cs-big" id="csTimer" role="status"></p>
  <p class="note">With prescaler 64, an 8-bit timer overflows about every 1 ms. That is how millis() counts.</p></section>
 <section class="cs-card" aria-labelledby="csH4"><h3 id="csH4">PWM: dimming with on and off</h3>
  <p>A pin can only be fully on or fully off. PWM switches it very fast. More time on looks brighter. analogWrite takes 0 to 255 because it uses an 8-bit timer.</p>
  <label class="proj-in">analogWrite value <input type="range" id="csPwm" min="0" max="255" value="128"><output id="csPwmV"></output></label>
  <svg id="csWave" viewBox="0 0 240 60" role="img" aria-label="PWM wave"><path fill="none" stroke="currentColor" stroke-width="2.5"/></svg>
  <p class="cs-big" id="csPwmOut" role="status"></p>
  <p class="note">Pins marked ~ can do PWM: 3, 5, 6, 9, 10 and 11 on the Uno.</p></section>
 <section class="cs-card" aria-labelledby="csH5"><h3 id="csH5">Memory: three kinds</h3>
  <ul class="cs-mem"><li><b>Flash, 32 KB</b><span style="--w:100%"></span>Your program. It stays when the power goes off.</li>
   <li><b>SRAM, 2 KB</b><span style="--w:6.25%"></span>Your variables while the program runs. Lost at power off.</li>
   <li><b>EEPROM, 1 KB</b><span style="--w:3.1%"></span>Small settings you choose to keep.</li></ul>
  <p class="note">The bars show the sizes to scale. 2 KB of SRAM is tiny, so long text in a sketch can fill it.</p></section>
 <section class="cs-card cs-wide" aria-labelledby="csH6"><h3 id="csH6">Compare the boards</h3>
  <div class="cs-scroll"><table class="cs-table"><thead><tr><th scope="col">Board</th><th scope="col">Chip</th><th scope="col">Bits</th><th scope="col">Clock</th><th scope="col">Flash</th><th scope="col">RAM</th><th scope="col">ADC</th><th scope="col">Logic level</th><th scope="col">Good to know</th><th scope="col">Datasheet check</th></tr></thead>
  <tbody>${BOARDS.map((b, i) => `<tr data-board="${i}"><th scope="row">${b.name}</th><td>${b.chip}</td><td>${b.bits}-bit</td><td>${b.clock}</td><td>${b.flash}</td><td>${b.ram}</td><td>${b.adc}</td><td${b.logic === '3.3 V' ? ' class="cs-warn"' : ''}>${b.logic}</td><td>${b.extra}${b.part ? ` <button type="button" class="btn small cs-3d" data-part="${b.part}" aria-label="See the ${b.name} in 3D">See it in 3D</button>` : ''}</td>
   <td><details class="cs-check ${b.check.state}"><summary><span class="cs-badge ${b.check.state}">${b.check.state === 'fixed' ? '✎' : '✓'} ${badgeText(b)}</span></summary><p>${b.check.source}.</p>${b.check.note ? `<p><b>${b.check.note}</b></p>` : ''}</details></td></tr>`).join('')}</tbody></table></div>
  <p class="note"><b>Warning:</b> never put 5 V into a pin of a 3.3 V board. It can destroy the chip. Every row was checked against the maker's own datasheet or spec page on ${CHECKED_ON}; open a badge to see the source. Check the board's own datasheet before you design with it.</p></section>
</div>`;
  const $ = <T extends HTMLElement = HTMLElement>(s: string) => root.querySelector<T>(s)!;
  root.querySelectorAll<HTMLButtonElement>('.cs-3d').forEach((b) => b.addEventListener('click', async () => {
    const tab = document.querySelector<HTMLElement>('[role=tab][data-tab="kit"]'); if (tab) tab.click();
    for (let i = 0; i < 100 && !window.FMKit; i++) await new Promise((r) => setTimeout(r, 50));
    if (!window.FMKit) return;
    await window.FMKit.ready; await window.FMKit.mode('parts'); await window.FMKit.open(b.dataset.part!);
  }));
  const bits = Array.from({ length: 8 }, () => false); const bitsEl = $('#csBits');
  const drawBits = () => {
    bitsEl.innerHTML = bits.map((b, i) => `<button type="button" aria-pressed="${b}" data-i="${i}" aria-label="Bit worth ${2 ** (7 - i)}">${b ? 1 : 0}<small>${2 ** (7 - i)}</small></button>`).join('');
    $('#csVal').textContent = `${bits.map((b) => (b ? 1 : 0)).join('')} in binary = ${bitsToValue(bits)}`;
  };
  const setValue = (v: number) => { for (let i = 0; i < 8; i++) bits[i] = !!(v & (1 << (7 - i))); drawBits(); };
  bitsEl.addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-i]'); if (!b) return; const i = +b.dataset.i!; bits[i] = !bits[i]; drawBits(); (bitsEl.children[i] as HTMLElement).focus(); });
  $('#csPlus').addEventListener('click', () => setValue(addWrap(bitsToValue(bits), 8)));
  $('#csFull').addEventListener('click', () => setValue(255));
  const volt = $<HTMLInputElement>('#csVolt'), adcBits = $<HTMLSelectElement>('#csAdcBits');
  const drawAdc = () => { const n = +adcBits.value, v = +volt.value; $('#csVoltV').textContent = v.toFixed(2) + ' V';
    $('#csAdc').textContent = `Reading ${adcReading(v, n)} of ${maxValue(n)} · one step is ${adcStepMv(n).toFixed(2)} mV`; };
  volt.addEventListener('input', drawAdc); adcBits.addEventListener('change', drawAdc);
  const pre = $<HTMLSelectElement>('#csPre');
  const drawTimer = () => { const hz = timerOverflowHz(16e6, +pre.value, 8); $('#csTimer').textContent = `Overflows ${hz >= 100 ? Math.round(hz).toLocaleString('en-NZ') : hz.toFixed(1)} times a second (every ${(1000 / hz).toFixed(hz > 500 ? 3 : 1)} ms)`; };
  pre.addEventListener('change', drawTimer);
  const pwm = $<HTMLInputElement>('#csPwm');
  const drawPwm = () => { const v = +pwm.value, d = v / 255; $('#csPwmV').textContent = String(v);
    let path = ''; for (let k = 0; k < 4; k++) { const x = k * 60; path += `M${x},50 ${d > 0 ? `L${x},10 L${x + 60 * d},10 L${x + 60 * d},50` : ''} L${x + 60},50 `; }
    $('#csWave').querySelector('path')!.setAttribute('d', path);
    $('#csPwmOut').textContent = `On ${Math.round(d * 100)}% of the time · looks like ${pwmAverage(v).toFixed(2)} V`; };
  pwm.addEventListener('input', drawPwm);
  drawBits(); drawAdc(); drawTimer(); drawPwm();
  return { value: () => bitsToValue(bits),
    set(what, v) { if (what === 'bits') setValue(v); if (what === 'adc') { volt.value = String(v); drawAdc(); } if (what === 'pwm') { pwm.value = String(v); drawPwm(); } if (what === 'prescaler') { pre.value = String(v); drawTimer(); } },
    read: () => ({ bits: $('#csVal').textContent || '', adc: $('#csAdc').textContent || '', timer: $('#csTimer').textContent || '', pwm: $('#csPwmOut').textContent || '' }) };
}
