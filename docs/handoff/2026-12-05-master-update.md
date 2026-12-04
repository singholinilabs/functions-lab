# MASTER HANDOFF update, 5 Dec 2026 (about 00:40 NZ)

Read this together with the project doc claude/MASTER-HANDOFF-functions-lab-04dec.md. Where they differ, THIS update wins.
Written by Claude Opus 5.5 for Parminder Singh. Copies: claude.ai Project (claude/MASTER-HANDOFF-update-05dec.md) and GitHub (docs/handoff/ on branch learn-story-labs, PR #42). Cloudflare R2 copy: NOT made yet (bucket not created; his step).

## Decisions he made tonight (5 Dec)
1. All Learn material gets rebuilt with the story skills: Year 9 Terms 1, 2 and 3 are rewritten, the plain pages are replaced. PR #40 (plain Term 2 missions 3 to 6) is superseded: close it without merging.
2. Themes: Year 9 Term 1 = Kōwhai Street (town lights, no board). Term 2 = Pixel Arcade (done, PR #42). Term 3 = a NEW theme (Claude invents it, not Kōwhai Street). Term 4 = to choose with him. Year 10 Terms 1 and 2 = Te Whare Atamai (smart home, ESP32). Year 10 Terms 3 and 4 = Kaitiaki Rangers (own-design conservation projects).
3. Licence: "© <year> Parminder Singh. All rights reserved." everywhere, Learn pages included. NO Creative Commons footer. Skill edits proposed to him for story-resource-designer, story-lab-html and electron-journey-comics (footer line); he saves them from the cards.
4. The whole Studio app gets a story makeover: wording, story AND a new look (colours, cards, buttons to match the story labs). Use creative-thinking, design:ux-copy and copy-editing as well as the story skills. Not started.

## Built tonight
- PR #42 (branch learn-story-labs): Pixel Arcade story lab, site/learn/y9t2-pixel-arcade/ (index.html lab with 6 chapters, cases.html, teacher.html). Engine and build script in tools/learn-build/ (engine.js, engine.css, print.js, build_lab.py, terms/y9t2.js and y9t2.teacher.js). Build: `python3 tools/learn-build/build_lab.py`. curriculum.json points Year 9 Term 2 to the lab. Old year9-term2 pages kept (nothing deleted).
- Each chapter: story speech bubbles, Predict (veils the test until answered), Whakamātau test with live simulation and highlighted code, Rangahau Saboteur case (Look, Measure, Print, Change, then cause, CASE CLOSED stamp), code lock (fill the gap or put lines in order) that unlocks the next chapter, badge, build log, remix. Comics: Ira and the pull-up, the very fast switch (PWM), the coin gate (divider and ADC). Teacher keys only in teacher.html.
- Tests: tools/learn-tests/test_lab_y9t2.mjs 73/73; test_learn.mjs 57/57 (understands lab terms; © no longer counted as an emoji).

## Tests of the old Studio suite on 4.20 (run 5 Dec)
- Staged read-only from his laptop: studio-v3.2 tests plus layers tests-4.15 (zip), tests-4.16-4.17, tests-4.19; version checks moved to 4.20 in the copy only.
- Result: 584 checks passed. test_v412: 3 checks fail (Kit part hover animation frames, hovered card marked playing, servo horn sweep), 3 out of 3 runs, and the SAME 3 fail on 4.19 (commit 42541e5), so not caused by 4.20; likely the headless test machine (no GPU). Not proven. v413 and v415 needed axe-core (installed, then 31/31 and 56/56). test_voice prints its own format (errors: none).
- Runner on the cloud workspace: /home/claude/runner/run.sh (may be gone in a new session). Open task: add these tests to the repo (tools/v3-tests).

## Next, in order
1. He: close PR #40, review and merge PR #42, save the three skill cards, create the R2 bucket.
2. Year 9 Term 1 as Kōwhai Street lab (port first circuit, LED break-it, light divider, transistor switch, 555 blink, alarm), then Term 3 with a new theme, then Term 4, then Year 10 (Te Whare Atamai, Kaitiaki Rangers).
3. Studio story makeover (wording, story, new look): plan first, show him a sample screen.
4. The rest of the MASTER roadmap (backend steps 3 to 8, lag steps, docs/handoff backup of all research docs).
