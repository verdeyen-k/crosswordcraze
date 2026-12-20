# Crossword Craze v1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A playable 2–4 player, one-device Crossword Craze with all 20 powers.

**Architecture:** `rules.js` is pure game logic (no DOM), loadable in Node for tests and in the browser as
`window.CCRules`. `ui.js` draws the board/hand and drives turns and the interactive powers by calling
`rules.js`. `words.js` is generated data (dictionary + power tags).

**Tech Stack:** plain HTML/CSS/JS, Fredoka font, Node 20 `node --test` for tests.

**Spec:** `crosswordcraze/DESIGN.md` (+ `abilities.txt`, `words5.txt`)

## Global Constraints

- Board 12×12; draw 5 per turn; unlimited hand; 1 point per placed letter; max word length 5.
- Bag = 2 standard sets, no blanks: A9 B2 C2 D4 E12 F2 G3 H2 I9 J1 K1 L4 M2 N6 O8 P2 Q1 R6 S4 T6 U4 V2 W2 X1 Y2 Z1 (×2).
- Powers only for the main word when it is 5 letters and tagged in `words5.txt`.
- Power numbers as in DESIGN.md table (snake 7, flood 7, burn 5, farm 5, space 3 swaps, christmas 3/6, government 2, love 5, robot 2 turns, night torch 2).
- Colours (from the site's 8): red #ff6b6b, blue #4dabf7, green #51cf66, yellow #ffd43b, orange #ff922b, teal #20c997, purple #9775fa, pink #f783ac.
- No typed names; players are colours.

## Review Focus

1. A placement that also makes side words: every new line ≥2 letters must be a dictionary word and ≤5 → test in Task 2.
2. Ancient letters: beam stops at them, monster/flood/space/beam can't remove/move them → tests in Task 3.
3. Robot shield blocks burn/cross/swamp/night/taxes aimed at the shielded player → test in Task 3.
4. Bag running out during draws (number, christmas, farm) gives what's left without crashing → test in Task 3.
5. Game end: bag empty and a full round of passes ends it; a played word resets the pass count → test in Task 2.

---

### Task 1: Word data

**Files:** Create `tools/build-words.js`, `words.js`, `package.json` (`{"scripts":{"test":"node --test tests/"}}`).

- [ ] `node tools/build-words.js <enable1.txt>` writes `words.js`: `globalThis.CCWords = { list: "AA AB ...", tags: {LASER:"beam",...} }` (2–5 letter words, uppercase; tags from `words5.txt` where tag ≠ `-`).
- [ ] Verify: `node -e "require('./words.js');console.log(CCWords.tags.LASER)"` → `beam`.

### Task 2: Core rules (`rules.js`, `tests/rules.test.js`)

**Produces:** `newGame(nPlayers, colors, rng) → state`, `startTurn(state)`, `checkPlacement(state, tiles) → {ok, error?, main:{word,cells,dir}, words:[...], points}`,
`playWord(state, tiles) → {points, power|null}`, `pass(state)`, `isValidWord(w)`, `powerOf(word)`.
`tiles` = `[{r,c,ch}]` from the current hand. State: `board[r][c] = {ch, owner, stone, grown} | null`, `blocked[r][c] = snakeId|0`,
`players[i] = {color, hand:[], score, shield}`, `cur`, `bag`, `fx = {cross, swamp, night, path, extra}`, `passes`, `over`, `words:[{cells,stone}]`.

- [ ] Tests: first word must cover a middle square (5/6,5/6); later words must touch; one line, no gaps; side words checked; >5 run rejected; blocked squares rejected; letters must be in hand; points = tiles placed; game ends after bag empty + full round of passes, reset by a play.
- [ ] Implement, run `npm test`, all pass.

### Task 3: Powers (`rules.js`, `tests/powers.test.js`)

**Produces:** automatic powers applied in `playWord`; interactive ones return `power` and are finished by
`doSnake(state,r,c,dir)`, `doFlood(state,cells)`, `doSwap(state,a,b)`, `doMonster(state,r,c)`, `doPaint(state,r,c)`, `canSnake(state)`.

- [ ] Tests, one per power: beam cross shape + stops at stone, passes through snake; cross requires through-word else only pass; snake 7 empty squares; flood ≤7 into hand; burn 5 from next player (shield blocks); number values incl. DOZEN 12; farm grows ≤5 touching, +1 each; ancient marks stone; swamp limits next player's words to ≤3; build gives one extra word, no chain; night flag for next player; space 3 swaps skipping stone; christmas 6 then 3 each, bag short ok; monster eats most recent non-stone word through a cell; paint removes snake / unstones word; robot shield 2 own turns; science picks a non-science power; government 2 from each other, floor 0; path lets next-turn word float; love +5.
- [ ] Implement, `npm test` all pass.

### Task 4: Screen (`index.html`, `style.css`, `ui.js`)

- [ ] Setup: 2–4 players, tap colours. "Pass the device" cover between turns hides the hand.
- [ ] Board grid, hand tiles, tap tile → tap square, tap placed tile to take back; Play / Clear / Pass / Shuffle; scores, bag count, messages.
- [ ] Power banner (emoji + name + one line). Interactive modes for snake (rotate), flood (pick up to 7, Done), space (3 swaps, Done), monster, paint. Night torch on pointer. Science spinner. Game-over screen.
- [ ] Check: open in browser via a local server and play a few turns; `node --check` every JS file.

### Task 5: Docs and publish

- [ ] `README.md` in kid language; `version.txt`; git repo; GitHub repo `verdeyen-k/crosswordcraze` + Pages; card in `verdeyen-games/index.html` and its README; push both (approved: "push when finish").
