# Learn page tests
`test_learn.mjs` checks site/learn: curriculum.json matches each term's mission list, no em dashes or emoji, every page loads with no console errors or missing files, the index works by keyboard, and the site's offline copy (site/sw.js) does not swallow Learn pages. Run steps are at the top of the file.

`test_term2.mjs`: Year 9 Term 2 missions 3 to 6 (29 checks). Clicks through every step of each mission like a student, checks wrong answers do not count, checks the numbers shown (PWM, LDR divider readings, tone timing, reaction times) and the next-mission links. Same server as above.
Note: if the test server has no favicon.ico, Chrome's request for it shows as a 404 console error on the first page; put any small file at the server root.
