/**
 * Vanishing Tic-Tac-Toe Core Game Engine
 * Pure, deterministic rules engine shared by UI and all AI difficulty levels.
 * Compatible with both browser globals (window.VanishingXO) and Node.js (CommonJS).
 */
(function (root) {
  'use strict';

  const WIN_LINES = [
    [0, 1, 2],
    [3, 4, 5],
    [6, 7, 8],
    [0, 3, 6],
    [1, 4, 7],
    [2, 5, 8],
    [0, 4, 8],
    [2, 4, 6]
  ];

  const MAX_MARKS_PER_PLAYER = 3;
  const REPETITION_DRAW_COUNT = 3;
  const DEFAULT_MAX_MOVES = 60;

  function otherPlayer(player) {
    return player === 'X' ? 'O' : 'X';
  }

  /**
   * Produces a canonical key representing the complete game state:
   * active marks in exact placement order for both X and O, plus current turn.
   */
  function getStateKey(queues, currentPlayer) {
    return currentPlayer + '|X:' + queues.X.join(',') + '|O:' + queues.O.join(',');
  }

  /**
   * Checks whether any winning 3-in-a-row line exists on the 9-cell board.
   * Returns { winner, line } or null.
   */
  function checkWinner(board) {
    for (let i = 0; i < WIN_LINES.length; i++) {
      const a = WIN_LINES[i][0];
      const b = WIN_LINES[i][1];
      const c = WIN_LINES[i][2];
      const mark = board[a];
      if (mark && mark === board[b] && mark === board[c]) {
        return { winner: mark, line: WIN_LINES[i].slice() };
      }
    }
    return null;
  }

  /**
   * Returns list of valid (empty) cell indices 0..8.
   */
  function getValidMoves(board) {
    const moves = [];
    for (let i = 0; i < 9; i++) {
      if (board[i] === null) {
        moves.push(i);
      }
    }
    return moves;
  }

  /**
   * Returns the cell index of the player's mark that will vanish on their next move,
   * or null if they currently have fewer than MAX_MARKS_PER_PLAYER marks.
   */
  function getNextToVanish(state, player) {
    const target = player || state.currentPlayer;
    const q = state.queues[target];
    if (!q || q.length < MAX_MARKS_PER_PLAYER) return null;
    return q[0];
  }

  function cloneStateCounts(counts) {
    const copy = Object.create(null);
    const keys = Object.keys(counts);
    for (let i = 0; i < keys.length; i++) {
      copy[keys[i]] = counts[keys[i]];
    }
    return copy;
  }

  function createSnapshot(state) {
    return {
      board: state.board.slice(),
      queues: {
        X: state.queues.X.slice(),
        O: state.queues.O.slice()
      },
      currentPlayer: state.currentPlayer,
      moveCount: state.moveCount,
      status: state.status,
      winner: state.winner,
      winLine: state.winLine ? state.winLine.slice() : null,
      drawReason: state.drawReason,
      lastMove: state.lastMove ? Object.assign({}, state.lastMove) : null,
      stateCounts: cloneStateCounts(state.stateCounts)
    };
  }

  /**
   * Creates a fresh round state.
   */
  function createRoundState(startingPlayer, maxMoves) {
    const starter = startingPlayer === 'O' ? 'O' : 'X';
    const queues = { X: [], O: [] };
    const initialKey = getStateKey(queues, starter);
    const stateCounts = Object.create(null);
    stateCounts[initialKey] = 1;

    return {
      board: new Array(9).fill(null),
      queues: queues,
      currentPlayer: starter,
      startingPlayer: starter,
      moveCount: 0,
      maxMoves: typeof maxMoves === 'number' && maxMoves > 0 ? maxMoves : DEFAULT_MAX_MOVES,
      status: 'playing', // 'playing' | 'finished'
      winner: null, // 'X' | 'O' | 'DRAW' | null
      winLine: null,
      drawReason: null, // 'repetition' | 'max_moves' | null
      lastMove: null, // { player, cell, removedCell, moveNumber }
      stateCounts: stateCounts,
      history: [] // stack of prior snapshots for Undo
    };
  }

  /**
   * Applies a move on a mutable or cloned state (internal helper).
   * Returns { ok, reason, removedCell, winner, winLine, isDraw, drawReason }.
   */
  function applyMoveInternal(state, cellIndex, recordHistory) {
    if (state.status !== 'playing') {
      return { ok: false, reason: 'round_finished' };
    }
    if (!Number.isInteger(cellIndex) || cellIndex < 0 || cellIndex > 8) {
      return { ok: false, reason: 'invalid_cell' };
    }
    if (state.board[cellIndex] !== null) {
      return { ok: false, reason: 'cell_occupied' };
    }

    if (recordHistory) {
      state.history.push(createSnapshot(state));
    }

    const player = state.currentPlayer;
    const queue = state.queues[player];
    let removedCell = null;

    // Vanishing-marks rule: if player already has 3 marks, remove their oldest mark first.
    if (queue.length >= MAX_MARKS_PER_PLAYER) {
      removedCell = queue.shift();
      state.board[removedCell] = null;
    }

    // Place the new mark and record placement order.
    queue.push(cellIndex);
    state.board[cellIndex] = player;
    state.moveCount += 1;
    state.lastMove = {
      player: player,
      cell: cellIndex,
      removedCell: removedCell,
      moveNumber: state.moveCount
    };

    // Check winning combination AFTER mark removal and placement.
    const winResult = checkWinner(state.board);
    if (winResult) {
      state.status = 'finished';
      state.winner = winResult.winner;
      state.winLine = winResult.line;
      state.drawReason = null;
      return {
        ok: true,
        player: player,
        cell: cellIndex,
        removedCell: removedCell,
        winner: winResult.winner,
        winLine: winResult.line,
        isDraw: false,
        drawReason: null
      };
    }

    // Advance turn.
    state.currentPlayer = otherPlayer(player);

    // Track full-state repetition for draw detection.
    const key = getStateKey(state.queues, state.currentPlayer);
    const nextCount = (state.stateCounts[key] || 0) + 1;
    state.stateCounts[key] = nextCount;

    if (nextCount >= REPETITION_DRAW_COUNT) {
      state.status = 'finished';
      state.winner = 'DRAW';
      state.winLine = null;
      state.drawReason = 'repetition';
      return {
        ok: true,
        player: player,
        cell: cellIndex,
        removedCell: removedCell,
        winner: 'DRAW',
        winLine: null,
        isDraw: true,
        drawReason: 'repetition'
      };
    }

    if (state.moveCount >= state.maxMoves) {
      state.status = 'finished';
      state.winner = 'DRAW';
      state.winLine = null;
      state.drawReason = 'max_moves';
      return {
        ok: true,
        player: player,
        cell: cellIndex,
        removedCell: removedCell,
        winner: 'DRAW',
        winLine: null,
        isDraw: true,
        drawReason: 'max_moves'
      };
    }

    return {
      ok: true,
      player: player,
      cell: cellIndex,
      removedCell: removedCell,
      winner: null,
      winLine: null,
      isDraw: false,
      drawReason: null
    };
  }

  /**
   * Executes a move on the live round state (recording an undo snapshot).
   */
  function makeMove(state, cellIndex) {
    return applyMoveInternal(state, cellIndex, true);
  }

  /**
   * Pure simulation for AI search: clones state without history overhead and applies cellIndex.
   */
  function simulateMove(state, cellIndex) {
    const sim = {
      board: state.board.slice(),
      queues: {
        X: state.queues.X.slice(),
        O: state.queues.O.slice()
      },
      currentPlayer: state.currentPlayer,
      startingPlayer: state.startingPlayer,
      moveCount: state.moveCount,
      maxMoves: state.maxMoves || DEFAULT_MAX_MOVES,
      status: state.status,
      winner: state.winner,
      winLine: state.winLine ? state.winLine.slice() : null,
      drawReason: state.drawReason,
      lastMove: null,
      stateCounts: cloneStateCounts(state.stateCounts || Object.create(null)),
      history: []
    };
    const res = applyMoveInternal(sim, cellIndex, false);
    return { state: sim, result: res };
  }

  function restoreFromSnapshot(state, snap) {
    state.board = snap.board.slice();
    state.queues = {
      X: snap.queues.X.slice(),
      O: snap.queues.O.slice()
    };
    state.currentPlayer = snap.currentPlayer;
    state.moveCount = snap.moveCount;
    state.status = snap.status;
    state.winner = snap.winner;
    state.winLine = snap.winLine ? snap.winLine.slice() : null;
    state.drawReason = snap.drawReason;
    state.lastMove = snap.lastMove ? Object.assign({}, snap.lastMove) : null;
    state.stateCounts = cloneStateCounts(snap.stateCounts);
  }

  /**
   * Checks if Undo is currently allowed given mode and humanSymbol.
   */
  function canUndo(state, mode, humanSymbol) {
    if (!state || state.status !== 'playing') return false;
    if (!state.history || state.history.length === 0) return false;
    if (mode !== 'pvc') {
      return state.history.length >= 1;
    }
    // In PvC: only undo if the human has made at least one move in the history.
    for (let i = state.history.length - 1; i >= 0; i--) {
      if (state.history[i].currentPlayer === humanSymbol) {
        return true;
      }
    }
    return false;
  }

  /**
   * Performs Undo according to mode rules:
   * - PvP: pops 1 move.
   * - PvC: if computer hasn't moved yet (currentPlayer !== humanSymbol), pops human's move;
   *        if it is human's turn, pops computer's response + human's previous move.
   * Returns { ok, undoneCount }.
   */
  function undoMove(state, mode, humanSymbol) {
    if (!canUndo(state, mode, humanSymbol)) {
      return { ok: false, undoneCount: 0 };
    }

    if (mode !== 'pvc') {
      const snap = state.history.pop();
      restoreFromSnapshot(state, snap);
      return { ok: true, undoneCount: 1 };
    }

    let popped = 0;
    while (state.history.length > 0) {
      const snap = state.history.pop();
      popped += 1;
      if (snap.currentPlayer === humanSymbol) {
        restoreFromSnapshot(state, snap);
        return { ok: true, undoneCount: popped };
      }
    }
    return { ok: false, undoneCount: 0 };
  }

  const Engine = {
    WIN_LINES: WIN_LINES,
    MAX_MARKS_PER_PLAYER: MAX_MARKS_PER_PLAYER,
    REPETITION_DRAW_COUNT: REPETITION_DRAW_COUNT,
    DEFAULT_MAX_MOVES: DEFAULT_MAX_MOVES,
    otherPlayer: otherPlayer,
    getStateKey: getStateKey,
    checkWinner: checkWinner,
    getValidMoves: getValidMoves,
    getNextToVanish: getNextToVanish,
    createRoundState: createRoundState,
    createSnapshot: createSnapshot,
    makeMove: makeMove,
    simulateMove: simulateMove,
    canUndo: canUndo,
    undoMove: undoMove
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = Engine;
  }
  root.VanishingXO = root.VanishingXO || {};
  root.VanishingXO.Engine = Engine;
})(typeof window !== 'undefined' ? window : globalThis);
