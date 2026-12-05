# Collector setup (about 15 minutes, free)

You run these steps. Claude cannot run them for you because they need your own Cloudflare login.
Never paste a key or token into a chat. If you do by mistake, delete it and make a new one.

1. Make a free account at https://dash.cloudflare.com (official site). No card is needed for the free Workers plan.
2. In a terminal in this folder: `npm install -g wrangler` then `wrangler login` (a browser window asks you to allow it).
3. `wrangler d1 create fms`  Copy the `database_id` it prints into `wrangler.toml`.
4. `wrangler d1 execute fms --remote --file=schema.sql`
5. `wrangler secret put ADMIN_KEY`  Type a long password of your own. You use it to read your numbers.
6. Optional, for automatic bug issues: on GitHub make a fine-grained token limited to the `functions-lab` repository
   with only "Issues: read and write". Then `wrangler secret put GITHUB_TOKEN` and paste it there (not in chat).
7. Optional, for Ask AI at school: `wrangler secret put AI_KEY`, and set `AI_URL` and `AI_MODEL` in `wrangler.toml`.
8. `wrangler deploy`  It prints an address like `https://fms-collector.YOURNAME.workers.dev`.
9. Tell Claude that address (the address is not a secret). Claude puts `/collect` into the app so every device reports.
   To try it at once: in the studio, Controls > Activity log, paste `https://fms-collector.YOURNAME.workers.dev/collect`
   into "Collector address" and press "Send now".

Your numbers (since 5 Dec 2026 the key goes in a header, never in the address, so it stays out of browser history and logs).
In PowerShell, type the key when asked; it is not saved:
```
$k = Read-Host "Admin key"
Invoke-RestMethod https://fms-collector.YOURNAME.workers.dev/stats -Headers @{ Authorization = "Bearer $k" }
Invoke-RestMethod "https://fms-collector.YOURNAME.workers.dev/export?since=2026-11-01" -Headers @{ Authorization = "Bearer $k" } -OutFile export.ndjson
```
Ten wrong keys in an hour from one network lock that network out until the next hour.
If you ever used the old `?key=` link in a place others could see, make a new key: `wrangler secret put ADMIN_KEY`.

## Limits (5 Dec 2026)
Per network address (kept only as a short salted hash, never the address): 6,000 reports an hour, 60 Ask AI questions a day.
In total: 80,000 stored lines a day (the free D1 plan allows about 100,000 written rows a day), 10 new GitHub issues an hour,
300 Ask AI questions a day. Change any of them in `wrangler.toml` [vars]: COLLECT_PER_NET_PER_HOUR, ROWS_PER_DAY,
ISSUES_PER_HOUR, ASK_PER_NET_PER_DAY, ASK_PER_DAY. Optional: `wrangler secret put NET_SALT` (any long random text).

## Updating an existing collector (after the 5 Dec 2026 change)
```
cd tools\collector
npx wrangler d1 execute fms --remote --file=schema.sql
npx wrangler deploy
```
The schema step only adds the new `limits` table; it does not touch your stored reports.

Before students use it: tell the school what is collected (clicks, gestures, speed, errors, a random device code;
no names, pictures, sound or typed text) and get their agreement. Each device has a "Send reports" switch.
