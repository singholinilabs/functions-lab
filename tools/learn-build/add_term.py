#!/usr/bin/env python3
"""Registers a story-lab term in site/learn/curriculum.json and site/v3/home/bench-map.json (5 Dec 2026). (c) 2026 Parminder Singh. All rights reserved."""
# usage: python3 add_term.py <repo> <unit> <year> <term> "<curriculum title>" "<board>" part1 ... part6
import json, re, sys
repo, unit, year, term, title, board = sys.argv[1:7]; parts = sys.argv[7:13]
src = open(f'{repo}/tools/learn-build/terms/{unit}.js', encoding='utf-8').read()
folder = json.loads(re.search(r'/\*META(.*?)META\*/', src, re.S).group(1))['folder']
chs = re.findall(r"\{ id: '(c\d)', title: '((?:[^'\\]|\\.)*)', level: '\w+', badge: '((?:[^'\\]|\\.)*)'", src)
assert len(chs) == 6, chs
p = f'{repo}/site/learn/curriculum.json'; c = json.load(open(p, encoding='utf-8'))
t = {"term": int(term), "unit": unit, "title": title, "board": board, "folder": folder, "teacher_page": folder + "teacher.html",
     "missions": [{"id": i, "title": tt.replace("\\'", "'"), "page": "index.html#ch-%d" % (k + 1), "ready": True, "blurb": "Badge: " + b.replace("\\'", "'"), "worksheet": "cases.html", "video": None, "studio_project": None} for k, (i, tt, b) in enumerate(chs)]}
ys = [y for y in c['years'] if y['year'] == int(year)]
if not ys: c['years'].append({"year": int(year), "terms": []}); ys = [c['years'][-1]]
ys[0]['terms'] = sorted([x for x in ys[0]['terms'] if x['term'] != int(term)] + [t], key=lambda x: x['term'])
c['years'].sort(key=lambda y: y['year'])
json.dump(c, open(p, 'w', encoding='utf-8'), indent=1, ensure_ascii=False); open(p, 'a').write('\n')
p = f'{repo}/site/v3/home/bench-map.json'; s = open(p, encoding='utf-8').read()
if f'"{unit}"' not in s:
    i = s.rindex(']'); s = s[:i + 1] + ',\n  "' + unit + '": [' + ', '.join('"' + x + '"' for x in parts) + ']' + s[i + 1:]
    open(p, 'w', encoding='utf-8').write(s); json.loads(s)
print('added', unit, folder)
