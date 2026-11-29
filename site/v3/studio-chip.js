// "Real chip" panel: compiles the student's own Arduino code and runs the real machine code on an emulated Uno.
// The studio's normal Run button (its step-by-step teaching run) is untouched; this is a second, truer way to run.
export function startChip({ panel, getCode, getLightPercent, getButton, onPins = () => {} }) {
  const $ = (s) => panel.querySelector(s);
  const btn = $('#chipRun'), status = $('#chipStatus'), pinsEl = $('#chipPins'), serialEl = $('#chipSerial'), errEl = $('#chipError'), live = $('#chipLive');
  let worker = null, running = false, pins = null, lastLight = null, lastBtn = null, poll = null;
  for (let n = 0; n <= 13; n++) { const d = document.createElement('span'); d.className = 'chip-pin'; d.dataset.pin = n; d.innerHTML = `<i></i><b>${n}</b>`; pinsEl.append(d); }
  const say = (t) => { status.textContent = t; };
  const showError = (t) => { errEl.textContent = t; errEl.hidden = !t; };
  const lightVolts = () => 5 * (Number(getLightPercent()) || 0) / 100;

  function draw(state) {
    pins = state.pins;
    for (const p of state.pins.slice(0, 14)) {
      const el = pinsEl.children[p.pin]; const level = p.mode !== 'output' ? 0 : p.pwm ? p.duty : p.high ? 1 : 0;
      el.classList.toggle('out', p.mode === 'output'); el.style.setProperty('--on', level.toFixed(2));
      el.title = p.mode !== 'output' ? `Pin ${p.pin}: input` : p.pwm ? `Pin ${p.pin}: PWM ${Math.round(p.duty * 100)}%` : `Pin ${p.pin}: ${p.high ? 'HIGH' : 'LOW'}`;
    }
    if (state.serial) { serialEl.textContent = (serialEl.textContent + state.serial).slice(-4000); serialEl.scrollTop = serialEl.scrollHeight; }
    live.textContent = `running ${(state.ms / 1000).toFixed(1)} s`;
    onPins(state.pins);
  }
  function stop(msg = 'Stopped.') {
    if (worker) { worker.terminate(); worker = null; }
    clearInterval(poll); running = false; pins = null; btn.textContent = '▶ Run on a real chip'; btn.setAttribute('aria-pressed', 'false'); live.textContent = 'off'; say(msg); onPins(null);
    for (const el of pinsEl.children) { el.classList.remove('out'); el.style.setProperty('--on', 0); }
  }
  async function run() {
    showError(''); serialEl.textContent = ''; btn.disabled = true; say('Compiling your code for an Arduino Uno...');
    let r;
    try {
      const res = await fetch('./build', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: getCode() }) });
      r = await res.json();
    } catch (e) { btn.disabled = false; return say('The compiler needs the studio opened with start-studio.ps1.'); }
    btn.disabled = false;
    if (r.error) {
      say(r.error === 'compile' ? 'The compiler found a problem in the code:' : r.error === 'no-compiler' ? 'No Arduino compiler found. Run get-arduino.ps1 once (it is in the studio folder).' : r.detail || 'Could not compile.');
      if (r.error === 'compile') showError(r.detail); return;
    }
    worker = new Worker(new URL('./avr-worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = (e) => {
      const m = e.data;
      if (m.type === 'loaded') { running = true; btn.textContent = '■ Stop the chip'; btn.setAttribute('aria-pressed', 'true'); say(`Running your real program: ${m.size} bytes of the Uno's 32,256.`); }
      else if (m.type === 'state') draw(m);
      else if (m.type === 'error') { stop('The chip stopped.'); showError(m.error); console.error(new Error('Real chip: ' + m.error)); }
    };
    worker.onerror = (e) => { stop('The chip could not start.'); console.error(new Error('Real chip worker: ' + (e.message || 'error'))); };
    lastLight = lightVolts(); lastBtn = !!getButton();
    worker.postMessage({ type: 'load', hex: r.hex, analog: { 0: lastLight }, inputs: { 2: lastBtn } });
    // The virtual light sensor is on A0 and the lab button on pin 2, as in the studio's blocks.
    poll = setInterval(() => {
      if (!worker) return;
      const v = lightVolts(); if (v !== lastLight) { lastLight = v; worker.postMessage({ type: 'analog', channel: 0, volts: v }); }
      const b = !!getButton(); if (b !== lastBtn) { lastBtn = b; worker.postMessage({ type: 'input', pin: 2, high: b }); }
    }, 50);
  }
  btn.addEventListener('click', () => { if (running || worker) stop(); else run(); });
  // On the public website there is no local server, so there is no compiler: say so and do not keep asking.
  const LOCAL = /^(127\.0\.0\.1|localhost)$/.test(location.hostname);
  if (!LOCAL) { btn.disabled = true; say('Running real code needs the desktop version of the studio (start-studio.ps1), because the compiler runs on your own computer.'); return { running: () => false, pins: () => null, stop, run: async () => {} }; }
  // The compiler only exists beside the desktop version. The public website has none, so it is not asked (asking gave a 404 on every visit).
  (/^(127\.0\.0\.1|localhost)$/.test(location.hostname) ? fetch('./build/status') : Promise.reject(new Error('website'))).then(r => r.json()).then(s => { if (!s.ok) say('No Arduino compiler found yet. Run get-arduino.ps1 once (it is in the studio folder).'); else say('Ready. Compiler: ' + s.version.split('\n')[0]); }).catch(() => say('Needs the studio opened with start-studio.ps1.'));
  return { running: () => running, pins: () => pins, stop, run };
}
