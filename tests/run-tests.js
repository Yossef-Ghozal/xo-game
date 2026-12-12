/**
 * Automated Verification Suite for Vanishing XO
 * Run with: node tests/run-tests.js
 */
'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const Engine = require('../js/engine.js');
const AI = require('../js/ai.js');
const Storage = require('../js/storage.js');
const I18n = require('../js/i18n.js');

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    passed++;
    console.log('PASS:', name);
  } catch (err) {
    failed++;
    console.error('FAIL:', name);
    console.error('  ', err.message || err);
  }
}

function createMemoryStorage(initial) {
  const map = Object.assign({}, initial || {});
  return {
    getItem: function (k) { return Object.prototype.hasOwnProperty.call(map, k) ? map[k] : null; },
    setItem: function (k, v) { map[k] = String(v); },
    removeItem: function (k) { delete map[k]; }
  };
}

// 1. X wins
test('1. X wins normally', function () {
  const s = Engine.createRoundState('X');
  assert.strictEqual(Engine.makeMove(s, 0).ok, true); // X
  assert.strictEqual(Engine.makeMove(s, 3).ok, true); // O
  assert.strictEqual(Engine.makeMove(s, 1).ok, true); // X
  assert.strictEqual(Engine.makeMove(s, 4).ok, true); // O
  const res = Engine.makeMove(s, 2); // X wins 0,1,2
  assert.strictEqual(res.ok, true);
  assert.strictEqual(res.winner, 'X');
  assert.deepStrictEqual(res.winLine, [0, 1, 2]);
  assert.strictEqual(s.status, 'finished');
});

// 2. O wins
test('2. O wins normally', function () {
  const s = Engine.createRoundState('X');
  Engine.makeMove(s, 0); // X
  Engine.makeMove(s, 4); // O
  Engine.makeMove(s, 1); // X
  Engine.makeMove(s, 2); // O
  Engine.makeMove(s, 8); // X
  const res = Engine.makeMove(s, 6); // O wins 2,4,6
  assert.strictEqual(res.winner, 'O');
  assert.deepStrictEqual(res.winLine, [2, 4, 6]);
});

// 3. Oldest mark disappears correctly on 4th placement
test('3. Oldest mark disappears on 4th move', function () {
  const s = Engine.createRoundState('X');
  Engine.makeMove(s, 0); // X1
  Engine.makeMove(s, 3); // O1
  Engine.makeMove(s, 1); // X2
  Engine.makeMove(s, 4); // O2
  Engine.makeMove(s, 5); // X3 -> X queue [0,1,5]
  Engine.makeMove(s, 6); // O3 -> O queue [3,4,6]

  const res = Engine.makeMove(s, 8); // X4 at 8 -> 0 must vanish!
  assert.strictEqual(res.removedCell, 0);
  assert.strictEqual(s.board[0], null);
  assert.strictEqual(s.board[8], 'X');
  assert.deepStrictEqual(s.queues.X, [1, 5, 8]);
  assert.deepStrictEqual(s.queues.O, [3, 4, 6]); // O unchanged
});

// 4. Winner detection runs AFTER mark removal (cannot win with vanishing mark)
test('4. Win check occurs AFTER oldest mark removal', function () {
  const s = Engine.createRoundState('X');
  Engine.makeMove(s, 0); // X1 (oldest)
  Engine.makeMove(s, 3); // O1
  Engine.makeMove(s, 1); // X2
  Engine.makeMove(s, 4); // O2
  Engine.makeMove(s, 7); // X3 -> X has [0,1,7]
  Engine.makeMove(s, 6); // O3
  // If X plays 2, X's oldest mark at 0 vanishes! So X ends with [1,7,2] — NOT a win on [0,1,2]!
  const res = Engine.makeMove(s, 2);
  assert.strictEqual(res.removedCell, 0);
  assert.strictEqual(res.winner, null);
  assert.strictEqual(s.status, 'playing');

  // Also test winning WITH the new mark after removing unrelated oldest mark:
  const s2 = Engine.createRoundState('X');
  Engine.makeMove(s2, 8); // X1 (oldest, unrelated)
  Engine.makeMove(s2, 3); // O1
  Engine.makeMove(s2, 0); // X2
  Engine.makeMove(s2, 4); // O2
  Engine.makeMove(s2, 1); // X3 -> [8,0,1]
  Engine.makeMove(s2, 6); // O3
  const res2 = Engine.makeMove(s2, 2); // removes 8, places 2 -> [0,1,2] wins!
  assert.strictEqual(res2.removedCell, 8);
  assert.strictEqual(res2.winner, 'X');
});

