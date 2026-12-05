// Student home bench: the rules, with no page code, so Node can test them.
// A chapter counts as done when this device says all four steps are finished (localStorage "fmlab_<unit>"),
// or the class server has a '*' row for it (a signed-in student). Either source is enough.
// © 2026 Parminder Singh. All rights reserved.

export const STEPS = ['predict', 'sim', 'case', 'lock'];

/** Chapter ids finished on this device. store is a localStorage-like object. */
export function localDoneIds(unit, missions, store) {
  let p = {};
  try { p = JSON.parse(store.getItem('fmlab_' + unit) || '{}') || {}; } catch { p = {}; }
  return missions.filter((m) => { const s = p[m.id] || {}; return STEPS.every((k) => !!s[k]); }).map((m) => m.id);
}

/** Chapter ids the class server marked done (step '*'). rows come from GET /v2/student/progress. */
export function serverDoneIds(rows) {
  return Array.isArray(rows) ? rows.filter((r) => r && r.step === '*' && typeof r.mission === 'string').map((r) => r.mission) : [];
}

/** One boolean per chapter: done on this device or on the server. */
export function mergeDone(missions, localIds, serverIds) {
  const set = new Set([...localIds, ...serverIds]);
  return missions.map((m) => set.has(m.id));
}

/** The teacher's open-term list saved on this device, or null (then every ready term is open). */
export function termAccess(store) {
  try { const a = JSON.parse(store.getItem('fm_term_access') || 'null'); return Array.isArray(a) ? a.map(String) : null; } catch { return null; }
}

/** Rows for the bench: one per term, with the part for each chapter. Planned terms (no folder) are not ready. */
export function benchTerms(cur, map, access) {
  const out = [];
  for (const y of cur.years) for (const t of y.terms) {
    const ready = !!t.folder && t.missions.length > 0 && Array.isArray(map.units[t.unit]);
    out.push({ year: y.year, term: t.term, unit: t.unit, title: t.title.replace(/\s*\(.*\)\s*$/, ''), folder: t.folder, ready,
      open: ready && (!access || access.includes(t.unit)),
      chapters: t.missions.map((m, i) => ({ id: m.id, title: m.title, page: m.page, part: (map.units[t.unit] || [])[i] || null })) });
  }
  return out;
}

/** state of chapter i: done, next (first not done), todo, or locked when the term is closed. */
export function chapterState(open, done, i) {
  if (!open) return 'locked';
  if (done[i]) return 'done';
  return done.findIndex((x) => !x) === i ? 'next' : 'todo';
}

/** The term to show first: last opened here if open, else first open term not finished, else first open, else first ready. */
export function startTerm(rows, doneByUnit, saved) {
  const open = rows.filter((r) => r.open);
  const left = (r) => (doneByUnit[r.unit] || []).filter(Boolean).length < r.chapters.length;
  const begun = (r) => (doneByUnit[r.unit] || []).some(Boolean);
  /* saved term, then a term already begun on this device, then the first unfinished one */
  return open.find((r) => r.unit === saved) || open.find((r) => begun(r) && left(r)) || open.find(left) || open[0] || rows.find((r) => r.ready) || rows[0] || null;
}

/** Scale that makes a part's longest side equal target (never above max, so tiny parts stay readable). */
export function fitScale(sizeMm, target, max = 0.6) {
  const m = Math.max(...sizeMm.map(Number).filter((n) => n > 0), 1);
  return Math.min(target / m, max);
}

/** Position of chapter i on the bench: three across, two rows, centred on 0. */
export function slot(i, gap = 7.5) { return { x: ((i % 3) - 1) * gap, z: (i < 3 ? -0.5 : 0.5) * gap }; }

/** Whether the 3D bench should start: not when the student turned it off, WebGL is missing, or reduced motion is on. */
export function wants3d({ saved, webgl, reduced, override }) {
  if (!webgl) return false;
  if (override === true) return true;
  if (saved === '0') return false;
  if (saved === '1') return true;
  return !reduced;
}

/** The chapter link, relative to site/v3/home/. page is like "index.html#ch-1". */
export function chapterHref(term, ch) { return '../../learn/' + term.folder + ch.page; }
