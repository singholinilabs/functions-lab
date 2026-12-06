// 4.23 Student sign-in for the Lessons tab. A student signs in with the school code, their school ID and the PIN
// from their teacher. The Studio then asks the class server which terms the teacher has opened and saves the list
// as localStorage "fm_term_access", which the Learn home already reads (4.22).
// Stored on this device: localStorage "fm_class" = { token, school, ref, name }. The token is a random session key
// (14 days); the PIN is never stored. Signing out deletes the session on the server and clears both keys, so the
// next person on a shared school laptop starts clean.
// The term locks guide students to the right term; the labs themselves are public pages, so they are not a lock.
// © 2026 Parminder Singh. All rights reserved.

import { led, sfx } from './studio-switch.js';

export interface ClassSession { token: string; school: string; ref: string; name: string | null }
export type SignInResult = { ok: true } | { ok: false; msg: string };

/** The staging class server (a test copy on Cloudflare). Changes to the live address at backend step 10. */
export const STAGING_API = 'https://function-machines-api-v2-staging.singholini-labs.workers.dev';
const KEY = 'fm_class', ACCESS = 'fm_term_access', TIMEOUT_MS = 6000;

/** Where the class server is, or null when this copy has none (then sign-in is hidden). window.FMS_API overrides. */
export function apiBase(): string | null {
  const w = window as unknown as { FMS_API?: unknown };
  if (typeof w.FMS_API === 'string') return w.FMS_API.replace(/\/+$/, '') || null;
  return /\.github\.io$/.test(location.hostname) ? STAGING_API : null;
}

/** 5 Dec: is the class server up and its database the current shape? null when there is no server or it does not answer. */
export async function health(ms = 4000): Promise<{ ok: boolean; db: string; version: string } | null> {
  const base = apiBase(); if (!base) return null;
  try {
    const c = new AbortController(), t = setTimeout(() => c.abort(), ms);
    const r = await fetch(base + '/v2/health', { cache: 'no-store', signal: c.signal }); clearTimeout(t);
    if (!r.ok) return null; const j = await r.json() as { ok?: boolean; db?: string; version?: string };
    return j && j.ok ? { ok: true, db: String(j.db || ''), version: String(j.version || '') } : null;
  } catch { return null; }
}

export function getSession(): ClassSession | null {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null') as ClassSession | null;
    return s && typeof s.token === 'string' && s.token.startsWith('st_') ? s : null;
  } catch { return null; }
}
function clearAll(): void {
  try {
    localStorage.removeItem(KEY); localStorage.removeItem(ACCESS);
    // 6 Dec review M13: story lab work (fmlab_ keys) goes too, so the next student on a shared device starts clean
    // and cannot send the last student's chapters as their own.
    for (let i = localStorage.length - 1; i >= 0; i--) { const k = localStorage.key(i); if (k && k.startsWith('fmlab_')) localStorage.removeItem(k); }
  } catch { /* storage blocked */ }
}

async function call(method: string, path: string, body?: unknown, token?: string): Promise<{ status: number; json: Record<string, unknown> }> {
  const base = apiBase(); if (!base) throw new Error('no_server');
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), TIMEOUT_MS);
  try {
    const r = await fetch(base + path, { method, signal: ctl.signal, cache: 'no-store',
      headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: 'Bearer ' + token } : {}) },
      body: body ? JSON.stringify(body) : undefined });
    let json: Record<string, unknown> = {}; try { json = await r.json() as Record<string, unknown>; } catch { /* empty body */ }
    return { status: r.status, json };
  } finally { clearTimeout(t); }
}

/** Plain words for each answer the server can give. */
export function signInMessage(status: number, json: Record<string, unknown>): string {
  const e = String(json.error || '');
  if (e === 'locked') { const m = Math.max(1, Math.ceil(Number(json.retry_after || 0) / 60)); return 'Too many tries. Try again in ' + m + ' minute' + (m === 1 ? '' : 's') + ', or ask your teacher to unlock you.'; }
  if (e === 'locked_ask_teacher') return 'Too many wrong PINs. Your account is paused until your teacher unlocks it or gives you a new PIN.';
  if (e === 'waiting_for_teacher') return 'Your teacher has not approved you yet. Ask them to check their join requests.';
  if (e === 'account_off') return 'This account is switched off. Ask your teacher.';
  if (e === 'slow_down' || status === 429) return 'Lots of sign-ins right now. Wait a minute and try again.';
  if (e === 'invalid_login' || status === 401) return 'That school code, student ID or PIN did not match. Check them and try again.';
  return 'Something went wrong on the class server. Try again soon.';
}

/** Signs in and saves the session. On success the open terms are fetched too. */
export async function signIn(school: string, ref: string, pin: string): Promise<SignInResult> {
  const sc = school.trim().toUpperCase(), id = ref.trim(), p = pin.trim();
  if (!/^[A-Z0-9]{3,12}$/.test(sc)) return { ok: false, msg: 'The school code is 3 to 12 letters or numbers, like HCS.' };
  if (!/^[A-Za-z0-9._-]{3,32}$/.test(id)) return { ok: false, msg: 'Type your student ID as your school gives it.' };
  if (!/^[0-9]{4,8}$/.test(p)) return { ok: false, msg: 'Your PIN is 4 to 8 numbers.' };
  let r;
  try { r = await call('POST', '/v2/student/login', { school: sc, ref: id, pin: p }); }
  catch { return { ok: false, msg: 'Cannot reach the class server. Check the internet and try again.' }; }
  if (r.status !== 200 || typeof r.json.token !== 'string') return { ok: false, msg: signInMessage(r.status, r.json) };
  const s: ClassSession = { token: r.json.token, school: sc, ref: id, name: typeof r.json.display_name === 'string' ? r.json.display_name : null };
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { return { ok: false, msg: 'This browser will not save the sign-in (private mode?).' }; }
  await refreshTerms();
  return { ok: true };
}

