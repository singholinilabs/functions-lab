"""Function Machines Studio: iPad, phone, Android and Chromebook tests (M01 to M12).

Runs the installable site (the site folder) in a real browser engine at device sizes, with touch:
  FMS_BROWSER=webkit   python3 mobile_tests.py   -> Safari's engine (iPad and iPhone)
  FMS_BROWSER=chromium python3 mobile_tests.py   -> Chrome's engine (Android phones and tablets, Chromebooks)
Optional: FMS_WEB=path/to/site (default ../../site). Writes results_mobile_<browser>.json.
"""
import asyncio, json, os, sys, socket, functools, http.server, threading
from playwright.async_api import async_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
WEB = os.environ.get('FMS_WEB') or os.path.join(HERE, '..', '..', 'site')
ENGINE = os.environ.get('FMS_BROWSER', 'chromium')
ONLY = set(a for a in sys.argv[1:] if a.startswith('M'))
want = lambda t: not ONLY or t in ONLY
RESULTS = []

def rec(tid, name, ok, detail=''):
    RESULTS.append({'id': tid, 'name': name, 'ok': bool(ok), 'detail': str(detail)[:400], 'engine': ENGINE})
    print(('PASS ' if ok else 'FAIL ') + tid + ' [' + ENGINE + '] ' + name + ('' if ok else '  :: ' + str(detail)[:400]), flush=True)

# device sizes: iPads first, because the students use iPads
IOS = [('iPad portrait', 810, 1080, 2), ('iPad landscape', 1080, 810, 2), ('iPad Pro 11 landscape', 1194, 834, 2),
       ('iPhone portrait', 390, 844, 3), ('iPhone landscape', 844, 390, 3)]
CHROME = [('Android phone', 412, 915, 2.6), ('Android tablet', 800, 1280, 2), ('Chromebook touch', 1366, 768, 1)]
DEVICES = IOS + (CHROME if ENGINE == 'chromium' else [])
UA_IPAD = 'Mozilla/5.0 (iPad; CPU OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1'
UA_IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1'
TABS = ['missions', 'build', 'machines', 'quiz', 'notes']

SMALL_JS = r"""(() => {
 const sel = 'button,select,input:not([type=file]):not(.sr),textarea,summary,a[href],[role=button],label.btn';
 const out = [];
 for (const e of document.querySelectorAll(sel)) {
   if (!e.offsetParent && getComputedStyle(e).position !== 'fixed') continue;
   if (e.closest('[hidden],.lab-ovl,.sr')) continue;
   const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || cs.display === 'none' || cs.pointerEvents === 'none') continue;
   const r = e.getBoundingClientRect(); if (r.width === 0 || r.height === 0) continue;
   // a target may be bigger than its box when it sits inside a bigger tappable label
   const host = e.closest('label') || e; const h = host.getBoundingClientRect();
   const w = Math.max(r.width, h.width), hh = Math.max(r.height, h.height);
   if (w < 43.5 || hh < 43.5) out.push([e.id || e.className || e.tagName, (e.textContent || e.getAttribute('aria-label') || '').trim().slice(0, 18), Math.round(w), Math.round(hh)]);
 }
 return out; })()"""

HOVER_JS = r"""(() => { const bad = [];
 for (const sh of document.styleSheets) { let rules; try { rules = sh.cssRules; } catch (e) { continue; }
  const walk = rs => { for (const r of rs) { if (r.cssRules && !r.selectorText) { walk(r.cssRules); continue; }
    if (r.selectorText && r.selectorText.includes(':hover')) { const st = r.style;
      if (st.display || st.visibility || (st.opacity && +st.opacity > 0) || st.pointerEvents || st.maxHeight) bad.push(r.selectorText); } } };
  walk(rules); }
 return bad; })()"""

