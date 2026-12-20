const test = require('node:test');
const assert = require('node:assert');
const R = require('../rules.js');

function seeded(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const game = (n = 2) => R.newGame(n, null, seeded(7));
const tiles = (r, c, dir, word) => [...word].map((ch, i) => ({ r: dir === 'h' ? r : r + i, c: dir === 'h' ? c + i : c, ch }));
// put a word straight on the board (no rules), for setting up tests
const put = (s, r, c, dir, word, owner = 1) => tiles(r, c, dir, word).forEach(t => { s.board[t.r][t.c] = { ch: t.ch, owner, stone: false, grown: false }; });
const hand = (s, letters, p = s.cur) => { s.players[p].hand = [...letters]; };

test('bag has two standard sets with no blanks (196 letters)', () => {
  const s = game();
  assert.strictEqual(s.bag.length, 196);
  assert.strictEqual(s.bag.filter(x => x === 'E').length, 24);
  assert.strictEqual(s.bag.filter(x => x === 'Z').length, 2);
});

test('start of turn draws 5 letters, hand keeps growing', () => {
  const s = game();
  R.startTurn(s); assert.strictEqual(s.players[0].hand.length, 5);
  R.startTurn(s); assert.strictEqual(s.players[0].hand.length, 10);
});

test('dictionary and power lookup', () => {
  assert.ok(R.isValidWord('CAT'));
  assert.ok(!R.isValidWord('QXZ'));
  assert.strictEqual(R.powerOf('LASER'), 'beam');
  assert.strictEqual(R.powerOf('APPLE'), 'farm');
  assert.strictEqual(R.powerOf('CAT'), null);
});

test('first word must cover a middle square', () => {
  const s = game(); hand(s, 'CAT');
  assert.ok(!R.checkPlacement(s, tiles(0, 0, 'h', 'CAT')).ok);
  const ok = R.checkPlacement(s, tiles(5, 4, 'h', 'CAT'));
  assert.ok(ok.ok, ok.error);
  assert.strictEqual(ok.main.word, 'CAT');
  assert.strictEqual(ok.points, 3);
});

test('later words must touch, be in a line with no gaps, use hand letters', () => {
  const s = game(); put(s, 5, 4, 'h', 'CAT'); hand(s, 'DOGS');
  assert.ok(!R.checkPlacement(s, tiles(0, 0, 'h', 'DOG')).ok, 'not touching');
  assert.ok(R.checkPlacement(s, [{ r: 5, c: 7, ch: 'S' }]).ok, 'CATS');
  assert.ok(!R.checkPlacement(s, [{ r: 6, c: 4, ch: 'O' }, { r: 8, c: 4, ch: 'D' }]).ok, 'gap');
  assert.ok(!R.checkPlacement(s, [{ r: 6, c: 4, ch: 'O' }, { r: 7, c: 5, ch: 'D' }]).ok, 'not a line');
  assert.ok(!R.checkPlacement(s, [{ r: 5, c: 7, ch: 'X' }]).ok, 'X not in hand');
  assert.ok(!R.checkPlacement(s, [{ r: 5, c: 5, ch: 'D' }]).ok, 'square taken');
});

test('side words must be real words and nothing longer than 5', () => {
  const s = game(); put(s, 5, 4, 'h', 'CAT'); hand(s, 'SHEDXQ');
  put(s, 7, 3, 'h', 'QI');
  const bad = R.checkPlacement(s, [{ r: 6, c: 4, ch: 'X' }]); // column reads C X I
  assert.ok(!bad.ok);
  const s2 = game(); put(s2, 5, 3, 'h', 'HOUSE'); hand(s2, 'S');
  assert.ok(!R.checkPlacement(s2, [{ r: 5, c: 8, ch: 'S' }]).ok, 'HOUSES is 6 long');
});

test('blocked (snake) squares cannot be used', () => {
  const s = game(); put(s, 5, 4, 'h', 'CAT'); hand(s, 'S'); s.blocked[5][7] = 1;
  assert.ok(!R.checkPlacement(s, [{ r: 5, c: 7, ch: 'S' }]).ok);
});

test('playing scores 1 per letter and removes letters from hand', () => {
  const s = game(); hand(s, 'CATZ');
  const res = R.playWord(s, tiles(5, 4, 'h', 'CAT'));
  assert.strictEqual(res.points, 3);
  assert.strictEqual(s.players[0].score, 3);
  assert.deepStrictEqual(s.players[0].hand, ['Z']);
  assert.strictEqual(s.board[5][5].ch, 'A');
});

test('only one word per turn unless BUILD', () => {
  const s = game(); hand(s, 'CATDOG');
  R.playWord(s, tiles(5, 4, 'h', 'CAT'));
  assert.ok(!R.checkPlacement(s, tiles(6, 4, 'v', 'OG')).ok);
});

test('game ends when bag is empty and everyone passes in a row', () => {
  const s = game(3); s.bag = [];
  R.pass(s); R.pass(s); assert.ok(!s.over);
  hand(s, 'CAT'); R.playWord(s, tiles(5, 4, 'h', 'CAT')); R.endTurn(s);
  R.pass(s); R.pass(s); assert.ok(!s.over, 'play reset the count');
  R.pass(s); assert.ok(s.over);
});

test('passing with letters still in the bag never ends the game', () => {
  const s = game(2);
  for (let i = 0; i < 6; i++) R.pass(s);
  assert.ok(!s.over);
});
