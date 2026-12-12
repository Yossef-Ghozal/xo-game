/**
 * Vanishing Tic-Tac-Toe Storage & Profile Manager
 * Versioned localStorage persistence with safe corruption recovery,
 * stable player profile IDs, match/round snapshots, and validated JSON export/import.
 */
(function (root) {
  'use strict';

  const STORAGE_KEY = 'vanishing_xo_data_v1';
  const SCHEMA_VERSION = 1;
  const VALID_DIFFICULTIES = ['easy', 'mid', 'hard', 'insane'];

  function createEmptyVsComputerStats() {
    return {
      easy: { matchesPlayed: 0, matchesWon: 0, matchesLost: 0, matchesDrawn: 0 },
      mid: { matchesPlayed: 0, matchesWon: 0, matchesLost: 0, matchesDrawn: 0 },
      hard: { matchesPlayed: 0, matchesWon: 0, matchesLost: 0, matchesDrawn: 0 },
      insane: { matchesPlayed: 0, matchesWon: 0, matchesLost: 0, matchesDrawn: 0 }
    };
  }

  function createDefaultSettings() {
    return {
      theme: 'dark',
      language: 'ar',
      soundEnabled: true,
      reducedMotion: false
    };
  }

  function createDefaultData() {
    return {
      version: SCHEMA_VERSION,
      settings: createDefaultSettings(),
      profiles: [],
      matches: []
    };
  }

  function generateId(prefix) {
    const rand = Math.random().toString(36).slice(2, 8);
    return prefix + '_' + Date.now().toString(36) + '_' + rand;
  }

  function sanitizeName(name, fallback) {
    if (typeof name !== 'string') return fallback || 'Player';
    const trimmed = name.trim().replace(/\s+/g, ' ').slice(0, 32);
    return trimmed.length > 0 ? trimmed : (fallback || 'Player');
  }

  function sanitizeSettings(raw) {
    const def = createDefaultSettings();
    if (!raw || typeof raw !== 'object') return def;
    return {
      theme: raw.theme === 'light' ? 'light' : 'dark',
      language: raw.language === 'en' ? 'en' : 'ar',
      soundEnabled: typeof raw.soundEnabled === 'boolean' ? raw.soundEnabled : def.soundEnabled,
      reducedMotion: typeof raw.reducedMotion === 'boolean' ? raw.reducedMotion : def.reducedMotion
    };
  }

  function toNonNegInt(val) {
    return (typeof val === 'number' && Number.isFinite(val) && val >= 0) ? Math.floor(val) : 0;
  }

  function sanitizeProfile(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : generateId('prof');
    const name = sanitizeName(raw.name, 'Player');
    const rawStats = raw.stats && typeof raw.stats === 'object' ? raw.stats : {};
    const vsComp = createEmptyVsComputerStats();

    if (rawStats.vsComputer && typeof rawStats.vsComputer === 'object') {
      for (let i = 0; i < VALID_DIFFICULTIES.length; i++) {
        const d = VALID_DIFFICULTIES[i];
        const src = rawStats.vsComputer[d];
        if (src && typeof src === 'object') {
          vsComp[d] = {
            matchesPlayed: toNonNegInt(src.matchesPlayed),
            matchesWon: toNonNegInt(src.matchesWon),
            matchesLost: toNonNegInt(src.matchesLost),
            matchesDrawn: toNonNegInt(src.matchesDrawn)
          };
        }
      }
    }

    return {
      id: id,
      name: name,
      createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : new Date().toISOString(),
      updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
      stats: {
        matchesPlayed: toNonNegInt(rawStats.matchesPlayed),
        matchesWon: toNonNegInt(rawStats.matchesWon),
        matchesLost: toNonNegInt(rawStats.matchesLost),
        matchesDrawn: toNonNegInt(rawStats.matchesDrawn),
        roundsPlayed: toNonNegInt(rawStats.roundsPlayed),
        roundsWon: toNonNegInt(rawStats.roundsWon),
        vsComputer: vsComp
      }
    };
  }

  function sanitizeRound(raw, index) {
    if (!raw || typeof raw !== 'object') return null;
    const board = Array.isArray(raw.board) && raw.board.length === 9
      ? raw.board.map(function (c) { return (c === 'X' || c === 'O') ? c : null; })
      : new Array(9).fill(null);

    const qX = raw.queues && Array.isArray(raw.queues.X)
      ? raw.queues.X.filter(function (n) { return Number.isInteger(n) && n >= 0 && n <= 8; }).slice(-3)
      : [];
    const qO = raw.queues && Array.isArray(raw.queues.O)
      ? raw.queues.O.filter(function (n) { return Number.isInteger(n) && n >= 0 && n <= 8; }).slice(-3)
      : [];

    const winnerSide = (raw.winnerSide === 'X' || raw.winnerSide === 'O' || raw.winnerSide === 'DRAW')
      ? raw.winnerSide
      : 'DRAW';

    const winLine = Array.isArray(raw.winLine) && raw.winLine.length === 3
      ? raw.winLine.filter(function (n) { return Number.isInteger(n) && n >= 0 && n <= 8; })
      : null;

    return {
      roundNumber: toNonNegInt(raw.roundNumber) || (index + 1),
      startingPlayer: raw.startingPlayer === 'O' ? 'O' : 'X',
      winnerSide: winnerSide,
      drawReason: (raw.drawReason === 'repetition' || raw.drawReason === 'max_moves') ? raw.drawReason : null,
      winLine: winLine && winLine.length === 3 ? winLine : null,
      moveCount: toNonNegInt(raw.moveCount),
      completedAt: typeof raw.completedAt === 'string' ? raw.completedAt : new Date().toISOString(),
      board: board,
      queues: { X: qX, O: qO }
    };
  }

  function sanitizeMatchPlayer(raw, fallbackName) {
    if (!raw || typeof raw !== 'object') {
      return { id: null, name: fallbackName, isComputer: false, difficulty: null };
    }
    const isComputer = !!raw.isComputer;
    const diff = isComputer && VALID_DIFFICULTIES.indexOf(raw.difficulty) !== -1 ? raw.difficulty : null;
    return {
      id: typeof raw.id === 'string' ? raw.id : null,
      name: sanitizeName(raw.name, fallbackName),
      isComputer: isComputer,
      difficulty: diff
    };
  }

  function sanitizeMatch(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const mode = raw.mode === 'pvc' ? 'pvc' : 'pvp';
    const difficulty = mode === 'pvc' && VALID_DIFFICULTIES.indexOf(raw.difficulty) !== -1
      ? raw.difficulty
      : null;

    const rawRounds = Array.isArray(raw.rounds) ? raw.rounds : [];
    const rounds = [];
    for (let i = 0; i < rawRounds.length; i++) {
      const r = sanitizeRound(rawRounds[i], i);
      if (r) rounds.push(r);
    }

    const scoresRaw = raw.scores && typeof raw.scores === 'object' ? raw.scores : {};
    const winnerSide = (raw.winnerSide === 'X' || raw.winnerSide === 'O' || raw.winnerSide === 'DRAW')
      ? raw.winnerSide
      : 'DRAW';

    return {
      id: typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : generateId('match'),
      createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : new Date().toISOString(),
      mode: mode,
      difficulty: difficulty,
      totalRounds: Math.max(1, toNonNegInt(raw.totalRounds) || rounds.length || 1),
      players: {
        X: sanitizeMatchPlayer(raw.players && raw.players.X, 'Player X'),
        O: sanitizeMatchPlayer(raw.players && raw.players.O, 'Player O')
      },
      scores: {
        X: toNonNegInt(scoresRaw.X),
        O: toNonNegInt(scoresRaw.O),
        draws: toNonNegInt(scoresRaw.draws)
      },
      winnerSide: winnerSide,
      winnerName: sanitizeName(raw.winnerName, 'Draw'),
      rounds: rounds
    };
  }

  function sanitizeRootData(parsed) {
    if (!parsed || typeof parsed !== 'object') return createDefaultData();
    const profiles = [];
    const seenProfileIds = new Set();
    if (Array.isArray(parsed.profiles)) {
      for (let i = 0; i < parsed.profiles.length; i++) {
        const p = sanitizeProfile(parsed.profiles[i]);
        if (p && !seenProfileIds.has(p.id)) {
          seenProfileIds.add(p.id);
          profiles.push(p);
        }
      }
    }

    const matches = [];
    const seenMatchIds = new Set();
    if (Array.isArray(parsed.matches)) {
      for (let i = 0; i < parsed.matches.length; i++) {
        const m = sanitizeMatch(parsed.matches[i]);
        if (m && !seenMatchIds.has(m.id)) {
          seenMatchIds.add(m.id);
          matches.push(m);
        }
      }
    }

    return {
      version: SCHEMA_VERSION,
      settings: sanitizeSettings(parsed.settings),
      profiles: profiles,
      matches: matches
    };
  }

  function createStorageManager(storageBackend) {
    const backend = storageBackend || (typeof localStorage !== 'undefined' ? localStorage : null);
    let corruptedRecovered = false;

    function load() {
      if (!backend) {
        return createDefaultData();
      }
      try {
        const raw = backend.getItem(STORAGE_KEY);
        if (!raw) {
          return createDefaultData();
        }
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object') {
          corruptedRecovered = true;
          return createDefaultData();
        }
        return sanitizeRootData(parsed);
      } catch (e) {
        corruptedRecovered = true;
        return createDefaultData();
      }
    }

    function save(data) {
      const clean = sanitizeRootData(data);
      if (!backend) return { ok: false, error: 'storage_unavailable', data: clean };
      try {
        backend.setItem(STORAGE_KEY, JSON.stringify(clean));
        return { ok: true, data: clean };
      } catch (e) {
        return { ok: false, error: 'storage_write_failed', data: clean };
      }
    }

    function wasCorruptedRecovered() {
      return corruptedRecovered;
    }

    function clearCorruptionFlag() {
      corruptedRecovered = false;
    }

    function ensureProfile(data, name, preferredId) {
      const cleanName = sanitizeName(name, 'Player');
      if (preferredId) {
        const byId = data.profiles.find(function (p) { return p.id === preferredId; });
        if (byId) {
          if (byId.name !== cleanName) {
            byId.name = cleanName;
            byId.updatedAt = new Date().toISOString();
          }
          return byId;
        }
      }

      const lower = cleanName.toLowerCase();
      const existing = data.profiles.find(function (p) {
        return p.name.toLowerCase() === lower;
      });
      if (existing) {
        return existing;
      }

      const profile = sanitizeProfile({
        id: generateId('prof'),
        name: cleanName,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        stats: {}
      });
      data.profiles.push(profile);
      return profile;
    }

    function renameProfile(data, profileId, newName) {
      const clean = sanitizeName(newName, '');
      if (!clean) return { ok: false, error: 'empty_name' };
      const profile = data.profiles.find(function (p) { return p.id === profileId; });
      if (!profile) return { ok: false, error: 'not_found' };
      profile.name = clean;
      profile.updatedAt = new Date().toISOString();
      return { ok: true, profile: profile };
    }

    function getWinRate(profile) {
      if (!profile || !profile.stats || profile.stats.matchesPlayed === 0) return 0;
      return Math.round((profile.stats.matchesWon / profile.stats.matchesPlayed) * 100);
    }

    /**
     * Resolves a match player's current display name using their stable profile ID
     * (if human and profile still exists), falling back to stored snapshot name.
     */
    function resolvePlayerName(data, playerInfo, difficultyLabels) {
      if (!playerInfo) return 'Player';
      if (playerInfo.isComputer) {
        const diffLabel = (difficultyLabels && difficultyLabels[playerInfo.difficulty])
          || playerInfo.difficulty
          || 'Mid';
        const compWord = (difficultyLabels && difficultyLabels._computer) || 'Computer';
        return compWord + ' (' + diffLabel + ')';
      }
      if (playerInfo.id && data && Array.isArray(data.profiles)) {
        const prof = data.profiles.find(function (p) { return p.id === playerInfo.id; });
        if (prof) return prof.name;
      }
      return playerInfo.name || 'Player';
    }

    /**
     * Records a completed match into history and updates human profile stats.
     * Computer opponents are never added to human profiles.
     */
    function recordCompletedMatch(data, matchInput) {
      const match = sanitizeMatch(matchInput);
      if (!match) return null;

      data.matches.unshift(match);

      const sides = ['X', 'O'];
      for (let i = 0; i < sides.length; i++) {
        const side = sides[i];
        const pInfo = match.players[side];
        if (!pInfo || pInfo.isComputer || !pInfo.id) continue;

        const profile = data.profiles.find(function (p) { return p.id === pInfo.id; });
        if (!profile) continue;

        profile.stats.matchesPlayed += 1;
        profile.stats.roundsPlayed += match.rounds.length;
        profile.stats.roundsWon += match.scores[side];

        if (match.winnerSide === side) {
          profile.stats.matchesWon += 1;
        } else if (match.winnerSide === 'DRAW') {
          profile.stats.matchesDrawn += 1;
        } else {
          profile.stats.matchesLost += 1;
        }

        if (match.mode === 'pvc' && match.difficulty && profile.stats.vsComputer[match.difficulty]) {
          const vs = profile.stats.vsComputer[match.difficulty];
          vs.matchesPlayed += 1;
          if (match.winnerSide === side) vs.matchesWon += 1;
          else if (match.winnerSide === 'DRAW') vs.matchesDrawn += 1;
          else vs.matchesLost += 1;
        }
        profile.updatedAt = new Date().toISOString();
      }

      return match;
    }

    function exportJSON(data) {
      const clean = sanitizeRootData(data);
      const payload = {
        app: 'vanishing-xo',
        version: SCHEMA_VERSION,
        exportedAt: new Date().toISOString(),
        data: clean
      };
      return JSON.stringify(payload, null, 2);
    }

    function importJSON(jsonText) {
      if (typeof jsonText !== 'string' || !jsonText.trim()) {
        return { ok: false, error: 'invalid_json' };
      }
      let parsed;
      try {
        parsed = JSON.parse(jsonText);
      } catch (e) {
        return { ok: false, error: 'invalid_json' };
      }

      if (!parsed || typeof parsed !== 'object') {
        return { ok: false, error: 'invalid_schema' };
      }

      // Accept either wrapped export payload { app, version, data } or direct root object { version, profiles, matches }
      let candidate = parsed;
      if (parsed.app !== undefined) {
        if (parsed.app !== 'vanishing-xo' || !parsed.data || typeof parsed.data !== 'object') {
          return { ok: false, error: 'invalid_schema' };
        }
        if (typeof parsed.version !== 'number' || parsed.version > SCHEMA_VERSION) {
          return { ok: false, error: 'unsupported_version' };
        }
        candidate = parsed.data;
      } else if (!Array.isArray(parsed.profiles) || !Array.isArray(parsed.matches)) {
        return { ok: false, error: 'invalid_schema' };
      }

      if (!Array.isArray(candidate.profiles) || !Array.isArray(candidate.matches)) {
        return { ok: false, error: 'invalid_schema' };
      }

      const sanitized = sanitizeRootData(candidate);
      return { ok: true, data: sanitized };
    }

    return {
      load: load,
      save: save,
      wasCorruptedRecovered: wasCorruptedRecovered,
      clearCorruptionFlag: clearCorruptionFlag,
      ensureProfile: ensureProfile,
      renameProfile: renameProfile,
      getWinRate: getWinRate,
      resolvePlayerName: resolvePlayerName,
      recordCompletedMatch: recordCompletedMatch,
      exportJSON: exportJSON,
      importJSON: importJSON
    };
  }

  const Storage = {
    STORAGE_KEY: STORAGE_KEY,
    SCHEMA_VERSION: SCHEMA_VERSION,
    generateId: generateId,
    sanitizeName: sanitizeName,
    createDefaultData: createDefaultData,
    createDefaultSettings: createDefaultSettings,
    createStorageManager: createStorageManager
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = Storage;
  }
  root.VanishingXO = root.VanishingXO || {};
  root.VanishingXO.Storage = Storage;
})(typeof window !== 'undefined' ? window : globalThis);
