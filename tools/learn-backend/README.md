# Function Machines class-progress backend (Cloudflare Worker + D1)

Free to run. Stores only: class name, class code, student nicknames, and which mission steps are done.
No emails, no real names. Tokens are stored as hashes. Never paste a key or secret into chat, a file or a commit.

## What is in this folder
- `schema.sql`  : the 3 database tables
- `src/index.js`: the API (create class, join, save progress, read progress, teacher view)
- `wrangler.toml`: Worker settings (two lines to edit below)

## One-time setup (PowerShell, in this folder)
1. `npm install`
2. `npx wrangler login`  (opens your browser, sign in to Cloudflare)
3. `npx wrangler d1 create function-machines`
   Copy the `database_id` it prints into `wrangler.toml` (replace the 0000... value). It is not a secret.
4. `npx wrangler d1 execute function-machines --remote --file=schema.sql`
5. In `wrangler.toml` set `ALLOWED_ORIGIN` to the exact address of your site, e.g. `https://yoursite.pages.dev` (no trailing slash).
6. `npx wrangler secret put ADMIN_SECRET`
   When asked, type a long passphrase of your own. This lets only you create classes. Keep it in your password manager.
7. `npx wrangler deploy`  -> it prints your API address, like `https://function-machines-api.<you>.workers.dev`
8. In the pages, open `common.js`, set `const FM_API = 'that address';` (no trailing slash), then redeploy the pages.

## Make a class (each time)
In PowerShell:
```
$s = Read-Host "Admin secret" -AsSecureString
$p = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($s))
Invoke-RestMethod -Method Post -Uri "https://YOUR-API/api/class" -Headers @{Authorization="Bearer $p"} -Body '{"name":"9DT Term 1"}'
```
It returns `code` (give to students) and `teacherKey` (shown ONCE, save it in your password manager).
Teacher view: open `teacher.html` on your site, enter the code and teacher key.

## What the teacher sees
- Progress: automatic. Once a student has joined, every finished step and mission is sent in the background. They do not press anything.
- Build logs: optional. A student can press "Send my build log to my teacher" after finishing a mission. Nothing is sent otherwise.
- If a student does not join a class, nothing leaves their device.
- Tables: classes, students, progress, submissions (see schema.sql). Re-run `npx wrangler d1 execute function-machines --remote --file=schema.sql` after updating; it is safe to run again.

## Limits built in
60 students per class, 400 progress rows per student, 20 items per save, nickname 2-20 letters/numbers/spaces.
Free plan caps: 100,000 rows written per day (a daily cap that resets at 00:00 UTC). Students' browsers keep their own copy and retry when back online.

## Known gaps (for the next pass)
- No rate limit on /api/join or wrong teacher-key guesses (teacher keys are 192-bit random, so guessing is not realistic, but add Cloudflare rate limiting rules before wide release).
- No way yet to delete a student or class from the teacher page (use `npx wrangler d1 execute function-machines --remote --command "..."`).
- Students who clear their browser data lose their token and must rejoin with a new nickname.
- No privacy statement page yet: write one and get Pinehurst sign-off before real students use it.

## v2: multi-school (step 1 done, 3 Dec 2026)
Files: `schema-v2.sql` (the new database, including students asking to join a class and the teacher approving), `scripts/make-sample.mjs` (fake data), `scripts/check-v2.py` (38 checks).
The current Worker (`src/index.js`) and `schema.sql` are still v1 and still work. Step 3 switches the Worker to v2 and replaces `schema.sql`.
Levels: owner (ADMIN_SECRET) > school admin > teacher > student. Students log in with school code + student ID + a PIN from the teacher.
Try it locally (nothing touches Cloudflare):
1. `node scripts/make-sample.mjs .` writes `seed-sample.sql` and `sample-logins.csv` (test keys and PINs, git-ignored).
2. `python3 scripts/check-v2.py`
3. `npx wrangler d1 execute function-machines --local --persist-to .wrangler/v2 --file schema-v2.sql`, then the same with `--file seed-sample.sql`.

