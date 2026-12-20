# Crossword Craze: design

Written 2026-12-20 from the design interview with the kid. The kid made up the game, the rules and all
20 powers; anything marked **(Claude's call)** was filled in by Claude and can be changed after playtesting.

## What it is

A crossword-building word game where 5-letter words have powers based on what they mean
(fire words burn, water words flood, and so on). It is part of the Verdeyen Games site and should feel
like the other games: chunky, colourful, Fredoka font, works on computer and phone.

## Goals

- Version 1: 2 to 4 players on one device, every one of the 20 powers working.
- Easy to change which words have which power: `words5.txt` is the source, the kid edits tags there.
- Easy to change a power's numbers later (7-square snake line, 5 burned letters, and so on).

Non-goals for version 1 (planned for later): computer players (Very Easy to Insane), online rooms.

Anti-goals: no typing names or chat; no long tutorial. Powers must be obvious when they happen (big
banner with the power's emoji and name), otherwise players won't understand what just changed.

## Core rules (decided by the kid)

- Board is 12×12.
- Letters come from a bag with the same mix as standard word-tile games (lots of E, one Z...).
  No blank tiles **(Claude's call)**.
- At the start of each turn the player draws 5 letters. They play what they can and keep the rest.
  Hand size is unlimited.
- 1 point per letter placed.
- Longest word allowed is 5 letters.
- Only 5-letter words have powers. Shorter words just score.

## Core rules (Claude's calls)

- Bag is **two** standard sets (196 letters), because everyone draws 5 a turn and one set ran out too fast.
- Placing works like a normal crossword: one word per turn, letters in one row or column, no gaps,
  must touch a letter already on the board (first word must cover a middle square).
- Every new line of 2+ letters made by the placed letters must be a real word, and no line can be longer
  than 5. Lines that don't include a newly placed letter are not checked (farm and teleport can leave
  junk on the board).
- The power fires only for the main word (the line the player placed along), not for side words.
- Score: 1 point per newly placed letter. Power bonuses are added on top.
- A player can press **Pass** at any time.
- Game ends when the bag is empty and every player passes in a row (one full round). Highest score wins.
- Word list: ENABLE (public domain), words of 2 to 5 letters. 5-letter power tags come from `words5.txt`.

## The 20 powers

Full wording and every open guess is in `abilities.txt`. Short version:

| Tag | Power | Effect |
|---|---|---|
| beam | BEAM | Beams shoot from both ends of the word and both ways out of the 3rd letter, to the edges, removing letters. |
| cross | CROSS | Next player must play a word through a letter of this word, or miss their turn. |
| snake | SNAKE | Place a 7-square blue line (across or down) anywhere on empty squares. No letters can go there. |
| flood | FLOOD | Choose 7 letters on the board; they go into your hand. |
| burn | BURN | Next player loses 5 random letters from their hand (gone for good). |
| number | NUMBER | Draw extra letters: the word's number (FORTY = 4, DOZEN = 12, see `abilities.txt`). |
| farm | FARM | 5 letters from the bag grow on random empty squares touching the word, +1 point each. Non-words allowed. |
| ancient | ANCIENT | Word becomes stone: can't be removed, moved or eaten, and stops beams. |
| swamp | SWAMP | Next player can only play words of 3 letters or fewer on their next turn. |
| build | BUILD | Play another word straight away (a second BUILD doesn't chain). |
| night | NIGHT | Next player's turn: board is dark except a torch of 2 squares around the pointer. |
| space | SPACE | 3 teleports: each swaps two letters on the board. |
| christmas | CHRISTMAS | Everyone draws 3; the player draws 6. |
| monster | MONSTER | Pick any word on the board; all its letters are eaten. |
| paint | PAINT | Wipe one snake line, or turn one ancient word back to normal. |
| robot | ROBOT | Shield for 2 of your turns: blocks BURN, CROSS, SWAMP, NIGHT and taxes. |
| science | SCIENCE | A random other power happens (spinner shows which). |
| government | GOVERNMENT | Every other player pays you 2 points (not below 0). |
| path | PATH | Your next word (next turn) doesn't have to touch anything. |
| love | LOVE | +5 points. |

"Next player" means the player whose turn is next.
Removed letters never take away points already scored.

## Approaches considered

1. **Plain HTML + JS page, like the other games (chosen).** No build step, opens from the file or the site,
   matches every other game, easy to add online later with the shared Firebase setup.
2. A canvas-drawn game. More animation freedom, but tapping tiles and accessible buttons are harder, and
   nothing here needs fast drawing.
3. Ask an AI at play time what each word means. Not possible on a static website without a secret key,
   and the kid wanted to decide the groups themselves.

## Files

- `index.html`, `style.css`, `game.js` (rules and powers, no screen code), `ui.js` (board, hand, turns).
- `words.js`: generated from the ENABLE list + `words5.txt` by `tools/build-words.js`. Re-run after editing tags.
- `words5.txt`, `abilities.txt`: the kid's lists (source of truth).
- `README.md`: kid-friendly rules, kept up to date.
- `wordlog.js`: counts every main word played in Firebase `crosswordcraze/words/<WORD>` (no names); words wait in
  localStorage if saving fails. `tools/played-words.js` lists played 5-letter words with no power (the gaps).

## Left to the builder

Look and animation details, how hands are hidden between turns on one device ("pass the device" screen),
exact controls for placing tiles (tap tile then tap square, and drag on computer).
