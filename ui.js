// Crossword Craze screen: draws everything and turns taps into calls to rules.js (CCRules).
(function () {
  const R = globalThis.CCRules;
  const $ = id => document.getElementById(id);
  const S = R.SIZE;
  const nameOf = color => (R.COLORS.find(c => c[1] === color) || ['Player'])[0];

  let G = null;            // game state from rules.js
  let picks = [];          // chosen colours on the setup screen
  let placed = [];         // letters put down this word: {r, c, hi} (hi = index in hand)
  let sel = null;          // selected hand index
  let cursor = null;       // {r, c, dir} for typing on a keyboard
  let hover = null;        // square under the pointer (night torch, snake preview)
  let snakeDir = 'h';
  let floodSel = [];       // [[r,c]] chosen to wash away
  let swapFirst = null;    // first letter picked for a teleport
  let news = [];           // news[p] = messages to show on that player's cover screen

  const show = id => { for (const s of document.querySelectorAll('.screen')) s.hidden = s.id !== id; };
  const say = (t, bad) => { $('msg').textContent = t || ''; $('msg').classList.toggle('bad', !!bad); };
  const me = () => G.players[G.cur];

  // ---------- setup ----------
  let count = 2;
  function drawSetup() {
    picks = picks.slice(0, count);
    while (picks.length < count) picks.push(R.COLORS.find(c => !picks.includes(c[1]))[1]);
    $('colors').innerHTML = '';
    picks.forEach((col, i) => {
      const b = document.createElement('button');
      b.className = 'chip'; b.style.background = col; b.title = nameOf(col);
      b.onclick = () => { // next colour nobody else has
        let k = R.COLORS.findIndex(c => c[1] === col);
        do { k = (k + 1) % R.COLORS.length; } while (picks.includes(R.COLORS[k][1]));
        picks[i] = R.COLORS[k][1]; drawSetup();
      };
      $('colors').appendChild(b);
    });
    for (const b of $('count').children) b.setAttribute('aria-pressed', +b.dataset.n === count);
  }
  for (const b of $('count').children) b.onclick = () => { count = +b.dataset.n; drawSetup(); };
  $('start').onclick = () => { G = R.newGame(count, picks.slice()); news = G.players.map(() => []); showCover(); };
  $('again').onclick = () => { show('setup'); drawSetup(); };

  // ---------- cover (pass the device) ----------
  function showCover() {
    show('cover');
    const p = me();
    $('cover-name').textContent = nameOf(p.color) + '\'s turn';
    $('cover-name').style.background = p.color;
    const items = news[G.cur].slice();
    if (G.fx.cross && G.fx.cross.player === G.cur) items.push('✖️ You must cross ' + G.fx.cross.word + ', or pass.');
    if (G.fx.swamp === G.cur) items.push('🐸 Stuck in the swamp! Only words of 3 letters or fewer.');
    if (G.fx.night === G.cur) items.push('🌙 Lights out! Move around to light up the board.');
    if (G.fx.path === G.cur && !G.fx.pathFresh) items.push('🛤️ Shortcut! Your word can go anywhere.');
    if (R.isShielded(G, G.cur)) items.push('🤖 Your robot shield is up.');
    $('cover-news').innerHTML = '';
    for (const t of items) { const d = document.createElement('div'); d.textContent = t; $('cover-news').appendChild(d); }
    news[G.cur] = [];
  }
  $('cover-go').onclick = () => {
    const got = R.startTurn(G);
    placed = []; sel = null; cursor = null; hover = null; floodSel = []; swapFirst = null;
    show('game');
    say(got ? 'You drew ' + got + ' letters.' : 'The bag is empty!');
    render();
  };

  // ---------- drawing ----------
  const placedAt = (r, c) => placed.find(p => p.r === r && p.c === c);
  const has = (list, r, c) => list.some(([a, b]) => a === r && b === c);

  function render() {
    // scores
    $('scores').innerHTML = '';
    G.players.forEach((p, i) => {
      const d = document.createElement('div');
      d.className = 'score' + (i === G.cur ? ' now' : '');
      d.style.background = p.color;
      d.textContent = p.score + (R.isShielded(G, i) ? ' 🤖' : '');
      d.title = nameOf(p.color) + ': ' + p.hand.length + ' letters';
      $('scores').appendChild(d);
    });
    $('bagn').textContent = G.bag.length;

    // board
    const board = $('board');
    const night = G.fx.night === G.cur;
    board.classList.toggle('night', night);
    const pend = G.pending && G.pending.type;
    const snakePrev = pend === 'snake' && hover ? R.snakeCells(hover.r, hover.c, snakeDir) : [];
    const snakeOk = snakePrev.length && snakePrev.every(([r, c]) => r < S && c < S && !G.board[r][c] && !G.blocked[r][c]);
    const crossCells = G.fx.cross && G.fx.cross.player === G.cur ? G.fx.cross.cells : [];
    if (board.children.length !== S * S) {
      board.innerHTML = '';
      for (let i = 0; i < S * S; i++) { const d = document.createElement('div'); d.dataset.r = Math.floor(i / S); d.dataset.c = i % S; board.appendChild(d); }
    }
    for (const d of board.children) {
      const r = +d.dataset.r, c = +d.dataset.c, x = G.board[r][c], pl = placedAt(r, c);
      let cls = 'sq';
      if ((r === 5 || r === 6) && (c === 5 || c === 6)) cls += ' mid';
      d.style.background = '';
      if (pl) { cls += ' new'; d.textContent = me().hand[pl.hi]; }
      else if (x) {
        cls += ' tile'; d.textContent = x.ch; d.style.background = G.players[x.owner] ? G.players[x.owner].color : '#999';
        if (x.stone) cls += ' stone';
        if (x.grown) cls += ' grown';
      } else d.textContent = '';
      if (G.blocked[r][c]) cls += ' snake';
      if (cursor && cursor.r === r && cursor.c === c && !pend) cls += ' cursor ' + cursor.dir;
      if (has(crossCells, r, c) && x) cls += ' target';
      if (has(floodSel, r, c) || (swapFirst && swapFirst[0] === r && swapFirst[1] === c)) cls += ' pick';
      if (has(snakePrev, r, c)) cls += ' preview' + (snakeOk ? '' : ' badfit');
      if (night && !pl && !(hover && Math.abs(hover.r - r) <= R.N.torch && Math.abs(hover.c - c) <= R.N.torch)) cls += ' dark';
      d.className = cls;
    }

    // hand
    const hand = $('hand'); hand.innerHTML = '';
    me().hand.forEach((ch, i) => {
      if (placed.some(p => p.hi === i)) return;
      const b = document.createElement('button');
      b.className = 'htile' + (sel === i ? ' sel' : '');
      b.textContent = ch;
      b.onclick = () => { if (G.pending) return; sel = sel === i ? null : i; if (cursor && sel !== null) { typeAt(i); } render(); };
      hand.appendChild(b);
    });

    // power mode bar
    $('mode').hidden = !pend;
    if (pend) {
      const t = {
        snake: '🐍 Tap where the snake starts. ' + (snakeDir === 'h' ? '(going across)' : '(going down)'),
        flood: '🌊 Tap up to ' + (G.pending.max) + ' letters to wash into your hand. (' + floodSel.length + ' picked)',
        space: '🚀 Tap two letters to swap them. ' + G.pending.left + ' teleport' + (G.pending.left > 1 ? 's' : '') + ' left.',
        monster: '👹 Tap a word for the monster to eat.',
        paint: '🎨 Tap a blue snake line or a stone word.',
      }[pend];
      $('mode-text').textContent = t;
      $('mode-rotate').hidden = pend !== 'snake';
      $('mode-done').hidden = pend !== 'flood';
      $('mode-done').disabled = !floodSel.length;
    }
    const busy = !!pend;
    $('play').disabled = busy || !placed.length;
    $('clear').disabled = busy || !placed.length;
    $('shuffle').disabled = busy;
    $('pass').disabled = busy;
    $('pass').textContent = G.turnWords > 0 ? 'Done' : 'Pass';
  }

  // ---------- placing letters ----------
  function putTile(r, c, hi) {
    if (G.board[r][c] || G.blocked[r][c] || placedAt(r, c)) return false;
    placed.push({ r, c, hi }); return true;
  }
  function advance() {
    if (!cursor) return;
    const [dr, dc] = cursor.dir === 'h' ? [0, 1] : [1, 0];
    let { r, c } = cursor;
    do { r += dr; c += dc; } while (r < S && c < S && (G.board[r][c] || placedAt(r, c)));
    cursor = r < S && c < S ? { r, c, dir: cursor.dir } : null;
  }
  function typeAt(hi) {
    if (putTile(cursor.r, cursor.c, hi)) { sel = null; advance(); }
  }

  $('board').addEventListener('click', e => {
    const d = e.target.closest('.sq'); if (!d) return;
    const r = +d.dataset.r, c = +d.dataset.c;
    hover = { r, c };
    if (G.pending) return powerTap(r, c);
    const pl = placedAt(r, c);
    if (pl) { placed = placed.filter(p => p !== pl); cursor = { r, c, dir: cursor ? cursor.dir : 'h' }; render(); return; }
    if (G.board[r][c] || G.blocked[r][c]) { render(); return; }
    if (sel !== null) { putTile(r, c, sel); sel = null; cursor = { r, c, dir: cursor ? cursor.dir : 'h' }; advance(); }
    else if (cursor && cursor.r === r && cursor.c === c) cursor.dir = cursor.dir === 'h' ? 'v' : 'h';
    else cursor = { r, c, dir: cursor ? cursor.dir : 'h' };
    say(''); render();
  });
  const track = e => {
    const el = document.elementFromPoint(e.clientX, e.clientY);
    const d = el && el.closest && el.closest('.sq'); if (!d) return;
    const r = +d.dataset.r, c = +d.dataset.c;
    if (!hover || hover.r !== r || hover.c !== c) { hover = { r, c }; if (G && (G.fx.night === G.cur || (G.pending && G.pending.type === 'snake'))) render(); }
  };
  $('board').addEventListener('pointermove', track);
  $('board').addEventListener('pointerdown', track);

  document.addEventListener('keydown', e => {
    if ($('game').hidden || !G || G.pending || !$('banner').hidden) return;
    const k = e.key.toUpperCase();
    if (/^[A-Z]$/.test(k) && cursor) {
      const hi = me().hand.findIndex((ch, i) => ch === k && !placed.some(p => p.hi === i));
      if (hi >= 0) { typeAt(hi); say(''); } else say('You don\'t have ' + k + '.', true);
      render();
    } else if (e.key === 'Backspace' && placed.length) {
      const p = placed.pop(); cursor = { r: p.r, c: p.c, dir: cursor ? cursor.dir : 'h' }; render(); e.preventDefault();
    } else if (e.key === 'Enter') { play(); }
    else if (e.key === 'Escape') { clearPlaced(); }
    else if (e.key === ' ' && cursor) { cursor.dir = cursor.dir === 'h' ? 'v' : 'h'; render(); e.preventDefault(); }
  });

  function clearPlaced() {
    if (placed.length) cursor = { r: placed[0].r, c: placed[0].c, dir: cursor ? cursor.dir : 'h' };
    placed = []; sel = null; say(''); render();
  }
  $('clear').onclick = clearPlaced;
  $('shuffle').onclick = () => {
    placed = []; sel = null;
    const h = me().hand;
    for (let i = h.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [h[i], h[j]] = [h[j], h[i]]; }
    render();
  };

  // ---------- playing ----------
  function play() {
    if (!placed.length || G.pending) return;
    const tiles = placed.map(p => ({ r: p.r, c: p.c, ch: me().hand[p.hi] }));
    const chk = R.checkPlacement(G, tiles);
    if (!chk.ok) { say(chk.error, true); return; }
    const res = R.playWord(G, tiles);
    if (globalThis.CCLog) CCLog.logWord(res.main.word);
    placed = []; sel = null; cursor = null;
    say(res.main.word + '! +' + res.points + (res.points === 1 ? ' point' : ' points'));
    render();
    if (res.power) announce(res).then(afterPower);
    else afterPower();
  }
  $('play').onclick = play;

  function announce(res) {
    const nx = (G.cur + 1) % G.players.length;
    const target = nameOf(G.players[nx].color);
    const pw = res.picked || res.power;
    const [emoji, name, text] = R.INFO[pw];
    let extra = '';
    if (res.blocked) extra = '🤖 ' + target + '\'s robot shield blocked it!';
    else if (pw === 'burn') { extra = target + ' lost ' + res.burned + ' letters.'; news[nx].push('🔥 ' + nameOf(me().color) + ' burned ' + res.burned + ' of your letters!'); }
    else if (pw === 'number') extra = 'You drew ' + res.drew + ' letters.';
    else if (pw === 'farm') extra = res.grew + ' letters grew. +' + res.grew + ' points!';
    else if (pw === 'beam') extra = res.zapped + ' letters zapped!';
    else if (pw === 'government') extra = 'You collected ' + res.taxes + ' points.';
    else if (pw === 'build' && !G.fx.extra) extra = '(Only one extra word per turn.)';
    else if (pw === 'christmas') G.players.forEach((p, i) => { if (i !== G.cur) news[i].push('🎄 Merry Christmas! You got 3 letters.'); });
    if (['snake', 'flood', 'space', 'monster', 'paint'].includes(pw) && !G.pending) extra = 'Nothing to do it to, so nothing happens.';
    if (pw === 'government') G.players.forEach((p, i) => { if (i !== G.cur && !R.isShielded(G, i)) news[i].push('🏛️ You paid taxes to ' + nameOf(me().color) + '.'); });
    return new Promise(done => {
      const showIt = (e, n, t) => { $('banner-emoji').textContent = e; $('banner-name').textContent = n; $('banner-text').textContent = t; };
      $('banner').hidden = false;
      const finish = () => {
        showIt(emoji, (res.picked ? '🧪 → ' : '') + name + (res.numberWord ? ' (' + res.numberWord + ')' : ''), text + (extra ? ' ' + extra : ''));
        const close = () => { $('banner').hidden = true; $('banner').onclick = null; clearTimeout(tm); done(); };
        const tm = setTimeout(close, 2600);
        $('banner').onclick = close;
      };
      if (res.picked) { // science: spin through the powers first
        let i = 0;
        const spin = setInterval(() => { const k = R.POWERS[i++ % R.POWERS.length]; showIt(R.INFO[k][0], '🧪 Experiment…', ''); }, 80);
        setTimeout(() => { clearInterval(spin); finish(); }, 1300);
      } else finish();
    });
  }

  function afterPower() {
    floodSel = []; swapFirst = null;
    render();
    if (G.pending) return;
    if (G.fx.extra) { say('🔨 Build! Play another word, or press Done.'); render(); return; }
    finishTurn();
  }
  function finishTurn() { R.endTurn(G); next(); }
  function next() { if (G.over) return showEnd(); showCover(); }

  $('pass').onclick = () => {
    if (G.turnWords > 0) return finishTurn();
    R.pass(G); next();
  };

  // ---------- power taps ----------
  function powerTap(r, c) {
    const type = G.pending.type;
    let res = { ok: true };
    if (type === 'snake') res = R.doSnake(G, r, c, snakeDir);
    else if (type === 'monster') res = R.doMonster(G, r, c);
    else if (type === 'paint') res = R.doPaint(G, r, c);
    else if (type === 'flood') {
      if (has(floodSel, r, c)) floodSel = floodSel.filter(([a, b]) => a !== r || b !== c);
      else if (!G.board[r][c]) res = { ok: false, error: 'Tap letters on the board.' };
      else if (G.board[r][c].stone) res = { ok: false, error: 'Ancient letters can\'t be washed away.' };
      else if (floodSel.length >= G.pending.max) res = { ok: false, error: 'That\'s ' + G.pending.max + ' already. Press Done.' };
      else floodSel.push([r, c]);
    } else if (type === 'space') {
      if (!swapFirst) {
        if (!G.board[r][c]) res = { ok: false, error: 'Tap a letter.' };
        else if (G.board[r][c].stone) res = { ok: false, error: 'Ancient letters can\'t be teleported.' };
        else swapFirst = [r, c];
      } else if (swapFirst[0] === r && swapFirst[1] === c) swapFirst = null;
      else { res = R.doSwap(G, swapFirst, [r, c]); if (res.ok) swapFirst = null; }
    }
    say(res.ok ? '' : res.error, !res.ok);
    if (!G.pending) afterPower(); else render();
  }
  $('mode-rotate').onclick = () => { snakeDir = snakeDir === 'h' ? 'v' : 'h'; render(); };
  $('mode-done').onclick = () => { const res = R.doFlood(G, floodSel); if (!res.ok) say(res.error, true); afterPower(); };
  $('mode-skip').onclick = () => { R.skipPending(G); afterPower(); };
  document.addEventListener('keydown', e => { if (G && G.pending && G.pending.type === 'snake' && (e.key === 'r' || e.key === 'R' || e.key === ' ')) { snakeDir = snakeDir === 'h' ? 'v' : 'h'; render(); e.preventDefault(); } });

  // ---------- end ----------
  function showEnd() {
    show('end');
    const order = G.players.map((p, i) => ({ p, i })).sort((a, b) => b.p.score - a.p.score);
    const top = order[0].p.score;
    $('final').innerHTML = '';
    for (const { p } of order) {
      const d = document.createElement('div'); d.className = 'line'; d.style.background = p.color;
      d.innerHTML = '<span></span><span></span>';
      d.children[0].textContent = (p.score === top ? '🏆 ' : '') + nameOf(p.color);
      d.children[1].textContent = p.score;
      $('final').appendChild(d);
    }
  }

  // ---------- powers list ----------
  function fillPowers() {
    const tags = globalThis.CCWords.tags;
    $('powers-list').innerHTML = '';
    for (const k of R.POWERS) {
      const words = Object.keys(tags).filter(w => tags[w] === k);
      const d = document.createElement('div'); d.className = 'pw';
      d.innerHTML = '<div class="e"></div><div class="t"></div><div class="w"></div>';
      d.children[0].textContent = R.INFO[k][0];
      d.children[1].textContent = R.INFO[k][1] + ': ' + R.INFO[k][2];
      d.children[2].textContent = words.slice(0, 12).join(', ') + (words.length > 12 ? ' … (' + words.length + ' words)' : '');
      $('powers-list').appendChild(d);
    }
  }
  for (const b of document.querySelectorAll('[data-open-powers]')) b.onclick = () => { fillPowers(); $('powers').hidden = false; };
  $('powers-close').onclick = () => { $('powers').hidden = true; };

  drawSetup();
})();
