// Puts the printed artwork drawn by silkscreen.py into the board models (glTF Transform, MIT, a build tool only).
// Usage:  node apply-decals.mjs out-boards          (changes out-boards/*.glb in place)
// For each <part>.decals.json, every listed material gets <part>.<mesh>.png as its base colour texture. Pictures with a
// background are opaque; markings without one use alpha MASK so only the letters show.
import fs from 'node:fs';
import path from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, weld, quantize } from '@gltf-transform/functions';

const dir = process.argv[2];
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
for (const f of fs.readdirSync(dir).filter((n) => n.endsWith('.decals.json'))) {
  const part = f.slice(0, -'.decals.json'.length), glb = path.join(dir, part + '.glb');
  const doc = await io.read(glb), root = doc.getRoot();
  for (const d of JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))) {
    const m = root.listMaterials().find((x) => x.getName() === d.material);
    if (!m) throw new Error(`${part}: no material ${d.material}`);
    const tex = doc.createTexture(d.mesh).setImage(fs.readFileSync(path.join(dir, `${part}.${d.mesh}.png`))).setMimeType('image/png');
    m.setBaseColorTexture(tex).setBaseColorFactor([1, 1, 1, 1]).setMetallicFactor(0).setRoughnessFactor(d.bg ? 0.55 : 0.6);
    if (!d.bg) m.setAlphaMode('MASK').setAlphaCutoff(0.5);
  }
  await doc.transform(weld(), dedup(), prune(), quantize({ quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 12 }));   // KHR_mesh_quantization: smaller files, same look
  await io.write(glb, doc);
  console.log(part, fs.statSync(glb).size, 'bytes');
}
