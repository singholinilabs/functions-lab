// 4.42: every Learn term page describes itself to search engines as a schema.org Course (JSON-LD), and the kit guide is
// linked from Learn and from the Studio Home. Node only, reads the built files.
//   node tools/learn-tests/test_jsonld.mjs
// © 2026 Parminder Singh. All rights reserved.
import fs from 'node:fs';
let pass = 0, fail = 0;
const ok = (n, c, d = '') => { if (c) { pass++; } else { fail++; console.log('FAIL ' + n + (d ? '  :: ' + d : '')); } };
const cur = JSON.parse(fs.readFileSync('site/learn/curriculum.json', 'utf8'));
for (const y of cur.years) for (const t of y.terms) {
  const f = 'site/learn/' + t.folder + 'index.html'; if (!fs.existsSync(f)) { ok(t.unit + ': page exists', false); continue; }
  const html = fs.readFileSync(f, 'utf8'), m = html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s);
  let ld = null; try { ld = m && JSON.parse(m[1]); } catch (e) { ld = null; }
  ok(t.unit + ': one Course block that parses', !!ld && ld['@type'] === 'Course' && (html.match(/application\/ld\+json/g) || []).length === 1);
  ok(t.unit + ': url, level and provider are right', !!ld && ld.url === 'https://singholinilabs.github.io/functions-lab/learn/' + t.folder && ld.educationalLevel === 'Year ' + y.year && ld.provider.name === 'Singholini Labs' && ld.isAccessibleForFree === true, ld && JSON.stringify({ url: ld.url, lvl: ld.educationalLevel }));
  ok(t.unit + ': cases and teacher pages carry no Course block', !fs.readFileSync('site/learn/' + t.folder + 'cases.html', 'utf8').includes('ld+json') && !fs.readFileSync('site/learn/' + t.folder + 'teacher.html', 'utf8').includes('ld+json'));
}
ok('Learn index links the kit guide', /href="\.\.\/kits\/"/.test(fs.readFileSync('site/learn/index.html', 'utf8')));
ok('Studio Home links the kit guide', /<a class="hc" href="\.\.\/kits\/"/.test(fs.readFileSync('site/v3/index.html', 'utf8')));
console.log((fail ? 'FAILED ' : '') + 'jsonld: ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
