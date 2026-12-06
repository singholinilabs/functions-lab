#!/usr/bin/env python3
"""Makes site/robots.txt, site/sitemap.xml and site/llms.txt. Run: python3 tools/seo-build/build_seo.py [--check]
BASE is where the site is served today. When a custom domain at the host root is set up, change BASE and PREFIXES.
(c) 2026 Parminder Singh. All rights reserved."""
import json, pathlib, subprocess, sys, datetime
root = pathlib.Path(__file__).resolve().parents[2]
BASE = 'https://singholinilabs.github.io/functions-lab/'
PREFIXES = ['/functions-lab/', '/']        # robots.txt is only read at a host root, so list both forms
PRIVATE = ['teach/', 'school/', 'owner/', 'me/', 'v3/home/', 'v3/bench/', 'v3/labs/', 'v3/teach/']   # teacher, admin, owner, student screens
cur = json.load(open(root / 'site/learn/curriculum.json', encoding='utf-8'))

pages = ['index.html', 'learn/index.html', 'kits/index.html']
for y in cur['years']:
    for t in y['terms']:
        pages.append('learn/' + t['folder'] + 'index.html')
pages = [p for p in pages if (root / 'site' / p).exists()]

def lastmod(p):
    try:
        d = subprocess.run(['git', 'log', '-1', '--format=%cs', '--', 'site/' + p], cwd=root, capture_output=True, text=True).stdout.strip()
    except Exception:
        d = ''
    return d or datetime.date.today().isoformat()

def url(p):
    return BASE + ('' if p == 'index.html' else p[:-len('index.html')] if p.endswith('/index.html') else p)

dis = ''.join('Disallow: %s%s\n' % (pre, d) for d in PRIVATE for pre in PREFIXES)
def grp(name, allow):
    return 'User-agent: %s\n%s%s\n' % (name, 'Allow: /\n' if allow else '', dis if allow else 'Disallow: /\n')
robots = ('# Singholini Labs / Function Machines Studio. Bot names checked against each owner\'s docs on 2026-12-05.\n'
 '# Note: crawlers read robots.txt only at the root of a host. While the site lives under /functions-lab/ on github.io,\n'
 '# the noindex tags on private pages are what really keep them out of search. Move this file to the host root with a custom domain.\n\n'
 '# Not allowed: AI training crawlers.\n' + ''.join(grp(n, False) for n in ['GPTBot', 'ClaudeBot', 'Google-Extended', 'CCBot']) +
 '# Allowed on public pages: search crawlers.\n' + ''.join(grp(n, True) for n in ['Googlebot', 'bingbot', 'OAI-SearchBot', 'PerplexityBot']) +
 '# Everyone else: public pages only.\nUser-agent: *\n' + dis + '\nSitemap: ' + BASE + 'sitemap.xml\n')

sitemap = ('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
 ''.join('<url><loc>%s</loc><lastmod>%s</lastmod></url>\n' % (url(p), lastmod(p)) for p in pages) + '</urlset>\n')

terms = [(y['year'], t) for y in cur['years'] for t in y['terms']]
llms = ('# Function Machines Studio\n\n'
 '> A free browser app and course for learning electronics and Arduino with your hands in front of a webcam. Made by Singholini Labs for New Zealand Years 7 to 13.\n\n'
 'Student, teacher, school and owner screens need a sign-in and are not for indexing. Only the pages below are public.\n\n'
 '## Start here\n'
 '- [Which kit to buy and not to buy](%skits/): the Arduino Uno kit for Year 9, the ESP32 board for Year 10, the Pico 2 W for Year 11, with NZ prices and dates seen\n'
 '- [Learn: the course](%slearn/): every Year 9 and Year 10 term and lesson\n'
 '- [Course list as data](%slearn/curriculum.json): one JSON list of every unit\n\n'
 '## Terms\n' % (BASE, BASE, BASE) +
 ''.join('- [Year %s term %s: %s](%slearn/%s)\n' % (y, t['term'], t['title'], BASE, t['folder']) for y, t in terms) +
 '\n## Notes\n- AI training crawlers are not allowed (see robots.txt).\n- (c) 2026 Parminder Singh. All rights reserved.\n')

out = {'robots.txt': robots, 'sitemap.xml': sitemap, 'llms.txt': llms}
bad = False
for n, t in out.items():
    f = root / 'site' / n
    if '--check' in sys.argv:
        # 6 Dec review M33: lastmod dates come from git history, which a shallow clone or a new day changes, so the
        # check compares everything except the dates (the pages listed, their order and every other line).
        import re
        nodate = lambda x: re.sub(r'<lastmod>[^<]*</lastmod>', '<lastmod/>', x)
        if not f.exists() or nodate(f.read_text(encoding='utf-8')) != nodate(t): bad = True; print('STALE', n)
    else:
        f.write_text(t, encoding='utf-8'); print('wrote', n, len(t))
sys.exit(1 if bad else 0)
