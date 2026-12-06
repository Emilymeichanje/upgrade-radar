#!/usr/bin/env node
// Table of contents for a big source file, with live line numbers (docs never carry line numbers — they go stale).
//   node scripts/outline.js [file=playtest.js] [filterRegex]
// Lists: top-level functions/classes, class methods, and `// ==== … ====` batch regions.
const fs = require('fs'), path = require('path'); const file = process.argv[2] || 'playtest.js'; const flt = process.argv[3] ? new RegExp(process.argv[3], 'i') : null;
const L = fs.readFileSync(path.join(__dirname, '..', file), 'utf8').split('\n'); let cls = '';
L.forEach((l, i) => { let m, out = null;
  if ((m = l.match(/^(?:async\s+)?function\s+([\w$]+)\s*\(([^)]{0,60})/))) out = `fn      ${m[1]}(${m[2]})`;
  else if ((m = l.match(/^class\s+(\w+)/))) { cls = m[1]; out = `CLASS   ${m[1]}`; }
  else if ((m = l.match(/^  (?:async\s+|static\s+)*([\w$]+)\s*\(([^)]{0,60})\)?\s*\{/)) && !/^(if|for|while|switch|catch|return|else)$/.test(m[1])) out = `  ${cls ? cls + '.' : ''}${m[1]}(${m[2]})`;
  else if ((m = l.match(/^\s*\/\/ ={3,} ?(.{3,90}?) ?={3,}/))) out = `REGION  ${m[1]}`;
  else if ((m = l.match(/^const (GoldfishUI|Goldfish|Replays|DUNGEONS|COMBOS)\b/))) { cls = m[1]; out = `const   ${m[1]}`; }
  if (out && (!flt || flt.test(out))) console.log(String(i + 1).padStart(5) + '  ' + out); });
