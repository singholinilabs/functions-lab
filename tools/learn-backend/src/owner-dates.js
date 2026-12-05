// Owner renewals: date rules (pure, so tests can run them in Node without a server). 4.38, 5 Dec 2026.
// (c) 2026 Parminder Singh. All rights reserved.
export const DATE_KEYS = ['plan_start', 'plan_end', 'trial_end', 'invoice_due'];
export const isDay = (d) => /^20[0-9]{2}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$/.test(d) && new Date(d + 'T00:00:00Z').toISOString().slice(0, 10) === d;
// Today's date in New Zealand (the owner's calendar), from a unix time.
export const nzDay = (t) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Pacific/Auckland', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(t * 1000));
const dayDiff = (a, b) => Math.round((Date.parse(a + 'T00:00:00Z') - Date.parse(b + 'T00:00:00Z')) / 86400000);
export function ownerAlerts(rows, today, t) {
  const alerts = [], events = [], add = (level, s, kind, text, date) => alerts.push({ level, school_id: s.id, code: s.code, kind, text, date: date || null });
  for (const s of rows) {
    if (s.status === 'pending') add('act', s, 'pending', 'waiting for your approval');
    const quiet = s.status === 'active' && (!s.last_login || s.last_login < t - 7 * 86400) && s.created_at < t - 7 * 86400;
    if (quiet) add('watch', s, 'quiet', s.last_login ? 'no student has signed in for ' + Math.floor((t - s.last_login) / 86400) + ' days' : 'no student has signed in yet');
    const days = (n) => n + ' day' + (n === 1 ? '' : 's');
    // soon: how many days ahead to warn; next/past: the words for a date ahead or gone (past null = no alert once gone)
    const due = (k, kind, soon, next, past) => { const d = s[k]; if (!d) return; const n = dayDiff(d, today);
      if (n >= -30 && n <= 365) events.push({ date: d, school_id: s.id, code: s.code, name: s.name, kind, paid: kind === 'invoice' ? !!s.invoice_paid : undefined });
      if (kind === 'invoice' && s.invoice_paid) return;
      if (n < 0) { if (past && s.status !== 'suspended') add('act', s, kind, past + ' ' + days(-n) + ' ago', d); }
      else if (n <= soon) add(n <= 7 ? 'act' : 'watch', s, kind, next + (n === 0 ? ' today' : ' in ' + days(n)), d); };
    due('invoice_due', 'invoice', 14, 'invoice due', 'invoice overdue: it was due');
    due('trial_end', 'trial', 14, 'trial ends', 'trial ended');
    due('plan_end', 'renewal', 60, 'plan ends', 'plan ended');
    due('plan_start', 'start', 14, 'plan starts', null);
  }
  const rank = { act: 0, watch: 1 };
  alerts.sort((a, b) => rank[a.level] - rank[b.level] || String(a.date || '').localeCompare(String(b.date || '')) || a.code.localeCompare(b.code));
  events.sort((a, b) => a.date.localeCompare(b.date) || a.code.localeCompare(b.code));
  return { today, alerts, events };
}
