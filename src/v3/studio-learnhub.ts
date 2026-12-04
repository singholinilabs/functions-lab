// 4.21 Story labs hub: shows every Learn story lab (Years 9 and 10) inside the Studio's Lessons tab.
// It reads the one curriculum file the Learn pages use (../learn/curriculum.json), and each lab's progress
// from this device (localStorage key "fmlab_<unit>", written by the lab itself). Nothing is sent anywhere.
// © 2026 Parminder Singh. All rights reserved.

interface Mission { id: string; title: string; page: string; ready: boolean; blurb?: string }
interface Term { term: number; unit: string; title: string; board: string; folder: string | null; missions: Mission[] }
interface Curriculum { years: { year: number; terms: Term[] }[] }
interface Step { predict?: unknown; sim?: unknown; case?: unknown; lock?: unknown }
export interface HubTerm { year: number; term: number; unit: string; title: string; board: string; url: string | null; chapters: number; done: number }

/** How many chapters of a story lab are finished on this device (all four steps of a chapter done). */
export function doneCount(unit: string, missions: Mission[]): number {
  let p: Record<string, Step> = {};
  try { p = JSON.parse(localStorage.getItem('fmlab_' + unit) || '{}') || {}; } catch { p = {}; }
  return missions.filter((m) => { const s = p[m.id] || {}; return !!(s.predict && s.sim && s.case && s.lock); }).length;
}

/** Turns curriculum.json into one row per term. Planned terms (no folder) keep url null. */
export function hubTerms(cur: Curriculum, base: string): HubTerm[] {
  const out: HubTerm[] = [];
  for (const y of cur.years) for (const t of y.terms) {
    const ready = !!t.folder && t.missions.length > 0;
    out.push({ year: y.year, term: t.term, unit: t.unit, title: t.title, board: t.board, url: ready ? base + t.folder + 'index.html' : null, chapters: t.missions.length, done: ready ? doneCount(t.unit, t.missions) : 0 });
  }
  return out;
}

const board = (b: string) => (b === 'none' ? 'no board' : b);
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' } as Record<string, string>)[c]);

/** Fills mount with the story lab cards. open(url, title) shows a lab inside the Studio. */
export async function startLearnHub(mount: HTMLElement, open: (url: string, title: string) => void, base = '../learn/'): Promise<HubTerm[]> {
  mount.innerHTML = '<p class="note">Loading the story labs...</p>';
  let cur: Curriculum;
  try {
    const r = await fetch(base + 'curriculum.json', { cache: 'no-cache' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    cur = await r.json() as Curriculum;
  } catch {
    mount.innerHTML = '<p class="note">The story labs need the internet the first time. Connect, then open this tab again.</p>';
    return [];
  }
  const rows = hubTerms(cur, base);
  const years = [...new Set(rows.map((r) => r.year))];
  mount.innerHTML = years.map((y) => '<h3 class="slyear">Year ' + y + '</h3><div class="lgrid slgrid">' + rows.filter((r) => r.year === y).map((r) => r.url
    ? '<div class="lcard slcard" data-unit="' + esc(r.unit) + '"><span class="ln">Term ' + r.term + ' · ' + esc(board(r.board)) + '</span><b>' + esc(r.title) + '</b>'
      + '<span class="slbar" role="img" aria-label="' + r.done + ' of ' + r.chapters + ' chapters done"><span style="width:' + Math.round(100 * r.done / Math.max(1, r.chapters)) + '%"></span></span>'
      + '<small>' + r.done + ' of ' + r.chapters + ' chapters done on this device</small>'
      + '<span class="slbtns"><button type="button" class="btn small" data-slopen="' + esc(r.url) + '" data-sltitle="' + esc(r.title) + '">' + (r.done ? 'Carry on' : 'Start') + '</button>'
      + '<a class="btn small" href="' + esc(r.url) + '" target="_blank" rel="noopener">Full page</a></span></div>'
    : '<div class="lcard slcard soon" data-unit="' + esc(r.unit) + '"><span class="ln">Term ' + r.term + ' · ' + esc(board(r.board)) + '</span><b>Coming soon</b><small>This term\'s story lab is being written.</small></div>').join('') + '</div>').join('');
  mount.querySelectorAll<HTMLButtonElement>('[data-slopen]').forEach((b) => b.addEventListener('click', () => open(b.dataset.slopen || '', b.dataset.sltitle || '')));
  return rows;
}
