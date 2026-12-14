# HANDOVER — MTG Dashboard / Playtest Engine

The project's memory. `CLAUDE.md` is the entry point and tells you how to work here; this file tells you **where things stand**.
Keep it short: every deploy changes §3 (and §6 if something stays open) and adds the full note to `docs/HISTORY.md`.

## 1. What this is
A static web app on GitHub Pages for the owner's Magic: The Gathering Commander decks: a deck tracker (`index.html`) and a
4-player playtest table (`playtest.js` rules engine + AI, `playtest-ui.js` table). The owner plays against three AI decks, mostly on a phone,
exports the game log or recording, and asks for whatever went wrong to be fixed. Guides: `docs/ENGINE.md`, `docs/TESTING.md`, `docs/DASHBOARD.md`.

## 2. The owner's standing rules (non‑negotiable)

1. **"All cards and spells must work as what is written on them."** Fidelity to oracle text beats convenience. If an interaction isn't modelled, model it; don't approximate silently.
2. **"Don't spend anything."** No Lovable credits, no paid services. Everything is static files + free GitHub Pages + Scryfall's free API (token art, cached).
3. The owner plays real games, **exports the history log**, pastes it in, and asks "study this game and fix accordingly." That log is the primary bug source. Treat every line as evidence; verify against the card's oracle text before calling anything a bug — several "bugs" so far were correct rulings (see §7).
4. Mobile first: Samsung S25 Ultra, Chrome/DuckDuckGo, viewport 384×719 CSS px @2.81×. Portrait and landscape both matter.

### Reply persona the owner requires (from their preferences)
Advisor, not assistant. First sentence must challenge an assumption or expose a gap. Tag claims `[Certain]` / `[Likely]` / `[Guessing]`. Lead with the uncomfortable truth. No warm‑ups. Banned: "Great question", "You're absolutely right", "That makes a lot of sense", "Absolutely", "Definitely". Disagree with structure ("I disagree because… instead… the risk is…"). Don't fold to pushback without new information.

## 3. Current state

- **Deployed: v158** (2026‑11‑26). Engine tests: only the three failures in `tests/known-failures.txt`; AI benches 0 hangs / 0 errors; all browser tests pass.
- Card data the tests use: `data/cards.json` is refreshed twice a week; the owner's card list (`tests/fixtures/owner.json`) is from 2026‑11‑08.

