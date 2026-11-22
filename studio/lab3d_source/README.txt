3D lab source (three.js r187, MIT). To rebuild the bundle inside the HTML:
  npm i three esbuild
  npx esbuild lab.js --bundle --minify --format=iife --legal-comments=eof --target=es2019 --outfile=lab.bundle.js
  python3 inline.py   (edit the path at the top first)

November update 2
- lab.js: real Uno header and breadboard grid, tracing (trace, setXray, wiring), PWM brightness, frame budget for slow graphics.
- inline.py "path/to/studio.html": puts the built bundle into the studio (stops at the next script, so SortableJS stays).
- build_webapp.py "studio.html" "out folder": makes the installable web app (manifest, icons, service worker). Needs Python with Pillow.
