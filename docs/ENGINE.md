# ENGINE.md — how the playtest engine works, in the order you need it

Line numbers are deliberately absent (they move every deploy). Get live ones with
`node scripts/outline.js playtest.js <filter>` and `node scripts/where.js --fn <name>`.

## 1. The idea in five lines
1. At load, each card's rules text is **tagged**: `tagCard(raw)` returns a card object whose text has been turned into data — triggers, activated abilities, statics, enter effects, spell effects. Effects are lists of **ops**: `[{op:'draw', n:2}, {op:'tokens', …}]`.
2. A `Game` holds four players and runs turns. When something happens it looks at the tagged data and calls `runOps(player, ops, sourceCard, ctx)`.
3. `runOpsCore` is one huge `switch (op.op)` with ~1,200 `case`s. Each case is the implementation of one effect.
4. Whenever a **human** has to decide something, the engine awaits a **hook** (`hooks.humanMay`, `hooks.humanSearch`, …). The table UI answers with a prompt; tests answer with a function; AI players never reach hooks.
5. Everything the game does is announced with `this.say(text, player)` — that is the game log the owner exports.

So a card bug is always one of: (a) the text was tagged wrong or not at all, (b) the op's `case` does the wrong thing,
(c) the human was not asked, (d) a rule outside the card (mana, targeting, zones, combat) is wrong.
`node scripts/card.js "Name"` tells you (a) in ten seconds.

## 2. File layout of `playtest.js`
One IIFE exposing `Goldfish = { tagCard, Game, AI, buildDeck, manaInfo, parseOps, auditCard, … }` (works in the browser and in node via `require`).

| Part | What it is |
|---|---|
| top: `manaInfo`, `parseOps`/`parseOps0`, `tagModes`, `tagStatic`, `tagFlags`, `tagCastOptions`, `matchesFilter`, `costParts`, `tagAbilities`, `parseManaAbility`, `b51_mana`, `b50_post`, `tagCard`/`tagCard1`/`tagCard0` | **Tagging**: text → data |
| `class Game` (≈ 5,300 lines) | state, turns, stack, mana, combat, zones, `runOpsCore` |
| `class AI` | every decision an AI seat makes |
| `auditCard` + export | coverage self-check |

Regions are marked `// ==== fixes bN (parse|ops|ai|methods) ====`. "bN" is just the batch a change belonged to (b1 … b53);
a `bN_` prefix on a name tells you which `docs/HISTORY.md` entry explains it (`grep -n "b47_cfgs" docs/HISTORY.md`).

## 3. Tagging pipeline
`tagCard(raw)` = `b50_post(tagCard1(raw))`
- `raw` = `{name, mana:'{1}{G}', type, oracle, cmc, power, toughness, mana2/power2/toughness2/loyalty…}` (see `RAW()` in `tests/dfc.js`).
- `tagCard0` does the work: type flags (`isCreature`, `isLand`…), keywords (`kw[]`), `roles[]` (rough labels the AI uses: removal, ramp, draw, wipe, counter, tutor…), mana (`produces[]`, `manaAb`), cast options (`alts[]`, flashback, kicker…), then `tagAbilities`.
- `tagAbilities(card)` walks the text **line by line**. Each line is lower-cased and the card's own name replaced by `this card`. A long chain of handlers of the form `if ((m = l.match(/…/))) { …; continue; }` runs; the first match wins. Helpers inside it:
  - `TR(when, ops, extra)` → `card.triggers.push({when, ops, …})` (`when`: `attack`, `dies`, `upkeep`, `end`, `cast`, `combatDamage`, `creatureEnters`, `landfall`, …)
  - `ETB(ops)` → `card.etbOps` (enter-the-battlefield effect)
  - `AB(cost, ops, extra)` → `card.abilities.push({cost, ops, speed, tap, label, …})`; `PW(label, ops)` for loyalty abilities
  - `ST(key, value)` → `card.statics[key]` (continuous effects, read all over the engine as `b.card.statics.someKey`)
  - `RED({...})` → cost reducers
  - most handlers get their ops from `parseOps("effect sentence")`.
- `parseOps(text)` turns one effect sentence into ops. It starts with **preamble blocks** for exact wordings (each batch added some) and then falls through general patterns.
- `tagCard1` exists for "Max speed" cards (tags the card twice). `b50_post(card)` runs last: card-level fix-ups keyed on the **raw, case-sensitive** oracle text.
- Some cards are re-tagged while on the battlefield (chosen creature type: `chosenTypeCard`; Sieges: `siegeCard`; Rooms: `roomView`; double-faced: `backFace` / `mdfcBack`). `perm.card` is then a new object; the printed card is `perm.card.orig`.

