// 4.24 Home "Today" strip: the next story lab step, shown first on Home. Uses the same rules as the Learn home
// (studio-learnhub.ts): the term opened last, else the first open term not finished; the first chapter not done.
// The button goes to the Lessons tab (data-home="storylabs"), where the Today card opens the chapter.
// © 2026 Parminder Singh. All rights reserved.
import { currentTerm, hubTerms } from './studio-learnhub.js';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' } as Record<string, string>)[c]);

/** Fills the strip, or leaves it hidden when the curriculum cannot be loaded or no term is open. */
export async function fillHomeToday(el: HTMLElement, base = '../learn/'): Promise<void> {
  let cur;
  try { const r = await fetch(base + 'curriculum.json', { cache: 'no-cache' }); if (!r.ok) return; cur = await r.json(); } catch { return; }
  const t = currentTerm(hubTerms(cur, base)); if (!t) return;
  const next = t.doneList.findIndex((x) => !x), m = next < 0 ? null : t.missions[next];
  const head = m ? (t.done ? 'Next up: ' : 'Start here: ') + m.title.replace(/\s*\(boss\)\s*$/i, '') : 'All chapters done. Time for your own design.';
  const where = 'Year ' + t.year + ', Term ' + t.term + ': ' + t.title + (m ? ' · chapter ' + (next + 1) + ' of ' + t.chapters : '');
  el.innerHTML = '<span class="ht-dot" aria-hidden="true"></span><span class="ht-txt"><small>Today</small><b id="homeTodayT">' + esc(head) + '</b><small>' + esc(where) + '</small></span>'
    + '<button type="button" class="big" data-home="storylabs">' + (m ? (t.done ? 'Carry on' : 'Start') : 'Open my design project') + '</button>';
  el.hidden = false;
}
