# CLAUDE.md — start here (read this file fully; it is short on purpose)

MTG Dashboard: a static website (GitHub Pages, no build step, no server) for one owner's Magic: The Gathering
Commander decks. It has a deck tracker and a 4-player playtest table with a rules engine and AI opponents.
Live site = whatever is on `main`. Repo: `Emilymeichanje/upgrade-radar`.

## The owner's rules — these override everything else
1. **"All cards and spells must work as what is written on them."** Model the card text; never approximate silently. If you must approximate, say so in the reply and in `HANDOVER.md` §6.
2. **"Let the cards let me choose when the effect says so."** Any "you may", "choose", "target", "up to" → the human is asked through a hook. Never auto-pick for the human. (The AI may auto-pick.)
3. **"Don't spend anything."** No paid services, no Lovable credits. Static files + free GitHub Pages + free Scryfall API only.
4. Mobile first (Samsung S25 Ultra, 384×719 CSS px), portrait and landscape.
5. Anything automated, scheduled or standing (workflows, sync rules) needs the owner's explicit yes first. Their deck lists are private: never send them to an outside service; never commit them without asking.
6. Reply style is set by the owner's account preferences (advisor persona, confidence tags). Follow those; do not restate them here.

## Budget rule: do not read the big files
| File | Size | How to use it |
|---|---|---|
| `playtest.js` | 1.7 MB, 9,100 lines, many lines 500–5,000 chars | **Never open with Read / cat / plain grep.** Use the tools below. |
| `playtest-ui.js` | 200 KB, long lines | same |
| `index.html` | 155 KB, script is lines ~268–1197, long lines | same |
| `docs/HISTORY.md` | 120 KB | grep it for a card or function name; never read through |
| `data/cards.json` | 9.8 MB (every card) | only through `scripts/card.js` or the test harness |

```bash
node scripts/card.js "Card Name"            # rules text + what the engine made of it (triggers, abilities, statics…). ALWAYS the first step for a card bug.
node scripts/where.js "regex" [file]        # short excerpts around each match, with line numbers
node scripts/where.js --fn castMode         # where a function is and how long
node scripts/where.js --op tokens           # where an effect ("op") is executed and where it is produced
node scripts/where.js --line 5660 0 1500    # characters 0–1500 of one line
node scripts/outline.js playtest.js mana    # table of contents (functions / methods / regions), filtered
grep -n -i "card name" docs/HISTORY.md | cut -c1-300     # has this come up before?
```
Always pipe other output through `| cut -c1-300`. One unfiltered grep of `playtest.js` can cost more than this whole file.

## Where things are (details in `docs/`)
- `docs/ENGINE.md` — how card text becomes behaviour, the data shapes, and the three ways to fix a card. **Read before your first engine change.**
- `docs/TESTING.md` — test harness, how to write a behaviour test, the audits, known pitfalls.
- `docs/DASHBOARD.md` — the deck-tracker page (`index.html`), storage, sync, data refresh workflows, offline.
- `HANDOVER.md` — current state, open items, rulings already confirmed correct. Read §3, §6, §7 at the start of a session.
- `docs/HISTORY.md` — full release notes (search only).

## The loop for every fix
1. **Reproduce.** `node scripts/card.js "Name"`, then a 10-line script using the harness in `tests/dfc.js` (pattern in `docs/TESTING.md`). Check the card's text before calling it a bug — `HANDOVER.md` §7 lists reports that were correct rulings.
2. **Patch with a script, never by hand-editing a long line.** Python, exact-string replace, assert the old text occurs exactly once. A failed assert writes nothing — fix the pattern and re-run the whole script.
   ```bash
   python3 - <<'PY'
   p='playtest.js'; s=open(p).read()
   def R(a,b,n=1):
       global s
       assert s.count(a)==n,(s.count(a),a[:70]); s=s.replace(a,b)
   R("exact old text", "exact new text")
   open(p,'w').write(s)
   PY
   node --check playtest.js
   ```
   Name new fields / ops / methods with the next batch prefix (`b54_…`; the last used is `b53`). Add a short `// b54: why` comment.
3. **Test.** Add a check to the newest `tests/kw*.js` (or a new file listed in `tests/run.sh`). Then `bash scripts/check.sh` (≈9 min; prints `PASS` or only the new failures). If you touched `playtest-ui.js` / `index.html` or added a prompt: `bash scripts/check.sh ui`.
4. **Ship.** `bash scripts/bump.sh` → add a bullet at the top of `docs/HISTORY.md` and one line in `HANDOVER.md` §3 (+ §6 if something stays open) → `git checkout -q -- '*.png'` (browser tests overwrite screenshots; never commit those) → commit → `git pull --rebase && git push`. Pages deploys in about a minute. Scheduled workflows also commit to `main`, so always pull first.
5. **Report** to the owner: what was wrong, what looked wrong but is correct, what was fixed, what is still open or untested.

## Things that have already cost time
- Three tests fail and have for months (`tests/known-failures.txt`); `scripts/check.sh` ignores them. Anything else failing is yours.
- Never `pkill -f http.server` (it kills your own shell). `check.sh` manages the test server by PID.
- Test "failures" are usually the test: wrong land colours, the default hook picking the first option, an instant cast with a non-empty stack needing `{instant:true}`. See `docs/TESTING.md`.
- "The audit says the line is read" does not mean the card works. Play it in a test.
- Any new call from the table UI into the engine must go through `Table.exec()`, and any new question to the human must be a hook in the `hooks` object — otherwise saved replays desync.
- The owner usually writes from a phone. Their deck lists live in their browser, not in this repo; `tests/fixtures/owner.json` is a card export from 2026‑11‑08.
