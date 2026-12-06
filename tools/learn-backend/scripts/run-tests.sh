#!/usr/bin/env bash
# Runs every class server test against a local `wrangler dev` (port 8799), clearing the local rate limits before each
# file, so no test depends on what an earlier one left behind or on the order they run in (6 Dec review M32).
# The sign-up limit is 3 a day per network on purpose; the tests make about 17 sign-ups, so they need a clean slate.
# Local database only (--local). Never point this at staging or production.
#   cd tools/learn-backend && bash scripts/run-tests.sh
# © 2026 Parminder Singh. All rights reserved.
set -u
cd "$(dirname "$0")/.."
clear_limits() { npx wrangler d1 execute function-machines --local --config wrangler-v2.toml --persist-to .wrangler/v2t --command "DELETE FROM rate_limits" >/dev/null 2>&1; }
fails=0
for t in scripts/test-v2.mjs scripts/test-review-*.mjs; do
  clear_limits
  out=$(node "$t" 2>&1); code=$?
  echo "$(basename "$t"): $(echo "$out" | tail -n 1)"
  [ $code -ne 0 ] && { echo "$out" | grep -E '^FAIL' | head -n 5; fails=$((fails + 1)); }
done
echo "files with failures: $fails"
exit $([ $fails -eq 0 ] && echo 0 || echo 1)
