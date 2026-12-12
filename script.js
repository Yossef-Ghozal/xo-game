/**
 * Vanishing Tic-Tac-Toe Main UI & Match Controller
 */
(function () {
  'use strict';

  const VX = window.VanishingXO;
  const Engine = VX.Engine;
  const AI = VX.AI;
  const Storage = VX.Storage;
  const I18n = VX.I18n;
  const AudioFX = VX.AudioFX;
  const CanvasExport = VX.CanvasExport;

  const storage = Storage.createStorageManager();
  const audio = AudioFX.createAudioController();

  let appData = storage.load();
  let t = I18n.getTranslator(appData.settings.language);

  const uiState = {
    activeView: 'dashboard',
    setupMode: 'pvc', // 'pvp' | 'pvc'
    pvpStarter: 'X',
    pvcHumanSymbol: 'X',
    pvcDifficulty: 'mid',
    pvcStarter: 'human', // 'human' | 'computer'
    selectedRounds: 3,
    customRounds: false,
    editingProfileId: null,
    expandedMatches: new Set(),
    lastFinishedMatch: null
  };

  let matchState = null;
  let aiTimeoutId = null;
  let confettiRafId = null;
  let vanishTimerId = null;

  // =========================================================================
  // DOM Helpers
  // =========================================================================
  function $(id) {
    return document.getElementById(id);
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function isReducedMotion() {
    if (appData.settings.reducedMotion) return true;
    if (typeof window !== 'undefined' && window.matchMedia) {
      return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }
    return false;
  }

  function showToast(message, variant) {
    const container = $('toastContainer');
    const toast = el('div', 'toast' + (variant ? ' is-' + variant : ''), message);
    container.appendChild(toast);
    setTimeout(function () {
      if (toast.parentNode) toast.parentNode.removeChild(toast);
    }, 3400);
  }

  function showConfirm(message) {
    return new Promise(function (resolve) {
      const modal = $('confirmModal');
      const msgEl = $('confirmModalMessage');
      const okBtn = $('confirmOkBtn');
      const cancelBtn = $('confirmCancelBtn');

      msgEl.textContent = message;
      modal.classList.remove('hidden');

      function cleanup(result) {
        modal.classList.add('hidden');
        okBtn.removeEventListener('click', onOk);
        cancelBtn.removeEventListener('click', onCancel);
        modal.removeEventListener('click', onBackdrop);
        resolve(result);
      }

      function onOk() { cleanup(true); }
      function onCancel() { cleanup(false); }
      function onBackdrop(e) {
        if (e.target === modal) cleanup(false);
      }

      okBtn.addEventListener('click', onOk);
      cancelBtn.addEventListener('click', onCancel);
      modal.addEventListener('click', onBackdrop);
    });
  }

  function formatDateTime(iso) {
    try {
      const locale = appData.settings.language === 'ar' ? 'ar-EG' : 'en-US';
      return new Intl.DateTimeFormat(locale, {
        dateStyle: 'medium',
        timeStyle: 'short'
      }).format(new Date(iso));
    } catch (e) {
      return iso ? iso.slice(0, 16).replace('T', ' ') : '';
    }
  }

  function getDifficultyDisplay(diff) {
    const map = I18n.getDifficultyMap(appData.settings.language);
    return map[diff] || diff;
  }

  function getComputerDisplayName(diff) {
    return t('computerWord') + ' (' + getDifficultyDisplay(diff) + ')';
  }

  // =========================================================================
  // Settings, Theme & i18n Application
  // =========================================================================
  function applySettings() {
    const s = appData.settings;
    t = I18n.getTranslator(s.language);

    document.documentElement.lang = s.language;
    document.documentElement.dir = s.language === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.setAttribute('data-theme', s.theme);
    document.documentElement.setAttribute('data-reduced-motion', s.reducedMotion ? 'true' : 'false');

    audio.setEnabled(s.soundEnabled);

    // Header quick toggles
    $('brandTitle').textContent = t('appTitle');
    $('brandSubtitle').textContent = t('appSubtitle');
    $('quickSoundIcon').textContent = s.soundEnabled ? '🔊' : '🔇';
    $('quickThemeIcon').textContent = s.theme === 'dark' ? '🌙' : '☀️';
    $('quickLangLabel').textContent = s.language === 'ar' ? 'EN' : 'AR';

    // Static i18n elements
    const nodes = document.querySelectorAll('[data-i18n]');
    for (let i = 0; i < nodes.length; i++) {
      const key = nodes[i].getAttribute('data-i18n');
      nodes[i].textContent = t(key);
    }

    const placeholders = document.querySelectorAll('[data-i18n-placeholder]');
    for (let i = 0; i < placeholders.length; i++) {
      const key = placeholders[i].getAttribute('data-i18n-placeholder');
      placeholders[i].setAttribute('placeholder', t(key));
    }

    // Custom rounds button text
    $('customRoundsBtn').textContent = s.language === 'ar' ? 'مخصص' : 'Custom';

    // Sync settings view active pills
    syncActiveButtons('[data-set-theme]', 'data-set-theme', s.theme);
    syncActiveButtons('[data-set-lang]', 'data-set-lang', s.language);
    syncActiveButtons('[data-set-sound]', 'data-set-sound', String(s.soundEnabled));
    syncActiveButtons('[data-set-motion]', 'data-set-motion', String(s.reducedMotion));

    // Re-render current dynamic view
    renderDashboard();
    if (uiState.activeView === 'setup') renderSetupView();
    if (uiState.activeView === 'game' && matchState) renderGameView();
    if (uiState.activeView === 'summary' && uiState.lastFinishedMatch) renderSummaryView(uiState.lastFinishedMatch);
    if (uiState.activeView === 'history') renderHistoryView();
    if (uiState.activeView === 'profiles') renderProfilesView();
  }

  function syncActiveButtons(selector, attr, value) {
    const btns = document.querySelectorAll(selector);
    for (let i = 0; i < btns.length; i++) {
      btns[i].classList.toggle('active', btns[i].getAttribute(attr) === String(value));
    }
  }

  function saveAndApplySettings() {
    storage.save(appData);
    applySettings();
  }

  // =========================================================================
  // Navigation
  // =========================================================================
  function cancelPendingAI() {
    if (aiTimeoutId !== null) {
      clearTimeout(aiTimeoutId);
      aiTimeoutId = null;
    }
    if (matchState) {
      matchState.turnToken += 1;
      matchState.isComputerThinking = false;
    }
  }

  function stopConfetti() {
    if (confettiRafId !== null) {
      cancelAnimationFrame(confettiRafId);
      confettiRafId = null;
    }
    const canvas = $('confettiCanvas');
    if (canvas) {
      const ctx = canvas.getContext('2d');
      if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  }

  function switchView(viewName) {
    if (uiState.activeView === 'game' && viewName !== 'game') {
      cancelPendingAI();
      stopConfetti();
    }
    uiState.activeView = viewName;

    const views = document.querySelectorAll('.view');
    for (let i = 0; i < views.length; i++) {
      views[i].classList.toggle('active', views[i].id === 'view-' + viewName);
    }

    const navTarget = (viewName === 'setup' || viewName === 'game' || viewName === 'summary') ? 'mode' : viewName;
    const navBtns = document.querySelectorAll('.nav-btn');
    for (let i = 0; i < navBtns.length; i++) {
      navBtns[i].classList.toggle('active', navBtns[i].getAttribute('data-view') === navTarget);
    }

    if (viewName === 'dashboard') renderDashboard();
    else if (viewName === 'setup') renderSetupView();
    else if (viewName === 'history') renderHistoryView();
    else if (viewName === 'profiles') renderProfilesView();
  }

  // =========================================================================
  // Mini Board Renderer (used in Summary & History)
  // =========================================================================
  function createMiniBoardElement(roundRecord) {
    const grid = el('div', 'mini-board');
    const winSet = new Set(roundRecord.winLine || []);
    for (let i = 0; i < 9; i++) {
      const mark = roundRecord.board[i];
      const cell = el('div', 'mini-cell' +
        (mark === 'X' ? ' is-x' : mark === 'O' ? ' is-o' : '') +
        (winSet.has(i) ? ' is-win' : ''),
        mark || '');
      grid.appendChild(cell);
    }
    return grid;
  }

  function buildCanvasPayloadForRound(matchRecord, roundRecord) {
    const diffMap = I18n.getDifficultyMap(appData.settings.language);
    const nameX = storage.resolvePlayerName(appData, matchRecord.players.X, diffMap);
    const nameO = storage.resolvePlayerName(appData, matchRecord.players.O, diffMap);

    let resultText;
    if (roundRecord.winnerSide === 'DRAW') {
      resultText = t('roundDrawTitle');
    } else if (matchRecord.mode === 'pvc') {
      const winPlayer = matchRecord.players[roundRecord.winnerSide];
      resultText = winPlayer.isComputer ? t('computerWonRound') : t('youWonRound');
    } else {
      const winnerName = roundRecord.winnerSide === 'X' ? nameX : nameO;
      resultText = t('playerWonRound', { name: winnerName });
    }

    return {
      theme: appData.settings.theme,
      language: appData.settings.language,
      title: t('canvasTitle'),
      modeLabel: matchRecord.mode === 'pvc' ? t('modePvCShort') : t('modePvPShort'),
      difficultyLabel: matchRecord.mode === 'pvc' && matchRecord.difficulty
        ? getDifficultyDisplay(matchRecord.difficulty)
        : null,
      roundLabel: t('roundLabel') + ' ' + roundRecord.roundNumber + ' / ' + matchRecord.totalRounds,
      dateTimeLabel: formatDateTime(roundRecord.completedAt || matchRecord.createdAt),
      playerXName: nameX,
      playerOName: nameO,
      winnerSide: roundRecord.winnerSide,
      winnerTag: t('winsUnit').toUpperCase(),
      board: roundRecord.board,
      winLine: roundRecord.winLine,
      resultText: resultText
    };
  }

  function triggerRoundBoardDownload(matchRecord, roundRecord) {
    const payload = buildCanvasPayloadForRound(matchRecord, roundRecord);
    const filename = 'vanishing-xo-round-' + roundRecord.roundNumber + '.png';
    const ok = CanvasExport.downloadBoardPNG(payload, filename);
    if (ok) {
      showToast(t('toastBoardDownloaded'), 'win');
    }
}

      // =========================================================================
  // Dashboard
  // =========================================================================
  function renderDashboard() {
    $('dashStatMatches').textContent = String(appData.matches.length);
    $('dashStatProfiles').textContent = String(appData.profiles.length);

    if (appData.matches.length > 0) {
      const latest = appData.matches[0];
      const diffMap = I18n.getDifficultyMap(appData.settings.language);
      if (latest.winnerSide === 'DRAW') {
        $('dashStatWinner').textContent = t('roundDrawTitle');
      } else {
        $('dashStatWinner').textContent = storage.resolvePlayerName(appData, latest.players[latest.winnerSide], diffMap);
      }
    } else {
      $('dashStatWinner').textContent = '—';
    }

    const recentBox = $('dashRecentMatches');
    recentBox.innerHTML = '';
    if (appData.matches.length === 0) {
      recentBox.appendChild(el('div', 'empty-state', t('noMatchesYet')));
      return;
    }

    const diffMap = I18n.getDifficultyMap(appData.settings.language);
    const slice = appData.matches.slice(0, 3);
    for (let i = 0; i < slice.length; i++) {
      const m = slice[i];
      const nameX = storage.resolvePlayerName(appData, m.players.X, diffMap);
      const nameO = storage.resolvePlayerName(appData, m.players.O, diffMap);
      const winnerLabel = m.winnerSide === 'DRAW'
        ? t('roundDrawTitle')
        : storage.resolvePlayerName(appData, m.players[m.winnerSide], diffMap);

      const row = el('div', 'history-card');
      const top = el('div', 'history-card-top');
      const meta = el('div', 'history-meta');
      meta.appendChild(el('div', 'history-matchup', nameX + ' (' + m.scores.X + ') vs ' + nameO + ' (' + m.scores.O + ')'));
      const sub = el('div', 'history-sub');
      sub.appendChild(el('span', '', formatDateTime(m.createdAt)));
      sub.appendChild(el('span', '', m.mode === 'pvc' ? t('modePvCShort') + ' • ' + getDifficultyDisplay(m.difficulty) : t('modePvPShort')));
      meta.appendChild(sub);

      const right = el('div', 'history-right');
      right.appendChild(el('span', 'badge badge-round', t('matchWinnerPrefix') + ' ' + winnerLabel));
      top.appendChild(meta);
      top.appendChild(right);
      row.appendChild(top);
      recentBox.appendChild(row);
    }
  }

  // =========================================================================
  // Setup View
  // =========================================================================
  function populateProfileSelect(selectEl) {
    const current = selectEl.value;
    selectEl.innerHTML = '';
    const optNew = document.createElement('option');
    optNew.value = '';
    optNew.textContent = t('newProfileOption');
    selectEl.appendChild(optNew);

    for (let i = 0; i < appData.profiles.length; i++) {
      const p = appData.profiles[i];
      const opt = document.createElement('option');
      opt.value = p.id;
      opt.textContent = p.name;
      selectEl.appendChild(opt);
    }
    if (current) selectEl.value = current;
  }

  function renderSetupView() {
    const isPvC = uiState.setupMode === 'pvc';
    $('setupTitle').textContent = isPvC ? t('setupPvCTitle') : t('setupPvPTitle');
    $('setupPvPFields').classList.toggle('hidden', isPvC);
    $('setupPvCFields').classList.toggle('hidden', !isPvC);

    populateProfileSelect($('pvpProfileX'));
    populateProfileSelect($('pvpProfileO'));
    populateProfileSelect($('pvcProfileSelect'));

    if (!$('pvpNameX').value.trim()) $('pvpNameX').value = t('defaultPlayerX');
    if (!$('pvpNameO').value.trim()) $('pvpNameO').value = t('defaultPlayerO');
    if (!$('pvcHumanName').value.trim()) $('pvcHumanName').value = t('defaultHumanName');

    syncActiveButtons('[data-pvp-starter]', 'data-pvp-starter', uiState.pvpStarter);
    syncActiveButtons('[data-human-symbol]', 'data-human-symbol', uiState.pvcHumanSymbol);
    syncActiveButtons('[data-difficulty]', 'data-difficulty', uiState.pvcDifficulty);
    syncActiveButtons('[data-pvc-starter]', 'data-pvc-starter', uiState.pvcStarter);

    const compSymbol = Engine.otherPlayer(uiState.pvcHumanSymbol);
    const pill = $('compAssignedSymbol');
    pill.textContent = compSymbol;
    pill.className = 'symbol-pill ' + (compSymbol === 'X' ? 'symbol-x' : 'symbol-o');

    if (uiState.customRounds) {
      syncActiveButtons('[data-rounds]', 'data-rounds', 'custom');
      $('customRoundsWrap').classList.remove('hidden');
    } else {
      syncActiveButtons('[data-rounds]', 'data-rounds', String(uiState.selectedRounds));
      $('customRoundsWrap').classList.add('hidden');
    }
  }

  function startMatchFromSetup() {
    let totalRounds = uiState.selectedRounds;
    if (uiState.customRounds) {
      const parsed = parseInt($('customRoundsInput').value, 10);
      totalRounds = (Number.isInteger(parsed) && parsed >= 1 && parsed <= 25) ? parsed : 3;
    }

    const mode = uiState.setupMode;
    let players;
    let difficulty = null;
    let initialStarter;
    let humanSymbol = null;

    if (mode === 'pvp') {
      const rawX = Storage.sanitizeName($('pvpNameX').value, t('defaultPlayerX'));
      const rawO = Storage.sanitizeName($('pvpNameO').value, t('defaultPlayerO'));
      const profX = storage.ensureProfile(appData, rawX, $('pvpProfileX').value || null);
      const profO = storage.ensureProfile(appData, rawO, $('pvpProfileO').value || null);
      storage.save(appData);

      players = {
        X: { id: profX.id, name: profX.name, isComputer: false, difficulty: null },
        O: { id: profO.id, name: profO.name, isComputer: false, difficulty: null }
      };
      initialStarter = uiState.pvpStarter;
    } else {
      difficulty = uiState.pvcDifficulty;
      humanSymbol = uiState.pvcHumanSymbol;
      const aiSymbol = Engine.otherPlayer(humanSymbol);
      const rawHuman = Storage.sanitizeName($('pvcHumanName').value, t('defaultHumanName'));
      const profHuman = storage.ensureProfile(appData, rawHuman, $('pvcProfileSelect').value || null);
      storage.save(appData);

      players = {};
      players[humanSymbol] = {
        id: profHuman.id,
        name: profHuman.name,
        isComputer: false,
        difficulty: null
      };
      players[aiSymbol] = {
        id: null,
        name: getComputerDisplayName(difficulty),
        isComputer: true,
        difficulty: difficulty
      };
      initialStarter = uiState.pvcStarter === 'human' ? humanSymbol : aiSymbol;
    }

    matchState = {
      id: Storage.generateId('match'),
      createdAt: new Date().toISOString(),
      mode: mode,
      difficulty: difficulty,
      humanSymbol: humanSymbol,
      aiSymbol: humanSymbol ? Engine.otherPlayer(humanSymbol) : null,
      totalRounds: totalRounds,
      currentRoundNumber: 1,
      initialStarter: initialStarter,
      players: players,
      scores: { X: 0, O: 0, draws: 0 },
      completedRounds: [],
      currentRoundCommitted: false,
      round: Engine.createRoundState(initialStarter),
      isComputerThinking: false,
      turnToken: 1
    };

    audio.playNewRound();
    switchView('game');
    renderGameView();
    maybeTriggerComputerTurn();
  }

   // =========================================================================
  // Gameplay & Animations
  // =========================================================================
  function createMarkSVG(symbol, animatePop) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 100 100');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('class', 'mark-svg ' + (symbol === 'X' ? 'mark-x' : 'mark-o') + (animatePop ? ' mark-pop' : ''));

    if (symbol === 'X') {
      const l1 = document.createElementNS(ns, 'line');
      l1.setAttribute('x1', '22'); l1.setAttribute('y1', '22');
      l1.setAttribute('x2', '78'); l1.setAttribute('y2', '78');
      l1.setAttribute('stroke', 'currentColor');
      l1.setAttribute('stroke-width', '13');
      l1.setAttribute('stroke-linecap', 'round');

      const l2 = document.createElementNS(ns, 'line');
      l2.setAttribute('x1', '78'); l2.setAttribute('y1', '22');
      l2.setAttribute('x2', '22'); l2.setAttribute('y2', '78');
      l2.setAttribute('stroke', 'currentColor');
      l2.setAttribute('stroke-width', '13');
      l2.setAttribute('stroke-linecap', 'round');

      svg.appendChild(l1);
      svg.appendChild(l2);
    } else {
      const circle = document.createElementNS(ns, 'circle');
      circle.setAttribute('cx', '50');
      circle.setAttribute('cy', '50');
      circle.setAttribute('r', '29');
      circle.setAttribute('fill', 'none');
      circle.setAttribute('stroke', 'currentColor');
      circle.setAttribute('stroke-width', '13');
      svg.appendChild(circle);
    }
    return svg;
  }

  function spawnVanishGhost(cellIndex, playerSymbol) {
    if (isReducedMotion()) return;
    const cellBtn = document.querySelector('.board-cell[data-cell="' + cellIndex + '"]');
    if (!cellBtn) return;
    const ghost = el('div', 'vanish-ghost');
    ghost.appendChild(createMarkSVG(playerSymbol, false));
    cellBtn.appendChild(ghost);
    if (vanishTimerId) clearTimeout(vanishTimerId);
    vanishTimerId = setTimeout(function () {
      if (ghost.parentNode) ghost.parentNode.removeChild(ghost);
    }, 380);
  }

  function drawWinLineOverlay(winLine) {
    const stroke = $('winLineStroke');
    if (!winLine || winLine.length !== 3) {
      stroke.classList.remove('animate-line');
      stroke.setAttribute('x1', '0'); stroke.setAttribute('y1', '0');
      stroke.setAttribute('x2', '0'); stroke.setAttribute('y2', '0');
      return;
    }

    function center(idx) {
      const col = idx % 3;
      const row = Math.floor(idx / 3);
      return { x: col * 100 + 50, y: row * 100 + 50 };
    }
    const p1 = center(winLine[0]);
    const p2 = center(winLine[2]);

    stroke.classList.remove('animate-line');
    stroke.setAttribute('x1', String(p1.x));
    stroke.setAttribute('y1', String(p1.y));
    stroke.setAttribute('x2', String(p2.x));
    stroke.setAttribute('y2', String(p2.y));
    // Force reflow so SVG stroke animation restarts cleanly
    void stroke.getBoundingClientRect();
    stroke.classList.add('animate-line');
  }

  function launchConfetti() {
    stopConfetti();
    if (isReducedMotion()) return;

    const canvas = $('confettiCanvas');
    const stage = canvas.parentElement;
    canvas.width = stage.clientWidth || 400;
    canvas.height = stage.clientHeight || 400;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const palette = ['#38bdf8', '#fb7185', '#34d399', '#fbbf24', '#a78bfa'];
    const particles = [];
    for (let i = 0; i < 65; i++) {
      particles.push({
        x: canvas.width / 2 + (Math.random() - 0.5) * 90,
        y: canvas.height * 0.35 + (Math.random() - 0.5) * 40,
        vx: (Math.random() - 0.5) * 7,
        vy: -Math.random() * 6 - 2,
        size: Math.random() * 6 + 4,
        color: palette[i % palette.length],
        rot: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 0.25,
        life: 1
      });
    }

    function step() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      let alive = false;
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (p.life <= 0) continue;
        alive = true;
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.18;
        p.rot += p.vr;
        p.life -= 0.014;

        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.65);
        ctx.restore();
      }
      if (alive) {
        confettiRafId = requestAnimationFrame(step);
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        confettiRafId = null;
      }
    }
    confettiRafId = requestAnimationFrame(step);
  }

  function renderGameView(newlyPlacedCell) {
    if (!matchState) return;
    const r = matchState.round;
    const isPvC = matchState.mode === 'pvc';
    const diffMap = I18n.getDifficultyMap(appData.settings.language);

    // Badges
    $('gameModeBadge').textContent = isPvC
      ? t('modePvCShort') + ' • ' + getDifficultyDisplay(matchState.difficulty)
      : t('modePvPShort');
    $('gameRoundBadge').textContent = t('roundLabel') + ' ' + matchState.currentRoundNumber + ' ' + t('ofLabel') + ' ' + matchState.totalRounds;

    // Scoreboard Cards: In PvC show Human on A and Computer on B; in PvP show X on A and O on B
    const sideA = isPvC ? matchState.humanSymbol : 'X';
    const sideB = Engine.otherPlayer(sideA);

    const nameA = storage.resolvePlayerName(appData, matchState.players[sideA], diffMap);
    const nameB = isPvC
      ? getComputerDisplayName(matchState.difficulty)
      : storage.resolvePlayerName(appData, matchState.players[sideB], diffMap);

    $('scoreSymbolA').textContent = sideA;
    $('scoreSymbolA').className = 'symbol-badge ' + (sideA === 'X' ? 'is-x' : 'is-o');
    $('scoreRoleA').textContent = isPvC ? t('humanLabel') : sideA;
    $('scoreNameA').textContent = nameA;
    $('scoreValA').textContent = String(matchState.scores[sideA]);

    $('scoreSymbolB').textContent = sideB;
    $('scoreSymbolB').className = 'symbol-badge ' + (sideB === 'X' ? 'is-x' : 'is-o');
    $('scoreRoleB').textContent = isPvC ? t('computerWord') : sideB;
    $('scoreNameB').textContent = nameB;
    $('scoreValB').textContent = String(matchState.scores[sideB]);

    $('scoreValDraws').textContent = String(matchState.scores.draws);

    const cardA = $('scoreCardA');
    const cardB = $('scoreCardB');
    cardA.className = 'score-card';
    cardB.className = 'score-card';

    if (r.status === 'playing') {
      if (r.currentPlayer === sideA) cardA.classList.add(sideA === 'X' ? 'active-turn-x' : 'active-turn-o');
      else cardB.classList.add(sideB === 'X' ? 'active-turn-x' : 'active-turn-o');
    } else if (r.winner === sideA) {
      cardA.classList.add('winner-glow');
    } else if (r.winner === sideB) {
      cardB.classList.add('winner-glow');
    }

    // Turn status pill
    const pill = $('turnStatusPill');
    const statusText = $('turnStatusText');
    pill.className = 'turn-status-pill';

    if (r.status === 'finished') {
      pill.classList.add('finished');
      statusText.textContent = t('roundFinished');
    } else if (isPvC) {
      if (matchState.isComputerThinking || r.currentPlayer === matchState.aiSymbol) {
        pill.classList.add('thinking');
        statusText.textContent = t('computerThinking');
      } else {
        statusText.textContent = t('yourTurn') + ' (' + matchState.humanSymbol + ')';
      }
    } else {
      const curName = r.currentPlayer === sideA ? nameA : nameB;
      statusText.textContent = curName + ' (' + r.currentPlayer + ') • ' + t('playerTurnSuffix');
    }

    // Board cells
    const nextVanish = r.status === 'playing' ? Engine.getNextToVanish(r, r.currentPlayer) : null;
    const winSet = new Set(r.winLine || []);
    const cells = document.querySelectorAll('#boardGrid .board-cell');
    const boardBlocked = r.status !== 'playing' || (isPvC && (matchState.isComputerThinking || r.currentPlayer === matchState.aiSymbol));

    for (let i = 0; i < 9; i++) {
      const cellBtn = cells[i];
      const mark = r.board[i];
      // Preserve any vanishing ghost node currently animating
      const existingGhost = cellBtn.querySelector('.vanish-ghost');
      cellBtn.innerHTML = '';
      if (existingGhost) cellBtn.appendChild(existingGhost);

      cellBtn.className = 'board-cell';
      if (mark) {
        cellBtn.classList.add('occupied');
        cellBtn.appendChild(createMarkSVG(mark, i === newlyPlacedCell));
      }
      if (i === nextVanish && mark === r.currentPlayer) {
        cellBtn.classList.add('next-to-vanish');
      }
      if (winSet.has(i)) {
        cellBtn.classList.add('win-cell');
      }
      cellBtn.disabled = boardBlocked || mark !== null;
    }

    drawWinLineOverlay(r.winLine);

    // Result Banner (Explicit Next Round Confirmation)
    const banner = $('roundResultBanner');
    if (r.status === 'finished') {
      banner.classList.remove('hidden');
      banner.classList.toggle('is-draw', r.winner === 'DRAW');

      if (r.winner === 'DRAW') {
        $('roundResultTitle').textContent = t('roundDrawTitle');
        $('roundResultSub').textContent = r.drawReason === 'repetition'
          ? t('drawRepetitionReason')
          : t('drawMaxMovesReason');
      } else {
        if (isPvC) {
          $('roundResultTitle').textContent = r.winner === matchState.humanSymbol
            ? t('youWonRound')
            : t('computerWonRound');
        } else {
          const winName = storage.resolvePlayerName(appData, matchState.players[r.winner], diffMap);
          $('roundResultTitle').textContent = t('playerWonRound', { name: winName });
        }
        $('roundResultSub').textContent = t('moveCountLabel') + ': ' + r.moveCount;
      }

      const isFinalRound = matchState.currentRoundNumber >= matchState.totalRounds;
      $('nextRoundBtn').textContent = isFinalRound ? t('finishMatchBtn') : t('nextRoundBtn');
    } else {
      banner.classList.add('hidden');
    }

    // Undo availability (never available after round ends)
    const undoAllowed = Engine.canUndo(r, matchState.mode, matchState.humanSymbol);
    $('undoBtn').disabled = !undoAllowed;
  }

  function commitCurrentRoundIfNeeded() {
    if (!matchState || matchState.currentRoundCommitted) return;
    const r = matchState.round;
    if (r.status !== 'finished') return;

    matchState.currentRoundCommitted = true;
    matchState.completedRounds.push({
      roundNumber: matchState.currentRoundNumber,
      startingPlayer: r.startingPlayer,
      winnerSide: r.winner,
      drawReason: r.drawReason,
      winLine: r.winLine ? r.winLine.slice() : null,
      moveCount: r.moveCount,
      completedAt: new Date().toISOString(),
      board: r.board.slice(),
      queues: { X: r.queues.X.slice(), O: r.queues.O.slice() }
    });
  }

  function handleRoundFinishedOutcome(res) {
    if (res.winner === 'X') matchState.scores.X += 1;
    else if (res.winner === 'O') matchState.scores.O += 1;
    else if (res.isDraw) matchState.scores.draws += 1;

    commitCurrentRoundIfNeeded();

    if (res.winner === 'X' || res.winner === 'O') {
      audio.playWin();
      launchConfetti();
    } else {
      audio.playDraw();
    }
  }

  function executeMoveAndRender(cellIndex, isComputerMove) {
    const r = matchState.round;
    const res = Engine.makeMove(r, cellIndex);
    if (!res.ok) return false;

    if (isComputerMove) audio.playComputerMove();
    else audio.playPlace(res.player);

    if (res.removedCell !== null) {
      audio.playVanish();
      spawnVanishGhost(res.removedCell, res.player);
    }

    if (r.status === 'finished') {
      handleRoundFinishedOutcome(res);
    }

    renderGameView(cellIndex);
    return true;
  }

  function maybeTriggerComputerTurn() {
    if (!matchState) return;
    if (matchState.mode !== 'pvc') return;
    const r = matchState.round;
    if (r.status !== 'playing') return;
    if (r.currentPlayer !== matchState.aiSymbol) return;

    cancelPendingAI();
    const myToken = matchState.turnToken;
    matchState.isComputerThinking = true;
    renderGameView();

    const delayMs = matchState.difficulty === 'insane' ? 320 : 480;
    aiTimeoutId = setTimeout(function () {
      aiTimeoutId = null;
      if (!matchState || myToken !== matchState.turnToken) return;
      if (matchState.round.status !== 'playing') return;
      if (matchState.round.currentPlayer !== matchState.aiSymbol) return;

      const aiMove = AI.chooseMove(matchState.round, matchState.difficulty, matchState.aiSymbol);
      matchState.isComputerThinking = false;

      if (aiMove === -1) {
        renderGameView();
        return;
      }
      executeMoveAndRender(aiMove, true);
    }, delayMs);
  }

  function handleBoardCellClick(cellIndex) {
    if (!matchState) return;
    const r = matchState.round;
    if (r.status !== 'playing') return;
    if (matchState.mode === 'pvc') {
      if (matchState.isComputerThinking || r.currentPlayer !== matchState.humanSymbol) {
        return;
      }
    }

    const ok = executeMoveAndRender(cellIndex, false);
    if (ok && matchState.round.status === 'playing') {
      maybeTriggerComputerTurn();
    }
  }

  function handleUndoClick() {
    if (!matchState) return;
    const r = matchState.round;
    if (r.status !== 'playing') return;

    // Cancel any delayed computer move safely before mutating state
    cancelPendingAI();

    const res = Engine.undoMove(r, matchState.mode, matchState.humanSymbol);
    if (res.ok) {
      renderGameView();
    }
  }

  function handleRestartRoundClick() {
    if (!matchState) return;
    if (matchState.round.status === 'finished') return; // Once finished, user confirms Next Round / Finish Match
    cancelPendingAI();
    stopConfetti();
    matchState.round = Engine.createRoundState(matchState.round.startingPlayer);
    audio.playNewRound();
    renderGameView();
    maybeTriggerComputerTurn();
  }

  function handleNextOrFinishRound() {
    if (!matchState) return;
    if (matchState.round.status !== 'finished') return;
    commitCurrentRoundIfNeeded();
    stopConfetti();

    if (matchState.currentRoundNumber < matchState.totalRounds) {
      matchState.currentRoundNumber += 1;
      matchState.currentRoundCommitted = false;
      const nextStarter = matchState.currentRoundNumber % 2 === 1
        ? matchState.initialStarter
        : Engine.otherPlayer(matchState.initialStarter);
      matchState.round = Engine.createRoundState(nextStarter);
      audio.playNewRound();
      renderGameView();
      maybeTriggerComputerTurn();
    } else {
      finalizeMatchAndShowSummary();
    }
  }

  function finalizeMatchAndShowSummary() {
    const scores = matchState.scores;
    let winnerSide = 'DRAW';
    if (scores.X > scores.O) winnerSide = 'X';
    else if (scores.O > scores.X) winnerSide = 'O';

    const diffMap = I18n.getDifficultyMap(appData.settings.language);
    const winnerName = winnerSide === 'DRAW'
      ? t('roundDrawTitle')
      : storage.resolvePlayerName(appData, matchState.players[winnerSide], diffMap);

    const savedMatch = storage.recordCompletedMatch(appData, {
      id: matchState.id,
      createdAt: matchState.createdAt,
      mode: matchState.mode,
      difficulty: matchState.difficulty,
      totalRounds: matchState.totalRounds,
      players: matchState.players,
      scores: matchState.scores,
      winnerSide: winnerSide,
      winnerName: winnerName,
      rounds: matchState.completedRounds
    });
    storage.save(appData);

    uiState.lastFinishedMatch = savedMatch;
    matchState = null;
    switchView('summary');
    renderSummaryView(savedMatch);
  }

   // =========================================================================
  // Match Summary View
  // =========================================================================
  function renderSummaryView(matchRecord) {
    if (!matchRecord) return;
    const diffMap = I18n.getDifficultyMap(appData.settings.language);
    const nameX = storage.resolvePlayerName(appData, matchRecord.players.X, diffMap);
    const nameO = storage.resolvePlayerName(appData, matchRecord.players.O, diffMap);

    if (matchRecord.winnerSide === 'DRAW') {
      $('summaryWinnerHeadline').textContent = t('matchDrawLabel');
    } else if (matchRecord.mode === 'pvc') {
      const winnerObj = matchRecord.players[matchRecord.winnerSide];
      $('summaryWinnerHeadline').textContent = winnerObj.isComputer
        ? t('matchWonByComputer', { name: getComputerDisplayName(matchRecord.difficulty) })
        : t('matchWonByYou');
    } else {
      const winnerName = matchRecord.winnerSide === 'X' ? nameX : nameO;
      $('summaryWinnerHeadline').textContent = t('matchWonByPlayer', { name: winnerName });
    }

    $('summarySubtitle').textContent = (matchRecord.mode === 'pvc'
      ? t('modePvCShort') + ' • ' + getDifficultyDisplay(matchRecord.difficulty)
      : t('modePvPShort')) + ' • ' + formatDateTime(matchRecord.createdAt);

    $('summaryScoreline').textContent = nameX + ' ' + matchRecord.scores.X + ' — ' + matchRecord.scores.O + ' ' + nameO +
      (matchRecord.scores.draws > 0 ? ' (' + t('drawsLabel') + ': ' + matchRecord.scores.draws + ')' : '');

    const list = $('summaryRoundsList');
    list.innerHTML = '';
    for (let i = 0; i < matchRecord.rounds.length; i++) {
      const rd = matchRecord.rounds[i];
      const card = el('div', 'round-snap-card');
      const head = el('div', 'round-snap-head');
      head.appendChild(el('span', '', t('roundLabel') + ' ' + rd.roundNumber));

      let rdRes;
      if (rd.winnerSide === 'DRAW') rdRes = t('roundDrawTitle');
      else if (matchRecord.mode === 'pvc') {
        rdRes = matchRecord.players[rd.winnerSide].isComputer ? t('computerWord') : t('humanLabel');
      } else {
        rdRes = rd.winnerSide === 'X' ? nameX : nameO;
      }
      head.appendChild(el('span', 'badge', rdRes));
      card.appendChild(head);
      card.appendChild(createMiniBoardElement(rd));

      const dlBtn = el('button', 'btn btn-secondary btn-sm btn-block', t('downloadBoardBtn'));
      dlBtn.type = 'button';
      dlBtn.addEventListener('click', (function (m, rItem) {
        return function () { triggerRoundBoardDownload(m, rItem); };
      })(matchRecord, rd));
      card.appendChild(dlBtn);
      list.appendChild(card);
    }
  }

  // =========================================================================
  // History View
  // =========================================================================
  function renderHistoryView() {
    const playerFilter = $('historyFilterPlayer');
    const prevPlayer = playerFilter.value || 'all';
    playerFilter.innerHTML = '';
    const allOpt = document.createElement('option');
    allOpt.value = 'all';
    allOpt.textContent = t('filterPlayerAll');
    playerFilter.appendChild(allOpt);
    for (let i = 0; i < appData.profiles.length; i++) {
      const p = appData.profiles[i];
      const opt = document.createElement('option');
      opt.value = p.id;
      opt.textContent = p.name;
      playerFilter.appendChild(opt);
    }
    playerFilter.value = prevPlayer;

    const query = ($('historySearch').value || '').trim().toLowerCase();
    const modeFilter = $('historyFilterMode').value;
    const diffFilter = $('historyFilterDiff').value;
    const selectedPlayerId = playerFilter.value;

    const diffMap = I18n.getDifficultyMap(appData.settings.language);
    const filtered = appData.matches.filter(function (m) {
      if (modeFilter !== 'all' && m.mode !== modeFilter) return false;
      if (diffFilter !== 'all') {
        if (m.mode !== 'pvc' || m.difficulty !== diffFilter) return false;
      }
      if (selectedPlayerId !== 'all') {
        if (m.players.X.id !== selectedPlayerId && m.players.O.id !== selectedPlayerId) return false;
      }
      if (query) {
        const nameX = storage.resolvePlayerName(appData, m.players.X, diffMap).toLowerCase();
        const nameO = storage.resolvePlayerName(appData, m.players.O, diffMap).toLowerCase();
        const snapX = (m.players.X.name || '').toLowerCase();
        const snapO = (m.players.O.name || '').toLowerCase();
        const winText = (m.winnerName || '').toLowerCase();
        if (!nameX.includes(query) && !nameO.includes(query) && !snapX.includes(query) && !snapO.includes(query) && !winText.includes(query)) {
          return false;
        }
      }
      return true;
    });

    const list = $('historyList');
    list.innerHTML = '';

    if (filtered.length === 0) {
      list.appendChild(el('div', 'empty-state', t('noHistoryMatches')));
      return;
    }

    for (let i = 0; i < filtered.length; i++) {
      const m = filtered[i];
      const nameX = storage.resolvePlayerName(appData, m.players.X, diffMap);
      const nameO = storage.resolvePlayerName(appData, m.players.O, diffMap);
      const winnerLabel = m.winnerSide === 'DRAW'
        ? t('roundDrawTitle')
        : storage.resolvePlayerName(appData, m.players[m.winnerSide], diffMap);

      const card = el('article', 'history-card');
      const top = el('div', 'history-card-top');
      const meta = el('div', 'history-meta');
      meta.appendChild(el('div', 'history-matchup', nameX + ' (X) vs ' + nameO + ' (O)'));

      const sub = el('div', 'history-sub');
      sub.appendChild(el('span', '', formatDateTime(m.createdAt)));
      sub.appendChild(el('span', '', m.mode === 'pvc' ? t('modePvCShort') + ' • ' + getDifficultyDisplay(m.difficulty) : t('modePvPShort')));
      sub.appendChild(el('span', '', m.totalRounds + ' ' + t('roundsUnit')));
      sub.appendChild(el('span', '', t('scoreLabel') + ' ' + m.scores.X + '–' + m.scores.O + (m.scores.draws ? ' (' + m.scores.draws + ')' : '')));
      meta.appendChild(sub);

      const right = el('div', 'history-right');
      right.appendChild(el('span', 'badge badge-round', t('matchWinnerPrefix') + ' ' + winnerLabel));

      const isExpanded = uiState.expandedMatches.has(m.id);
      const toggleBtn = el('button', 'btn btn-secondary btn-sm', isExpanded ? t('hideRoundsBtn') : t('viewRoundsBtn'));
      toggleBtn.type = 'button';
      toggleBtn.addEventListener('click', (function (matchId) {
        return function () {
          if (uiState.expandedMatches.has(matchId)) uiState.expandedMatches.delete(matchId);
          else uiState.expandedMatches.add(matchId);
          renderHistoryView();
        };
      })(m.id));
      right.appendChild(toggleBtn);

      top.appendChild(meta);
      top.appendChild(right);
      card.appendChild(top);

      if (isExpanded) {
        const drawer = el('div', 'history-rounds-drawer');
        const grid = el('div', 'rounds-snapshot-grid');
        for (let rIdx = 0; rIdx < m.rounds.length; rIdx++) {
          const rd = m.rounds[rIdx];
          const rCard = el('div', 'round-snap-card');
          const rHead = el('div', 'round-snap-head');
          rHead.appendChild(el('span', '', t('roundLabel') + ' ' + rd.roundNumber));
          const rdWinner = rd.winnerSide === 'DRAW'
            ? t('roundDrawTitle')
            : storage.resolvePlayerName(appData, m.players[rd.winnerSide], diffMap);
          rHead.appendChild(el('span', 'badge', rdWinner));
          rCard.appendChild(rHead);
          rCard.appendChild(createMiniBoardElement(rd));

          const dlBtn = el('button', 'btn btn-secondary btn-sm btn-block', t('downloadBoardBtn'));
          dlBtn.type = 'button';
          dlBtn.addEventListener('click', (function (matchObj, roundObj) {
            return function () { triggerRoundBoardDownload(matchObj, roundObj); };
          })(m, rd));
          rCard.appendChild(dlBtn);
          grid.appendChild(rCard);
        }
        drawer.appendChild(grid);
        card.appendChild(drawer);
      }

      list.appendChild(card);
    }
  }

  // =========================================================================
  // Profiles View
  // =========================================================================
  function renderProfilesView() {
    const list = $('profilesList');
    list.innerHTML = '';

    if (appData.profiles.length === 0) {
      list.appendChild(el('div', 'empty-state', t('noProfilesYet')));
      return;
    }

    for (let i = 0; i < appData.profiles.length; i++) {
      const prof = appData.profiles[i];
      const card = el('article', 'profile-card');

      if (uiState.editingProfileId === prof.id) {
        const editRow = el('div', 'profile-rename-row');
        const input = document.createElement('input');
        input.type = 'text';
        input.maxLength = 32;
        input.value = prof.name;

        const saveBtn = el('button', 'btn btn-primary btn-sm', t('saveBtn'));
        saveBtn.type = 'button';
        saveBtn.addEventListener('click', (function (pId, inp) {
          return function () {
            const res = storage.renameProfile(appData, pId, inp.value);
            if (!res.ok) {
              showToast(t('toastInvalidName'), 'warn');
              return;
            }
            storage.save(appData);
            uiState.editingProfileId = null;
            showToast(t('toastProfileRenamed'), 'win');
            renderProfilesView();
          };
        })(prof.id, input));

        const cancelBtn = el('button', 'btn btn-ghost btn-sm', t('cancelBtn'));
        cancelBtn.type = 'button';
        cancelBtn.addEventListener('click', function () {
          uiState.editingProfileId = null;
          renderProfilesView();
        });

        editRow.appendChild(input);
        editRow.appendChild(saveBtn);
        editRow.appendChild(cancelBtn);
        card.appendChild(editRow);
      } else {
        const head = el('div', 'profile-card-head');
        head.appendChild(el('h3', '', prof.name));
        const renameBtn = el('button', 'btn btn-ghost btn-sm', t('renameBtn'));
        renameBtn.type = 'button';
        renameBtn.addEventListener('click', (function (pId) {
          return function () {
            uiState.editingProfileId = pId;
            renderProfilesView();
          };
        })(prof.id));
        head.appendChild(renameBtn);
        card.appendChild(head);
      }

      const statsGrid = el('div', 'profile-stats-grid');
      const items = [
        [t('statMatchesPlayed'), prof.stats.matchesPlayed],
        [t('statMatchesWon'), prof.stats.matchesWon],
        [t('statMatchesLost'), prof.stats.matchesLost],
        [t('statMatchesDrawn'), prof.stats.matchesDrawn],
        [t('statRoundsWon'), prof.stats.roundsWon + '/' + prof.stats.roundsPlayed],
        [t('statWinRate'), storage.getWinRate(prof) + '%']
      ];
      for (let k = 0; k < items.length; k++) {
        const box = el('div', 'p-stat');
        box.appendChild(el('span', '', items[k][0]));
        box.appendChild(el('strong', '', items[k][1]));
        statsGrid.appendChild(box);
      }
      card.appendChild(statsGrid);

      // Separate computer difficulty breakdown
      card.appendChild(el('div', 'sub-label', t('vsComputerBreakdown')));
      const vsTable = el('div', 'vs-comp-table');
      const diffs = ['easy', 'mid', 'hard', 'insane'];
      for (let dIdx = 0; dIdx < diffs.length; dIdx++) {
        const dKey = diffs[dIdx];
        const vs = prof.stats.vsComputer[dKey];
        const pill = el('div', 'vs-comp-pill');
        pill.appendChild(el('span', '', getDifficultyDisplay(dKey)));
        pill.appendChild(el('strong', '', vs.matchesWon + 'W / ' + vs.matchesPlayed));
        vsTable.appendChild(pill);
      }
      card.appendChild(vsTable);

      list.appendChild(card);
    }
  }

 // =========================================================================
  // JSON Export / Import
  // =========================================================================
  function triggerJsonExport() {
    const jsonStr = storage.exportJSON(appData);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'vanishing-xo-backup-' + new Date().toISOString().slice(0, 10) + '.json';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    showToast(t('toastExportSuccess'), 'win');
  }

  function handleJsonImportFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function () {
      const res = storage.importJSON(String(reader.result || ''));
      if (!res.ok) {
        showToast(t('toastImportInvalid'), 'warn');
        return;
      }
      appData = res.data;
      storage.save(appData);
      applySettings();
      showToast(t('toastImportSuccess'), 'win');
    };
    reader.readAsText(file);
  }

  // =========================================================================
  // Event Wiring
  // =========================================================================
  function bindEvents() {
    // Top navigation
    $('brandBtn').addEventListener('click', function () { switchView('dashboard'); });
    const navBtns = document.querySelectorAll('.nav-btn');
    for (let i = 0; i < navBtns.length; i++) {
      navBtns[i].addEventListener('click', function () {
        switchView(this.getAttribute('data-view'));
      });
    }

    // Header quick toggles
    $('quickSoundBtn').addEventListener('click', function () {
      appData.settings.soundEnabled = !appData.settings.soundEnabled;
      saveAndApplySettings();
    });
    $('quickThemeBtn').addEventListener('click', function () {
      appData.settings.theme = appData.settings.theme === 'dark' ? 'light' : 'dark';
      saveAndApplySettings();
    });
    $('quickLangBtn').addEventListener('click', function () {
      appData.settings.language = appData.settings.language === 'ar' ? 'en' : 'ar';
      saveAndApplySettings();
    });

    // Dashboard shortcuts
    $('dashPlayPvP').addEventListener('click', function () {
      uiState.setupMode = 'pvp';
      switchView('setup');
    });
    $('dashPlayPvC').addEventListener('click', function () {
      uiState.setupMode = 'pvc';
      switchView('setup');
    });
    $('dashViewHistoryBtn').addEventListener('click', function () {
      switchView('history');
    });

    // Mode Selection
    $('selectPvPBtn').addEventListener('click', function () {
      uiState.setupMode = 'pvp';
      switchView('setup');
    });
    $('selectPvCBtn').addEventListener('click', function () {
      uiState.setupMode = 'pvc';
      switchView('setup');
    });

    // Setup Form Controls
    $('setupBackBtn').addEventListener('click', function () { switchView('mode'); });

    $('pvpProfileX').addEventListener('change', function () {
      const p = appData.profiles.find(function (item) { return item.id === this.value; }, this);
      if (p) $('pvpNameX').value = p.name;
    });
    $('pvpProfileO').addEventListener('change', function () {
      const p = appData.profiles.find(function (item) { return item.id === this.value; }, this);
      if (p) $('pvpNameO').value = p.name;
    });
    $('pvcProfileSelect').addEventListener('change', function () {
      const p = appData.profiles.find(function (item) { return item.id === this.value; }, this);
      if (p) $('pvcHumanName').value = p.name;
    });

    const pvpStarters = document.querySelectorAll('[data-pvp-starter]');
    for (let i = 0; i < pvpStarters.length; i++) {
      pvpStarters[i].addEventListener('click', function () {
        uiState.pvpStarter = this.getAttribute('data-pvp-starter');
        syncActiveButtons('[data-pvp-starter]', 'data-pvp-starter', uiState.pvpStarter);
      });
    }

    const humanSymBtns = document.querySelectorAll('[data-human-symbol]');
    for (let i = 0; i < humanSymBtns.length; i++) {
      humanSymBtns[i].addEventListener('click', function () {
        uiState.pvcHumanSymbol = this.getAttribute('data-human-symbol');
        renderSetupView();
      });
    }

    const diffCards = document.querySelectorAll('[data-difficulty]');
    for (let i = 0; i < diffCards.length; i++) {
      diffCards[i].addEventListener('click', function () {
        uiState.pvcDifficulty = this.getAttribute('data-difficulty');
        syncActiveButtons('[data-difficulty]', 'data-difficulty', uiState.pvcDifficulty);
      });
    }

    const pvcStarters = document.querySelectorAll('[data-pvc-starter]');
    for (let i = 0; i < pvcStarters.length; i++) {
      pvcStarters[i].addEventListener('click', function () {
        uiState.pvcStarter = this.getAttribute('data-pvc-starter');
        syncActiveButtons('[data-pvc-starter]', 'data-pvc-starter', uiState.pvcStarter);
      });
    }

    const roundBtns = document.querySelectorAll('[data-rounds]');
    for (let i = 0; i < roundBtns.length; i++) {
      roundBtns[i].addEventListener('click', function () {
        const val = this.getAttribute('data-rounds');
        if (val === 'custom') {
          uiState.customRounds = true;
        } else {
          uiState.customRounds = false;
          uiState.selectedRounds = parseInt(val, 10);
        }
        renderSetupView();
      });
    }

    $('setupForm').addEventListener('submit', function (e) {
      e.preventDefault();
      startMatchFromSetup();
    });

    // Gameplay Controls
    const cells = document.querySelectorAll('#boardGrid .board-cell');
    for (let i = 0; i < cells.length; i++) {
      cells[i].addEventListener('click', function () {
        const idx = parseInt(this.getAttribute('data-cell'), 10);
        handleBoardCellClick(idx);
      });
    }

    $('toggleInGameRulesBtn').addEventListener('click', function () {
      const drawer = $('inGameRulesDrawer');
      const isHidden = drawer.classList.toggle('hidden');
      this.setAttribute('aria-expanded', String(!isHidden));
    });

    $('undoBtn').addEventListener('click', handleUndoClick);
    $('restartRoundBtn').addEventListener('click', handleRestartRoundClick);
    $('quitMatchBtn').addEventListener('click', function () {
      showConfirm(t('confirmQuitMatch')).then(function (yes) {
        if (!yes) return;
        cancelPendingAI();
        stopConfetti();
        matchState = null;
        switchView('mode');
      });
    });

    $('downloadBoardBtn').addEventListener('click', function () {
      if (!matchState || matchState.completedRounds.length === 0) return;
      const latestRound = matchState.completedRounds[matchState.completedRounds.length - 1];
      triggerRoundBoardDownload(matchState, latestRound);
    });

    $('nextRoundBtn').addEventListener('click', handleNextOrFinishRound);

    // Summary View
    $('summaryPlayAgainBtn').addEventListener('click', function () {
      if (uiState.lastFinishedMatch) {
        uiState.setupMode = uiState.lastFinishedMatch.mode;
      }
      switchView('setup');
    });
    $('summaryChangeModeBtn').addEventListener('click', function () { switchView('mode'); });
    $('summaryGoHistoryBtn').addEventListener('click', function () { switchView('history'); });

    // History View
    $('historySearch').addEventListener('input', renderHistoryView);
    $('historyFilterPlayer').addEventListener('change', renderHistoryView);
    $('historyFilterMode').addEventListener('change', renderHistoryView);
    $('historyFilterDiff').addEventListener('change', renderHistoryView);

    $('exportJsonBtn').addEventListener('click', triggerJsonExport);
    $('importJsonBtn').addEventListener('click', function () { $('importJsonFile').click(); });
    $('importJsonFile').addEventListener('change', function () {
      if (this.files && this.files[0]) {
        handleJsonImportFile(this.files[0]);
        this.value = '';
      }
    });
    $('clearHistoryBtn').addEventListener('click', function () {
      showConfirm(t('confirmClearHistory')).then(function (yes) {
        if (!yes) return;
        appData.matches = [];
        uiState.expandedMatches.clear();
        storage.save(appData);
        renderHistoryView();
        renderDashboard();
      });
    });

    // Profiles View
    $('addProfileForm').addEventListener('submit', function (e) {
      e.preventDefault();
      const raw = $('newProfileNameInput').value.trim();
      if (!raw) {
        showToast(t('toastInvalidName'), 'warn');
        return;
      }
      storage.ensureProfile(appData, raw);
      storage.save(appData);
      $('newProfileNameInput').value = '';
      showToast(t('toastProfileAdded'), 'win');
      renderProfilesView();
    });

    // Settings View
    const themeBtns = document.querySelectorAll('[data-set-theme]');
    for (let i = 0; i < themeBtns.length; i++) {
      themeBtns[i].addEventListener('click', function () {
        appData.settings.theme = this.getAttribute('data-set-theme');
        saveAndApplySettings();
      });
    }
    const langBtns = document.querySelectorAll('[data-set-lang]');
    for (let i = 0; i < langBtns.length; i++) {
      langBtns[i].addEventListener('click', function () {
        appData.settings.language = this.getAttribute('data-set-lang');
        saveAndApplySettings();
      });
    }
    const soundBtns = document.querySelectorAll('[data-set-sound]');
    for (let i = 0; i < soundBtns.length; i++) {
      soundBtns[i].addEventListener('click', function () {
        appData.settings.soundEnabled = this.getAttribute('data-set-sound') === 'true';
        saveAndApplySettings();
      });
    }
    const motionBtns = document.querySelectorAll('[data-set-motion]');
    for (let i = 0; i < motionBtns.length; i++) {
      motionBtns[i].addEventListener('click', function () {
        appData.settings.reducedMotion = this.getAttribute('data-set-motion') === 'true';
        saveAndApplySettings();
      });
    }

    $('settingsExportBtn').addEventListener('click', triggerJsonExport);
    $('settingsImportBtn').addEventListener('click', function () { $('importJsonFile').click(); });
    $('resetAllDataBtn').addEventListener('click', function () {
      showConfirm(t('confirmResetAll')).then(function (yes) {
        if (!yes) return;
        appData = Storage.createDefaultData();
        uiState.expandedMatches.clear();
        storage.save(appData);
        applySettings();
      });
    });
  }

  // =========================================================================
  // Initialization
  // =========================================================================
  bindEvents();
  applySettings();

  if (storage.wasCorruptedRecovered()) {
    storage.save(appData);
    storage.clearCorruptionFlag();
    showToast(t('toastCorruptedRecovered'), 'warn');
  }

})();