## 4. Data shapes you will touch
```text
player   { name, life, hand[], library[] (TOP = last element), graveyard[], exile[], command[], battlefield[perm],
           pool[{c:'G', …}] (floating mana), human:true | ai:AI, poison, speed, cmdTaxBy{} … }
perm     { id, card, tapped, summoning, counters (+1/+1 only), ck{named counters}, loyalty, attachedTo (perm id),
           chosenType, chosenColor, faceDown, damage, enteredTurn, attackTurn, … }      card data = perm.card
card     { name, type, oracle, mana, cmc, colors[], kw[], roles[], triggers[], abilities[], statics{}, anthems[], reducers[],
           etbOps[], spellOps[], alts[], produces[], manaAb, isCreature/isLand/…, token, orig, ownerI, uid }
trigger  { when, ops[], zone, + filters (who, attackerFilter, self, may, thr, maxSpeed…) }
ability  { label, cost (from manaInfo), tap, ops[], speed:'instant'|'sorcery', loyalty, oncePerTurn, xcost, text, … }
cost     { generic, pips{W,U,B,R,G}, total, x?, card? }        build with Goldfish.manaInfo('{2}{G}{G}')
stack    game.stack[] of { id, kind:'spell'|'ability'|…, card, caster, target, x, kicks, alt, … }   top = last
ctx      what a running op knows: { perm (source permanent), target, x, attacker, defender, spell, … }
```
`game.active` = index of the player whose turn it is, `game.phase` (`main1`, `combat`, `main2`, `end`…), `game.turn`.

## 5. Methods worth knowing by name (find with `where.js --fn`)
- Turn: `takeTurn`, `combatPhase`, `endStep`, `refreshStatics` (recomputes every continuous effect; call it after you change the board by hand in a test).
- Casting: `castMode` (can I cast this now, and how), `altOptions` (alternative costs), `costOf`, `cast` → `putOnStack` → `resolve`, `castFreeCard`.
- Mana: `manaSrcs` (every source and what it can make for *this* cost), `landInfo`, `manaPlan`/`manaPlan0` (which sources pay), `payCost`, `canPayCost`, `tapForMana` (manual tap).
- Permanents: `enterPerm` (low level), `b8_putOnBf` (enter with all enter triggers — use this when an effect puts something onto the battlefield), `landEnters`, `destroy`, `sacrifice`, `bounce`, `exilePerm`, `toZone` (handles owner and commander-zone replacement).
- Abilities: `abilityOptions`, `canUseAbility` (all "activate only if…" gates), `activate`.
- Triggers: `trigger`, `runTrig`, and emitters such as `combatDamageTriggers`, `_attackTriggers`, `_deathTriggers`, `castTriggers`, `landfall`.
- Asking the human: `pickPerm(p, src, pool, {dest})`, `chooseFromList(p, src, cards, n, dest)`, `choosePlayer`, and direct hooks `humanMay({p, card, question})`, `humanChoice({p, card, question, options})`, `humanNumber`, `humanModes`, `humanPayOpt` (alternative cost), `humanPayUnless` (tax). `dest` is a short label; add its wording to the `dest` map in `playtest-ui.js` (`node scripts/where.js "const dest = \{" playtest-ui.js`).
- Numbers: `powerOf`, `toughOf`, `counterAmt(p, n)` (applies Doubling Season-style modifiers — always use it when adding counters), `changeLife`, `damagePlayer`, `draw`.
- Targeting legality: `canTarget(p, perm, src)` (hexproof, shroud, protection, ward handled elsewhere).
- AI: `AI.mainPhase`, `castValue`, `chooseAttacks`, `chooseBlocks`, `stackResponse`, `opsValue` (how good an effect is — an op the AI should use needs a value here, otherwise it is worth 0).

## 6. The three ways to fix a card (pick the first that fits)
**A. Post-tag fix in `b50_post`** — safest; use when a specific wording produced nothing or the wrong thing.
Match the raw text, push the right data, and add a new op if needed:
```js
// in b50_post(card), `o` is the raw oracle text, `T` is card.triggers
if (card.isPlaneswalker && /^Whenever a creature you control deals combat damage to a player, put a loyalty counter on /m.test(o) && !hasOp('b51_loyalty'))
  T.push({ when: 'combatDamage', zone: 'battlefield', who: 'a creature you control', ops: [{ op: 'b51_loyalty', n: 1 }] });
// in runOpsCore, next to the newest cases:
case 'b51_loyalty': { const pm = ctx.perm; if (!pm || !p.battlefield.includes(pm)) break;
  const n = this.counterAmt(p, op.n || 1); pm.loyalty = (pm.loyalty || 0) + n; this.say(`— ${n} loyalty counter on ${pm.card.name}`, p); break; }
```
To find a trigger shape to copy, run `scripts/card.js` on a card that already does something similar.

**B. A line handler in `tagAbilities` or a preamble in `parseOps0`** — when a whole family of cards shares the wording.
Put the new handler *before* the general one that currently catches the line (find it with `where.js "part of the regex"`), and end it with `continue;`.

**C. Fix the rule itself** (mana, targeting, combat, zones) — when the card is tagged correctly and several cards misbehave the same way.
These touch every game: run `bash scripts/check.sh` and compare an execution sweep (`docs/TESTING.md` §5) before shipping.

Whichever you choose:
- A human decision → hook. Pattern: `const yes = p.human ? !!(this.hooks.humanMay && await this.hooks.humanMay({p, card: src, question: '…'})) : <AI rule>;`
- Counters through `counterAmt`, entering permanents through `b8_putOnBf`, leaving through `toZone`/`destroy`/`sacrifice`/`bounce` (they handle tokens, commanders, stolen cards, mutated piles).
- Say what happened with `this.say('— …', p)`; the owner debugs from the log.
- After changing `perm.card` data or the board in place, `this.refreshStatics()`.

## 7. Known approximations (do not be surprised; fix only if asked or if a game shows it matters)
See `HANDOVER.md` §6 for the current list (auto-pay discards unused mana from a multi-mana tap, "N damage to each creature" is toughness ≤ N, abilities choose targets on resolution, …).
