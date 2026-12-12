/**
 * Vanishing Tic-Tac-Toe AI Engine
 * Implements four genuinely distinct difficulty levels:
 * 1. Easy   - Random valid moves following exact game rules.
 * 2. Mid    - 1-ply tactical awareness (immediate win/block + positional heuristic).
 * 3. Hard   - Depth-limited Minimax with Alpha-Beta pruning, move ordering, TT, and vanishing-aware evaluation.
 * 4. Insane - Iterative deepening Alpha-Beta search with time budget, TT, killer/PV ordering,
 *             fork/trap recognition, repetition awareness, and shortest-win/longest-loss scoring.
 */
(function (root) {
  'use strict';

  const Engine = (typeof module !== 'undefined' && module.exports)
    ? require('./engine.js')
    : root.VanishingXO.Engine;

  const WIN_SCORE = 100000;
  const POS_WEIGHTS = [14, 5, 14, 5, 24, 5, 14, 5, 14]; // center=24, corners=14, edges=5
  const PREFERRED_ORDER = [4, 0, 2, 6, 8, 1, 3, 5, 7];

  const TT_EXACT = 0;
  const TT_LOWER = 1;
  const TT_UPPER = 2;

  function pickRandom(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  /**
   * Level 1: Easy
   * Purely random valid move respecting occupied cells and vanishing rules.
   */
  function chooseEasyMove(state) {
    const valid = Engine.getValidMoves(state.board);
    if (valid.length === 0) return -1;
    return pickRandom(valid);
  }

  /**
   * Checks if `player` has an immediate 1-move winning cell from the given board/queues
   * if it were `player`'s turn right now. Returns array of winning cell indices.
   */
  function findImmediateWinningMoves(state, player) {
    const tempState = {
      board: state.board.slice(),
      queues: { X: state.queues.X.slice(), O: state.queues.O.slice() },
      currentPlayer: player,
      startingPlayer: state.startingPlayer,
      moveCount: state.moveCount,
      maxMoves: state.maxMoves,
      status: 'playing',
      winner: null,
      winLine: null,
      drawReason: null,
      stateCounts: Object.create(null)
    };
    const valid = Engine.getValidMoves(tempState.board);
    const wins = [];
    for (let i = 0; i < valid.length; i++) {
      const m = valid[i];
      const sim = Engine.simulateMove(tempState, m);
      if (sim.result.ok && sim.result.winner === player) {
        wins.push(m);
      }
    }
    return wins;
  }

  /**
   * Level 2: Mid
   * 1-ply tactical awareness:
   * - Takes immediate win if available.
   * - Blocks opponent's immediate winning move (checking post-vanish consequences).
   * - Uses simple 1-ply positional + line heuristic with mild variance so it can still
   *   fall for multi-move traps and does not play perfectly.
   */
  function chooseMidMove(state, aiSymbol) {
    const valid = Engine.getValidMoves(state.board);
    if (valid.length === 0) return -1;

    const oppSymbol = Engine.otherPlayer(aiSymbol);

    // 1. Immediate win
    const immediateWins = findImmediateWinningMoves(state, aiSymbol);
    if (immediateWins.length > 0) {
      return immediateWins[0];
    }

    // 2. Evaluate all candidate moves against opponent's immediate reply
    const safeMoves = [];
    const scoredMoves = [];
    const aiVanish = Engine.getNextToVanish(state, aiSymbol);

    for (let i = 0; i < valid.length; i++) {
      const move = valid[i];
      const sim = Engine.simulateMove(state, move);
      if (!sim.result.ok) continue;

      const nextState = sim.state;
      // Does opponent have an immediate win after we play `move`?
      const oppWinsAfter = nextState.status === 'playing'
        ? findImmediateWinningMoves(nextState, oppSymbol)
        : [];

      let score = POS_WEIGHTS[move];

      // Simple line evaluation after our move
      for (let l = 0; l < Engine.WIN_LINES.length; l++) {
        const line = Engine.WIN_LINES[l];
        let aiCount = 0;
        let oppCount = 0;
        for (let k = 0; k < 3; k++) {
          const cell = line[k];
          if (nextState.board[cell] === aiSymbol) aiCount++;
          else if (nextState.board[cell] === oppSymbol) oppCount++;
        }
        if (aiCount === 2 && oppCount === 0) score += 16;
        if (oppCount === 2 && aiCount === 0) score -= 18;
      }

      // Slight penalty if placing here removes a mark that was helping a 2-in-a-row
      if (aiVanish !== null) {
        for (let l = 0; l < Engine.WIN_LINES.length; l++) {
          const line = Engine.WIN_LINES[l];
          if (line.indexOf(aiVanish) !== -1 && line.indexOf(move) !== -1) {
            score -= 6;
          }
        }
      }

      // Avoid immediate repetition draws if other choices exist
      if (sim.result.isDraw) {
        score -= 10;
      }

      // Mild stochasticity so Mid is varied and non-perfect
      const jitter = (Math.random() * 6) - 3;
      const entry = {
        move: move,
        oppThreats: oppWinsAfter.length,
        score: score + jitter
      };
      scoredMoves.push(entry);
      if (oppWinsAfter.length === 0) {
        safeMoves.push(entry);
      }
    }

    // Prefer moves that leave opponent with 0 immediate wins (i.e. properly blocks).
    const pool = safeMoves.length > 0 ? safeMoves : scoredMoves;
    pool.sort(function (a, b) {
      if (a.oppThreats !== b.oppThreats) return a.oppThreats - b.oppThreats;
      return b.score - a.score;
    });

    return pool[0].move;
  }

  /**
   * Counts true live threats (empty cells where `player` can immediately win on their next turn,
   * properly accounting for their oldest mark vanishing if they already have 3 marks!).
   */
  function countLiveThreats(state, player) {
    const q = state.queues[player];
    const vanishCell = q.length >= Engine.MAX_MARKS_PER_PLAYER ? q[0] : -1;
    let threats = 0;

    for (let l = 0; l < Engine.WIN_LINES.length; l++) {
      const line = Engine.WIN_LINES[l];
      let playerMarks = 0;
      let emptyCount = 0;
      let hasVanishMark = false;

      for (let k = 0; k < 3; k++) {
        const idx = line[k];
        const v = state.board[idx];
        if (v === player) {
          playerMarks++;
          if (idx === vanishCell) hasVanishMark = true;
        } else if (v === null) {
          emptyCount++;
        }
      }

      // A player wins on the empty cell only if they have 2 marks in the line AND neither vanishes!
      if (playerMarks === 2 && emptyCount === 1 && !hasVanishMark) {
        threats++;
      }
    }
    return threats;
  }

  /**
   * Rich static evaluation function accounting for:
   * - Live 2-in-a-row threats vs fragile threats (where one mark will vanish next turn)
   * - Turn tempo (whose turn it is)
   * - Center & corner control weighted by mark age (persistence)
   * - Queue order / vanishing vulnerability
   * - Tactical forks (2+ live threats) in Insane mode
   */
  function evaluateState(state, aiSymbol, includeForkBonus) {
    const oppSymbol = Engine.otherPlayer(aiSymbol);
    const aiQ = state.queues[aiSymbol];
    const oppQ = state.queues[oppSymbol];
    const aiVanish = aiQ.length >= Engine.MAX_MARKS_PER_PLAYER ? aiQ[0] : -1;
    const oppVanish = oppQ.length >= Engine.MAX_MARKS_PER_PLAYER ? oppQ[0] : -1;

    let score = 0;

    // 1. Positional & persistence value based on mark age in queue
    // Index 0 in full queue vanishes next; index 2 is newest (stays longest).
    for (let i = 0; i < aiQ.length; i++) {
      const cell = aiQ[i];
      const ageFactor = aiQ.length === 3 ? (i === 0 ? 0.45 : i === 1 ? 0.85 : 1.15) : 1.0;
      score += POS_WEIGHTS[cell] * ageFactor;
    }
    for (let i = 0; i < oppQ.length; i++) {
      const cell = oppQ[i];
      const ageFactor = oppQ.length === 3 ? (i === 0 ? 0.45 : i === 1 ? 0.85 : 1.15) : 1.0;
      score -= POS_WEIGHTS[cell] * ageFactor;
    }

    // 2. Line potential & vanishing-aware threat analysis
    let aiLiveThreats = 0;
    let oppLiveThreats = 0;

    for (let l = 0; l < Engine.WIN_LINES.length; l++) {
      const line = Engine.WIN_LINES[l];
      let aiCount = 0;
      let oppCount = 0;
      let aiHasVanish = false;
      let oppHasVanish = false;

      for (let k = 0; k < 3; k++) {
        const idx = line[k];
        const mark = state.board[idx];
        if (mark === aiSymbol) {
          aiCount++;
          if (idx === aiVanish) aiHasVanish = true;
        } else if (mark === oppSymbol) {
          oppCount++;
          if (idx === oppVanish) oppHasVanish = true;
        }
      }

      if (aiCount > 0 && oppCount === 0) {
        if (aiCount === 2) {
          if (!aiHasVanish) {
            aiLiveThreats++;
            score += state.currentPlayer === aiSymbol ? 220 : 120;
          } else {
            // Fragile 2-in-a-row: oldest mark disappears on AI's next move!
            score += 22;
          }
        } else if (aiCount === 1) {
          score += aiHasVanish ? 6 : 16;
        }
      } else if (oppCount > 0 && aiCount === 0) {
        if (oppCount === 2) {
          if (!oppHasVanish) {
            oppLiveThreats++;
            score -= state.currentPlayer === oppSymbol ? 240 : 130;
          } else {
            score -= 22;
          }
        } else if (oppCount === 1) {
          score -= oppHasVanish ? 6 : 16;
        }
      }
    }

    // 3. Tactical trap / fork recognition
    if (includeForkBonus) {
      if (aiLiveThreats >= 2) {
        score += state.currentPlayer === aiSymbol ? 480 : 320;
      }
      if (oppLiveThreats >= 2) {
        score -= state.currentPlayer === oppSymbol ? 500 : 340;
      }
    }

    // 4. Slight repetition-avoidance bias when ahead, or draw-seeking when behind
    const currentKey = Engine.getStateKey(state.queues, state.currentPlayer);
    const repCount = (state.stateCounts && state.stateCounts[currentKey]) || 0;
    if (repCount >= 2) {
      if (score > 40) score -= 35;
      else if (score < -40) score += 25;
    }

    return score;
  }

  /**
   * Orders valid moves for stronger Alpha-Beta pruning:
   * TT/PV move -> immediate wins -> blocking cells -> killer moves -> positional preference.
   */
  function orderMoves(state, validMoves, ttBestMove, killerMove) {
    const player = state.currentPlayer;
    const opp = Engine.otherPlayer(player);
    const qPlayer = state.queues[player];
    const qOpp = state.queues[opp];
    const playerVanish = qPlayer.length >= Engine.MAX_MARKS_PER_PLAYER ? qPlayer[0] : -1;
    const oppVanish = qOpp.length >= Engine.MAX_MARKS_PER_PLAYER ? qOpp[0] : -1;

    // Precompute immediate win cells and immediate opponent threat cells
    const winMask = new Array(9).fill(false);
    const blockMask = new Array(9).fill(false);

    for (let l = 0; l < Engine.WIN_LINES.length; l++) {
      const line = Engine.WIN_LINES[l];
      let pCount = 0;
      let oCount = 0;
      let emptyIdx = -1;
      let pHasVanish = false;
      let oHasVanish = false;

      for (let k = 0; k < 3; k++) {
        const idx = line[k];
        const v = state.board[idx];
        if (v === player) {
          pCount++;
          if (idx === playerVanish) pHasVanish = true;
        } else if (v === opp) {
          oCount++;
          if (idx === oppVanish) oHasVanish = true;
        } else {
          emptyIdx = idx;
        }
      }

      if (emptyIdx !== -1) {
        if (pCount === 2 && oCount === 0 && !pHasVanish) winMask[emptyIdx] = true;
        if (oCount === 2 && pCount === 0 && !oHasVanish) blockMask[emptyIdx] = true;
      }
    }

    const scored = [];
    for (let i = 0; i < validMoves.length; i++) {
      const m = validMoves[i];
      let priority = POS_WEIGHTS[m];
      if (m === ttBestMove) priority += 10000;
      if (winMask[m]) priority += 5000;
      if (blockMask[m]) priority += 2000;
      if (m === killerMove) priority += 800;
      scored.push({ move: m, priority: priority });
    }

    scored.sort(function (a, b) {
      return b.priority - a.priority;
    });

    const out = new Array(scored.length);
    for (let i = 0; i < scored.length; i++) {
      out[i] = scored[i].move;
    }
    return out;
  }

  /**
   * Runs Negamax/Minimax with Alpha-Beta pruning, TT caching, and optional time budget.
   */
  function runAlphaBetaSearch(rootState, aiSymbol, options) {
    const maxDepth = options.maxDepth;
    const includeForkBonus = !!options.includeForkBonus;
    const deadline = options.deadline || Infinity;
    const tt = options.tt || new Map();
    const killers = options.killers || [];
    const TT_MAX_SIZE = 30000;

    let nodesVisited = 0;
    let aborted = false;

    function alphabeta(state, depth, ply, alpha, beta) {
      nodesVisited++;
      if ((nodesVisited & 255) === 0 && Date.now() >= deadline) {
        aborted = true;
        return 0;
      }

      const maximizing = state.currentPlayer === aiSymbol;
      const validMoves = Engine.getValidMoves(state.board);
      if (validMoves.length === 0) {
        return 0;
      }

      // TT lookup (include current state repetition count to avoid GHI draw aliasing)
      const baseKey = Engine.getStateKey(state.queues, state.currentPlayer);
      const curRep = (state.stateCounts && state.stateCounts[baseKey]) || 0;
      const ttKey = baseKey + '|' + (curRep >= 2 ? 'r2' : 'r0');
      const ttEntry = tt.get(ttKey);
      let ttBestMove = -1;

      if (ttEntry) {
        ttBestMove = ttEntry.bestMove;
        if (ttEntry.depth >= depth && curRep < 2) {
          // Adjust mate scores by ply so shortest-win / longest-loss remains accurate
          let cachedScore = ttEntry.score;
          if (cachedScore > WIN_SCORE - 1000) cachedScore -= ply;
          else if (cachedScore < -WIN_SCORE + 1000) cachedScore += ply;

          if (ttEntry.flag === TT_EXACT) return cachedScore;
          if (ttEntry.flag === TT_LOWER && cachedScore > alpha) alpha = cachedScore;
          else if (ttEntry.flag === TT_UPPER && cachedScore < beta) beta = cachedScore;
          if (alpha >= beta) return cachedScore;
        }
      }

      if (depth <= 0) {
        return evaluateState(state, aiSymbol, includeForkBonus);
      }

      const ordered = orderMoves(state, validMoves, ttBestMove, killers[ply]);
      const origAlpha = alpha;
      const origBeta = beta;
      let bestMove = ordered[0];
      let bestScore = maximizing ? -Infinity : Infinity;

      for (let i = 0; i < ordered.length; i++) {
        const move = ordered[i];
        const sim = Engine.simulateMove(state, move);
        const res = sim.result;
        let evalScore;

        if (res.winner === aiSymbol) {
          evalScore = WIN_SCORE - (ply + 1);
        } else if (res.winner === Engine.otherPlayer(aiSymbol)) {
          evalScore = -WIN_SCORE + (ply + 1);
        } else if (res.isDraw) {
          evalScore = 0;
        } else {
          evalScore = alphabeta(sim.state, depth - 1, ply + 1, alpha, beta);
        }

        if (aborted) return 0;

        if (maximizing) {
          if (evalScore > bestScore) {
            bestScore = evalScore;
            bestMove = move;
          }
          if (bestScore > alpha) alpha = bestScore;
          if (alpha >= beta) {
            killers[ply] = move;
            break;
          }
        } else {
          if (evalScore < bestScore) {
            bestScore = evalScore;
            bestMove = move;
          }
          if (bestScore < beta) beta = bestScore;
          if (alpha >= beta) {
            killers[ply] = move;
            break;
          }
        }
      }

      if (!aborted && curRep < 2) {
        let storeScore = bestScore;
        if (storeScore > WIN_SCORE - 1000) storeScore += ply;
        else if (storeScore < -WIN_SCORE + 1000) storeScore -= ply;

        let flag = TT_EXACT;
        if (bestScore <= origAlpha) flag = TT_UPPER;
        else if (bestScore >= origBeta) flag = TT_LOWER;

        if (tt.size >= TT_MAX_SIZE) {
          tt.clear();
        }
        tt.set(ttKey, {
          depth: depth,
          score: storeScore,
          flag: flag,
          bestMove: bestMove
        });
      }

      return bestScore;
    }

    // Root search so we always retain best move and score
    const rootValid = Engine.getValidMoves(rootState.board);
    if (rootValid.length === 0) return { move: -1, score: 0, aborted: false, nodes: 0 };

    const baseRootKey = Engine.getStateKey(rootState.queues, rootState.currentPlayer);
    const rootTt = tt.get(baseRootKey + '|r0') || tt.get(baseRootKey + '|r2');
    const orderedRoot = orderMoves(
      rootState,
      rootValid,
      options.pvMove !== undefined ? options.pvMove : (rootTt ? rootTt.bestMove : -1),
      killers[0]
    );

    let alpha = -Infinity;
    const beta = Infinity;
    let bestMove = orderedRoot[0];
    let bestScore = -Infinity;

    for (let i = 0; i < orderedRoot.length; i++) {
      const move = orderedRoot[i];
      const sim = Engine.simulateMove(rootState, move);
      const res = sim.result;
      let score;

      if (res.winner === aiSymbol) {
        score = WIN_SCORE - 1;
      } else if (res.winner === Engine.otherPlayer(aiSymbol)) {
        score = -WIN_SCORE + 1;
      } else if (res.isDraw) {
        score = 0;
      } else {
        score = alphabeta(sim.state, maxDepth - 1, 1, alpha, beta);
      }

      if (aborted) {
        return { move: bestMove, score: bestScore, aborted: true, nodes: nodesVisited };
      }

      if (score > bestScore) {
        bestScore = score;
        bestMove = move;
      }
      if (score > alpha) {
        alpha = score;
      }
    }

    return { move: bestMove, score: bestScore, aborted: false, nodes: nodesVisited };
  }

  /**
   * Level 3: Hard
   * Depth-limited Minimax with Alpha-Beta Pruning (depth 6), move ordering,
   * transposition caching, and vanishing-marks evaluation.
   */
  function chooseHardMove(state, aiSymbol) {
    const valid = Engine.getValidMoves(state.board);
    if (valid.length === 0) return -1;
    if (valid.length === 1) return valid[0];

    // Quick win check for responsiveness
    const immediateWins = findImmediateWinningMoves(state, aiSymbol);
    if (immediateWins.length > 0) return immediateWins[0];

    const tt = new Map();
    const res = runAlphaBetaSearch(state, aiSymbol, {
      maxDepth: 6,
      includeForkBonus: false,
      deadline: Date.now() + 260,
      tt: tt,
      killers: []
    });

    if (res.move !== -1 && state.board[res.move] === null) {
      return res.move;
    }
    return PREFERRED_ORDER.find(function (idx) { return state.board[idx] === null; });
  }

  /**
   * Level 4: Insane
   * Iterative deepening Minimax with Alpha-Beta Pruning, persistent search TT,
   * killer/PV move ordering, tactical trap/fork recognition, repetition awareness,
   * and responsive time budget (220ms) so UI never freezes.
   */
  function chooseInsaneMove(state, aiSymbol, customBudgetMs) {
    const valid = Engine.getValidMoves(state.board);
    if (valid.length === 0) return -1;
    if (valid.length === 1) return valid[0];

    // Immediate win in 1 move -> always optimal shortest win
    const immediateWins = findImmediateWinningMoves(state, aiSymbol);
    if (immediateWins.length > 0) return immediateWins[0];

    const budgetMs = typeof customBudgetMs === 'number' ? customBudgetMs : 220;
    const startTime = Date.now();
    const hardDeadline = startTime + budgetMs;

    const tt = new Map();
    const killers = [];
    let bestMove = valid[0];
    let bestScore = -Infinity;

    // Guarantee at least depth 4 completes (takes <5ms), then deepen up to depth 12 within budget.
    const maxTargetDepth = 12;
    for (let depth = 2; depth <= maxTargetDepth; depth++) {
      const deadline = depth <= 4 ? Infinity : hardDeadline;
      const res = runAlphaBetaSearch(state, aiSymbol, {
        maxDepth: depth,
        includeForkBonus: true,
        deadline: deadline,
        tt: tt,
        killers: killers,
        pvMove: bestMove
      });

      if (!res.aborted && res.move !== -1 && state.board[res.move] === null) {
        bestMove = res.move;
        bestScore = res.score;
      }

      if (res.aborted) break;
      // Stop deepening early if we already found a forced win
      if (bestScore >= WIN_SCORE - 20) break;
      if (depth >= 4 && Date.now() >= hardDeadline) break;
    }

    return bestMove;
  }

  /**
   * Main AI entry point. Strictly respects game state and assigned symbol.
   */
  function chooseMove(state, difficulty, aiSymbol, options) {
    if (!state || state.status !== 'playing') return -1;
    if (state.currentPlayer !== aiSymbol) return -1;

    switch (difficulty) {
      case 'easy':
        return chooseEasyMove(state);
      case 'mid':
        return chooseMidMove(state, aiSymbol);
      case 'hard':
        return chooseHardMove(state, aiSymbol);
      case 'insane':
        return chooseInsaneMove(state, aiSymbol, options && options.budgetMs);
      default:
        return chooseMidMove(state, aiSymbol);
    }
  }

  const AI = {
    DIFFICULTIES: ['easy', 'mid', 'hard', 'insane'],
    chooseMove: chooseMove,
    chooseEasyMove: chooseEasyMove,
    chooseMidMove: chooseMidMove,
    chooseHardMove: chooseHardMove,
    chooseInsaneMove: chooseInsaneMove,
    evaluateState: evaluateState,
    countLiveThreats: countLiveThreats,
    findImmediateWinningMoves: findImmediateWinningMoves
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = AI;
  }
  root.VanishingXO = root.VanishingXO || {};
  root.VanishingXO.AI = AI;
})(typeof window !== 'undefined' ? window : globalThis);
