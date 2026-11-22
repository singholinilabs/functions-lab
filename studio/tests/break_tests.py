"""Break-it tests for Function Machines Studio (3D lab, live board, board specs).
Run: FMS_URL=http://localhost:8765/Function%20Machines%20Studio.html python3 tests/break_tests.py [B01 B02 ...]
Each test tries to break one part of the app with unusual input, fast input or bad data."""
import asyncio, json, os, random, sys, time
from playwright.async_api import async_playwright

U = os.environ.get('FMS_URL', 'http://localhost:8765/Function%20Machines%20Studio.html')
ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
RES = []
ONLY = set(a for a in sys.argv[1:] if a.startswith('B'))
want = lambda t: not ONLY or t in ONLY
BOARDS = ['uno', 'nano', 'every', 'mega', 'leo', 'r4m', 'r4w', 'n33iot', 'n33ble', 'zero']

def rec(tid, name, ok, detail=''):
    RES.append({'id': tid, 'name': name, 'ok': bool(ok), 'detail': '' if ok else str(detail)[:600]})
    print(('PASS ' if ok else 'FAIL ') + tid + ' ' + name + ('' if ok else '  :: ' + str(detail)[:600]), flush=True)

async def newpage(b, w=1366, h=900, storage=None, init=None, reduced=False, query=''):
    ctx = await b.new_context(viewport={'width': w, 'height': h}, reduced_motion='reduce' if reduced else 'no-preference')
    seed = "try{var nv=(performance.getEntriesByType&&performance.getEntriesByType('navigation')[0]||{}).type||(performance.navigation&&performance.navigation.type===1?'reload':'');if(nv!=='reload'&&nv!=='back_forward'&&sessionStorage.getItem('fms-seeded')!=='1'){localStorage.clear();" + ''.join(
        f"localStorage.setItem({json.dumps(k)},{json.dumps(v)});" for k, v in (storage or {}).items()) + "sessionStorage.setItem('fms-seeded','1');}}catch(e){}"
    await ctx.add_init_script(seed)
    if init: await ctx.add_init_script(init)
    pg = await ctx.new_page(); pg.errs = []
    pg.on('pageerror', lambda e: pg.errs.append(str(e)))
    pg.on('console', lambda m: pg.errs.append(m.text) if m.type == 'error' else None)
    await pg.goto(U + query); await pg.wait_for_timeout(400)
    return ctx, pg

async def S(pg): return await pg.evaluate('FMStudio.state()')
async def LAB(pg): return await pg.evaluate('FMStudio.lab()')
async def wait_for(pg, js, ms=8000):
    t0 = time.time()
    while (time.time() - t0) * 1000 < ms:
        try:
            if await pg.evaluate(js): return True
        except Exception: pass
        await pg.wait_for_timeout(60)
    return False
J = lambda v: json.dumps(v)
def prog(setup, loop): return {'setup': setup, 'loop': loop}
def blk(t, a, then=None, els=None):
    x = {'t': t, 'a': a}
    if t == 'if': x['then'] = then or []; x['else'] = els or []
    return x
BLINK = prog([blk('pinMode', {'pin': '9', 'mode': 'OUTPUT'})], [blk('write', {'pin': '9', 'val': 'HIGH'}), blk('delay', {'ms': '500'}), blk('write', {'pin': '9', 'val': 'LOW'}), blk('delay', {'ms': '500'})])
TRAFFIC = prog([blk('pinMode', {'pin': p, 'mode': 'OUTPUT'}) for p in ['9', '10', '11']],
               [blk('write', {'pin': '11', 'val': 'HIGH'}), blk('delay', {'ms': '500'}), blk('write', {'pin': '11', 'val': 'LOW'}), blk('write', {'pin': '10', 'val': 'HIGH'}), blk('delay', {'ms': '250'}), blk('write', {'pin': '10', 'val': 'LOW'}), blk('write', {'pin': '9', 'val': 'HIGH'}), blk('delay', {'ms': '500'}), blk('write', {'pin': '9', 'val': 'LOW'})])
