// "Real chip" panel: compiles the student's own Arduino code and runs the real machine code on an emulated Uno.
// The studio's normal Run button (its step-by-step teaching run) is untouched; this is a second, truer way to run.
// The compiler is inside the app (compile-worker and vendor/avr-gcc). It is fetched the first time Run is pressed, not before.
// The desktop version's ./build (arduino-cli on the laptop) stays as a spare for when the in-app compiler cannot load.
import type { PinSnap, ChipSnap, ChipCommand, CompileDone, CompileReply, CompileRequest } from './types';
interface ChipOptions { panel: HTMLElement; getCode: () => string; getLightPercent: () => number | string; getButton: () => unknown; onPins?: (pins: PinSnap[] | null) => void }
/** What avr-worker posts back to the page. */
type ChipReply = { type: 'loaded'; size: number } | ({ type: 'state' } & ChipSnap) | { type: 'error'; error: string } | { type: 'stopped' };
interface BuildAnswer { error?: string; detail?: string; hex: string }
/** What the first press of Run downloads, in megabytes (the files in vendor/avr-gcc). */
const COMPILER_MB = 6.5;
export function startChip({ panel, getCode, getLightPercent, getButton, onPins = () => {} }: ChipOptions) {
  const $ = <T extends HTMLElement = HTMLElement>(s: string) => panel.querySelector<T>(s)!;
  const btn = $<HTMLButtonElement>('#chipRun'), status = $('#chipStatus'), pinsEl = $('#chipPins'), serialEl = $('#chipSerial'), errEl = $('#chipError'), live = $('#chipLive');
  let worker: Worker | null = null, running = false, pins: PinSnap[] | null = null, lastLight: number | null = null, lastBtn: boolean | null = null, poll: number | null = null;
  for (let n = 0; n <= 13; n++) { const d = document.createElement('span'); d.className = 'chip-pin'; d.dataset.pin = n as unknown as string; d.innerHTML = `<i></i><b>${n}</b>`; pinsEl.append(d); }
  const say = (t: string) => { status.textContent = t; };
  const showError = (t: string) => { errEl.textContent = t; errEl.hidden = !t; };
  const lightVolts = () => 5 * (Number(getLightPercent()) || 0) / 100;

  function draw(state: ChipSnap) {
    pins = state.pins;
    for (const p of state.pins.slice(0, 14)) {
      const el = pinsEl.children[p.pin] as HTMLElement; const level = p.mode !== 'output' ? 0 : p.pwm ? p.duty : p.high ? 1 : 0;
      el.classList.toggle('out', p.mode === 'output'); el.style.setProperty('--on', level.toFixed(2));
      el.title = p.mode !== 'output' ? `Pin ${p.pin}: input` : p.pwm ? `Pin ${p.pin}: PWM ${Math.round(p.duty * 100)}%` : `Pin ${p.pin}: ${p.high ? 'HIGH' : 'LOW'}`;
    }
    if (state.serial) { serialEl.textContent = (serialEl.textContent + state.serial).slice(-4000); serialEl.scrollTop = serialEl.scrollHeight; }
    live.textContent = `running ${(state.ms / 1000).toFixed(1)} s`;
    onPins(state.pins);
  }
  function stop(msg = 'Stopped.') {
    if (worker) { worker.terminate(); worker = null; }
    clearInterval(poll!); running = false; pins = null; btn.textContent = '▶ Run on a real chip'; btn.setAttribute('aria-pressed', 'false'); live.textContent = 'off'; say(msg); onPins(null);
    for (const el of pinsEl.children as HTMLCollectionOf<HTMLElement>) { el.classList.remove('out'); el.style.setProperty('--on', 0 as unknown as string); }
  }
  const LOCAL = /^(127\.0\.0\.1|localhost)$/.test(location.hostname);
  let cc: Worker | null = null, ask = 0;
  /** Compile in the app. The compiler worker is made on the first call and kept, so later compiles start at once. */
  function compile(code: string, onProgress: (loaded: number, total: number) => void = () => {}) {
    return new Promise<CompileDone>((resolve) => {
      const id = ++ask;
      const lost = (text: string) => { if (cc) { cc.terminate(); cc = null; } resolve({ type: 'done', id, ok: false, reason: 'load', text }); };
      try { cc ??= new Worker(new URL(/* @vite-ignore */ './compile-worker.js', import.meta.url), { type: 'module' }); } catch (e) { return lost(String(e)); }
      const w = cc;
      const onMessage = (e: MessageEvent<CompileReply>) => {
        const m = e.data; if (m.id !== id) return;
        if (m.type === 'progress') return onProgress(m.loaded, m.total);
        w.removeEventListener('message', onMessage); w.removeEventListener('error', onError);
        if (!m.ok && m.reason === 'load') lost(m.text); else resolve(m);
      };
      const onError = (e: ErrorEvent) => { w.removeEventListener('message', onMessage); w.removeEventListener('error', onError); lost(e.message || 'The compiler could not start.'); };
      w.addEventListener('message', onMessage); w.addEventListener('error', onError);
      w.postMessage({ type: 'compile', id, code } satisfies CompileRequest);
    });
  }
  /** The spare: the desktop version's own compiler (arduino-cli behind ./build). Only on this computer, only when the in-app compiler cannot load. */
  async function desktopBuild(code: string): Promise<{ hex: string } | { failed: string; detail?: string }> {
    try {
      const res = await fetch('./build', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code }) });
      const r: BuildAnswer = await res.json();
      if (!r.error) return { hex: r.hex };
      return r.error === 'compile' ? { failed: 'The compiler found a problem in the code:', detail: r.detail } : { failed: r.error === 'no-compiler' ? 'No Arduino compiler found. Run get-arduino.ps1 once (it is in the studio folder).' : r.detail || 'Could not compile.' };
    } catch (e) { return { failed: 'The Arduino compiler could not be loaded. Check the internet connection and press Run again.' }; }
  }
  async function run() {
    showError(''); serialEl.textContent = ''; btn.disabled = true;
    const code = getCode(), first = !cc;
    say(first ? `Getting the Arduino compiler (about ${COMPILER_MB} MB, this first time only)...` : 'Compiling your code for an Arduino Uno...');
    const r = await compile(code, (loaded, total) => say(loaded < total ? `Getting the Arduino compiler: ${Math.round(100 * loaded / total)}% of about ${COMPILER_MB} MB (this first time only)...` : 'Compiling your code for an Arduino Uno...'));
    let hex: string;
    if (r.ok) hex = r.hex;
    else if (r.reason === 'code') { btn.disabled = false; say('The compiler found a problem in the code:'); return showError(r.text); }
    else if (r.reason === 'too-big') { btn.disabled = false; say('The program does not fit on the Uno.'); return showError(r.text); }
    else if (r.reason === 'load' && LOCAL) {
      say('Compiling with the desktop compiler...'); const d = await desktopBuild(code);
      if ('failed' in d) { btn.disabled = false; say(d.failed); if (d.detail) showError(d.detail); return; }
      hex = d.hex;
    }
    else { btn.disabled = false; if (r.reason === 'internal') console.error(new Error('Compiler: ' + r.text)); return say(r.reason === 'load' ? 'The Arduino compiler could not be loaded. Check the internet connection and press Run again.' : 'The compiler stopped unexpectedly. Press Run again.'); }
    btn.disabled = false;
    worker = new Worker(new URL(/* @vite-ignore */ './avr-worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = (e: MessageEvent<ChipReply>) => {
      const m = e.data;
      if (m.type === 'loaded') { running = true; btn.textContent = '■ Stop the chip'; btn.setAttribute('aria-pressed', 'true'); say(`Running your real program: ${m.size} bytes of the Uno's 32,256.`); }
      else if (m.type === 'state') draw(m);
      else if (m.type === 'error') { stop('The chip stopped.'); showError(m.error); console.error(new Error('Real chip: ' + m.error)); }
    };
    worker.onerror = (e) => { stop('The chip could not start.'); console.error(new Error('Real chip worker: ' + (e.message || 'error'))); };
    lastLight = lightVolts(); lastBtn = !!getButton();
    worker.postMessage({ type: 'load', hex, analog: { 0: lastLight }, inputs: { 2: lastBtn } } satisfies ChipCommand);
    // The virtual light sensor is on A0 and the lab button on pin 2, as in the studio's blocks.
    poll = setInterval(() => {
      if (!worker) return;
      const v = lightVolts(); if (v !== lastLight) { lastLight = v; worker.postMessage({ type: 'analog', channel: 0, volts: v } satisfies ChipCommand); }
      const b = !!getButton(); if (b !== lastBtn) { lastBtn = b; worker.postMessage({ type: 'input', pin: 2, high: b } satisfies ChipCommand); }
    }, 50);
  }
  btn.addEventListener('click', () => { if (running || worker) stop(); else run(); });
  say(`Ready. The Arduino compiler is inside the studio: it is fetched once (about ${COMPILER_MB} MB) the first time you press Run.`);
  return { running: () => running, pins: () => pins, stop, run, compile };
}
