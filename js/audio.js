/**
 * Vanishing Tic-Tac-Toe Web Audio Synthesizer
 * Zero external assets; generates crisp UI sound cues cleanly.
 */
(function (root) {
  'use strict';

  function createAudioController() {
    let ctx = null;
    let enabled = true;

    function getContext() {
      if (!enabled) return null;
      if (typeof window === 'undefined') return null;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      if (!ctx) {
        try {
          ctx = new AudioCtx();
        } catch (e) {
          return null;
        }
      }
      if (ctx.state === 'suspended') {
        ctx.resume().catch(function () {});
      }
      return ctx;
    }

    function playTone(freq, duration, type, volume, delay) {
      const audio = getContext();
      if (!audio) return;
      const start = audio.currentTime + (delay || 0);
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, start);

      const peak = typeof volume === 'number' ? volume : 0.08;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(peak, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

      osc.connect(gain);
      gain.connect(audio.destination);
      osc.start(start);
      osc.stop(start + duration + 0.02);
    }

    return {
      setEnabled: function (val) {
        enabled = !!val;
      },
      isEnabled: function () {
        return enabled;
      },
      playPlace: function (symbol) {
        playTone(symbol === 'X' ? 520 : 410, 0.11, 'triangle', 0.09, 0);
      },
      playComputerMove: function () {
        playTone(360, 0.09, 'sine', 0.07, 0);
        playTone(460, 0.1, 'triangle', 0.07, 0.06);
      },
      playVanish: function () {
        const audio = getContext();
        if (!audio) return;
        const start = audio.currentTime + 0.02;
        const osc = audio.createOscillator();
        const gain = audio.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(480, start);
        osc.frequency.exponentialRampToValueAtTime(190, start + 0.16);
        gain.gain.setValueAtTime(0.06, start);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.17);
        osc.connect(gain);
        gain.connect(audio.destination);
        osc.start(start);
        osc.stop(start + 0.18);
      },
      playWin: function () {
        playTone(523.25, 0.14, 'triangle', 0.09, 0);
        playTone(659.25, 0.14, 'triangle', 0.09, 0.1);
        playTone(783.99, 0.24, 'triangle', 0.11, 0.2);
      },
      playDraw: function () {
        playTone(392, 0.14, 'sine', 0.07, 0);
        playTone(349.23, 0.2, 'sine', 0.07, 0.13);
      },
      playNewRound: function () {
        playTone(440, 0.09, 'sine', 0.06, 0);
        playTone(587.33, 0.13, 'sine', 0.07, 0.08);
      }
    };
  }

  const AudioFX = {
    createAudioController: createAudioController
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = AudioFX;
  }
  root.VanishingXO = root.VanishingXO || {};
  root.VanishingXO.AudioFX = AudioFX;
})(typeof window !== 'undefined' ? window : globalThis);
