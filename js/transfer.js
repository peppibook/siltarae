/* 실타래 수비대 - 「기록 옮기기」: the whole progress as one short text. No server: the player carries the text.
   SIL1. + base64url( version, numbers, stars, CRC-32 ). Not in it: names, dates, the lines of an unfinished puzzle, a running wave. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./econ.js'));
  else root.Transfer = factory(root.Econ);
})(typeof self !== 'undefined' ? self : this, function (Econ) {
  'use strict';
  var ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', BIG = 9e15;
  function crc(b) { var c = -1; for (var i = 0; i < b.length; i++) { c ^= b[i]; for (var k = 0; k < 8; k++) c = c & 1 ? c >>> 1 ^ 0xEDB88320 : c >>> 1; } return (c ^ -1) >>> 0; }
  function to64(b) { var s = ''; for (var i = 0; i < b.length; i += 3) { var n = b[i] << 16 | (b[i + 1] || 0) << 8 | (b[i + 2] || 0), k = Math.min(3, b.length - i); for (var j = 0; j <= k; j++) s += ABC.charAt(n >> (18 - 6 * j) & 63); } return s; }
  function from64(s) { var b = [], n = 0, bits = 0; for (var i = 0; i < s.length; i++) { n = (n << 6 | ABC.indexOf(s.charAt(i))) & 0xffffff; bits += 6; if (bits >= 8) { bits -= 8; b.push(n >> bits & 255); } } return s.length % 4 === 1 || (n & (1 << bits) - 1) ? null : b; }
  // every number of the record, in a fixed order: [where, smallest, largest]
  var F = [['yarn', 0, BIG], ['coins', 0, BIG], ['thread', 0, BIG], ['hints', 0, Econ.HINT_MAX], ['battle.wave', 1, 1e6], ['battle.best', 1, 1e6],
    ['battle.atk', 0, Econ.MAX.atk], ['battle.spd', 0, Econ.MAX.spd], ['battle.ring', 0, Econ.MAX.ring], ['battle.thr', 0, Econ.MAX.thr],
    ['village.mill', 1, Econ.VMAX], ['village.market', 1, Econ.VMAX], ['village.yard', 0, Econ.VMAX], ['village.tower', 0, Econ.VMAX], ['village.library', 0, Econ.VMAX], ['village.store', 1, Econ.VMAX],
    ['pend.coins', 0, BIG], ['pend.thread', 0, BIG], ['hintClock', 0, 1e6, 1000], ['stats.draws', 0, BIG], ['stats.strikes', 0, BIG], ['stats.wins', 0, BIG], ['stats.waves', 0, BIG]];
  function at(d, path, v) { var p = path.split('.'), o = p.length > 1 ? d[p[0]] : d, k = p[p.length - 1]; if (v !== undefined) o[k] = v; return o[k]; }
  function encode(d) {
    var b = [1], i, s = '';
    function num(v) { v = Math.floor(v); while (v > 127) { b.push(v % 128 + 128); v = Math.floor(v / 128); } b.push(v); }
    F.forEach(function (f) { var v = Math.max(f[1], Math.min(f[2], (+at(d, f[0]) || 0))); num(f[3] ? Math.round(v * f[3]) : v); });
    b.push((d.sound ? 1 : 0) + (d.guide ? 2 : 0)); num(d.run.top); num(d.run.s.length);
    for (i = 1; i <= 60; i++) s += Math.max(0, Math.min(3, d.solved[i] | 0));
    s += d.run.s;
    var runs = [], quads = []; // stars: runs of equal digits, or four per byte - whichever is shorter
    for (i = 0; i < s.length;) { var n = 1; while (n < 64 && s.charAt(i + n) === s.charAt(i)) n++; runs.push(+s.charAt(i) << 6 | n - 1); i += n; }
    for (i = 0; i < s.length; i += 4) quads.push(+s.charAt(i) << 6 | (+s.charAt(i + 1) || 0) << 4 | (+s.charAt(i + 2) || 0) << 2 | (+s.charAt(i + 3) || 0));
    b.push(runs.length < quads.length ? 1 : 0); b = b.concat(runs.length < quads.length ? runs : quads);
    var c = crc(b); b.push(c >>> 24, c >>> 16 & 255, c >>> 8 & 255, c & 255);
    return 'SIL1.' + to64(b);
  }
  // -> {data} or {why: 'none' (no code in the text) | 'newer' | 'two' | 'broken'}; fresh = an empty record to fill
  // The rule: people paste from a chat, so words before and after the code are fine - when the check number of the code found
  // in the text is right, the record is whole. A code ends at its first space or line break; only if that piece is not whole,
  // the lines are joined (a chat may break a long code over lines) and the check number decides again.
  // Two different codes in one text: we cannot know which one is meant, so neither is taken.
  function decode(text, fresh) {
    var t = String(text || '').replace(/[\u200b-\u200d\ufeff]+/g, ''), find = /SIL(\d+)\./g, at0 = [], m, i, got = null, name = '';
    if (!/SIL\d+\./.test(t)) t = t.replace(/\s+/g, '');
    while ((m = find.exec(t))) at0.push([m.index, m.index + m[0].length, m[1]]);
    if (!at0.length) return { why: 'none' };
    for (i = 0; i < at0.length; i++) {
      var part = t.slice(at0[i][1], i + 1 < at0.length ? at0[i + 1][0] : t.length), words = [/^[A-Za-z0-9_-]*/.exec(part)[0], /^[A-Za-z0-9_-]*/.exec(part.replace(/\s+/g, ''))[0]], r = null, w = '';
      if (at0[i][2] !== '1') { r = { why: 'newer' }; w = words[0] || '-'; } else for (var k = 0; k < 2 && !(r && r.data); k++) { w = words[k]; r = open(w, JSON.parse(JSON.stringify(fresh))); }
      if (i && w !== name) return { why: 'two' };
      got = w ? r : { why: 'none' }; name = w;
    }
    return got;
  }
  var LEAST = 33; // bytes of the smallest whole code: version 1, 23 numbers, flags, top, length, kind, one run of stars, CRC-32 4
  function open(word, fresh) {
    var b = from64(word); if (!b || b.length < LEAST) return { why: 'broken' };
    var c = b.splice(-4); if (crc(b) !== ((c[0] << 24 | c[1] << 16 | c[2] << 8 | c[3]) >>> 0) || b[0] !== 1) return { why: 'broken' };
    var p = 1, bad = false, d = fresh, i, s = '';
    function num() { var v = 0, k = 1, x; do { x = b[p++]; if (x === undefined || k > 1e16) { bad = true; return 0; } v += (x & 127) * k; k *= 128; } while (x > 127); return v; }
    F.forEach(function (f) { var v = num() / (f[3] || 1); if (!(v >= f[1] && v <= f[2])) bad = true; at(d, f[0], v); });
    var fl = b[p++]; d.sound = !!(fl & 1); d.guide = !!(fl & 2); d.run.top = num(); var len = num(), need = 60 + len;
    if (d.run.top < 60 || d.run.top >= 1e9 || len > 600 || len > d.run.top - 60) bad = true;
    var asRuns = b[p++]; while (!bad && s.length < need && p < b.length) { var x = b[p++]; if (asRuns) for (i = 0; i <= (x & 63); i++) s += x >> 6; else s += '' + (x >> 6) + (x >> 4 & 3) + (x >> 2 & 3) + (x & 3); }
    if (bad || s.length < need || p !== b.length) return { why: 'broken' };
    for (i = 1; i <= 60; i++) if (s.charAt(i - 1) !== '0') { d.solved[i] = +s.charAt(i - 1); d.firstClear[i] = true; }
    d.run.s = s.slice(60, need); if (d.run.top > 60 && Object.keys(d.solved).length < 60) return { why: 'broken' };
    return { data: d };
  }
  return { encode: encode, decode: decode };
});
