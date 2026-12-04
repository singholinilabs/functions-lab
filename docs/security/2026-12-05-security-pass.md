# Security pass, 5 December 2026

Scope: the class server (Cloudflare Worker v2 + D1), the Studio's new sign-in (4.23), the teacher, school admin and owner pages, the story labs, and the service workers. Method: the web-app-security-review and workers-security-review skills (read-only review of our own code, then fixes, each re-tested). Nothing was tested against the live site or the real staging server: the cloud workspace cannot reach workers.dev, so all server tests ran on a local copy (`wrangler dev`).

This is a review, not a guarantee. It says what was checked and what was not.

## Findings

| id | severity | where | finding | fix | how it was verified |
|---|---|---|---|---|---|
| S1 | medium | site/learn/*, site/teach, site/school, site/owner | No Content-Security-Policy, so an injected script would run. | CSP as a meta tag (GitHub Pages cannot send headers): `default-src 'none'`, scripts allowed only by sha256 hash, network only to the class server. Labs: hashes made by `build_lab.py`. Portals: `tools/build/portal-csp.py` (with `--check`). | test_security: an injected script is blocked on 2 labs, a case-file page and all 3 portals; all 10 Learn suites and the portal suites pass with no CSP errors. |
| S2 | medium | portals | Pages could be shown inside another site's frame (clickjacking: tricking a teacher or owner into pressing a button). | The pages refuse to run in a frame. The proper fix, a `frame-ancestors` header, needs the move to Cloudflare hosting. | test_security: the teacher page inside a frame shows only the warning. |
| S3 | medium (accepted for now) | Studio sign-in | The student session token is kept in localStorage, which any injected script could read. | Kept, with limits: every server value is escaped before it reaches the page, sessions last 14 days, sign-out ends them on the server, no outside scripts load. Revisit when the site moves to Cloudflare (a cookie on the same site becomes possible). | test_v423 (sign-out ends the server session; expired tokens are cleared). |
| S4 | medium (open) | site/v3 (Studio) | The Studio has no CSP. It has inline scripts, WebAssembly, workers and model files, so a strict policy needs a report-only trial first, which needs real headers. | Not changed today. Plan: on Cloudflare, send `Content-Security-Policy-Report-Only`, fix what it reports, then enforce. | Not tested. |
| S5 | medium | Worker owner routes | The owner secret is a passphrase a person chose, and wrong guesses were not limited. | 10 wrong owner secrets per network per hour, then 429 (even for the right secret while limited, so the limit does not reveal anything). | test-v2: 10 wrong tries then 429; another network is unaffected. |
| S6 | low | print pages (cases.html, teacher.html) | Inline `onclick` on the Print button (blocked by a strict CSP). | Uses addEventListener. | test_security static check; Learn suites. |
| S7 | low | Worker | JSON responses did not say `X-Content-Type-Options: nosniff`. | Added to every response. | test-v2 checks the header. |
| S8 | low (note) | worker-v2.js, asSchoolAdmin | `SELECT * FROM schools` reads the admin key hash into memory. It is never returned: routes send named fields only. | No change; keep routes returning named fields. | Code read. |

## Checked and fine
- SQL: every query is a prepared statement with bound values; no SQL is built from request text.
- Roles: each new route checks the caller's level (owner, school admin, teacher, student); teachers can only reach their own classes; tested across two schools.
- Keys and PINs: stored only as hashes (SHA-256 for random keys, PBKDF2 for PINs); random values from `crypto.getRandomValues`.
- CORS: exact allow list, no `*`; unknown sites get no Allow-Origin header (tested).
- Service workers (site/sw.js, site/v3/sw.js) handle only this site's own requests, so class server answers are never cached.
- No `window` message listeners; worker messages come from our own workers only.
- URL parameters in the Studio are only compared with fixed values (quality, test, buddy, nosw, agree).
- No outside scripts or CDNs; `npm audit --omit=dev`: 0 vulnerabilities.
- No teacher, admin or student keys in the repository (git grep).
- Portal keys live in sessionStorage for one browser tab, never in localStorage.

## Not checked
- The real staging Worker and the live site (no access from the cloud workspace).
- Vendored files (three.js 0.187, MediaPipe models and wasm, avr-gcc-wasm compiler, Vosk): versions and licences are listed in THIRD-PARTY files, but their upstream advisories were not reviewed today.
- PBKDF2 at 100 000 iterations within the free plan's CPU limit on Cloudflare (backend step 10).
- D1 backup and restore (never restored once).
- Cloudflare account security (two-factor sign-in, who has access).
- Camera privacy in the browser Network panel with a real camera (frames are processed on the device; not re-checked today).
- A screen reader on the new pages.
- Legal checks for student data (NZ Privacy Act 2020): see the privacy statement draft; the school or a lawyer must check it.

© 2026 Parminder Singh. All rights reserved.
