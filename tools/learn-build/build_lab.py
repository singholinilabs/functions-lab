"""Builds each Story Lab term into single, self-contained HTML files (no internet needed).
  python3 tools/learn-build/build_lab.py            build every term in tools/learn-build/terms/
For each term file terms/<id>.js (window.TERM) and its key file terms/<id>.teacher.js (window.TEACHER) it writes
site/learn/<TERM folder>/index.html (the lab), cases.html (printable case files) and teacher.html (fault keys).
The learner files never contain the teacher keys."""
import base64, hashlib, json, pathlib, re, sys
# Content-Security-Policy (security pass, 5 Dec 2026): only these exact inline scripts may run (sha256 hashes), styles
# inline, pictures from the page itself, and network calls only to the class server (and the local test server).
API_HOSTS = 'https://function-machines-api-v2-staging.singholini-labs.workers.dev http://127.0.0.1:8799 http://localhost:8799'
def csp(scripts):
    hs = ' '.join("'sha256-" + base64.b64encode(hashlib.sha256(('\n' + s + '\n').encode('utf-8')).digest()).decode() + "'" for s in scripts)
    return ("default-src 'none'; script-src " + hs + "; style-src 'unsafe-inline'; img-src 'self' data: blob:; connect-src " + API_HOSTS
            + "; base-uri 'none'; form-action 'none'; object-src 'none'")
HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent.parent
css = (HERE / 'engine.css').read_text(encoding='utf-8')
engine = (HERE / 'engine.js').read_text(encoding='utf-8')
printer = (HERE / 'print.js').read_text(encoding='utf-8')
kit = (HERE / 'kit.js').read_text(encoding='utf-8')   # LabKit helpers, only for terms whose META says "kit": true

BASE = 'https://singholinilabs.github.io/functions-lab/'
def course_ld(meta):
    """4.42 kit and course pages: a schema.org Course description for search engines (data only: never run, so CSP is not involved)."""
    m = re.search(r'Year (\d+) Term (\d+)', meta['title'])
    ld = {'@context': 'https://schema.org', '@type': 'Course', 'name': meta['title'], 'description': meta['description'],
          'url': BASE + 'learn/' + meta['folder'], 'inLanguage': 'en-NZ', 'isAccessibleForFree': True,
          'educationalLevel': ('Year ' + m.group(1)) if m else 'Secondary school',
          'provider': {'@type': 'Organization', 'name': 'Singholini Labs', 'url': BASE},
          'hasCourseInstance': {'@type': 'CourseInstance', 'courseMode': 'online', 'courseWorkload': 'PT10H'}}
    return '<script type="application/ld+json">' + json.dumps(ld, ensure_ascii=False).replace('</', '<\\/') + '</script>'

def page(title, theme, scripts, desc, head=''):
    for s in scripts:
        if '</script' in s.lower():
            raise SystemExit('a script contains </script')
    vars_ = ';'.join(f'--{k}:{v}' for k, v in theme.items())
    return ('<!DOCTYPE html>\n<html lang="en-NZ"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
            f'<meta http-equiv="Content-Security-Policy" content="{csp(scripts)}"><title>{title}</title><link rel="icon" href="../../icons/icon-192.png"><meta name="description" content="{desc}">'
            f'{head}<style>:root{{{vars_}}}\n{css}</style></head><body><noscript>This lab needs JavaScript switched on.</noscript>'
            + ''.join(f'<script>\n{s}\n</script>' for s in scripts) + '</body></html>\n')

built = 0
for f in sorted((HERE / 'terms').glob('*.js')):
    if f.name.endswith('.teacher.js'):
        continue
    term = f.read_text(encoding='utf-8')
    key = f.with_name(f.stem + '.teacher.js').read_text(encoding='utf-8')
    meta = json.loads(re.search(r'/\*META(.*?)META\*/', term, re.S).group(1))
    out = ROOT / 'site' / 'learn' / meta['folder']
    out.mkdir(parents=True, exist_ok=True)
    t, d = meta['title'], meta['description']
    pre = [kit] if meta.get('kit') else []
    (out / 'index.html').write_text(page(t + ' | Function Machines', meta['theme'], pre + [term, engine], d, course_ld(meta)), encoding='utf-8')
    (out / 'cases.html').write_text(page('Case files: ' + t, meta['theme'], pre + [term, 'window.PRINT_MODE="cases";', printer], d), encoding='utf-8')
    (out / 'teacher.html').write_text(page('Teacher keys: ' + t, meta['theme'], pre + [term, key, 'window.PRINT_MODE="teacher";', printer], d).replace('<head>', '<head><meta name="robots" content="noindex">'), encoding='utf-8')
    for name in ('index.html', 'cases.html'):
        if 'window.TEACHER =' in (out / name).read_text(encoding='utf-8'):
            raise SystemExit(f'{name} for {f.stem} contains teacher keys')
    built += 1
    print('built', meta['folder'])
print(built, 'term(s)')
# 6 Dec idea 4: plain-text Predict questions for the teacher portal ("ideas your class believes")
import subprocess
r = subprocess.run(['node', str(HERE / 'predicts.mjs')], cwd=ROOT, capture_output=True, text=True)
print(r.stdout.strip() or r.stderr.strip()[-300:])
if r.returncode:
    raise SystemExit('predicts.mjs failed')
