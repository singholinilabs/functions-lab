"""Sets a Content-Security-Policy on the portal pages (site/teach, site/school, site/owner) from the sha256 hash of
each page's one inline script, so only that exact script can run. Run after editing a portal page:
  python3 tools/build/portal-csp.py           update the pages
  python3 tools/build/portal-csp.py --check   fail if a page's CSP does not match its script (used by tests)
GitHub Pages cannot send headers, so the policy is a <meta> tag (frame-ancestors is not possible in a meta tag;
the pages refuse to run inside a frame instead)."""
import base64, hashlib, pathlib, re, sys
ROOT = pathlib.Path(__file__).resolve().parents[2]
API_HOSTS = 'https://function-machines-api-v2-staging.singholini-labs.workers.dev http://127.0.0.1:8799 http://localhost:8799'
bad = 0
for name in ('teach', 'school', 'owner'):
    p = ROOT / 'site' / name / 'index.html'; html = p.read_text(encoding='utf-8')
    scripts = re.findall(r'<script>(.*?)</script>', html, re.S)
    if len(scripts) != 1: sys.exit(f'{p}: expected exactly one inline script, found {len(scripts)}')
    h = base64.b64encode(hashlib.sha256(scripts[0].encode('utf-8')).digest()).decode()
    policy = (f"default-src 'none'; script-src 'sha256-{h}'; style-src 'unsafe-inline'; img-src 'self' data:; connect-src 'self' {API_HOSTS}; "
              "base-uri 'none'; form-action 'none'; object-src 'none'")
    tag = f'<meta http-equiv="Content-Security-Policy" content="{policy}">'
    old = re.search(r'<meta http-equiv="Content-Security-Policy" content="[^"]*">', html)
    if '--check' in sys.argv:
        if not old or old.group(0) != tag: print('out of date:', p.relative_to(ROOT)); bad += 1
        continue
    html = html.replace(old.group(0), tag) if old else html.replace('<meta name="robots"', tag + '\n<meta name="robots"', 1)
    p.write_text(html, encoding='utf-8'); print('csp set:', p.relative_to(ROOT))
sys.exit(1 if bad else 0)
