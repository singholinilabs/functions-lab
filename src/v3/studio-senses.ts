// Turns head, eyes, face, whole body and voice into studio actions, and shows what was understood.
import { headPose, shapes, lookScore, scrollFromLook, expressions, lean, holdTimer, bodyInfo, dwellClicker, eyeDirection } from './body-logic.js';
import { parseCommand, COMMAND_LIST } from './voice-logic.js';
import { loadVoice, startMic } from './voice-vosk.js';
import type { Voice } from './voice-vosk.js';
import type { Point } from './types';
/** One hand as the page's hand code takes it. */
interface FedHand { pointer: Point; palm: Point; pinched: boolean; fist: boolean }
/** The parts of the 3D workbench that voice and face control. */
interface BenchLike { zoomBy(f: number): void; turnBy(a: number): void; resetView(): void; reset(): void }
/** What the page hands to createSenses. */
interface SensesCtx {
  el: { hud: HTMLElement; help: HTMLElement; dot: HTMLElement };
  opt: { lookScroll(): boolean; depth(): boolean; face(): boolean; body(): boolean; wake?: () => boolean };
  feedHands(h: { right: FedHand | null; left: FedHand | null; source: string }): void;
  handsSeenAt(): number; pinching(): boolean; hoverEl(): HTMLElement | null; handState(): { right: string; left: string };
  readonly bench: BenchLike | null | undefined; readonly scope3d?: unknown;
  bigBench(on: boolean): void; setReading(on: boolean): void; reading(): boolean; isBig(): boolean;
}
/** What the camera models report for one frame. */
interface BodyFrame { face?: { landmarks: Point[]; blendshapes?: { categoryName: string; score: number }[] | null } | null; pose?: Point[] | null }

const TIPS: Record<string, string> = {
  labPanel: 'The lab bench shows the Arduino and what each pin is doing. Press Run to watch your program, or hold the button and change the light.',
  benchPanel: 'Pinch a part with your right hand to pick it up, open your fingers over a hole to drop it. A left fist turns the bench. Say "open workbench" for the big view.',
  instPanel: 'The oscilloscope draws each pin over the last 20 seconds. Point at it and move a left fist to turn it.',
  ctrlPanel: 'Turn hands, head, face, body and voice on or off here.',
  editorPanel: 'Build your program from blocks. Pinch a block to pick it, or say "run".',
  missionPanel: 'Each mission asks you to make the Arduino do one thing. Read it, build the blocks, then run.',
  specsTab: 'This shows what is inside the chosen board: memory, timers and which pins can dim.',
};

