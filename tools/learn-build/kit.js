/* Story Lab kit (5 Dec 2026): small helpers so a term can describe each simulation as data.
   A term file whose META has "kit": true gets this script before it. Nothing here touches the network.
   LabKit.choice(spec) builds a "choose the settings" simulation:
     spec.groups   [{ key, label, options: [[value, text], ...] }]   one row of buttons per group
     spec.reads    [[id, label], ...]                                readout boxes
     spec.calc(s)  s = { key: value, ... } (strings, '' when not chosen)
                   returns { read: { id: text }, svg: '<svg body>', hl: [line numbers], msg: '...', done: true|false }
     spec.win      { key: value }            the settings that reach the goal (used by the tests)
     spec.traps    [[{ key: value }, 'regex the message must match'], ...]   wrong settings worth trying (tests)
   LabKit.face(skin, hair, top, letter, ink) draws a simple round portrait. LabKit.box(body, label, h, ink) wraps an SVG. */
(function () {
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const face = (skin, hair, top, letter, K) => '<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="30" fill="' + top + '" stroke="' + K + '" stroke-width="3"/><circle cx="32" cy="30" r="16" fill="' + skin + '" stroke="' + K + '" stroke-width="2"/><path d="M16 26 Q32 6 48 26 Q40 16 32 18 Q24 16 16 26Z" fill="' + hair + '" stroke="' + K + '" stroke-width="2"/><circle cx="26" cy="31" r="2.5" fill="#111"/><circle cx="38" cy="31" r="2.5" fill="#111"/><path d="M26 38 Q32 43 38 38" stroke="#111" stroke-width="2.5" fill="none"/><text x="32" y="60" text-anchor="middle" font-size="9" font-weight="900" fill="' + K + '">' + letter + '</text></svg>';
  const box = (body, label, h, K) => '<svg viewBox="0 0 560 ' + (h || 160) + '" role="img" aria-label="' + esc(label) + '"><rect width="560" height="' + (h || 160) + '" rx="12" fill="#fff" stroke="' + (K || '#111') + '" stroke-width="2"/>' + body + '</svg>';
  /* a mascot: a coloured circle with a symbol and two eyes */
  const mascot = (bg, fg, symbol, K) => '<svg viewBox="-64 -64 128 128" aria-hidden="true"><circle r="60" fill="' + bg + '" stroke="' + K + '" stroke-width="4"/><rect x="-30" y="-26" width="60" height="56" rx="14" fill="' + fg + '" stroke="' + K + '" stroke-width="4"/><circle cx="-12" cy="-4" r="6" fill="#fff" stroke="' + K + '" stroke-width="2"/><circle cx="12" cy="-4" r="6" fill="#fff" stroke="' + K + '" stroke-width="2"/><circle cx="-11" cy="-3" r="2.6" fill="#111"/><circle cx="13" cy="-3" r="2.6" fill="#111"/><path d="M-9 12 Q0 19 9 12" stroke="' + K + '" stroke-width="3" fill="none"/><text x="0" y="-36" text-anchor="middle" font-size="16" font-weight="900" fill="' + K + '">' + symbol + '</text></svg>';
  /* a scene for the term's home page: sky, ground, a building outline and a label */
  const scene = (sky, ground, label, K, extra) => '<svg viewBox="0 0 400 300" role="img" aria-label="' + esc(label) + '"><rect width="400" height="300" rx="18" fill="' + sky + '"/><circle cx="340" cy="50" r="22" fill="#fff3c4"/><rect x="0" y="230" width="400" height="70" fill="' + ground + '"/>' + (extra || '') + '</svg>';
  const bar = (x, y, w, h, frac, ok, K) => '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="6" fill="#eef2f7" stroke="' + K + '" stroke-width="2"/><rect x="' + x + '" y="' + y + '" width="' + Math.max(0, Math.min(1, frac)) * w + '" height="' + h + '" rx="6" fill="' + (ok ? '#2E7D32' : '#C62828') + '"/>';
  /* readout ids must not clash with the page's own ids */
  const RESERVED = ['next', 'sim', 'simbody', 'simmsg', 'mine', 'trylock', 'lfb', 'pz', 'cfb', 'w', 'main'];
  function choice(spec) {
    (spec.reads || []).forEach((r) => { if (RESERVED.includes(r[0])) throw new Error('LabKit: readout id "' + r[0] + '" is reserved'); });
    return {
      title: spec.title, task: spec.task, start: spec.start || 'Choose the settings.', win: spec.win, traps: spec.traps || [],
      init(el, api) {
        el.innerHTML = spec.groups.map((g) => '<p><b>' + g.label + '</b></p><div class="row" role="group" aria-label="' + esc(g.label) + '">' + g.options.map((o) => '<button class="btn" data-g="' + g.key + '" data-v="' + esc(o[0]) + '">' + o[1] + '</button>').join('') + '</div>').join('')
          + '<div id="w"></div><div class="readout">' + (spec.reads || []).map((r) => '<div><small>' + r[1] + '</small><b id="' + r[0] + '">-</b></div>').join('') + '</div>';
        const s = {}; spec.groups.forEach((g) => { s[g.key] = ''; });
        const run = () => {
          const r = spec.calc(Object.assign({}, s)) || {};
          Object.keys(r.read || {}).forEach((id) => { const n = el.querySelector('#' + id); if (n) n.textContent = r.read[id]; });
          if (r.svg != null) el.querySelector('#w').innerHTML = r.svg;
          if (r.hl) api.hl(r.hl);
          if (r.done) api.done(r.msg); else if (r.msg) api.say(r.msg);
        };
        el.querySelectorAll('[data-g]').forEach((b) => b.onclick = () => {
          const k = b.dataset.g; s[k] = b.dataset.v;
          el.querySelectorAll('[data-g="' + k + '"]').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); });
          run();
        });
        run();
      },
    };
  }
  /* an Ira the electron comic: panels are [background, line 1, line 2, caption]; Ira appears in panel 1 */
  function comic(id, back, title, note, panels, turn, K, iraFill) {
    const ira = '<g transform="translate(34,54) scale(.5)"><circle cx="32" cy="32" r="26" fill="' + (iraFill || '#2A9D8F') + '" stroke="' + K + '" stroke-width="3"/><circle cx="24" cy="34" r="4" fill="#fff"/><circle cx="40" cy="34" r="4" fill="#fff"/><circle cx="25" cy="35" r="2" fill="#111"/><circle cx="41" cy="35" r="2" fill="#111"/><path d="M24 44 Q32 50 40 44" stroke="#fff" stroke-width="3" fill="none"/></g>';
    return { id, back, title, note, turn, panels: panels.map((p, k) => ['<svg viewBox="0 0 240 140" role="img" aria-hidden="true"><rect width="240" height="140" fill="' + p[0] + '"/>' + (k === 0 ? ira : '') + '<text x="' + (k === 0 ? 100 : 12) + '" y="58" font-size="12" font-weight="900">' + esc(p[1]) + '</text><text x="' + (k === 0 ? 100 : 12) + '" y="86" font-size="12" font-weight="900">' + esc(p[2]) + '</text></svg>', p[3]]) };
  }
  window.LabKit = { choice, comic, face, box, mascot, scene, bar, esc };
})();
