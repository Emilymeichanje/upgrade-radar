# MTG Dashboard

A static site for tracking Magic: The Gathering Commander decks and playtesting them against AI opponents. No build step, no server: GitHub Pages serves this folder as it is.

| | |
|---|---|
| `index.html` | the app: deck tracker, prices, EDHREC suggestions, playtest setup, replays |
| `playtest.js` | rules engine + AI (card text is parsed into effects the engine runs) |
| `playtest-ui.js` | the playtest table |
| `sw.js`, `manifest.webmanifest` | offline / installable app |
| `data/` | card text, EDHREC snapshot, combo index — refreshed by the workflows in `.github/workflows/` |
| `scripts/` | data builders, audits, and navigation tools for the large source files |
| `tests/` | engine tests (`node tests/<name>.js`), browser tests (`tests/ui/`), fixtures |

**Working on this repo (people and AI assistants): start with [`CLAUDE.md`](CLAUDE.md).** Then [`HANDOVER.md`](HANDOVER.md) for the current state,
[`docs/ENGINE.md`](docs/ENGINE.md), [`docs/TESTING.md`](docs/TESTING.md), [`docs/DASHBOARD.md`](docs/DASHBOARD.md). Release notes: [`docs/HISTORY.md`](docs/HISTORY.md).

```bash
bash scripts/check.sh            # run the engine tests and AI benches; prints PASS or the new failures
node scripts/card.js "Sol Ring"  # how the engine reads a card
```

Deck lists, shortlists and settings live in the browser (localStorage / IndexedDB), optionally synced through a private GitHub Gist. Nothing personal is stored in this repository.
Deploy = push to `main`.
