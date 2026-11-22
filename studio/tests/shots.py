import asyncio, json
from playwright.async_api import async_playwright
U='file:///home/claude/s2/studio/Function%20Machines%20Studio.html'
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        ctx=await b.new_context(viewport={'width':1366,'height':900}); pg=await ctx.new_page(); await pg.goto(U)
        await pg.click('.levels button[data-lv="explorer"]'); await pg.click('#mlist button[data-m="button"]'); await pg.click('#loadStart'); 
        if await pg.is_visible('#modal'): await pg.click('#modalYes')
        await pg.click('#run'); await pg.wait_for_timeout(3000); await pg.screenshot(path='/tmp/s_explorer.png',full_page=True)
        await pg.click('#stop'); await pg.click('.levels button[data-lv="coder"]'); await pg.click('nav.tabs button[data-tab="machines"]')
        await pg.click('#fbtns .fbtn[data-f="analogRead"]'); await pg.click('#run'); await pg.wait_for_timeout(2600); await pg.screenshot(path='/tmp/s_coder_mach.png')
        await pg.wait_for_timeout(2000)
        await pg.click('.levels button[data-lv="builder"]'); await pg.click('nav.tabs button[data-tab="build"]'); await pg.screenshot(path='/tmp/s_build.png',full_page=True)
        m=await b.new_context(viewport={'width':390,'height':844}); pm=await m.new_page(); await pm.goto(U); await pm.screenshot(path='/tmp/s_mobile.png',full_page=True)
        await b.close()
asyncio.run(main())
