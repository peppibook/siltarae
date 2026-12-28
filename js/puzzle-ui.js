/* 실타래 수비대 - puzzle screen: drawing, red X, hint, win. Rules live in core.js. */
(function () {
  'use strict';
  var A = window.Art, Core = window.Core, C = Core.C;
  var cv, g, wrap, W = 300, dpr = 1;
  var level = null, pz = null, onWin = null, onState = null;
  var drawing = false, pointerId = null, live = null; // live = current finger point (board units)
  var fails = [], flash = null, hint = null, winT = 0, linkPulse = {}, particles = [];
  var raf = 0, visible = false;

  function init(opts) {
    cv = document.getElementById('board'); g = cv.getContext('2d'); wrap = document.getElementById('boardWrap');
    onWin = opts.onWin; onState = opts.onState;
    cv.addEventListener('pointerdown', down);
    cv.addEventListener('pointermove', move);
    cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', up);
    cv.addEventListener('lostpointercapture', function () { if (drawing) up(); });
    window.addEventListener('resize', resize);
  }

  function resize() {
    if (!visible) return;
    var cardW = wrap.parentNode.clientWidth - 24;
    var avail = window.innerHeight - 330; // header, card head, tools, tabs
    W = Math.max(240, Math.min(cardW, Math.max(260, avail), 560));
    wrap.style.width = W + 'px'; wrap.style.height = W + 'px';
    dpr = Math.min(3, window.devicePixelRatio || 1);
    cv.width = Math.round(W * dpr); cv.height = Math.round(W * dpr);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // {lines, order, strikes, hint}: what is needed to go on later. A line that is being drawn is left out; the old line it replaces is kept.
  function snapshot() {
    if (!pz) return null; var a = pz.active;
    return { lines: pz.lines.map(function (l, i) { l = l || (a && a.pair === i ? a.prev : null); return l ? l.map(function (q) { return [Math.round(q[0] * 1e4) / 1e4, Math.round(q[1] * 1e4) / 1e4]; }) : null; }), order: pz.history.map(function (h) { return h.pair; }), strikes: pz.strikes, hint: hint && !hint.fade ? hint.pair : -1 };
  }
  function goOn(s) { // lines were checked when they were drawn; here only: is it a line between the two dots of this colour?
    var n = 0, near = function (q, d) { return Core.dist(q[0], q[1], d.x, d.y) < 0.001; }, num = function (q) { return Array.isArray(q) && q.length === 2 && isFinite(q[0]) && isFinite(q[1]) && typeof q[0] === 'number' && typeof q[1] === 'number'; };
    if (!Array.isArray(s.lines) || s.lines.length !== pz.lines.length) return;
    s.lines.forEach(function (l, i) { if (!Array.isArray(l) || l.length < 2 || !l.every(num)) return; var a = pz.dots[2 * i], b = pz.dots[2 * i + 1], e = l[l.length - 1]; if ((near(l[0], a) && near(e, b)) || (near(l[0], b) && near(e, a))) { pz.lines[i] = l; n++; } });
    var seen = {}, o = Array.isArray(s.order) ? s.order.slice().reverse().filter(function (p) { return pz.lines[p] && !seen[p] && (seen[p] = 1); }).reverse() : [];
    for (var i = 0; i < pz.lines.length; i++) if (pz.lines[i] && !seen[i]) o.unshift(i);
    pz.history = o.map(function (p) { return { pair: p, prev: null }; });
    pz.strikes = s.strikes >= 0 ? Math.floor(s.strikes) : 0;
    if (level.sol[s.hint] && !pz.lines[s.hint]) hint = { pair: s.hint, t: performance.now(), pts: level.sol[s.hint] };
    if (n || pz.strikes || hint) toast('하던 그대로 이어서 해요');
  }
  function open(lv, saved) {
    level = lv; pz = new Core.Puzzle(lv); fails = []; flash = null; hint = null; winT = 0; linkPulse = {}; particles = []; drawing = false; live = null;
    if (saved) goOn(saved);
    visible = true; resize(); legend(); loop();
    if (pz.solved()) finish(); // closed in the moment after the last line
  }
  function blank() { close(); level = null; pz = null; drawing = false; visible = true; resize(); visible = false; g.clearRect(0, 0, W, W); var el = document.getElementById('legend'); if (el) el.innerHTML = ''; } // while a level is still being made
  function close() { visible = false; cancelAnimationFrame(raf); raf = 0; }

  function toBoard(e) { var r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; }

  function down(e) {
    if (!pz || winT) return;
    e.preventDefault(); Sfx.unlock();
    var p = toBoard(e), r = pz.begin(p[0], p[1]);
    if (!r.ok) { return; }
    drawing = true; pointerId = e.pointerId; live = p;
    try { cv.setPointerCapture(e.pointerId); } catch (x) { }
    if (hint && hint.pair === r.pair) hint.fade = performance.now();
    Sfx.tap(r.pair); kick();
  }
  function move(e) {
    if (!drawing || e.pointerId !== pointerId) return;
    e.preventDefault();
    var list = e.getCoalescedEvents ? e.getCoalescedEvents() : null;
    if (!list || !list.length) list = [e];
    for (var i = 0; i < list.length; i++) {
      var p = toBoard(list[i]); live = p;
      var before = pz.active ? pz.active.pts.length : 0;
      var r = pz.move(p[0], p[1]);
      if (r.fail) { failAt(r); return; }
      if (r.done) { linked(r.pair); return; }
      if (pz.active && pz.active.pts.length > before && pz.active.pts.length % 9 === 0) Sfx.pluck(pz.active.pair);
    }
    kick();
  }
  function up(e) {
    if (!drawing) return;
    if (e && e.pointerId !== undefined && e.pointerId !== pointerId) return;
    drawing = false; live = null;
    var r = pz.end();
    if (r.dropped) { Sfx.drop(); toast('같은 색 점까지 이어야 실이 남아요'); }
    kick(); state();
  }
  function failAt(r) {
    drawing = false; live = null;
    fails.push({ x: r.fail.x, y: r.fail.y, t: performance.now(), kind: r.fail.kind });
    flash = { pair: r.pair, t: performance.now(), pts: lastPts };
    Sfx.fail();
    toast(r.fail.kind === 'cross' ? '실끼리 겹치면 안 돼요' : r.fail.kind === 'dot' ? '다른 색 점을 지나갈 수 없어요' : '테두리 밖으로 나갈 수 없어요');
    if (navigator.vibrate) try { navigator.vibrate(30); } catch (x) { }
    kick(); state();
  }
  var lastPts = null;
  function linked(pair) {
    drawing = false; live = null;
    linkPulse[pair] = performance.now();
    Sfx.link(pair);
    if (hint && hint.pair === pair) hint = null;
    state(); legend();
    if (pz.solved()) finish();
    kick();
  }
  function finish() {
    var mine = pz; winT = performance.now(); burst(); kick();
    setTimeout(function () { if (pz !== mine || !winT) return; Sfx.win(); onWin && onWin(level, pz.strikes); }, 750);
  }
  function state() { onState && onState(pz); }

  function undo() { if (!pz || winT) return; if (pz.undo()) { Sfx.click(); legend(); state(); kick(); } else toast('되돌릴 실이 없어요'); }
  function restart() { if (!pz || winT) return; pz.restart(); pz.strikes = 0; hint = null; fails = []; Sfx.click(); legend(); state(); kick(); }
  // hint = the stored solution of one colour that is not connected yet (any order works: the lines never cross)
  function showHint() {
    if (!pz || winT) return false;
    var best = -1;
    for (var i = 0; i < pz.lines.length; i++) if (!pz.lines[i]) { best = i; break; }
    if (best < 0) return false;
    // a drawn line that crosses this solution must go: say so
    hint = { pair: best, t: performance.now(), pts: level.sol[best] };
    var blocked = false, probe = new Core.Puzzle(level);
    for (var k = 0; k < pz.lines.length; k++) probe.lines[k] = pz.lines[k];
    if (!probe.replayPath(level.sol[best]).ok) blocked = true;
    toast(blocked ? A.NAMES[best] + ' 실 길을 보여 줄게요. 길을 막은 실은 다시 그려요.' : A.NAMES[best] + ' 실은 이 길로 가요');
    kick();
    return true;
  }

  // ---------- drawing ----------
  function kick() { if (!raf && visible) raf = requestAnimationFrame(frame); }
  function loop() { kick(); }
  function frame(now) {
    raf = 0; if (!visible) return;
    render(now);
    var busy = drawing || fails.some(function (f) { return now - f.t < 1600; }) || (flash && now - flash.t < 500) || hint || winT || particles.length || Object.keys(linkPulse).some(function (k) { return now - linkPulse[k] < 600; });
    if (busy) kick();
  }
  function P(x) { return x * W; }
  function smoothPath(pts) {
    g.beginPath(); g.moveTo(P(pts[0][0]), P(pts[0][1]));
    if (pts.length === 2) { g.lineTo(P(pts[1][0]), P(pts[1][1])); return; }
    for (var i = 1; i < pts.length - 1; i++) {
      var mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2;
      g.quadraticCurveTo(P(pts[i][0]), P(pts[i][1]), P(mx), P(my));
    }
    var l = pts[pts.length - 1]; g.lineTo(P(l[0]), P(l[1]));
  }
  function yarn(pts, color, alpha) {
    if (!pts || pts.length < 2) return;
    g.save(); g.globalAlpha = alpha === undefined ? 1 : alpha;
    g.lineCap = 'round'; g.lineJoin = 'round';
    smoothPath(pts); g.strokeStyle = A.shade(color, -0.28); g.lineWidth = W * 0.03; g.stroke();
    smoothPath(pts); g.strokeStyle = color; g.lineWidth = W * 0.022; g.stroke();
    smoothPath(pts); g.setLineDash([W * 0.012, W * 0.018]); g.strokeStyle = 'rgba(255,255,255,.45)'; g.lineWidth = W * 0.007; g.stroke();
    g.restore();
  }
  function render(now) {
    g.clearRect(0, 0, W, W);
    // paper dots
    g.fillStyle = '#eef0f7';
    for (var y = 0.05; y < 1; y += 0.075) for (var x = 0.05; x < 1; x += 0.075) { g.beginPath(); g.arc(P(x), P(y), 1.2, 0, 6.283); g.fill(); }
    var S = level.shape;
    // outline: thick ink + stitches
    g.save(); g.beginPath(); g.moveTo(P(S[0][0]), P(S[0][1])); for (var i = 1; i < S.length; i++) g.lineTo(P(S[i][0]), P(S[i][1])); g.closePath();
    g.fillStyle = '#ffffff'; g.fill();
    g.lineJoin = 'round'; g.strokeStyle = '#2e3350'; g.lineWidth = W * 0.026; g.stroke();
    g.setLineDash([W * 0.016, W * 0.014]); g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = W * 0.005; g.stroke();
    g.restore();
    // hint ghost
    if (hint) {
      var hp = hint.pts, ha = hint.fade ? Math.max(0, 1 - (now - hint.fade) / 400) : 1;
      if (ha <= 0) hint = null;
      else {
        g.save(); g.globalAlpha = 0.55 * ha; g.lineCap = 'round'; g.lineJoin = 'round';
        smoothPath(hp); g.setLineDash([W * 0.02, W * 0.02]); g.lineDashOffset = -(now / 30) % (W * 0.04);
        g.strokeStyle = A.COLORS[hint.pair]; g.lineWidth = W * 0.02; g.stroke(); g.restore();
      }
    }
    // committed lines
    for (var k = 0; k < pz.lines.length; k++) if (pz.lines[k]) yarn(pz.lines[k], A.COLORS[k]);
    // active line + live tail to the finger
    if (pz.active) {
      var pts = pz.active.pts.slice(); lastPts = pts;
      if (live) pts.push(live);
      yarn(pts, A.COLORS[pz.active.pair]);
    }
    // refused line flashes red and fades
    if (flash) {
      var ft = (now - flash.t) / 500;
      if (ft >= 1) flash = null;
      else if (flash.pts) { g.save(); g.translate(Math.sin(ft * 40) * 3 * (1 - ft), 0); yarn(flash.pts, '#E8505B', 1 - ft); g.restore(); }
    }
    // dots
    var R = W * C.DOT_R * 1.1;
    for (var d = 0; d < pz.dots.length; d++) {
      var dot = pz.dots[d], col = A.COLORS[dot.pair], pulse = linkPulse[dot.pair] ? Math.max(0, 1 - (now - linkPulse[dot.pair]) / 600) : 0;
      var rr = R * (1 + 0.35 * Math.sin(pulse * Math.PI));
      if (winT) rr = R * (1 + 0.18 * Math.sin((now - winT) / 120 + d));
      g.beginPath(); g.arc(P(dot.x), P(dot.y) + 2, rr, 0, 6.283); g.fillStyle = 'rgba(30,40,80,.25)'; g.fill();
      g.beginPath(); g.arc(P(dot.x), P(dot.y), rr, 0, 6.283); g.fillStyle = col; g.fill();
      g.lineWidth = W * 0.007; g.strokeStyle = '#fff'; g.stroke();
      A.drawMark(g, A.MARKS[dot.pair], P(dot.x), P(dot.y), rr);
      if (drawing && pz.active && pz.active.target === dot) { g.beginPath(); g.arc(P(dot.x), P(dot.y), rr + W * 0.018 + Math.sin(now / 120) * 2, 0, 6.283); g.strokeStyle = col; g.lineWidth = 2.5; g.setLineDash([4, 4]); g.stroke(); g.setLineDash([]); }
    }
    // red X marks
    for (var f = fails.length - 1; f >= 0; f--) {
      var fx = fails[f], age = now - fx.t;
      if (age > 1600) { fails.splice(f, 1); continue; }
      var sc = age < 160 ? age / 160 * 1.25 : age < 260 ? 1.25 - (age - 160) / 400 : 1, al = age > 1300 ? 1 - (age - 1300) / 300 : 1, s = W * 0.034 * sc;
      g.save(); g.globalAlpha = al; g.translate(P(fx.x), P(fx.y)); g.lineCap = 'round';
      g.strokeStyle = '#fff'; g.lineWidth = W * 0.024; g.beginPath(); g.moveTo(-s, -s); g.lineTo(s, s); g.moveTo(s, -s); g.lineTo(-s, s); g.stroke();
      g.strokeStyle = '#E8505B'; g.lineWidth = W * 0.014; g.beginPath(); g.moveTo(-s, -s); g.lineTo(s, s); g.moveTo(s, -s); g.lineTo(-s, s); g.stroke();
      g.restore();
    }
    // win confetti
    for (var q = particles.length - 1; q >= 0; q--) {
      var pa = particles[q]; pa.vy += 0.0009; pa.x += pa.vx; pa.y += pa.vy; pa.r += pa.vr; pa.life--;
      if (pa.life <= 0) { particles.splice(q, 1); continue; }
      g.save(); g.translate(P(pa.x), P(pa.y)); g.rotate(pa.r); g.fillStyle = pa.c; g.fillRect(-4, -2, 8, 4); g.restore();
    }
  }
  function burst() {
    for (var i = 0; i < 90; i++) particles.push({ x: 0.5, y: 0.5, vx: (Math.random() - 0.5) * 0.03, vy: -Math.random() * 0.03 - 0.005, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4, c: A.COLORS[i % A.COLORS.length], life: 70 + Math.random() * 40 });
  }
  function legend() {
    var el = document.getElementById('legend'); if (!el || !pz) return;
    var h = '';
    for (var i = 0; i < level.pairs.length; i++) {
      h += '<span class="' + (pz.lines[i] ? 'done' : '') + '"><i style="background:' + A.COLORS[i] + '"><canvas width="16" height="16" data-m="' + i + '" style="position:absolute;inset:0"></canvas></i>' + A.NAMES[i] + '</span>';
    }
    el.innerHTML = h;
    var cs = el.querySelectorAll('canvas[data-m]');
    for (var j = 0; j < cs.length; j++) { var k = +cs[j].getAttribute('data-m'); A.drawMark(cs[j].getContext('2d'), A.MARKS[k], 8, 8, 8); }
  }
  var toastT = 0;
  function toast(msg, ms) {
    var t = document.getElementById('toast'); if (!t) return;
    t.textContent = msg; t.classList.add('on'); clearTimeout(toastT);
    toastT = setTimeout(function () { t.classList.remove('on'); }, ms || 1600);
  }

  window.PuzzleUI = { init: init, open: open, snapshot: snapshot, close: close, blank: blank, undo: undo, restart: restart, hint: showHint, toast: toast, resize: resize, get puzzle() { return pz; } };
})();
