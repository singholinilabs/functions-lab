// Renders cast/<id>.webp picker thumbnails (208 x 240) in headless Chrome. Needs the static server on 8795 with tools/cast-build/thumb.html copied to /tmp/pages/thumb/index.html.
import { chromium } from 'playwright-core'; import fs from 'node:fs';
const ids = process.argv.slice(2);
const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 208, height: 240 } }); await p.goto('http://127.0.0.1:8795/thumb/index.html'); await p.waitForFunction(() => window.ready);
for (const id of ids) { const r = await p.evaluate((i) => window.shot(i), id); fs.writeFileSync('site/v3/cast/' + id + '.webp', Buffer.from(r.url.split(',')[1], 'base64')); console.log(id, 'h', r.h.toFixed(2), 'w', r.w.toFixed(2)); }
await b.close();
