/* Story Lab engine. One term = one TERM object (see tools/learn-build/terms/). No libraries, works offline.
   Each chapter: story, predict, simulation (Whakamatau), code panel, Saboteur case (Rangahau), code lock, badge.
   Progress lives in a variable, copied to localStorage when the browser allows it. */
(function () {
  'use strict';
  /* Keep the screen on while the lab is used (his 17:12 ask). Same rule as the Studio (src/v3/wake-lock.ts): held while
     the page is in front and used in the last 5 minutes; let go when hidden or quiet. Nothing is stored or sent. */
  (function keepAwake() {
    var wl = navigator.wakeLock; if (!wl || typeof wl.request !== 'function') return;
    var lock = null, asking = false, last = Date.now();
    function check() {
      var want = document.visibilityState === 'visible' && Date.now() - last < 300000;
      if (want && !lock && !asking) { asking = true; wl.request('screen').then(function (l) { lock = l; l.addEventListener('release', function () { lock = null; }); })
        .catch(function () { lock = null; }).then(function () { asking = false; }); }
      else if (!want && lock) { var l = lock; lock = null; l.release().catch(function () {}); }
    }
    ['pointerdown', 'keydown', 'touchstart', 'wheel'].forEach(function (ev) { addEventListener(ev, function () { last = Date.now(); if (!lock) check(); }, { passive: true, capture: true }); });
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') last = Date.now(); check(); });
    setInterval(check, 20000); check();
  })();
  const T = window.TERM;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const KEY = 'fmlab_' + T.id;
  let P = {};
  try { P = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { P = {}; }
  const chs = T.chapters;
  /* Class sync (Studio 4.23): when a student has signed in to their class in the Studio (same site, so the same
     localStorage "fm_class"), each finished chapter is sent once to the class server so their teacher sees it.
     Nothing is sent when nobody is signed in, or when this page is opened from a file or a copy with no class server. */
  const classCtx = () => { try {
    const s = JSON.parse(localStorage.getItem('fm_class') || 'null'); if (!s || !/^st_/.test(s.token || '')) return null;
    const api = typeof window.FMS_API === 'string' ? window.FMS_API.replace(/\/+$/, '') : (/\.github\.io$/.test(location.hostname) ? 'https://function-machines-api-v2-staging.singholini-labs.workers.dev' : '');
    return api ? { s, api } : null;
  } catch (e) { return null; } };
  /* 6 Dec ideas 1, 2 and 4: small events for the teacher's "How did it go" view (chapter opened, first prediction that
     did not match, proved on a real board). Only for a signed-in student, never anything typed by the student. */
  const event = (name, mission, step) => { const c = classCtx(); if (!c) return; try {
    fetch(c.api + '/v2/event', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + c.s.token }, body: JSON.stringify({ event: name, unit: T.id, mission, step }) }).catch(() => {});
  } catch (e) {} };
  const sync = () => { try {
    const ctx = classCtx(); if (!ctx) return; const s = ctx.s, api = ctx.api;
    const sk = 'fmlab_sent_' + T.id + '_' + s.ref, sent = JSON.parse(localStorage.getItem(sk) || '[]');
    const items = chs.map((c, i) => (complete(i) ? 'm' + (i + 1) : null)).filter((m) => m && sent.indexOf(m) < 0);
    if (!items.length) return;
    fetch(api + '/v2/student/progress', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + s.token }, body: JSON.stringify({ unit: T.id, items: items.map((m) => ({ mission: m, step: '*' })) }) })
      .then((r) => { if (r.ok) localStorage.setItem(sk, JSON.stringify(sent.concat(items))); }).catch(() => { /* offline: tried again next time */ });
  } catch (e) { /* storage blocked */ } };
  /* Circuit sounds (Studio 4.26 "everything is a circuit"): made live with Web Audio, no files. Only for real moments
     (test done, case closed, lock opens, badge, wrong answer), never on every click. Quiet. Muted when localStorage
     "fm-sound" is "off" (the same switch as the Studio, same site). */
  let AC = null;
  const soundOn = () => { try { return localStorage.getItem('fm-sound') !== 'off'; } catch (e) { return true; } };
  const sfx = (k) => { try {
    if (window.FMLab) window.FMLab.sounds.push(k); if (!soundOn()) return; const Ctx = window.AudioContext || window.webkitAudioContext; if (!Ctx) return;
    AC = AC || new Ctx(); if (AC.state === 'suspended') AC.resume(); const t = AC.currentTime;
    const note = (f, at, dur, type, vol) => { const o = AC.createOscillator(), e = AC.createGain(); o.type = type || 'sine'; o.frequency.value = f;
      e.gain.setValueAtTime(0.0001, t + at); e.gain.exponentialRampToValueAtTime(vol || 0.05, t + at + 0.012); e.gain.exponentialRampToValueAtTime(0.0001, t + at + dur);
      o.connect(e); e.connect(AC.destination); o.start(t + at); o.stop(t + at + dur + 0.03); };
    if (k === 'ok') { note(660, 0, 0.12); note(990, 0.07, 0.16); }
    else if (k === 'unlock') { note(1800, 0, 0.03, 'square', 0.03); note(880, 0.05, 0.12); note(1320, 0.12, 0.2); }
    else if (k === 'stamp') { note(110, 0, 0.16, 'sine', 0.09); note(220, 0, 0.06, 'square', 0.02); }
    else if (k === 'badge') { [523, 659, 784, 1047].forEach((f, i) => note(f, i * 0.07, 0.18, 'triangle', 0.05)); }
    else if (k === 'no') { note(150, 0, 0.1, 'square', 0.03); note(120, 0.12, 0.12, 'square', 0.03); }
  } catch (e) { /* no sound: fine */ } };
  const led = (el, k) => { if (!el) return; el.setAttribute('data-led', k); clearTimeout(el._led); if (k !== 'busy') el._led = setTimeout(() => el.removeAttribute('data-led'), 1400); };
  /* 6 Dec review M13 (shared Chromebooks): lab work remembers which signed-in student did it. Work saved under another
     student is not shown or sent as this student's; sign-out in the Studio also clears all lab work from the device. */
  { const c0 = classCtx(); if (c0 && P._who && P._who !== c0.s.ref) { P = { _who: c0.s.ref }; try { localStorage.setItem(KEY, JSON.stringify(P)); } catch (e) {} } }
  const save = () => { try { const c1 = classCtx(); if (c1) P._who = c1.s.ref; localStorage.setItem(KEY, JSON.stringify(P)); } catch (e) { /* private mode: progress stays for this visit */ } sync(); };
  const part = (i) => (P[chs[i].id] = P[chs[i].id] || {});
  const complete = (i) => { const p = P[chs[i].id] || {}; return !!(p.predict && p.sim && p.case && p.lock); };
  const open = (i) => i === 0 || !!(P[chs[i - 1].id] || {}).lock || document.body.classList.contains('teacher');
  const doneCount = () => chs.filter((c, i) => complete(i)).length;
  const fig = (who) => (T.people[who] && T.people[who].svg) || '';
  const lvl = (l) => '<span class="lvl ' + l + '">' + ({ green: 'Start', amber: 'Stretch', red: 'Challenge' }[l]) + ' level</span>';
  const speech = (who, text) => '<div class="speech"><div class="who">' + fig(who) + esc(T.people[who] ? T.people[who].name : who) + '</div><div class="bubble">' + text + '</div></div>';
  const foot = '<div class="foot">' + esc(T.footer || '© 2026 Parminder Singh. All rights reserved.') + '</div>';

  function bar(extra) {
    const pct = Math.round(100 * doneCount() / chs.length);
    return '<div class="bar"><div class="in"><a class="btn" href="#home">Map</a><span class="ttl">' + esc(T.short) + '</span><div class="prog" role="progressbar" aria-label="Chapters finished" aria-valuemin="0" aria-valuemax="' + chs.length + '" aria-valuenow="' + doneCount() + '"><i style="width:' + pct + '%"></i></div><span>' + doneCount() + ' / ' + chs.length + '</span>' + (extra || '') + '<button class="btn" id="sbtn" type="button" aria-pressed="' + soundOn() + '">' + (soundOn() ? 'Sound on' : 'Sound off') + '</button><button class="btn" id="tbtn" aria-pressed="' + document.body.classList.contains('teacher') + '">Teacher</button></div></div>';
  }
  function badgeSVG(i, got) {
    const c = chs[i], col = got ? (c.badgeColour || 'var(--a1)') : '#cbd5e1';
    return '<svg viewBox="0 0 80 80" role="img" aria-label="' + esc(c.badge) + (got ? ' badge earned' : ' badge not earned yet') + '"><polygon points="40,4 72,22 72,58 40,76 8,58 8,22" fill="' + col + '" stroke="#111" stroke-width="4"/><text x="40" y="49" text-anchor="middle" font-size="24" font-weight="900" fill="#111">' + (got ? (i + 1) : '?') + '</text></svg>';
  }

  function home() {
    const nodes = chs.map((c, i) => {
      const st = complete(i) ? 'Badge earned' : open(i) ? 'Open' : 'Locked: solve chapter ' + i + "'s code lock";
      return '<a class="node ' + (complete(i) ? 'done' : open(i) ? '' : 'locked') + '" href="#ch-' + (i + 1) + '"><span class="n">Chapter ' + (i + 1) + '</span><b>' + esc(c.title) + '</b>' + lvl(c.level) + '<div class="st">' + (complete(i) ? 'Done. ' : open(i) ? '' : '[locked] ') + esc(st) + '</div></a>';
    }).join('');
    const badges = chs.map((c, i) => '<div class="badge ' + (complete(i) ? '' : 'no') + '">' + badgeSVG(i, complete(i)) + '<div><b>' + esc(c.badge) + '</b></div><small>' + (complete(i) ? 'Earned' : 'Not yet') + '</small></div>').join('');
    const comics = (T.comics || []).map((m) => '<a class="btn" href="#comic-' + m.id + '">' + esc(m.title) + '</a>').join('');
    document.body.innerHTML = bar() + '<main class="wrap" id="main">' +
      '<div class="hero"><div><span class="lbl">' + esc(T.tag) + '</span><h1>' + esc(T.title) + '</h1><p style="font-size:19px">' + T.hook + '</p><div class="row"><a class="btn pri" href="#ch-' + Math.min(chs.length, chs.findIndex((c, i) => !complete(i)) + 1 || chs.length) + '">' + (doneCount() ? 'Carry on' : 'Start mission') + '</a></div></div><div>' + T.art + '</div></div>' +
      '<section class="card"><h2>The brief</h2>' + T.brief.map((b) => speech(b[0], b[1])).join('') + '</section>' +
      '<section class="card"><h2>Your term</h2><p>' + (T.termNote || 'This term runs for 10 weeks: a launch, six chapters, your own design project and a share day.') + '</p><div class="row"><a class="btn" href="#plan">Term map: 10 weeks</a>' + (PRJ ? '<a class="btn" href="#project">My design project</a>' : '') + '</div></section>' +
      '<section class="card"><h2>Chapter map</h2><p>Each chapter ends with a code lock. Crack it to open the next one.</p><div class="map">' + nodes + '</div></section>' +
      (comics ? '<section class="card"><h2>Ira\'s journeys</h2><p>Ira the electron rides through the tricky ideas. Read one when a chapter points you to it.</p><div class="row">' + comics + '</div></section>' : '') +
      '<section class="card"><h2>Skill tree</h2><div class="badges">' + badges + '</div></section>' +
      (T.safety ? '<section class="card safety"><h3>Kia tūpato (be careful)</h3>' + T.safety + '</section>' : '') +
      '<section class="card"><h2>Print and teach</h2><p>' + (T.extras || '') + '</p></section>' + foot + '</main>';
    wireTeacher();
  }


  /* 10-week term and the engineering design process (same 8 steps in every term). See docs/curriculum/ten-week-term-plans.md */
  const EDP = [['Brief', 'Who is it for, what do they need, what are the limits, and how will we know it works (numbers)?'], ['Rangahau', 'Research: ask the client, look at what exists, measure the problem.'], ['Ideas', 'At least three different ideas. Choose one and say why.'], ['Hoahoa', 'Plan: systems diagram (input, process, output), circuit drawing, parts list, power budget, test plan.'], ['Build', 'Make a prototype one part at a time, testing each part.'], ['Whakamātau', 'Test: run your test plan many times and record the numbers.'], ['Improve', 'Change one thing at a time, test again, keep a version log.'], ['Share', 'Show the client, explain your decisions, credit your sources, reflect.']];
  const PRJ = T.project || null;
  const weeks = () => {
    if (T.weeks) return T.weeks;   /* a term can bring its own 10 weeks (Year 10 Term 4: whole-term project) */
    const ch = (k) => chs[k] ? 'Chapter ' + (k + 1) + ': ' + chs[k].title : '';
    return [
      ['Launch', 'Story hook and the brief. Kia tūpato safety talk and quiz. Kit check: find and name every part. Pre-quiz (no marks). Start your design journal.', 'Brief'],
      [ch(0), 'A: the lab here (predict, then test). B: build it with the real kit. C: the Saboteur case on the real bench, then the code lock and build log.', 'Rangahau'],
      [ch(1), 'Same three lessons: lab, real build, Saboteur case and code lock.', 'Ideas'],
      [ch(2), 'Same three lessons. Checkpoint: a 10-minute quiz and a journal check with your teacher.', 'Hoahoa'],
      [ch(3), 'Same three lessons.', 'Build'],
      [ch(4), 'Same three lessons.', 'Whakamātau'],
      [ch(5), 'The boss chapter (two lessons) and a fix-it clinic for anything you missed.', 'Improve'],
      ['Design project, part 1', PRJ ? 'Your own brief for ' + PRJ.client + ': rangahau, three ideas, then a hoahoa plan your teacher signs off.' : 'Your own brief, rangahau, three ideas and a plan.', 'Brief to Hoahoa'],
      ['Design project, part 2', 'Build the prototype, test it with your test table, improve it and log each version.', 'Build to Improve'],
      ['Share', 'Mini expo for the client or another class. Post-quiz, reflection and badges. Your teacher opens the next term.', 'Share']];
  };
  function plan() {
    const rows = weeks().map((w, k) => '<tr><th scope="row">Week ' + (k + 1) + '</th><td><b>' + esc(w[0]) + '</b><br>' + esc(w[1]) + '</td><td>' + esc(w[2]) + '</td></tr>').join('');
    document.body.innerHTML = bar() + '<main class="wrap" id="main"><span class="lbl">Term map</span><h1>Your 10 weeks</h1><p>' + (T.planNote || 'Each week has about three lessons. Every chapter practises one step of the engineering design process, and weeks 8 and 9 are your own design project.') + '</p>' +
      '<section class="card"><table class="plan"><thead><tr><th scope="col">Week</th><th scope="col">What you do</th><th scope="col">Design step</th></tr></thead><tbody>' + rows + '</tbody></table></section>' +
      '<section class="card"><h2>The design process: 8 steps</h2><ol class="edp">' + EDP.map((e) => '<li><b>' + esc(e[0]) + '</b> ' + esc(e[1]) + '</li>').join('') + '</ol><div class="row"><a class="btn pri" href="#project">Open my design project</a></div></section>' + foot + '</main>';
    wireTeacher(); window.scrollTo(0, 0); const h = $('h1'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
  }
  function project() {
    if (!PRJ) { location.hash = '#home'; return; }
    const J = (P._journal = P._journal || {}), tests = (J.tests = J.tests || [['', '', ''], ['', '', ''], ['', '', ''], ['', '', ''], ['', '', '']]);
    document.body.innerHTML = bar('<button class="btn" id="prj-print" type="button">Print journal</button>') + '<main class="wrap" id="main"><span class="lbl">Design project · ' + esc(T.projectWeeks || 'weeks 8 to 10') + '</span><h1>' + esc(PRJ.title) + '</h1>' +
      '<section class="card"><h2>The brief</h2>' + (PRJ.who ? speech(PRJ.who, PRJ.brief) : '<p>' + PRJ.brief + '</p>') + '<p><b>Client:</b> ' + esc(PRJ.client) + '</p>' +
      '<div class="two"><div><h3>Must have (constraints)</h3><ul>' + PRJ.constraints.map((c) => '<li>' + esc(c) + '</li>').join('') + '</ul></div><div><h3>It works when (success criteria)</h3><ul>' + PRJ.criteria.map((c) => '<li>' + esc(c) + '</li>').join('') + '</ul></div></div>' +
      (PRJ.avoid ? '<p class="say bad"><b>Kia tūpato:</b> ' + esc(PRJ.avoid) + '</p>' : '') + '</section>' +
      '<section class="card"><h2>My design journal</h2><p>Your words are saved on this device as you type. Print the journal for your teacher.</p>' +
      EDP.map((e, k) => '<div class="jstep"><label for="j' + k + '"><b>' + (k + 1) + '. ' + esc(e[0]) + '</b> ' + esc((PRJ.prompts && PRJ.prompts[k]) || e[1]) + '</label><textarea id="j' + k + '" data-j="' + k + '" rows="4">' + esc(J['s' + k] || '') + '</textarea></div>').join('') + '</section>' +
      '<section class="card"><h2>Test table (Whakamātau)</h2><table class="plan"><thead><tr><th scope="col">Test</th><th scope="col">What should happen</th><th scope="col">What happened</th></tr></thead><tbody>' +
      tests.map((r, i) => '<tr>' + r.map((v, c) => '<td><input aria-label="Test ' + (i + 1) + ', ' + ['test', 'expected', 'result'][c] + '" data-t="' + i + ',' + c + '" value="' + esc(v) + '"></td>').join('') + '</tr>').join('') + '</tbody></table></section>' + foot + '</main>';
    wireTeacher();
    $$('[data-j]').forEach((t) => t.oninput = () => { J['s' + t.dataset.j] = t.value; save(); });
    $$('input[data-t]').forEach((t) => t.oninput = () => { const [i, c] = t.dataset.t.split(',').map(Number); tests[i][c] = t.value; save(); });
    $('#prj-print').onclick = () => window.print();
    window.scrollTo(0, 0); const h = $('h1'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
  }

  /* 6 Dec idea 2: "Prove it on your real board". The real board prints PASS c3 over USB and this page ticks the chapter
     as proved on a real board (Web Serial: Chrome or Edge on a laptop). It is a bonus: it never opens a lock or skips a step. */
  function boardCard(i, p) {
    const id = chs[i].id, can = 'serial' in navigator;
    return '<section class="card" id="s-board"><span class="lbl">Bonus · Real board check</span><h3>Prove it on your real board</h3>' +
      '<p>When your real build works, add one line so the board tells this page. Arduino: <code>Serial.begin(9600);</code> then <code>Serial.println("PASS ' + id + '");</code>. MicroPython: <code>print("PASS ' + id + '")</code>.</p>' +
      '<p class="note">Only print PASS when your test really worked on the bench. Your teacher sees it as "proved on a real board".</p>' +
      '<p id="bstate" aria-live="polite">' + (p.board ? '<b>Proved on a real board.</b>' : (can ? 'Not checked yet.' : 'This check needs Chrome or Edge on a laptop or Chromebook.')) + '</p>' +
      (can ? '<div class="row"><label for="baud">Speed</label> <select id="baud"><option>9600</option><option>115200</option></select> <button class="btn" id="bconn">Connect my board (USB)</button></div>' : '') + '</section>';
  }
  function wireBoard(i, p) {
    const btn = $('#bconn'); if (!btn) return; const id = chs[i].id, st = $('#bstate');
    btn.onclick = async () => {
      let port; try { port = await navigator.serial.requestPort(); await port.open({ baudRate: +$('#baud').value || 9600 }); }
      catch (e) { st.textContent = 'No board connected. Plug it in by USB, close the Arduino Serial Monitor, then try again.'; return; }
      st.textContent = 'Listening for PASS ' + id + ' ... (press reset on the board if nothing comes)'; btn.disabled = true;
      const reader = port.readable.pipeThrough(new TextDecoderStream()).getReader(); let buf = '', stop = setTimeout(() => reader.cancel().catch(() => {}), 120000);
      try {
        for (;;) { const r = await reader.read(); if (r.done) break; buf = (buf + r.value).slice(-2000); const lines = buf.split(/\r?\n/); buf = lines.pop();
          if (lines.some((l) => l.trim() === 'PASS ' + id)) { p.board = true; save(); event('board_pass', 'm' + (i + 1)); sfx('badge'); st.innerHTML = '<b>Proved on a real board.</b>'; break; } }
      } catch (e) { /* unplugged */ }
      clearTimeout(stop); try { reader.releaseLock(); await port.close(); } catch (e) {} btn.disabled = false;
      if (!p.board) st.textContent = 'No PASS ' + id + ' heard. Check the line in your code and the speed, then try again.';
    };
  }
  /* 6 Dec idea 3: Saboteur swap. A group plants a fault for another group, from a short list of safe changes only.
     Anything that could hurt a person or a part is refused, and the card only prints after the teacher has checked it. */
  const SWAP = [['res', 'Swap one resistor for a BIGGER value (never smaller, never a plain wire)'], ['jump', 'Move one signal wire to the next row (never a power or GND wire onto a pin)'],
    ['gnd', 'Unplug one GND link on a battery or USB build under 12 V (not on a motor or heater build)'], ['num', 'Change one number in the code'], ['pin', 'Change one pin number in the code'], ['swap', 'Swap two lines of the code']];
  const UNSAFE = /no resistor|without (a|the) resistor|remove (a |the )?resistor|smaller resistor|\b0\s?(Ω|ohm)|\bshort(ed|ing)?\b|mains|\b(1[3-9]|[2-9]\d|\d{3})\s?v\b|lithium|li-?po|heater|\bhot\b|\bfire\b|battery (straight )?(to|on) (a |the )?pin|5\s?v (to|on|into) (a |the )?(pin|gpio|3v3)|motor (straight )?(to|on) (a |the )?pin|servo (to|on) (a |the )?pin|reverse (the )?(battery|power)|backwards (battery|power)/i;
  function swapCard(i) {
    return '<section class="card" id="s-swap"><span class="lbl">Bonus · Saboteur swap</span><h3>Plant a fault for another group</h3><p>Pick ONE safe change, describe it, and show your teacher before you plant it.</p>' +
      '<div role="radiogroup" aria-label="Safe change">' + SWAP.map(([k, t]) => '<label class="opt"><input type="radio" name="swapk" value="' + k + '"> ' + esc(t) + '</label>').join('<br>') + '</div>' +
      '<label for="swapwhat">Exactly what you change</label><input type="text" id="swapwhat" maxlength="160" placeholder="e.g. the 220 ohm by the LED becomes 10 k ohm">' +
      '<label for="swapsee">What the other group will see</label><input type="text" id="swapsee" maxlength="160" placeholder="e.g. the LED is very dim">' +
      '<label class="opt"><input type="checkbox" id="swapok"> My teacher has checked this fault and said yes</label>' +
      '<div class="row"><button class="btn pri" id="swapmake">Make the case card</button></div><div class="say hide" id="swapmsg" aria-live="polite"></div><div id="swapcard" class="hide"></div></section>';
  }
  function wireSwap(i) {
    const btn = $('#swapmake'); if (!btn) return;
    btn.onclick = () => {
      const k = (document.querySelector('input[name="swapk"]:checked') || {}).value, what = $('#swapwhat').value.trim(), see = $('#swapsee').value.trim(), msg = $('#swapmsg'), card = $('#swapcard');
      msg.classList.remove('hide'); card.classList.add('hide');
      if (!k || what.length < 5 || see.length < 3) { msg.className = 'say bad'; msg.textContent = 'Pick one safe change and fill in both boxes.'; return; }
      if (UNSAFE.test(what + ' ' + see)) { msg.className = 'say bad'; msg.textContent = 'Kia tūpato: that change could hurt someone or break a part. Pick a safer one from the list.'; sfx('no'); return; }
      if (!$('#swapok').checked) { msg.className = 'say bad'; msg.textContent = 'Show your teacher first, then tick the box.'; return; }
      const kind = (SWAP.find((x) => x[0] === k) || ['', ''])[1];
      card.innerHTML = '<div class="swapcard"><h3>Saboteur case: ' + esc(T.title || document.title || '') + ', chapter ' + (i + 1) + '</h3><p><b>What you see:</b> ' + esc(see) + '</p>' +
        ['Look', 'Measure', 'Print', 'Change'].map((n, j) => '<p><b>' + (j + 1) + '. ' + n + ':</b> ______________________________</p>').join('') +
        '<p><b>Our answer:</b> ______________________________</p><p class="fold">Fold here. Answer for the teacher: ' + esc(kind) + ': ' + esc(what) + '</p></div><div class="row"><button class="btn" id="swapprint">Print the card</button></div>';
      card.classList.remove('hide'); msg.className = 'say good'; msg.textContent = 'Card ready. Plant the fault only while your teacher watches, and undo it after.';
      $('#swapprint').onclick = () => { document.body.classList.add('swap-print'); window.print(); setTimeout(() => document.body.classList.remove('swap-print'), 500); };
    };
  }
  function chapter(i) {
    const c = chs[i], p = part(i);
    if (!open(i)) {
      document.body.innerHTML = bar() + '<main class="wrap" id="main"><section class="card"><h2>Chapter ' + (i + 1) + ' is locked</h2><p>Crack the code lock at the end of chapter ' + i + ' to open it.</p><a class="btn pri" href="#ch-' + i + '">Go to chapter ' + i + '</a></section>' + foot + '</main>';
      wireTeacher(); return;
    }
    const code = c.code.map((l, k) => '<div class="ln" data-i="' + k + '"><span class="no">' + (k + 1) + '</span>' + esc(l) + '</div>').join('');
    const sab = c.saboteur, lock = c.lock;
    const caseSteps = [['look', 'Look'], ['measure', 'Measure'], ['print', 'Print'], ['change', 'Change']].map(([k, n], j) => '<div class="step"><b>' + (j + 1) + '. ' + n + '</b><p>' + sab.steps[k][0] + '</p><button class="btn" data-clue="' + k + '">' + n + '</button><div class="clue hide" id="clue-' + k + '" aria-live="polite">' + sab.steps[k][1] + '</div><label class="hide" for="note-' + k + '">My notes</label><input type="text" id="note-' + k + '" placeholder="My notes (optional)"></div>').join('');
    let lockHtml;
    if (lock.type === 'fill') {
      let n = 0;
      lockHtml = '<div class="code" aria-label="Code with gaps">' + lock.lines.map((l) => '<div class="ln">' + l.split('___').map((seg, si) => si === 0 ? esc(seg) : '<select class="slot" data-s="' + (n++) + '" aria-label="Gap ' + n + '"><option value="">?</option>' + lock.slots[n - 1].options.map((o) => '<option>' + esc(o) + '</option>').join('') + '</select>' + esc(seg)).join('') + '</div>').join('') + '</div>';
    } else {
      const order = lock.shuffle.map((k) => lock.lines[k]);
      lockHtml = '<div class="parsons"><ol id="pz">' + order.map((l, k) => '<li data-l="' + esc(l) + '"><code>' + esc(l) + '</code><button class="btn" data-up="' + k + '" aria-label="Move up: ' + esc(l) + '">Up</button><button class="btn" data-dn="' + k + '" aria-label="Move down: ' + esc(l) + '">Down</button></li>').join('') + '</ol><p class="sr" id="pzsay" aria-live="polite"></p></div>';
    }
    document.body.innerHTML = bar() + '<main class="wrap" id="main">' +
      '<span class="lbl">Chapter ' + (i + 1) + ' of ' + chs.length + '</span> ' + lvl(c.level) + '<h1>' + esc(c.title) + '</h1>' + c.story.map((s) => speech(s[0], s[1])).join('') +
      '<section class="card" id="s-predict"><span class="lbl">Step 1 · Predict</span><h3>' + c.predict.q + '</h3><label for="mine">My prediction, in my own words</label><textarea id="mine" rows="2" placeholder="I think... because..."></textarea><div class="row" role="group" aria-label="Pick the closest">' + c.predict.options.map((o, k) => '<button class="btn" data-p="' + k + '" aria-pressed="false">' + o + '</button>').join('') + '</div><div class="say hide" id="pfb" aria-live="polite"></div><div class="key">Answer: ' + c.predict.options[c.predict.answer] + '</div></section>' +
      '<section class="card" id="s-sim"><span class="lbl">Step 2 · Whakamātau (test)</span><h3>' + c.sim.title + '</h3><p>' + c.sim.task + '</p><div class="sim ' + (p.predict ? '' : 'locked') + '" id="sim"><div class="simbody" id="simbody"></div><div class="veil"><span>Make your prediction first (step 1).</span></div></div><div class="say" id="simmsg" aria-live="polite">' + (p.sim ? 'Test done.' : c.sim.start) + '</div><h3 style="margin-top:14px">' + esc(c.codeTitle || T.codeTitle || 'The code (hoahoa)') + '</h3><div class="code" id="code" aria-label="' + esc(c.codeTitle || T.codeTitle || 'Arduino sketch') + '">' + code + '</div>' + (c.comic ? '<p style="margin-top:10px">Tricky idea? <a href="#comic-' + c.comic + '">Read Ira\'s journey</a>.</p>' : '') + '</section>' +
      '<section class="card" id="s-case"><span class="lbl">Step 3 · Rangahau (investigate)</span> ' + lvl(sab.level) + '<h3>The Saboteur struck</h3>' + speech(sab.who || T.saboteurReporter, sab.incident) + '<p><b>It should:</b> ' + sab.should + '<br><b>It does:</b> ' + sab.now + '</p><div class="case">' + caseSteps + '</div><h3 style="margin-top:14px">How did the Saboteur do it?</h3><div class="row" role="group" aria-label="Cause">' + sab.options.map((o, k) => '<button class="btn" data-c="' + k + '">' + o + '</button>').join('') + '</div><div class="say hide" id="cfb" aria-live="polite"></div><div id="stamp" class="' + (p.case ? '' : 'hide') + '"><span class="stamp">CASE CLOSED</span></div><div class="key">Cause: ' + sab.options[sab.answer] + '</div></section>' +
      '<section class="card" id="s-lock"><span class="lbl">Step 4 · Code lock</span><h3>' + lock.title + '</h3><p>' + lock.task + '</p>' + lockHtml + '<div class="row"><button class="btn pri" id="trylock">Try the lock</button></div><div class="say hide" id="lfb" aria-live="polite"></div><div class="key">Answer: ' + esc(lock.type === 'fill' ? lock.slots.map((s) => s.answer).join(', ') : lock.lines.join(' | ')) + '</div></section>' +
      '<section class="card ' + (complete(i) ? '' : 'hide') + '" id="s-badge"><div class="badges"><div class="badge">' + badgeSVG(i, true) + '<div><b>' + esc(c.badge) + '</b></div></div></div><h3>Build log</h3><pre id="log" style="white-space:pre-wrap;background:var(--bg);border:2px solid var(--ink);border-radius:12px;padding:10px">' + esc(c.log) + '</pre><button class="btn" id="cplog">Copy my log</button><p style="margin-top:10px"><b>Remix:</b> ' + c.remix + '</p></section>' + boardCard(i, p) + swapCard(i) +
      '<div class="nav">' + (i > 0 ? '<a class="btn" href="#ch-' + i + '">Back: ' + esc(chs[i - 1].title) + '</a>' : '<a class="btn" href="#home">Map</a>') + (i < chs.length - 1 ? '<a class="btn pri ' + (p.lock ? '' : 'hide') + '" id="next" href="#ch-' + (i + 2) + '">Next: ' + esc(chs[i + 1].title) + '</a>' : '<a class="btn pri ' + (p.lock ? '' : 'hide') + '" id="next" href="#home">See your skill tree</a>') + '</div>' + foot + '</main>';
    wireTeacher();
    const mark = (k) => { const was = complete(i), had = !!p[k]; p[k] = true; save(); const snd = !was && complete(i) ? 'badge' : k === 'lock' ? 'unlock' : k === 'case' ? 'stamp' : k === 'sim' ? 'ok' : ''; if (!had && snd) sfx(snd); if (complete(i)) { $('#s-badge').classList.remove('hide'); const b = $('.bar'); if (b) b.outerHTML = bar(); wireTeacher(); } };
    // predict
    $$('#s-predict [data-p]').forEach((b) => b.onclick = () => {
      $$('#s-predict [data-p]').forEach((x) => { x.classList.remove('on'); x.setAttribute('aria-pressed', 'false'); }); b.classList.add('on'); b.setAttribute('aria-pressed', 'true');
      const right = +b.dataset.p === c.predict.answer, fb = $('#pfb');
      fb.className = 'say'; fb.innerHTML = (right ? '<b>Good thinking.</b> ' : '<b>Interesting guess.</b> ') + 'Now test it in step 2 and see if you were right.';
      if (p.predictPick === undefined && !right) event('predict_wrong', 'm' + (i + 1), 'o' + b.dataset.p);
      $('#sim').classList.remove('locked'); p.predictPick = +b.dataset.p; mark('predict');
    });
    // simulation
    const api = {
      hl(lines) { $$('#code .ln').forEach((l) => l.classList.toggle('hl', lines.includes(+l.dataset.i))); },
      say(t, good) { const m = $('#simmsg'); m.className = 'say' + (good ? ' good' : ''); m.innerHTML = t; },
      done(t) {
        const pr = p.predictPick, ok = pr === c.predict.answer;
        api.say((t || 'Test done.') + ' <b>Your prediction was ' + (ok ? 'right' : 'different') + ':</b> ' + c.predict.explain, true);
        if (!p.sim) mark('sim');
      },
      el: $('#simbody'),
    };
    try { c.sim.init(api.el, api); } catch (e) { console.error(e); }
    // case
    $$('#s-case [data-clue]').forEach((b) => b.onclick = () => { $('#clue-' + b.dataset.clue).classList.remove('hide'); $('label[for="note-' + b.dataset.clue + '"]').classList.remove('hide'); b.classList.add('on'); });
    $$('#s-case [data-c]').forEach((b) => b.onclick = () => {
      const opened = $$('#s-case .clue').filter((x) => !x.classList.contains('hide')).length, fb = $('#cfb');
      fb.classList.remove('hide');
      if (opened < 2) { fb.className = 'say'; fb.textContent = 'A good investigator gathers clues first. Open at least two steps of the case file.'; return; }
      if (!b.querySelector('.sr')) b.insertAdjacentHTML('beforeend', '<span class="sr"> (your answer: ' + (+b.dataset.c === sab.answer ? 'right' : 'not this one') + ')</span>');
      if (+b.dataset.c === sab.answer) { b.classList.add('ok'); fb.className = 'say good'; fb.innerHTML = sab.how; $('#stamp').classList.remove('hide'); mark('case'); }
      else { b.classList.add('no'); fb.className = 'say bad'; fb.textContent = 'That does not fit every clue. Read them again.'; sfx('no'); }
    });
    // lock
    if (lock.type === 'order') {
      const ol = $('#pz');
      ol.addEventListener('click', (e) => {
        const b = e.target.closest('button'); if (!b) return; const li = b.closest('li');
        if (b.dataset.up !== undefined && li.previousElementSibling) ol.insertBefore(li, li.previousElementSibling);
        if (b.dataset.dn !== undefined && li.nextElementSibling) ol.insertBefore(li.nextElementSibling, li);
        b.focus(); const pos = [...ol.children].indexOf(li) + 1, say = $('#pzsay'); if (say) say.textContent = 'Line ' + li.dataset.l + ' is now number ' + pos + ' of ' + ol.children.length + '.';
      });
    }
    $('#trylock').onclick = () => {
      let ok;
      if (lock.type === 'fill') ok = $$('select.slot').every((s) => s.value === lock.slots[+s.dataset.s].answer);
      else ok = $$('#pz li').map((li) => li.dataset.l).join('\n') === lock.lines.join('\n');
      const fb = $('#lfb'); fb.classList.remove('hide');
      if (ok) { fb.className = 'say good'; fb.innerHTML = '<b>Click. The lock opens.</b> ' + lock.why; $('#next').classList.remove('hide'); led($('#trylock'), 'ok'); mark('lock'); }
      else { fb.className = 'say bad'; fb.textContent = lock.hint; led($('#trylock'), 'err'); sfx('no'); }
    };
    wireBoard(i, p); wireSwap(i);
    try { const k = 'fmlab_open_' + T.id + '_' + c.id; if (!sessionStorage.getItem(k)) { sessionStorage.setItem(k, '1'); event('chapter_open', 'm' + (i + 1)); } } catch (e) {}
    $('#cplog').onclick = async () => { const t = $('#log').textContent; let ok = false; try { await navigator.clipboard.writeText(t); ok = true; } catch (e) {} $('#cplog').textContent = ok ? 'Copied' : 'Select the text and copy it'; };
    window.scrollTo(0, 0); const h = $('h1'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
  }

  function comic(id) {
    const m = (T.comics || []).find((x) => x.id === id);
    if (!m) { location.hash = '#home'; return; }
    document.body.innerHTML = bar() + '<main class="wrap" id="main"><span class="lbl">Ira\'s journey</span><h1>' + esc(m.title) + '</h1><p>' + m.note + '</p><div class="comic">' + m.panels.map((pn, k) => '<div class="panel"><div class="pn">Panel ' + (k + 1) + '</div>' + pn[0] + '<p>' + pn[1] + '</p></div>').join('') + '</div>' +
      '<section class="card"><h3>Your turn</h3><p>' + m.turn.q + '</p><div class="row">' + m.turn.options.map((o, k) => '<button class="btn" data-t="' + k + '">' + o + '</button>').join('') + '</div><div class="say hide" id="tfb" aria-live="polite"></div><div class="key">Answer: ' + m.turn.options[m.turn.answer] + '</div></section><div class="nav"><a class="btn" href="#home">Map</a>' + (m.back ? '<a class="btn pri" href="#ch-' + m.back + '">Back to chapter ' + m.back + '</a>' : '') + '</div>' + foot + '</main>';
    wireTeacher();
    $$('[data-t]').forEach((b) => b.onclick = () => { const ok = +b.dataset.t === m.turn.answer, fb = $('#tfb'); b.classList.add(ok ? 'ok' : 'no'); if (!b.querySelector('.sr')) b.insertAdjacentHTML('beforeend', '<span class="sr"> (your answer: ' + (ok ? 'right' : 'not this one') + ')</span>'); fb.className = 'say ' + (ok ? 'good' : 'bad'); fb.innerHTML = ok ? m.turn.yes : 'Not quite. Look at panel ' + m.turn.panel + ' again.'; });
    window.scrollTo(0, 0);
  }

  function wireTeacher() {
    const sb = $('#sbtn');
    if (sb) sb.onclick = () => { const on = !soundOn(); try { localStorage.setItem('fm-sound', on ? 'on' : 'off'); } catch (e) {} sb.setAttribute('aria-pressed', String(on)); sb.textContent = on ? 'Sound on' : 'Sound off'; if (on) sfx('ok'); };
    const b = $('#tbtn'); if (!b) return;
    b.onclick = () => { const on = !document.body.classList.contains('teacher'); document.body.classList.toggle('teacher', on); try { sessionStorage.setItem(KEY + '_t', on ? '1' : ''); } catch (e) {} route(); };
  }
  function route() {
    const h = location.hash.slice(1);
    if (/^ch-\d+$/.test(h)) { const i = +h.slice(3) - 1; if (i >= 0 && i < chs.length) return chapter(i); }
    if (/^comic-/.test(h)) return comic(h.slice(6));
    if (h === 'plan') return plan();
    if (h === 'project') return project();
    home();
  }
  try { if (sessionStorage.getItem(KEY + '_t') === '1') document.body.classList.add('teacher'); } catch (e) {}
  document.title = T.title + ' | Function Machines';
  window.addEventListener('hashchange', route);
  sync();
  window.FMLab = { sounds: [], state: () => JSON.parse(JSON.stringify(P)), complete, open, reset() { P = {}; save(); route(); } };
  route();
})();
