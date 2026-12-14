#!/usr/bin/env node
// Find code without reading the big files. Lines in playtest.js are often 500–5,000 characters,
// so `grep` / the Read tool flood the context. This prints short excerpts centred on the match.
//   node scripts/where.js <regex> [file=playtest.js] [width=110] [max=40]
//   node scripts/where.js --fn <methodName> [file]      where a function/method starts and how long it is
//   node scripts/where.js --op <opName>                 the `case '<op>':` that executes an op, + where it is produced
//   node scripts/where.js --line <n> [file] [from=0] [len=1500]   one line (or a slice of it)
const fs = require('fs'), path = require('path'); const root = path.join(__dirname, '..');
const a = process.argv.slice(2); const rd = f => fs.readFileSync(path.join(root, f), 'utf8').split('\n');
const show = (file, L, re, width, max) => { let n = 0; L.forEach((l, i) => { let m; const g = new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g'); while ((m = g.exec(l)) && n < max) { const s = Math.max(0, m.index - width), e = Math.min(l.length, m.index + m[0].length + width); console.log(`${file}:${i + 1}:${m.index}  ${s ? '…' : ''}${l.slice(s, e)}${e < l.length ? '…' : ''}`); n++; if (!m[0].length) g.lastIndex++; } }); if (!n) console.log('no match'); else if (n >= max) console.log(`(stopped at ${max} matches — narrow the pattern or pass a larger max)`); };
if (a[0] === '--fn') { const file = a[2] || 'playtest.js', L = rd(file); const re = new RegExp('^\\s*(?:async\\s+)?(?:function\\s+)?' + a[1].replace(/[$]/g, '\\$') + '\\s*\\('); let hit = 0;
  L.forEach((l, i) => { if (re.test(l) && /\{|=>/.test(l) && !/^\s*(?:await |return |if |const |let |[\w.$]+\.)/.test(l.replace(/^\s*(?:async\s+)?function\s+/, 'function '))) { let j = i, d = 0, started = false; for (; j < L.length; j++) { for (const ch of L[j]) { if (ch === '{') { d++; started = true; } else if (ch === '}') d--; } if (started && d <= 0) break; } console.log(`${file}:${i + 1}–${j + 1} (${j - i + 1} lines, ${L.slice(i, j + 1).join('\n').length} chars)  ${l.trim().slice(0, 160)}`); hit++; } }); if (!hit) console.log('no function named ' + a[1] + ' in ' + file); }
else if (a[0] === '--op') { const L = rd('playtest.js'); console.log('— executed at:'); show('playtest.js', L, new RegExp("case '" + a[1] + "'\\s*:"), 160, 5); console.log('— produced at:'); show('playtest.js', L, new RegExp("op:\\s*'" + a[1] + "'"), 110, 12); }
else if (a[0] === '--line') { const file = (a[2] && !/^\d+$/.test(a[2])) ? a[2] : 'playtest.js'; const rest = a.slice(2).filter(x => /^\d+$/.test(x)); const from = +(rest[0] || 0), len = +(rest[1] || 1500); const l = rd(file)[+a[1] - 1] || ''; console.log(`${file}:${a[1]} (${l.length} chars) [${from}..${from + len}]\n${l.slice(from, from + len)}`); }
else if (!a[0]) console.log(fs.readFileSync(__filename, 'utf8').split('\n').slice(1, 9).join('\n'));
else { const file = a[1] && !/^\d+$/.test(a[1]) ? a[1] : 'playtest.js'; const nums = a.slice(1).filter(x => /^\d+$/.test(x)); show(file, rd(file), new RegExp(a[0], 'i'), +(nums[0] || 110), +(nums[1] || 40)); }
