// Keeps the emulated Arduino Uno running in real time, off the main thread.
import { UnoRunner } from './avr-runner.js';
import type { ChipCommand } from './types';
let uno: UnoRunner | null = null, timer: number | null = null, last = 0, sent = 0;
const stop = () => { clearInterval(timer!); timer = null; uno = null; };
self.onmessage = (e: MessageEvent<ChipCommand>) => {
  const m = e.data;
  try {
    if (m.type === 'load') {
      stop(); uno = new UnoRunner(m.hex);
      for (const [ch, v] of Object.entries(m.analog || {})) uno.setAnalog(+ch, v);
      for (const [pin, high] of Object.entries(m.inputs || {})) uno.setInput(+pin, high);
      last = performance.now(); sent = last;
      timer = setInterval(() => {
        if (!uno) return;
        const now = performance.now(); uno.run(Math.min(now - last, 60)); last = now; // never try to catch up more than 60 ms: a slow laptop slows the chip, it does not freeze
        if (now - sent >= 50) { sent = now; self.postMessage({ type: 'state', ...uno.snapshot() }); }
      }, 16);
      self.postMessage({ type: 'loaded', size: uno.size });
    } else if (m.type === 'analog' && uno) uno.setAnalog(m.channel, m.volts);
    else if (m.type === 'input' && uno) uno.setInput(m.pin, m.high);
    else if (m.type === 'serial' && uno) uno.serialIn(m.text);
    else if (m.type === 'stop') { stop(); self.postMessage({ type: 'stopped' }); }
  } catch (err) { stop(); self.postMessage({ type: 'error', error: String((err && (err as Error).message) || err) }); }
};
