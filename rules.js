// Crossword Craze rules: no screen code here, so it can be tested with Node.
(function () {
  const W = (typeof globalThis.CCWords !== 'undefined') ? globalThis.CCWords
    : (typeof require !== 'undefined' ? (require('./words.js'), globalThis.CCWords) : null);
  const DICT = new Set(W.list.split(' '));

  const SIZE = 12;
  const MID = [[5, 5], [5, 6], [6, 5], [6, 6]];
  const MIX = 'A9 B2 C2 D4 E12 F2 G3 H2 I9 J1 K1 L4 M2 N6 O8 P2 Q1 R6 S4 T6 U4 V2 W2 X1 Y2 Z1';
  const SETS = 2;
  const DRAW = 5;
  const MAX_LEN = 5;
  const COLORS = [['Red', '#ff6b6b'], ['Blue', '#4dabf7'], ['Green', '#51cf66'], ['Yellow', '#ffd43b'],
    ['Orange', '#ff922b'], ['Teal', '#20c997'], ['Purple', '#9775fa'], ['Pink', '#f783ac']];
  // the kid's power numbers, in one place so they're easy to change
  const N = { snake: 7, flood: 7, burn: 5, farm: 5, swaps: 3, xmasYou: 6, xmasOthers: 3, tax: 2, love: 5, shieldTurns: 2, swampMax: 3, torch: 2 };
  const NUMBERS = { FIRST: 1, TWICE: 2, TWAIN: 2, THREE: 3, THIRD: 3, TRIOS: 3, FORTY: 4, QUADS: 4, FOURS: 4,
    FIFTY: 5, FIFTH: 5, QUINT: 5, SIXTY: 6, SIXTH: 6, SIXES: 6, SEVEN: 7, EIGHT: 8, OCTET: 8, NINTH: 9, TENTH: 10, DOZEN: 12 };
  const POWERS = ['beam', 'cross', 'snake', 'flood', 'burn', 'number', 'farm', 'ancient', 'swamp', 'build',
    'night', 'space', 'christmas', 'monster', 'paint', 'robot', 'science', 'government', 'path', 'love'];
  const INFO = {
    beam: ['⚡', 'Beam', 'Beams zap letters in a big cross!'],
    cross: ['✖️', 'Cross', 'Next player must cross this word or miss their turn.'],
    snake: ['🐍', 'Snake', 'Put down a 7-square blue line. Nobody can play there.'],
    flood: ['🌊', 'Flood', 'Pick 7 letters on the board to wash into your hand.'],
    burn: ['🔥', 'Burn', 'Next player loses 5 letters!'],
    number: ['🔢', 'Number', 'Draw extra letters.'],
    farm: ['🌾', 'Farm', 'Letters grow around your word. +1 point each!'],
    ancient: ['🗿', 'Ancient', 'This word is stone. Nothing can break it.'],
    swamp: ['🐸', 'Swamp', 'Next player is stuck: only words of 3 letters or fewer.'],
    build: ['🔨', 'Build', 'Play another word right now!'],
    night: ['🌙', 'Night', 'Lights out for the next player!'],
    space: ['🚀', 'Space', 'Teleport! Swap two letters, 3 times.'],
    christmas: ['🎄', 'Christmas', 'Everyone draws 3 letters, you draw 6!'],
    monster: ['👹', 'Monster', 'Pick a word for the monster to eat.'],
    paint: ['🎨', 'Paint', 'Wipe away a snake line or un-stone an ancient word.'],
    robot: ['🤖', 'Robot', 'Shield up! Powers can\'t hurt you for 2 turns.'],
    science: ['🧪', 'Science', 'Experiment! A random power happens.'],
    government: ['🏛️', 'Government', 'Taxes! Everyone else pays you 2 points.'],
    path: ['🛤️', 'Path', 'Your next word can go anywhere.'],
    love: ['❤️', 'Love', '+5 points!'],
  };

  const isValidWord = w => DICT.has(w);
  const powerOf = w => (w && w.length === 5 && W.tags[w]) || null;
  const inB = (r, c) => r >= 0 && c >= 0 && r < SIZE && c < SIZE;
  const grid = v => Array.from({ length: SIZE }, () => Array(SIZE).fill(v));

  function shuffle(a, rng) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  function newGame(n, colors, rng = Math.random) {
    const bag = [];
    for (let s = 0; s < SETS; s++) for (const p of MIX.split(' ')) for (let i = 0; i < +p.slice(1); i++) bag.push(p[0]);
    const cols = colors || COLORS.slice(0, n).map(c => c[1]);
    const state = {
      board: grid(null), blocked: grid(0), nextSnake: 1, bag: shuffle(bag, rng),
      players: cols.map(color => ({ color, hand: [], score: 0, shield: 0 })),
      cur: 0, turnWords: 0, passes: 0, over: false, words: [], pending: null,
      fx: { cross: null, swamp: -1, night: -1, path: -1, pathFresh: false, extra: false },
    };
    Object.defineProperty(state, 'rng', { value: rng, writable: true, enumerable: false });
    return state;
  }

  const next = s => (s.cur + 1) % s.players.length;
  const isShielded = (s, p) => s.players[p].shield > 0;

  function draw(s, p, n) {
    const k = Math.min(n, s.bag.length);
    for (let i = 0; i < k; i++) s.players[p].hand.push(s.bag.pop());
    return k;
  }

  function startTurn(s) { return draw(s, s.cur, DRAW); }

  // the run of letters through (r,c) along a direction, treating `extra` as placed letters
  function runAt(s, r, c, dr, dc, extra) {
    const at = (rr, cc) => extra.get(rr + ',' + cc) || (s.board[rr][cc] && s.board[rr][cc].ch);
    while (inB(r - dr, c - dc) && at(r - dr, c - dc)) { r -= dr; c -= dc; }
    const cells = []; let word = '';
    while (inB(r, c) && at(r, c)) { cells.push([r, c]); word += at(r, c); r += dr; c += dc; }
    return { word, cells };
  }

  const boardEmpty = s => s.board.every(row => row.every(x => !x));

  function checkPlacement(s, tiles) {
    const fail = error => ({ ok: false, error });
    if (s.over) return fail('The game is over.');
    if (s.pending) return fail('Finish your power first.');
    if (!(s.turnWords === 0 || (s.fx.extra && s.turnWords === 1))) return fail('You already played a word this turn.');
    if (!tiles.length) return fail('Put some letters on the board first.');
    const hand = s.players[s.cur].hand.slice();
    const extra = new Map();
    for (const t of tiles) {
      if (!inB(t.r, t.c)) return fail('That\'s off the board.');
      if (s.board[t.r][t.c] || extra.has(t.r + ',' + t.c)) return fail('That square is taken.');
      if (s.blocked[t.r][t.c]) return fail('You can\'t play on the blue snake line.');
      const i = hand.indexOf(t.ch); if (i < 0) return fail('You don\'t have the letter ' + t.ch + '.');
      hand.splice(i, 1); extra.set(t.r + ',' + t.c, t.ch);
    }
    const sameRow = tiles.every(t => t.r === tiles[0].r), sameCol = tiles.every(t => t.c === tiles[0].c);
    if (!sameRow && !sameCol) return fail('Letters must be in one line, across or down.');
    let dir;
    if (tiles.length > 1) dir = sameRow ? 'h' : 'v';
    else dir = runAt(s, tiles[0].r, tiles[0].c, 0, 1, extra).word.length >= 2 ? 'h' : 'v';
    const [dr, dc] = dir === 'h' ? [0, 1] : [1, 0];
    const main = runAt(s, tiles[0].r, tiles[0].c, dr, dc, extra);
    for (const t of tiles) if (!main.cells.some(([r, c]) => r === t.r && c === t.c)) return fail('No gaps allowed in a word.');
    if (main.word.length < 2) return fail('Words need at least 2 letters.');
    const words = [{ ...main, dir }];
    for (const t of tiles) {
      const side = runAt(s, t.r, t.c, dc, dr, extra);
      if (side.word.length >= 2) words.push({ ...side, dir: dir === 'h' ? 'v' : 'h' });
    }
    const pathFree = s.fx.path === s.cur && !s.fx.pathFresh;
    if (boardEmpty(s)) {
      if (!tiles.some(t => MID.some(([r, c]) => r === t.r && c === t.c))) return fail('The first word must cover a middle square.');
    } else if (!pathFree && words.length === 1 && main.word.length === tiles.length) {
      return fail('Your word must touch a letter on the board.');
    }
    const maxLen = s.fx.swamp === s.cur ? N.swampMax : MAX_LEN;
    for (const w of words) {
      if (w.word.length > maxLen) return fail(maxLen < MAX_LEN ? 'Stuck in the swamp! Only words of 3 letters or fewer.' : w.word + ' is too long. 5 letters is the most.');
      if (!isValidWord(w.word)) return fail(w.word + ' isn\'t a word.');
    }
    if (s.fx.cross && s.fx.cross.player === s.cur) {
      const live = s.fx.cross.cells.filter(([r, c]) => s.board[r][c]);
      const through = words.some(w => w.cells.some(([r, c]) => live.some(([a, b]) => a === r && b === c)));
      if (live.length && !through) return fail('You must cross ' + s.fx.cross.word + '! (Or press Pass.)');
    }
    return { ok: true, main: { word: main.word, cells: main.cells, dir }, words, points: tiles.length };
  }

  function playWord(s, tiles) {
    const chk = checkPlacement(s, tiles);
    if (!chk.ok) return null;
    const p = s.players[s.cur];
    for (const t of tiles) {
      p.hand.splice(p.hand.indexOf(t.ch), 1);
      s.board[t.r][t.c] = { ch: t.ch, owner: s.cur, stone: false, grown: false };
    }
    p.score += chk.points;
    for (const w of chk.words) s.words.push({ cells: w.cells, stone: false });
    s.turnWords++;
    s.passes = 0;
    if (s.fx.path === s.cur && !s.fx.pathFresh) s.fx.path = -1;
    const firstWord = s.turnWords === 1;
    s.fx.extra = false;
    const power = powerOf(chk.main.word);
    const res = { points: chk.points, power, main: chk.main, words: chk.words };
    if (power) Object.assign(res, applyPower(s, power, chk.main, firstWord));
    return res;
  }

  function applyPower(s, power, main, firstWord) {
    const me = s.players[s.cur], nx = next(s), out = {};
    const hitNext = () => { if (isShielded(s, nx)) { out.blocked = true; return false; } return true; };
    switch (power) {
      case 'beam': {
        const [dr, dc] = main.dir === 'h' ? [0, 1] : [1, 0];
        const first = main.cells[0], last = main.cells[main.cells.length - 1], third = main.cells[2];
        out.zapped = ray(s, first, -dr, -dc) + ray(s, last, dr, dc) + ray(s, third, dc, dr) + ray(s, third, -dc, -dr);
        break;
      }
      case 'cross': if (hitNext()) s.fx.cross = { player: nx, cells: main.cells, word: main.word }; break;
      case 'snake': if (canSnake(s)) s.pending = { type: 'snake' }; break;
      case 'flood': {
        const max = Math.min(N.flood, s.board.flat().filter(x => x && !x.stone).length);
        if (max) s.pending = { type: 'flood', max };
        break;
      }
      case 'burn': if (hitNext()) {
        const h = s.players[nx].hand; out.burned = Math.min(N.burn, h.length);
        for (let i = 0; i < out.burned; i++) h.splice(Math.floor(s.rng() * h.length), 1);
      } break;
      case 'number': out.drew = draw(s, s.cur, NUMBERS[main.word] || 0); break;
      case 'farm': {
        const spots = [];
        for (const [r, c] of main.cells) for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const a = r + dr, b = c + dc;
          if (inB(a, b) && !s.board[a][b] && !s.blocked[a][b] && !spots.some(([x, y]) => x === a && y === b)) spots.push([a, b]);
        }
        shuffle(spots, s.rng);
        const k = Math.min(N.farm, spots.length, s.bag.length);
        for (let i = 0; i < k; i++) { const [a, b] = spots[i]; s.board[a][b] = { ch: s.bag.pop(), owner: s.cur, stone: false, grown: true }; }
        me.score += k; out.grew = k;
        break;
      }
      case 'ancient':
        for (const [r, c] of main.cells) if (s.board[r][c]) s.board[r][c].stone = true;
        s.words.forEach(w => { if (sameCells(w.cells, main.cells)) w.stone = true; });
        break;
      case 'swamp': if (hitNext()) s.fx.swamp = nx; break;
      case 'build': if (firstWord) s.fx.extra = true; break;
      case 'night': if (hitNext()) s.fx.night = nx; break;
      case 'space': if (s.board.flat().filter(x => x && !x.stone).length >= 2) s.pending = { type: 'space', left: N.swaps }; break;
      case 'christmas':
        out.drew = draw(s, s.cur, N.xmasYou);
        for (let i = 1; i < s.players.length; i++) draw(s, (s.cur + i) % s.players.length, N.xmasOthers);
        break;
      case 'monster': if (s.words.some(w => wordEdible(s, w))) s.pending = { type: 'monster' }; break;
      case 'paint':
        if (s.blocked.flat().some(Boolean) || s.board.flat().some(x => x && x.stone)) s.pending = { type: 'paint' };
        break;
      case 'robot': me.shield = N.shieldTurns + 1; break; // +1 because this turn's end counts down once
      case 'science': {
        const others = POWERS.filter(p => p !== 'science');
        const picked = others[Math.floor(s.rng() * others.length)];
        out.picked = picked;
        let m = main;
        if (picked === 'number') { const ks = Object.keys(NUMBERS); m = { ...main, word: ks[Math.floor(s.rng() * ks.length)] }; out.numberWord = m.word; }
        Object.assign(out, applyPower(s, picked, m, firstWord), { picked });
        break;
      }
      case 'government': {
        let got = 0;
        s.players.forEach((p, i) => { if (i === s.cur || isShielded(s, i)) return; const pay = Math.min(N.tax, p.score); p.score -= pay; got += pay; });
        me.score += got; out.taxes = got;
        break;
      }
      case 'path': s.fx.path = s.cur; s.fx.pathFresh = true; break;
      case 'love': me.score += N.love; break;
    }
    return out;
  }

  const sameCells = (a, b) => a.length === b.length && a.every(([r, c], i) => b[i][0] === r && b[i][1] === c);

  function ray(s, [r, c], dr, dc) {
    let n = 0; r += dr; c += dc;
    while (inB(r, c)) {
      const x = s.board[r][c];
      if (x && x.stone) break;
      if (x) { s.board[r][c] = null; n++; }
      r += dr; c += dc;
    }
    return n;
  }

  function snakeCells(r, c, dir) {
    const [dr, dc] = dir === 'h' ? [0, 1] : [1, 0];
    return Array.from({ length: N.snake }, (_, i) => [r + dr * i, c + dc * i]);
  }
  const snakeFits = (s, cells) => cells.every(([r, c]) => inB(r, c) && !s.board[r][c] && !s.blocked[r][c]);
  function canSnake(s) {
    for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) for (const d of ['h', 'v']) if (snakeFits(s, snakeCells(r, c, d))) return true;
    return false;
  }

  const bad = error => ({ ok: false, error });
  const need = (s, type) => s.pending && s.pending.type === type;

  function doSnake(s, r, c, dir) {
    if (!need(s, 'snake')) return bad('No snake to place.');
    const cells = snakeCells(r, c, dir);
    if (!snakeFits(s, cells)) return bad('The snake needs 7 empty squares.');
    const id = s.nextSnake++;
    for (const [a, b] of cells) s.blocked[a][b] = id;
    s.pending = null; return { ok: true };
  }

  function doFlood(s, cells) {
    if (!need(s, 'flood')) return bad('No flood right now.');
    if (cells.length > s.pending.max || cells.length < 1) return bad('Pick up to ' + s.pending.max + ' letters.');
    const keys = new Set(cells.map(([r, c]) => r + ',' + c));
    if (keys.size !== cells.length) return bad('Pick each letter once.');
    for (const [r, c] of cells) { const x = inB(r, c) && s.board[r][c]; if (!x) return bad('Pick letters on the board.'); if (x.stone) return bad('Ancient letters can\'t be washed away.'); }
    for (const [r, c] of cells) { s.players[s.cur].hand.push(s.board[r][c].ch); s.board[r][c] = null; }
    s.pending = null; return { ok: true };
  }

  function doSwap(s, a, b) {
    if (!need(s, 'space')) return bad('No teleports left.');
    const x = inB(...a) && s.board[a[0]][a[1]], y = inB(...b) && s.board[b[0]][b[1]];
    if (!x || !y || (a[0] === b[0] && a[1] === b[1])) return bad('Pick two letters on the board.');
    if (x.stone || y.stone) return bad('Ancient letters can\'t be teleported.');
    s.board[a[0]][a[1]] = y; s.board[b[0]][b[1]] = x;
    if (--s.pending.left <= 0) s.pending = null;
    return { ok: true };
  }

  const wordEdible = (s, w) => !w.stone && w.cells.some(([r, c]) => s.board[r][c] && !s.board[r][c].stone);

  function doMonster(s, r, c) {
    if (!need(s, 'monster')) return bad('No monster right now.');
    const x = inB(r, c) && s.board[r][c];
    if (!x) return bad('Tap a word for the monster to eat.');
    if (x.stone) return bad('Ancient words are too hard to eat!');
    const w = [...s.words].reverse().find(w => wordEdible(s, w) && w.cells.some(([a, b]) => a === r && b === c));
    const cells = w ? w.cells : [[r, c]]; // grown/teleported junk letter: eat just that one
    let n = 0;
    for (const [a, b] of cells) if (s.board[a][b] && !s.board[a][b].stone) { s.board[a][b] = null; n++; }
    s.pending = null; return { ok: true, eaten: n };
  }

  function doPaint(s, r, c) {
    if (!need(s, 'paint')) return bad('No paint right now.');
    if (!inB(r, c)) return bad('Tap a snake line or an ancient word.');
    const id = s.blocked[r][c];
    if (id) {
      for (let a = 0; a < SIZE; a++) for (let b = 0; b < SIZE; b++) if (s.blocked[a][b] === id) s.blocked[a][b] = 0;
      s.pending = null; return { ok: true, what: 'snake' };
    }
    const x = s.board[r][c];
    if (x && x.stone) {
      const w = [...s.words].reverse().find(w => w.stone && w.cells.some(([a, b]) => a === r && b === c));
      const cells = w ? w.cells : [[r, c]];
      if (w) w.stone = false;
      const stillStone = (a, b) => s.words.some(o => o.stone && o.cells.some(([p, q]) => p === a && q === b));
      for (const [a, b] of cells) if (s.board[a][b] && !stillStone(a, b)) s.board[a][b].stone = false;
      s.pending = null; return { ok: true, what: 'ancient' };
    }
    return bad('Tap a snake line or an ancient word.');
  }

  function skipPending(s) { s.pending = null; }

  function endTurn(s) {
    const c = s.cur;
    if (s.fx.cross && s.fx.cross.player === c) s.fx.cross = null;
    if (s.fx.swamp === c) s.fx.swamp = -1;
    if (s.fx.night === c) s.fx.night = -1;
    if (s.fx.path === c) { if (s.fx.pathFresh) s.fx.pathFresh = false; else s.fx.path = -1; }
    if (s.players[c].shield > 0) s.players[c].shield--;
    s.fx.extra = false; s.turnWords = 0; s.pending = null;
    s.cur = next(s);
  }

  function pass(s) {
    s.passes++;
    if (s.bag.length === 0 && s.passes >= s.players.length) s.over = true;
    endTurn(s);
  }

  const api = { SIZE, COLORS, POWERS, INFO, NUMBERS, N, newGame, startTurn, checkPlacement, playWord, endTurn, pass,
    isValidWord, powerOf, isShielded, canSnake, snakeCells, doSnake, doFlood, doSwap, doMonster, doPaint, skipPending };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else globalThis.CCRules = api;
})();
