#!/usr/bin/env python3
"""Builds docs/legal/reading-list.md: every safety note and every planted-fault instruction from all story-lab terms,
in one file, so a person can read the parts that matter for safety without opening 28 labs.
Run: python3 tools/legal/build_reading_list.py   (c) 2026 Parminder Singh. All rights reserved."""
import re, json, pathlib
root = pathlib.Path(__file__).resolve().parents[2]
cur = json.load(open(root / 'site/learn/curriculum.json', encoding='utf-8'))
S = r"'((?:[^'\\]|\\.)*)'"
def unq(s): return s.encode().decode('unicode_escape').encode('latin-1').decode('utf-8') if '\\' in s else s
out = ['# Reading list: safety first (generated)', '',
       'Made by `tools/legal/build_reading_list.py` from the lab files. Do not edit by hand; run the script again after any lab changes.', '',
       'Read in this order. Tick each box when a person (not an AI) has read it and agrees. Change anything unsafe in the lab file, not here.', '',
       '1. **Safety notes** (one per term, shown to students on the first screen).',
       '2. **Planted faults** (teacher keys: what a teacher physically changes on a circuit before class).',
       '3. Everything else (stories, code locks, comics) is lower risk: spot-check one term per year.', '']
n = 0
for y in cur['years']:
    out.append('## Year ' + str(y['year']))
    for t in y['terms']:
        u = t['unit']; f = root / 'tools/learn-build/terms' / (u + '.js'); tf = root / 'tools/learn-build/terms' / (u + '.teacher.js')
        if not f.exists(): continue
        src = f.read_text(encoding='utf-8'); m = re.search(r'safety:\s*' + S, src)
        out.append('')
        out.append('### ' + u.upper() + ': ' + t['title'] + ' (' + t.get('board', '') + ')')
        out.append('- [ ] **Safety note:** ' + (unq(m.group(1)) if m else 'MISSING: add one before use'))
        if tf.exists():
            ts = tf.read_text(encoding='utf-8')
            for cid, plant in re.findall(r"(c\d+):\s*\{[^}]*?plant:\s*" + S, ts):
                out.append('- [ ] ' + cid + ' planted fault: ' + unq(plant)); n += 1
out += ['', '## Not in this list', '',
        '- Research notes and handoff documents in the Claude project: internal, not handed to anyone. No need to read unless you share them.',
        '- Resources made for other projects (for example the Hamilton mentoring sessions) live outside this repository. Run the same check on them before sharing: safety notes first, then any step that touches power, tools, heat or chemicals.', '',
        '© 2026 Parminder Singh. All rights reserved.', '']
(root / 'docs/legal/reading-list.md').write_text('\n'.join(out), encoding='utf-8')
print('reading list:', sum(len(y['terms']) for y in cur['years']), 'terms,', n, 'planted faults')