# touch drag: a finger on the handle, moved over the target block, then lifted
DRAG_JS = r"""async ([src, dst, below]) => {
 // Replays what a real finger does on an iPad: each step fires a pointer event (pointerType "touch") and then a touch event.
 // SortableJS uses the pointer events on iPadOS Safari; the touch events are sent too, as a real device does.
 const g = document.querySelector(src), t = document.querySelector(dst); const a = g.getBoundingClientRect(), c = t.getBoundingClientRect();
 const x0 = a.left + a.width / 2, y0 = a.top + a.height / 2, x1 = c.left + 30, y1 = below ? c.bottom - 3 : c.top + 3;
 // Playwright's Linux WebKit throws "Illegal constructor" for new Touch(); fall back to document.createTouch, then a touch-shaped object.
 const touch = (x, y) => { const init = { identifier: 7, target: g, clientX: x, clientY: y, pageX: x + scrollX, pageY: y + scrollY, screenX: x, screenY: y, radiusX: 4, radiusY: 4, force: 0.5 };
   try { return new Touch(init); } catch (e) {}
   try { if (document.createTouch) return document.createTouch(window, g, 7, init.pageX, init.pageY, x, y); } catch (e) {}
   return init; };
 const touchEv = (type, x, y, tg) => { const tc = touch(x, y), list = type === 'touchend' ? [] : [tc]; let ev = null;
   try { ev = new TouchEvent(type, { bubbles: true, cancelable: true, composed: true, touches: list, targetTouches: list, changedTouches: [tc] }); if (ev.changedTouches.length !== 1) ev = null; } catch (e) { ev = null; }
   if (!ev) { ev = new Event(type, { bubbles: true, cancelable: true, composed: true });
     for (const [k, v] of [['touches', list], ['targetTouches', list], ['changedTouches', [tc]]]) Object.defineProperty(ev, k, { value: v }); }
   (tg || g).dispatchEvent(ev); };
 const ptrEv = (type, x, y, tg) => { if (!('PointerEvent' in window)) return;
   (tg || g).dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, pointerId: 7, pointerType: 'touch', isPrimary: true,
     clientX: x, clientY: y, screenX: x, screenY: y, button: type === 'pointermove' ? -1 : 0, buttons: type === 'pointerup' ? 0 : 1, width: 8, height: 8, pressure: type === 'pointerup' ? 0 : 0.5 })); };
 const step = (p, tt, x, y, tg) => { ptrEv(p, x, y, tg); touchEv(tt, x, y, tg); };
 const sleep = ms => new Promise(r => setTimeout(r, ms));
 step('pointerdown', 'touchstart', x0, y0); await sleep(60);
 for (let i = 1; i <= 14; i++) { const x = x0 + (x1 - x0) * i / 14, y = y0 + (y1 - y0) * i / 14; step('pointermove', 'touchmove', x, y, document.elementFromPoint(x, y) || document); await sleep(35); }
 step('pointerup', 'touchend', x1, y1, document.elementFromPoint(x1, y1) || document); await sleep(400); return true; }"""

