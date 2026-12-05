// 4.22 Learn home: the Studio's Lessons tab opens on "Today" (your next step), a 10-week wire path for the
// current term (a vertical path on phones), a whole-term planner, the list of terms, and an optional 3D bench.
// It reads the one curriculum file the Learn pages use (../learn/curriculum.json) and each lab's progress from
// this device (localStorage key "fmlab_<unit>", written by the lab). Term access: if the teacher's class list has
// been saved on this device (localStorage "fm_term_access", a JSON list of unit ids) only those terms open;
// without it every ready term is open. 4.23: a student can sign in to their class (studio-class.ts); the Studio then
// fetches the teacher's open terms into fm_term_access. Without signing in, nothing is sent anywhere.
// © 2026 Parminder Singh. All rights reserved.
import { classCardHtml, getSession, refreshTerms, wireClassCard } from './studio-class.js';

interface Mission { id: string; title: string; page: string; ready: boolean; blurb?: string }
interface Term { term: number; unit: string; title: string; board: string; folder: string | null; missions: Mission[] }
interface Curriculum { years: { year: number; terms: Term[] }[] }
interface Step { predict?: unknown; sim?: unknown; case?: unknown; lock?: unknown }
export interface HubTerm {
  year: number; term: number; unit: string; title: string; board: string; url: string | null; folder: string | null;
  chapters: number; done: number; missions: Mission[]; doneList: boolean[]; open: boolean; locked: boolean;
}
export interface Week { n: number; title: string; kind: 'launch' | 'chapter' | 'project' | 'share'; href: string; done: boolean; now: boolean; lessons: [string, string, string][] }

/** Which chapters of a story lab are finished on this device (all four steps of a chapter done). */
export function doneList(unit: string, missions: Mission[]): boolean[] {
  let p: Record<string, Step> = {};
  try { p = JSON.parse(localStorage.getItem('fmlab_' + unit) || '{}') || {}; } catch { p = {}; }
  return missions.map((m) => { const s = p[m.id] || {}; return !!(s.predict && s.sim && s.case && s.lock); });
}
/** How many chapters of a story lab are finished on this device. */
export function doneCount(unit: string, missions: Mission[]): number { return doneList(unit, missions).filter(Boolean).length; }

/** The teacher's term list saved on this device, or null when there is none (then every ready term is open). */
export function termAccess(): string[] | null {
  try { const a = JSON.parse(localStorage.getItem('fm_term_access') || 'null'); return Array.isArray(a) ? a.map(String) : null; } catch { return null; }
}

/** Turns curriculum.json into one row per term. Planned terms (no folder) keep url null. */
export function hubTerms(cur: Curriculum, base: string, access: string[] | null = termAccess()): HubTerm[] {
  const out: HubTerm[] = [];
  for (const y of cur.years) for (const t of y.terms) {
    const ready = !!t.folder && t.missions.length > 0;
    const dl = ready ? doneList(t.unit, t.missions) : [];
    const open = ready && (!access || access.includes(t.unit));
    out.push({ year: y.year, term: t.term, unit: t.unit, title: t.title, board: t.board, folder: t.folder, url: ready ? base + t.folder + 'index.html' : null,
      chapters: t.missions.length, done: dl.filter(Boolean).length, missions: t.missions, doneList: dl, open, locked: ready && !open });
  }
  return out;
}

/** The term Today shows: the one last opened here, else the first open term not finished, else the first open term. */
export function currentTerm(rows: HubTerm[]): HubTerm | null {
  const open = rows.filter((r) => r.open);
  let saved = ''; try { saved = localStorage.getItem('fm_hub_term') || ''; } catch { /* storage blocked */ }
  // saved term, then a term already begun on this device (Year 7 now comes first in the list), then the first unfinished one
  return open.find((r) => r.unit === saved) || open.find((r) => r.done > 0 && r.done < r.chapters) || open.find((r) => r.done < r.chapters) || open[0] || null;
}

