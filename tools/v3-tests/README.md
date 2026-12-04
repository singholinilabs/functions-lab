# Studio v3 tests

`test_v420.mjs`: Low light boost, speed limit and the Studio Doctor return-to-tab fix (4.20).

Run with the site served like GitHub Pages:

```
python3 -m http.server 8795 --directory /tmp/pages      # with site/ copied to /tmp/pages/functions-lab/
node tools/v3-tests/test_v420.mjs [http://127.0.0.1:8795/functions-lab/]
```

Needs `playwright-core` and Chrome (set `CHROME` to its path if Playwright's own browser is not installed).
Chrome's fake camera offers manual exposure but cannot switch back to automatic, so the page part records what the studio asks the camera for instead of reading it back.
