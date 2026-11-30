// Hand feel: how fast and how steady the hand ring is, and trackpad mode. Saved on this device only.
// The same small panel is shown on the Controls page and beside the 3D workbench; both stay in step.
import { DEFAULT_TUNE, safeTune } from './hand-tracking.js';
import type { Tune } from './types';
interface TuneOptions { tune: Tune; mounts?: (HTMLElement | null | undefined)[]; onFit?: (() => void) | null; onChange?: ((t: Tune) => void) | null }
interface TuneView { speed: HTMLInputElement; steady: HTMLInputElement; clutch: HTMLInputElement; speedOut: HTMLElement; steadyOut: HTMLElement }

const KEY = 'fms-hand-tune';
// A phone is held close and the hand fills the camera picture, so the normal setting feels far too fast there.
export function isPhone(w = window) { try { return w.matchMedia('(pointer: coarse)').matches && Math.min(w.innerWidth, w.innerHeight) < 700; } catch (e) { return false; } }
export function defaultTune(phone = isPhone()): Tune { return phone ? { speed: 0.6, steady: 72, clutch: false } : { ...DEFAULT_TUNE }; }
export function loadTune(store: Pick<Storage, 'getItem'> = localStorage, phone = isPhone()): Tune {
  try { const raw = JSON.parse(store.getItem(KEY) || 'null'); if (raw && typeof raw === 'object') return safeTune(raw); } catch (e) {}
  return defaultTune(phone);
}
export function saveTune(t: Tune, store: Pick<Storage, 'setItem'> = localStorage) { try { store.setItem(KEY, JSON.stringify({ speed: t.speed, steady: t.steady, clutch: t.clutch })); } catch (e) {} }

const speedWord = (s: number) => (s < 0.55 ? 'very slow' : s < 0.85 ? 'slow' : s <= 1.15 ? 'normal' : s <= 1.6 ? 'fast' : 'very fast');
const steadyWord = (s: number) => (s < 25 ? 'quick, more shake' : s < 45 ? 'quick' : s <= 60 ? 'normal' : s <= 80 ? 'steady' : 'very steady, a little lag');

// tune is the one shared object the hand tracker reads on every camera frame, so changes act at once.
export function startTune({ tune, mounts = [], onFit = null, onChange = null }: TuneOptions = {} as TuneOptions) {
  if (!document.getElementById('tuneCss')) {
    const css = document.createElement('style'); css.id = 'tuneCss';
    css.textContent = `.tune{display:grid;gap:10px;font:14px/1.35 system-ui,Arial,sans-serif}.tune label.rg{display:grid;gap:4px}.tune .top{display:flex;justify-content:space-between;gap:8px;font-weight:600}.tune .top .val{font-weight:500;opacity:.85}
.tune input[type=range]{width:100%;min-height:32px}.tune small{display:block;opacity:.8;font-size:12px}.tune .row{display:flex;gap:8px;flex-wrap:wrap}.tune label.ck{display:flex;gap:8px;align-items:flex-start}.tune label.ck input{width:20px;height:20px;margin-top:2px;flex:none}`;
    document.head.appendChild(css);
  }
  const views: TuneView[] = [];
  const paint = () => { for (const v of views) { v.speed.value = String(Math.round(tune.speed * 100)); v.steady.value = String(Math.round(tune.steady)); v.clutch.checked = !!tune.clutch; v.speedOut.textContent = `${Math.round(tune.speed * 100)}% (${speedWord(tune.speed)})`; v.steadyOut.textContent = steadyWord(tune.steady); } };
  const set = (patch: Partial<Tune>, save = true) => { Object.assign(tune, safeTune({ ...tune, ...patch })); if (save) saveTune(tune); paint(); if (onChange) onChange(tune); try { window.FMActivity && window.FMActivity.log && window.FMActivity.log('tune', { speed: tune.speed, steady: tune.steady, clutch: tune.clutch }); } catch (e) {} };
  mounts.filter(Boolean).forEach((host, i) => {
    const n = 'tune' + i, box = document.createElement('div'); box.className = 'tune';
    box.innerHTML = `<label class="rg"><span class="top"><span>Ring speed</span><span class="val" id="${n}SpeedOut"></span></span><input type="range" id="${n}Speed" data-tune="speed" min="30" max="250" step="5" aria-describedby="${n}SpeedHelp"><small id="${n}SpeedHelp">Lower if the ring jumps too far for a small hand movement.</small></label>
<label class="rg"><span class="top"><span>Steadiness</span><span class="val" id="${n}SteadyOut"></span></span><input type="range" id="${n}Steady" data-tune="steady" min="0" max="100" step="2" aria-describedby="${n}SteadyHelp"><small id="${n}SteadyHelp">Higher stops the ring shaking. Lower makes it follow faster.</small></label>
<label class="ck"><input type="checkbox" id="${n}Clutch" data-tune="clutch"><span>Trackpad mode<small>The ring moves by how far your hand moves, like a laptop trackpad. Make a fist to hold the ring still while you bring your hand back. Best on a phone.</small></span></label>
<div class="row">${onFit ? '<button type="button" class="btn small" data-tune="fit">🎯 Fit to my reach</button>' : ''}<button type="button" class="btn small" data-tune="reset">Back to normal</button></div>`;
    host!.appendChild(box);
    const v: TuneView = { speed: box.querySelector<HTMLInputElement>('[data-tune=speed]')!, steady: box.querySelector<HTMLInputElement>('[data-tune=steady]')!, clutch: box.querySelector<HTMLInputElement>('[data-tune=clutch]')!, speedOut: box.querySelector<HTMLElement>(`#${n}SpeedOut`)!, steadyOut: box.querySelector<HTMLElement>(`#${n}SteadyOut`)! };
    v.speed.addEventListener('input', () => set({ speed: +v.speed.value / 100 }));
    v.steady.addEventListener('input', () => set({ steady: +v.steady.value }));
    v.clutch.addEventListener('change', () => set({ clutch: v.clutch.checked }));
    box.querySelector('[data-tune=reset]')!.addEventListener('click', () => set(defaultTune()));
    const fit = box.querySelector('[data-tune=fit]'); if (fit) fit.addEventListener('click', () => onFit!());
    views.push(v);
  });
  paint();
  return { get: () => ({ speed: tune.speed, steady: tune.steady, clutch: tune.clutch }), set, defaults: defaultTune };
}
