/* Printable pages for a Story Lab term: the Saboteur case files (learners) and the fault keys (teachers only). */
(function () {
  'use strict';
  const T = window.TERM, K = window.TEACHER, mode = window.PRINT_MODE;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const lvl = (l) => '<span class="lvl ' + l + '">' + ({ green: 'Start', amber: 'Stretch', red: 'Challenge' }[l]) + ' level</span>';
  const foot = '<div class="foot">' + esc(T.footer || '© 2026 Parminder Singh. All rights reserved.') + '</div>';
  let h = '<main class="wrap"><div class="row" style="justify-content:space-between"><a class="btn" href="index.html">Back to the lab</a><button class="btn pri" id="doprint" type="button">Print</button></div>';
  if (mode === 'cases') {
    h += '<span class="lbl">' + esc(T.tag) + '</span><h1>Saboteur case files</h1><p>One case per chapter. Fill the four boxes in order. Change one thing at a time.</p>';
    T.chapters.forEach((c, i) => {
      const s = c.saboteur;
      h += '<section class="card" style="break-inside:avoid"><span class="lbl">Case ' + (i + 1) + ' · ' + esc(c.title) + '</span> ' + lvl(s.level) + '<p style="margin-top:8px"><b>Incident:</b> ' + s.incident + '</p><p><b>It should:</b> ' + s.should + '<br><b>It does:</b> ' + s.now + '</p><div class="case">' +
        [['look', 'Look'], ['measure', 'Measure'], ['print', 'Print'], ['change', 'Change']].map(([k, n], j) => '<div class="step"><b>' + (j + 1) + '. ' + n + '</b><p>' + s.steps[k][0] + '</p><div style="height:70px;border-bottom:2px dotted #111"></div></div>').join('') +
        '</div><p style="margin-top:10px"><b>How did the Saboteur do it?</b></p><div style="height:50px;border-bottom:2px dotted #111"></div><p style="margin-top:10px">Case closed stamp: <span style="display:inline-block;width:160px;height:50px;border:3px dashed #111;vertical-align:middle"></span></p></section>';
    });
  } else {
    h += '<span class="lbl">' + esc(T.tag) + ' · TEACHER ONLY</span><h1>Fault keys</h1><p>Do not hand this page to learners. Every fault is safe to plant. Never plant shorts, reversed supplies or motors on pins.</p>';
    T.chapters.forEach((c, i) => {
      const k = K[c.id];
      h += '<section class="card" style="break-inside:avoid"><span class="lbl">Case ' + (i + 1) + ' · ' + esc(c.title) + '</span> ' + lvl(c.saboteur.level) +
        '<p style="margin-top:8px"><b>Fault:</b> ' + k.fault + '</p><p><b>Plant it (under 1 minute):</b> ' + k.plant + '</p><p><b>Symptoms:</b> ' + k.symptoms + '</p>' +
        '<p><b>What each step reveals:</b></p><ul>' + ['look', 'measure', 'print', 'change'].map((s) => '<li><b>' + s[0].toUpperCase() + s.slice(1) + ':</b> ' + c.saboteur.steps[s][1] + '</li>').join('') + '</ul>' +
        '<p><b>Hint ladder</b> (least help first):</p><ol>' + k.hints.map((x) => '<li>' + x + '</li>').join('') + '</ol>' +
        '<p><b>Code lock answer:</b> <code>' + esc(c.lock.type === 'fill' ? c.lock.slots.map((s) => s.answer).join(', ') : c.lock.lines.join(' | ')) + '</code></p><p><b>Prediction answer:</b> ' + c.predict.options[c.predict.answer] + '</p></section>';
    });
  }
  document.body.innerHTML = h + foot + '</main>';
  const pb = document.getElementById('doprint'); if (pb) pb.addEventListener('click', () => window.print());   /* no inline handler: the page has a strict CSP */
  document.title = (mode === 'cases' ? 'Case files: ' : 'Teacher keys: ') + T.title;
})();
