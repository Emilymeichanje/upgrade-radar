# TESTING.md

## 1. Commands
```bash
bash scripts/check.sh        # engine suites + 2×40 AI games, ≈9 min → "PASS" or the NEW failures only
bash scripts/check.sh ui     # the above + ~45 browser tests (Playwright + bundled Chromium), ≈15 min in total
node tests/kwE.js | grep -v ^PASS        # one suite; every line is PASS/FAIL, last line "N failed (name)"
```
`tests/known-failures.txt` holds three old failures (`gearhulk kills and gains`, `Scheming Symmetry`, `Coveted Prize`) that `check.sh` ignores.
`tests/run.sh` lists the engine suites (`ENGINE=`) and browser tests (`UI=`); a new test file must be added there or it never runs.
Browser tests can fail once under load — `check.sh` re-runs a failing one before reporting it.

## 2. Writing a behaviour test (engine)
`tests/dfc.js` is the harness. Append checks to the newest `tests/kw*.js` (copy its header) or start a new file.
```js
const T = require('./dfc.js'); const { DC, ok, mkGame, put, run } = T; const MI = s => Goldfish.manaInfo(s);
(async () => {
  { const [g, me] = await mkGame({ hooks: { humanMay: async q => true } });   // 4 players; me = human with 12 basic lands (mixed colours); 3 AI
    const o = g.players[1];
    const elf = put(g, me, DC('Llanowar Elves'));          // DC(name) = tagged card from data/cards.json; put() = straight onto the battlefield, no enter effects
    const c = DC('Giant Growth'); me.hand.push(c);
    await g.cast(me, c, 'hand', elf, { instant: true }); await run(g);        // run(g) resolves the stack
    ok('Giant Growth: +3/+3', g.powerOf(me, elf) === 4, 'got ' + g.powerOf(me, elf)); }   // 3rd argument is printed only on failure
  console.log(T.fails() + ' failed (mytest)');
})();
```
Useful moves:
- Attack: `for (const q of g.players) if (q.ai) q.ai.chooseBlocks = () => new Map(); await g.combatPhase(me, [{attacker: perm, defender: o}]); await run(g);`
- Activate: `const opt = g.abilityOptions(me, {}).find(x => x.perm === perm); await g.activate(me, opt); await run(g);`
- Enter with triggers: `await g.b8_putOnBf(me, DC('Name'))`; play a land: `await g.landEnters(me, DC('Forest'))`.
- A whole turn (upkeep, draw, end step): `g.hooks.humanTurn = async () => ({action:'end'}); await g.takeTurn(me);`
- Can it pay? `g.canPayCost(me, {...MI('{G}{U}'), card})` — pass `card` so restricted mana and reductions apply.
- Alternative cost: `hooks.humanPayOpt = async q => q.alts.find(a => a.kind === 'evoke') || null`.
- Last log lines for the failure message: `JSON.stringify(g.log.slice(-4).map(x => x.m))`.

Hooks a test can override (default in `mkGame`: first option / yes / pass):
`humanMay` (yes/no) · `humanSearch` (pick cards or permanents: `q.pool`, `q.n`, `q.dest` → return an array) · `humanChoice` (`q.options` → one option) ·
`humanNumber` · `humanModes` (`q.modes[i].card` → array of those cards) · `humanPayOpt` (`q.alts`) · `humanPayUnless` (pay a tax?) ·
`humanChoosePlayer` · `humanETB` (shock lands) · `humanDiscard` · `humanBlocks` · `humanPriority` · `humanTurn` · `humanRetarget`.

### Before you believe a failing test
1. Lands: `mkGame` gives 2–3 of each basic. A spell needing `{B}{B}{B}` cannot be cast — add lands with `g.landEnters`.
2. The default `humanSearch` takes the **first** card in the pool; the default `humanChoice` the first option. Write the hook for the choice you mean.
3. Casting an instant while something is on the stack, or on another player's turn, needs `{instant: true}`.
4. `put()` skips enter effects and summoning sickness. A creature that was *cast* is summoning sick (`perm.summoning = false` to attack).
5. A cast creature may be replaced by a re-tagged copy: find it by name (`b.card.name === 'X'`), not by `b.card === c`.
6. Calling `g.cast(...)` directly skips the legality filter the table applies. To test "can't be targeted" use `g.canTarget(player, perm, sourceCard)`; "can't respond" → `g.stackOptions(player)`.
7. After editing the board by hand: `g.refreshStatics()`.

## 3. Browser tests
`tests/ui/*.js`, Playwright, page `tests/ui/rec.html` (a table with fixed decks; Scryfall is stubbed).
`tests/ui/b50.js` is the template to copy: `fresh()` opens a table, `setup(pg, battlefieldNames, handNames)` arranges the board and floats mana,
`click(pg, cardName)` clicks the hand card, `drive(pg, rules)` answers every prompt by rule and records each prompt in `window.__seen`
(kind, `dest`, question), so a test can assert *that the player was asked*.
Table internals: `GoldfishUI.current` → `.game`, `.me`, `.prompt` (`kind`: may, search, choice, payopt, modes, num, priority…; answer with `prompt.res(value)`), `.mode` (target/attack picking).

## 4. Fixtures
- `data/cards.json` — every card; rows `[name, mana, type, oracle, cmc, power, toughness, scryfall_id, {extras for the back face}]`. Refreshed twice a week by a workflow, so card text here is current.
- `tests/fixtures/owner.json` — the owner's 1,940 cards as exported on 2026‑11‑08; rows `[id, name, mana, type, oracle, cmc, power, toughness]`. All audits default to this list. It goes stale as the owner buys cards: ask for a new "Export card text" (dashboard status bar) now and then.
- `tests/fixtures/dead_lines.json`, `keyword_coverage.json`, `b49_gaps.txt` — outputs of the audits below.

## 5. Audits (what each can and cannot tell you)
| Script | Question it answers | Blind spot |
|---|---|---|
| `node scripts/card.js "Name"` | What did the tagger make of this card? | says nothing about whether the op is right |
| `node scripts/audit-dead-lines.js owner [nameRegex]` | Which rules lines change nothing in the tagged card and are not read at run time? | lines handled by run-time text checks show as false positives; all 135 listed in `dead_lines.json` were played and work |
| `node scripts/sweep-exec.js [nameRegex] > report.json` (≈17 min for everything) | Which abilities / triggers / spells leave the game state unchanged when run on a stocked board? | cannot see an effect that happens but is wrong; ~127 units need context the board lacks |
| `node scripts/audit-keywords.js` | Which keyword mechanics in the whole card pool does the engine never mention? | "mentioned" ≠ correct |
| `node scripts/replay-recording.js <file.json> [regex]` | Replays an owner's exported game on the current engine | a recording from an older engine desyncs where prompts changed |
| `node scripts/audit-deck-risk.js <mtg-dashboard-data.json>` | Ranks the owner's decks by never-tested cards | needs the owner's export file (private; do not commit) |

To prove a rules-level change broke nothing: run `sweep-exec.js` on the old commit (in a `git worktree`) and on the new one, and diff the `findings` lists.
