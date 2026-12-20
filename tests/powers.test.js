const test = require('node:test');
const assert = require('node:assert');
const R = require('../rules.js');

function seeded(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const game = (n = 2) => R.newGame(n, null, seeded(3));
const tiles = (r, c, dir, word) => [...word].map((ch, i) => ({ r: dir === 'h' ? r : r + i, c: dir === 'h' ? c + i : c, ch }));
const put = (s, r, c, dir, word, opts = {}) => tiles(r, c, dir, word).forEach(t => { s.board[t.r][t.c] = { ch: t.ch, owner: 1, stone: !!opts.stone, grown: false }; });
const hand = (s, letters, p = s.cur) => { s.players[p].hand = [...letters]; };
const letters = s => s.board.flat().filter(Boolean).length;
// play a 5-letter word across row 5 from column 4; it may float free of other test letters (like PATH)
const playMid = (s, word) => {
  hand(s, word + (s.players[s.cur].hand.join('')));
  s.fx.path = s.cur; s.fx.pathFresh = false;
  return R.playWord(s, tiles(5, 4, 'h', word));
};

test('BEAM clears both ends and a cross through the 3rd letter, to the edges', () => {
  const s = game();
  put(s, 5, 0, 'h', 'A'); put(s, 5, 11, 'h', 'B'); // in line with the word
  put(s, 0, 6, 'h', 'C'); put(s, 11, 6, 'h', 'D'); // in line with the 3rd letter (col 6)
  put(s, 0, 0, 'h', 'E');                          // not in any beam
  const res = playMid(s, 'LASER');
  assert.strictEqual(res.power, 'beam');
  assert.strictEqual(s.board[5][0], null); assert.strictEqual(s.board[5][11], null);
  assert.strictEqual(s.board[0][6], null); assert.strictEqual(s.board[11][6], null);
  assert.strictEqual(s.board[0][0].ch, 'E');
  assert.strictEqual(s.board[5][4].ch, 'L', 'the beam word itself stays');
});

test('BEAM stops at ancient letters; snake lines do not stop it', () => {
  const s = game();
  put(s, 5, 2, 'h', 'S', { stone: true }); put(s, 5, 0, 'h', 'Z'); // stone protects what's behind
  s.blocked[5][10] = 9; put(s, 5, 11, 'h', 'Q');                   // beam passes through snake
  playMid(s, 'LASER');
  assert.strictEqual(s.board[5][2].ch, 'S'); assert.strictEqual(s.board[5][0].ch, 'Z');
  assert.strictEqual(s.board[5][11], null);
});

test('CROSS: next player must play through the word', () => {
  const s = game(); playMid(s, 'CROSS'); R.endTurn(s);
  hand(s, 'BAT');
  const through = R.checkPlacement(s, [{ r: 6, c: 4, ch: 'A' }, { r: 7, c: 4, ch: 'T' }]); // CAT down through C
  assert.ok(through.ok, through.error);
  put(s, 0, 0, 'h', 'BA'); // somewhere else
  assert.ok(!R.checkPlacement(s, [{ r: 0, c: 2, ch: 'T' }]).ok, 'BAT elsewhere is not allowed');
  R.endTurn(s); hand(s, 'T');
  assert.ok(R.checkPlacement(s, [{ r: 0, c: 2, ch: 'T' }]).ok, 'only lasts one turn');
});

test('SNAKE places a 7-square blue line on empty squares only', () => {
  const s = game(); const res = playMid(s, 'SNAKE');
  assert.strictEqual(s.pending.type, 'snake');
  assert.ok(!R.doSnake(s, 5, 0, 'h').ok, 'runs over letters');
  assert.ok(!R.doSnake(s, 0, 6, 'h').ok, 'off the edge');
  assert.ok(R.doSnake(s, 0, 0, 'v').ok);
  for (let r = 0; r < 7; r++) assert.ok(s.blocked[r][0]);
  assert.ok(!s.blocked[7][0]);
  assert.strictEqual(s.pending, null);
});

test('FLOOD moves up to 7 chosen letters into your hand', () => {
  const s = game(); put(s, 0, 0, 'h', 'ABC');
  const before = s.players[0].hand.length;
  playMid(s, 'FLOOD');
  assert.strictEqual(s.pending.type, 'flood');
  const pick = [[0, 0], [0, 1], [0, 2], [5, 4], [5, 5], [5, 6], [5, 7], [5, 8]];
  assert.ok(!R.doFlood(s, pick).ok, '8 is too many');
  assert.ok(R.doFlood(s, pick.slice(0, 7)).ok);
  assert.strictEqual(s.players[0].hand.length, before + 7);
  assert.strictEqual(s.board[0][0], null);
});

test('BURN: next player loses 5 letters; ROBOT shield blocks it', () => {
  const s = game(); hand(s, 'ABCDEFG', 1); playMid(s, 'FLAME');
  assert.strictEqual(s.players[1].hand.length, 2);
  const t = game(); hand(t, 'ABC', 1); playMid(t, 'BURNS');
  assert.strictEqual(t.players[1].hand.length, 0, 'fewer than 5: lose them all');
  const u = game(); hand(u, 'ABCDEFG', 1); u.players[1].shield = 2; playMid(u, 'FLAME');
  assert.strictEqual(u.players[1].hand.length, 7);
});

test('NUMBER draws the number of letters', () => {
  for (const [w, n] of [['SEVEN', 7], ['FORTY', 4], ['DOZEN', 12], ['FIRST', 1]]) {
    const s = game(); s.players[0].hand = []; playMid(s, w);
    assert.strictEqual(s.players[0].hand.length, n, w);
  }
  const s = game(); s.bag = ['A', 'B']; s.players[0].hand = []; playMid(s, 'DOZEN');
  assert.strictEqual(s.players[0].hand.length, 2, 'bag runs out: get what is left');
});

test('FARM grows up to 5 letters touching the word, +1 point each', () => {
  const s = game(); const n = s.bag.length;
  playMid(s, 'SHEEP');
  assert.strictEqual(letters(s), 10);
  assert.strictEqual(s.players[0].score, 10);
  assert.strictEqual(s.bag.length, n - 5);
  const grown = [];
  s.board.forEach((row, r) => row.forEach((x, c) => { if (x && x.grown) grown.push([r, c]); }));
  assert.strictEqual(grown.length, 5);
  for (const [r, c] of grown) assert.ok((r === 4 || r === 6) ? c >= 4 && c <= 8 : r === 5 && (c === 3 || c === 9));
});

test('ANCIENT turns the word to stone; MONSTER, FLOOD and SPACE cannot touch it', () => {
  const s = game(); playMid(s, 'RELIC');
  for (let c = 4; c < 9; c++) assert.ok(s.board[5][c].stone);
  R.endTurn(s);
  s.pending = { type: 'monster' }; assert.ok(!R.doMonster(s, 5, 4).ok);
  s.pending = { type: 'flood', max: 7 }; assert.ok(!R.doFlood(s, [[5, 4]]).ok);
  put(s, 0, 0, 'h', 'A'); s.pending = { type: 'space', left: 3 }; assert.ok(!R.doSwap(s, [0, 0], [5, 4]).ok);
});

test('SWAMP: next player can only make words of 3 letters or fewer', () => {
  const s = game(); playMid(s, 'SWAMP'); R.endTurn(s);
  hand(s, 'TAYAT');
  assert.ok(!R.checkPlacement(s, tiles(6, 4, 'v', 'TAY')).ok, 'STAY is 4 letters');
  const pat = R.checkPlacement(s, tiles(6, 8, 'v', 'AT'));
  assert.ok(pat.ok, pat.error);
});

test('BUILD extra word works and a second BUILD gives no third word', () => {
  const s = game(); hand(s, 'HOUSE' + 'OWERCATT');
  R.playWord(s, tiles(5, 4, 'h', 'HOUSE'));
  assert.ok(R.checkPlacement(s, tiles(6, 4, 'v', 'AT')).ok, 'HAT down from H');
  const r2 = R.playWord(s, [{ r: 4, c: 5, ch: 'T' }, { r: 6, c: 5, ch: 'W' }, { r: 7, c: 5, ch: 'E' }, { r: 8, c: 5, ch: 'R' }]); // TOWER down through O
  assert.strictEqual(r2.power, 'build');
  assert.ok(!s.fx.extra);
  assert.ok(!R.checkPlacement(s, tiles(6, 4, 'v', 'AT')).ok);
});

test('NIGHT darkens the next player only', () => {
  const s = game(); playMid(s, 'NIGHT');
  assert.strictEqual(s.fx.night, 1);
  R.endTurn(s); assert.strictEqual(s.fx.night, 1);
  R.endTurn(s); assert.strictEqual(s.fx.night, -1);
});

test('SPACE gives 3 swaps of letters on the board', () => {
  const s = game(); put(s, 0, 0, 'h', 'AB'); playMid(s, 'COMET');
  assert.deepStrictEqual(s.pending, { type: 'space', left: 3 });
  assert.ok(R.doSwap(s, [0, 0], [0, 1]).ok);
  assert.strictEqual(s.board[0][0].ch, 'B');
  R.doSwap(s, [0, 0], [0, 1]); R.doSwap(s, [0, 0], [0, 1]);
  assert.strictEqual(s.pending, null);
});

test('CHRISTMAS: you draw 6, everyone else draws 3', () => {
  const s = game(3); s.players.forEach(p => { p.hand = []; });
  hand(s, 'MERRY'); R.playWord(s, tiles(5, 4, 'h', 'MERRY'));
  assert.deepStrictEqual(s.players.map(p => p.hand.length), [6, 3, 3]);
  const t = game(3); t.players.forEach(p => { p.hand = []; }); t.bag = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
  hand(t, 'MERRY'); R.playWord(t, tiles(5, 4, 'h', 'MERRY'));
  assert.deepStrictEqual(t.players.map(p => p.hand.length), [6, 2, 0], 'you draw first when the bag is low');
});

test('MONSTER eats a whole word', () => {
  const s = game(); hand(s, 'CAT'); R.playWord(s, tiles(5, 4, 'h', 'CAT')); R.endTurn(s);
  s.pending = { type: 'monster' };
  assert.ok(R.doMonster(s, 5, 5).ok);
  assert.strictEqual(s.board[5][4], null); assert.strictEqual(s.board[5][6], null);
  assert.strictEqual(s.pending, null);
});

test('PAINT wipes a snake line or turns an ancient word back to normal', () => {
  const s = game(); put(s, 0, 0, 'h', 'RELIC', { stone: true }); s.words.push({ cells: [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4]], stone: true });
  for (let r = 3; r < 10; r++) s.blocked[r][11] = 4;
  playMid(s, 'PAINT');
  assert.strictEqual(s.pending.type, 'paint');
  assert.ok(R.doPaint(s, 6, 11).ok);
  assert.ok(!s.blocked[3][11] && !s.blocked[9][11]);
  s.pending = { type: 'paint' };
  assert.ok(R.doPaint(s, 0, 2).ok);
  assert.ok(!s.board[0][0].stone);
  const t = game(); playMid(t, 'PAINT');
  assert.strictEqual(t.pending, null, 'nothing to paint: nothing happens');
});

