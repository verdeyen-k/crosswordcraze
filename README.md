# Crossword Craze 🧩

A crossword game where **5-letter words have powers**! Fire words burn, water words flood, monster words eat.

Play it at **https://verdeyengames.com/crosswordcraze/**, or open `index.html` in a browser.

## How to play

- 2 to 4 players take turns on one device. Each player is a colour.
- The board is 12 × 12.
- At the start of your turn you get **5 new letters**. Play what you can and keep the rest. There's no limit to how many you can hold!
- Make one word a turn, across or down, like a crossword. It has to touch a letter that's already on the board.
  The first word has to cover one of the ★ squares in the middle.
- Words can be **5 letters at most**.
- You get **1 point for every letter** you put down.
- Stuck? Press **Pass**.
- When the bag is empty and everybody passes, the game ends. Most points wins! 🏆

**Placing letters:** tap a letter in your hand, then tap a square. Or tap a square and type on the keyboard
(tap the same square again, or press Space, to switch between across → and down ↓). Press Enter to play.

## The 20 powers

Play a 5-letter word from a group to use its power. Shorter words just score points.

| | Power | What it does | Some words |
|---|---|---|---|
| ⚡ | Beam | Beams shoot out of both ends of your word and both ways out of the 3rd letter, zapping letters all the way to the edges. | LASER, LIGHT, SHINE, FLASH |
| ✖️ | Cross | The next player has to play a word through your word, or miss their turn. | CROSS, TWIST, CHAIN, KNOTS |
| 🐍 | Snake | Put down a 7-square blue line. Nobody can play there. | SNAKE, STICK, ROPES, COBRA |
| 🌊 | Flood | Pick 7 letters on the board. They wash into your hand. | FLOOD, WATER, RIVER, WAVES |
| 🔥 | Burn | The next player loses 5 letters. | FLAME, BURNS, TORCH, SMOKE |
| 🔢 | Number | Draw that many letters (DOZEN = 12!). | SEVEN, EIGHT, THREE, DOZEN |
| 🌾 | Farm | 5 letters grow around your word. +1 point each! | SHEEP, HORSE, WHEAT, FIELD |
| 🗿 | Ancient | Your word turns to stone. Nothing can break it, and it stops beams. | RELIC, MUMMY, RUNES, TOMBS |
| 🐸 | Swamp | The next player is stuck: only words of 3 letters or fewer. | SWAMP, MARSH, FROGS, SLIME |
| 🔨 | Build | Play another word straight away! | HOUSE, TOWER, BRICK, BUILD |
| 🌙 | Night | Lights out for the next player! They only see near their finger. | NIGHT, SLEEP, DREAM, GLOOM |
| 🚀 | Space | Teleport! Swap two letters on the board, 3 times. | SPACE, COMET, ORBIT, ALIEN |
| 🎄 | Christmas | Everyone draws 3 letters, and you draw 6. | MERRY, ELVES, GIFTS, CAROL |
| 👹 | Monster | Pick a word on the board. The monster eats it! | GHOST, TROLL, BEAST, CHOMP |
| 🎨 | Paint | Wipe away a snake line, or turn a stone word back to normal. | PAINT, BRUSH, COLOR, GREEN |
| 🤖 | Robot | Shield! Powers aimed at you are blocked for 2 turns. | ROBOT, GEARS, STEEL, BOLTS |
| 🧪 | Science | Experiment! A random power happens. | ATOMS, FLASK, GENES, BRAIN |
| 🏛️ | Government | Taxes! Everyone else pays you 2 points. | TAXES, JUDGE, QUEEN, MAYOR |
| 🛤️ | Path | Next turn, your word can go anywhere on the board. | TRAIL, ROADS, PATHS, STEPS |
| ❤️ | Love | +5 points! | HEART, LOVES, HONEY, SWEET |

Tap 📖 in the game to see the powers any time.

## Changing which words have powers

- `words5.txt` lists every 5-letter word with its power (`-` means no power). Change a word's power there.
- `abilities.txt` explains every power.
- After changing `words5.txt`, run `node tools/build-words.js enable1.txt` to remake `words.js`
  (`enable1.txt` is the free ENABLE word list).

## Words people play

The game remembers every word that gets played (just the word and how many times, no names).
To see them, run `node tools/played-words.js`. The first list shows **5-letter words that were played but don't
have a power yet**: those are the gaps to fill in `words5.txt`.

## For grown-ups

Plain HTML + JavaScript, no build step. `rules.js` is the game logic, `ui.js` is the screen, `words.js` is the
word list. Tests: `npm test` (Node 20). Design notes: `DESIGN.md`.

`wordlog.js` saves played words to the shared `kvgames` Firebase database at `crosswordcraze/words/<WORD>` (a count).
The rule for it is the `crosswordcraze` entry in `../database.rules.json` (only allows adding 1 to an A–Z word of
2 to 5 letters). **The rules need deploying once** before words get saved; until then, words wait in each
player's browser and are sent later.