## v2 Worker (step 2, 3 Dec 2026)
Files: `src/worker-v2.js` (all routes under /v2/), `wrangler-v2.toml`, `scripts/test-v2.mjs`. The v1 Worker (`src/index.js`, `wrangler.toml`) is untouched.
Run the test locally (Node 20+):
1. `npm install`
2. Create `.dev.vars` with one line: `ADMIN_SECRET=local-test-owner-secret` (git-ignored, test value only; use a real secret with `wrangler secret put ADMIN_SECRET` at deploy time)
3. `npx wrangler d1 execute function-machines --local --persist-to .wrangler/v2 --config wrangler-v2.toml --file schema-v2.sql`
4. `npx wrangler dev --config wrangler-v2.toml --local --persist-to .wrangler/v2 --port 8799`
5. In a second terminal: `node scripts/test-v2.mjs` (expect 51 passed, 0 failed; 33 original checks plus 18 for the 5 Dec review fixes)
Routes: POST /v2/school/signup; owner: GET /v2/owner/schools, POST /v2/owner/school/status; school admin: POST /v2/admin/teacher, GET /v2/admin/teachers, POST /v2/admin/teacher/active; teacher: POST /v2/teacher/class, GET /v2/teacher/classes, POST /v2/teacher/class/joincode, POST /v2/teacher/students, GET /v2/teacher/pending, POST /v2/teacher/join/decide, POST /v2/teacher/student/pin, GET /v2/teacher/progress; student: POST /v2/student/login, POST /v2/student/join, POST/GET /v2/student/progress, POST /v2/student/submit; POST /v2/event.
Not yet verified: PBKDF2 at 100000 iterations works locally, but the CPU time limit on the Cloudflare free plan has not been tested (step 10). If it is too slow, the iteration count is one constant (ITER) and the add-students batch size is MAX_ADD.

## Review fixes (5 Dec 2026, branch review-fixes-05dec)
- Sign-in limits: per network 300 logins per 10 min; school-wide cap counts failed attempts only (600 per 10 min) and skips networks with a good login at that school in the last day.
- Wrong PINs: every attempt on a school code + ID is counted before the PIN is checked (atomic). 5 per network per 15 min, 20 from anywhere per hour. Unknown IDs counted the same way. Good login, teacher unlock (POST /v2/teacher/student/unlock) or PIN reset clears it.
- Teacher add-students max 10 per request; 100 PIN hashes per teacher per hour.
- teacher last_seen awaited and written at most every 10 minutes. CORS: no Allow-Origin for unknown sites.
- Bodies over 20,000 characters give 413; arrays or nulls in place of names give 400 or are ignored, not 500.
- Daily cron deletes rate-limit rows older than 2 days (wrangler-v2.toml [triggers]).
- Still open: a classmate on the same school network can lock a student out for 15 min (teacher unlock fixes it); PBKDF2 CPU time on Cloudflare not measured (needs Workers Paid and a staging test).

## Term access (5 Dec 2026, branch term-access-backend)
Students do not get every term at once. Each class starts with NO open terms; the teacher opens them.
- Table `class_terms` (schema-v2.sql): class_id, school_id, unit (y9t1, y10t3 ...), is_open, updated_at, updated_by. Composite key keeps it inside the class's school; deleting a class deletes its rows.
- `GET /v2/teacher/class/terms?class_id=N` (teacher key): `{ class_id, open: [...], terms: [{unit,is_open,updated_at}] }`.
- `POST /v2/teacher/class/terms` (teacher key): `{ "class_id": N, "set": [{ "unit": "y9t1", "open": true }, { "unit": "y9t2", "open": false }] }`, 1 to 16 changes, returns the open list. Written to audit_log.
- `GET /v2/student/terms` (student session): `{ units: [...] }`, the open terms of all the student's approved classes, once each. The Studio saves this list as localStorage `fm_term_access` (an empty list locks every term).
- Tests: 19 new checks in scripts/test-v2.mjs (70 in total). The test needs a fresh local database each run (it was already like that before this change).
- Staging: the schema file only adds a table (CREATE IF NOT EXISTS), so it is safe to run again on fm-staging:
  `npx wrangler d1 execute fm-staging --remote --config wrangler-v2.toml --env staging --file schema-v2.sql`, then redeploy the Worker.

## Pages and new routes (5 Dec 2026)
- Pages on the site: `/teach/` (teachers), `/school/` (school sign-up and school admin), `/owner/` (owner). Each keeps its key for the browser tab only.
- `POST /v2/student/logout` (student session), `POST /v2/admin/teacher/key` (school admin: new teacher key), `GET /v2/admin/summary` (school admin: counts), `GET /v2/owner/usage?days=7|30` (owner: counts per school and top events).
- After merging: redeploy the staging Worker so the pages can use the new routes.
