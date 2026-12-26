/* 실타래 수비대 - own synthesised sounds (WebAudio, no files) */
(function () {
  'use strict';
  var ctx = null, on = true;
  function ac() {
    if (!on) return null;
    if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function tone(freq, dur, type, vol, when, slide) {
    var c = ac(); if (!c) return;
    var t = c.currentTime + (when || 0), o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.15, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + dur + 0.02);
  }
  function noise(dur, vol, when, hp) {
    var c = ac(); if (!c) return;
    var t = c.currentTime + (when || 0), n = Math.floor(c.sampleRate * dur), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
    for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    var s = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter();
    f.type = 'highpass'; f.frequency.value = hp || 800; s.buffer = b; g.gain.value = vol || 0.08;
    s.connect(f); f.connect(g); g.connect(c.destination); s.start(t);
  }
  var SCALE = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66];
  window.Sfx = {
    setOn: function (v) { on = !!v; if (!on && ctx) ctx.suspend(); },
    isOn: function () { return on; },
    pause: function () { if (ctx && ctx.state === 'running') ctx.suspend(); },   // app went to the background
    resume: function () { if (on && ctx && ctx.state === 'suspended') ctx.resume(); },
    unlock: function () { ac(); },
    tap: function (i) { tone(SCALE[(i || 0) % 7], 0.09, 'triangle', 0.12); },
    pluck: function (i) { tone(SCALE[(i || 0) % 7] * 2, 0.04, 'sine', 0.03); },
    link: function (i) { var f = SCALE[(i || 0) % 7]; tone(f, 0.12, 'triangle', 0.14); tone(f * 1.5, 0.18, 'triangle', 0.12, 0.08); },
    fail: function () { tone(180, 0.22, 'square', 0.07, 0, 110); noise(0.12, 0.05, 0, 1500); },
    drop: function () { tone(330, 0.12, 'sine', 0.06, 0, 220); },
    click: function () { tone(880, 0.05, 'sine', 0.07); },
    win: function () { [0, 2, 4, 5].forEach(function (k, j) { tone(SCALE[k], 0.25, 'triangle', 0.13, j * 0.09); }); tone(SCALE[5] * 2, 0.5, 'sine', 0.08, 0.38); },
    coin: function () { tone(1318.5, 0.07, 'square', 0.04); tone(1760, 0.12, 'square', 0.04, 0.06); },
    shot: function () { tone(900 + Math.random() * 300, 0.04, 'triangle', 0.025, 0, 500); },
    hit: function () { noise(0.06, 0.05, 0, 600); },
    boom: function () { tone(120, 0.5, 'sawtooth', 0.12, 0, 40); noise(0.5, 0.12, 0, 200); },
    build: function () { tone(392, 0.08, 'square', 0.05); tone(523.25, 0.08, 'square', 0.05, 0.09); tone(659.25, 0.15, 'square', 0.05, 0.18); }
  };
})();