// 5. Draw detection via 3-fold identical state repetition & max-move safeguard
test('5. Repetition draw detection triggers on 3rd identical full state', function () {
  const s = Engine.createRoundState('X');
  // Construct a repeating cycle of moves for X and O
  const script = [
    0, 1, 2, 3, 4, 5, // initial 3 marks each: X=[0,2,4], O=[1,3,5]
    6, 7, 8, 0, 1, 2, // cycle 1
    3, 4, 5, 6, 7, 8, // cycle 2
    0, 1, 2, 3, 4, 5  // cycle 3 -> wait let's trace exact same queues
  ];
  // Easier: alternate X between [0,2,6]<->[2,6,8] and O between [1,3,7]<->[3,7,5]
  // Wait: let's force a deterministic 2-cycle loop that hits the same state 3 times without winning:
  const sLoop = Engine.createRoundState('X');
  // Setup: X at 0, 5, 7 (no line). O at 1, 2, 6 (no line).
  Engine.makeMove(sLoop, 0); // X
  Engine.makeMove(sLoop, 1); // O
  Engine.makeMove(sLoop, 5); // X
  Engine.makeMove(sLoop, 2); // O
  Engine.makeMove(sLoop, 7); // X -> X:[0,5,7]
  Engine.makeMove(sLoop, 6); // O -> O:[1,2,6], turn X (State S1 occurrence #1)

  // Now cycle: X moves 3 (vanishes 0 -> X:[5,7,3]), O moves 8 (vanishes 1 -> O:[2,6,8])
  // Next: X moves 0 (vanishes 5 -> X:[7,3,0]), O moves 1 (vanishes 2 -> O:[6,8,1])
  // Next: X moves 5 (vanishes 7 -> X:[3,0,5]), O moves 2 (vanishes 6 -> O:[8,1,2])
  // Next: X moves 7 (vanishes 3 -> X:[0,5,7]), O moves 6 (vanishes 8 -> O:[1,2,6]) -> State S1 occurrence #2!
  const cycleMoves = [3, 8, 0, 1, 5, 2, 7, 6];
  for (let rep = 0; rep < 2; rep++) {
    for (let i = 0; i < cycleMoves.length; i++) {
      const r = Engine.makeMove(sLoop, cycleMoves[i]);
      assert.strictEqual(r.ok, true);
      if (rep === 1 && i === cycleMoves.length - 1) {
        assert.strictEqual(r.isDraw, true);
        assert.strictEqual(r.drawReason, 'repetition');
        assert.strictEqual(sLoop.status, 'finished');
      } else {
        assert.strictEqual(r.isDraw, false);
      }
    }
  }
});

test('6. Max-moves safeguard prevents endless games', function () {
  const s = Engine.createRoundState('X', 4);
  Engine.makeMove(s, 0);
  Engine.makeMove(s, 1);
  Engine.makeMove(s, 5);
  const res = Engine.makeMove(s, 2);
  assert.strictEqual(res.isDraw, true);
  assert.strictEqual(res.drawReason, 'max_moves');
});

