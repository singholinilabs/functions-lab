# Learn pages and school backend: where everything is (3 Dec 2026)

Laptop root for this work (new folder, nothing existing was changed):
C:\Users\Admin\OneDrive\Desktop\Freelance HQ\FunctionsLAb\functions-lab\studio-v2\studio-typescript-30nov\learn-pages-03dec\

| Folder | What it is | Status |
|---|---|---|
| backend\ | Cloudflare Worker + D1 for schools, teachers, students. schema.sql and src\index.js are v1 (class code, works). schema-v2.sql is the multi-school database. scripts\ has the sample-data maker and 38 checks. | step 1 done, step 2 in progress |
| year9-term1\ | Year 9 Term 1: hub (index.html), six missions m1 to m6, teacher.html, style.css, common.js, viewer.js, lib\ (three.js), models\ (glb and js) | built, published as an artifact, not in the repo yet |

How to run the backend locally (from backend\): npm install, then see README.md.
Sample logins are NOT copied (they are fake test keys). Make them with: node scripts\make-sample.mjs .

Planned integration into the web app repo (NOT done, nothing in the repo has been changed):
- backend\ -> tools\learn-backend\ (a separate Worker, not part of the studio build)
- year9-term1\ -> site\learn\year9-term1\ (static pages; models reuse the 39 parts in site\v3\parts)
- Each integration is a branch and a pull request that he merges; version bump, CHANGELOG, collector check.

Master tracker (in the Claude project): claude/backend-v2-multischool-plan-03dec.md

## Added 3 Dec 2026 (step 2, Worker v2)
- backend\src\worker-v2.js (new), backend\wrangler-v2.toml (new), backend\scripts\test-v2.mjs (new)
- backend\schema-v2.sql (changed: usage_events table added), backend\README.md (changed: v2 Worker section)
- Not copied on purpose: .dev.vars (local test secret), node_modules, .wrangler, sample-logins.csv, seed-sample.sql

## Added 3 Dec 2026 (Year 9)
- year9-term1\ changed (accessibility pass): style.css (keyboard focus, sr-only), index.html, m1 to m6 .html and teacher.html (feedback boxes announce to screen readers; the three canvases have labels; Mission 1 wires can be cut with the keyboard; a dead call removed). Content and missions are unchanged.
- year9-term2\ (new): index.html, common.js, ard.js (virtual Arduino board drawing), style.css, m1-blink.html (Hello, light), m2-button.html (Ask the button). Missions 3 to 6 are listed on the index as "Coming soon". Planned integration: site\learn\year9-term2\.
