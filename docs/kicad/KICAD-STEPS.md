# KiCad 3D coverage check (laptop steps)

Why a laptop step: the cloud cannot reach kicad.org. Nothing here changes your KiCad folder. It only reads it.

1. Install KiCad from https://www.kicad.org/download/windows/ (official site only). Skip this if you already have it.
2. Find the 3D models folder. Default on Windows: `C:\Program Files\KiCad\<version>\share\kicad\3dmodels` (the folder that holds many `*.3dshapes` folders). If unsure, use `C:\Program Files\KiCad`, the script searches inside.
3. In a terminal in the repo folder, after `git pull`:
   `node tools/kicad/coverage.mjs --models "C:\Program Files\KiCad" --out "%USERPROFILE%\Desktop"`
4. You get three files on the Desktop: `kicad-coverage.md` (the table), `kicad-coverage.csv`, `kicad-files-seen.txt` (every model file it saw).
5. Send me the table. If a part says "none found" but you know KiCad has a model, send a line from `kicad-files-seen.txt` and I fix the pattern in `tools/kicad/kicad-map.json`.

Licence: KiCad libraries are CC BY-SA 4.0 with an exception. Using a model inside your own design does not force your design under CC BY-SA, and you need not credit it in the design. If you copy the models around as a collection, that collection stays CC BY-SA 4.0. So keep credits in the CREDITS file and do not ship the KiCad folder inside the site. Source: https://www.kicad.org/libraries/license/

Not done in the cloud: the real library check, and any check that a pattern matches a real KiCad file name. The patterns were written from memory.
