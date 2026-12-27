/* 실타래 수비대 - endless levels: level 61, 62, 63 ... are made here, on the device, from their number alone.
   Same number + same GEN_VERSION = same level on every phone. So: no Math.random, no date, and no Math.sin/cos/hypot/pow
   (browsers may round those differently); only + - * / and Math.sqrt, which IEEE 754 fixes to the last bit.
   How: draw an outline, then lay the colours one after another - each new pair of dots is routed around the lines already there,
   so a solution exists by construction; at the end the game's own rules (core.js) replay it in stored and reverse order.
   NEVER change the result for a number that players already have: raise GEN_VERSION only together with a rule for old numbers. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./core.js'));
  else root.Gen = factory(root.Core);
})(typeof self !== 'undefined' ? self : this, function (Core) {
  'use strict';
  var GEN_VERSION = 1, FIRST = 61;
  var C = Core.C, dist = Core.dist, segPoint = Core.segPoint, segCross = Core.segCross, inPoly = Core.inPoly;
  var PI = 3.141592653589793, TAU = 6.283185307179586, R2 = 1.4142135623730951;
  var G = 100, CELL = 0.01, N = G * G;
  var WALL = 0.022, DOT_CLEAR = 0.06, PATH_CLEAR = 0.034, DOT_GAP = 0.132, MIN_PAIR = 0.26, IN_WALL = 0.075;

  // ---------- numbers ----------
  function rng(seed) { var a = seed >>> 0; return function () { a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function mix(a, b) { var h = Math.imul(a ^ 0x9E3779B9, 0x85EBCA6B) ^ Math.imul(b + 0x7F4A7C15 | 0, 0xC2B2AE35); h ^= h >>> 15; h = Math.imul(h, 0x2C1B3C6D); h ^= h >>> 12; h = Math.imul(h, 0x297A2D39); return (h ^ h >>> 15) >>> 0; }
  function r4(v) { return Math.round(v * 10000) / 10000; }
  function sin(x) { // Taylor series on -PI..PI: the same bits everywhere
    x = x - TAU * Math.floor((x + PI) / TAU);
    if (x > PI / 2) x = PI - x; else if (x < -PI / 2) x = -PI - x;
    var q = x * x, t = x, s = x;
    for (var k = 1; k <= 9; k++) { t = -t * q / ((2 * k) * (2 * k + 1)); s += t; }
    return s;
  }
  function cos(x) { return sin(x + PI / 2); }
  function abs(x) { return x < 0 ? -x : x; }

  // ---------- outlines ----------
  function polar(fn, n) { var o = []; for (var i = 0; i < n; i++) { var t = i / n * TAU, r = fn(t); o.push([r * cos(t), r * sin(t)]); } return o; }
  function dense(p, step) {
    var o = [];
    for (var i = 0; i < p.length; i++) { var a = p[i], b = p[(i + 1) % p.length], k = Math.max(1, Math.ceil(dist(a[0], a[1], b[0], b[1]) / step)); for (var j = 0; j < k; j++) o.push([a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k]); }
    return o;
  }
  // corners of a polygon rounded off (quadratic curve), for soft shapes
  function soft(p, amount) {
    var o = [], n = p.length;
    for (var i = 0; i < n; i++) {
      var a = p[(i + n - 1) % n], b = p[i], c = p[(i + 1) % n];
      var s = [b[0] + (a[0] - b[0]) * amount, b[1] + (a[1] - b[1]) * amount], e = [b[0] + (c[0] - b[0]) * amount, b[1] + (c[1] - b[1]) * amount];
      for (var k = 0; k <= 9; k++) { var t = k / 9, u = 1 - t; o.push([u * u * s[0] + 2 * u * t * b[0] + t * t * e[0], u * u * s[1] + 2 * u * t * b[1] + t * t * e[1]]); }
    }
    return dense(o, 0.07);
  }
  function half(right) { return right.concat(right.slice().reverse().map(function (q) { return [-q[0], q[1]]; })); } // right side top->bottom, mirrored
  var SHAPES = { // spin: may be turned freely; roomy: 6-7 colours fit
    circle: { roomy: 1, f: function () { return polar(function () { return 1; }, 120); } },
    egg: { roomy: 1, f: function () { return polar(function () { return 1; }, 120).map(function (q) { return [q[0] * 0.82 * (1 + 0.18 * q[1]), q[1]]; }); } },
    heart: { roomy: 1, f: function () { var o = []; for (var i = 0; i < 150; i++) { var t = i / 150 * TAU, s = sin(t); o.push([16 * s * s * s, -(13 * cos(t) - 5 * cos(2 * t) - 2 * cos(3 * t) - cos(4 * t))]); } return o; } },
    cloud: { roomy: 1, f: function (r) { var k = 5 + Math.floor(r() * 3), h = r() * TAU; return polar(function (t) { return 1 + 0.1 * cos(k * t + h); }, 160).map(function (q) { return [q[0] * 1.18, q[1]]; }); } },
    flower: { roomy: 1, spin: 1, f: function (r) { var k = 2 + Math.floor(r() * 3) / 2; return polar(function (t) { return 0.68 + 0.32 * abs(cos(k * t)); }, 180); } },
    star: { spin: 1, f: function (r) { var n = 5 + Math.floor(r() * 2), inn = 0.58 + r() * 0.1, v = []; for (var i = 0; i < 2 * n; i++) { var a = i * PI / n, q = i % 2 ? inn : 1; v.push([q * sin(a), -q * cos(a)]); } return dense(v, 0.06); } },
    drop: { roomy: 1, f: function () { var o = []; for (var i = 0; i < 140; i++) { var t = i / 140 * TAU; o.push([-sin(t) * sin(t / 2) * 1.1, -cos(t)]); } return o; } },
    house: { roomy: 1, f: function (r) { var e = -0.35 + r() * 0.4; return dense([[0, -1], [1, e], [1, 1], [-1, 1], [-1, e]], 0.07); } },
    peanut: { spin: 1, f: function (r) { var d = 0.2 + r() * 0.08; return polar(function (t) { return 1 - d + d * cos(2 * t); }, 150); } },
    shield: { roomy: 1, f: function () { var p = [[1, -1]]; for (var i = 1; i <= 24; i++) { var t = i / 24; p.push([1 - t * t * Math.sqrt(Math.sqrt(t)), -1 + 2.15 * sin(t * PI / 2)]); } return dense(half(p.slice(0, -1)).concat([]), 0.07); } },
    polygon: { roomy: 1, spin: 1, f: function (r) { var n = 5 + Math.floor(r() * 4), v = []; for (var i = 0; i < n; i++) v.push([sin(i * TAU / n), -cos(i * TAU / n)]); return dense(v, 0.07); } },
    fish: { f: function () { var o = []; for (var i = 0; i <= 70; i++) { var a = 0.5 + (TAU - 1) * i / 70; o.push([-0.2 + 0.8 * cos(a), 0.64 * sin(a)]); } return dense(o.concat([[1, -0.6], [0.78, 0], [1, 0.6]]), 0.07); } },
    crescent: { f: function (r) { var o = [], i, a, w = 0.05 + r() * 0.5, c = cos(w), k = sin(w); for (i = 0; i <= 80; i++) { a = 1.0154 + (TAU - 2.0308) * i / 80; o.push([cos(a), sin(a)]); } for (i = 1; i < 50; i++) { a = 4.6856 - 3.0881 * i / 50; o.push([0.55 + 0.85 * cos(a), 0.85 * sin(a)]); } return o.map(function (q) { return [q[0] * c + q[1] * k, q[1] * c - q[0] * k]; }); } },
    square: { roomy: 1, spin: 1, f: function (r) { return soft([[-1, -1], [1, -1], [1, 1], [-1, 1]], 0.14 + r() * 0.16); } },
    plus: { roomy: 1, spin: 1, f: function (r) { var a = 0.46 + r() * 0.1; return soft([[-a, -1], [a, -1], [a, -a], [1, -a], [1, a], [a, a], [a, 1], [-a, 1], [-a, a], [-1, a], [-1, -a], [-a, -a]], 0.2); } },
    cat: { roomy: 1, f: function () { var p = []; for (var i = 0; i <= 30; i++) { var a = -0.5 + (PI / 2 + 0.5) * i / 30; p.push([cos(a), 0.9 * sin(a) + 0.12]); } return dense(half([[0.3, -0.72], [0.82, -1.05]].concat(p.slice(0, -1))), 0.07); } },
    butterfly: { roomy: 1, f: function () { return soft(half([[0.14, -0.62], [0.75, -0.95], [1.05, -0.55], [0.72, 0.02], [0.92, 0.5], [0.6, 0.92], [0.14, 0.66]]), 0.3); } },
    mushroom: { f: function () { var p = [], i, a; for (i = 0; i <= 26; i++) { a = i / 26 * PI / 2; p.push([sin(a), -cos(a)]); } return dense(half(p.concat([[0.96, 0.18], [0.52, 0.24], [0.56, 0.92]])), 0.07); } },
    mitten: { f: function () { return soft([[-0.55, -1], [0.3, -1], [0.5, -0.5], [0.5, 0], [0.95, -0.3], [1.1, 0.1], [0.5, 0.65], [0.5, 1], [-0.6, 1], [-0.7, -0.4]], 0.3); } },
    bell: { roomy: 1, f: function () { return soft(half([[0.35, -1], [0.7, -0.6], [0.78, 0.35], [1, 0.8], [0.4, 0.95]]), 0.25); } },
    pebble: { roomy: 1, spin: 1, f: function (r) { var a = 0.05 + r() * 0.09, b = 0.04 + r() * 0.08, c = 0.02 + r() * 0.05, x = r() * TAU, y = r() * TAU, z = r() * TAU; return polar(function (t) { return 1 + a * cos(2 * t + x) + b * cos(3 * t + y) + c * cos(5 * t + z); }, 150); } }
  };
  var NAMES = Object.keys(SHAPES);
  function outline(name, r) {
    var S = SHAPES[name], p = S.f(r), i, a = S.spin ? r() * TAU : 0, c = cos(a), s = sin(a), mx = r() < 0.5 ? -1 : 1, sx = 0.88 + r() * 0.12, sy = 0.88 + r() * 0.12;
    var x0 = 9, x1 = -9, y0 = 9, y1 = -9;
    p = p.map(function (q) { var x = (q[0] * c - q[1] * s) * mx * sx, y = (q[0] * s + q[1] * c) * sy; return [x, y]; });
    for (i = 0; i < p.length; i++) { x0 = Math.min(x0, p[i][0]); x1 = Math.max(x1, p[i][0]); y0 = Math.min(y0, p[i][1]); y1 = Math.max(y1, p[i][1]); }
    var k = 0.86 / Math.max(x1 - x0, y1 - y0), o = [];
    for (i = 0; i < p.length; i++) { var q = [r4(0.5 + (p[i][0] - (x0 + x1) / 2) * k), r4(0.5 + (p[i][1] - (y0 + y1) / 2) * k)], l = o[o.length - 1]; if (!l || l[0] !== q[0] || l[1] !== q[1]) o.push(q); }
    if (o.length > 1 && o[0][0] === o[o.length - 1][0] && o[0][1] === o[o.length - 1][1]) o.pop();
    return o;
  }

  // ---------- grid ----------
  function cellOf(x, y) { return Math.min(G - 1, Math.max(0, Math.floor(y * G))) * G + Math.min(G - 1, Math.max(0, Math.floor(x * G))); }
  function stamp(grid, pts, rad, v) {
    var r = Math.ceil(rad * G) + 1, rr = rad * rad;
    for (var k = 0; k < pts.length; k++) {
      var x = pts[k][0], y = pts[k][1], ci = Math.floor(x * G), cj = Math.floor(y * G);
      for (var j = Math.max(0, cj - r); j <= Math.min(G - 1, cj + r); j++) for (var i = Math.max(0, ci - r); i <= Math.min(G - 1, ci + r); i++) {
        var dx = (i + 0.5) * CELL - x, dy = (j + 0.5) * CELL - y; if (dx * dx + dy * dy < rr) grid[j * G + i] = v;
      }
    }
  }
  function insideGrid(poly) { // row by row: cells whose centre is inside
    var g = new Uint8Array(N);
    for (var j = 0; j < G; j++) {
      var y = (j + 0.5) * CELL, xs = [];
      for (var i = 0, k = poly.length - 1; i < poly.length; k = i++) { var a = poly[i], b = poly[k]; if ((a[1] > y) !== (b[1] > y)) xs.push((b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]); }
      xs.sort(function (p, q) { return p - q; });
      for (var m = 0; m + 1 < xs.length; m += 2) for (i = Math.max(0, Math.ceil(xs[m] * G - 0.5)); i < G && (i + 0.5) * CELL < xs[m + 1]; i++) g[j * G + i] = 1;
    }
    return g;
  }
  function resample(pts, step) {
    var out = [pts[0]], carry = 0;
    for (var k = 1; k < pts.length; k++) {
      var a = pts[k - 1], b = pts[k], L = dist(a[0], a[1], b[0], b[1]), d = step - carry;
      while (d <= L) { var t = d / L; out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); d += step; }
      carry = L - (d - step);
    }
    var last = pts[pts.length - 1], o = out[out.length - 1], e = dist(o[0], o[1], last[0], last[1]);
    if (e > 1e-9) { if (e < step * 0.4 && out.length > 1) out[out.length - 1] = last; else out.push(last); }
    return out;
  }
  var gs = new Float64Array(N), came = new Int32Array(N), closed = new Uint8Array(N), hf = new Float64Array(N * 8), hi = new Int32Array(N * 8);
  var DX = [1, -1, 0, 0, 1, 1, -1, -1], DY = [0, 0, 1, -1, 1, -1, 1, -1];
  function astar(free, s, g) {
    gs.fill(Infinity); came.fill(-1); closed.fill(0);
    var n = 0, gx = g % G, gy = (g / G) | 0;
    function h(i) { var dx = i % G - gx, dy = ((i / G) | 0) - gy; return Math.sqrt(dx * dx + dy * dy); }
    function push(f, i) { var c = n++; while (c > 0) { var p = (c - 1) >> 1; if (hf[p] <= f) break; hf[c] = hf[p]; hi[c] = hi[p]; c = p; } hf[c] = f; hi[c] = i; }
    function pop() { var top = hi[0]; n--; if (n > 0) { var f = hf[n], v = hi[n], c = 0; for (;;) { var l = 2 * c + 1; if (l >= n) break; if (l + 1 < n && hf[l + 1] < hf[l]) l++; if (hf[l] >= f) break; hf[c] = hf[l]; hi[c] = hi[l]; c = l; } hf[c] = f; hi[c] = v; } return top; }
    gs[s] = 0; push(h(s), s);
    while (n > 0) {
      var c = pop(); if (closed[c]) continue; closed[c] = 1;
      if (c === g) { var p = []; for (var k = g; k !== -1; k = came[k]) p.push(k); return p.reverse(); }
      var cx = c % G, cy = (c / G) | 0;
      for (var d = 0; d < 8; d++) {
        var nx = cx + DX[d], ny = cy + DY[d]; if (nx < 0 || ny < 0 || nx >= G || ny >= G) continue;
        var q = ny * G + nx; if (!free[q] || closed[q]) continue;
        if (d > 3 && (!free[cy * G + nx] || !free[ny * G + cx])) continue;
        var ng = gs[c] + (d > 3 ? R2 : 1); if (ng < gs[q]) { gs[q] = ng; came[q] = c; push(ng + h(q), q); }
      }
    }
    return null;
  }
  var stack = new Int32Array(N);
  function regions(base, lines, dotBlock) { // label of every open cell; cells of different labels cannot be joined
    var lab = new Int16Array(N), n = 0;
    for (var s = 0; s < N; s++) {
      if (lab[s] || !base[s] || lines[s] || dotBlock[s]) continue;
      var top = 0; lab[s] = ++n; stack[top++] = s;
      while (top) { var c = stack[--top], x = c % G; for (var d = 0; d < 4; d++) { if ((d === 0 && x === G - 1) || (d === 1 && x === 0)) continue; var q = c + DX[d] + G * DY[d]; if (q < 0 || q >= N || lab[q] || !base[q] || lines[q] || dotBlock[q]) continue; lab[q] = n; stack[top++] = q; } }
    }
    return lab;
  }
  function labelNear(lab, x, y) { // label at a point; dots on the outline look a little inward
    var ci = Math.floor(x * G), cj = Math.floor(y * G), best = 99, l = 0;
    for (var j = Math.max(0, cj - 3); j <= Math.min(G - 1, cj + 3); j++) for (var i = Math.max(0, ci - 3); i <= Math.min(G - 1, ci + 3); i++) { var v = lab[j * G + i], e = (i - ci) * (i - ci) + (j - cj) * (j - cj); if (v && e < best) { best = e; l = v; } }
    return l;
  }
  function los(free, a, b) {
    var n = Math.max(1, Math.ceil(dist(a[0], a[1], b[0], b[1]) / 0.004));
    for (var k = 0; k <= n; k++) { var t = k / n; if (!free[cellOf(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)]) return false; }
    return true;
  }
  function chaikin(pts, it) {
    for (var k = 0; k < it; k++) { var o = [pts[0]]; for (var i = 0; i < pts.length - 1; i++) { var a = pts[i], b = pts[i + 1]; o.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); } o.push(pts[pts.length - 1]); pts = o; }
    return pts;
  }
  function round(p) { return p.map(function (q) { return [r4(q[0]), r4(q[1])]; }); }
  function route(free, a, b) { // -> [smooth, raw] or null
    var cells = astar(free, cellOf(a[0], a[1]), cellOf(b[0], b[1])); if (!cells) return null;
    var pts = cells.map(function (c) { return [((c % G) + 0.5) * CELL, (((c / G) | 0) + 0.5) * CELL]; });
    if (pts.length < 2) return null;
    pts[0] = a; pts[pts.length - 1] = b;
    var pulled = [pts[0]], i = 0;
    while (i < pts.length - 1) { var j = pts.length - 1; while (j > i + 1 && !los(free, pts[i], pts[j])) j -= (j - i > 24 ? 3 : 1); if (j <= i) j = i + 1; pulled.push(pts[j]); i = j; }
    return [round(resample(chaikin(pulled, 3), 0.02)), round(resample(pulled, 0.02))];
  }
  var LINE_GAP = 0.016;
  function tight(p, others) { // true = this line runs closer to another one than a finger-drawn line should
    for (var o = 0; o < others.length; o++) { var q = others[o]; for (var i = 0; i < p.length; i++) for (var j = 1; j < q.length; j++) { var x = p[i], a = q[j - 1], b = q[j]; if (abs(x[0] - a[0]) > 0.05 || abs(x[1] - a[1]) > 0.05) continue; if (segPoint(a[0], a[1], b[0], b[1], x[0], x[1]).d < LINE_GAP) return true; } }
    return false;
  }
  function pathLen(p) { var L = 0; for (var i = 1; i < p.length; i++) L += dist(p[i - 1][0], p[i - 1][1], p[i][0], p[i][1]); return L; }

  // how many straight connections would break a rule (same count as tools/gen_levels.js used for the first 60); also: how many colours cannot go straight
  function blocks(lv) {
    var P = lv.pairs, b = 0, bent = {}, i, j, k;
    for (i = 0; i < P.length; i++) for (j = i + 1; j < P.length; j++) if (segCross(P[i].a[0], P[i].a[1], P[i].b[0], P[i].b[1], P[j].a[0], P[j].a[1], P[j].b[0], P[j].b[1])) { b++; bent[i] = bent[j] = 1; }
    for (i = 0; i < P.length; i++) {
      for (j = 0; j < P.length; j++) if (i !== j) for (k = 0; k < 2; k++) { var d = k ? P[j].b : P[j].a; if (segPoint(P[i].a[0], P[i].a[1], P[i].b[0], P[i].b[1], d[0], d[1]).d < C.FOREIGN_R * 1.4) { b++; bent[i] = 1; } }
      for (k = 1; k < 30; k++) { var t = k / 30; if (!inPoly(lv.shape, P[i].a[0] + (P[i].b[0] - P[i].a[0]) * t, P[i].a[1] + (P[i].b[1] - P[i].a[1]) * t)) { b++; bent[i] = 1; break; } }
    }
    return { b: b, bent: Object.keys(bent).length };
  }

  // ---------- what level n should be ----------
  // Ten-level wave: easy ones between hard ones. Difficulty rises a little until about level 260 and then stays there for ever.
  var WAVE = [0.15, 0.45, 0.65, 0.3, 0.75, 0.55, 0.9, 0.2, 0.7, 1];
  function shuffled(block) { var r = rng(mix(block, 7000 + GEN_VERSION)), a = NAMES.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function shapeName(n) { // every outline kind once per block, order changes from block to block, never twice in a row
    var m = NAMES.length, k = n - FIRST, bl = Math.floor(k / m), a = shuffled(bl);
    if (bl > 0) { var last = shuffled(bl - 1)[m - 1]; if (a[0] === last) { a[0] = a[1]; a[1] = last; } }
    return a[k % m];
  }
  function spec(n) {
    var w = WAVE[(n - FIRST) % 10], grow = Math.min(1, (n - FIRST) / 200), d = w * (0.75 + 0.25 * grow), name = shapeName(n);
    var colors = d < 0.25 ? 4 : d < 0.5 ? 5 : d < 0.72 ? 6 : 7;
    if (!SHAPES[name].roomy) colors = Math.min(colors, 5);
    return { n: n, shape: name, colors: colors, d: d, minB: [0, 0, 0, 0, 3, 5, 7, 9][colors] + Math.round(d * 2), minBent: colors - 1 - (d < 0.5 ? 1 : 0), minDetour: 1.12 + 0.16 * d };
  }

  // ---------- one try ----------
  // A generator function: it stops (yield) after each small piece of work, so the screen never has to wait for it.
  function* attempt(sp, seed) {
    var r = rng(seed), poly = outline(sp.shape, r), dots = [], pairs = [], sol = [], i, k;
    var ring = resample(poly.concat([poly[0]]), 0.008), inside = insideGrid(poly);
    var base = inside.slice(); stamp(base, ring, WALL, 0);
    var room = inside.slice(); stamp(room, ring, IN_WALL, 0);      // where inner dots may go
    var near = new Uint8Array(N);                                    // 1 = too close to a line for a new dot
    var lines = new Uint8Array(N), dotBlock = new Uint8Array(N);
    yield 0;
    function spot() {
      for (var g = 0; g < 60; g++) {
        var x, y, e = 0;
        if (r() < 0.45) { var q = ring[Math.floor(r() * ring.length)]; x = q[0]; y = q[1]; e = 1; }
        else { x = 0.08 + r() * 0.84; y = 0.08 + r() * 0.84; if (!room[cellOf(x, y)]) continue; }
        x = r4(x); y = r4(y);
        if (near[cellOf(x, y)]) continue;
        for (var j = 0; j < dots.length && dist(dots[j][0], dots[j][1], x, y) >= DOT_GAP; j++);
        if (j === dots.length) return [x, y, e];
      }
      return null;
    }
    for (k = 0; k < sp.colors; k++) {
      // several wishes for this pair; the one whose straight way is blocked most comes first (first pair: middle length).
      // A line from edge to edge cuts the board in two, so that is mostly left to the last colours.
      var wish = [], lab = regions(base, lines, dotBlock);
      yield 0;
      for (i = 0; i < 60 && wish.length < 26; i++) {
        var a = spot(), b = spot(); if (!a || !b) continue;
        var L = dist(a[0], a[1], b[0], b[1]); if (L < MIN_PAIR) continue;
        var la = labelNear(lab, a[0], a[1]); if (!la || la !== labelNear(lab, b[0], b[1])) continue;
        var s = r() * 1.2 + (k ? 0 : -3 * abs(L - 0.45)); if (a[2] && b[2] && k < sp.colors - 2) s -= 2.5;
        for (var j = 0; j < pairs.length; j++) {
          var P = pairs[j]; if (segCross(a[0], a[1], b[0], b[1], P.a[0], P.a[1], P.b[0], P.b[1])) s += 1;
          if (segPoint(a[0], a[1], b[0], b[1], P.a[0], P.a[1]).d < 0.04) s += 0.6; if (segPoint(a[0], a[1], b[0], b[1], P.b[0], P.b[1]).d < 0.04) s += 0.6;
        }
        wish.push({ a: [a[0], a[1]], b: [b[0], b[1]], L: L, s: s, i: i });
      }
      wish.sort(function (p, q) { return q.s - p.s || p.i - q.i; });
      yield 0;
      var done = false;
      for (i = 0; i < wish.length && i < 5 && !done; i++) {
        var w = wish[i], free = base.slice();
        stamp(free, [w.a, w.b], C.OWN_ZONE * 0.85, 1);
        for (j = 0; j < N; j++) if (lines[j] || dotBlock[j]) free[j] = 0;
        var c0 = cellOf(w.a[0], w.a[1]), c1 = cellOf(w.b[0], w.b[1]); free[c0] = 1; free[c1] = 1;
        var cand = route(free, w.a, w.b);
        yield 0;
        if (!cand) continue;
        if (pathLen(cand[1]) > 2.6) continue; // a line that wanders over the whole board is no fun
        var lv = { shape: poly, pairs: pairs.concat([{ c: k, a: w.a, b: w.b }]) };
        for (j = 0; j < 2 && !done; j++) {
          var pz = new Core.Puzzle(lv); for (var m = 0; m < sol.length; m++) pz.lines[m] = sol[m];
          if (tight(cand[j], sol)) continue;
          if (pz.replayPath(cand[j]).ok) { done = true; pairs = lv.pairs; sol.push(cand[j]); }
          yield 0;
        }
      }
      if (!done) return null;
      var full = resample(sol[k], 0.008), pr = pairs[k];
      stamp(lines, full, PATH_CLEAR, 1); stamp(near, full, DOT_CLEAR, 1); stamp(dotBlock, [pr.a, pr.b], DOT_CLEAR, 1);
      dots.push(pr.a, pr.b);
      yield 0;
    }
    // colours handed out at random, so the order of making gives nothing away
    var perm = []; for (i = 0; i < pairs.length; i++) perm.push(i);
    for (i = perm.length - 1; i > 0; i--) { j = Math.floor(r() * (i + 1)); k = perm[i]; perm[i] = perm[j]; perm[j] = k; }
    var P2 = [], S2 = []; for (i = 0; i < perm.length; i++) { P2.push({ c: i, a: pairs[perm[i]].a, b: pairs[perm[i]].b }); S2.push(sol[perm[i]]); }
    var order = []; for (i = 0; i < perm.length; i++) order.push(perm.indexOf(i));
    var out = { id: sp.n, name: sp.shape, shape: poly, pairs: P2, sol: S2, order: order }, bl = blocks(out), direct = 0, len = 0;
    for (i = 0; i < P2.length; i++) { direct += dist(P2[i].a[0], P2[i].a[1], P2[i].b[0], P2[i].b[1]); len += pathLen(S2[i]); }
    out.B = bl.b; out.bent = bl.bent; out.detour = r4(len / direct);
    return out;
  }
  function* proven(lv) { // the game's own rules, stored order and reverse order, no strike
    for (var pass = 0; pass < 2; pass++) {
      var pz = new Core.Puzzle(lv), n = lv.pairs.length;
      for (var i = 0; i < n; i++) { if (!pz.replayPath(lv.sol[pass ? n - 1 - i : lv.order[i]]).ok) return false; yield 0; }
      if (!pz.solved() || pz.strikes) return false;
    }
    return true;
  }
  // Last resort (not reached once in the measured levels): a hand-checked level changed by the number alone. Neighbours take different
  // sources, a source comes back turned or mirrored another way, some colours are left out, and the dots move inwards along their own
  // stored lines. A shorter piece of a good line is still a good line; the game's rules replay the result all the same.
  function* fallback(sp, base) {
    var pool = base.filter(function (l) { return l.pairs.length >= 4; }), m = pool.length, step = 7, k = sp.n - FIRST, i, j;
    while (gcd(step, m) > 1) step++;
    var src = pool[(k * step) % m], turn = ((k % m) + 3 * Math.floor(k / m)) % 8;
    var f = function (q) { var x = q[0], y = q[1], z; if (turn & 1) x = r4(1 - x); if (turn & 2) y = r4(1 - y); if (turn & 4) { z = x; x = y; y = z; } return [x, y]; };
    var shape = src.shape.map(f), ring = resample(shape.concat([shape[0]]), 0.008), all = src.sol.map(function (l) { return l.map(f); });
    for (var t = 0; t < 40; t++) {
      var r = rng(mix(sp.n, 9000 + GEN_VERSION + t * 16)), ids = [];
      for (i = 0; i < all.length; i++) ids.push(i);
      for (i = ids.length - 1; i > 0; i--) { j = Math.floor(r() * (i + 1)); var z = ids[i]; ids[i] = ids[j]; ids[j] = z; }
      ids = ids.slice(0, Math.max(4, Math.min(sp.colors, ids.length)));
      var lines = ids.map(function (q) { return all[q]; }), reach = t < 30 ? 0.4 : 0; // the last tries keep the dots where they were
      for (i = 0; i < lines.length * 2 && reach; i++) {
        var c = i >> 1, L = lines[c].slice(); if (i & 1) L.reverse();
        for (var g = 0; g < 6; g++) {
          var cut = 2 + Math.floor(r() * reach * L.length), d = L[cut], ok = L.length - cut > 8 && dist(d[0], d[1], L[L.length - 1][0], L[L.length - 1][1]) >= MIN_PAIR;
          for (j = 0; ok && j < ring.length; j++) if (dist(ring[j][0], ring[j][1], d[0], d[1]) < IN_WALL) ok = false;
          for (j = 0; ok && j < lines.length; j++) {
            if (j === c) continue; var o = lines[j], e = o[o.length - 1];
            if (dist(o[0][0], o[0][1], d[0], d[1]) < DOT_GAP || dist(e[0], e[1], d[0], d[1]) < DOT_GAP) ok = false;
            for (var q = 1; ok && q < o.length; q++) if (segPoint(o[q - 1][0], o[q - 1][1], o[q][0], o[q][1], d[0], d[1]).d < 0.042) ok = false;
          }
          if (ok) { L = L.slice(cut); if (i & 1) L.reverse(); lines[c] = L; break; }
        }
      }
      yield 0;
      var lv = { id: sp.n, name: src.name, shape: shape, pairs: [], sol: lines, order: [], fallback: true }, direct = 0, len = 0;
      for (i = 0; i < lines.length; i++) { var A = lines[i][0], B = lines[i][lines[i].length - 1]; lv.pairs.push({ c: i, a: A, b: B }); lv.order.push(i); direct += dist(A[0], A[1], B[0], B[1]); len += pathLen(lines[i]); }
      if (yield* proven(lv)) { var bl = blocks(lv); lv.B = bl.b; lv.bent = bl.bent; lv.detour = r4(len / direct); return lv; }
    }
    throw new Error('no level ' + sp.n);
  }
  function gcd(a, b) { while (b) { var t = a % b; a = b; b = t; } return a; }
  var TRIES = 30;
  // opt.fail (tests only): behave as if every try failed
  function* make(n, base, opt) {
    var sp = spec(n), best = null, bestS = -1e9, t = 0;
    for (; t < TRIES && !(opt && opt.fail); t++) {
      var lv = yield* attempt(sp, mix(n, GEN_VERSION * 1000 + t)); if (!lv) continue;
      var miss = Math.max(0, sp.minB - lv.B) + 1.5 * Math.max(0, sp.minBent - lv.bent) + 8 * Math.max(0, sp.minDetour - lv.detour) + 4 * Math.max(0, lv.detour - 2.1);
      if (-miss > bestS && (yield* proven(lv))) { best = lv; bestS = -miss; }
      if (bestS === 0) { t++; break; }
    }
    if (!best) best = yield* fallback(sp, base);
    best.tries = t; best.v = GEN_VERSION;
    return best;
  }
  function makeNow(n, base, opt) { var it = make(n, base, opt), s; do s = it.next(); while (!s.done); return s.value; }

  return { VERSION: GEN_VERSION, FIRST: FIRST, NAMES: NAMES, spec: spec, make: make, makeNow: makeNow, outline: outline, rng: rng, sin: sin };
});
