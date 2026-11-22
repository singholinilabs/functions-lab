"""Function Machines Studio: automated test suite (Playwright + g++ compile check).
Run: python3 run_tests.py            -> prints a results table and writes results.json
"""
import asyncio, json, random, re, subprocess, sys, time, os, tempfile
from playwright.async_api import async_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
FILE = os.path.abspath(os.path.join(HERE, '..', 'Function Machines Studio.html'))
U = os.environ.get('FMS_URL') or ('file://' + FILE.replace(' ', '%20'))
RESULTS = []
ONLY = sys.argv[1:]

def rec(tid, name, ok, detail=''):
    RESULTS.append({'id': tid, 'name': name, 'ok': bool(ok), 'detail': str(detail)[:300]})
    print(('PASS ' if ok else 'FAIL ') + tid + ' ' + name + ('' if ok else '  :: ' + str(detail)[:300]), flush=True)

async def newpage(b, w=1366, h=900, storage=None, reduced=False):
    ctx = await b.new_context(viewport={'width': w, 'height': h}, accept_downloads=True,
                              reduced_motion='reduce' if reduced else 'no-preference')
    if storage is not None:
        await ctx.add_init_script("try{var nv=(performance.getEntriesByType&&performance.getEntriesByType('navigation')[0]||{}).type||(performance.navigation&&performance.navigation.type===1?'reload':'');if(nv!=='reload'&&nv!=='back_forward'&&sessionStorage.getItem('fms-seeded')!=='1'){localStorage.clear();" + ''.join(
            f"localStorage.setItem({json.dumps(k)},{json.dumps(v)});" for k, v in storage.items()) + "sessionStorage.setItem('fms-seeded','1');}}catch(e){}")
    pg = await ctx.new_page()
    pg.errs = []
    pg.on('pageerror', lambda e: pg.errs.append(str(e)))
    pg.on('console', lambda m: pg.errs.append(m.text) if m.type == 'error' else None)
    await pg.goto(U)
    await pg.wait_for_timeout(250)
    return ctx, pg

async def S(pg):
    return await pg.evaluate('FMStudio.state()')

def prog_storage(prog, extra=None):
    d = {'fms-prog': json.dumps(prog), 'fms-speed': json.dumps('turbo'), 'fms-tab': json.dumps('build')}
    if extra: d.update({k: json.dumps(v) for k, v in extra.items()})
    return d

def B(t, a, then=None, els=None):
    x = {'t': t, 'a': a}
    if t == 'if': x['then'] = then or []; x['else'] = els or []
    return x

async def wait_for(pg, js, timeout=15000):
    try:
        await pg.wait_for_function(js, timeout=timeout)
        return True
    except Exception:
        return False

async def answer_modal_if_any(pg):
    if await pg.is_visible('#modal'):
        await pg.click('#modalYes')

STUB = r'''
#define HIGH 1
#define LOW 0
#define INPUT 0
#define OUTPUT 1
#define A0 14
void pinMode(int,int){}
void digitalWrite(int,int){}
void analogWrite(int,int){}
int digitalRead(int){return 0;}
int analogRead(int){return 0;}
void delay(unsigned long){}
struct SerialT{ void begin(long){} template<class T> void println(T){} } Serial;
'''

def compile_ok(code):
    with tempfile.TemporaryDirectory() as d:
        p = os.path.join(d, 'sketch.cpp')
        open(p, 'w').write(STUB + code + '\nint main(){ setup(); loop(); return 0; }\n')
        r = subprocess.run(['g++', '-std=c++17', '-Wall', '-Werror', '-fsyntax-only', p], capture_output=True, text=True)
        return r.returncode == 0, r.stderr[-400:]

