#!/usr/bin/env python3
"""Builds site/kits/index.html from site/kits/kits.json and site/kits/suppliers.json (text-first, no script).
Run: python3 tools/kits-build/build_kits.py   (add --check to fail when index.html is out of date)
(c) 2026 Parminder Singh. All rights reserved."""
import html, json, sys, pathlib
root = pathlib.Path(__file__).resolve().parents[2]
K = json.load(open(root / 'site/kits/kits.json', encoding='utf-8'))
S = json.load(open(root / 'site/kits/suppliers.json', encoding='utf-8'))['suppliers']
e = html.escape
aff_on = any(s['affiliate_url'] for s in S)
URL = 'https://singholinilabs.github.io/functions-lab/kits/'

def link(price):
    u = price['url']
    if not u: return ''
    sup = next((s for s in S if s['domain'] in u), None)
    if sup and sup['affiliate_url']:
        return ' <a href="%s" rel="sponsored noopener">%s (affiliate link)</a>' % (e(sup['affiliate_url']), e(price['shop']))
    return ' <a href="%s" rel="noopener">Shop page</a>' % e(u)

disc = ('Some links below are affiliate links, marked "affiliate link". If you buy through one, Singholini Labs may earn a small commission at no extra cost to you.'
        if aff_on else 'No link on this page is an affiliate link right now. If that changes, links will be marked and this note will say so before them.')

def kit_html(k):
    h = ['<section id="%s" aria-labelledby="h-%s"><h2 id="h-%s">%s</h2>' % (k['id'], k['id'], k['id'], e(k['title'])),
         '<p><strong>Board:</strong> %s</p><p><strong>What to buy:</strong> %s</p><p>%s</p>' % (e(k['board']), e(k['buy']), e(k['why'])),
         '<h3>NZ prices (seen %s)</h3><ul>' % e(K['checked'])]
    for p in k['prices']:
        h.append('<li><strong>%s:</strong> %s. Seen %s.%s</li>' % (e(p['shop']), e(p['text']), e(p['seen']), link(p)))
    h.append('</ul><h3>What not to buy</h3><ul>' + ''.join('<li>%s</li>' % e(x) for x in k['not_buy']) + '</ul>')
    h.append('<h3>Watch out</h3><ul>' + ''.join('<li>%s</li>' % e(x) for x in k['warnings']) + '</ul>')
    if k['parts']:
        h.append('<h3>Parts the labs use</h3><table><caption>Parts used in the %s labs. "In the K000007 box" is how many the official Year 9 kit has.</caption><thead><tr><th scope="col">Part</th><th scope="col">In the K000007 box</th><th scope="col">Terms</th></tr></thead><tbody>' % e(k['year']))
        for p in k['parts']:
            h.append('<tr><th scope="row">%s</th><td>%s</td><td>%s</td></tr>' % (e(p['name']), p['in_k000007'] or 'not in the box', e(', '.join(t.upper() for t in p['terms']))))
        h.append('</tbody></table>')
    h.append('</section>')
    return ''.join(h)

ld = {"@context": "https://schema.org", "@graph": [
    {"@type": "WebPage", "name": "Which kit to buy and which not to buy", "url": URL, "dateModified": K['checked'],
     "description": "A plain guide for parents and teachers to the kits and boards used in Years 9 to 11 of the Function Machines Studio course."},
    {"@type": "ItemList", "name": "Kits and boards by year", "itemListElement": [
        {"@type": "ListItem", "position": i + 1, "name": k['title'], "url": URL + '#' + k['id']} for i, k in enumerate(K['kits'])]},
    {"@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q['q'], "acceptedAnswer": {"@type": "Answer", "text": q['a']}} for q in K['faq']]}]}

page = '''<!DOCTYPE html>
<html lang="en-NZ"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Which kit to buy and which not to buy | Function Machines Studio</title>
<meta name="description" content="A plain guide for parents and teachers: the Arduino Uno kit for Year 9, the ESP32 board for Year 10 and the Pico 2 W for Year 11, with NZ prices and what not to buy.">
<link rel="canonical" href="%(url)s">
<script type="application/ld+json">%(ld)s</script>
<style>
body{margin:0;font:17px/1.6 system-ui,sans-serif;color:#16202a;background:#f7f8fa}
main{max-width:820px;margin:0 auto;padding:20px 16px 48px}
h1{font-size:2rem;line-height:1.15;margin:.4em 0}h2{font-size:1.45rem;margin:1.8em 0 .3em;border-top:3px solid #16202a;padding-top:.6em}h3{font-size:1.05rem;margin:1.1em 0 .2em}
a{color:#1b5a8f}a:focus-visible{outline:3px solid #f2c14e;outline-offset:2px}
.note{background:#fff;border:2px solid #16202a;border-radius:12px;padding:10px 14px;margin:14px 0}
table{border-collapse:collapse;width:100%%;font-size:.95rem;background:#fff}caption{text-align:left;padding:6px 0;color:#445}th,td{border:1px solid #c9d1d9;padding:6px 8px;text-align:left}thead th{background:#16202a;color:#fff}
.foot{margin-top:32px;font-size:.85rem;color:#56636f}
</style></head><body><main>
<p><a href="../learn/">Back to the lessons</a></p>
<h1>Which kit to buy and which not to buy</h1>
<p>For parents and teachers. One kit or board for each year of the course. Prices are what we saw on %(checked)s; shops change them, so check the shop page.</p>
<p class="note"><strong>Disclosure.</strong> %(disc)s Student screens never contain shop links.</p>
<nav aria-label="Years"><ul>%(nav)s</ul></nav>
%(kits)s
<h2 id="faq">Questions</h2>
%(faq)s
<p class="foot">Last checked %(checked)s. Parts models and sizes are on the lab pages. &copy; 2026 Parminder Singh. All rights reserved.</p>
</main></body></html>
''' % dict(url=URL, ld=json.dumps(ld, ensure_ascii=False), checked=e(K['checked']), disc=e(disc),
           nav=''.join('<li><a href="#%s">%s</a></li>' % (k['id'], e(k['title'])) for k in K['kits']),
           kits=''.join(kit_html(k) for k in K['kits']),
           faq=''.join('<h3>%s</h3><p>%s</p>' % (e(q['q']), e(q['a'])) for q in K['faq']))
out = root / 'site/kits/index.html'
if '--check' in sys.argv:
    sys.exit(0 if out.exists() and out.read_text(encoding='utf-8') == page else 1)
out.write_text(page, encoding='utf-8'); print('wrote', out, len(page), 'bytes')