test('ROBOT shield lasts until the end of your 2nd turn from now', () => {
  const s = game(); playMid(s, 'ROBOT');
  R.endTurn(s); R.endTurn(s); assert.ok(R.isShielded(s, 0), 'before your 1st turn');
  R.endTurn(s); R.endTurn(s); assert.ok(R.isShielded(s, 0), 'before your 2nd turn');
  R.endTurn(s); assert.ok(!R.isShielded(s, 0), 'gone after your 2nd turn');
});

test('SCIENCE does a random other power', () => {
  const s = game(); const res = playMid(s, 'ATOMS');
  assert.strictEqual(res.power, 'science');
  assert.ok(res.picked && res.picked !== 'science' && R.POWERS.includes(res.picked));
});

test('GOVERNMENT takes 2 points from each other player, never below 0', () => {
  const s = game(3); s.players[1].score = 10; s.players[2].score = 1;
  playMid(s, 'TAXES');
  assert.deepStrictEqual(s.players.map(p => p.score), [5 + 3, 8, 0]);
});

test('PATH: your next-turn word can go anywhere', () => {
  const s = game(); playMid(s, 'TRAIL'); R.endTurn(s); R.endTurn(s);
  hand(s, 'CAT');
  assert.ok(R.checkPlacement(s, tiles(0, 0, 'h', 'CAT')).ok);
});

test('LOVE gives +5 points', () => {
  const s = game(); playMid(s, 'HEART');
  assert.strictEqual(s.players[0].score, 10);
});
