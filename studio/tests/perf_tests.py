"""Function Machines Studio: load speed on slow connections (P01 to P03).

Serves the site folder with gzip, as GitHub Pages does, and throttles Chromium's network:
  P01 first visit on a school-wifi-like "Fast 3G" link (1.6 Mb/s, 150 ms): usable within 10 s
  P02 first visit on "Slow 3G" (0.4 Mb/s, 400 ms): usable within 30 s
  P03 second visit on Slow 3G (service worker copy): usable within 4 s
"Usable" means the page is drawn and the studio has started (Run button and tabs ready).
Run: python3 perf_tests.py  -> writes results_perf.json
"""
import asyncio, gzip, json, os, socket, threading, http.server, functools, io
from playwright.async_api import async_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
WEB = os.environ.get('FMS_WEB') or os.path.join(HERE, '..', '..', 'site')
RESULTS = []
def rec(tid, name, ok, detail=''):
    RESULTS.append({'id': tid, 'name': name, 'ok': bool(ok), 'detail': str(detail)})
    print(('PASS ' if ok else 'FAIL ') + tid + ' ' + name + ('' if ok else '  :: ') + ('  ' + str(detail) if True else ''), flush=True)

class GZ(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def send_head(self):
        path = self.translate_path(self.path)
        if os.path.isdir(path): path = os.path.join(path, 'index.html')
        if not os.path.isfile(path): return super().send_head()
        raw = open(path, 'rb').read(); ctype = self.guess_type(path)
        zipped = 'gzip' in self.headers.get('Accept-Encoding', '') and ctype.split(';')[0] in ('text/html', 'application/javascript', 'text/javascript', 'application/manifest+json', 'text/css')
        body = gzip.compress(raw, 6) if zipped else raw
        self.send_response(200); self.send_header('Content-Type', ctype); self.send_header('Content-Length', str(len(body)))
        if zipped: self.send_header('Content-Encoding', 'gzip')
        self.send_header('Cache-Control', 'max-age=600'); self.end_headers()
        return io.BytesIO(body)

def serve():
    s0 = socket.socket(); s0.bind(('127.0.0.1', 0)); port = s0.getsockname()[1]; s0.close()
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', port), functools.partial(GZ, directory=WEB))
    threading.Thread(target=srv.serve_forever, daemon=True).start(); return srv, f'http://127.0.0.1:{port}/'

NETS = {'none': (-1, 0), 'fast3g': (1.6e6 / 8, 150), 'slow3g': (0.4e6 / 8, 400)}

async def timed(b, url, net, ctx=None):
    own = ctx is None
    if own: ctx = await b.new_context(viewport={'width': 820, 'height': 1180}, has_touch=True)
    pg = await ctx.new_page(); cdp = await ctx.new_cdp_session(pg)
    bps, rtt = NETS[net]
    await cdp.send('Network.enable')
    if bps > 0: await cdp.send('Network.emulateNetworkConditions', {'offline': False, 'latency': rtt, 'downloadThroughput': bps, 'uploadThroughput': bps / 2})
    t0 = asyncio.get_event_loop().time()
    await pg.goto(url, wait_until='commit', timeout=120000)
    await pg.wait_for_function('typeof FMStudio==="object"&&!!document.querySelector("#run")', timeout=120000, polling=50)
    t = asyncio.get_event_loop().time() - t0
    fcp = await pg.evaluate("(performance.getEntriesByName('first-contentful-paint')[0]||{}).startTime||0")
    return ctx, pg, round(t, 2), round(fcp / 1000, 2)

async def main():
    raw = os.path.getsize(os.path.join(WEB, 'index.html')); gz = len(gzip.compress(open(os.path.join(WEB, 'index.html'), 'rb').read(), 6))
    srv, URL = serve()
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        base = []
        for _ in range(2):
            c0, _, tb, _ = await timed(b, URL, 'none'); base.append(tb); await c0.close()
        T0 = min(base)
        ctx, pg, t, fcp = await timed(b, URL, 'fast3g'); await ctx.close()
        rec('P01', 'First visit on Fast 3G (1.6 Mb/s): the network adds no more than 5 s, first paint within 2 s', t - T0 <= 5 and fcp <= 2, f'usable {t} s (start-up with no throttling {T0} s, so the network added {round(t - T0, 1)} s), first paint {fcp} s, page {raw//1024} KB ({gz//1024} KB compressed)')
        ctx, pg, t2, fcp2 = await timed(b, URL, 'slow3g')
        rec('P02', 'First visit on Slow 3G (0.4 Mb/s): the network adds no more than 15 s, first paint within 3 s', t2 - T0 <= 15 and fcp2 <= 3, f'usable {t2} s (network added {round(t2 - T0, 1)} s), first paint {fcp2} s')
        await pg.evaluate("navigator.serviceWorker.ready"); await pg.wait_for_timeout(1500); await pg.close()
        _, pg3, t3, fcp3 = await timed(b, URL, 'slow3g', ctx)
        ctrl = await pg3.evaluate('!!navigator.serviceWorker.controller')
        rec('P03', 'Second visit on Slow 3G: opens from the saved copy, about as fast as with no network limit', t3 - T0 <= 2.5 and ctrl, f'usable {t3} s (network added {round(t3 - T0, 1)} s), from service worker={ctrl}')
        await ctx.close(); await b.close()
    srv.shutdown()
    json.dump(RESULTS, open(os.path.join(HERE, 'results_perf.json'), 'w'), indent=1)

asyncio.run(main())
