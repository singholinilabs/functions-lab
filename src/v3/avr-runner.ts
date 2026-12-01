// Runs a compiled Arduino Uno program (.hex) on an emulated ATmega328P chip (avr8js, MIT).
// Pure code: works in Node (tests) and in the browser. The page talks to it through avr-worker.js.
import { CPU, avrInstruction, AVRIOPort, portBConfig, portCConfig, portDConfig, AVRTimer, timer0Config, timer1Config, timer2Config,
  AVRUSART, usart0Config, AVRADC, adcConfig, PinState } from './vendor/avr8js.mjs';

import type { ChipSnap, PinSnap } from './types';
type PortName = 'B' | 'C' | 'D';

const F_CPU = 16e6;
const FLASH_BYTES = 32768;

// Intel HEX text to program bytes. Throws a plain-English error on a damaged file.
export function parseHex(text: unknown) {
  const bytes = new Uint8Array(FLASH_BYTES); let high = 0, top = 0, sawEnd = false;
  for (const raw of String(text).split(/\r?\n/)) {
    const line = raw.trim(); if (!line) continue;
    if (line[0] !== ':' || line.length < 11 || /[^0-9a-f]/i.test(line.slice(1))) throw new Error('This is not a compiled Arduino program (bad HEX line).');
    const n = parseInt(line.slice(1, 3), 16), addr = parseInt(line.slice(3, 7), 16), type = parseInt(line.slice(7, 9), 16);
    if (line.length !== 11 + n * 2) throw new Error('The compiled program is cut off (HEX line has the wrong length).');
    let sum = 0; for (let i = 1; i < line.length; i += 2) sum += parseInt(line.slice(i, i + 2), 16);
    if (sum & 0xff) throw new Error('The compiled program is damaged (HEX checksum does not match).');
    if (type === 0) { const at = high + addr; if (at + n > FLASH_BYTES) throw new Error('The program is too big for an Uno (32 KB).'); for (let i = 0; i < n; i++) bytes[at + i] = parseInt(line.slice(9 + i * 2, 11 + i * 2), 16); top = Math.max(top, at + n); }
    else if (type === 1) { sawEnd = true; break; }
    else if (type === 2) high = parseInt(line.slice(9, 13), 16) << 4;
    else if (type === 4) high = parseInt(line.slice(9, 13), 16) << 16;
  }
  if (!sawEnd || !top) throw new Error('The compiled program is empty or cut off.');
  return { bytes, size: top };
}

// Arduino Uno pin number to chip port and bit. A0..A5 are 14..19.
export function pinOf(n: number): { port: PortName; bit: number } { return n <= 7 ? { port: 'D', bit: n } : n <= 13 ? { port: 'B', bit: n - 8 } : { port: 'C', bit: n - 14 }; }

export class UnoRunner {
  declare size: number; declare cpu: CPU; declare ports: Record<PortName, AVRIOPort>; declare timers: AVRTimer[]; declare usart: AVRUSART; declare adc: AVRADC;
  declare serial: string; declare pins: { high: boolean; mode: string; since: number; highCycles: number; changes: number; rose: number; pulse: number }[]; declare windowStart: number;
  constructor(hexText: unknown) {
    const { bytes, size } = parseHex(hexText);
    this.size = size;
    const program = new Uint16Array(FLASH_BYTES / 2); new Uint8Array(program.buffer).set(bytes);
    this.cpu = new CPU(program);
    this.ports = { B: new AVRIOPort(this.cpu, portBConfig), C: new AVRIOPort(this.cpu, portCConfig), D: new AVRIOPort(this.cpu, portDConfig) };
    this.timers = [new AVRTimer(this.cpu, timer0Config), new AVRTimer(this.cpu, timer1Config), new AVRTimer(this.cpu, timer2Config)];
    this.usart = new AVRUSART(this.cpu, usart0Config, F_CPU);
    this.adc = new AVRADC(this.cpu, adcConfig);
    this.serial = ''; this.usart.onByteTransmit = (b) => { this.serial += String.fromCharCode(b); if (this.serial.length > 20000) this.serial = this.serial.slice(-10000); };
    // Per pin: is it high now, when did it last change, how long was it high in the current window (for PWM).
    this.pins = Array.from({ length: 20 }, () => ({ high: false, mode: 'input', since: 0, highCycles: 0, changes: 0, rose: 0, pulse: 0 }));
    this.windowStart = 0;
    for (const [name, port] of Object.entries(this.ports)) port.addListener(() => this._readPort(name));
  }
  _readPort(name: string) {
    const base = name === 'D' ? 0 : name === 'B' ? 8 : 14, count = name === 'D' ? 8 : 6, now = this.cpu.cycles;
    for (let bit = 0; bit < count; bit++) {
      const st = this.ports[name as PortName].pinState(bit), p = this.pins[base + bit];
      const high = st === PinState.High;
      p.mode = st === PinState.High || st === PinState.Low ? 'output' : st === PinState.InputPullUp ? 'pullup' : 'input';
      if (high !== p.high) { if (p.high) { p.highCycles += now - p.since; p.pulse = now - p.rose; } else p.rose = now; p.high = high; p.since = now; p.changes++; }
    }
  }
  // Voltage on an analog input, 0 to 5 V. channel 0 is A0.
  setAnalog(channel: number, volts: number) { this.adc.channelValues[channel] = Math.max(0, Math.min(5, volts)); }
  // A button or wire on a digital input: true = 5 V, false = 0 V.
  setInput(pin: number, high: unknown) { const { port, bit } = pinOf(pin); this.ports[port].setPin(bit, !!high); }
  serialIn(text: unknown) { for (const ch of String(text)) this.usart.writeByte(ch.charCodeAt(0) & 0xff); }
  // Run the chip for this many milliseconds of its own time.
  run(ms: number) {
    const until = this.cpu.cycles + Math.round(ms * F_CPU / 1000);
    while (this.cpu.cycles < until) { avrInstruction(this.cpu); this.cpu.tick(); }
  }
  get millis() { return this.cpu.cycles / F_CPU * 1000; }
  // What every pin did since the last snapshot. duty: share of the time it was high (PWM brightness).
  snapshot(): ChipSnap {
    const now = this.cpu.cycles, span = Math.max(1, now - this.windowStart), out: PinSnap[] = [];
    for (let n = 0; n < 20; n++) {
      const p = this.pins[n]; const highCycles = p.highCycles + (p.high ? now - Math.max(p.since, this.windowStart) : 0);
      out.push({ pin: n, mode: p.mode, high: p.high, duty: +(Math.min(1, highCycles / span)).toFixed(3), pwm: p.changes >= 8, pulseUs: p.changes ? Math.round(p.pulse / F_CPU * 1e6) : 0 });
      p.highCycles = 0; p.pulse = 0; p.changes = 0; if (p.high) p.since = now;
    }
    this.windowStart = now;
    const serial = this.serial; this.serial = '';
    return { ms: Math.round(this.millis), pins: out, serial };
  }
}
