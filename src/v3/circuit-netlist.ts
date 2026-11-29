// Turns the parts on the 3D breadboard into a SPICE netlist, and reads ngspice's answer back.
// Pure code: no browser, no three.js. The quick rules in circuit-logic.js stay as the instant first answer;
// this gives the real numbers (volts and milliamps) a moment later.
import { netOfHole } from './circuit-logic.js';
import type { Part, Sources, Built, Real, SimResult } from './types';
type Placed = Part & { legs: [string, string] };

// "Typical" 5 mm LED models, chosen to land near common datasheet values (red about 1.9 V and green about
// 2.1 V at 10 to 15 mA). They are NOT taken from the kit's own datasheet: check before teaching exact numbers.
export const LED_MODELS: Record<string, { name: string; spice: string }> = {
  LED1: { name: 'REDLED', spice: '.model REDLED D(Is=1e-19 N=1.8 Rs=2)' },
  LED2: { name: 'GRNLED', spice: '.model GRNLED D(Is=1e-21 N=1.9 Rs=3)' },
};
export const PIN_OHMS = 25;        // inside an ATmega328P output pin, roughly
export const PIN_SAFE_MA = 20;     // recommended most per pin
export const PIN_MAX_MA = 40;      // absolute most per pin: above this the pin can be damaged
export const LED_SAFE_MA = 20;

function unionFind() {
  const p = new Map<string, string>();
  const find = (x: string): string => { if (!p.has(x)) p.set(x, x); while (p.get(x) !== x) { p.set(x, p.get(p.get(x)!)!); x = p.get(x)!; } return x; };
  return { find, union: (a: string, b: string) => p.set(find(a), find(b)) };
}

// parts and sources: the same shapes circuit-logic.js evaluate() takes.
// Returns { netlist, leds: [id], pins: [pin], skipped } or { netlist: null, reason }.
// probes: header pins the Arduino reads (inputs), e.g. ['H:D2', 'H:A0']. Their node voltages come back from readOp.
export function buildNetlist(parts: Part[], sources: Sources, probes: string[] = []): Built {
  const placed = (p: Part): p is Placed => !!(p.legs && p.legs[0] && p.legs[1]);
  const uf = unionFind();
  for (const p of parts) if (p.kind === 'wire' && placed(p)) uf.union(netOfHole(p.legs[0]), netOfHole(p.legs[1]));
  // Two different voltages joined by wires only: a dead short. The quick rules already say so; SPICE cannot solve it.
  const seen = new Map<string, number>();
  for (const [pin, v] of Object.entries(sources)) { const r = uf.find(pin); if (seen.has(r) && seen.get(r) !== v) return { netlist: null, reason: 'short' }; seen.set(r, v); }
  const gnd = uf.find('H:GND');
  const names = new Map<string, string>(); let n = 0;
  const node = (hole: string): string => { const r = uf.find(netOfHole(hole)); if (r === gnd) return '0'; if (!names.has(r)) names.set(r, 'n' + (++n)); return names.get(r)!; };
  const lines = ['* Function Machines Studio breadboard'], leds: string[] = [], pins: string[] = [], models = new Set<string>();
  let used = 0;
  for (const p of parts) {
    if (!placed(p)) continue;
    const a = node(p.legs[0]), b = node(p.legs[1]);
    if (p.kind === 'resistor') { if (a !== b) { lines.push(`R${p.id} ${a} ${b} ${p.ohms}`); used++; } }
    else if (p.kind === 'capacitor') { if (a !== b) { lines.push(`C${p.id} ${a} ${b} ${p.farads}`); used++; } }
    else if (p.kind === 'led') {
      if (a === b) continue;
      const m = LED_MODELS[p.id] || LED_MODELS.LED1; models.add(m.spice);
      // A 0 V source in series is SPICE's ammeter: its current is the LED current, plus for the right way round.
      lines.push(`VM${p.id} ${a} m${p.id} 0`, `D${p.id} m${p.id} ${b} ${m.name}`); leds.push(p.id); used++;
    }
  }
  if (!used) return { netlist: null, reason: 'empty' };
  for (const [pin, v] of Object.entries(sources)) {
    if (pin === 'H:GND') continue;
    const r = uf.find(pin); if (!names.has(r) && r !== gnd) continue; // nothing is connected to this pin
    const name = pin.slice(2), nd = r === gnd ? '0' : names.get(r);
    // The 5V pin is a stiff supply; an output pin has about 25 ohms inside it.
    if (name === '5V') lines.push(`V${name} ${nd} 0 DC ${v}`);
    else lines.push(`V${name} s${name} 0 DC ${v}`, `RS${name} s${name} ${nd} ${PIN_OHMS}`);
    pins.push(name);
  }
  // A very large resistor from every node to ground, so a leg left hanging does not stop the solver.
  for (const nm of [...names.values(), ...leds.map(id => 'm' + id)]) lines.push(`RLK${nm} ${nm} 0 1G`);
  lines.push(...models, '.op', '.end');
  const probeNodes: Record<string, string | null> = {};
  for (const pin of probes) { const r = uf.find(pin); probeNodes[pin.slice(2)] = r === gnd ? '0' : (names.get(r) || null); }
  return { netlist: lines.join('\n'), leds, pins, probes: probeNodes };
}

