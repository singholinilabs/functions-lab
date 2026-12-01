// Breadboard and circuit rules. Pure functions: no 3D, no DOM, so they can be tested with plain data.
import type { Part, Sources, LedState, CapState, EvalResult } from './types';
interface Reach { ohms: number; v: number; pin: string }
type Placed = Part & { legs: [string, string] };
export const COLS = 30;
export const ROWS = ['tp', 'tn', 'a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'bp', 'bn'];
export const HEADER = ['5V', 'GND', 'D2', 'D9', 'D10', 'D11', 'A0', 'A1', 'D3', 'D6', 'D8', 'D13'];   // D2, A0 and A1 are inputs: the Arduino only reads them (4.16 added D3, D6, D8, D13 and A1)
export const LED_DROP = 2.0;     // volts across a red LED when lit
export const LED_FULL_MA = 15;   // current that counts as full brightness
export const LED_MAX_MA = 30;    // above this the LED would be damaged

// Which strip of metal a hole belongs to. Holes on the same strip are connected.
export function netOfHole(hole: string): string {
  if (hole.startsWith('H:')) return hole;               // Arduino header pin
  const m = /^([a-z]+)(\d+)$/.exec(hole);
  if (!m) throw new Error('bad hole ' + hole);
  const [, row, col] = m;
  if (row === 'tp' || row === 'tn' || row === 'bp' || row === 'bn') return 'rail:' + row; // rails run the full length
  if ('abcde'.includes(row)) return 'top:' + col;      // a to e in one column are joined
  if ('fghij'.includes(row)) return 'bot:' + col;      // f to j in one column are joined
  throw new Error('bad row ' + row);
}

function unionFind() {
  const p = new Map<string, string>();
  const find = (x: string): string => { if (!p.has(x)) p.set(x, x); while (p.get(x) !== x) { p.set(x, p.get(p.get(x)!)!); x = p.get(x)!; } return x; };
  return { find, union: (a: string, b: string) => p.set(find(a), find(b)) };
}

// parts: [{ id, kind: 'wire'|'resistor'|'capacitor'|'led', legs: [hole|null, hole|null], ohms? }]
//   For an LED, legs[0] is the long leg (anode, +) and legs[1] the short leg (cathode, -).
// sources: { 'H:5V': 5, 'H:GND': 0, 'H:D9': 5 or 0, ... } and optional duty: { 'H:D9': 0..1 }
export function evaluate(parts: Part[], sources: Sources, duty: Record<string, number> = {}): EvalResult {
  const uf = unionFind();
  const placed = (p: Part): p is Placed => !!(p.legs[0] && p.legs[1]);
  for (const p of parts) if (p.kind === 'wire' && placed(p)) uf.union(netOfHole(p.legs[0]), netOfHole(p.legs[1]));
  const root = (hole: string): string => uf.find(netOfHole(hole));

  // Voltage of each joined group, and short circuits where two different voltages meet.
  const volt = new Map<string, number>(), srcOf = new Map<string, string>(), messages: string[] = [];
  let short = false;
  for (const [pin, v] of Object.entries(sources)) {
    const r = uf.find(pin);
    if (volt.has(r) && volt.get(r) !== v) {
      short = true;
      messages.push(`Short circuit: ${srcOf.get(r)!.slice(2)} and ${pin.slice(2)} are joined by wires only. Move a wire.`);
    } else { volt.set(r, v); srcOf.set(r, pin); }
  }

  const resistors = parts.filter((p): p is Placed => p.kind === 'resistor' && placed(p));
  // Lowest total resistance from a group to any group with the wanted voltage, through resistors only.
  function reach(start: string, wantHigh: boolean): Reach | null {
    const best = new Map<string, number>([[start, 0]]), queue = [start];
    let found: Reach | null = null;
    while (queue.length) {
      queue.sort((a, b) => best.get(a)! - best.get(b)!);
      const n = queue.shift()!, r = best.get(n)!;
      if (volt.has(n) && (wantHigh ? volt.get(n)! > 0 : volt.get(n) === 0)) { found = { ohms: r, v: volt.get(n)!, pin: srcOf.get(n)! }; break; }
      for (const res of resistors) {
        const a = root(res.legs[0]), b = root(res.legs[1]);
        const next = n === a ? b : n === b ? a : null;
        if (next && (!best.has(next) || best.get(next)! > r + res.ohms!)) { best.set(next, r + res.ohms!); queue.push(next); }
      }
    }
    return found;
  }

  const leds: Record<string, LedState> = {}, caps: Record<string, CapState> = {};
  for (const p of parts) {
    if (p.kind === 'led') {
      if (!placed(p)) { leds[p.id] = { lit: false, brightness: 0, mA: 0, msg: 'Not in the breadboard yet.' }; continue; }
      const a = root(p.legs[0]), k = root(p.legs[1]);
      if (a === k) { leds[p.id] = { lit: false, brightness: 0, mA: 0, msg: 'Both legs are in the same strip, so no current flows through it.' }; continue; }
      const up = reach(a, true), down = reach(k, false);
      if (short) { leds[p.id] = { lit: false, brightness: 0, mA: 0, msg: 'Fix the short circuit first.' }; continue; }
      if (up && down) {
        const ohms = up.ohms + down.ohms;
        if (ohms === 0) { leds[p.id] = { lit: false, brightness: 0, mA: 0, burnt: true, msg: 'No resistor: too much current would burn out the LED. Add a resistor in series.' }; continue; }
        const mA = Math.max(0, (up.v - LED_DROP) / ohms * 1000);
        const d = duty[up.pin] ?? 1;
        leds[p.id] = { lit: mA > 0.5 && d > 0, brightness: Math.min(1, mA / LED_FULL_MA) * d, mA: +mA.toFixed(1),
          msg: mA > LED_MAX_MA ? `About ${mA.toFixed(0)} mA: too much. Use a bigger resistor.` : `On: about ${mA.toFixed(1)} mA through ${ohms} ohms from ${up.pin.slice(2)}${d < 1 ? `, dimmed to ${Math.round(d * 100)}% by PWM` : ''}.` };
        continue;
      }
      if (reach(k, true) && reach(a, false)) { leds[p.id] = { lit: false, brightness: 0, mA: 0, msg: 'The LED is backwards. The long leg (+) must point toward 5 V.' }; continue; }
      leds[p.id] = { lit: false, brightness: 0, mA: 0, msg: up ? 'The short leg (-) is not connected to GND yet.' : 'The long leg (+) is not connected to 5 V or a pin yet.' };
    }
    if (p.kind === 'capacitor') {
      if (!placed(p)) { caps[p.id] = { charged: false, msg: 'Not in the breadboard yet.' }; continue; }
      const a = root(p.legs[0]), b = root(p.legs[1]);
      const hi = reach(a, true) && reach(b, false) || reach(b, true) && reach(a, false);
      const via = hi ? (reach(a, true) && reach(b, false) ? reach(a, true)!.ohms + reach(b, false)!.ohms : reach(b, true)!.ohms + reach(a, false)!.ohms) : 0;
      caps[p.id] = hi && !short
        ? { charged: true, msg: via ? `Charged through ${via} ohms. Time constant R x C = ${(via * p.farads!).toFixed(2)} s.` : 'Charged to 5 V straight away (no resistor).' }
        : { charged: false, msg: 'Not across a voltage, so it stays empty.' };
    }
  }
  return { short, leds, caps, messages };
}
