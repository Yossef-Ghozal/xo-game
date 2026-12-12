/**
 * Vanishing Tic-Tac-Toe Localization (Arabic RTL default + English LTR)
 */
(function (root) {
  'use strict';

  const TRANSLATIONS = {
    ar: {
      appTitle: 'إكس أو المتلاشية',
      appSubtitle: 'تحدي الثلاث علامات المتلاشية',
      navDashboard: 'الرئيسية',
      navPlay: 'لعب',
      navHistory: 'السجل',
      navProfiles: 'الملفات',
      navSettings: 'الإعدادات',

      // Dashboard
      heroTitle: 'تيك تاك تو المتلاشية',
      heroDesc: 'لعبة XO استراتيجية حديثة: بحد أقصى 3 علامات نشطة لكل لاعب، تختفي علامتك الأقدم تلقائياً عند وضع الرابعة!',
      quickPlayPvP: 'لاعب ضد لاعب',
      quickPlayPvPDesc: 'تحدّ صديقاً على نفس الجهاز مع جولات متعددة.',
      quickPlayPvC: 'لاعب ضد الكمبيوتر',
      quickPlayPvCDesc: 'واجه 4 مستويات ذكاء اصطناعي تفهم التلاشي.',
      statTotalMatches: 'إجمالي المباريات',
      statTotalProfiles: 'ملفات اللاعبين',
      statRecentWinner: 'آخر فائز',
      noMatchesYet: 'لا توجد مباريات بعد',
      recentMatchesTitle: 'أحدث المباريات',
      viewAllHistory: 'عرض كل السجل',

      // Rules
      rulesTitle: 'كيف تُلعب إكس أو المتلاشية؟',
      rule1Title: 'حد أقصى 3 علامات',
      rule1Desc: 'يمكن لكل لاعب امتلاك 3 علامات نشطة فقط على اللوحة.',
      rule2Title: 'تلاشي العلامة الأقدم',
      rule2Desc: 'عند وضع علامتك الرابعة، تختفي علامتك الأقدم تلقائياً وبسلاسة.',
      rule3Title: 'الفوز بعد التلاشي',
      rule3Desc: 'يُفحص الفوز بعد إزالة العلامة الأقدم ووضع الجديدة.',
      rule4Title: 'منع التعادل اللانهائي',
      rule4Desc: 'تكرار الحالة الكاملة نفسها 3 مرات (أو بلوغ الحد الأقصى للحركات) يعلن التعادل.',

      // Mode Selection
      modeSelectTitle: 'اختر وضع اللعب',
      modeSelectSubtitle: 'اختر اللعب المحلي ضد صديق أو تحدي الذكاء الاصطناعي',
      modePvPBadge: 'جهاز واحد',
      modePvPTitle: 'لاعب ضد لاعب',
      modePvPDesc: 'منافسة ثنائية محلية مع أسماء مخصصة وتبديل البادئ كل جولة.',
      modePvCBadge: 'ذكاء اصطناعي',
      modePvCTitle: 'لاعب ضد الكمبيوتر',
      modePvCDesc: 'تحدّ 4 مستويات ذكاء اصطناعي حقيقية مع اختيار رمزك وترتيب اللعب.',
      selectModeBtn: 'ابدأ الإعداد',

      // Setup
      setupPvPTitle: 'إعداد مباراة: لاعب ضد لاعب',
      setupPvCTitle: 'إعداد مباراة: لاعب ضد الكمبيوتر',
      playerXNameLabel: 'اسم اللاعب X',
      playerONameLabel: 'اسم اللاعب O',
      humanNameLabel: 'اسمك',
      chooseSavedProfile: 'أو اختر ملفاً محفوظاً',
      newProfileOption: '— لاعب جديد / اسم مخصص —',
      chooseSymbolLabel: 'اختر رمزك',
      computerSymbolNote: 'رمز الكمبيوتر يُعيّن تلقائياً:',
      whoStartsLabel: 'من يبدأ أولاً (الجولة 1)؟',
      starterAlternatesNote: 'يتناوب اللاعب البادئ تلقائياً في الجولات التالية.',
      humanLabel: 'أنت',
      computerWord: 'الكمبيوتر',
      roundsLabel: 'عدد الجولات',
      customRoundsLabel: 'عدد مخصص (1–25)',
      roundUnit: 'جولة',
      roundsUnit: 'جولات',
      difficultyLabel: 'اختر مستوى الكمبيوتر',
      startMatchBtn: 'بدء المباراة',
      backBtn: 'رجوع',
      defaultPlayerX: 'اللاعب الأول',
      defaultPlayerO: 'اللاعب الثاني',
      defaultHumanName: 'أنت',

      // Difficulties
      diffEasyName: 'سهل',
      diffEasyTag: 'مبتدئ',
      diffEasyDesc: 'مناسب للمبتدئين وغير متوقع؛ يختار حركات عشوائية صالحة.',
      diffMidName: 'متوسط',
      diffMidTag: 'تكتيكي',
      diffMidDesc: 'تكتيكات أساسية وحماية بسيطة؛ يلتقط الفوز المباشر ويصد التهديد الفوري.',
      diffHardName: 'صعب',
      diffHardTag: 'استراتيجي',
      diffHardDesc: 'استراتيجية متقدمة وتخطيط تكتيكي باستخدام Minimax وتقليم ألفا-بيتا.',
      diffInsaneName: 'مستحيل',
      diffInsaneTag: 'تحدٍ أقصى',
      diffInsaneDesc: 'بحث استراتيجي عميق بالتعمّق التكراري واكتشاف الفخاخ وتوقّع التلاشي.',

      // Gameplay
      roundLabel: 'الجولة',
      ofLabel: 'من',
      drawsLabel: 'التعادلات',
      winsUnit: 'فوز',
      yourTurn: 'دورك الآن',
      computerThinking: 'الكمبيوتر يفكر...',
      roundFinished: 'انتهت الجولة',
      playerTurnSuffix: 'يلعب الآن',
      vanishHintLabel: 'ستتلاشى عند النقلة القادمة',
      undoBtn: 'تراجع',
      restartRoundBtn: 'إعادة الجولة',
      quitMatchBtn: 'إنهاء مبكر',
      nextRoundBtn: 'الجولة التالية',
      finishMatchBtn: 'إنهاء المباراة',
      downloadBoardBtn: 'تنزيل صورة اللوحة',

      // Result Messages
      youWonRound: 'لقد فزت!',
      computerWonRound: 'فاز الكمبيوتر!',
      playerWonRound: 'فاز {name}!',
      roundDrawTitle: 'تعادل في الجولة!',
      drawRepetitionReason: 'تعادل بسبب تكرار الحالة الكاملة 3 مرات.',
      drawMaxMovesReason: 'تعادل لبلوغ الحد الأقصى للحركات.',
      moveCountLabel: 'عدد الحركات',

      // Match Summary
      matchSummaryTitle: 'ملخص المباراة',
      overallWinnerLabel: 'الفائز بالمباراة',
      matchDrawLabel: 'انتهت المباراة بالتعادل!',
      matchWonByYou: 'تهانينا! فزت بالمباراة!',
      matchWonByComputer: 'فاز {name} بالمباراة!',
      matchWonByPlayer: 'فاز {name} بالمباراة!',
      roundsBreakdownTitle: 'نتائج الجولات',
      playAgainBtn: 'العب مجدداً',
      changeModeBtn: 'تغيير الوضع',
      goHistoryBtn: 'عرض السجل',

      // History
      historyTitle: 'سجل المباريات',
      historyStorageNotice: 'ملاحظة: يتم حفظ بيانات السجل والملفات محلياً في localStorage على هذا المتصفح وهذا الجهاز فقط.',
      searchPlaceholder: 'ابحث باسم اللاعب أو الفائز...',
      filterModeAll: 'كل الأوضاع',
      filterModePvP: 'لاعب ضد لاعب',
      filterModePvC: 'ضد الكمبيوتر',
      filterDiffAll: 'كل الصعوبات',
      filterPlayerAll: 'كل اللاعبين',
      exportJsonBtn: 'تصدير JSON',
      importJsonBtn: 'استيراد JSON',
      clearHistoryBtn: 'مسح السجل',
      noHistoryMatches: 'لا توجد مباريات مطابقة للبحث أو التصفية.',
      viewRoundsBtn: 'عرض الجولات',
      hideRoundsBtn: 'إخفاء الجولات',
      matchWinnerPrefix: 'الفائز:',
      scoreLabel: 'النتيجة:',
      modePvPShort: 'لاعب ضد لاعب',
      modePvCShort: 'ضد الكمبيوتر',

      // Profiles
      profilesTitle: 'ملفات اللاعبين',
      profilesSubtitle: 'تُحدَّث الإحصائيات تلقائياً وتبقى السجلات محفوظة حتى عند تعديل الأسماء.',
      addProfilePlaceholder: 'اسم لاعب جديد...',
      addProfileBtn: 'إضافة ملف',
      renameBtn: 'تعديل الاسم',
      saveBtn: 'حفظ',
      cancelBtn: 'إلغاء',
      noProfilesYet: 'لا توجد ملفات لاعبين بعد. سيتم إنشاؤها تلقائياً عند اللعب أو يمكنك إضافتها هنا.',
      statMatchesPlayed: 'المباريات',
      statMatchesWon: 'فوز',
      statMatchesLost: 'خسارة',
      statMatchesDrawn: 'تعادل',
      statRoundsWon: 'جولات فوز',
      statWinRate: 'نسبة الفوز',
      vsComputerBreakdown: 'الأداء ضد الكمبيوتر',

      // Settings
      settingsTitle: 'الإعدادات',
      settingThemeLabel: 'المظهر',
      settingThemeDesc: 'اختر بين المظهر الداكن الافتراضي أو المظهر الفاتح.',
      themeDark: 'داكن',
      themeLight: 'فاتح',
      settingLanguageLabel: 'اللغة واتجاه الواجهة',
      settingLanguageDesc: 'العربية (RTL) أو الإنجليزية (LTR).',
      langArabic: 'العربية',
      langEnglish: 'English',
      settingSoundLabel: 'المؤثرات الصوتية',
      settingSoundDesc: 'أصوات وضع العلامات والتلاشي والفوز وحركات الكمبيوتر.',
      soundOn: 'مفعّل',
      soundOff: 'مكتوم',
      settingMotionLabel: 'الحركة والأنيميشن',
      settingMotionDesc: 'تقليل المؤثرات الحركية وقصاصات الاحتفال عند الفوز.',
      motionFull: 'كامل',
      motionReduced: 'مقلّل',
      settingBackupLabel: 'النسخ الاحتياطي ونقل البيانات',
      settingBackupDesc: 'تصدير أو استيراد جميع الملفات وسجل المباريات بصيغة JSON.',
      resetAllDataBtn: 'مسح جميع البيانات المحلية',

      // Dialogs & Toasts
      confirmClearHistory: 'هل أنت متأكد من مسح سجل المباريات بالكامل؟ لا يمكن التراجع عن هذا الإجراء.',
      confirmResetAll: 'سيتم حذف جميع الملفات وسجل المباريات وإعادة ضبط الإعدادات. هل تريد المتابعة؟',
      confirmQuitMatch: 'هل تريد إنهاء المباراة الحالية والعودة إلى الإعداد؟',
      toastCorruptedRecovered: 'تم اكتشاف بيانات تالفة في التخزين المحلي واستعادتها بأمان.',
      toastExportSuccess: 'تم تصدير النسخة الاحتياطية بنجاح.',
      toastImportSuccess: 'تم استيراد البيانات بنجاح!',
      toastImportInvalid: 'ملف JSON غير صالح أو لا يطابق بنية التطبيق.',
      toastProfileAdded: 'تمت إضافة ملف اللاعب.',
      toastProfileRenamed: 'تم تحديث اسم اللاعب مع الحفاظ على السجلات.',
      toastInvalidName: 'الرجاء إدخال اسم صالح.',
      toastBoardDownloaded: 'تم تنزيل صورة اللوحة بنجاح.',

      // Canvas PNG Labels
      canvasTitle: 'إكس أو المتلاشية',
      canvasRound: 'الجولة',
      canvasWinner: 'النتيجة',
      canvasMode: 'الوضع',
      canvasDifficulty: 'المستوى'
    },

    en: {
      appTitle: 'Vanishing XO',
      appSubtitle: '3-Mark Disappearing Tic-Tac-Toe',
      navDashboard: 'Dashboard',
      navPlay: 'Play',
      navHistory: 'History',
      navProfiles: 'Profiles',
      navSettings: 'Settings',

      // Dashboard
      heroTitle: 'Vanishing Tic-Tac-Toe',
      heroDesc: 'A strategic 3×3 XO twist: each player can keep at most 3 marks on the board—placing your 4th automatically vanishes your oldest mark!',
      quickPlayPvP: 'Player vs Player',
      quickPlayPvPDesc: 'Play locally against a friend on the same device across multiple rounds.',
      quickPlayPvC: 'Player vs Computer',
      quickPlayPvCDesc: 'Challenge 4 distinct AI levels built for disappearing-marks strategy.',
      statTotalMatches: 'Total Matches',
      statTotalProfiles: 'Player Profiles',
      statRecentWinner: 'Latest Winner',
      noMatchesYet: 'No matches played yet',
      recentMatchesTitle: 'Recent Matches',
      viewAllHistory: 'View Full History',

      // Rules
      rulesTitle: 'How Vanishing XO Works',
      rule1Title: '3-Mark Limit',
      rule1Desc: 'Each player may have at most 3 active marks on the board at once.',
      rule2Title: 'Oldest Mark Vanishes',
      rule2Desc: 'When you place your 4th mark, your oldest mark disappears automatically.',
      rule3Title: 'Win After Removal',
      rule3Desc: 'Winning lines are checked after your oldest mark vanishes and the new one lands.',
      rule4Title: 'Infinite-Game Prevention',
      rule4Desc: 'If the exact same full state repeats 3 times (or max moves is reached), the round ends in a draw.',

      // Mode Selection
      modeSelectTitle: 'Choose Game Mode',
      modeSelectSubtitle: 'Play locally with a friend or test your tactics against the AI',
      modePvPBadge: 'Same Device',
      modePvPTitle: 'Player vs Player',
      modePvPDesc: 'Editable player names, multi-round scoring, and alternating starting turns.',
      modePvCBadge: 'AI Opponent',
      modePvCTitle: 'Player vs Computer',
      modePvCDesc: 'Choose your symbol, starting player, rounds, and one of four AI difficulty tiers.',
      selectModeBtn: 'Configure Match',

      // Setup
      setupPvPTitle: 'Match Setup: Player vs Player',
      setupPvCTitle: 'Match Setup: Player vs Computer',
      playerXNameLabel: 'Player X Name',
      playerONameLabel: 'Player O Name',
      humanNameLabel: 'Your Name',
      chooseSavedProfile: 'Or pick a saved profile',
      newProfileOption: '— New player / custom name —',
      chooseSymbolLabel: 'Choose Your Symbol',
      computerSymbolNote: 'Computer is automatically assigned:',
      whoStartsLabel: 'Who Plays First (Round 1)?',
      starterAlternatesNote: 'Starting player alternates automatically in subsequent rounds.',
      humanLabel: 'Human',
      computerWord: 'Computer',
      roundsLabel: 'Number of Rounds',
      customRoundsLabel: 'Custom Rounds (1–25)',
      roundUnit: 'Round',
      roundsUnit: 'Rounds',
      difficultyLabel: 'Select Computer Difficulty',
      startMatchBtn: 'Start Match',
      backBtn: 'Back',
      defaultPlayerX: 'Player 1',
      defaultPlayerO: 'Player 2',
      defaultHumanName: 'You',

      // Difficulties
      diffEasyName: 'Easy',
      diffEasyTag: 'Casual',
      diffEasyDesc: 'Beginner-friendly and unpredictable.',
      diffMidName: 'Mid',
      diffMidTag: 'Tactical',
      diffMidDesc: 'Basic tactics and simple blocking.',
      diffHardName: 'Hard',
      diffHardTag: 'Strategic',
      diffHardDesc: 'Advanced strategy and tactical planning.',
      diffInsaneName: 'Insane',
      diffInsaneTag: 'Deep Search',
      diffInsaneDesc: 'Maximum strategic challenge.',

      // Gameplay
      roundLabel: 'Round',
      ofLabel: 'of',
      drawsLabel: 'Draws',
      winsUnit: 'wins',
      yourTurn: 'Your Turn',
      computerThinking: 'Computer Thinking...',
      roundFinished: 'Round Finished',
      playerTurnSuffix: 'Turn',
      vanishHintLabel: 'Vanishes on next move',
      undoBtn: 'Undo',
      restartRoundBtn: 'Restart Round',
      quitMatchBtn: 'End Early',
      nextRoundBtn: 'Next Round',
      finishMatchBtn: 'Finish Match',
      downloadBoardBtn: 'Download Board',

      // Result Messages
      youWonRound: 'You Won!',
      computerWonRound: 'Computer Won!',
      playerWonRound: '{name} Won!',
      roundDrawTitle: 'Round Draw!',
      drawRepetitionReason: 'Draw by 3-fold identical game state repetition.',
      drawMaxMovesReason: 'Draw by reaching the maximum move safeguard.',
      moveCountLabel: 'Moves',

      // Match Summary
      matchSummaryTitle: 'Match Summary',
      overallWinnerLabel: 'Match Winner',
      matchDrawLabel: 'Match Ended in a Draw!',
      matchWonByYou: 'Congratulations! You Won the Match!',
      matchWonByComputer: '{name} Won the Match!',
      matchWonByPlayer: '{name} Won the Match!',
      roundsBreakdownTitle: 'Round Breakdown',
      playAgainBtn: 'Play Again',
      changeModeBtn: 'Change Mode',
      goHistoryBtn: 'View History',

      // History
      historyTitle: 'Match History',
      historyStorageNotice: 'Note: Match history and player profiles are stored in localStorage and belong to this browser and device.',
      searchPlaceholder: 'Search by player or winner name...',
      filterModeAll: 'All Modes',
      filterModePvP: 'Player vs Player',
      filterModePvC: 'Player vs Computer',
      filterDiffAll: 'All Difficulties',
      filterPlayerAll: 'All Players',
      exportJsonBtn: 'Export JSON',
      importJsonBtn: 'Import JSON',
      clearHistoryBtn: 'Clear History',
      noHistoryMatches: 'No matches match your search or filter criteria.',
      viewRoundsBtn: 'View Rounds',
      hideRoundsBtn: 'Hide Rounds',
      matchWinnerPrefix: 'Winner:',
      scoreLabel: 'Score:',
      modePvPShort: 'Player vs Player',
      modePvCShort: 'Player vs Computer',

      // Profiles
      profilesTitle: 'Player Profiles',
      profilesSubtitle: 'Stats update automatically after each match, and renaming keeps all historical records intact.',
      addProfilePlaceholder: 'New player name...',
      addProfileBtn: 'Add Profile',
      renameBtn: 'Rename',
      saveBtn: 'Save',
      cancelBtn: 'Cancel',
      noProfilesYet: 'No player profiles yet. Profiles are created automatically when you play or can be added above.',
      statMatchesPlayed: 'Matches',
      statMatchesWon: 'Won',
      statMatchesLost: 'Lost',
      statMatchesDrawn: 'Drawn',
      statRoundsWon: 'Rounds Won',
      statWinRate: 'Win Rate',
      vsComputerBreakdown: 'Vs Computer Breakdown',

      // Settings
      settingsTitle: 'Settings',
      settingThemeLabel: 'Theme',
      settingThemeDesc: 'Switch between the default Dark theme and Light theme.',
      themeDark: 'Dark',
      themeLight: 'Light',
      settingLanguageLabel: 'Language & Direction',
      settingLanguageDesc: 'Arabic (RTL) or English (LTR).',
      langArabic: 'العربية',
      langEnglish: 'English',
      settingSoundLabel: 'Sound Effects',
      settingSoundDesc: 'Synthesized audio cues for moves, vanishing marks, wins, and AI turns.',
      soundOn: 'On',
      soundOff: 'Off',
      settingMotionLabel: 'Animations & Motion',
      settingMotionDesc: 'Reduce animations and confetti effects for accessibility or preference.',
      motionFull: 'Full',
      motionReduced: 'Reduced',
      settingBackupLabel: 'Backup & Data Transfer',
      settingBackupDesc: 'Export or import your profiles and match history as a versioned JSON file.',
      resetAllDataBtn: 'Reset All Local Data',

      // Dialogs & Toasts
      confirmClearHistory: 'Are you sure you want to delete all match history? This cannot be undone.',
      confirmResetAll: 'This will erase all player profiles, match history, and reset settings. Continue?',
      confirmQuitMatch: 'End the current match early and return to setup?',
      toastCorruptedRecovered: 'Corrupted localStorage data was detected and safely recovered.',
      toastExportSuccess: 'Backup JSON exported successfully.',
      toastImportSuccess: 'Data imported successfully!',
      toastImportInvalid: 'Invalid JSON file or incompatible schema.',
      toastProfileAdded: 'Player profile added.',
      toastProfileRenamed: 'Profile renamed without breaking match records.',
      toastInvalidName: 'Please enter a valid name.',
      toastBoardDownloaded: 'Board PNG downloaded.',

      // Canvas PNG Labels
      canvasTitle: 'Vanishing XO',
      canvasRound: 'Round',
      canvasWinner: 'Result',
      canvasMode: 'Mode',
      canvasDifficulty: 'Difficulty'
    }
  };

  function getTranslator(lang) {
    const active = lang === 'en' ? 'en' : 'ar';
    const dict = TRANSLATIONS[active];
    return function t(key, vars) {
      let str = dict[key] !== undefined ? dict[key] : (TRANSLATIONS.en[key] || key);
      if (vars && typeof vars === 'object') {
        const keys = Object.keys(vars);
        for (let i = 0; i < keys.length; i++) {
          str = str.replace('{' + keys[i] + '}', String(vars[keys[i]]));
        }
      }
      return str;
    };
  }

  function getDifficultyMap(lang) {
    const t = getTranslator(lang);
    return {
      _computer: t('computerWord'),
      easy: t('diffEasyName'),
      mid: t('diffMidName'),
      hard: t('diffHardName'),
      insane: t('diffInsaneName')
    };
  }

  const I18n = {
    TRANSLATIONS: TRANSLATIONS,
    getTranslator: getTranslator,
    getDifficultyMap: getDifficultyMap
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = I18n;
  }
  root.VanishingXO = root.VanishingXO || {};
  root.VanishingXO.I18n = I18n;
})(typeof window !== 'undefined' ? window : globalThis);