CHAT = prog([blk('begin', {'speed': '9600'})], [blk('aread', {'pin': 'A0'}), blk('println', {'v': 'light'}), blk('delay', {'ms': '250'})])
def store_prog(p, extra=None):
    d = {'fms-prog': J(p), 'fms-speed': J('turbo'), 'fms-tab': J('build')}
    for k, v in (extra or {}).items(): d[k] = J(v)
    return d

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=ARGS)

        # ---------- B01 every board: spec card, 3D chip, legacy keys ----------
        if want('B01'):
            bad = []
            ctx, pg = await newpage(b)
            for k in BOARDS:
                await pg.select_option('#boardSel', k); await pg.wait_for_timeout(120)
                txt = await pg.inner_text('#specBox'); chip = await pg.inner_text('#specChip'); lab = await LAB(pg)
                info = await pg.evaluate("k=>{const b=document.querySelectorAll('#spec .tile'); return {tiles:b.length, warn:document.querySelectorAll('#spec .tile.warn').length}}", k)
                for word in ['undefined', 'null', 'NaN', '[object']:
                    if word in txt: bad.append((k, 'bad text', word))
                if info['tiles'] < 9: bad.append((k, 'tiles', info))
                if chip.split(' (')[0] not in lab['chipLabel']: bad.append((k, '3D chip label', chip, lab['chipLabel']))
                if 'Timers' not in txt and 'TIMERS' not in txt.upper(): bad.append((k, 'no timers'))
                vcc = await pg.evaluate("document.querySelector('#boardSel').selectedOptions[0].textContent")
                if ('3.3 V' in vcc) != ('Never connect 5 V' in txt): bad.append((k, '3.3 V warning wrong'))
            # Nano Every is the only board where pin 11 cannot dim
            await pg.select_option('#boardSel', 'every'); t = await pg.inner_text('#spec')
            if 'Pin 11 has no PWM' not in t: bad.append(('every', 'pin 11 PWM note missing'))
            await pg.select_option('#boardSel', 'uno'); t = await pg.inner_text('#spec')
            if 'no PWM' in t: bad.append(('uno', 'false PWM warning'))
            bad += pg.errs; await ctx.close()
            for old, new in [('n33', 'n33iot'), ('r4', 'r4m'), ('mkr', 'zero'), ('banana', 'uno'), (42, 'uno')]:
                ctx, pg = await newpage(b, storage={'fms-board': J(old)})
                v = await pg.evaluate("document.querySelector('#boardSel').value")
                if v != new: bad.append(('legacy key', old, v))
                bad += pg.errs; await ctx.close()
            rec('B01', 'All 10 boards show a full spec card (timers, ADC, DAC, PWM, comms, power), chip name on the 3D board; old saved boards migrate', not bad, bad[:4])

        # ---------- B02 3D button, lamp and camera ----------
        if want('B02'):
            bad = []
            ctx, pg = await newpage(b, query='?quality=high')
            await pg.wait_for_timeout(800)
            pos = await pg.evaluate("FMStudio.labPos('button')")
            await pg.mouse.move(pos['x'], pos['y']); await pg.mouse.down(); await pg.wait_for_timeout(250)
            s1 = await S(pg); l1 = await LAB(pg)
            await pg.mouse.up(); await pg.wait_for_timeout(250)
            s2 = await S(pg); l2 = await LAB(pg)
            if not (s1['held'] and l1['button'] > 0.5 and not s2['held'] and l2['button'] < 0.5): bad.append(('3D button', s1['held'], l1['button'], s2['held'], l2['button']))
            hold_cls = await pg.get_attribute('#hold', 'class')
            v0 = await pg.evaluate("+document.querySelector('#light').value")
            pos = await pg.evaluate("FMStudio.labPos('lamp')"); await pg.mouse.click(pos['x'], pos['y']); await pg.wait_for_timeout(200)
            v1 = await pg.evaluate("+document.querySelector('#light').value"); l3 = await LAB(pg)
            if (v0 > 40) == (v1 > 40) or abs(l3['lamp'] - v1 / 100) > 0.02: bad.append(('lamp click', v0, v1, l3['lamp']))
            for cam in ['board', 'parts', 'top', 'bench']:
                await pg.click(f'[data-cam="{cam}"]'); await pg.wait_for_timeout(900)
                l = await LAB(pg); pr = await pg.get_attribute(f'[data-cam="{cam}"]', 'aria-pressed')
                if l['view'] != cam or pr != 'true': bad.append(('camera', cam, l['view'], pr))
            bad += pg.errs; await ctx.close()
            rec('B02', 'Pressing the 3D button holds pin 2; clicking the lamp toggles the light; every camera button moves the view', not bad, bad[:4])

        # ---------- B03 live machine preview follows the board ----------
        if want('B03'):
            bad = []
            ctx, pg = await newpage(b, storage={'fms-tab': J('machines')})
            await pg.click('#fbtns .fbtn[data-f="analogRead"]')
            last = -1
            for v in range(0, 101, 10):
                await pg.fill('#light', str(v)); await pg.dispatch_event('#light', 'input')
                txt = await pg.evaluate("[...document.querySelectorAll('#mc text')].map(t=>t.textContent).join('|')")
                want_n = await pg.evaluate("(()=>{const l=+document.querySelector('#light').value/100;return l})()")
                import re
                m = re.search(r'gives back (\d+)', txt)
                if not m: bad.append(('no preview', v, txt[:120])); continue
                n = int(m.group(1))
                if n < last: bad.append(('not increasing', v, n, last))
                last = n
                lab = await LAB(pg)
                if abs(float(lab['meter']) - float(re.search(r'([\d.]+) V', txt).group(1))) > 0.011: bad.append(('meter mismatch', v, lab['meter'], txt[:80]))
            await pg.click('#fbtns .fbtn[data-f="digitalRead"]')
            await pg.dispatch_event('#hold', 'pointerdown'); t1 = await pg.evaluate("[...document.querySelectorAll('#mc text')].map(t=>t.textContent).join('|')")
            await pg.dispatch_event('#hold', 'pointerup'); t2 = await pg.evaluate("[...document.querySelectorAll('#mc text')].map(t=>t.textContent).join('|')")
            if 'gives back 1' not in t1 or 'gives back 0' not in t2: bad.append(('digitalRead preview', t1[-80:], t2[-80:]))
            # after a run: the answer stays, the "now" line updates
            await pg.dispatch_event('#hold', 'pointerdown'); await pg.click('#run')
            await wait_for(pg, "FMStudio.state().act===null", 15000); await pg.dispatch_event('#hold', 'pointerup'); await pg.wait_for_timeout(100)
            now = await pg.evaluate("(document.querySelector('#mc [data-now]')||{}).textContent||''")
            st = await S(pg)
            if st['board']['vars']['pressed'] != 1 or 'Run again' not in now and 'read again' not in now: bad.append(('after run', st['board']['vars']['pressed'], now))
            bad += pg.errs; await ctx.close()
            rec('B03', 'Before running, the machine shows what the pin feels right now (11 lamp levels, button); after running the answer stays and a live "now" line updates', not bad, bad[:4])

        # ---------- B04 the 3D lab mirrors the board during a whole program ----------
        if want('B04'):
            bad = []; n = 0
            ctx, pg = await newpage(b, storage=store_prog(TRAFFIC))
            await pg.click('#run'); t0 = time.time()
            while time.time() - t0 < 6:
                st, lab = await pg.evaluate("[FMStudio.state(),FMStudio.lab()]")
                for pin in ['9', '10', '11']:
                    hi = st['board']['out'][pin] == 'HIGH'; o = st['board']['mode'][pin] == 'OUTPUT'
                    exp = 1 if hi and o else 0.12 if hi else 0
                    if abs(lab['ledTarget'][pin] - exp) > 0.001: bad.append(('mismatch', pin, st['board']['out'][pin], lab['ledTarget'][pin]))
                    if lab['flow'][pin] != (hi and o): bad.append(('flow', pin, lab['flow'][pin]))
                n += 1; await pg.wait_for_timeout(120)
            seen = set(e['pin'] for e in (await S(pg))['events'] if e['t'] == 'write' and e['val'] == 'HIGH')
            if seen != {9, 10, 11}: bad.append(('not all lights used', seen))
            bad += pg.errs; await ctx.close()
            rec('B04', f'During a traffic-light run the 3D LEDs and current always match the board ({n} samples)', not bad, bad[:4])

        # ---------- B05 no WebGL: falls back to the circuit diagram ----------
        if want('B05'):
            bad = []
            init = "HTMLCanvasElement.prototype.getContext=(function(o){return function(t){ if(/webgl/i.test(t)) return null; return o.apply(this,arguments); };})(HTMLCanvasElement.prototype.getContext);"
            ctx, pg = await newpage(b, storage=store_prog(BLINK), init=init)
            st = await pg.evaluate("({lab:FMStudio.lab(),view:FMStudio.labView(),dis:document.querySelector('[data-lv3=\"3d\"]').disabled,world:!document.querySelector('#world').hidden,note:!!document.querySelector('#no3d')})")
            if st['lab'] is not None or st['view'] != '2d' or not st['dis'] or not st['world'] or not st['note']: bad.append(('fallback', st))
            await pg.click('#run'); ok = await wait_for(pg, "FMStudio.state().events.some(e=>e.t==='write'&&e.val==='HIGH')", 6000)
            fill = await pg.evaluate("[...document.querySelectorAll('#world path')].filter(x=>x.getAttribute('d').startsWith('M270'))[0].getAttribute('fill')")
            if not ok: bad.append('program did not run')
            await pg.evaluate("document.querySelector('[data-cam=\"top\"]').click()")  # hidden in diagram mode: must do nothing
            bad += [e for e in pg.errs if 'WebGL' not in e and 'webgl' not in e]; await ctx.close()
            rec('B05', 'With 3D turned off by the browser: no errors, the circuit diagram is used, programs still run', not bad, bad[:4])

        # ---------- B06 switching board while a program runs ----------
        if want('B06'):
            bad = []
            ctx, pg = await newpage(b, storage=store_prog(CHAT, {'fms-speed': 'fast'}))
            await pg.click('#run'); await pg.wait_for_timeout(800)
            for k in ['n33iot', 'mega', 'n33ble', 'every', 'r4w', 'uno', 'zero']:
                await pg.select_option('#boardSel', k); await pg.wait_for_timeout(350)
                lab = await LAB(pg); st = await S(pg)
                vcc = 3.3 if k in ('n33iot', 'n33ble', 'zero') else 5
                if float(lab['meter']) > vcc + 0.001: bad.append(('meter above VCC', k, lab['meter']))
                if not st['running']: bad.append(('stopped', k))
            loops0 = (await S(pg))['loops']
            if not await wait_for(pg, f"FMStudio.state().loops>{loops0}", 10000): bad.append('loop stalled after board changes')
            bad += pg.errs; await ctx.close()
            rec('B06', 'Changing the board 7 times during a run: no errors, readings stay within the board voltage, the program keeps looping', not bad, bad[:4])

        # ---------- B07 300 random fast actions ----------
        if want('B07'):
            bad = []
            ctx, pg = await newpage(b, storage=store_prog(BLINK, {'fms-speed': 'fast'}))
            rnd = random.Random(11)
            await pg.wait_for_timeout(500); base_nodes = ((await LAB(pg)) or {}).get('overlayNodes', 0)
            acts = ['#xrayBtn', '#conn button[data-ci="0"]', '#conn button[data-ci="3"]', '#undoBtn', '#redoBtn', '#themeBtn', '#run', '#stop', '#pause', '#step', 'nav.tabs button[data-tab="missions"]', 'nav.tabs button[data-tab="build"]', 'nav.tabs button[data-tab="machines"]',
                    '.levels button[data-lv="explorer"]', '.levels button[data-lv="coder"]', '.levels button[data-lv="builder"]', '[data-lv3="2d"]', '[data-lv3="3d"]',
                    '[data-cam="board"]', '[data-cam="bench"]', '#dark', '#bright', '#tagsOn', '#partsOn', '#flowOn', '#clear', 'BOARD', 'HOLD', 'SPEED']
            for i in range(300):
                a = rnd.choice(acts)
                try:
                    if a == 'BOARD': await pg.select_option('#boardSel', rnd.choice(BOARDS))
                    elif a == 'HOLD': await pg.dispatch_event('#hold', 'pointerdown'); await pg.dispatch_event('#hold', 'pointerup')
                    elif a == 'SPEED': await pg.select_option('#speed', rnd.choice(['slow', 'normal', 'fast', 'turbo']))
                    else:
                        el = await pg.query_selector(a)
                        if el and await el.is_visible() and await el.is_enabled(): await el.click(timeout=1500)
                except Exception as e:
                    if 'Timeout' not in str(e) and 'not visible' not in str(e) and 'detached' not in str(e): bad.append(('action', a, str(e)[:120]))
            await pg.click('nav.tabs button[data-tab="build"]'); await pg.click('#stop', timeout=2000) if await pg.is_enabled('#stop') else None
            await pg.wait_for_timeout(300); st = await S(pg)
            if st['act'] is not None and st['running']: bad.append(('still running after stop', st['act']))
            lab = await LAB(pg)
            if lab and lab['pings'] > 20: bad.append(('rings piling up', lab['pings']))
            if lab and lab['overlayNodes'] > base_nodes + 2: bad.append(('overlay nodes growing', base_nodes, lab['overlayNodes']))
            bad += pg.errs; await ctx.close()
            rec('B07', '300 random fast clicks (run, stop, step, tabs, levels, views, boards, speed, lamp, button): no errors, nothing left running, nothing piles up', not bad, bad[:4])

        # ---------- B08 garbage in saved data ----------
        if want('B08'):
            bad = []
            junk = [None, 0, -1, 1e309, 'x' * 5000, [], {}, {'a': 1}, True, '<img src=x onerror=alert(1)>', '"}', 'NaN']
            rnd = random.Random(3)
            keys = ['fms-board', 'fms-labview', 'fms-bmode', 'fms-level', 'fms-tab', 'fms-speed', 'fms-mission', 'fms-progress', 'fms-prog']
            for trial in range(8):
                stg = {k: rnd.choice(junk) for k in keys}
                raw = "try{localStorage.clear();" + ''.join(f"localStorage.setItem({json.dumps(k)},{json.dumps(json.dumps(v) if not isinstance(v, str) or rnd.random() < .5 else v)});" for k, v in stg.items()) + "}catch(e){}"
                ctx = await b.new_context(viewport={'width': 1200, 'height': 900}); await ctx.add_init_script("if(sessionStorage.getItem('s')!=='1'){" + raw + "sessionStorage.setItem('s','1');}")
                pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
                dialogs = []; pg.on('dialog', lambda d: (dialogs.append(d.message), asyncio.ensure_future(d.dismiss())))
                await pg.goto(U); await pg.wait_for_timeout(500)
                ok = await pg.evaluate("!!window.FMStudio && ['uno','nano','every','mega','leo','r4m','r4w','n33iot','n33ble','zero'].includes(document.querySelector('#boardSel').value)")
                if not ok or errs or dialogs: bad.append((trial, stg, errs[:1], dialogs[:1]))
                await ctx.close()
            rec('B08', 'Eight sets of junk saved data (numbers, huge text, objects, script tags): page always loads with safe defaults, no script runs', not bad, bad[:2])

        # ---------- B09 delay timer and its clean-up ----------
        if want('B09'):
            bad = []
            ctx, pg = await newpage(b, storage=store_prog(prog([], [blk('delay', {'ms': '3000'})]), {'fms-speed': 'normal'}))
            await pg.click('#run'); seen = await wait_for(pg, "FMStudio.lab().timer===true", 8000)
            if not seen: bad.append('timer never showed')
            await pg.click('#stop'); await pg.wait_for_timeout(250)
            if (await LAB(pg))['timer']: bad.append('timer stayed after Stop')
            bad += pg.errs; await ctx.close()
            rec('B09', 'The delay timer appears over the 3D board while delay() runs and disappears on Stop', not bad, bad)

        # ---------- B10 laptop screen mirrors the Serial Monitor ----------
        if want('B10'):
            bad = []
            ctx, pg = await newpage(b, storage=store_prog(CHAT, {'fms-speed': 'turbo'}))
            await pg.click('#run'); await pg.wait_for_timeout(1500)
            last = await pg.evaluate("document.querySelector('#serial').textContent.split('\\n').filter(Boolean).pop()")
            lab = await LAB(pg)
            if lab['screen'] != last: bad.append(('screen', lab['screen'], last))
            await pg.select_option('#mbaud', '115200'); await pg.wait_for_timeout(900)
            last = await pg.evaluate("document.querySelector('#serial').textContent.split('\\n').filter(Boolean).pop()")
            if (await LAB(pg))['screen'] != last: bad.append('screen after baud change')
            await pg.click('#stop'); await pg.click('#clear'); await pg.wait_for_timeout(150)
            if (await LAB(pg))['screen'] != '': bad.append('screen not cleared')
            bad += pg.errs; await ctx.close()
            rec('B10', 'The laptop screen in the lab always shows the same text as the Serial Monitor, including jumbled text and Clear', not bad, bad)

        # ---------- B11 any screen size ----------
        if want('B11'):
            bad = []
            ctx, pg = await newpage(b, 1366, 900)
            for w, h in [(320, 640), (375, 812), (414, 896), (600, 900), (768, 1024), (1024, 700), (1280, 720), (1600, 900), (1920, 1080), (800, 400)]:
                await pg.set_viewport_size({'width': w, 'height': h}); await pg.wait_for_timeout(450)
                o = await pg.evaluate("document.documentElement.scrollWidth>innerWidth+1")
                lab = await LAB(pg)
                if o: bad.append(('sideways scroll', w, h))
                if lab['host'][0] < 150 or lab['host'][1] < 150: bad.append(('lab too small', w, h, lab['host']))
            bad += pg.errs; await ctx.close()
            rec('B11', 'Ten screen sizes from 320 px phones to 1920 px screens: no sideways scrolling and the lab always has room', not bad, bad[:4])

        # ---------- B12 keyboard only ----------
        if want('B12'):
            bad = []
            ctx, pg = await newpage(b, storage=store_prog(BLINK))
            await pg.focus('[data-cam="parts"]'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(700)
            if (await LAB(pg))['view'] != 'parts': bad.append('Enter on camera button')
            await pg.focus('#tagsOn'); await pg.keyboard.press('Space'); await pg.wait_for_timeout(200)
            if (await LAB(pg))['tagsShown'] != 0: bad.append('Space on Pin labels')
            await pg.keyboard.press('Space')
            await pg.focus('#hold'); await pg.keyboard.down('Space'); await pg.wait_for_timeout(150)
            if not (await S(pg))['held']: bad.append('Space holds button')
            await pg.keyboard.up('Space')
            a1 = (await LAB(pg))['aria']
            await pg.click('#run'); await wait_for(pg, "FMStudio.state().board.out['9']==='HIGH'", 5000); await pg.wait_for_timeout(150)
            a2 = (await LAB(pg))['aria']
            if 'red LED on' not in a2 or a1 == a2: bad.append(('canvas description', a1, a2))
            tab = await pg.evaluate("document.querySelector('#lab3d canvas').tabIndex")
            if tab != 0: bad.append('canvas not focusable')
            bad += pg.errs; await ctx.close()
            rec('B12', 'Keyboard only: camera buttons, label switches and the button work; the 3D view describes itself for screen readers and updates', not bad, bad)

        # ---------- B13 reduced motion ----------
        if want('B13'):
            bad = []
            ctx, pg = await newpage(b, storage=store_prog(BLINK), reduced=True)
            await pg.click('#run'); await wait_for(pg, "FMStudio.state().board.out['9']==='HIGH'", 5000); await pg.wait_for_timeout(120)
            lab = await LAB(pg)
            if lab['leds']['9'] != 1: bad.append(('LED not instant', lab['leds']))
            await pg.click('[data-cam="top"]'); await pg.wait_for_timeout(100)
            if (await LAB(pg))['view'] != 'top': bad.append('camera')
            bad += pg.errs; await ctx.close()
            rec('B13', 'Reduced motion: LEDs switch instantly and the camera jumps without sweeping', not bad, bad)

        # ---------- B14 long run: nothing leaks ----------
        if want('B14'):
            bad = []
            ctx, pg = await newpage(b, storage=store_prog(TRAFFIC, {'fms-speed': 'fast'}))
            await pg.click('#run'); await pg.wait_for_timeout(1500)
            n0 = await pg.evaluate("document.getElementsByTagName('*').length"); l0 = await LAB(pg)
            await pg.wait_for_timeout(12000)
            n1 = await pg.evaluate("document.getElementsByTagName('*').length"); l1 = await LAB(pg); st = await S(pg)
            if n1 - n0 > 60: bad.append(('DOM grows', n0, n1))
            if l1['pings'] > 6: bad.append(('rings', l1['pings']))
            if l1['overlayNodes'] != l0['overlayNodes']: bad.append(('overlay', l0['overlayNodes'], l1['overlayNodes']))
            if len(st['events']) > 4000: bad.append(('events', len(st['events'])))
            bad += pg.errs; await ctx.close()
            rec('B14', 'A long run at Fast speed: the page does not grow, rings and labels do not pile up', not bad, bad)

        # ---------- B15 spec card at every level ----------
        if want('B15'):
            bad = []
            ctx, pg = await newpage(b)
            texts = []
            for lv in ['explorer', 'builder', 'coder']:
                await pg.click(f'.levels button[data-lv="{lv}"]'); t = await pg.inner_text('#specBox'); texts.append(t)
                if any(x in t for x in ['undefined', 'null', 'NaN']): bad.append((lv, 'bad text'))
            if len(set(texts)) != 3: bad.append('wording does not change with level')
            if 'million tiny steps' not in texts[0] or 'core clock' not in texts[2]: bad.append('level wording')
            bad += pg.errs; await ctx.close()
            rec('B15', 'The board spec card speaks Explorer, Builder and Coder language', not bad, bad)

        # ---------- B16 phone labels ----------
        if want('B16'):
            bad = []
            ctx, pg = await newpage(b, 390, 844)
            cs = await pg.evaluate("[...document.querySelectorAll('.lab-tag b')].map(b=>b.dataset.c)")
            if len(cs) != 5 or any((not c) or 'undefined' in c for c in cs): bad.append(('compact labels', cs))
            parts = await pg.evaluate("document.querySelector('#partsOn').checked")
            if parts: bad.append('part names should start off on phones')
            bad += pg.errs; await ctx.close()
            rec('B16', 'Phones get short pin labels (for example "D9 LOW") and part names start switched off', not bad, bad)

        # ---------- B17 light sensor at the extremes on 5 V and 3.3 V ----------
        if want('B17'):
            bad = []; reads = {}
            ctx, pg = await newpage(b, storage={'fms-tab': J('machines')})
            await pg.click('#fbtns .fbtn[data-f="analogRead"]')
            for k in ['uno', 'n33ble']:
                await pg.select_option('#boardSel', k)
                for v in ['0', '100', '50']:
                    await pg.fill('#light', v); await pg.dispatch_event('#light', 'input')
                    await pg.click('#run'); await wait_for(pg, "FMStudio.state().act===null", 15000)
                    st = await S(pg); lab = await LAB(pg); r = st['board']['vars']['light']
                    vcc = 5 if k == 'uno' else 3.3
                    if not (0 <= r <= 1023) or not (0 <= float(lab['meter']) <= vcc): bad.append((k, v, r, lab['meter']))
                    reads[(k, v)] = r
            for v in ['0', '100', '50']:
                if reads[('uno', v)] != reads[('n33ble', v)]: bad.append(('same light, different number', v, reads[('uno', v)], reads[('n33ble', v)]))
            bad += pg.errs; await ctx.close()
            rec('B17', 'Dark, bright and half light on a 5 V and a 3.3 V board: readings stay in range and match (analogRead is a ratio)', not bad, bad)

        # ---------- B18 labels never sit on top of each other ----------
        if want('B18'):
            bad = []
            ctx, pg = await newpage(b, 1440, 1000, query='?quality=high')
            for cam in ['bench', 'board', 'parts', 'top']:
                await pg.click(f'[data-cam="{cam}"]'); await pg.wait_for_timeout(1000)
                ov = await pg.evaluate("""(()=>{const r=[...document.querySelectorAll('.lab-tag,.lab-part')].filter(e=>e.style.display!=='none').map(e=>e.getBoundingClientRect()); let n=0;
                  for(let i=0;i<r.length;i++)for(let j=i+1;j<r.length;j++){const a=r[i],b=r[j]; if(a.left<b.right-2&&a.right>b.left+2&&a.top<b.bottom-2&&a.bottom>b.top+2) n++;} return n})()""")
                if ov: bad.append((cam, ov))
            bad += pg.errs; await ctx.close()
            rec('B18', 'In every camera view, pin labels and part names never cover each other', not bad, bad)


        # ---------- B19 graphics driver reset mid-lesson ----------
        if want('B19'):
            bad = []
            ctx, pg = await newpage(b, storage=store_prog(BLINK), query='?quality=high')
            await pg.click('#run'); await pg.wait_for_timeout(600)
            await pg.evaluate("window._ext=document.querySelector('#lab3d canvas').getContext('webgl2').getExtension('WEBGL_lose_context'); _ext.loseContext()")
            await pg.wait_for_timeout(600); await pg.select_option('#boardSel', 'n33ble'); await pg.click('[data-cam="board"]')
            l0 = await S(pg)
            await pg.evaluate("_ext.restoreContext()"); await pg.wait_for_timeout(1500)
            f0 = (await LAB(pg))['frames']; await pg.click('[data-cam="parts"]'); await pg.wait_for_timeout(900); f1 = (await LAB(pg))['frames']
            if not l0['running'] or f1 <= f0: bad.append(('after reset', l0['running'], f0, f1))
            bad += [e for e in pg.errs if 'GPU stall' not in e and 'CONTEXT_LOST' not in e.upper()]; await ctx.close()
            rec('B19', 'Graphics driver reset (WebGL context lost, then restored): the program keeps running and the 3D view comes back', not bad, bad)

        # ---------- B20 missions only move on the Missions tab ----------
        if want('B20'):
            bad = []
            ctx, pg = await newpage(b, storage=store_prog(BLINK, {'fms-mission': 'blink'}))
            await pg.click('#run'); await wait_for(pg, "FMStudio.state().loops>=3", 15000); await pg.click('#stop')
            pr = (await S(pg))['progress']
            if pr.get('blink', 0) != 0: bad.append(('progress moved in Free build', pr))
            if await pg.evaluate("document.querySelector('#party').children.length"): bad.append('confetti in Free build')
            bad += pg.errs; await ctx.close()
            rec('B20', 'Running a program in Free build never completes mission steps or throws confetti', not bad, bad)

        # ---------- B21 pause during a delay freezes the timer ----------
        if want('B21'):
            bad = []
            ctx, pg = await newpage(b, storage=store_prog(prog([], [blk('delay', {'ms': '5000'}), blk('write', {'pin': '9', 'val': 'HIGH'})]), {'fms-speed': 'normal'}))
            await pg.click('#run'); await wait_for(pg, "FMStudio.lab().timer===true", 8000); await pg.wait_for_timeout(700)
            await pg.click('#pause'); await pg.wait_for_timeout(200)
            t1 = await pg.evaluate("document.querySelector('.lab-timer b').textContent"); await pg.wait_for_timeout(1500)
            t2 = await pg.evaluate("document.querySelector('.lab-timer b').textContent")
            if t1 != t2: bad.append(('timer moved while paused', t1, t2))
            await pg.click('#pause'); await pg.wait_for_timeout(1200)
            t3 = await pg.evaluate("document.querySelector('.lab-timer b').textContent")
            if int(t3.split()[0]) <= int(t2.split()[0]): bad.append(('timer did not resume', t2, t3))
            done = await wait_for(pg, "FMStudio.state().board.out['9']==='HIGH'", 9000)
            if not done: bad.append('program did not continue after the delay')
            bad += pg.errs; await ctx.close()
            rec('B21', 'Pause in the middle of delay(5000): the 3D timer freezes, Resume carries on from the same point', not bad, bad)
        await b.close()
    json.dump(RES, open(os.path.join(os.path.dirname(__file__), 'results_break.json'), 'w'), indent=1)
    print(f"\n{sum(r['ok'] for r in RES)} passed, {sum(not r['ok'] for r in RES)} failed")

if __name__ == '__main__':
    asyncio.run(main())
