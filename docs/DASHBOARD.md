# DASHBOARD.md — the deck tracker (`index.html`) and everything around the engine

`index.html` is the whole app shell: markup and CSS up to about line 267, one `<script>` from about line 268 to 1197.
Lines are long; navigate with `node scripts/where.js "<regex>" index.html` and `node scripts/outline.js index.html`.

## 1. What the owner sees
Top navigation: **Decks** · **Playtest** · **Replays** (`#nav-decks`, `#nav-play`, `#nav-rep`; views `#home`, `#play`; hash routes `#playtest`, `#playtest/game`, `#replays`).
- **Decks** (`renderHome`, `deckCard`, `openDeck`, `renderTab`): one tile per commander with price (SGD), bracket, colour identity.
  Inside a deck: tabs **New cards** (Scryfall, incl. previews), **EDHREC picks** (`liveEdh`, `statsFor`, `score`), **Your list** (paste a list; `parseListFull`).
  Bracket estimate: `assessBracket` / `effBracket` / `renderBracketBox` / `fixesFor` / `cutPlan` (named cuts to reach a lower bracket), rules of the 14 Dec 2026 update (five brackets). Game Changers = Scryfall's `game_changer` flag corrected by `GC_ADD` / `GC_DEL`; fast-mana subset `GC_FAST`; two-card combos from `data/combos.json`; mass land denial and extra turns by text match. Stored bracket values: `'2'`,`'3'`,`'4'`,`'5'`,`'cEDH'`. Prices: `refreshPrices`, `fetchFx`.
- **Playtest** (`openPlaytest` → `startGame` → `startGame0`): pick a deck and three opponents; builds four 100-card decks
  (`padBasics` fills old lists that lost land counts), loads `playtest.js` + `playtest-ui.js` by version pin, hands over to `GoldfishUI`.
- **Replays** (`openReplays`): recorded games (IndexedDB), playable step by step.
- Menu: **New sets** (`toggleSets` / `setsFetch` / `setsRender`: Scryfall set list → new cards per deck, mechanics, `Goldfish.auditCard` on every new card, report for Claude; remembers counts in `localStorage['sets-seen']`), **Rules check** (`toggleCheck`: the same engine check over the owner's saved lists), Sync, Offline, Bulk lists, Export / Import, **Export card text**.
- Status bar: Refresh data, Refresh prices.

## 2. State and storage (all in the owner's browser — nothing private is in this repo)
- In memory: `S` (`S.decks[slug] = {list, …}`, `S.cmdr`, `S.snap`, filters), `PT` (`PT.cfg`, `PT.table`), `CDB` (card cache).
- `localStorage`: `decks`, `cmdrs`, `prices`, `filters`, `sort`, `since`, `theme`, `cfg`, `mtgAlias`, `sync-token`, `sync-gist`, `offline`, `sets-seen`; playtest: `pt-settings`, `pt-save` (game in progress), `pt-tokart`, `ptSort`, `fx`.
- IndexedDB: `mtg-offline` (card data), `pt-replays` (recordings, max 200).
- Writing `localStorage.decks` from outside does not stick while the owner's tab is open (the page writes its copy back). Change decks through the page's own controls.

## 3. Data files and who updates them
| File | Content | Updated by |
|---|---|---|
| `data/cards.json` (9.8 MB) | every paper card: `[name, mana, type, oracle, cmc, power, toughness, scryfall_id, {extras}]` | `.github/workflows/cards.yml` → `scripts/build-cards.py`, Tue & Fri |
| `data/snapshot.json` | EDHREC data per commander | `snapshot.yml` → `build-snapshot.py`, Mon & Thu |
| `data/combos.json` | two-card combos (Commander Spellbook) | `combos.yml` → `build-combos.py`, Mon |
| — | deploy to GitHub Pages on every push to `main` | `pages.yml` |

These workflows commit to `main` by themselves, so `git pull --rebase` before every push. They were each approved by the owner; do not add or change scheduled jobs without asking.

Card data at run time, in order: device cache (IndexedDB) → Scryfall API (`cardsNamed` / `cardsNamedNet`, batches of 75, timeouts, back-off) → `data/cards.json`.
`slim()` reduces a Scryfall card to the fields the engine uses (both faces). Name aliases for alternate printings: `ALIAS`.

## 4. Sync and offline
- **Sync**: one private GitHub Gist under the owner's own token (`syncNow`, `mergeDecks`, `findGist`, `gh`). Newest edit wins per deck. The token never leaves the browser.
- **Card pack**: a device that can reach Scryfall publishes slim card data to the same gist (`packPush`); a device that cannot pulls it (`packPull`).
- **Offline / PWA**: `sw.js` (bump `SW_VERSION` only when its logic changes) caches the shell network-first, card pictures cache-first; `offDownload` pre-fetches all deck cards and pictures.

## 5. Version pins (why a deploy needs a bump)
`index.html` loads `playtest.js?v=N` and `playtest-ui.js?v=N` and shows `engine:'vN'`. Browsers and the service worker cache by that URL,
so a change to either script reaches the owner only after `bash scripts/bump.sh`. The exported game log prints the version — check it first when a report describes a bug that is already fixed.
`staleBuild()` warns the owner before a game if their tab is older than the live site. `PAGE_BUILD` is a separate stamp for the deck loader; bump it when you change `startGame0`.

## 6. The table UI (`playtest-ui.js`)
`GoldfishUI.start(el, seats, opts)` creates a `Table`: renders seats, hand, stack, log; turns engine hooks into prompts (`ask(kind, ctx)`),
click handling in `action()`, smart priority stops in `shouldStop`, save/resume, undo, sound, token art, mobile layout, log export (`logText`).
Recording for replays wraps every hook and every `Table.exec()` call — which is why new engine calls from the UI must go through `exec()`.
Prompt wording for pickers comes from the `dest` map (search `const dest = {`).