// 7. Undo restores disappeared marks and state in PvP and PvC
test('7. Undo restores disappeared marks in PvP and PvC', function () {
  // PvP
  const s = Engine.createRoundState('X');
  [0, 3, 1, 4, 5, 6].forEach(function (c) { Engine.makeMove(s, c); });
  Engine.makeMove(s, 8); // X removes 0, places 8
  assert.strictEqual(s.board[0], null);
  assert.strictEqual(s.board[8], 'X');

  const u = Engine.undoMove(s, 'pvp', null);
  assert.strictEqual(u.ok, true);
  assert.strictEqual(s.board[0], 'X');
  assert.strictEqual(s.board[8], null);
  assert.deepStrictEqual(s.queues.X, [0, 1, 5]);
  assert.strictEqual(s.currentPlayer, 'X');

  // PvC: human=X, computer=O
  const spvc = Engine.createRoundState('X');
  Engine.makeMove(spvc, 4); // Human X
  Engine.makeMove(spvc, 0); // AI O
  Engine.makeMove(spvc, 2); // Human X (now AI hasn't moved yet)
  // Undo mid-turn should undo only Human's move 2
  const u1 = Engine.undoMove(spvc, 'pvc', 'X');
  assert.strictEqual(u1.ok, true);
  assert.strictEqual(u1.undoneCount, 1);
  assert.strictEqual(spvc.currentPlayer, 'X');
  assert.strictEqual(spvc.board[2], null);
  assert.strictEqual(spvc.board[0], 'O');

  // Now Human moves 2, AI responds 6 -> Undo pops pair (6 and 2)
  Engine.makeMove(spvc, 2);
  Engine.makeMove(spvc, 6);
  const u2 = Engine.undoMove(spvc, 'pvc', 'X');
  assert.strictEqual(u2.ok, true);
  assert.strictEqual(u2.undoneCount, 2);
  assert.strictEqual(spvc.board[6], null);
  assert.strictEqual(spvc.board[2], null);
  assert.strictEqual(spvc.board[4], 'X');
  assert.strictEqual(spvc.board[0], 'O');
  assert.strictEqual(spvc.currentPlayer, 'X');

  // Undo blocked after round finishes
  Engine.makeMove(spvc, 2);
  Engine.makeMove(spvc, 1);
  Engine.makeMove(spvc, 6); // X wins 2,4,6
  assert.strictEqual(spvc.status, 'finished');
  assert.strictEqual(Engine.canUndo(spvc, 'pvc', 'X'), false);
});

// 8. All 4 AI levels make valid moves and respect symbol X/O and finished state
test('8. All AI levels return valid moves for X and O and refuse finished rounds', function () {
  const diffs = ['easy', 'mid', 'hard', 'insane'];
  diffs.forEach(function (diff) {
    ['X', 'O'].forEach(function (aiSym) {
      const s = Engine.createRoundState(aiSym);
      const m = AI.chooseMove(s, diff, aiSym);
      assert.ok(m >= 0 && m <= 8 && s.board[m] === null, diff + ' failed opening for ' + aiSym);
    });
  });

  // Finished round must return -1
  const fin = Engine.createRoundState('X');
  [0, 3, 1, 4, 2].forEach(function (c) { Engine.makeMove(fin, c); });
  assert.strictEqual(fin.status, 'finished');
  diffs.forEach(function (diff) {
    assert.strictEqual(AI.chooseMove(fin, diff, 'O'), -1);
  });
});

// 9. Mid, Hard, Insane take immediate wins and block immediate threats (with vanishing awareness)
test('9. Mid, Hard, and Insane take 1-move wins and block immediate threats', function () {
  ['mid', 'hard', 'insane'].forEach(function (diff) {
    // Immediate win for AI (O) at cell 2
    const sWin = Engine.createRoundState('X');
    Engine.makeMove(sWin, 6); // X
    Engine.makeMove(sWin, 0); // O
    Engine.makeMove(sWin, 7); // X
    Engine.makeMove(sWin, 1); // O
    Engine.makeMove(sWin, 3); // X -> O turn, O has [0,1] -> cell 2 wins!
    assert.strictEqual(AI.chooseMove(sWin, diff, 'O'), 2, diff + ' missed immediate win');

    // Immediate block for AI (O): X has [0,1] and only 2 marks, threat on 2
    const sBlock = Engine.createRoundState('X');
    Engine.makeMove(sBlock, 0); // X
    Engine.makeMove(sBlock, 4); // O
    Engine.makeMove(sBlock, 1); // X -> O turn, must block 2!
    assert.strictEqual(AI.chooseMove(sBlock, diff, 'O'), 2, diff + ' missed immediate block');
  });
});

