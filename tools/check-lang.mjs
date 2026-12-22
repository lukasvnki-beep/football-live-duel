// Finds app texts that are missing in German or Italian: node tools/check-lang.mjs
// Every line of DICT in settings.js (English|French|Spanish) needs a line in lang/de.js and lang/it.js.
import fs from 'node:fs';
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const lines = t => t.split('\n').filter(l => l.includes('|')).map(l => l.split('|'));
const norm = s => s.replace(/\s+/g, ' ').trim();
const between = (s, a) => { const i = s.indexOf(a) + a.length; return s.slice(i, s.indexOf('`', i)); };
const dict = lines(between(read('settings.js'), 'const DICT = `'));
let bad = 0;
const say = m => { bad++; console.log(m); };
for (const p of dict) if (p.length !== 3 || p.some(x => !x.trim())) say('settings.js: ' + p.join('|'));
for (const l of ['de', 'it']) {
  const L = lines(between(read(`lang/${l}.js`), `.${l} = \``)), have = new Set(L.map(p => norm(p[0])));
  for (const p of L) if (p.length !== 2 || !p[1].trim()) say(`lang/${l}.js: ` + p.join('|'));
  for (const p of dict) if (!have.has(norm(p[0]))) say(`lang/${l}.js is missing: ` + p[0]);
}
console.log(bad ? bad + ' problem(s)' : 'All ' + dict.length + ' texts are there in 5 languages.');
process.exit(bad ? 1 : 0);