Last deploys (full notes: `grep -n "v158" docs/HISTORY.md`):
| Version | What changed |
|---|---|
| 2026‑12‑15 (dashboard) | Cut planner: in a deck's bracket box, pick a lower bracket and get the named cards to cut (`cutPlan`), least-played-with-this-commander first. |
| 2026‑12‑15 (dashboard) | Bracket check rewritten for the Commander Brackets update of 14 Dec 2026: five brackets (4 = High-Power, 5 = Unlimited), fast-mana Game Changers, any two-card combo → 4, mass land denial → 5, 2+ extra-turn cards → 4; ten cards added to and four removed from the Game Changers list (`GC_ADD` / `GC_DEL` in `index.html` — edit them at the next update). `tests/ui/brackets.js`. |
| 2026‑12‑14 (dashboard) | **New sets** panel with one Update button: upcoming / recent sets, new cards per deck, mechanics, engine check of every new card, report to hand to Claude. `tests/ui/sets.js`. Not yet run against the real Scryfall by the owner. |
| v158 | "As this enters, choose a color" now asks the player. Browser test for the new prompts (`tests/ui/b50.js`). All 135 audit-flagged lines played and confirmed working. |
| v157 | Auto-pay gives a multi-colour tap exactly its colours (Utopia Sprawl's Forest = {G}+{U}; Bloom Tender one of each). |
| v156 | Dead-line audit (`scripts/audit-dead-lines.js`). Restricted mana (Cavern of Souls, Unclaimed Territory, Plaza of Heroes…) is now really restricted; counted mana (Axebane Guardian, Circle of Dreams Druid…); Tainted and Urza lands; Utopia Sprawl / Wild Growth; Morophon; Commandeer / Misdirection pitch; both Kaitos; Parapet Thrasher; Tectonic Giant; Birgi; Joraga Warcaller. |
| v155 | Behaviour tests for every keyword mechanic on the owner's cards (`tests/kwA–kwE.js`, ~190 checks). Mutate rebuilt; artifact offering, riot, fabricate ask; miracle, warp, extort, splice, reconfigure, Kozilek manifest fixed. |
| v154 | Speed / max speed, exhaust, madness, mayhem, unearth. |
| v153 | Cipher. |
| v152 | Lands whose mana costs mana (Cabal Coffers, filter lands); Deflecting Swat on abilities. |
| v150–v151 | Every two-faced card in the owner's lists; card ownership (stolen permanents return to their owner); battles. |

## 4. How to work here
See `CLAUDE.md` (tools, the fix loop, shipping) and `docs/TESTING.md`. In one line: `node scripts/card.js "Name"` → small test → scripted patch → `bash scripts/check.sh` → `bash scripts/bump.sh` → notes → push.

## 5. Engine map
See `docs/ENGINE.md`.

## 6. Open items

**Waiting for the owner**
- Decks they had set to the old Bracket 4 (no limits) are still stored as 4, which now means High-Power; only a list that breaks Bracket 4's limits is moved to 5 automatically. They may want to move some to 5 by hand.
- Next bracket check-in is announced for 2027‑03‑08: update `GC_ADD` / `GC_DEL` / `GC_FAST` and the rules in `assessBracket` then.
- First real run of Menu → New sets → Update now (it was built against stubbed Scryfall answers). When they paste a `new-sets-report.json`, that is the work list: build the mechanics marked `inEngine:false`, then the cards with `MISSING` lines.
- Playtest reports for the v155–v157 changes. Most valuable: decks with Cavern of Souls / Unclaimed Territory / Plaza of Heroes (restricted mana), Morophon, the Elf / mana-creature deck, Nethroi (mutate), Kaito, Parapet Thrasher / Tectonic Giant.
- A fresh "Export card text" (cards bought since 2026‑11‑08 are untested) and, when at a computer, permission to re-read the saved deck lists.
- Decisions not yet made: which mechanics outside their collection to build (80 keywords in the card pool are not implemented — `tests/fixtures/keyword_coverage.json`); an AI that adapts to the opponent's deck; whether deck lists may be committed as a test fixture; a "repeat until I stop" button for loop abilities.

**Known approximations (the card does not work exactly as written)**
- Auto-pay throws away unused mana from a multi-mana tap (Sol Ring for {1}; a sprawled Forest for {G}). Tapping by hand floats it.
- "N damage to each creature" (Fire Magic and similar) destroys creatures with toughness ≤ N instead of marking damage.
- Artifact offering reduces the cost by mana value only (colour ignored). Riot's haste is "not summoning sick".
- Counterspells restricted to "that targets you / a permanent you control" are not restricted.
- Triggered abilities choose targets when they resolve; Deflecting Swat on an ability therefore works by handing the redirecting player the choices (caveats in HISTORY v152).
- A defeated battle's back face enters directly (not cast); 18 battles have no enter effect.
- Nykthos = devotion − 2 as a plain tap. Somberwald Sage's mana also pays for abilities.
- Not modelled: Trait Doctoring; cipher's copy is not put on the stack; The Mystery Raceway; Forgotten Cellar's replacement effect; Chandra, Awakened Inferno's exile rider.
- 64 rules lines on madness / unearth / speed cards are unread (`tests/fixtures/b49_gaps.txt`).
- About 14 effects still pick for the human instead of asking (list in HISTORY v141: lili9, expressive, agadeem, kozilek discard, seasonBurrow, doppelgang, countersEachUpTo, reanimTotalPower, eladamri, airbendAll, oppTutorTop, stickTogether, untapArtifacts). `valakutExpl` / `vincent` use life loss where the card says damage.

**AI**
- Never uses Mistveil Plains; always splices; sacrifices its most expensive artifact to offering; does not aim redirects at abilities; no search for a winning line.

**Not verified**
- ~127 abilities do nothing on the bare sweep board and were last judged (context-dependent) at v121.
- Not clicked through in the browser: Commandeer / Misdirection pitch pick, Tectonic Giant's keep-one pick, Parapet Thrasher's modes, Mistveil Plains.
- Replays recorded on an older engine can desync (the replayer says so and stops).

## 7. Rulings already confirmed correct (don't "fix" these again)

- Azog's amass going to an opponent — card text.
- Commander‑damage wins existed before; only the badge was missing (now added).
- Swords to Plowshares was castable (needed the target prompt); Exotic Orchard colours come from opponents' lands.
- Airbender's Ascension quest counter was legitimate.
- Phil Coulson ability was legal (click target).
- Sisay 78/116 life totals correct (Bayek double strike).
- Carrion Feeder sacrificing itself *in response to exile* is correct play and intentionally kept.
- Oath of Teferi + Aminatou + Nicol Bolas, God-Pharaoh is a value engine, not an infinite: three Bolas activations per turn.
- Astral Dragon copying an opponent's Currency Converter → two 3/3 flying Dragons *named* Currency Converter attacking: correct; Swords naming "Currency Converter" is correct.
- Cursed Mirror copying Firion, then being equipped and attacking as "Firion": correct.
- Firion's token copy of a legendary Equipment dies to the legend rule; the AI keeps the original: correct.

## 8. How the owner tests and reports
Plays a full game on the phone, taps **Export game** (one file: the recording, with the text log inside) and sends it, usually with a list of what looked wrong.
The header has the engine version and each deck's size; `[hand · …]` lines show every player's hand at turn start and end; `[stop]` lines show each time they were asked.
Replay it with `node scripts/replay-recording.js <file> [regex]`. Check each complaint against the card text first (§7).

## 9. Starting a session
1. Read `CLAUDE.md`, then §3, §6, §7 here. Do not read `docs/HISTORY.md` or the source files end to end.
2. `git pull --rebase`. If you will change code: `bash scripts/check.sh` once, to know the starting point is clean.
3. Do the work with the loop in `CLAUDE.md`. Ship. Update §3 / §6 and `docs/HISTORY.md`.
