import asyncio
from playwright.async_api import async_playwright
U='file:///home/claude/s2/fm/Function%20Machines.html'
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); R={}
        # Bug A: Stop loop then Run again immediately is ignored
        pg=await b.new_page(viewport={'width':1366,'height':900}); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto(U); await pg.click('.fbtn[data-f="loop"]'); await pg.click('#run'); await pg.wait_for_timeout(700)
        await pg.click('#run'); await pg.wait_for_timeout(100); await pg.click('#run'); await pg.wait_for_timeout(300)
        R['A run-after-stop restarts loop']=await pg.text_content('#run')
        # Bug B: reset during loop leaves stale state (LED set after reset)
        await pg.wait_for_timeout(4000); await pg.click('#reset'); await pg.dispatch_event('#hold','pointerdown'); await pg.wait_for_timeout(3000)
        R['B after reset, LED fill (should be off, setup not run)']=await pg.evaluate("document.querySelectorAll('#world path')[1].getAttribute('fill')")
        await pg.dispatch_event('#hold','pointerup')
        # Bug C: press during digitalRead animation: scene vs returned value
        pg2=await b.new_page(viewport={'width':1366,'height':900}); await pg2.goto(U)
        await pg2.click('.fbtn[data-f="digitalRead"]'); await pg2.click('#run'); await pg2.wait_for_timeout(500)
        await pg2.dispatch_event('#hold','pointerdown'); await pg2.wait_for_timeout(4000)
        R['C scene text vs returned']=(await pg2.evaluate("[...document.querySelectorAll('#mc text')].map(t=>t.textContent).filter(t=>t.includes('V →')).join()"), await pg2.text_content('#v_pressed'))
        # Bug D: idle gears animate forever (CPU) - count rAF callbacks in 2s idle
        n=await pg2.evaluate("new Promise(r=>{let c=0;const o=window.requestAnimationFrame;let t0=performance.now();(function f(){c++; if(performance.now()-t0<2000) o(f); else r(c)})()})")
        R['D page keeps animating when idle (frames/2s)']=n
        print(R); print('errors',errs); await b.close()
asyncio.run(main())
