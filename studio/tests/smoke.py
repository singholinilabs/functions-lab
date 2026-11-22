import asyncio
from playwright.async_api import async_playwright
U='file:///home/claude/s2/studio/Function%20Machines%20Studio.html'
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1366,'height':900}); errs=[]
        pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('console',lambda m:errs.append(m.text) if m.type=='error' else None)
        await pg.goto(U); await pg.wait_for_timeout(500)
        await pg.screenshot(path='/tmp/st1.png',full_page=True)
        await pg.click('#run'); await pg.wait_for_timeout(2600); await pg.screenshot(path='/tmp/st2.png')
        print(await pg.evaluate('JSON.stringify(FMStudio.state().board.out)'), await pg.text_content('#status'))
        print('errors',errs); await b.close()
asyncio.run(main())
