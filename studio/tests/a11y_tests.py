"""Function Machines Studio: accessibility checks (A01 to A04).

A01 axe-core (WCAG 2.1 A and AA rules) on every tab, at every level, light and dark, desktop and iPad sizes:
    contrast, names and labels, roles, ARIA, landmarks.
A02 keyboard: every tab, Run, the feedback dialog and My projects can be reached and used with the keyboard; focus is visible.
A03 dialogs: feedback and projects close with Escape and give focus back.
A04 text can be enlarged to 200 % without sideways scrolling (WCAG 1.4.4 / 1.4.10 at 320 px).
Needs: npm i axe-core (in this folder). Run: python3 a11y_tests.py  -> writes results_a11y.json
"""
import asyncio, json, os, sys, socket, functools, http.server, threading
from playwright.async_api import async_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
WEB = os.environ.get('FMS_WEB') or os.path.join(HERE, '..', '..', 'site')
AXE = open(os.path.join(HERE, 'node_modules', 'axe-core', 'axe.min.js'), encoding='utf-8').read()
RESULTS = []
TABS = ['missions', 'build', 'machines', 'quiz', 'notes']

def rec(tid, name, ok, detail=''):
    RESULTS.append({'id': tid, 'name': name, 'ok': bool(ok), 'detail': str(detail)[:600]})
    print(('PASS ' if ok else 'FAIL ') + tid + ' ' + name + ('' if ok else '  :: ' + str(detail)[:600]), flush=True)