// 10. Hard and Insane understand vanishing marks (do not treat a vanishing threat as a live threat)
test('10. Hard/Insane recognize fragile vanishing threats vs live threats', function () {
  // X has [0, 1, 7] -> X's oldest mark is 0! So playing 2 does NOT win for X (0 vanishes).
  // Meanwhile O has [4, 5] (only 2 marks) -> O playing 3 wins on [3,4,5]!
  const s = Engine.createRoundState('X');
  Engine.makeMove(s, 0); // X1 (oldest)
  Engine.makeMove(s, 4); // O1
  Engine.makeMove(s, 1); // X2
  Engine.makeMove(s, 5); // O2
  Engine.makeMove(s, 7); // X3 -> O turn!
  assert.strictEqual(AI.countLiveThreats(s, 'X'), 0);
  assert.strictEqual(AI.countLiveThreats(s, 'O'), 1);
  assert.strictEqual(AI.chooseMove(s, 'hard', 'O'), 3);
  assert.strictEqual(AI.chooseMove(s, 'insane', 'O'), 3);
});

// 11. Easy behaves non-deterministically over repeated samples (random valid)
test('11. Easy AI varies moves randomly across empty board', function () {
  const s = Engine.createRoundState('X');
  const seen = new Set();
  for (let i = 0; i < 40; i++) {
    seen.add(AI.chooseMove(s, 'easy', 'X'));
  }
  assert.ok(seen.size >= 4, 'Easy should explore random cells, saw ' + seen.size);
});

// 12. Full simulated AI vs AI games always terminate cleanly without illegal moves
test('12. Full AI vs AI matches terminate cleanly under vanishing rules', function () {
  const pairs = [
    ['easy', 'mid'],
    ['mid', 'hard'],
    ['hard', 'insane']
  ];
  pairs.forEach(function (pair) {
    const s = Engine.createRoundState('X');
    while (s.status === 'playing') {
      const diff = s.currentPlayer === 'X' ? pair[0] : pair[1];
      const move = AI.chooseMove(s, diff, s.currentPlayer, { budgetMs: 80 });
      assert.ok(move >= 0 && move <= 8 && s.board[move] === null);
      const res = Engine.makeMove(s, move);
      assert.strictEqual(res.ok, true);
      assert.ok(s.queues.X.length <= 3 && s.queues.O.length <= 3);
    }
    assert.ok(s.winner === 'X' || s.winner === 'O' || s.winner === 'DRAW');
  });
});

