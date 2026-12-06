#!/usr/bin/env node
// How does the engine read a card?  node scripts/card.js "Card Name" ["Another" …]   [--raw = full JSON]
// Prints the rules text (from data/cards.json) and what the tagger produced from it: triggers, abilities, statics, special fields.
// A rules line with nothing matching it below is a line the engine ignores (confirm with scripts/audit-dead-lines.js owner "<name>").
const path = require('path'); const root = path.join(__dirname, '..'); require(path.join(root, 'playtest.js')); const { tagCard } = Goldfish;
const J = require(path.join(root, 'data/cards.json')); const rawMode = process.argv.includes('--raw');
const skip = new Set('name mana type oracle cmc power toughness uid img img2 roles manaCost'.split(' '));
const short = (v, n = 260) => { const s = JSON.stringify(v); return s.length > n ? s.slice(0, n) + '…' : s; };
for (const n of process.argv.slice(2).filter(x => x !== '--raw')) {
  const r = J.cards.find(r => r[0] === n) || J.cards.find(r => r[0].split(' // ')[0] === n) || J.cards.find(r => r[0].toLowerCase().includes(n.toLowerCase()));
  if (!r) { console.log(`\n### ${n}: not in data/cards.json`); continue; }
  const x = r[8] || {}; const c = tagCard({ name: r[0], mana: r[1], type: r[2], oracle: r[3] || '', cmc: r[4], power: r[5] ?? undefined, toughness: r[6] ?? undefined, mana2: x.m2, power2: x.p2, toughness2: x.t2, loyalty: x.l, loyalty2: x.l2 });
  console.log(`\n### ${r[0]}   ${r[1] || ''}   ${r[2]}${r[5] != null ? '   ' + r[5] + '/' + r[6] : ''}`); (r[3] || '').split('\n').forEach((l, i) => console.log(`  ${String(i + 1).padStart(2)}| ${l}`));
  if (rawMode) { const seen = new WeakSet(); console.log(JSON.stringify(c, (k, v) => { if (typeof v === 'object' && v) { if (seen.has(v)) return '[circular]'; seen.add(v); } return v; }, 1)); continue; }
  console.log('  roles:', (c.roles || []).join(', ') || '—', '| keywords:', (c.kw || []).join(', ') || '—');
  for (const [k, lab] of [['triggers', 'trigger'], ['abilities', 'ability']]) (c[k] || []).forEach((t, i) => console.log(`  ${lab} ${i + 1}: ${k === 'triggers' ? 'when=' + t.when : 'label=' + (t.label || '') + ' cost=' + short(t.cost && t.cost.total)}  ops=${short(t.ops)}  ${short(Object.fromEntries(Object.entries(t).filter(([q]) => !['ops', 'when', 'label', 'cost', 'text', 'zone'].includes(q))), 160)}`));
  for (const k of ['etbOps', 'spellOps', 'castSelfOps', 'statics', 'anthems', 'reducers', 'alts', 'manaAb', 'produces', 'modes', 'saga']) { const v = c[k]; if (v == null || v === false || (Array.isArray(v) && !v.length) || (typeof v === 'object' && !Array.isArray(v) && !Object.keys(v).length)) continue; console.log(`  ${k}: ${short(v, 420)}`); }
  const other = Object.keys(c).filter(k => !skip.has(k) && !/^(is[A-Z]|triggers|abilities|etbOps|spellOps|castSelfOps|statics|anthems|reducers|alts|manaAb|produces|modes|saga|kw|colors|ci|p|t|backFace|mdfcBack)$/.test(k) && c[k] != null && c[k] !== false && c[k] !== 0 && !(Array.isArray(c[k]) && !c[k].length));
  if (other.length) console.log('  other fields:', other.map(k => k + '=' + short(c[k], 70)).join('  '));
  for (const f of ['backFace', 'mdfcBack']) if (c[f]) console.log(`  ${f}: ${c[f].name} — triggers ${(c[f].triggers || []).length}, abilities ${(c[f].abilities || []).length}, statics ${short(c[f].statics || {}, 120)}`);
}
