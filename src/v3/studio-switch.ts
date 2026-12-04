// 4.26 "Everything is a circuit", step 1: buttons are switches. Shared by the Studio pages.
// - Press: the button clicks down (CSS, studio-switch.css). No sound on ordinary clicks.
// - LED states on a button: busy (breathing yellow), ok (green), err (red flicker and a small shake).
// - Circuit sounds, made live with Web Audio (no files), only for real moments. Quiet. One mute switch,
//   localStorage "fm-sound" ("off" mutes), shared with the story labs on the same site.
// © 2026 Parminder Singh. All rights reserved.
export type Sound = 'ok' | 'unlock' | 'stamp' | 'badge' | 'no';
const KEY = 'fm-sound';
let ac: AudioContext | null = null;
export const heard: Sound[] = [];   // for the tests

export function soundOn(): boolean { try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; } }
export function setSound(on: boolean): void { try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* storage blocked */ } syncToggles(); }

/** Plays one short circuit sound (nothing when muted, or when the browser has no Web Audio). */
export function sfx(k: Sound): void {
  heard.push(k); if (!soundOn()) return;
  try {
    const C = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext; if (!C) return;
    ac = ac || new C(); if (ac.state === 'suspended') void ac.resume(); const a = ac, t = a.currentTime;
    const note = (f: number, at: number, dur: number, type: OscillatorType = 'sine', vol = 0.05) => {
      const o = a.createOscillator(), e = a.createGain(); o.type = type; o.frequency.value = f;
      e.gain.setValueAtTime(0.0001, t + at); e.gain.exponentialRampToValueAtTime(vol, t + at + 0.012); e.gain.exponentialRampToValueAtTime(0.0001, t + at + dur);
      o.connect(e); e.connect(a.destination); o.start(t + at); o.stop(t + at + dur + 0.03);
    };
    if (k === 'ok') { note(660, 0, 0.12); note(990, 0.07, 0.16); }
    else if (k === 'unlock') { note(1800, 0, 0.03, 'square', 0.03); note(880, 0.05, 0.12); note(1320, 0.12, 0.2); }
    else if (k === 'stamp') { note(110, 0, 0.16, 'sine', 0.09); note(220, 0, 0.06, 'square', 0.02); }
    else if (k === 'badge') { [523, 659, 784, 1047].forEach((f, i) => note(f, i * 0.07, 0.18, 'triangle', 0.05)); }
    else { note(150, 0, 0.1, 'square', 0.03); note(120, 0.12, 0.12, 'square', 0.03); }
  } catch { /* no sound: fine */ }
}

const timers = new WeakMap<Element, ReturnType<typeof setTimeout>>();
/** Lights the small LED on a button: busy stays until changed; ok and err fade after 1.4 s. */
export function led(el: Element | null, k: 'busy' | 'ok' | 'err' | null): void {
  if (!el) return; clearTimeout(timers.get(el));
  if (!k) { el.removeAttribute('data-led'); return; }
  el.setAttribute('data-led', k);
  if (k !== 'busy') timers.set(el, setTimeout(() => el.removeAttribute('data-led'), 1400));
}

/** Every [data-sound-toggle] button shows and flips the one sound switch. */
function syncToggles(): void {
  const on = soundOn();
  document.querySelectorAll<HTMLButtonElement>('[data-sound-toggle]').forEach((b) => { b.setAttribute('aria-pressed', String(on)); b.textContent = on ? 'Sound on' : 'Sound off'; });
}
export function startSwitch(): void {
  syncToggles();
  document.addEventListener('click', (e) => {
    const b = (e.target as Element | null)?.closest?.('[data-sound-toggle]'); if (!b) return;
    const on = !soundOn(); setSound(on); if (on) sfx('ok');
  });
  (window as unknown as { FMSwitch: unknown }).FMSwitch = { sfx, led, soundOn, setSound, heard };
}
