/**
 * Vanishing Tic-Tac-Toe Canvas Board PNG Exporter
 * Renders a self-contained, high-DPI PNG image of a completed round board
 * with player names, symbols, mode, difficulty, round number, winner/draw, and timestamp.
 */
(function (root) {
  'use strict';

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function renderBoardPNG(payload) {
    if (typeof document === 'undefined') return null;

    const width = 760;
    const height = 920;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const isDark = payload.theme !== 'light';
    const isRtl = payload.language === 'ar';
    const fontFamily = isRtl
      ? '"Cairo", "Segoe UI", Tahoma, sans-serif'
      : '"Plus Jakarta Sans", "Inter", "Segoe UI", sans-serif';

    const colors = isDark ? {
      bgTop: '#0b1020',
      bgBottom: '#131b33',
      card: '#18223d',
      cardBorder: '#2a395e',
      cellBg: '#10172b',
      cellWinBg: '#1e2c4f',
      text: '#f1f5f9',
      muted: '#94a3b8',
      xColor: '#38bdf8',
      oColor: '#fb7185',
      winColor: '#34d399',
      drawColor: '#fbbf24'
    } : {
      bgTop: '#f1f5f9',
      bgBottom: '#e2e8f0',
      card: '#ffffff',
      cardBorder: '#cbd5e1',
      cellBg: '#f8fafc',
      cellWinBg: '#ecfdf5',
      text: '#0f172a',
      muted: '#475569',
      xColor: '#0284c7',
      oColor: '#e11d48',
      winColor: '#059669',
      drawColor: '#d97706'
    };

    // Background gradient
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, colors.bgTop);
    grad.addColorStop(1, colors.bgBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    ctx.direction = isRtl ? 'rtl' : 'ltr';
    ctx.textBaseline = 'middle';

    // Header Card
    roundRect(ctx, 36, 30, width - 72, 130, 20);
    ctx.fillStyle = colors.card;
    ctx.fill();
    ctx.strokeStyle = colors.cardBorder;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = colors.text;
    ctx.font = 'bold 30px ' + fontFamily;
    ctx.textAlign = 'center';
    ctx.fillText(payload.title || 'Vanishing XO', width / 2, 70);

    ctx.fillStyle = colors.muted;
    ctx.font = '600 18px ' + fontFamily;
    const metaLine = [
      payload.modeLabel,
      payload.difficultyLabel || null,
      payload.roundLabel
    ].filter(Boolean).join('  •  ');
    ctx.fillText(metaLine, width / 2, 108);

    ctx.font = '500 15px ' + fontFamily;
    ctx.fillText(payload.dateTimeLabel || '', width / 2, 138);

    // Player Cards (X on left, O on right)
    const cardW = 326;
    const cardH = 84;
    const cardY = 180;

    function drawPlayerPill(x, symbol, name, isWinner) {
      roundRect(ctx, x, cardY, cardW, cardH, 16);
      ctx.fillStyle = colors.card;
      ctx.fill();
      ctx.strokeStyle = isWinner ? colors.winColor : colors.cardBorder;
      ctx.lineWidth = isWinner ? 3 : 1.5;
      ctx.stroke();

      // Symbol badge
      const badgeX = x + 16;
      const badgeY = cardY + 17;
      roundRect(ctx, badgeX, badgeY, 50, 50, 12);
      ctx.fillStyle = symbol === 'X' ? 'rgba(56, 189, 248, 0.16)' : 'rgba(251, 113, 133, 0.16)';
      ctx.fill();

      ctx.fillStyle = symbol === 'X' ? colors.xColor : colors.oColor;
      ctx.font = 'bold 28px ' + fontFamily;
      ctx.textAlign = 'center';
      ctx.fillText(symbol, badgeX + 25, badgeY + 26);

      // Player Name (forced LTR-friendly box alignment inside card)
      ctx.save();
      ctx.direction = isRtl ? 'rtl' : 'ltr';
      ctx.fillStyle = colors.text;
      ctx.font = 'bold 20px ' + fontFamily;
      ctx.textAlign = 'left';
      const maxTextW = cardW - 92;
      let display = String(name || symbol);
      while (ctx.measureText(display).width > maxTextW && display.length > 3) {
        display = display.slice(0, -2) + '…';
      }
      ctx.fillText(display, x + 80, cardY + 34);

      ctx.fillStyle = isWinner ? colors.winColor : colors.muted;
      ctx.font = '600 14px ' + fontFamily;
      ctx.fillText(isWinner ? (payload.winnerTag || 'WINNER') : symbol, x + 80, cardY + 60);
      ctx.restore();
    }

    drawPlayerPill(36, 'X', payload.playerXName, payload.winnerSide === 'X');
    drawPlayerPill(width - 36 - cardW, 'O', payload.playerOName, payload.winnerSide === 'O');

    // 3x3 Board Frame
    const boardSize = 480;
    const boardX = (width - boardSize) / 2;
    const boardY = 290;
    roundRect(ctx, boardX - 16, boardY - 16, boardSize + 32, boardSize + 32, 26);
    ctx.fillStyle = colors.card;
    ctx.fill();
    ctx.strokeStyle = colors.cardBorder;
    ctx.lineWidth = 2;
    ctx.stroke();

    const gap = 14;
    const cellSize = (boardSize - gap * 2) / 3;
    const winSet = new Set(payload.winLine || []);

    function getCellCenter(idx) {
      const r = Math.floor(idx / 3);
      const c = idx % 3;
      return {
        cx: boardX + c * (cellSize + gap) + cellSize / 2,
        cy: boardY + r * (cellSize + gap) + cellSize / 2
      };
    }

    for (let i = 0; i < 9; i++) {
      const r = Math.floor(i / 3);
      const c = i % 3;
      const cx = boardX + c * (cellSize + gap);
      const cy = boardY + r * (cellSize + gap);
      const isWinCell = winSet.has(i);

      roundRect(ctx, cx, cy, cellSize, cellSize, 18);
      ctx.fillStyle = isWinCell ? colors.cellWinBg : colors.cellBg;
      ctx.fill();
      ctx.strokeStyle = isWinCell ? colors.winColor : colors.cardBorder;
      ctx.lineWidth = isWinCell ? 3 : 1.5;
      ctx.stroke();

      const mark = payload.board[i];
      if (mark === 'X') {
        const pad = 38;
        ctx.strokeStyle = colors.xColor;
        ctx.lineWidth = 14;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx + pad, cy + pad);
        ctx.lineTo(cx + cellSize - pad, cy + cellSize - pad);
        ctx.moveTo(cx + cellSize - pad, cy + pad);
        ctx.lineTo(cx + pad, cy + cellSize - pad);
        ctx.stroke();
      } else if (mark === 'O') {
        ctx.strokeStyle = colors.oColor;
        ctx.lineWidth = 14;
        ctx.beginPath();
        ctx.arc(cx + cellSize / 2, cy + cellSize / 2, cellSize / 2 - 36, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // Winning Strike Line
    if (Array.isArray(payload.winLine) && payload.winLine.length === 3) {
      const p1 = getCellCenter(payload.winLine[0]);
      const p2 = getCellCenter(payload.winLine[2]);
      ctx.strokeStyle = colors.winColor;
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.shadowColor = colors.winColor;
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.moveTo(p1.cx, p1.cy);
      ctx.lineTo(p2.cx, p2.cy);
      ctx.stroke();
      ctx.shadowBlur = 0;
    }

    // Bottom Result Banner
    roundRect(ctx, 36, 804, width - 72, 82, 18);
    ctx.fillStyle = colors.card;
    ctx.fill();
    ctx.strokeStyle = payload.winnerSide === 'DRAW' ? colors.drawColor : colors.winColor;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = payload.winnerSide === 'DRAW' ? colors.drawColor : colors.winColor;
    ctx.font = 'bold 26px ' + fontFamily;
    ctx.textAlign = 'center';
    ctx.fillText(payload.resultText || '', width / 2, 846);

    return canvas;
  }

  // Part 1: rendering is available now. PNG downloading is added in Part 2.
  // Keep this safe placeholder because script.js already calls this method.
  function downloadBoardPNG(payload, filename) {
    const canvas = renderBoardPNG(payload);
    if (!canvas) return false;
    try {
      const dataUrl = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.download = filename || 'vanishing-xo-board.png';
      link.href = dataUrl;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      return true;
    } catch (e) {
      return false;
    }
  }

  const CanvasExport = {
    renderBoardPNG: renderBoardPNG,
    downloadBoardPNG: downloadBoardPNG
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = CanvasExport;
  }
  root.VanishingXO = root.VanishingXO || {};
  root.VanishingXO.CanvasExport = CanvasExport;
})(typeof window !== 'undefined' ? window : globalThis);