export function createSenses(ctx: SensesCtx) {
  // ctx: { el: {...}, opt: {lookScroll, depth, face, body, wake}, feedHands, handsSeenAt, hoverEl, bench, scope3d, bigBench, isBig }
  const { el, opt } = ctx;
  const base = { pitch: 0, size: 0, n: 0, sumP: 0, sumS: 0 };
  const puzzledFor = holdTimer(1500), bothUpFor = holdTimer(800), dwell = dwellClicker(1300);
  let hx = 0, hy = 0, lastHx = 9, lastHy = 9, lastHud = 0, helpUntil = 0, dwellClickNext = false;
  const said = { text: '', action: '' };
  const state: { head: string; face: string; body: string; look: number; eyes?: string } = { head: '', face: '', body: '', look: 0 };

  function calibrate() { base.n = 0; base.sumP = 0; base.sumS = 0; state.head = 'look at the screen: setting straight ahead'; }

  function showHelp(reason?: string) {
    const target = (ctx.hoverEl() && ctx.hoverEl()!.closest('section,[id$="Tab"]')) || [...document.querySelectorAll<HTMLElement>('section.panel,#specsTab')].find(s => { const r = s.getBoundingClientRect(); return s.offsetParent && r.top < innerHeight / 2 && r.bottom > innerHeight / 2; });
    const tip = (target && TIPS[target.id]) || 'Right hand: point and pinch to click. Left fist: scroll. Look up or down to read. Say "what can I say" for voice commands.';
    el.help.textContent = (reason ? reason + ' ' : '') + tip;
    el.help.hidden = false; helpUntil = performance.now() + 7000;
  }

  function onBody({ face, pose }: BodyFrame, now = performance.now()) {
    if (face && opt.face()) {
      const hp = headPose(face.landmarks), sh = shapes(face.blendshapes);
      { const d = eyeDirection(sh); state.eyes = d === 'closed' ? 'closed' : d === 'centre' ? 'looking at the middle' : 'looking ' + d; }
      if (base.n < 20) {
        base.sumP += hp.pitch; base.sumS += hp.size; base.n++;
        base.pitch = base.sumP / base.n; base.size = base.sumS / base.n;
        state.head = 'setting straight ahead';
      } else {
        const look = lookScore(hp, base, sh), dy = scrollFromLook(look);
        state.look = look;
        const handBusy = now - ctx.handsSeenAt() < 400 && ctx.pinching();
        if (opt.lookScroll() && dy && !handBusy && !ctx.isBig()) window.scrollBy({ top: dy, behavior: 'instant' });
        state.head = dy > 0 ? 'looking down: reading down' : dy < 0 ? 'looking up: reading up' : 'looking at the screen';
        const ex = expressions(sh), ln = lean(hp, base);
        const moods = [ex.smile && 'smiling', ex.puzzled && 'puzzled', ex.surprised && 'surprised', ln === 'in' && 'leaning in', ln === 'back' && 'leaning back'].filter(Boolean);
        state.face = moods.join(', ') || 'calm';
        if (puzzledFor(ex.puzzled, now) && now > helpUntil) showHelp('You look unsure, here is a tip.');
        if (ctx.isBig() && ctx.bench) { if (ln === 'in') ctx.bench.zoomBy(0.985); if (ln === 'back') ctx.bench.zoomBy(1.015); }
      }
      // Head-coupled 3D: panels tilt as the head moves, like looking through a window.
      hx += 0.25 * (Math.max(-1, Math.min(1, (hp.x - 0.5) * 2.5)) - hx);
      hy += 0.25 * (Math.max(-1, Math.min(1, (hp.y - 0.5) * 2.5)) - hy);
      // Only restyle when the head has really moved: tilting every panel is costly to redraw.
      if (opt.depth() && (Math.abs(hx - lastHx) > 0.01 || Math.abs(hy - lastHy) > 0.01)) { lastHx = hx; lastHy = hy; document.body.style.setProperty('--hx', hx.toFixed(3)); document.body.style.setProperty('--hy', hy.toFixed(3)); }
    } else if (!face) { state.head = opt.face() ? 'no face in view' : 'off'; state.eyes = opt.face() ? 'not seen' : 'off'; }

    if (pose && opt.body()) {
      const b = bodyInfo(pose);
      if (!b) state.body = 'shoulders not in view';
      else {
        const handsGone = now - ctx.handsSeenAt() > 500;
        state.body = (b.far ? 'standing back' : 'close to the screen') + (b.leftUp ? ', left hand up: scrolling up' : b.leftOut ? ', left arm out: scrolling down' : '');
        if (b.far && handsGone) {
          // Too far to pinch: the right arm points, and holding still clicks.
          if (dwellClickNext && b.pointer) { dwellClickNext = false; ctx.feedHands({ right: { pointer: b.pointer, palm: b.pointer, pinched: false, fist: false }, left: null, source: 'body' }); }
          else if (b.pointer) {
            const d = dwell(b.pointer, now);
            el.dot.style.setProperty('--dwell', d.progress.toFixed(2));
            ctx.feedHands({ right: { pointer: b.pointer, palm: b.pointer, pinched: d.click, fist: false }, left: null, source: 'body' });
            if (d.click) dwellClickNext = true;
          }
          if (b.leftUp) window.scrollBy({ top: -18, behavior: 'instant' });
          if (b.leftOut) window.scrollBy({ top: 18, behavior: 'instant' });
        } else el.dot.style.setProperty('--dwell', 0 as unknown as string);
        if (bothUpFor(b.bothUp, now) && now > helpUntil) showHelp('Both hands up: here is some help.');
      }
    } else state.body = !opt.body() ? 'off' : 'no body in view';
    if (helpUntil && now > helpUntil) { el.help.hidden = true; helpUntil = 0; }
    hud(now);
  }

  function hud(now = performance.now(), force = false) {
    if (!force && now - lastHud < 100) return; lastHud = now;
    const h = ctx.handState();
    el.hud.querySelector('[data-k=right]')!.textContent = h.right;
    el.hud.querySelector('[data-k=left]')!.textContent = h.left;
    el.hud.querySelector('[data-k=head]')!.textContent = state.head || 'off';
    el.hud.querySelector('[data-k=face]')!.textContent = state.face || 'off';
    { const ey = el.hud.querySelector('[data-k=eyes]'); if (ey) ey.textContent = state.eyes || 'off'; }
    el.hud.querySelector('[data-k=body]')!.textContent = state.body || 'off';
    const rd = el.hud.querySelector('[data-k=reading]'); if (rd) rd.textContent = ctx.reading() ? 'on: look up or down to scroll' : 'off (left thumb up to turn on)';
    el.hud.querySelector('[data-k=voice]')!.textContent = said.text ? `"${said.text}" ${said.action ? '→ ' + said.action : '(not a command)'}` : (voice ? 'listening' : 'off');
  }

  // ---- Voice ----
  let voice: { v: Voice; stop(): void } | null = null;
  function doCommand(text: unknown) {
    const c = parseCommand(text, { wake: opt.wake && opt.wake() }); said.text = String(text).trim().slice(0, 60); said.action = '';
    const b = ctx.bench, click = (sel: string) => { const e = document.querySelector<HTMLElement>(sel); if (e) e.click(); };
    if (c) {
      const A: Record<string, () => string> = {
        scroll: () => { window.scrollBy({ top: c.dir! * innerHeight * 0.6, behavior: 'smooth' }); return c.dir! > 0 ? 'scrolling down' : 'scrolling up'; },
        top: () => { window.scrollTo({ top: 0, behavior: 'smooth' }); return 'back to the top'; },
        tab: () => { click(`nav.tabs button[data-tab="${c.tab}"]`); return 'opened ' + c.tab; },
        run: () => { click('#run'); return 'running'; },
        stop: () => { click('#stop'); return 'stopped'; },
        click: () => { const e = ctx.hoverEl(); if (e) { e.click(); return 'clicked'; } return 'point at something first'; },
        openBench: () => { ctx.bigBench(true); return 'big workbench open'; },
        closeBench: () => { ctx.bigBench(false); return 'workbench closed'; },
        zoom: () => { if (b) b.zoomBy(c.dir! > 0 ? 0.75 : 1.33); return c.dir! > 0 ? 'zoomed in' : 'zoomed out'; },
        turn: () => { if (b) b.turnBy(c.dir! * 0.5); return 'turned'; },
        resetView: () => { if (b) b.resetView(); return 'view reset'; },
        resetBench: () => { if (b) b.reset(); return 'parts back in the tray'; },
        reading: () => { ctx.setReading(c.on!); return 'reading mode ' + (c.on ? 'on' : 'off'); },
        commands: () => { el.help.textContent = 'You can say: ' + COMMAND_LIST.join('; ') + '.'; el.help.hidden = false; helpUntil = performance.now() + 9000; return 'showing commands'; },
      };
      said.action = A[c.action] ? A[c.action]!() : '';
    }
    hud(performance.now(), true);
    return c;
  }

  // Offline voice with Vosk: the model runs in the browser and only listens for the studio's commands.
  async function startVoice() {
    try {
      el.help.textContent = 'Loading the offline voice model (about 40 MB, a few seconds)...'; el.help.hidden = false; helpUntil = performance.now() + 20000;
      const v = await loadVoice({ onResult: (text, conf) => { if (conf >= 0.6) doCommand(text); else { said.text = text; said.action = 'not sure, please repeat'; hud(performance.now(), true); } } });
      const mic = await startMic(v);
      voice = { v, stop() { mic.stop(); voice = null; hud(performance.now(), true); } };
      el.help.hidden = true; helpUntil = 0; hud(performance.now(), true);
      return { ok: true, msg: 'Listening, offline. Say "what can I say" for the commands.' };
    } catch (e) {
      console.warn(e); el.help.hidden = true; helpUntil = 0;
      return { ok: false, msg: 'Voice could not start: ' + (e && (e as Error).message ? (e as Error).message : e) + '. Check the microphone permission.' };
    }
  }
  function say(t: string) { el.help.textContent = t; el.help.hidden = false; helpUntil = performance.now() + 3000; }

  return { onBody, calibrate, showHelp, doCommand, startVoice, say, stopVoice: () => voice && voice.stop(), hud, voiceOn: () => !!voice, voiceEngine: () => voice && voice.v };
}