def want(tid):
    return not ONLY or tid in ONLY

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])

        # ---------- T01 load at three sizes, no errors, no overflow ----------
        if want('T01'):
            for (w, h) in [(1366, 768), (820, 1180), (390, 844)]:
                ctx, pg = await newpage(b, w, h, storage={})
                ov = await pg.evaluate('document.documentElement.scrollWidth')
                for t in ['missions', 'build', 'machines', 'quiz', 'notes']:
                    await pg.click(f'nav.tabs button[data-tab="{t}"]')
                    await pg.wait_for_timeout(120)
                    ov = max(ov, await pg.evaluate('document.documentElement.scrollWidth'))
                rec('T01', f'Loads with no errors and no sideways scroll at {w}px', not pg.errs and ov <= w, f'errs={pg.errs} scrollWidth={ov}')
                await ctx.close()

        # ---------- T02 tabs + keyboard arrows ----------
        if want('T02'):
            ctx, pg = await newpage(b, storage={})
            vis = {}
            for t, sel in [('missions', '#missionPanel'), ('build', '#editorPanel'), ('machines', '#machinePick'), ('quiz', '#quizTab'), ('notes', '#notesTab')]:
                await pg.click(f'nav.tabs button[data-tab="{t}"]'); vis[t] = await pg.is_visible(sel)
            await pg.focus('nav.tabs button[data-tab="notes"]'); await pg.keyboard.press('ArrowRight')
            st = await S(pg)
            rec('T02', 'Every tab shows its panel; arrow keys move between tabs', all(vis.values()) and st['tab'] == 'missions', f'{vis} tab={st["tab"]}')
            await ctx.close()

        # ---------- T03 levels change words, quiz and persist ----------
        if want('T03'):
            ctx, pg = await newpage(b, storage={})
            labels = {}
            for lv in ['explorer', 'builder', 'coder']:
                await pg.click(f'.levels button[data-lv="{lv}"]')
                labels[lv] = (await pg.text_content('#palette'), await pg.evaluate('document.body.className'))
            await pg.click('nav.tabs button[data-tab="quiz"]'); q_coder = await pg.text_content('#quiz')
            await pg.click('.levels button[data-lv="explorer"]'); q_exp = await pg.text_content('#quiz')
            await pg.wait_for_timeout(600)  # a real person takes longer than this to press reload
            dbg = await pg.evaluate("JSON.stringify([localStorage.getItem('fms-level'),localStorage.getItem('fms-tab')])")
            await pg.reload(); await pg.wait_for_timeout(200); st = await S(pg)
            dbg += await pg.evaluate("JSON.stringify([localStorage.getItem('fms-level'),localStorage.getItem('fms-tab')])")
            ok = ('Light switch' in labels['explorer'][0] and 'digitalWrite' in labels['builder'][0] and labels['coder'][1] == 'lv-coder'
                  and q_coder != q_exp and st['level'] == 'explorer' and st['tab'] == 'quiz')
            rec('T03', 'Levels change words, quiz questions and are remembered after reload', ok and not pg.errs, f'{st["level"]} {st["tab"]} {dbg} errs={pg.errs}')
            await ctx.close()

        # ---------- T04 editor operations ----------
        if want('T04'):
            ctx, pg = await newpage(b, storage={'fms-prog': json.dumps({'setup': [], 'loop': []}), 'fms-tab': json.dumps('build')})
            for t in ['pinMode', 'write', 'delay', 'begin', 'println', 'dread', 'aread', 'if']:
                await pg.click(f'#palette button[data-add="{t}"]')
            st = await S(pg); n_loop = len(st['prog']['loop'])
            ifid = st['prog']['loop'][-1]
            # target the YES branch of the if, add a write, check the if button is disabled there
            await pg.click('#editor .blk.decide button[data-act="target"] >> nth=0')
            dis = await pg.get_attribute('#palette button[data-add="if"]', 'disabled')
            await pg.click('#palette button[data-add="write"]')
            st = await S(pg); in_then = len(st['prog']['loop'][-1]['then'])
            # move first block down, then delete it
            first = st['prog']['loop'][0]['id']
            await pg.click(f'#editor button[data-act="down"][data-b="{first}"]')
            st2 = await S(pg); moved = st2['prog']['loop'][1]['id'] == first
            await pg.click(f'#editor button[data-act="del"][data-b="{first}"]')
            st3 = await S(pg); deleted = all(x['id'] != first for x in st3['prog']['loop'])
            # change a select and see the code change
            wid = [x for x in st3['prog']['loop'] if x['t'] == 'write'][0]['id']
            await pg.select_option(f'#editor select[data-b="{wid}"][data-k="pin"]', '11')
            code = await pg.evaluate('FMStudio.code()')
            ok = n_loop == 8 and dis is not None and in_then == 1 and moved and deleted and 'digitalWrite(11, HIGH);' in code
            rec('T04', 'Add every block, nest in if, move, delete, edit values', ok and not pg.errs, f'n={n_loop} dis={dis} then={in_then} moved={moved} del={deleted} errs={pg.errs}')
            await ctx.close()

        # ---------- T05 generated code compiles (g++ with Arduino stubs) ----------
        if want('T05'):
            ctx, pg = await newpage(b, storage={})
            fails = []
            missions = await pg.evaluate("Array.from(document.querySelectorAll('#mlist button')).map(b=>b.dataset.m)")
            for mid in missions:
                await pg.click(f'#mlist button[data-m="{mid}"]'); await pg.click('#loadStart'); await answer_modal_if_any(pg)
                code = await pg.evaluate('FMStudio.code()'); ok, err = compile_ok(code)
                if not ok: fails.append((mid, err))
            # random programs
            rnd = random.Random(7)
            types = ['pinMode', 'write', 'delay', 'begin', 'println', 'dread', 'aread', 'if']
            await pg.click('nav.tabs button[data-tab="build"]')
            for k in range(25):
                await pg.click('#newProg'); await answer_modal_if_any(pg)
                for i in range(rnd.randint(1, 9)):
                    if rnd.random() < 0.3: await pg.click('#editor button[data-act="target"][data-path="setup"]')
                    elif rnd.random() < 0.3: await pg.click('#editor button[data-act="target"][data-path="loop"]')
                    tt = rnd.choice(types)
                    if await pg.is_enabled(f'#palette button[data-add="{tt}"]'): await pg.click(f'#palette button[data-add="{tt}"]')
                    sels = await pg.query_selector_all('#editor select')
                    if sels:
                        s = rnd.choice(sels); opts = await s.evaluate('e=>Array.from(e.options).map(o=>o.value)')
                        await s.select_option(rnd.choice(opts))
                    if rnd.random() < 0.25:
                        tg = await pg.query_selector_all('#editor .blk.decide button[data-act="target"]')
                        if tg: await rnd.choice(tg).click()
                code = await pg.evaluate('FMStudio.code()'); ok, err = compile_ok(code)
                if not ok: fails.append(('random%d' % k, err, code))
            rec('T05', 'Generated Arduino code compiles with g++ (5 missions + 25 random programs)', not fails and not pg.errs, fails[:1] or pg.errs)
            await ctx.close()

        # ---------- T06 blink timing ----------
        if want('T06'):
            prog = {'setup': [B('pinMode', {'pin': '9', 'mode': 'OUTPUT'})], 'loop': [B('write', {'pin': '9', 'val': 'HIGH'}), B('delay', {'ms': '1000'}), B('write', {'pin': '9', 'val': 'LOW'}), B('delay', {'ms': '1000'})]}
            ctx, pg = await newpage(b, storage=prog_storage(prog))
            await pg.click('#run'); t0 = time.time()
            seq = []
            while time.time() - t0 < 6:
                st = await S(pg); seq.append((time.time() - t0, st['board']['out']['9'])); await pg.wait_for_timeout(50)
            # use the app's own clock: when each write really happened (the outside poll adds its own delay)
            ev = [e for e in (await S(pg))['events'] if e['t'] == 'write' and e['pin'] == 9]
            changes = [e['ms'] / 1000 for e in ev]
            gaps = [changes[i + 1] - changes[i] for i in range(len(changes) - 1)]
            mean = sum(gaps) / len(gaps) if gaps else 0
            ok = len(changes) >= 4 and all(0.9 <= g <= 1.35 for g in gaps) and 0.95 <= mean <= 1.2  # average must be right; small jitter allowed
            rec('T06', 'Blink: LED 9 toggles about once a second in Turbo (average 0.95 to 1.2 s)', ok and not pg.errs, f'gaps={[round(g,2) for g in gaps]}')
            await ctx.close()

        # ---------- T07 pause / step / resume / stop / run-again ----------
        if want('T07'):
            prog = {'setup': [B('pinMode', {'pin': '9', 'mode': 'OUTPUT'})], 'loop': [B('write', {'pin': '9', 'val': 'HIGH'}), B('delay', {'ms': '250'}), B('write', {'pin': '9', 'val': 'LOW'}), B('delay', {'ms': '250'})]}
            ctx, pg = await newpage(b, storage=prog_storage(prog))
            await pg.click('#run'); await pg.wait_for_timeout(1200)
            await pg.click('#pause'); await pg.wait_for_timeout(300)
            a = (await S(pg))['events']; await pg.wait_for_timeout(1200); bb = (await S(pg))['events']
            paused_ok = len(a) == len(bb)
            cur0 = (await S(pg))['cur']
            await pg.click('#step'); await pg.wait_for_timeout(900)
            cur1 = (await S(pg))['cur']
            await pg.click('#step'); await pg.wait_for_timeout(900)
            cur2 = (await S(pg))['cur']
            step_ok = cur0 != cur1 and cur1 != cur2 and (await S(pg))['paused']
            await pg.click('#pause'); await pg.wait_for_timeout(1200)
            resumed = len((await S(pg))['events']) > len(bb)
            await pg.click('#stop'); st = await S(pg); stopped = not st['running']
            await pg.click('#run'); await pg.wait_for_timeout(800); again = (await S(pg))['running']
            # Step from a stopped program starts paused and runs exactly one statement
            await pg.click('#stop'); await pg.click('#step'); await pg.wait_for_timeout(900); st = await S(pg)
            step_from_stop = st['running'] and st['paused'] and st['cur'] is not None
            ok = paused_ok and step_ok and resumed and stopped and again and step_from_stop
            rec('T07', 'Pause freezes, Step runs one line, Resume, Stop, Run again at once, Step from stopped', ok and not pg.errs,
                f'paused={paused_ok} step={step_ok} ({cur0},{cur1},{cur2}) resumed={resumed} stopped={stopped} again={again} stepStop={step_from_stop} errs={pg.errs}')
            await ctx.close()

        # ---------- T08 restart during delay leaves no stale state ----------
        if want('T08'):
            prog = {'setup': [B('pinMode', {'pin': '9', 'mode': 'OUTPUT'})], 'loop': [B('write', {'pin': '9', 'val': 'HIGH'}), B('delay', {'ms': '3000'}), B('write', {'pin': '10', 'val': 'HIGH'})]}
            ctx, pg = await newpage(b, storage=prog_storage(prog))
            await pg.click('#run'); await pg.wait_for_timeout(900)
            await pg.click('#run'); await pg.wait_for_timeout(150)
            st = await S(pg); fresh = st['board']['mode']['9'] in ('INPUT', 'OUTPUT') and st['board']['out']['10'] == 'LOW'
            await pg.wait_for_timeout(2600)
            st2 = await S(pg); no_stale = st2['board']['out']['10'] == 'LOW'
            rec('T08', 'Restart during a delay starts clean; the old run never writes again', fresh and no_stale and not pg.errs, f'{st["board"]["out"]} {st2["board"]["out"]}')
            await ctx.close()

        # ---------- T09 button lamp ----------
        if want('T09'):
            prog = {'setup': [B('pinMode', {'pin': '9', 'mode': 'OUTPUT'}), B('pinMode', {'pin': '2', 'mode': 'INPUT'})], 'loop': [B('dread', {'pin': '2'}), B('if', {'left': 'pressed', 'op': '==', 'right': 'HIGH'}, [B('write', {'pin': '9', 'val': 'HIGH'})], [B('write', {'pin': '9', 'val': 'LOW'})])]}
            ctx, pg = await newpage(b, storage=prog_storage(prog))
            await pg.click('#run'); await pg.wait_for_timeout(1500)
            off1 = (await S(pg))['board']['out']['9']
            await pg.dispatch_event('#hold', 'pointerdown'); await pg.wait_for_timeout(1500)
            on = (await S(pg))['board']['out']['9']
            await pg.dispatch_event('#hold', 'pointerup'); await pg.wait_for_timeout(1500)
            off2 = (await S(pg))['board']['out']['9']
            rec('T09', 'Button lamp: LED follows the button (hold and release)', (off1, on, off2) == ('LOW', 'HIGH', 'LOW') and not pg.errs, (off1, on, off2))
            await ctx.close()

        # ---------- T10 machine picture and returned value always agree ----------
        if want('T10'):
            ctx, pg = await newpage(b, storage={'fms-tab': json.dumps('machines')})
            await pg.click('#fbtns .fbtn[data-f="digitalRead"]'); await pg.click('#run'); await pg.wait_for_timeout(450)
            await pg.dispatch_event('#hold', 'pointerdown')
            await wait_for(pg, "!FMStudio.state().act", 10000)
            scene = await pg.evaluate("[...document.querySelectorAll('#mc text')].map(t=>t.textContent).join('|')")
            val = await pg.text_content('#v_pressed')
            await pg.dispatch_event('#hold', 'pointerup')
            agree = ('LOW (0)' in scene and val == '0') or ('HIGH (1)' in scene and val == '1')
            rec('T10', 'Pressing during a digitalRead animation: picture and answer agree (old bug C)', agree and not pg.errs, f'scene has LOW={"LOW (0)" in scene} HIGH={"HIGH (1)" in scene} val={val}')
            await ctx.close()

        # ---------- T11 night light ----------
        if want('T11'):
            prog = {'setup': [B('pinMode', {'pin': '9', 'mode': 'OUTPUT'}), B('begin', {'speed': '9600'})], 'loop': [B('aread', {'pin': 'A0'}), B('println', {'v': 'light'}), B('if', {'left': 'light', 'op': '<', 'right': '300'}, [B('write', {'pin': '9', 'val': 'HIGH'})], [B('write', {'pin': '9', 'val': 'LOW'})]), B('delay', {'ms': '100'})]}
            ctx, pg = await newpage(b, storage=prog_storage(prog))
            await pg.click('#bright'); await pg.click('#run'); await pg.wait_for_timeout(1800)
            bright = (await S(pg))['board']['out']['9']
            await pg.click('#dark'); await pg.wait_for_timeout(1800)
            dark = (await S(pg))['board']['out']['9']
            serial = (await pg.text_content('#serial')).split('\n')
            nums = [int(x) for x in serial if x.strip().isdigit()]
            ok = bright == 'LOW' and dark == 'HIGH' and nums and max(nums) > 800 and min(nums) < 100
            rec('T11', 'Night light: dark turns LED on, bright turns it off, Serial prints the readings', ok and not pg.errs, f'{bright} {dark} nums={nums[:3]}..{nums[-3:]}')
            await ctx.close()

        # ---------- T12 serial rules ----------
        if want('T12'):
            prog = {'setup': [], 'loop': [B('println', {'v': '"Hello"'}), B('delay', {'ms': '100'})]}
            ctx, pg = await newpage(b, storage=prog_storage(prog))
            await pg.click('#run'); await pg.wait_for_timeout(1200)
            nothing = (await pg.text_content('#serial')) == ''
            lint = ' '.join(await pg.evaluate('FMStudio.lint()'))
            await pg.click('#stop')
            prog2 = {'setup': [B('begin', {'speed': '9600'})], 'loop': [B('println', {'v': '"Hello"'}), B('delay', {'ms': '100'})]}
            await ctx.close(); ctx, pg = await newpage(b, storage=prog_storage(prog2))
            await pg.click('#run'); await pg.wait_for_timeout(900)
            clean = 'Hello' in await pg.text_content('#serial')
            await pg.select_option('#mbaud', '115200'); await pg.click('#clear'); await pg.wait_for_timeout(900)
            garbled = await pg.text_content('#serial'); garbled_ok = garbled and 'Hello' not in garbled
            ok = nothing and 'Serial.begin' in lint and clean and garbled_ok
            rec('T12', 'Serial: nothing before begin (with warning), clean at same baud, rubbish at different baud', ok and not pg.errs, f'nothing={nothing} clean={clean} garbled={garbled[:20]!r}')
            await ctx.close()

        # ---------- T13 code checker ----------
        if want('T13'):
            ctx, pg = await newpage(b, storage=prog_storage({'setup': [], 'loop': [B('write', {'pin': '9', 'val': 'HIGH'}), B('write', {'pin': '9', 'val': 'LOW'})]}))
            l1 = ' '.join(await pg.evaluate('FMStudio.lint()'))
            await ctx.close()
            ctx, pg = await newpage(b, storage=prog_storage({'setup': [B('pinMode', {'pin': '2', 'mode': 'OUTPUT'})], 'loop': []}))
            l2 = ' '.join(await pg.evaluate('FMStudio.lint()'))
            ok = 'pinMode(9, OUTPUT)' in l1 and 'delay' in l1 and 'loop() is empty' in l2 and 'INPUT' in l2
            rec('T13', 'Code checker warns: missing pinMode, no delay between on/off, empty loop, button pin as OUTPUT', ok, f'l1={l1[:120]} | l2={l2[:120]}')
            await ctx.close()

        # ---------- T14 empty loop stays responsive ----------
        if want('T14'):
            ctx, pg = await newpage(b, storage=prog_storage({'setup': [B('pinMode', {'pin': '9', 'mode': 'OUTPUT'})], 'loop': []}))
            await pg.click('#run'); await pg.wait_for_timeout(1500)
            t0 = time.time(); await pg.evaluate('1+1'); dt = time.time() - t0
            st = await S(pg); msg = await pg.text_content('#status')
            rec('T14', 'Empty loop() keeps running without freezing the page', st['running'] and dt < 0.5 and 'empty' in msg and not pg.errs, f'dt={dt:.3f} msg={msg[:60]}')
            await ctx.close()

        # ---------- T15 mission UI: locking, confirm modal, persistence ----------
        if want('T15'):
            ctx, pg = await newpage(b, storage={'fms-speed': json.dumps('turbo')})
            locked = await pg.text_content('#mbody')
            await pg.click('#editor button[data-act="del"] >> nth=0')
            before = (await S(pg))['prog']
            await pg.click('#loadStart'); modal = await pg.is_visible('#modal'); await pg.click('#modalNo')
            kept = (await S(pg))['prog'] == before
            await pg.click('#loadStart'); await pg.click('#modalYes')
            replaced = len((await S(pg))['prog']['setup']) == 1
            await pg.click('#run'); ok2 = await wait_for(pg, "FMStudio.state().progress.blink>=1", 9000)
            await pg.click('#stop'); await pg.reload(); await pg.wait_for_timeout(200)
            kept_progress = (await S(pg))['progress'].get('blink', 0) >= 1
            ok = 'Unlocks after the step above' in locked and modal and kept and replaced and ok2 and kept_progress
            rec('T15', 'Missions: steps lock, confirm before replacing, Use step completes, progress survives reload', ok and not pg.errs, f'modal={modal} kept={kept} replaced={replaced} use={ok2} persist={kept_progress}')
            await ctx.close()

        # ---------- T16 every mission can be completed end to end ----------
        if want('T16'):
            sols = {
                'blink': [({'setup': [B('pinMode', {'pin': '9', 'mode': 'OUTPUT'}), B('pinMode', {'pin': '11', 'mode': 'OUTPUT'})], 'loop': [B('write', {'pin': '9', 'val': 'HIGH'}), B('write', {'pin': '11', 'val': 'HIGH'}), B('delay', {'ms': '250'}), B('write', {'pin': '9', 'val': 'LOW'}), B('write', {'pin': '11', 'val': 'LOW'}), B('delay', {'ms': '250'})]}, None)],
                'button': [
                    ({'setup': [B('pinMode', {'pin': '9', 'mode': 'OUTPUT'}), B('pinMode', {'pin': '2', 'mode': 'INPUT'})], 'loop': [B('dread', {'pin': '2'}), B('if', {'left': 'pressed', 'op': '==', 'right': 'HIGH'}, [B('write', {'pin': '9', 'val': 'HIGH'})], [B('write', {'pin': '9', 'val': 'LOW'})])]}, 'hold'),
                    ({'setup': [B('pinMode', {'pin': '9', 'mode': 'OUTPUT'}), B('pinMode', {'pin': '2', 'mode': 'INPUT'})], 'loop': [B('dread', {'pin': '2'}), B('if', {'left': 'pressed', 'op': '==', 'right': 'HIGH'}, [B('write', {'pin': '9', 'val': 'LOW'})], [B('write', {'pin': '9', 'val': 'HIGH'})])]}, 'hold'),
                    ({'setup': [B('pinMode', {'pin': '9', 'mode': 'OUTPUT'}), B('pinMode', {'pin': '11', 'mode': 'OUTPUT'}), B('pinMode', {'pin': '2', 'mode': 'INPUT'})], 'loop': [B('dread', {'pin': '2'}), B('if', {'left': 'pressed', 'op': '==', 'right': 'HIGH'}, [B('write', {'pin': '9', 'val': 'HIGH'}), B('write', {'pin': '11', 'val': 'LOW'})], [B('write', {'pin': '9', 'val': 'LOW'}), B('write', {'pin': '11', 'val': 'HIGH'})])]}, 'hold')],
                'night': [({'setup': [B('pinMode', {'pin': '9', 'mode': 'OUTPUT'}), B('pinMode', {'pin': '11', 'mode': 'OUTPUT'}), B('begin', {'speed': '9600'})], 'loop': [B('aread', {'pin': 'A0'}), B('println', {'v': 'light'}), B('if', {'left': 'light', 'op': '<', 'right': '500'}, [B('write', {'pin': '9', 'val': 'HIGH'}), B('write', {'pin': '11', 'val': 'LOW'})], [B('write', {'pin': '9', 'val': 'LOW'}), B('write', {'pin': '11', 'val': 'HIGH'})]), B('delay', {'ms': '100'})]}, 'darkbright')],
                'traffic': [({'setup': [B('pinMode', {'pin': '9', 'mode': 'OUTPUT'}), B('pinMode', {'pin': '10', 'mode': 'OUTPUT'}), B('pinMode', {'pin': '11', 'mode': 'OUTPUT'})], 'loop': [B('write', {'pin': '11', 'val': 'HIGH'}), B('delay', {'ms': '5000'}), B('write', {'pin': '11', 'val': 'LOW'}), B('write', {'pin': '10', 'val': 'HIGH'}), B('delay', {'ms': '250'}), B('write', {'pin': '10', 'val': 'LOW'}), B('delay', {'ms': '250'}), B('write', {'pin': '10', 'val': 'HIGH'}), B('delay', {'ms': '250'}), B('write', {'pin': '10', 'val': 'LOW'}), B('write', {'pin': '9', 'val': 'HIGH'}), B('delay', {'ms': '1000'}), B('write', {'pin': '9', 'val': 'LOW'})]}, None)],
                'chat': [({'setup': [B('begin', {'speed': '9600'})], 'loop': [B('println', {'v': '"Kia ora"'}), B('aread', {'pin': 'A0'}), B('println', {'v': 'light'}), B('delay', {'ms': '100'})]}, 'baud')],
            }
            for mid, phases in sols.items():
                ctx = None; done = 0; dbg = ''
                for prog, action in phases:
                    if ctx: await ctx.close()
                    prog_store = prog_storage(prog, {'fms-mission': mid, 'fms-tab': 'missions'})
                    if done: prog_store['fms-progress'] = json.dumps({mid: done})
                    ctx, pg = await newpage(b, storage=prog_store)
                    await pg.click('#run')
                    if action == 'hold':
                        for _ in range(2):
                            await pg.wait_for_timeout(900); await pg.dispatch_event('#hold', 'pointerdown'); await pg.wait_for_timeout(1300); await pg.dispatch_event('#hold', 'pointerup')
                        await pg.wait_for_timeout(1200)
                    elif action == 'darkbright':
                        await pg.click('#dark'); await pg.wait_for_timeout(1800); await pg.click('#bright'); await pg.wait_for_timeout(1800)
                    elif action == 'baud':
                        await pg.wait_for_timeout(1000); await pg.select_option('#mbaud', '115200'); await pg.wait_for_timeout(1000); await pg.select_option('#mbaud', '9600'); await pg.wait_for_timeout(1000)
                    else:
                        await pg.wait_for_timeout(200)
                    await wait_for(pg, f"(FMStudio.state().progress['{mid}']||0)>={min(3, done + 3)}", 14000)
                    done = (await S(pg))['progress'].get(mid, 0); dbg += f'{done},'
                rec('T16', f'Mission "{mid}" can be completed (Use, Modify, Create)', done == 3 and not pg.errs, f'progress={dbg} errs={pg.errs}')
                await ctx.close()

        # ---------- T17 machines tab ----------
        if want('T17'):
            ctx, pg = await newpage(b, storage={'fms-tab': json.dumps('machines')})
            fns = await pg.evaluate("Array.from(document.querySelectorAll('#fbtns .fbtn')).map(b=>b.dataset.f)")
            bad = []
            for f in fns:
                await pg.click(f'#fbtns .fbtn[data-f="{f}"]')
                if f == 'delay': await pg.select_option('#args select[data-i="0"]', '500')
                await pg.click('#run'); busy_dis = await pg.is_disabled('#run')
                done = await wait_for(pg, "!FMStudio.state().act", 12000)
                if not (busy_dis and done): bad.append(f)
            # switch tab mid-run stops cleanly
            await pg.click('#fbtns .fbtn[data-f="analogRead"]'); await pg.click('#run'); await pg.wait_for_timeout(300)
            await pg.click('nav.tabs button[data-tab="build"]'); await pg.wait_for_timeout(1500)
            st = await S(pg)
            rec('T17', 'Machines tab: all 7 functions run; Run locks while busy; leaving the tab mid-run stops cleanly', not bad and st['act'] is None and not pg.errs, f'bad={bad} act={st["act"]} errs={pg.errs}')
            await ctx.close()

        # ---------- T18 quiz ----------
        if want('T18'):
            ctx, pg = await newpage(b, storage={'fms-tab': json.dumps('quiz')})
            ok_all = True
            for lv in ['explorer', 'builder', 'coder']:
                await pg.click(f'.levels button[data-lv="{lv}"]')
                n = await pg.evaluate("document.querySelectorAll('#quiz .qitem').length")
                key = await pg.evaluate('FMStudio.quizKey()')
                firsts = set()
                for i in range(n):
                    firsts.add(await pg.text_content(f'#quiz .qitem >> nth={i} >> .opt >> nth=0') == key[i])
                    await pg.click(f'#quiz .qitem >> nth={i} >> .opt:text-is("{key[i]}")')
                ok_all &= (firsts != {True})
                score = await pg.text_content('#qscore')
                ok_all &= (f'{n} / {n}' in score)
            await pg.click('#qagain'); reset = (await pg.text_content('#qscore')) == ''
            rec('T18', 'Quiz: every level scores correctly and Try again resets', ok_all and reset and not pg.errs, f'reset={reset}')
            await ctx.close()

        # ---------- T19 corrupted storage ----------
        if want('T19'):
            ctx, pg = await newpage(b, storage={'fms-prog': '{not json', 'fms-level': '"wizard"', 'fms-progress': '[1,2', 'fms-speed': '"warp"', 'fms-tab': '"nowhere"', 'fms-mission': '42'})
            st = await S(pg)
            ok = st['level'] == 'builder' and st['speed'] == 'normal' and st['tab'] == 'missions' and st['mission'] == 'blink' and len(st['prog']['loop']) > 0
            # malicious-looking stored program is sanitised
            ctx2, pg2 = await newpage(b, storage={'fms-prog': json.dumps({'setup': [{'t': 'write', 'a': {'pin': '<img src=x onerror=alert(1)>', 'val': 'HIGH'}}, {'t': 'evil'}], 'loop': [{'t': 'if', 'a': {'left': 'pressed', 'op': '<', 'right': 'zzz'}, 'then': [{'t': 'if', 'a': {}}], 'else': 'x'}]})})
            st2 = await S(pg2)
            safe = st2['prog']['setup'][0]['a']['pin'] == '9' and len(st2['prog']['setup']) == 1 and st2['prog']['loop'][0]['a']['op'] == '==' and st2['prog']['loop'][0]['then'] == [] and not await pg2.query_selector('#editor img')
            rec('T19', 'Bad or tampered saved data is ignored or cleaned, never breaks the page', ok and safe and not pg.errs and not pg2.errs, f'{st["level"]},{st["speed"]},{st["tab"]},{st["mission"]} safe={safe}')
            await ctx.close(); await ctx2.close()

        # ---------- T20 export ----------
        if want('T20'):
            ctx, pg = await newpage(b, storage={})
            async with pg.expect_download() as dl:
                await pg.click('#dlCode')
            d = await dl.value; path = await d.path(); content = open(path).read()
            code = await pg.evaluate('FMStudio.code()')
            await pg.click('#copyCode'); await pg.wait_for_timeout(200); toast = await pg.text_content('#toast')
            rec('T20', 'Download gives my_sketch.ino with the exact code; Copy shows a result message', d.suggested_filename == 'my_sketch.ino' and content == code and toast and not pg.errs, f'{d.suggested_filename} toast={toast}')
            await ctx.close()

        # ---------- T21 accessibility basics ----------
        if want('T21'):
            ctx, pg = await newpage(b, storage={}, reduced=True)
            unnamed = await pg.evaluate("Array.from(document.querySelectorAll('button,select,input')).filter(e=>e.offsetParent!==null).filter(e=>!(e.getAttribute('aria-label')||e.textContent.trim()||(e.labels&&e.labels.length)||e.title)).map(e=>e.outerHTML.slice(0,80))")
            await pg.focus('#hold'); await pg.keyboard.down(' '); held = (await S(pg))['held']; await pg.keyboard.up(' '); released = not (await S(pg))['held']
            await pg.select_option('#speed', 'normal'); await pg.click('#run'); t0 = time.time()
            got = await wait_for(pg, "FMStudio.state().events.length>=2", 8000)
            rec('T21', 'Accessible names on all controls; keyboard holds the button; reduced-motion runs quickly', not unnamed and held and released and got and not pg.errs, f'unnamed={unnamed[:3]} held={held} rel={released} fast={time.time()-t0:.1f}s')
            await ctx.close()

        # ---------- T22 random stress test ----------
        if want('T22'):
            ctx, pg = await newpage(b, storage={'fms-speed': json.dumps('fast')})
            rnd = random.Random(11); viol = []
            sels = ['#run', '#pause', '#step', '#stop', '#hold', '#dark', '#bright', '#clear', 'nav.tabs button[data-tab="missions"]', 'nav.tabs button[data-tab="build"]', 'nav.tabs button[data-tab="machines"]',
                    'nav.tabs button[data-tab="quiz"]', '.levels button[data-lv="explorer"]', '.levels button[data-lv="coder"]', '.levels button[data-lv="builder"]', '#palette button[data-add="write"]',
                    '#palette button[data-add="if"]', '#palette button[data-add="delay"]', '#editor button[data-act="del"]', '#editor button[data-act="up"]', '#editor button[data-act="down"]', '#editor button[data-act="target"]',
                    '#fbtns .fbtn', '#mlist button', '#loadStart', '#newProg', '#editor button[data-act="explain"]']
            for i in range(400):
                if await pg.is_visible('#modal'):
                    await pg.click(rnd.choice(['#modalYes', '#modalNo'])); continue
                s = rnd.choice(sels)
                els = [e for e in await pg.query_selector_all(s) if await e.is_visible() and await e.is_enabled()]
                if els:
                    try: await rnd.choice(els).click(timeout=800)
                    except Exception: pass
                if rnd.random() < 0.1:
                    sl = [e for e in await pg.query_selector_all('#editor select, #args select, #speed, #mbaud') if await e.is_visible() and await e.is_enabled()]
                    if sl:
                        e = rnd.choice(sl); opts = await e.evaluate('e=>Array.from(e.options).map(o=>o.value)'); await e.select_option(rnd.choice(opts))
                await pg.wait_for_timeout(rnd.choice([10, 40, 120]))
                st = await S(pg)
                if st['running'] and st['tab'] not in ('missions', 'build'): viol.append(('running on', st['tab']))
                if st['act'] == 'single' and st['tab'] != 'machines': viol.append(('single off tab', st['tab']))
            code = await pg.evaluate('FMStudio.code()'); comp, err = compile_ok(code)
            rec('T22', '400 random clicks: no errors, no runaway runs, code still compiles', not pg.errs and not viol and comp, f'errs={pg.errs[:2]} viol={viol[:3]} compile={comp}')
            await ctx.close()

        # ---------- T23 content rules ----------
        if want('T23'):
            html = open(FILE, encoding='utf-8').read()
            ok = '—' not in html and 'Created by Parminder Singh · Technology Education New Zealand (TENZ)' in html and '© 2026 Parminder Singh, TENZ · CC BY-NC 4.0' in html and 'MIT License' in html
            rec('T23', 'No em dashes; credit line, CC BY-NC 4.0 and MIT notices present', ok)

        # ---------- T24 hiding the page pauses a running program ----------
        if want('T24'):
            prog = {'setup': [], 'loop': [B('delay', {'ms': '250'})]}
            ctx, pg = await newpage(b, storage=prog_storage(prog))
            await pg.click('#run'); await pg.wait_for_timeout(500)
            await pg.evaluate("Object.defineProperty(document,'hidden',{configurable:true,get:()=>true}); document.dispatchEvent(new Event('visibilitychange'))")
            st = await S(pg)
            rec('T24', 'Switching away from the page pauses the program', st['paused'] and st['running'] and not pg.errs, st['paused'])
            await ctx.close()


        # ---------- T25 the ? button opens the right machine with the block's own inputs ----------
        if want('T25'):
            prog = {'setup': [], 'loop': [B('delay', {'ms': '5000'}), B('println', {'v': 'light'}), B('write', {'pin': '11', 'val': 'LOW'})]}
            ctx, pg = await newpage(b, storage=prog_storage(prog))
            bad = []
            for i, (fn, vals) in enumerate([('delay', ['5000']), ('Serial.println', ['light']), ('digitalWrite', ['11', 'LOW'])]):
                await pg.click('nav.tabs button[data-tab="build"]')
                await pg.click(f'#editor button[data-act="explain"] >> nth={i}')
                st = await S(pg)
                shown = await pg.evaluate("Array.from(document.querySelectorAll('#args select')).map(s=>s.value)")
                pressed = await pg.get_attribute(f'#fbtns .fbtn[data-f="{fn}"]', 'aria-pressed')
                if st['tab'] != 'machines' or shown != vals or pressed != 'true': bad.append((fn, shown))
            rec('T25', 'The ? on a block opens that machine with the same inputs shown and used', not bad and not pg.errs, bad)
            await ctx.close()

        # ---------- T26 HTML validates ----------
        if want('T26'):
            r = subprocess.run(['npx', '--yes', 'html-validate@8', FILE], capture_output=True, text=True, cwd=HERE)
            errs = [l for l in (r.stdout + r.stderr).splitlines() if ' error ' in l and 'no-inline-style' not in l]
            rec('T26', 'HTML passes html-validate (style-only rules aside)', not errs, errs[:5])

        # ---------- T27 nothing animates while idle (battery friendly) ----------
        if want('T27'):
            ctx = await b.new_context(viewport={'width': 1366, 'height': 900})
            await ctx.add_init_script("window.__raf=0; const o=window.requestAnimationFrame.bind(window); window.requestAnimationFrame=f=>{window.__raf++; return o(f);};")
            pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.goto(U); await pg.wait_for_timeout(1500)
            a = await pg.evaluate('window.__raf'); await pg.wait_for_timeout(3000); bb = await pg.evaluate('window.__raf')
            rec('T27', 'No animation frames are used while nothing is running (old version spun gears forever)', bb - a == 0 and not errs, f'frames in 3 s idle: {bb-a}')
            await ctx.close()

        # ================= Board-output tests (bug reported 17 Nov: "input goes in, nothing is shown") =================
        async def mrun(pg, fn, vals, timeout=20000):
            await pg.click(f'#fbtns .fbtn[data-f="{fn}"]')
            for i, v in enumerate(vals):
                await pg.select_option(f'#args select[data-i="{i}"]', v)
            await pg.click('#run')
            await wait_for(pg, "FMStudio.state().act==='single'", 3000)
            return await wait_for(pg, "FMStudio.state().act===null", timeout)
        OUTJS = "(()=>{const o=document.querySelector('#mc [data-result]'); const g=document.querySelector('#mc'); if(!o) return null; const r=o.getBoundingClientRect(), s=g.getBoundingClientRect(); return {res:o.dataset.result, n:o.childNodes.length, inside: r.width>0 && r.left>=s.left-1 && r.right<=s.right+1 && r.top>=s.top-1 && r.bottom<=s.bottom+1, leds:[...o.querySelectorAll('[data-led]')].map(e=>[e.dataset.led,e.dataset.state]), modes:[...o.querySelectorAll('[data-mode]')].map(e=>[e.dataset.mode,e.textContent])}})()"
        WORLDJS = "(p)=>{const e=document.querySelectorAll('#world path')[0]; return null}"
        async def world_led(pg, p):
            return await pg.evaluate("p=>{const leds=[...document.querySelectorAll('#world path[fill]')].filter(x=>x.getAttribute('d').startsWith('M270')); const i=[9,10,11].indexOf(p); return leds[i].getAttribute('fill')}", p)
        ON = {9: '#ff4a4f', 10: '#ffb020', 11: '#3ddc84'}

        # ---------- T28 the reported bug ----------
        if want('T28'):
            bad = []
            for vw, vh in [(390, 844), (1366, 900)]:
                ctx, pg = await newpage(b, vw, vh, storage={'fms-tab': json.dumps('machines'), 'fms-speed': json.dumps('fast')})
                for pin in ['9', '10', '11']:
                    ok = await mrun(pg, 'digitalWrite', [pin, 'HIGH'])
                    st = await S(pg); out = await pg.evaluate(OUTJS); fill = (await world_led(pg, int(pin))).lower()
                    stat = await pg.get_attribute('#status', 'class')
                    if not ok or st['board']['out'][pin] != 'HIGH' or st['board']['mode'][pin] != 'OUTPUT' or fill != ON[int(pin)] \
                       or not out or out['res'] != 'digitalWrite' or [pin, 'on'] not in out['leds'] or 'warn' in stat or not out['inside']:
                        bad.append((vw, pin, st['board'], fill, out, stat))
                bad += [(vw, e) for e in pg.errs]
                await ctx.close()
            rec('T28', 'Machines tab: digitalWrite(pin, HIGH) lights the LED on the board AND in the output panel (phone + desktop)', not bad, bad[:3])

        # ---------- T29 every machine x every input x both board starts x phone + desktop ----------
        if want('T29'):
            bad = []; runs = 0
            for vw, vh in [(390, 844), (1366, 900)]:
                for mode in ['ready', 'blank']:
                    ctx, pg = await newpage(b, vw, vh, storage={'fms-tab': json.dumps('machines'), 'fms-speed': json.dumps('fast'), 'fms-bmode': json.dumps(mode)})
                    st = await S(pg)
                    if st['bmode'] != mode or st['narrow'] != (vw <= 640): bad.append(('setup', vw, mode, st['bmode'], st['narrow']))
                    mdl = {'mode': {'9': 'OUTPUT' if mode == 'ready' else 'INPUT', '10': 'OUTPUT' if mode == 'ready' else 'INPUT', '11': 'OUTPUT' if mode == 'ready' else 'INPUT', '2': 'INPUT'},
                           'out': {'9': 'LOW', '10': 'LOW', '11': 'LOW'}, 'serial': 9600 if mode == 'ready' else None}
                    if st['board']['mode'] != mdl['mode'] or st['board']['serial'] != mdl['serial']: bad.append(('start state', vw, mode, st['board']))
                    cases = [('pinMode', [p, md]) for p in ['9', '10', '11', '2'] for md in ['INPUT', 'OUTPUT']] + [('pinMode', ['9', 'OUTPUT']), ('pinMode', ['10', 'OUTPUT']), ('pinMode', ['11', 'OUTPUT']), ('pinMode', ['2', 'INPUT'])]
                    cases += [('digitalWrite', [p, v]) for p in ['9', '10', '11'] for v in ['HIGH', 'LOW', 'HIGH']]
                    cases += [('Serial.println', ['"Hello"'])]
                    cases += [('Serial.begin', ['115200']), ('Serial.println', ['"Kia ora"']), ('Serial.begin', ['9600']), ('Serial.println', ['"Kia ora"']), ('Serial.println', ['light'])]
                    cases += [('digitalRead', ['2'], 'hold'), ('digitalRead', ['2'], 'free'), ('analogRead', ['A0'], 'dark'), ('analogRead', ['A0'], 'bright'), ('Serial.println', ['pressed']), ('Serial.println', ['light'])]
                    cases += [('delay', [ms]) for ms in ['100', '250', '500', '1000', '2000', '3000', '5000']]
                    lights = {}
                    for c in cases:
                        fn, vals = c[0], c[1]; extra = c[2] if len(c) > 2 else None
                        if extra == 'dark': await pg.click('#dark')
                        if extra == 'bright': await pg.click('#bright')
                        lines0 = await pg.evaluate("document.querySelector('#serial').textContent.split('\\n').filter(Boolean).length")
                        if extra == 'hold':
                            await pg.click(f'#fbtns .fbtn[data-f="{fn}"]')
                            await pg.dispatch_event('#hold', 'pointerdown'); await pg.click('#run')
                            await wait_for(pg, "FMStudio.state().act==='single'", 3000); await pg.wait_for_timeout(150)
                            ok = await wait_for(pg, "FMStudio.state().act===null", 20000); await pg.dispatch_event('#hold', 'pointerup')
                        else:
                            ok = await mrun(pg, fn, vals, 20000 + (int(vals[0]) if fn == 'delay' else 0))
                        runs += 1
                        st = await S(pg); out = await pg.evaluate(OUTJS); bd = st['board']
                        statustxt = (await pg.inner_text('#status')).strip()
                        exp_res = fn
                        # update the model
                        if fn == 'pinMode': mdl['mode'][vals[0]] = vals[1]
                        if fn == 'digitalWrite': mdl['out'][vals[0]] = vals[1]
                        if fn == 'Serial.begin': mdl['serial'] = int(vals[0])
                        prob = []
                        if not ok: prob.append('did not finish')
                        if not statustxt: prob.append('empty status')
                        if not out or out['res'] != exp_res or out['n'] < 2: prob.append(('no output shown', out))
                        elif not out['inside']: prob.append('output drawn outside the picture')
                        if bd['mode'] != mdl['mode'] or bd['out'] != mdl['out'] or bd['serial'] != mdl['serial']: prob.append(('board', bd, mdl))
                        if fn == 'digitalWrite' and out:
                            p = vals[0]; want_s = 'on' if mdl['out'][p] == 'HIGH' and mdl['mode'][p] == 'OUTPUT' else 'dim' if mdl['out'][p] == 'HIGH' else 'off'
                            if [p, want_s] not in out['leds']: prob.append(('panel LED', p, want_s, out['leds']))
                            fill = (await world_led(pg, int(p))).lower()
                            if (want_s == 'on') != (fill == ON[int(p)]): prob.append(('board LED', p, want_s, fill))
                        if fn == 'pinMode' and out and [vals[0], vals[1]] not in out['modes']: prob.append(('panel mode', out['modes']))
                        if fn == 'digitalRead':
                            want_v = 1 if (extra == 'hold' and mdl['mode']['2'] == 'INPUT') else 0
                            if bd['vars']['pressed'] != want_v: prob.append(('pressed', bd['vars']['pressed'], want_v))
                        if fn == 'analogRead':
                            lights[extra] = bd['vars']['light']
                            if not isinstance(bd['vars']['light'], int) or not 0 <= bd['vars']['light'] <= 1023: prob.append(('light', bd['vars']['light']))
                        if fn == 'Serial.println':
                            lines1 = await pg.evaluate("document.querySelector('#serial').textContent.split('\\n').filter(Boolean).length")
                            v = vals[0]; unset = (not v.startswith('"')) and bd['vars'][v] is None
                            should = mdl['serial'] is not None and not unset
                            if should != (lines1 == min(lines0 + 1, 60) and lines1 > lines0 or (lines0 >= 60 and should)): prob.append(('serial lines', lines0, lines1, should))
                            if should and mdl['serial'] == 9600:
                                last = await pg.evaluate("document.querySelector('#serial').textContent.split('\\n').filter(Boolean).pop()")
                                want_t = v.strip('"') if v.startswith('"') else str(bd['vars'][v])
                                if last != want_t: prob.append(('printed', last, want_t))
                        if prob: bad.append((vw, mode, fn, vals, extra, prob))
                    if not (lights.get('dark', 999) < lights.get('bright', -1)): bad.append(('dark not < bright', lights))
                    bad += [(vw, mode, e) for e in pg.errs]
                    await ctx.close()
            rec('T29', f'Every machine with every input, on a Ready and a Just-switched-on board, phone and desktop ({runs} runs): output always shown, board always right', not bad, bad[:3])

        # ---------- T30 all three levels show the board result ----------
        if want('T30'):
            bad = []
            for lv in ['explorer', 'builder', 'coder']:
                ctx, pg = await newpage(b, 390, 844, storage={'fms-tab': json.dumps('machines'), 'fms-speed': json.dumps('fast'), 'fms-level': json.dumps(lv)})
                for fn, vals in [('digitalWrite', ['11', 'HIGH']), ('pinMode', ['10', 'INPUT']), ('delay', ['100']), ('Serial.begin', ['9600']), ('Serial.println', ['"Hello"'])]:
                    ok = await mrun(pg, fn, vals); out = await pg.evaluate(OUTJS)
                    txts = await pg.evaluate("[...document.querySelectorAll('#mc [data-result] text')].map(t=>t.textContent).join('|')")
                    if not ok or not out or out['res'] != fn or not out['inside'] or 'undefined' in txts or 'null' in txts or 'NaN' in txts: bad.append((lv, fn, out, txts[:80]))
                bad += [(lv, e) for e in pg.errs]
                await ctx.close()
            rec('T30', 'Explorer, Builder and Coder all show the board result, with no "undefined/null/NaN" text', not bad, bad[:3])

        # ---------- T31 the teaching path on a blank board ----------
        if want('T31'):
            ctx, pg = await newpage(b, 1366, 900, storage={'fms-tab': json.dumps('machines'), 'fms-speed': json.dumps('fast'), 'fms-bmode': json.dumps('ready')})
            await pg.click('#bmode button[data-bm="blank"]'); st0 = await S(pg)
            await mrun(pg, 'digitalWrite', ['9', 'HIGH']); o1 = await pg.evaluate(OUTJS); c1 = await pg.get_attribute('#status', 'class')
            await mrun(pg, 'pinMode', ['9', 'OUTPUT']); await mrun(pg, 'digitalWrite', ['9', 'HIGH']); o2 = await pg.evaluate(OUTJS); c2 = await pg.get_attribute('#status', 'class')
            await pg.click('#bmode button[data-bm="ready"]'); st3 = await S(pg)
            ok = st0['bmode'] == 'blank' and st0['board']['mode']['9'] == 'INPUT' and ['9', 'dim'] in o1['leds'] and 'warn' in c1 and ['9', 'on'] in o2['leds'] and 'warn' not in c2 \
                 and st3['board']['out']['9'] == 'LOW' and st3['board']['mode']['9'] == 'OUTPUT' and not pg.errs
            rec('T31', 'Blank board: HIGH first gives a dim LED + tip; after pinMode it lights. Ready button restores the set-up board', ok, (o1, c1, o2, c2, st3['board'], pg.errs))
            await ctx.close()

        # ---------- T32 phone layout is readable ----------
        if want('T32'):
            ctx, pg = await newpage(b, 390, 844, storage={'fms-tab': json.dumps('machines'), 'fms-speed': json.dumps('fast')})
            await mrun(pg, 'digitalWrite', ['9', 'HIGH'])
            r = await pg.evaluate("""(()=>{const svg=document.querySelector('#mc'); const vb=svg.getAttribute('viewBox'); const g=svg.getBoundingClientRect();
              const mac=document.querySelector('#mc rect[fill="#0E2433"]').getBoundingClientRect(); const out=document.querySelector('#mc [data-result]').getBoundingClientRect();
              const t=[...document.querySelectorAll('#mc text')].filter(x=>x.getBoundingClientRect().height>0).map(x=>x.getBoundingClientRect().height);
              return {vb, outBelow: out.top>=mac.bottom-2, minText: Math.min(...t), svgW:g.width, overflow: document.documentElement.scrollWidth>innerWidth}})()""")
            ok = r['vb'] == '0 0 500 560' and r['outBelow'] and r['minText'] >= 7 and not r['overflow'] and not pg.errs
            rec('T32', 'Phone: output panel sits under the machine, text stays readable, no sideways scrolling', ok, r)
            # rotate to wide and back
            await pg.set_viewport_size({'width': 1100, 'height': 800}); await pg.wait_for_timeout(200)
            vb2 = await pg.evaluate("document.querySelector('#mc').getAttribute('viewBox')")
            await pg.set_viewport_size({'width': 390, 'height': 844}); await pg.wait_for_timeout(200)
            vb3 = await pg.evaluate("document.querySelector('#mc').getAttribute('viewBox')")
            rec('T33', 'Rotating or resizing switches the machine layout both ways', vb2 == '0 0 720 280' and vb3 == '0 0 500 560', (vb2, vb3))
            await ctx.close()

        # ---------- T34 tabs never leave a stale board ----------
        if want('T34'):
            ctx, pg = await newpage(b, 1366, 900, storage={'fms-tab': json.dumps('machines'), 'fms-speed': json.dumps('fast')})
            await mrun(pg, 'digitalWrite', ['10', 'HIGH'])
            await pg.click('nav.tabs button[data-tab="build"]'); sb = await S(pg)
            await pg.click('nav.tabs button[data-tab="machines"]'); sm = await S(pg)
            ok = sb['board']['out']['10'] == 'LOW' and sb['board']['mode']['10'] == 'INPUT' and sm['board']['mode']['10'] == 'OUTPUT' and sm['board']['out']['10'] == 'LOW' and not pg.errs
            rec('T34', 'Leaving Machines resets the board for programs; coming back gives a fresh Ready board', ok, (sb['board'], sm['board']))
            await ctx.close()

        # ---------- T35 programs also show the board result beside the machine ----------
        if want('T35'):
            prog = {'setup': [B('pinMode', {'pin': '9', 'mode': 'OUTPUT'})], 'loop': [B('write', {'pin': '9', 'val': 'HIGH'}), B('delay', {'ms': '1000'}), B('write', {'pin': '9', 'val': 'LOW'}), B('delay', {'ms': '1000'})]}
            ctx, pg = await newpage(b, 1366, 900, storage=prog_storage(prog, {'fms-speed': 'fast'}))
            await pg.click('#run')
            ok1 = await wait_for(pg, "(()=>{const o=document.querySelector('#mc [data-result=\"digitalWrite\"] [data-led=\"9\"]'); return o&&o.dataset.state==='on'})()", 15000)
            ok1 = ok1 and await wait_for(pg, "(()=>{const o=document.querySelector('#mc [data-led=\"9\"]'); return FMStudio.state().cur && o && o.dataset.state==='on' && !document.querySelector('#mc [data-result]')})()", 15000)
            await pg.click('#stop')
            rec('T35', 'Running a program: the output panel shows the LED turning on, and keeps showing it during the delay', ok1 and not pg.errs, pg.errs)
            await ctx.close()

        # ---------- T36 any Arduino board: same code, voltages follow the board ----------
        if want('T36'):
            bad = []
            prog = {'setup': [B('pinMode', {'pin': '9', 'mode': 'OUTPUT'}), B('begin', {'speed': '9600'})], 'loop': [B('aread', {'pin': 'A0'}), B('println', {'v': 'light'}), B('write', {'pin': '9', 'val': 'HIGH'}), B('delay', {'ms': '250'})]}
            codes = set(); reads = {}
            for bk, vcc in [('uno', 5), ('nano', 5), ('every', 5), ('mega', 5), ('leo', 5), ('r4m', 5), ('r4w', 5), ('n33iot', 3.3), ('n33ble', 3.3), ('zero', 3.3)]:
                ctx, pg = await newpage(b, 1366, 900, storage=prog_storage(prog, {'fms-board': bk, 'fms-speed': 'fast'}))
                codes.add(await pg.evaluate('FMStudio.code()'))
                sub = await pg.evaluate("document.querySelector('#world').textContent")
                vs = '5 V' if vcc == 5 else '3.3 V'
                if vs + ' board' not in sub or 'Uno or Mega' in sub: bad.append((bk, 'board label', sub[:80]))
                await pg.click('#run')
                await wait_for(pg, "FMStudio.state().events.some(e=>e.t==='write')", 15000)
                st = await S(pg); reads[bk] = st['board']['vars']['light']
                pin9 = await pg.evaluate("document.querySelector('#world').textContent")
                if vs not in pin9: bad.append((bk, 'pin voltage text'))
                await pg.click('#stop')
                # digitalRead threshold follows VCC: holding the button reads 1 on every board
                await pg.click('nav.tabs button[data-tab="machines"]')
                await pg.click('#fbtns .fbtn[data-f="digitalRead"]'); await pg.dispatch_event('#hold', 'pointerdown'); await pg.click('#run')
                await wait_for(pg, "FMStudio.state().act==='single'", 3000); await wait_for(pg, "FMStudio.state().act===null", 15000); await pg.dispatch_event('#hold', 'pointerup')
                if (await S(pg))['board']['vars']['pressed'] != 1: bad.append((bk, 'button not read'))
                await pg.click('#fbtns .fbtn[data-f="digitalWrite"]'); await pg.click('#run')
                await wait_for(pg, "FMStudio.state().act==='single'", 3000); await wait_for(pg, "FMStudio.state().act===null", 15000)
                stt = await pg.inner_text('#status')
                if vs.replace(' ', ' ') not in stt and vs not in stt: bad.append((bk, 'status voltage', stt))
                bad += [(bk, e) for e in pg.errs]
                await ctx.close()
            okc, err = compile_ok(list(codes)[0])
            same_read = len(set(reads.values())) == 1
            rec('T36', 'All 10 boards (Uno, Nano, Nano Every, Mega, Leonardo, Uno R4 Minima and WiFi, Nano 33 IoT and BLE, Zero): identical code that compiles, same analogRead number, voltages follow the board', not bad and len(codes) == 1 and okc and same_read, (bad[:3], len(codes), reads, err))

        # ---------- T37 switching board live updates the drawing without errors ----------
        if want('T37'):
            ctx, pg = await newpage(b, 390, 844, storage={'fms-tab': json.dumps('machines')})
            await pg.select_option('#boardSel', 'n33iot'); t1 = await pg.evaluate("document.querySelector('#world').textContent")
            await pg.select_option('#boardSel', 'mega'); t2 = await pg.evaluate("document.querySelector('#world').textContent")
            await pg.reload(); await pg.wait_for_timeout(300); kept = await pg.evaluate("document.querySelector('#boardSel').value")
            ok = '3.3 V board' in t1 and '+3.3V' in t1 and 'Mega 2560' in t2 and '5 V board' in t2 and kept == 'mega' and not pg.errs
            rec('T37', 'Changing "Your board" updates the drawing at once and is remembered after reload', ok, (t1[:60], t2[:60], kept, pg.errs))
            await ctx.close()
        await b.close()
    json.dump(RESULTS, open(os.path.join(HERE, 'results.json'), 'w'), indent=1)
    print('\n%d passed, %d failed' % (sum(r['ok'] for r in RESULTS), sum(not r['ok'] for r in RESULTS)))

if __name__=="__main__": asyncio.run(main())