/** The 10-week plan for a term: launch, one week per chapter (six), design project (two weeks), share day. */
export function termWeeks(r: HubTerm): Week[] {
  const u = r.url || '', d = u.replace(/index\.html$/, '');
  const W: Week[] = [];
  const started = r.done > 0 || r.doneList.some(Boolean);
  W.push({ n: 1, title: 'Launch and safety', kind: 'launch', href: u + '#plan', done: started, now: false,
    lessons: [['lab', 'Story and brief', u + '#plan'], ['build', 'Kit check and safety', u + '#plan'], ['case', 'Pre-quiz', u + '#plan']] });
  r.missions.slice(0, 6).forEach((m, i) => W.push({ n: i + 2, title: m.title, kind: 'chapter', href: u + '#ch-' + (i + 1), done: !!r.doneList[i], now: false,
    lessons: [['lab', 'Lab on screen', u + '#ch-' + (i + 1)], ['build', 'Build with the kit', u + '#ch-' + (i + 1)], ['case', 'Saboteur case', d + 'cases.html']] }));
  while (W.length < 7) W.push({ n: W.length + 1, title: 'Catch-up and fix-it clinic', kind: 'chapter', href: u, done: false, now: false, lessons: [['lab', 'Catch up', u], ['build', 'Fix-it clinic', u], ['case', 'Saboteur case', d + 'cases.html']] });
  W.push({ n: 8, title: 'Your design: brief and ideas', kind: 'project', href: u + '#project', done: false, now: false,
    lessons: [['proj', 'Brief and research', u + '#project'], ['proj', 'Three ideas', u + '#project'], ['proj', 'Plan sign-off', u + '#project']] });
  W.push({ n: 9, title: 'Your design: build and test', kind: 'project', href: u + '#project', done: false, now: false,
    lessons: [['proj', 'Build', u + '#project'], ['proj', 'Test table', u + '#project'], ['proj', 'Improve', u + '#project']] });
  W.push({ n: 10, title: 'Share day', kind: 'share', href: u + '#project', done: false, now: false,
    lessons: [['proj', 'Mini expo', u + '#project'], ['case', 'Post-quiz', u + '#plan'], ['lab', 'Reflect', u + '#project']] });
  const now = W.find((w) => !w.done); if (now) now.now = true;
  return W;
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' } as Record<string, string>)[c]);
const board = (b: string) => (b === 'none' ? 'no board' : b);
const KIND: Record<string, string> = { lab: 'Lab on screen', build: 'Build with the kit', case: 'Saboteur case', proj: 'Design project' };

// A small breadboard drawing for the Today card: two rails, a jumper, and the next hole highlighted.
const ART = '<svg class="lh-art" viewBox="0 0 220 150" aria-hidden="true"><rect x="4" y="4" width="212" height="142" rx="12" class="lh-art-b"/>'
  + '<rect x="14" y="14" width="192" height="3" fill="var(--lh-red)"/><rect x="14" y="26" width="192" height="3" fill="var(--lh-blue)"/>'
  + Array.from({ length: 12 }, (_, i) => [44, 56, 68, 92, 104, 116].map((y) => '<rect x="' + (20 + i * 16) + '" y="' + y + '" width="5" height="5" class="lh-art-h"/>').join('')).join('')
  + '<rect x="14" y="78" width="192" height="8" class="lh-art-c"/>'
  + '<path d="M38 16 V46" stroke="var(--lh-red)" stroke-width="5" stroke-linecap="round"/><circle cx="54" cy="58" r="9" fill="#e9c46a" stroke="var(--lh-ink)" stroke-width="2"/>'
  + '<path d="M70 58 C90 30,120 30,134 46" stroke="var(--lh-grn)" stroke-width="5" fill="none" stroke-linecap="round"/>'
  + '<rect class="lh-art-now" x="126" y="86" width="18" height="40" rx="9"/><rect x="130" y="94" width="10" height="24" rx="5" fill="#d9b99b" stroke="#6b4f3a" stroke-width="1.5" stroke-dasharray="3 2"/>'
  + '<rect x="14" y="134" width="192" height="3" fill="var(--lh-blue)"/></svg>';

function todayHtml(r: HubTerm, weeks: Week[]): string {
  const next = r.doneList.findIndex((x) => !x), allDone = next < 0, ch = allDone ? r.chapters : next + 1;
  const m = r.missions[ch - 1], wk = weeks.find((w) => w.now) || weeks[weeks.length - 1];
  const head = allDone ? 'All six chapters done. Time for your own design.' : 'Next up: ' + esc(m.title.replace(/\s*\(boss\)\s*$/i, ''));
  const go = allDone ? '<button type="button" class="lh-go" data-slopen="' + esc(r.url + '#project') + '" data-sltitle="' + esc(r.title) + '">Open my design project</button>'
    : '<button type="button" class="lh-go" data-slopen="' + esc(r.url + '#ch-' + ch) + '" data-sltitle="' + esc(r.title) + '">' + (r.doneList[next] === false && r.done === 0 && next === 0 ? 'Start chapter 1' : 'Continue chapter ' + ch) + '</button>';
  return '<section class="lh-today" aria-labelledby="lhT"><p class="lh-hi">Kia ora. Year ' + r.year + ', Term ' + r.term + ': ' + esc(r.title) + '</p>'
    + '<h3 id="lhT" class="lh-h">' + head + '</h3><div class="lh-card"><div class="lh-txt">'
    + '<p class="lh-where">' + (allDone ? 'Weeks 8 to 10: design project' : 'Chapter ' + ch + ' of ' + r.chapters + ', week ' + wk.n + ' of 10') + '</p>'
    + (m && m.blurb && !allDone ? '<p class="lh-blurb">' + esc(m.blurb) + '</p>' : '')
    + '<div class="lh-meter" role="img" aria-label="' + r.done + ' of ' + r.chapters + ' chapters done">' + r.doneList.map((x, i) => '<span class="' + (x ? 'on' : i === next ? 'now' : '') + '"></span>').join('') + '</div>'
    + '<div class="lh-act">' + go + '<button type="button" class="lh-link" data-lhview="plan" aria-expanded="false" aria-controls="lhPlan">See the whole term</button>'
    + '<button type="button" class="lh-link" data-lhhome>My home bench</button>'
    + '<button type="button" class="lh-link" data-lhlink>Board Talk</button>'
    + '<button type="button" class="lh-link" data-lh3d>View my bench in 3D</button></div></div>' + ART + '</div></section>';
}

function pathHtml(weeks: Week[], r: HubTerm): string {
  return '<section class="lh-weeks" aria-labelledby="lhW"><h4 id="lhW">Your 10 weeks</h4><ol class="lh-path">'
    + weeks.map((w) => '<li class="lh-wk ' + w.kind + (w.done ? ' done' : '') + (w.now ? ' now' : '') + '"' + (w.now ? ' aria-current="step"' : '') + '>'
      + '<button type="button" data-slopen="' + esc(w.href) + '" data-sltitle="' + esc(r.title) + '"><span class="lh-dot" aria-hidden="true">' + (w.done ? '✓' : w.kind === 'project' || w.kind === 'share' ? '★' : w.n) + '</span>'
      + '<span class="lh-wt"><b>Week ' + w.n + '</b>' + esc(w.title) + (w.now ? '<em>You are here</em>' : '') + '</span></button></li>').join('') + '</ol></section>';
}

function planHtml(weeks: Week[], r: HubTerm): string {
  return '<section class="lh-plan" id="lhPlan" hidden aria-labelledby="lhP"><h4 id="lhP">The whole term</h4>'
    + '<p class="lh-key">' + ['lab', 'build', 'case', 'proj'].map((k) => '<span><i class="k-' + k + '"></i>' + KIND[k] + '</span>').join('') + '</p><div class="lh-grid">'
    + weeks.map((w) => '<div class="lh-pw' + (w.now ? ' now' : '') + (w.done ? ' done' : '') + '"><b>Week ' + w.n + '</b><small>' + esc(w.title) + '</small>'
      + w.lessons.map(([k, n, h]) => '<button type="button" class="lh-les k-' + k + '" data-slopen="' + esc(h) + '" data-sltitle="' + esc(r.title) + '">' + esc(n) + '</button>').join('') + '</div>').join('')
    + '</div></section>';
}

function termsHtml(rows: HubTerm[], cur: HubTerm | null): string {
  const years = [...new Set(rows.map((r) => r.year))];
  return '<section class="lh-terms" aria-labelledby="lhTerms"><h4 id="lhTerms">All terms</h4>' + years.map((y) => '<h3 class="slyear">Year ' + y + '</h3><div class="lgrid slgrid">' + rows.filter((r) => r.year === y).map((r) => {
    if (r.open) return '<div class="lcard slcard' + (cur && cur.unit === r.unit ? ' cur' : '') + '" data-unit="' + esc(r.unit) + '"><span class="ln">Term ' + r.term + ', ' + esc(board(r.board)) + '</span><b>' + esc(r.title) + '</b>'
      + '<span class="slbar" role="img" aria-label="' + r.done + ' of ' + r.chapters + ' chapters done"><span style="width:' + Math.round(100 * r.done / Math.max(1, r.chapters)) + '%"></span></span>'
      + '<small>' + r.done + ' of ' + r.chapters + ' chapters done on this device</small>'
      + '<span class="slbtns"><button type="button" class="btn small" data-slopen="' + esc(r.url || '') + '" data-sltitle="' + esc(r.title) + '" data-lhterm="' + esc(r.unit) + '">' + (r.done ? 'Carry on' : 'Start') + '</button>'
      + '<a class="btn small" href="' + esc(r.url || '') + '" target="_blank" rel="noopener">Full page</a></span></div>';
    if (r.locked) return '<div class="lcard slcard locked" data-unit="' + esc(r.unit) + '"><span class="ln">Term ' + r.term + ', ' + esc(board(r.board)) + '</span><b>' + esc(r.title) + '</b><small>🔒 Your teacher opens this term when your class is ready.</small></div>';
    return '<div class="lcard slcard soon" data-unit="' + esc(r.unit) + '"><span class="ln">Term ' + r.term + ', ' + esc(board(r.board)) + '</span><b>Coming soon</b><small>This term\'s story lab is being written.</small></div>';
  }).join('') + '</div>').join('') + '</section>';
}

/** Fills mount with the Learn home. open(url, title) shows a lab (or the 3D bench) inside the Studio. */
export async function startLearnHub(mount: HTMLElement, open: (url: string, title: string) => void, base = '../learn/', note = ''): Promise<HubTerm[]> {
  mount.innerHTML = '<p class="note">Loading your terms...</p>';
  if (getSession()) { const r = await refreshTerms(); if (r === 'expired') note = 'Your sign-in ran out. Sign in again to see your class terms.'; else if (r === 'offline' && !note) note = 'Cannot reach your class right now, so the last terms your teacher opened are shown.'; }
  let cur: Curriculum;
  try {
    const r = await fetch(base + 'curriculum.json', { cache: 'no-cache' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    cur = await r.json() as Curriculum;
  } catch {
    mount.innerHTML = '<p class="note">The story labs need the internet the first time. Connect, then open this tab again.</p>';
    return [];
  }
  const rows = hubTerms(cur, base), now = currentTerm(rows);
  const weeks = now ? termWeeks(now) : [];
  mount.innerHTML = '<div class="lh">' + classCardHtml(note) + (now ? todayHtml(now, weeks) + pathHtml(weeks, now) + planHtml(weeks, now)
    : '<section class="lh-today"><h3 class="lh-h">Your teacher has not opened a term yet.</h3><p class="lh-where">When they do, it appears here with your first step.</p></section>')
    + termsHtml(rows, now) + '</div>';
  wireClassCard(mount, (n) => { void startLearnHub(mount, open, base, n || ''); });
  mount.querySelectorAll<HTMLButtonElement>('[data-slopen]').forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.lhterm) { try { localStorage.setItem('fm_hub_term', b.dataset.lhterm); } catch { /* storage blocked */ } }
    open(b.dataset.slopen || '', b.dataset.sltitle || '');
  }));
  const planBtn = mount.querySelector<HTMLButtonElement>('[data-lhview="plan"]'), plan = mount.querySelector<HTMLElement>('#lhPlan');
  if (planBtn && plan) planBtn.addEventListener('click', () => { plan.hidden = !plan.hidden; planBtn.setAttribute('aria-expanded', String(!plan.hidden)); planBtn.textContent = plan.hidden ? 'See the whole term' : 'Hide the whole term'; if (!plan.hidden) plan.scrollIntoView({ block: 'start', behavior: 'smooth' }); });
  const bh = mount.querySelector<HTMLButtonElement>('[data-lhhome]');   // 4.29: my progress as parts on the bench (list when 3D is off)
  if (bh) bh.addEventListener('click', () => open('home/index.html', 'My home bench'));
  const bt = mount.querySelector<HTMLButtonElement>('[data-lhlink]');   // 4.31: two boards send each other messages
  if (bt) bt.addEventListener('click', () => open('link/index.html', 'Board Talk'));
  const b3 = mount.querySelector<HTMLButtonElement>('[data-lh3d]');
  if (b3) b3.addEventListener('click', () => open('bench/index.html', 'My bench in 3D'));
  return rows;
}