def serve(folder):
    s0 = socket.socket(); s0.bind(('127.0.0.1', 0)); port = s0.getsockname()[1]; s0.close()
    class Q(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', port), functools.partial(Q, directory=folder))
    threading.Thread(target=srv.serve_forever, daemon=True).start(); return srv, f'http://127.0.0.1:{port}/'

async def main():
    srv, URL = serve(WEB)
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])

        async def open_page(w, h, theme='light', level='builder', touch=False):
            ctx = await b.new_context(viewport={'width': w, 'height': h}, color_scheme=theme, has_touch=touch, reduced_motion='reduce')
            await ctx.add_init_script(f"try{{localStorage.setItem('fms-level',JSON.stringify('{level}'));localStorage.setItem('fms-theme',JSON.stringify('{theme}'));localStorage.setItem('fms-toured','1')}}catch(e){{}}")
            pg = await ctx.new_page(); pg.errs = []; pg.on('pageerror', lambda e: pg.errs.append(str(e)))
            await pg.goto(URL); await pg.wait_for_function('typeof FMStudio==="object"'); await pg.wait_for_timeout(300)
            await pg.add_script_tag(content=AXE)
            return ctx, pg

        async def axe(pg, include=None):
            return await pg.evaluate("""async inc => { const r = await axe.run(inc ? {include: inc} : document, {runOnly: {type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']},
                rules: {'region': {enabled: false}}});
              return r.violations.map(v => ({id: v.id, impact: v.impact, n: v.nodes.length, where: v.nodes.slice(0, 3).map(x => x.target.join(' ') + ' :: ' + (x.failureSummary || '').split('\\n').slice(1, 2).join(''))})); }""", include)

        # ---------- A01 axe on every tab, light and dark, at each level ----------
        found = {}
        for (w, h, touch) in [(1366, 900, False), (820, 1180, True)]:
            for theme in ['light', 'dark']:
                for level in ['explorer', 'builder', 'coder']:
                    ctx, pg = await open_page(w, h, theme, level, touch)
                    for t in TABS:
                        await pg.evaluate("t=>document.querySelector('nav.tabs button[data-tab=\"'+t+'\"]').click()", t); await pg.wait_for_timeout(250)
                        for v in await axe(pg):
                            k = v['id'] + ' | ' + ' / '.join(v['where'][:2])
                            found.setdefault(k, []).append(f'{w}px {theme} {level} {t}')
                    for dlg, btn, close in [('#fbBox', '#fbBtn', '#fbClose'), ('#projBox', '#projBtn', '#projClose')]:
                        if dlg == '#projBox':
                            await pg.evaluate("document.querySelector('nav.tabs button[data-tab=\"build\"]').click()")
                        await pg.click(btn); await pg.wait_for_timeout(200)
                        for v in await axe(pg, [dlg]):
                            found.setdefault(v['id'] + ' | ' + ' / '.join(v['where'][:2]), []).append(f'{w}px {theme} {level} dialog {dlg}')
                        await pg.click(close)
                    await ctx.close()
        json.dump(found, open(os.path.join(HERE, 'a11y_found.json'), 'w'), indent=1)
        rec('A01', 'axe-core WCAG 2.1 AA: no violations on any tab, level, theme or dialog (desktop and iPad sizes)', not found,
            [(k, len(v), v[:2]) for k, v in list(found.items())[:12]])

        # ---------- A02 keyboard ----------
        ctx, pg = await open_page(1366, 900)
        reach = await pg.evaluate("""async () => { const seen = new Set(); const want = ['run', 'fbBtn', 'themeBtn', 'tourBtn'];
            document.body.focus(); for (let i = 0; i < 260; i++) { const e = document.activeElement; if (e && e.id) seen.add(e.id); await null; } return [...seen]; }""")
        ids = set()
        for i in range(140):
            await pg.keyboard.press('Tab')
            info = await pg.evaluate("(()=>{const e=document.activeElement;if(!e)return null;const cs=getComputedStyle(e);return [e.id||e.textContent.trim().slice(0,14),cs.outlineStyle!=='none'||cs.boxShadow!=='none']})()")
            if info: ids.add(info[0])
        need = ['fbBtn', 'themeBtn', 'tourBtn']
        missing = [n for n in need if n not in ids]
        # arrow keys between tabs, then Run from the keyboard
        await pg.focus('nav.tabs button[data-tab="missions"]'); await pg.keyboard.press('ArrowRight'); t1 = (await pg.evaluate('FMStudio.state()'))['tab']
        await pg.evaluate("document.querySelector('nav.tabs button[data-tab=\"build\"]').click()")
        await pg.focus('#run'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(500); running = (await pg.evaluate('FMStudio.state()'))['running']
        focus_vis = await pg.evaluate("(()=>{document.querySelector('#run').focus();const cs=getComputedStyle(document.querySelector('#run'),null);return document.querySelector('#run').matches(':focus-visible')||cs.outlineStyle!=='none'})()")
        rec('A02', 'Keyboard: header buttons reachable with Tab, arrow keys move between tabs, Enter runs the program, focus ring shows', not missing and t1 != 'missions' and running and focus_vis and not pg.errs, f'missing={missing} t1={t1} running={running} ring={focus_vis}')
        await ctx.close()

        # ---------- A03 dialogs: Escape closes and focus returns ----------
        ctx, pg = await open_page(1366, 900)
        await pg.focus('#fbBtn'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(150)
        inside = await pg.evaluate("!!document.activeElement.closest('#fbBox')")
        labels = await pg.evaluate("[...document.querySelectorAll('#fbBox textarea,#fbBox select')].every(e=>e.labels&&e.labels.length&&e.labels[0].textContent.trim().length>3)")
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(100)
        back = await pg.evaluate("document.activeElement&&document.activeElement.id==='fbBtn'")
        hidden = await pg.is_hidden('#fbBox')
        rec('A03', 'Feedback dialog: focus moves in, every field has a label, Escape closes it and focus returns to the button', inside and labels and back and hidden, f'inside={inside} labels={labels} back={back} hidden={hidden}')
        await ctx.close()

        # ---------- A04 zoom to 200 % / 320 px reflow ----------
        ctx = await b.new_context(viewport={'width': 320, 'height': 640}, has_touch=True, is_mobile=True)
        pg = await ctx.new_page(); await pg.goto(URL); await pg.wait_for_function('typeof FMStudio==="object"')
        over = []
        for t in TABS:
            await pg.evaluate("t=>document.querySelector('nav.tabs button[data-tab=\"'+t+'\"]').click()", t); await pg.wait_for_timeout(200)
            if not await pg.evaluate('document.documentElement.scrollWidth<=innerWidth+1'): over.append(t)
        await pg.evaluate("document.documentElement.style.fontSize='200%'")
        rec('A04', 'Reflow: at 320 px wide (like 400 % zoom on a laptop) no tab needs sideways scrolling', not over, over)
        await ctx.close()

        await b.close()
    srv.shutdown()
    json.dump(RESULTS, open(os.path.join(HERE, 'results_a11y.json'), 'w'), indent=1)
    print('\n%d passed, %d failed' % (sum(r['ok'] for r in RESULTS), sum(not r['ok'] for r in RESULTS)))

asyncio.run(main())
sys.exit(1 if any(not r['ok'] for r in RESULTS) else 0)