// 13. Storage: handles corrupted localStorage, profile rename preserving records, JSON export/import
test('13. Storage handles corrupted JSON, preserves records on rename, and validates export/import', function () {
  const backend = createMemoryStorage({
    [Storage.STORAGE_KEY]: '{corrupted_json_!!!'
  });
  const mgr = Storage.createStorageManager(backend);
  const data = mgr.load();
  assert.strictEqual(mgr.wasCorruptedRecovered(), true);
  assert.strictEqual(data.settings.language, 'ar');
  assert.strictEqual(data.settings.theme, 'dark');

  const p1 = mgr.ensureProfile(data, 'Yahia');
  mgr.recordCompletedMatch(data, {
    mode: 'pvc',
    difficulty: 'hard',
    totalRounds: 3,
    players: {
      X: { id: p1.id, name: p1.name, isComputer: false, difficulty: null },
      O: { id: null, name: 'Computer (Hard)', isComputer: true, difficulty: 'hard' }
    },
    scores: { X: 2, O: 1, draws: 0 },
    winnerSide: 'X',
    winnerName: p1.name,
    rounds: [
      { roundNumber: 1, startingPlayer: 'X', winnerSide: 'X', winLine: [0, 1, 2], moveCount: 5, board: ['X', 'X', 'X', 'O', 'O', null, null, null, null], queues: { X: [0, 1, 2], O: [3, 4] } }
    ]
  });

  // Rename profile and verify match record resolves to updated name without breaking stats
  const rn = mgr.renameProfile(data, p1.id, 'Yahia Pro');
  assert.strictEqual(rn.ok, true);
  assert.strictEqual(mgr.resolvePlayerName(data, data.matches[0].players.X), 'Yahia Pro');
  assert.strictEqual(p1.stats.matchesWon, 1);
  assert.strictEqual(p1.stats.vsComputer.hard.matchesWon, 1);

  mgr.save(data);
  const exported = mgr.exportJSON(data);
  const imp = mgr.importJSON(exported);
  assert.strictEqual(imp.ok, true);
  assert.strictEqual(imp.data.profiles[0].name, 'Yahia Pro');
  assert.strictEqual(imp.data.matches.length, 1);

  // Reject invalid JSON imports
  assert.strictEqual(mgr.importJSON('not json').ok, false);
  assert.strictEqual(mgr.importJSON(JSON.stringify({ app: 'other', version: 1, data: {} })).ok, false);
});

// 14. i18n parity check between Arabic and English keys
test('14. Arabic and English translation dictionaries have matching keys', function () {
  const arKeys = Object.keys(I18n.TRANSLATIONS.ar).sort();
  const enKeys = Object.keys(I18n.TRANSLATIONS.en).sort();
  assert.deepStrictEqual(arKeys, enKeys);
});

// 15. Required files & no eval check
test('15. Required project files exist and contain no eval()', function () {
  const rootDir = path.resolve(__dirname, '..');
  ['index.html', 'style.css', 'script.js', 'README.md'].forEach(function (file) {
    assert.strictEqual(fs.existsSync(path.join(rootDir, file)), true, 'Missing ' + file);
  });
  const jsFiles = ['script.js', 'js/engine.js', 'js/ai.js', 'js/storage.js', 'js/i18n.js', 'js/audio.js', 'js/canvas.js'];
  jsFiles.forEach(function (rel) {
    const src = fs.readFileSync(path.join(rootDir, rel), 'utf8');
    assert.strictEqual(/\beval\s*\(/.test(src), false, 'Found eval() in ' + rel);
  });
});

// 16. HTML/JS DOM IDs and i18n keys consistency check
test('16. All DOM IDs in script.js and data-i18n keys in index.html exist', function () {
  const rootDir = path.resolve(__dirname, '..');
  const html = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
  const scriptSrc = fs.readFileSync(path.join(rootDir, 'script.js'), 'utf8');

  const idRegex = /\$\('([A-Za-z0-9_-]+)'\)/g;
  let match;
  while ((match = idRegex.exec(scriptSrc)) !== null) {
    const id = match[1];
    assert.ok(html.includes('id="' + id + '"'), 'Missing HTML element for ID: ' + id);
  }

  const i18nRegex = /data-i18n(?:-placeholder)?="([A-Za-z0-9_-]+)"/g;
  while ((match = i18nRegex.exec(html)) !== null) {
    const key = match[1];
    assert.ok(Object.prototype.hasOwnProperty.call(I18n.TRANSLATIONS.ar, key), 'Missing ar key: ' + key);
    assert.ok(Object.prototype.hasOwnProperty.call(I18n.TRANSLATIONS.en, key), 'Missing en key: ' + key);
  }
});

console.log('\nTest Summary: ' + passed + ' passed, ' + failed + ' failed.');
if (failed > 0) process.exit(1);