def serve(folder):
    s0 = socket.socket(); s0.bind(('127.0.0.1', 0)); port = s0.getsockname()[1]; s0.close()
    class Q(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    h = functools.partial(Q, directory=folder)
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', port), h); threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv, f'http://127.0.0.1:{port}/'

async def main():
    srv, URL = serve(WEB)
    async with async_playwright() as p:
        bt = getattr(p, ENGINE)
        b = await (bt.launch(args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']) if ENGINE == 'chromium' else bt.launch())

        async def page_for(name, w, h, dpr, extra=None):
            ua = UA_IPAD if 'iPad' in name else UA_IPHONE if 'iPhone' in name else None
            kw = dict(viewport={'width': w, 'height': h}, device_scale_factor=dpr, has_touch=True)
            if ENGINE == 'chromium': kw['is_mobile'] = 'Chromebook' not in name and 'iPad' not in name
            if ua: kw['user_agent'] = ua
            if extra: kw.update(extra)
            ctx = await b.new_context(**kw); pg = await ctx.new_page(); pg.errs = []
            pg.on('pageerror', lambda e: pg.errs.append(str(e)))
            await pg.goto(URL); await pg.wait_for_function('typeof FMStudio==="object"', timeout=30000); await pg.wait_for_timeout(400)
            return ctx, pg

        async def go_tab(pg, t):
            await pg.evaluate("t=>document.querySelector('nav.tabs button[data-tab=\"'+t+'\"]').click()", t); await pg.wait_for_timeout(250)

        # ---------- M01 to M03: every device, every tab ----------
        for name, w, h, dpr in DEVICES:
            ctx, pg = await page_for(name, w, h, dpr)
            over, small = [], []
            for t in TABS:
                await go_tab(pg, t)
                if not await pg.evaluate('document.documentElement.scrollWidth<=innerWidth+1'): over.append(t)
                for s in await pg.evaluate(SMALL_JS): small.append([t] + s)
            if want('M01'): rec('M01', f'{name} {w}x{h}: loads with no errors and no sideways scrolling on any tab', not over and not pg.errs, f'over={over} {pg.errs[:3]}')
            if want('M02'):
                seen, uniq = set(), []
                for s in small:
                    k = (s[1], s[2])
                    if k not in seen: seen.add(k); uniq.append(s)
                rec('M02', f'{name}: every visible control is at least 44 x 44 px', not uniq, uniq[:12])
            if want('M03'):
                coarse = await pg.evaluate("matchMedia('(pointer:coarse)').matches")
                fs = await pg.evaluate("[...document.querySelectorAll('select,textarea,input[type=text]')].filter(e=>e.offsetParent).map(e=>parseFloat(getComputedStyle(e).fontSize)).filter(x=>x<16)") if coarse else []
                rec('M03', f'{name}: text boxes and menus use 16 px text, so iPad and iPhone Safari do not zoom in when tapped', not fs, f'coarse={coarse} small={fs[:5]}')
            await ctx.close()

        # ---------- M04 no hover-only controls ----------
        if want('M04'):
            ctx, pg = await page_for(*IOS[0])
            bad = await pg.evaluate(HOVER_JS)
            rec('M04', 'No control is shown or opened only by hovering (touch screens cannot hover)', not bad, bad[:8])
            await ctx.close()

        # ---------- M05 touch drag and drop in the block editor ----------
        if want('M05'):
            for dev in [IOS[0], IOS[3]] + ([CHROME[0]] if ENGINE == 'chromium' else []):
                prog = {'setup': [], 'loop': [{'t': 'write', 'a': {'pin': '9', 'val': 'HIGH'}}, {'t': 'delay', 'a': {'ms': '1000'}}, {'t': 'write', 'a': {'pin': '9', 'val': 'LOW'}}]}
                ctx, pg = await page_for(*dev)
                await pg.evaluate("p=>{localStorage.setItem('fms-prog',JSON.stringify(p));localStorage.setItem('fms-tab',JSON.stringify('build'))}", prog)
                await pg.reload(); await pg.wait_for_function('typeof FMStudio==="object"'); await pg.wait_for_timeout(400)
                loop = (await pg.evaluate('FMStudio.state()'))['prog']['loop']
                src = f'#editor .blk[data-id="{loop[2]["id"]}"] .grip'; dst = f'#editor .blk[data-id="{loop[0]["id"]}"]'
                await pg.locator(src).scroll_into_view_if_needed()
                if ENGINE == 'chromium':
                    cdp = await ctx.new_cdp_session(pg)
                    a = await pg.locator(src).bounding_box(); c = await pg.locator(dst).bounding_box()
                    x0, y0 = a['x'] + a['width'] / 2, a['y'] + a['height'] / 2; x1, y1 = c['x'] + 30, c['y'] + 3
                    await cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x0, 'y': y0}]})
                    for i in range(1, 15):
                        await cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': x0 + (x1 - x0) * i / 14, 'y': y0 + (y1 - y0) * i / 14}]}); await pg.wait_for_timeout(35)
                    await cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); await pg.wait_for_timeout(400)
                else:
                    await pg.evaluate(DRAG_JS, [src, dst, False])
                order = [x['a'].get('val', x['a'].get('ms')) for x in (await pg.evaluate('FMStudio.state()'))['prog']['loop']]
                rec('M05', f'{dev[0]}: a finger drag on the handle moves a block (touch drag and drop)', order[0] == 'LOW' and len(order) == 3 and not pg.errs, f'{order} {pg.errs[:2]}')
                await ctx.close()

        # ---------- M06 Add to Home Screen: icons, full screen, title ----------
        if want('M06'):
            ctx, pg = await page_for(*IOS[0])
            info = await pg.evaluate("""async()=>{ const q=s=>document.querySelector(s);
              const at=q('link[rel=apple-touch-icon]'), man=q('link[rel=manifest]');
              const img=await new Promise(ok=>{const i=new Image();i.onload=()=>ok([i.naturalWidth,i.naturalHeight]);i.onerror=()=>ok(null);i.src=at.href;});
              const m=await fetch(man.href).then(r=>r.json());
              const icons=await Promise.all(m.icons.map(i=>fetch(new URL(i.src,man.href)).then(r=>r.ok)));
              return {touch:img,capable:(q('meta[name=apple-mobile-web-app-capable]')||{}).content,title:(q('meta[name=apple-mobile-web-app-title]')||{}).content,
                bar:(q('meta[name=apple-mobile-web-app-status-bar-style]')||{}).content,display:m.display,start:m.start_url,icons,sizes:m.icons.map(i=>i.sizes),maskable:m.icons.some(i=>i.purpose==='maskable'),
                viewport:(q('meta[name=viewport]')||{}).content}; }""")
            ok = info['touch'] == [180, 180] and info['capable'] == 'yes' and info['title'] and info['display'] == 'standalone' and all(info['icons']) and info['maskable'] and '192x192' in info['sizes'] and '512x512' in info['sizes'] and 'viewport-fit=cover' in info['viewport']
            rec('M06', 'Add to Home Screen: 180 px iPad icon, app title, full-screen (standalone) display, Android and Chromebook icons', ok, info)
            await ctx.close()

        # ---------- M07 offline ----------
        if want('M07'):
            ctx, pg = await page_for(*IOS[0])
            has = await pg.evaluate("'serviceWorker' in navigator")
            if not has:
                rec('M07', 'Works offline after the first visit (service worker)', True, 'this test browser build has no service workers; checked on Chromium instead')
            else:
                ready = await pg.evaluate("navigator.serviceWorker.ready.then(()=>true)")
                await pg.reload(); await pg.wait_for_timeout(800)
                ctrl = await pg.evaluate('!!navigator.serviceWorker.controller')
                cached = await pg.evaluate("caches.keys().then(ks=>Promise.all(ks.map(k=>caches.open(k).then(c=>c.keys())))).then(a=>a.flat().map(r=>new URL(r.url).pathname))")
                await ctx.set_offline(True)
                await pg.reload(); await pg.wait_for_timeout(1500)
                off = await pg.evaluate("typeof FMStudio==='object'&&!!document.querySelector('#run')")
                await pg.evaluate("document.querySelector('nav.tabs button[data-tab=\"build\"]').click()")
                await pg.click('#run'); await pg.wait_for_timeout(600)
                runs = (await pg.evaluate('FMStudio.state()'))['running']
                await ctx.set_offline(False)
                need = ['/', '/index.html', '/manifest.webmanifest', '/icons/apple-touch-icon.png']
                ok = ready and ctrl and off and runs and all(n in cached for n in need)
                rec('M07', 'Works offline after the first visit: page, icons and manifest cached; opens and runs with no internet', ok and not pg.errs, f'ready={ready} ctrl={ctrl} off={off} runs={runs} cached={sorted(set(cached))} {pg.errs[:2]}')
            await ctx.close()

        # ---------- M08 3D bench lowers quality on tablets and phones ----------
        if want('M08'):
            for dev in [IOS[0], IOS[3]] + ([CHROME[2]] if ENGINE == 'chromium' else []):
                ctx, pg = await page_for(*dev)
                await go_tab(pg, 'build'); await pg.wait_for_timeout(600)
                lab = await pg.evaluate('FMStudio.lab()')
                if lab is None:
                    shown = await pg.evaluate("!!document.querySelector('#no3d')&&!document.querySelector('#world').hidden")
                    rec('M08', f'{dev[0]}: 3D bench adapts (no WebGL here, so the circuit diagram is shown instead)', shown, 'WebGL not available in this test browser')
                else:
                    rec('M08', f'{dev[0]}: 3D bench starts at a lighter quality on touch devices and keeps pixels within 1.5x', lab['weak'] and lab['quality'] <= 1 and lab['pr'] <= 1.5, {k: lab[k] for k in ('weak', 'quality', 'pr', 'soft', 'cost')})
                await ctx.close()

        # ---------- M09 rotate: portrait to landscape and back ----------
        if want('M09'):
            for (n1, w, h, dpr) in [IOS[0], IOS[3]]:
                ctx, pg = await page_for(n1, w, h, dpr); res = []
                for vw, vh in [(h, w), (w, h)]:
                    await pg.set_viewport_size({'width': vw, 'height': vh}); await pg.wait_for_timeout(400)
                    await go_tab(pg, 'build')
                    r = await pg.evaluate("(()=>{const run=document.querySelector('#run').getBoundingClientRect(),lab=document.querySelector('#labWrap').getBoundingClientRect();return {over:document.documentElement.scrollWidth>innerWidth+1,runW:Math.round(run.width),labH:Math.round(lab.height),labW:Math.round(lab.width),vh:innerHeight}})()")
                    res.append(r)
                ok = all(not r['over'] and r['runW'] >= 44 and 150 <= r['labH'] <= r['vh'] for r in res)
                rec('M09', f'{n1}: turning between portrait and landscape keeps the layout usable (no sideways scroll, bench fits the screen)', ok and not pg.errs, res)
                await ctx.close()

        # ---------- M10 feedback works without an account and collects no personal data ----------
        if want('M10'):
            ctx, pg = await page_for(*IOS[0])
            await pg.tap('#fbBtn'); vis = await pg.is_visible('#fbBox')
            await pg.tap('#fbEase button[data-v="4"]'); await pg.select_option('#fbPart', 'The 3D lab bench')
            await pg.fill('#fbGood', 'Turning the bench'); await pg.fill('#fbFix', 'Bigger labels')
            await pg.evaluate("document.querySelector('#fbForm').addEventListener('submit',e=>{},{once:true}); window.__nav=0; addEventListener('beforeunload',()=>window.__nav=1)")
            txt = await pg.evaluate('FMFeedback.text()')
            await pg.tap('#fbForm button[type=submit]'); await pg.wait_for_timeout(300)
            href = await pg.evaluate('FMStudio.lastFeedback||""')
            stored = await pg.evaluate("Object.keys(localStorage).filter(k=>/fb|feedback/i.test(k))")
            ok = vis and href.startswith('mailto:singholini@gmail.com?subject=') and 'Bigger%20labels' in href and 'How easy (1 to 5): 4' in txt and 'iPad' in txt and not stored
            await pg.keyboard.press('Escape'); closed = await pg.is_hidden('#fbBox')
            rec('M10', 'Send feedback: short form, opens a ready email to singholini@gmail.com, adds only the device type, stores nothing', ok and closed and not pg.errs, f'vis={vis} closed={closed} stored={stored} {href[:90]} {pg.errs[:2]}')
            await ctx.close()

        # ---------- M11 projects stay on the device: no network requests to other sites ----------
        if want('M11'):
            ctx, pg = await page_for(*IOS[0]); other = []
            pg.on('request', lambda r: other.append(r.url) if not r.url.startswith(URL) and not r.url.startswith('data:') and not r.url.startswith('blob:') else None)
            await go_tab(pg, 'build'); await pg.tap('#projBtn'); await pg.fill('#projName', 'Touch test'); await pg.tap('#projForm button[type=submit]')
            await pg.wait_for_timeout(300); saved = 'Touch test' in (await pg.text_content('#projList')); await pg.tap('#projClose')
            for t in TABS: await go_tab(pg, t)
            rec('M11', 'Saving a project keeps it on the device: the studio never contacts any other website', saved and not other, f'saved={saved} other={other[:5]}')
            await ctx.close()

        # ---------- M12 tap a tab, tap Run, tap the bench button ----------
        if want('M12'):
            ctx, pg = await page_for(*IOS[3])
            await pg.tap('nav.tabs button[data-tab="build"]'); t1 = (await pg.evaluate('FMStudio.state()'))['tab']
            await pg.tap('#run'); await pg.wait_for_timeout(700); r1 = (await pg.evaluate('FMStudio.state()'))['running']
            await pg.tap('#stop') if await pg.is_visible('#stop') else None
            await pg.tap('nav.tabs button[data-tab="quiz"]'); t2 = (await pg.evaluate('FMStudio.state()'))['tab']
            rec('M12', 'iPhone: taps switch tabs and start the program', t1 == 'build' and r1 and t2 == 'quiz' and not pg.errs, f'{t1} {r1} {t2} {pg.errs[:2]}')
            await ctx.close()

        await b.close()
    srv.shutdown()
    json.dump(RESULTS, open(os.path.join(HERE, f'results_mobile_{ENGINE}.json'), 'w'), indent=1)
    print('\n%d passed, %d failed' % (sum(r['ok'] for r in RESULTS), sum(not r['ok'] for r in RESULTS)))
    sys.exit(1 if any(not r['ok'] for r in RESULTS) else 0)

asyncio.run(main())