// result: what eecircuit-engine's runSim() returns. Gives { leds: { id: { mA, volts } }, pins: { name: mA } }.
export function readOp(result: SimResult, built: Extract<Built, { netlist: string }>): Real {
  const val = (name: string): number | null => { const d = (result.data || []).find(x => x.name.toLowerCase() === name.toLowerCase()); if (!d) return null; const v = d.values[0]; return typeof v === 'number' ? v : (v && v.real) ?? null; };
  const out: Real = { leds: {}, pins: {}, probes: {} };
  for (const [name, nd] of Object.entries(built.probes || {})) out.probes[name] = nd == null ? null : nd === '0' ? 0 : val(`v(${nd})`);
  for (const id of built.leds) {
    const i = val(`i(vm${id})`), va = val(`v(m${id})`);
    const cathode = (() => { const line = built.netlist.split('\n').find(l => l.startsWith(`D${id} `)); const nd = line!.split(' ')[2]; return nd === '0' ? 0 : val(`v(${nd})`); })();
    out.leds[id] = { mA: i == null ? null : +(i * 1000).toFixed(2), volts: va == null || cathode == null ? null : +(va - cathode).toFixed(2) };
  }
  for (const name of built.pins) { const i = val(`i(v${name})`); out.pins[name] = i == null ? null : +(-i * 1000).toFixed(2); } // SPICE counts current into the + terminal
  return out;
}

// Plain-English lines for the "What the circuit is doing" list.
export function describe(real: Real): string[] {
  const lines: string[] = [];
  for (const [id, r] of Object.entries(real.leds)) {
    if (r.mA == null) continue;
    const who = id === 'LED1' ? 'Red LED' : 'Green LED';
    if (r.mA > LED_SAFE_MA) lines.push(`${who}, measured: ${r.mA.toFixed(1)} mA is too much for the LED (keep it under ${LED_SAFE_MA} mA). Use a bigger resistor.`);
    else if (r.mA >= 0.5) lines.push(`${who}, measured: ${r.mA.toFixed(1)} mA, ${r.volts!.toFixed(2)} V across it.`);
  }
  for (const [name, mA] of Object.entries(real.pins)) {
    if (mA == null || name === '5V') continue;
    if (mA > PIN_MAX_MA) lines.push(`Pin ${name}: ${mA.toFixed(0)} mA would damage the Arduino pin (never go over ${PIN_MAX_MA} mA).`);
    else if (mA > PIN_SAFE_MA) lines.push(`Pin ${name}: ${mA.toFixed(0)} mA is more than the ${PIN_SAFE_MA} mA a pin should give.`);
  }
  return lines;
}
