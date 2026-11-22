"""Function Machines Studio: tests for the November features.
Wiring and tracing on the 3D bench, X-ray, 3.3 V supply, analogWrite (PWM), undo and redo,
drag and drop, My projects, dark mode, the tour, the phone layout and the installable web app.
Run: python3 new_tests.py [N01 N02 ...]   -> writes results_new.json
"""
import asyncio, json, os, sys, subprocess, time, socket, functools, http.server, threading
from playwright.async_api import async_playwright
sys.argv = [sys.argv[0]] + [a for a in sys.argv[1:]]
ONLY = set(a for a in sys.argv[1:] if a.startswith('N'))
sys_argv_backup = sys.argv; sys.argv = [sys.argv[0], 'NONE']
import run_tests as R          # reuse the page helpers, without running that suite
sys.argv = sys_argv_backup
HERE = os.path.dirname(os.path.abspath(__file__))
RESULTS = []
want = lambda t: not ONLY or t in ONLY
B, S, newpage, prog_storage = R.B, R.S, R.newpage, R.prog_storage
ARGS = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]

def rec(tid, name, ok, detail=''):
    RESULTS.append({'id': tid, 'name': name, 'ok': bool(ok), 'detail': str(detail)[:300]})
    print(('PASS ' if ok else 'FAIL ') + tid + ' ' + name + ('' if ok else '  :: ' + str(detail)[:300]), flush=True)

# where every jumper must start and finish (real Uno header sockets and breadboard holes)
EXPECT = {'9': ['pin:D9', 'hole:3h'], '10': ['pin:D10', 'hole:9h'], '11': ['pin:D11', 'hole:15h'],
          '2': ['pin:D2', 'hole:22e'], 'A0': ['pin:A0', 'hole:28e'], 'v5': ['pin:5V', 'rail:np1'],
          'v33': ['pin:3V3', 'rail:np1'], 'gnd': ['pin:GND', 'rail:nm2'], 'gndLink': ['rail:nm30', 'rail:fm30'],
          'j5b': ['rail:np20', 'hole:20a'], 'j5l': ['rail:np26', 'hole:26a']}
