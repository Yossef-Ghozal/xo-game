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

    

})();