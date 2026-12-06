# Research: the 3D workbench as the student home page, and a more realistic bench (5 Dec 2026)

Status at the time: research only. The 3D student home has since been built (site/v3/home/ and site/v3/bench/).

## The ask
1. After a student signs in, show the 3D workbench as their home page: they see their progress on it and click parts to go anywhere in the app.
2. Make the model more detailed so it looks like real life.
3. Idea raised: render the model from every angle (up to 500,000 images) to get a more detailed model.
4. Decided: a plain list shows when the 3D is off.

## What existed then
- The workbench is src/v3/studio-bench.ts (TypeScript, strict), with its own three.js; it loads after the page is usable and stops drawing while the gesture game is open.
- Parts are GLB files in site/v3/parts (about 40 parts, 3.0 MB total), listed in parts.json.
- Student progress: the class server already had student/progress and student/submit routes.

## Part 1: workbench as the student home page
Each part or board stands for a unit or mission. Progress shows on the part (dull until the mission is done, then lit with a tick). Clicking a part opens that mission.

Needs, in order:
1. Student sign-in and the progress read route.
2. One JSON mapping: unit or mission id to part model, bench position, label and link.
3. A light "home bench" scene: fewer parts, no emulator, no hand tracking by default; reuse the GLBs.
4. A plain list version with the same progress and links, shown when 3D is off (turned off, WebGL missing, or reduced motion). Keyboard and screen reader friendly.
5. Load after the text is visible, pixel ratio capped at 2, pause when off-screen or the tab is hidden, still image when WebGL is missing.
6. Privacy: the page shows the student's own progress only. The teacher view is a separate page.

Risks: frame rate on a school Chromebook and a phone; small click targets on a phone (use larger invisible hit areas and labels); who decides "done".

## Part 2: making the bench look like real life
- Detail in the mesh where it shows: bevels, pin and hole shapes, solder joints, text as normal or decal maps, real board thickness.
- PBR materials (base colour, roughness, metalness, normal, ambient occlusion).
- Bake detail from a high-detail Blender model into textures on a light model.
- In the page: one HDRI for reflections, key and rim light, soft contact shadows.
- Match the real kit and datasheet sizes in parts.json.
- Keep weight low: Meshopt or Draco geometry, KTX2 textures, one atlas for small parts. Target each part under about 0.5 MB and the home scene under about 1 MB extra.

## Part 3: why not 500,000 renders or bulk web pictures
- The parts are already 3D models, so rendering them and rebuilding from the renders adds no detail. Photogrammetry is for real objects.
- Bulk downloading pictures was not done: project downloads come only from npm, pip or official vendor sites, and most pictures online are copyrighted. Pictures from many cameras and clone boards also rebuild badly, and even some paid 3D models online have wrong pin spacing (one buyer found 49 mm where the real row is 48.26 mm, 100 mil x 19).
- Open sources exist but each file has its own licence (for example CC BY-SA, which may require share-alike). Check each file's licence page before any use; not a legal opinion.

Recommended plan:
1. Photograph his own kit parts (no licence problem) for reference, and optionally a photogrammetry test on 2 or 3 parts.
2. Use official dimensions and datasheets for sizes; look at reference photos, do not copy them.
3. If any openly licensed model is used, record author, licence and link in site/v3/THIRD-PARTY.md.

© 2026 Parminder Singh. All rights reserved.