/** Asks the server for the open terms and saves them. 'expired' clears the session; 'offline' keeps the last list. */
export async function refreshTerms(): Promise<'ok' | 'expired' | 'offline' | 'none'> {
  const s = getSession(); if (!s || !apiBase()) return 'none';
  let r;
  try { r = await call('GET', '/v2/student/terms', undefined, s.token); } catch { return 'offline'; }
  if (r.status === 401) { clearAll(); return 'expired'; }
  if (r.status !== 200 || !Array.isArray(r.json.units)) return 'offline';
  try { localStorage.setItem(ACCESS, JSON.stringify(r.json.units.map(String))); } catch { /* storage blocked */ }
  return 'ok';
}

/** Signs out here and on the server (if it can be reached). Always clears this device. */
export async function signOut(): Promise<void> {
  const s = getSession();
  if (s && apiBase()) { try { await call('POST', '/v2/student/logout', {}, s.token); } catch { /* offline: the session expires by itself */ } }
  clearAll();
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' } as Record<string, string>)[c]);

/** The "Your class" card at the top of the Learn home. Empty string when there is no class server. */
export function classCardHtml(note = ''): string {
  if (!apiBase()) return '';
  const s = getSession();
  if (s) return '<section class="lh-class" aria-labelledby="lhC"><h4 id="lhC">Your class</h4><p class="lh-cls-who">Signed in as <b>' + esc(s.name || s.ref) + '</b>'
    + (s.name ? ' (' + esc(s.ref) + ')' : '') + ' at ' + esc(s.school) + '. Your teacher chooses which terms are open.</p>'
    + (note ? '<p class="lh-cls-note" role="status">' + esc(note) + '</p>' : '')
    + '<button type="button" class="lh-link" data-clsout>Sign out</button></section>';
  return '<section class="lh-class" aria-labelledby="lhC"><h4 id="lhC">Your class</h4>'
    + (note ? '<p class="lh-cls-note" role="status">' + esc(note) + '</p>' : '')
    + '<details class="lh-cls-box"><summary>Sign in to your class</summary><form class="lh-cls-form" data-clsform novalidate>'
    + '<label>School code<input name="school" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="12" required aria-describedby="lhClsErr"></label>'
    + '<label>Student ID<input name="ref" autocomplete="off" spellcheck="false" maxlength="32" required aria-describedby="lhClsErr"></label>'
    + '<label>PIN<input name="pin" type="password" inputmode="numeric" autocomplete="off" maxlength="8" required aria-describedby="lhClsErr"></label>'
    + '<button type="submit" class="lh-go">Sign in</button><p class="lh-cls-err" id="lhClsErr" role="alert" aria-live="assertive"></p>'
    + '<p class="lh-cls-small">Your teacher gives you the PIN. Only your school code, student ID and the terms your teacher opened are used. Your camera never leaves this device.</p>'
    + '</form></details></section>';
}

/** Wires the card's form and sign-out button. again() redraws the Learn home. */
export function wireClassCard(mount: HTMLElement, again: (note?: string) => void): void {
  const form = mount.querySelector<HTMLFormElement>('[data-clsform]');
  if (form) form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = new FormData(form), btn = form.querySelector<HTMLButtonElement>('button[type=submit]'), err = form.querySelector<HTMLElement>('.lh-cls-err');
    if (btn) { btn.disabled = true; btn.textContent = 'Signing in...'; led(btn, 'busy'); }
    const r = await signIn(String(f.get('school') || ''), String(f.get('ref') || ''), String(f.get('pin') || ''));
    if (r.ok) { sfx('ok'); again('Signed in. Your teacher\'s terms are open below.'); return; }
    if (btn) { btn.disabled = false; btn.textContent = 'Sign in'; led(btn, 'err'); }
    sfx('no');
    const pin = form.querySelector<HTMLInputElement>('input[name=pin]'); if (pin) pin.value = '';
    if (err) err.textContent = r.msg;
    // review 5 Dec (finding 22): mark the box to fix (the first empty one, else the PIN) and put the cursor there
    const boxes = Array.from(form.querySelectorAll<HTMLInputElement>('input'));
    boxes.forEach((b) => b.removeAttribute('aria-invalid'));
    const bad = boxes.find((b) => !b.value.trim() && b.name !== 'pin') || pin;
    if (bad) { bad.setAttribute('aria-invalid', 'true'); bad.focus(); }
  });
  const out = mount.querySelector<HTMLButtonElement>('[data-clsout]');
  if (out) out.addEventListener('click', async () => { out.disabled = true; await signOut(); again('Signed out. Nothing from your class is left on this device.'); });
}