# breadboard rule: rows a-e of one column are joined, rows f-j of one column are joined
def same_strip(h1, h2):
    c1, r1, c2, r2 = int(h1[:-1]), h1[-1], int(h2[:-1]), h2[-1]
    return c1 == c2 and ((r1 in 'abcde') == (r2 in 'abcde'))

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=ARGS)

        if want('N01'):
            ctx, pg = await newpage(b)
            await pg.wait_for_timeout(800)
            w = await pg.evaluate('FMStudio.wiring()')
            bad = {k: (w.get(k), v) for k, v in EXPECT.items() if w.get(k) != v}
            # the parts the wires feed: LED + leg column 3/9/15 row f (same strip as row h), button legs 20/22 row d, LDR legs 26/28 row d
            legs = {'9': '3f', '10': '9f', '11': '15f', '2': '22d', 'A0': '28d', 'j5b': '20d', 'j5l': '26d'}
            strip_bad = [k for k, h in legs.items() if not same_strip(w[k][1].split(':')[1], h)]
            rec('N01', 'Every jumper wire ends in the right header pin and breadboard hole, on the same strip as its part leg', not bad and not strip_bad and not pg.errs, f'{bad} {strip_bad} {pg.errs}')
            await ctx.close()

        if want('N02'):
            ctx, pg = await newpage(b)
            await pg.wait_for_timeout(800)
            rows = await pg.locator('#conn button').count()
            res = []
            for i in range(rows):
                await pg.click(f'#conn button[data-ci="{i}"]'); await pg.wait_for_timeout(250)
                info = await pg.evaluate('FMStudio.lab()')
                pressed = await pg.get_attribute(f'#conn button[data-ci="{i}"]', 'aria-pressed')
                res.append((len(info['selected']) > 0, bool(info['card']), pressed == 'true'))
            await pg.click(f'#conn button[data-ci="{rows-1}"]'); await pg.wait_for_timeout(200)   # tap the lit one again: clears
            cleared = (await pg.evaluate('FMStudio.lab()'))['selected'] == []
            # tapping the close button on the card also clears
            await pg.click('#conn button[data-ci="1"]'); await pg.wait_for_timeout(200); await pg.click('.lab-card-x'); await pg.wait_for_timeout(200)
            cleared2 = (await pg.evaluate('FMStudio.lab()'))['selected'] == []
            await pg.keyboard.press('Escape')
            ok = rows == 7 and all(all(r) for r in res) and cleared and cleared2
            rec('N02', '"What goes where": each of the 7 circuits lights its path, shows a card, and clears again', ok and not pg.errs, f'rows={rows} {res} {cleared} {cleared2} {pg.errs}')
            await ctx.close()

        if want('N03'):
            ctx, pg = await newpage(b)
            await pg.wait_for_timeout(600)
            await pg.click('#xrayBtn'); on = (await pg.evaluate('FMStudio.lab()'))['xray']
            await pg.click('#xrayBtn'); off = (await pg.evaluate('FMStudio.lab()'))['xray']
            rec('N03', 'X-ray button shows and hides the hidden breadboard strips', on and not off and not pg.errs, f'{on} {off}')
            await ctx.close()

        if want('N04'):
            ctx, pg = await newpage(b)
            await pg.wait_for_timeout(600)
            await pg.select_option('#boardSel', 'n33iot'); await pg.wait_for_timeout(300)
            txt33 = await pg.text_content('#conn')
            await pg.click('#conn button[data-ci="5"]'); await pg.wait_for_timeout(250)
            card33 = (await pg.evaluate('FMStudio.lab()'))['card']
            await pg.select_option('#boardSel', 'uno'); await pg.wait_for_timeout(300)
            txt5 = await pg.text_content('#conn')
            ok = '3.3V' in txt33 and '3.3V' in card33 and '5V' in txt5 and '3.3V' not in txt5
            rec('N04', '3.3 V boards are powered from the 3V3 pin (list and card follow the board)', ok and not pg.errs, f'{txt33[:80]} | {card33[:60]} | {txt5[:60]}')
            await ctx.close()

        if want('N05'):
            prog = {'setup': [], 'loop': [B('awrite', {'pin': '9', 'val': '64'}), B('delay', {'ms': '500'}), B('awrite', {'pin': '10', 'val': '255'}), B('delay', {'ms': '500'})]}
            ctx, pg = await newpage(b, storage=prog_storage(prog))
            code = await pg.evaluate('FMStudio.code()')
            ok_code, err = R.compile_ok(code)
            await pg.click('#run'); await pg.wait_for_timeout(2200)
            st = await S(pg); lab = await pg.evaluate('FMStudio.lab()')
            tag9 = lab['labels'].get('9', '')
            ok = ('analogWrite(9, 64);' in code and ok_code and st['board']['mode']['9'] == 'OUTPUT'
                  and abs(lab['ledTarget']['9'] - 64 / 255) < 0.02 and lab['ledTarget']['10'] == 1 and 'PWM' in tag9 and '25 %' in tag9)
            rec('N05', 'analogWrite block: real code compiles, sets OUTPUT itself, LED 9 at 25 % brightness, 10 at full', ok and not pg.errs, f'{ok_code} {err} {st["board"]["mode"]} {lab["ledTarget"]} {tag9} {pg.errs}')
            await ctx.close()

        if want('N06'):
            prog = {'setup': [], 'loop': [B('awrite', {'pin': '11', 'val': '64'}), B('delay', {'ms': '250'})]}
            ctx, pg = await newpage(b, storage=prog_storage(prog, {'fms-board': 'every'}))
            lint = ' '.join(await pg.evaluate('FMStudio.lint()'))
            await pg.click('#run'); await pg.wait_for_timeout(1200)
            st = await S(pg)
            ok = 'PWM' in lint and st['board']['out']['11'] == 'LOW'
            rec('N06', 'analogWrite on a pin with no PWM (pin 11 on Nano Every) warns and acts like digitalWrite', ok and not pg.errs, f'{lint[:120]} {st["board"]["out"]}')
            await ctx.close()

        if want('N07'):
            ctx, pg = await newpage(b, storage={'fms-prog': json.dumps({'setup': [], 'loop': []}), 'fms-tab': json.dumps('build')})
            u0 = await pg.is_disabled('#undoBtn')
            for t in ['pinMode', 'write', 'delay']: await pg.click(f'#palette button[data-add="{t}"]')
            n3 = len((await S(pg))['prog']['loop'])
            await pg.click('#undoBtn'); await pg.click('#undoBtn'); n1 = len((await S(pg))['prog']['loop'])
            await pg.click('#redoBtn'); n2 = len((await S(pg))['prog']['loop'])
            await pg.click('#editorPanel h2'); await pg.keyboard.press('Control+z'); n1b = len((await S(pg))['prog']['loop'])
            await pg.keyboard.press('Control+y'); n2b = len((await S(pg))['prog']['loop'])
            # a value change is undoable too
            await pg.select_option('#editor select[data-k="pin"] >> nth=0', '10'); v = (await S(pg))['prog']['loop'][0]['a']['pin']
            await pg.click('#undoBtn'); v0 = (await S(pg))['prog']['loop'][0]['a']['pin']
            ok = u0 and n3 == 3 and n1 == 1 and n2 == 2 and n1b == 1 and n2b == 2 and v == '10' and v0 == '9'
            rec('N07', 'Undo and redo (buttons and Ctrl+Z / Ctrl+Y) for adding blocks and changing values', ok and not pg.errs, f'{u0} {n3} {n1} {n2} {n1b} {n2b} {v} {v0} {pg.errs}')
            await ctx.close()

        if want('N08'):
            prog = {'setup': [B('pinMode', {'pin': '9', 'mode': 'OUTPUT'})], 'loop': [B('write', {'pin': '9', 'val': 'HIGH'}), B('delay', {'ms': '1000'}), B('write', {'pin': '9', 'val': 'LOW'})]}
            ctx, pg = await newpage(b, storage=prog_storage(prog))
            async def drag(src, dst, dy=0):
                a = await pg.locator(src).bounding_box(); c = await pg.locator(dst).bounding_box()
                await pg.mouse.move(a['x'] + a['width'] / 2, a['y'] + a['height'] / 2); await pg.mouse.down()
                steps = 12
                for i in range(1, steps + 1):
                    ty = c['y'] + 3 if dy < 0 else c['y'] + c['height'] - 3
                    await pg.mouse.move(a['x'] + a['width'] / 2 + (c['x'] + 30 - a['x']) * i / steps, a['y'] + a['height'] / 2 + (ty - a['y'] - a['height'] / 2) * i / steps)
                    await pg.wait_for_timeout(30)
                await pg.mouse.up(); await pg.wait_for_timeout(400)
            loop = (await S(pg))['prog']['loop']; last = loop[2]['id']
            await drag(f'#editor .blk[data-id="{last}"] .grip', f'#editor .blk[data-id="{loop[0]["id"]}"]', -14)
            order = [x['a'].get('val', x['a'].get('ms')) for x in (await S(pg))['prog']['loop']]
            # move the setup block down into loop
            st = await S(pg); sid = st['prog']['setup'][0]['id']
            await drag(f'#editor .blk[data-id="{sid}"] .grip', f'#editor .blk[data-id="{st["prog"]["loop"][-1]["id"]}"]', 14)
            st2 = await S(pg)
            code = await pg.text_content('#code')
            ok = order[0] == 'LOW' and len(st2['prog']['setup']) == 0 and len(st2['prog']['loop']) == 4 and 'pinMode(9, OUTPUT);' in code
            await pg.click('#undoBtn', timeout=5000); back = len((await S(pg))['prog']['setup']) == 1
            rec('N08', 'Drag and drop with the ⠿ handle reorders blocks and moves them between setup and loop (and undo puts it back)', ok and back and not pg.errs, f'{order} setup={len(st2["prog"]["setup"])} loop={len(st2["prog"]["loop"])} back={back} {pg.errs}')
            await ctx.close()

        if want('N09'):
            prog = {'setup': [B('pinMode', {'pin': '9', 'mode': 'OUTPUT'})], 'loop': [B('write', {'pin': '9', 'val': 'HIGH'})]}
            ctx, pg = await newpage(b, storage=prog_storage(prog))
            await pg.click('#projBtn'); await pg.fill('#projName', 'Blink test'); await pg.click('#projForm button[type=submit]')
            saved = 'Blink test' in await pg.text_content('#projList')
            await pg.click('#projClose')
            await pg.click('#newProg'); await R.answer_modal_if_any(pg)
            empty = len((await S(pg))['prog']['loop']) == 0
            await pg.click('#projBtn'); await pg.click('#projList [data-po="Blink test"]'); await pg.wait_for_timeout(200)
            back = len((await S(pg))['prog']['loop']) == 1
            async with pg.expect_download() as dl:
                await pg.click('#projBtn'); await pg.click('#projExport')
            d = await dl.value; path = await d.path(); data = json.load(open(path))
            exported = d.suggested_filename == 'my_program.json' and data['prog']['loop'][0]['t'] == 'write'
            await pg.set_input_files('#projImport', files=[{'name': 'x.json', 'mimeType': 'application/json', 'buffer': json.dumps({'prog': {'setup': [], 'loop': [B('delay', {'ms': '250'})]}}).encode()}])
            await pg.wait_for_timeout(300); imported = (await S(pg))['prog']['loop'][0]['t'] == 'delay'
            await pg.set_input_files('#projImport', files=[{'name': 'bad.json', 'mimeType': 'application/json', 'buffer': b'{oops'}])
            await pg.wait_for_timeout(300); still = (await S(pg))['prog']['loop'][0]['t'] == 'delay'
            await pg.click('#projBtn') if await pg.is_hidden('#projBox') else None
            await pg.click('#projList [data-pd="Blink test"]'); await pg.click('#modalYes'); await pg.wait_for_timeout(200)
            gone = 'Blink test' not in await pg.text_content('#projList')
            ok = saved and empty and back and exported and imported and still and gone
            rec('N09', 'My projects: save, open, export .json, import .json (bad files rejected), delete only after asking', ok and not pg.errs, f'{saved} {empty} {back} {exported} {imported} {still} {gone} {pg.errs}')
            await ctx.close()

        if want('N10'):
            ctx, pg = await newpage(b, storage={})
            await pg.click('#themeBtn'); dark = await pg.evaluate("document.body.classList.contains('dark')")
            bg = await pg.evaluate("getComputedStyle(document.querySelector('.panel')).backgroundColor")
            await pg.reload(); await R.wait_for(pg, "typeof FMStudio==='object'"); await pg.wait_for_timeout(300); dark2 = await pg.evaluate("document.body.classList.contains('dark')")
            await pg.click('#themeBtn'); light = not await pg.evaluate("document.body.classList.contains('dark')")
            await ctx.close()
            ctx2 = await b.new_context(color_scheme='dark'); pg2 = await ctx2.new_page(); await pg2.goto(R.U); await pg2.wait_for_timeout(300)
            follows = await pg2.evaluate("document.body.classList.contains('dark')"); await ctx2.close()
            ok = dark and dark2 and light and follows and bg.startswith('rgba(15, 23, 42')
            rec('N10', 'Dark mode: button switches it, it is remembered, and it follows the device setting by default', ok, f'{dark} {dark2} {light} {follows} {bg}')

        if want('N11'):
            ctx, pg = await newpage(b, storage={})
            dot = await pg.is_visible('#tourDot')
            await pg.click('#tourBtn'); steps = []
            for i in range(8):
                if await pg.is_hidden('#tour'): break
                steps.append(await pg.text_content('#tourT')); await pg.wait_for_timeout(450); await pg.click('#tourNext')
            done = await pg.is_hidden('#tour'); dot2 = await pg.is_visible('#tourDot'); hl = await pg.locator('.tour-hl').count()
            ok = dot and len(steps) == 6 and done and not dot2 and hl == 0
            rec('N11', 'The 1-minute tour: invites with a dot, walks through 6 steps, never blocks the page, remembers it was seen', ok and not pg.errs, f'{dot} {steps} {done} {dot2} {hl}')
            await ctx.close()

        if want('N12'):
            ctx = await b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, device_scale_factor=2)
            pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.goto(R.U); await pg.wait_for_timeout(800)
            nav = await pg.evaluate("(()=>{const n=document.querySelector('nav.tabs').getBoundingClientRect();return [getComputedStyle(document.querySelector('nav.tabs')).position,Math.round(n.bottom),Math.round(n.height)]})()")
            small = await pg.evaluate("""[...document.querySelectorAll('nav.tabs button,#run,#step,.ibtn,#conn button,#palette button')].filter(e=>e.offsetParent).map(e=>{const r=e.getBoundingClientRect();return [e.id||e.textContent.trim().slice(0,12),Math.round(r.width),Math.round(r.height)]}).filter(x=>x[1]<40||x[2]<40)""")
            await pg.tap('nav.tabs button[data-tab="quiz"]'); tq = (await S(pg))['tab']
            await pg.tap('nav.tabs button[data-tab="build"]'); tb = (await S(pg))['tab']
            over = await pg.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
            ok = nav[0] == 'fixed' and nav[1] >= 840 and not small and tq == 'quiz' and tb == 'build' and over
            await pg.screenshot(path=os.path.join(HERE, 'shot_phone_new.png'))
            rec('N12', 'Phone: app-style bottom tab bar, all touch targets at least 40 px, no sideways scrolling', ok and not errs, f'{nav} small={small[:6]} {tq} {tb} over={over} {errs}')
            await ctx.close()

        if want('N13'):
            web = os.environ.get('FMS_WEB') or os.path.join(HERE, '..', '..', 'site')
            s0 = socket.socket(); s0.bind(('127.0.0.1', 0)); port = s0.getsockname()[1]; s0.close()
            handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=web)
            handler.log_message = lambda *a: None
            srv = http.server.ThreadingHTTPServer(('127.0.0.1', port), handler); th = threading.Thread(target=srv.serve_forever, daemon=True); th.start()
            ctx = await b.new_context(); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.goto(f'http://127.0.0.1:{port}/'); await pg.wait_for_timeout(1500)
            man = await pg.evaluate("fetch('manifest.webmanifest').then(r=>r.json())")
            sw = await R.wait_for(pg, "navigator.serviceWorker.controller!==null || (navigator.serviceWorker.ready.then(()=>window.__swok=1),window.__swok===1)", 15000)
            await pg.reload(); await pg.wait_for_timeout(800)
            ctrl = await pg.evaluate("!!navigator.serviceWorker.controller")
            srv.shutdown()
            await ctx.set_offline(True)
            await pg.reload(); await pg.wait_for_timeout(1500)
            offline_ok = await pg.evaluate("typeof FMStudio==='object'&&!!document.querySelector('#run')")
            icons = all(os.path.exists(os.path.join(web, i['src'])) for i in man['icons'])
            ok = man['display'] == 'standalone' and any(i.get('purpose') == 'maskable' for i in man['icons']) and icons and sw and ctrl and offline_ok
            rec('N13', 'Web app: valid manifest and icons, service worker installs, the app opens with no internet', ok and not errs, f'{man.get("display")} icons={icons} sw={sw} ctrl={ctrl} offline={offline_ok} {errs}')
            await ctx.close()

        if want('N14'):
            # Bug found 23 Nov: picking a mission did not load its program, so Run kept playing Blink (red LED) whatever mission was chosen.
            ctx, pg = await newpage(b)
            H = "const sl=ms=>new Promise(r=>setTimeout(r,ms));const btn=t=>[...document.querySelectorAll('button')].find(b=>b.innerText.trim().includes(t)&&b.offsetParent);"
            r = await pg.evaluate("async()=>{" + H + """
              document.querySelector('nav.tabs button[data-tab=missions]').click(); await sl(300);
              const pins=[]; for(const m of ['Traffic light','Button lamp','Night light','Blink']){ btn(m).click(); await sl(400);
                const s=FMStudio.state(); pins.push([s.mission, [...s.prog.setup,...s.prog.loop].filter(x=>x.t==='write').map(x=>x.a.pin).join(',')]); }
              btn('Traffic light').click(); await sl(400); FMStudio.state();
              const sp=[...document.querySelectorAll('select')].find(s=>[...s.options].some(o=>/fast/i.test(o.text))); if(sp){sp.value=[...sp.options].find(o=>/fast/i.test(o.text)).value; sp.dispatchEvent(new Event('change',{bubbles:true}));}
              btn('Run').click(); const lit=new Set(); for(let i=0;i<60;i++){ await sl(150); const o=FMStudio.state().events.at(-1)?.out||{}; Object.keys(o).filter(k=>o[k]==='HIGH').forEach(k=>lit.add(k)); }
              btn('Stop').click(); await sl(200);
              document.querySelector('nav.tabs button[data-tab=build]').click(); await sl(300);
              [...document.querySelectorAll('button')].find(x=>x.dataset.add==='delay').click(); await sl(300);
              const mine=JSON.stringify(FMStudio.state().prog); document.querySelector('nav.tabs button[data-tab=missions]').click(); await sl(300);
              btn('Night light').click(); await sl(500); const asked=!document.querySelector('#modal').hidden;
              [...document.querySelectorAll('#modal button')].find(x=>/Cancel|No/.test(x.innerText)).click(); await sl(400);
              return {pins, lit:[...lit].sort(), asked, kept: JSON.stringify(FMStudio.state().prog)===mine}; }""")
            p = dict(r['pins'])
            ok = ('11' in p['traffic'] and '10' in p['traffic']) and p['blink'] == '9,9' and '11' in r['lit'] and r['asked'] and r['kept'] and not pg.errs
            rec('N14', 'Picking a mission loads its own program (Traffic light lights green and yellow, not red); your own blocks are kept unless you agree', ok, f'{r} {pg.errs}')
            await ctx.close()

        await b.close()
    json.dump(RESULTS, open(os.path.join(HERE, 'results_new.json'), 'w'), indent=1)
    print('\n%d passed, %d failed' % (sum(r['ok'] for r in RESULTS), sum(not r['ok'] for r in RESULTS)))

asyncio.run(main())
