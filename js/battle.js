/* 실타래 수비대 - BATTLE: rings of yarn-ball soldiers shoot an ink boss (먹물이). Endless waves, upgrades with coins. Canvas, drawn by code. */
(function () {
  'use strict';
  var E = window.Econ, A = window.Art;
  var W = 360, H = 410, BX = W / 2, BY = 112, CX = W / 2, CY = 318;
  var el, cv, g, raf = 0, visible = false, last = 0, dpr = 1;
  var mode = 'idle';            // idle | fight | won | lost | paused (a wave that was running when the game was closed)
  var hp = 0, maxHp = 1, tLeft = E.WAVE_TIME, auto = true, nextAt = 0, clock = 0;
  var men = [], shots = [], drops = [], pops = [], bits = [];
  var flash = 0, shake = 0, dropTimer = 4, lastShotSfx = 0, dmgAcc = 0, popT = 0;
  var kept = 0;
  var fps = { frames: 0, t0: 0, now: 0, min: 999, samples: [] };
  var speed = 1; // test hook only (Battle.test.speed)
  var FONT = '', bg = null, sprites = {}, work = { n: 0, sum: 0, max: 0, last: [] };
  function off(w, h) { var c = document.createElement('canvas'); c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); var x = c.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); return { c: c, g: x }; }
  function sprite(col) { // one soldier picture per colour, drawn once
    var key = col; if (sprites[key]) return sprites[key];
    var o = off(26, 30), r = 9.5, x = 13, y = 17, q = o.g;
    q.fillStyle = col; q.beginPath(); q.arc(x, y, r, 0, 6.283); q.fill();
    q.strokeStyle = 'rgba(0,0,0,.22)'; q.lineWidth = 1.2; q.beginPath(); q.moveTo(x - r * 0.8, y - 2); q.quadraticCurveTo(x, y - r * 0.9, x + r * 0.8, y); q.moveTo(x - r * 0.5, y + r * 0.6); q.quadraticCurveTo(x + 1, y - 2, x + r * 0.7, y + r * 0.5); q.stroke();
    q.fillStyle = '#8f9bb3'; q.beginPath(); q.moveTo(x - r * 0.85, y - r * 0.25); q.quadraticCurveTo(x, y - r * 1.55, x + r * 0.85, y - r * 0.25); q.closePath(); q.fill();
    q.fillStyle = '#1d2233';
    if (col === '#9aa0b5') { q.font = '700 9px sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText('x x', x, y + 2); }
    else { q.beginPath(); q.arc(x - 3, y + 1, 1.5, 0, 6.283); q.arc(x + 3, y + 1, 1.5, 0, 6.283); q.fill(); }
    return (sprites[key] = o.c);
  }
  function background() { // sky, rug, shadows of the 64 places: drawn once per size
    var o = off(W, H), q = o.g, sky = q.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#fff6e3'); sky.addColorStop(1, '#fffdf6'); q.fillStyle = sky; q.fillRect(0, 0, W, H);
    q.fillStyle = '#cfe9c0'; q.beginPath(); q.ellipse(CX, CY + 6, 186, 92, 0, 0, 6.283); q.fill();
    q.strokeStyle = 'rgba(255,255,255,.55)'; q.lineWidth = 2; q.setLineDash([6, 6]); q.beginPath(); q.ellipse(CX, CY + 6, 176, 84, 0, 0, 6.283); q.stroke(); q.setLineDash([]);
    q.strokeStyle = '#8a5a3c'; q.lineWidth = 4; q.beginPath(); q.moveTo(CX, CY + 10); q.lineTo(CX, CY - 46); q.stroke();
    return o.c;
  }
  var $ = function (id) { return document.getElementById(id); };
  function D() { return App.data; }
  function B() { return D().battle; }

  function layout() {
    var a = E.army(B(), D().yarn, D().village), n = a.field, out = [];
    for (var i = 0; i < n; i++) {
      var ring = Math.floor(i / 8), k = i % 8, rx = 40 + ring * 19, ry = rx * 0.42;
      var ang = Math.PI + (k + 0.5) / 8 * Math.PI * 2 + ring * 0.37;
      var old = men[i];
      out.push({ x: CX + Math.cos(ang) * rx, y: CY + Math.sin(ang) * ry, c: A.COLORS[i % A.COLORS.length], cd: old ? old.cd : Math.random(), stun: 0, hop: Math.random() * 6 });
    }
    out.sort(function (p, q) { return p.y - q.y; });
    men = out;
    return a;
  }

  function bossColor(w) { var cs = ['#2b2d4a', '#3a2350', '#1f3a4a', '#4a2b2b', '#2b4a33']; return cs[(w - 1) % cs.length]; }

  function startWave() {
    var a = layout();
    if (a.field <= 0) { App.toast('퍼즐을 풀어 실뭉치 병사를 먼저 모아요'); return; }
    maxHp = E.bossHp(B().wave); hp = maxHp; tLeft = E.WAVE_TIME; mode = 'fight';
    shots = []; drops = []; pops = []; bits = []; dropTimer = 3.5; dmgAcc = 0; popT = 0;
    for (var i = 0; i < men.length; i++) men[i].stun = 0;
    keep(); App.save();
    Sfx.unlock(); Sfx.click(); ui();
  }
  // a running wave is written down every second; after closing it goes on with the same boss health and the same seconds
  function keep() { if (mode === 'fight') D().fight = { wave: B().wave, hp: hp, t: tLeft }; else if (mode !== 'paused') D().fight = null; }
  function pick() {
    var f = D().fight; if (!f) return; var full = E.bossHp(B().wave);
    if (f.wave !== B().wave || !(f.hp > 0 && f.hp <= full && f.t > 0 && f.t <= E.WAVE_TIME)) { D().fight = null; return; }
    mode = 'paused'; maxHp = full; hp = f.hp; tLeft = f.t;
    banner('하던 물결 ' + f.wave, '먹물이 체력과 남은 ' + Math.ceil(tLeft) + '초가 하던 그대로예요. 잃은 것은 없어요.');
  }
  function resume() { layout(); if (!men.length) return; shots = []; drops = []; pops = []; bits = []; dropTimer = 3.5; mode = 'fight'; Sfx.unlock(); Sfx.click(); ui(); }
  function winWave() {
    var w = B().wave, c = E.waveCoins(w), th = E.waveThread(w);
    D().coins += c; D().thread += th; D().stats.waves = (D().stats.waves || 0) + 1;
    B().wave = w + 1; B().best = Math.max(B().best, B().wave);
    D().fight = null; App.save(); mode = 'won'; nextAt = clock + 1.8; Sfx.boom(); setTimeout(function () { Sfx.coin(); }, 350);
    for (var i = 0; i < 46; i++) { var a = Math.random() * 6.283, s = 60 + Math.random() * 180; bits.push({ x: BX, y: BY, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60, life: 1 + Math.random() * 0.6, r: 3 + Math.random() * 6 }); }
    banner('물결 ' + w + ' 승리!', '동전 +' + c + (th ? ' · 실타래 +' + th : ''));
    ui();
  }
  function loseWave() {
    mode = 'lost'; D().fight = null; App.save(); Sfx.fail();
    banner('시간이 다 됐어요', '아래에서 강화하거나, 마을 훈련장·망루를 올리거나, 퍼즐로 병사를 모아 다시 도전해요');
    ui();
  }
  function banner(t, s) { var b = $('btBanner'); b.innerHTML = '<b>' + t + '</b><span>' + s + '</span>'; b.classList.remove('hidden'); b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); }

  function step(dt) {
    clock += dt;
    if (mode === 'won' && clock >= nextAt) { $('btBanner').classList.add('hidden'); if (auto && visible) startWave(); else { mode = 'idle'; ui(); } }
    var a = E.army(B(), D().yarn, D().village);
    if (mode === 'fight') {
      tLeft -= dt; if (clock - kept > 1) { kept = clock; keep(); Save.save(); }
      for (var i = 0; i < men.length; i++) {
        var m = men[i];
        if (m.stun > 0) { m.stun -= dt; continue; }
        m.cd -= dt * a.rate;
        if (m.cd <= 0) {
          m.cd += 1;
          var ox = (Math.random() - 0.5) * 80;
          shots.push({ x0: m.x, y0: m.y - 8, cx: (m.x + BX) / 2 + ox, cy: Math.min(m.y, BY) - 40 - Math.random() * 40, t: 0, d: 0.32 + Math.random() * 0.12, c: m.c, dmg: a.dmg });
          if (clock - lastShotSfx > 0.07) { Sfx.shot(); lastShotSfx = clock; }
        }
      }
      dropTimer -= dt;
      if (dropTimer <= 0 && men.length) {
        dropTimer = 5 + Math.random() * 2;
        var tg = men[Math.floor(Math.random() * men.length)];
        drops.push({ x0: BX, y0: BY + 30, tx: tg.x, ty: tg.y, t: 0, d: 0.9, m: tg });
      }
      if (tLeft <= 0 && hp > 0) loseWave();
    }
    for (var s = shots.length - 1; s >= 0; s--) {
      var sh = shots[s]; sh.t += dt / sh.d;
      if (sh.t >= 1) {
        shots.splice(s, 1);
        if (mode === 'fight') {
          hp -= sh.dmg; flash = 0.08; shake = Math.min(4, shake + 0.6);
          dmgAcc += sh.dmg;
          if (Math.random() < 0.15) Sfx.hit();
          if (hp <= 0) { hp = 0; winWave(); }
        }
      }
    }
    for (var d = drops.length - 1; d >= 0; d--) {
      var dr = drops[d]; dr.t += dt / dr.d;
      if (dr.t >= 1) { drops.splice(d, 1); if (mode === 'fight') { dr.m.stun = 2; Sfx.drop(); } }
    }
    popT -= dt;
    if (popT <= 0 && dmgAcc > 0) { pops.push({ x: BX + (Math.random() - 0.5) * 90, y: BY - 20 + (Math.random() - 0.5) * 30, v: dmgAcc, life: 0.8 }); dmgAcc = 0; popT = 0.25; }
    for (var p = pops.length - 1; p >= 0; p--) { pops[p].life -= dt; pops[p].y -= 30 * dt; if (pops[p].life <= 0) pops.splice(p, 1); }
    for (var q = bits.length - 1; q >= 0; q--) { var bt = bits[q]; bt.life -= dt; bt.x += bt.vx * dt; bt.y += bt.vy * dt; bt.vy += 260 * dt; if (bt.life <= 0) bits.splice(q, 1); }
    flash = Math.max(0, flash - dt); shake = Math.max(0, shake - dt * 12);
  }

  // ---------- drawing ----------
  function blob(x, y, r, t, col) {
    g.beginPath();
    for (var i = 0; i <= 36; i++) {
      var a = i / 36 * Math.PI * 2, k = 1 + 0.07 * Math.sin(3 * a + t * 2.2) + 0.04 * Math.sin(5 * a - t * 3.1) + (a > 0.3 && a < 2.8 ? 0.08 * Math.max(0, Math.sin(a * 6 + t)) : 0);
      var px = x + Math.cos(a) * r * k, py = y + Math.sin(a) * r * k * 0.9;
      if (i) g.lineTo(px, py); else g.moveTo(px, py);
    }
    g.closePath(); g.fillStyle = col; g.fill();
  }
  function drawBoss(t) {
    var alive = mode !== 'won', w = B().wave, r = 50 + Math.min(18, w * 0.6), sx = (Math.random() - 0.5) * shake, sy = (Math.random() - 0.5) * shake;
    var x = BX + sx, y = BY + sy + Math.sin(t * 1.6) * 4;
    if (!alive) return;
    g.fillStyle = 'rgba(20,25,60,.18)'; g.beginPath(); g.ellipse(BX, BY + r * 0.95, r * 0.9, 10, 0, 0, 6.283); g.fill();
    blob(x, y, r, t, flash > 0 ? '#6b6fa8' : bossColor(w));
    g.fillStyle = 'rgba(255,255,255,.16)'; g.beginPath(); g.ellipse(x - r * 0.35, y - r * 0.42, r * 0.28, r * 0.14, -0.5, 0, 6.283); g.fill();
    // eyes (cross brows), mouth
    var ey = y - r * 0.08;
    [-1, 1].forEach(function (s) {
      g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x + s * r * 0.3, ey, r * 0.17, r * 0.2, 0, 0, 6.283); g.fill();
      g.fillStyle = '#e8505b'; g.beginPath(); g.arc(x + s * r * 0.27, ey + 2, r * 0.08, 0, 6.283); g.fill();
      g.strokeStyle = '#11121f'; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(x + s * r * 0.48, ey - r * 0.3); g.lineTo(x + s * r * 0.14, ey - r * 0.2); g.stroke();
    });
    g.strokeStyle = '#11121f'; g.lineWidth = 3.5; g.beginPath(); g.moveTo(x - r * 0.22, y + r * 0.35);
    for (var i = 1; i <= 4; i++) g.lineTo(x - r * 0.22 + i * r * 0.11, y + r * 0.35 + (i % 2 ? -5 : 0));
    g.stroke();
    // drips
    g.fillStyle = bossColor(w);
    for (var k = 0; k < 3; k++) { var dx = x + (k - 1) * r * 0.45, ph = (t * 0.7 + k * 0.33) % 1; g.beginPath(); g.ellipse(dx, y + r * 0.85 + ph * 22, 3.5, 5, 0, 0, 6.283); g.globalAlpha = 1 - ph; g.fill(); g.globalAlpha = 1; }
  }
  function drawHp() {
    var bw = 250, x = (W - bw) / 2, y = 18, f = Math.max(0, hp / maxHp);
    if (mode === 'idle' || mode === 'lost') f = mode === 'lost' ? f : 1;
    g.fillStyle = 'rgba(20,25,60,.35)'; rr(x - 3, y - 3, bw + 6, 22, 11); g.fill();
    g.fillStyle = '#fff'; rr(x, y, bw, 16, 8); g.fill();
    if (f > 0) { var grd = g.createLinearGradient(x, 0, x + bw, 0); grd.addColorStop(0, '#ff5d6c'); grd.addColorStop(1, '#ff9a6b'); g.fillStyle = grd; rr(x, y, Math.max(16, bw * f), 16, 8); g.fill(); }
    g.fillStyle = '#1f2540'; g.font = '800 13px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle';
    var shown = mode === 'fight' || mode === 'lost' || mode === 'won' || mode === 'paused' ? Math.max(0, Math.ceil(hp)) : maxHp;
    g.fillText('먹물이 ' + App.fmt(shown) + ' / ' + App.fmt(maxHp), W / 2, y + 8.5);
  }
  function rr(x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function drawSoldier(m, t) {
    var r = 9.5, bob = mode === 'fight' && m.stun <= 0 ? Math.abs(Math.sin(t * 7 + m.hop)) * 2.5 : 0, x = m.x, y = m.y - bob;
    g.fillStyle = 'rgba(20,25,60,.18)'; g.fillRect(m.x - r * 0.7, m.y + r * 0.75, r * 1.4, 3);
    g.drawImage(sprite(m.stun > 0 ? '#9aa0b5' : m.c), x - 13, y - 17, 26, 30);
  }
  function drawField(t) {
    // ground: a knitted rug the soldiers stand on
    if (!bg) bg = background();
    g.drawImage(bg, 0, 0, W, H);
    var wv = Math.sin(t * 3) * 4;
    g.fillStyle = '#ff7a59'; g.beginPath(); g.moveTo(CX + 2, CY - 46); g.quadraticCurveTo(CX + 18, CY - 40 + wv, CX + 34, CY - 44); g.lineTo(CX + 34, CY - 24); g.quadraticCurveTo(CX + 18, CY - 20 + wv, CX + 2, CY - 26); g.closePath(); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(CX + 18, CY - 35 + wv * 0.5, 4, 0, 6.283); g.fill();
  }
  function frame(now) {
    raf = 0; if (!visible) return;
    var w0 = performance.now();
    var dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016; last = now;
    for (var k = 0; k < speed; k++) step(dt);
    // fps
    fps.frames++; if (!fps.t0) fps.t0 = now;
    if (now - fps.t0 >= 1000) { var f = fps.frames * 1000 / (now - fps.t0); fps.now = f; if (mode === 'fight') { fps.samples.push(f); fps.min = Math.min(fps.min, f); } fps.frames = 0; fps.t0 = now; }
    var t = now / 1000;
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    drawField(t); drawBoss(t);
    for (var i = 0; i < men.length; i++) drawSoldier(men[i], t);
    g.lineCap = 'round';
    for (var s = 0; s < shots.length; s++) {
      var sh = shots[s], u = sh.t, x = (1 - u) * (1 - u) * sh.x0 + 2 * (1 - u) * u * sh.cx + u * u * BX, y = (1 - u) * (1 - u) * sh.y0 + 2 * (1 - u) * u * sh.cy + u * u * BY;
      var v = Math.max(0, u - 0.18), px = (1 - v) * (1 - v) * sh.x0 + 2 * (1 - v) * v * sh.cx + v * v * BX, py = (1 - v) * (1 - v) * sh.y0 + 2 * (1 - v) * v * sh.cy + v * v * BY;
      g.strokeStyle = sh.c; g.lineWidth = 2; g.beginPath(); g.moveTo(px, py); g.lineTo(x, y); g.stroke();
      g.fillStyle = sh.c; g.beginPath(); g.arc(x, y, 3.2, 0, 6.283); g.fill();
    }
    for (var d = 0; d < drops.length; d++) {
      var dr = drops[d], dx = dr.x0 + (dr.tx - dr.x0) * dr.t, dy = dr.y0 + (dr.ty - dr.y0) * dr.t - Math.sin(dr.t * Math.PI) * 70;
      g.fillStyle = bossColor(B().wave); g.beginPath(); g.ellipse(dx, dy, 6, 8, 0, 0, 6.283); g.fill();
    }
    for (var b = 0; b < bits.length; b++) { g.globalAlpha = Math.max(0, Math.min(1, bits[b].life)); g.fillStyle = bossColor(Math.max(1, B().wave - 1)); g.beginPath(); g.arc(bits[b].x, bits[b].y, bits[b].r, 0, 6.283); g.fill(); }
    g.globalAlpha = 1;
    g.font = '900 15px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (var p = 0; p < pops.length; p++) { g.globalAlpha = Math.min(1, pops[p].life * 2); g.lineWidth = 3; g.strokeStyle = '#fff'; var tx = pops[p].v >= 10 ? App.fmt(pops[p].v) : pops[p].v.toFixed(1); g.strokeText(tx, pops[p].x, pops[p].y); g.fillStyle = '#e8505b'; g.fillText(tx, pops[p].x, pops[p].y); }
    g.globalAlpha = 1;
    drawHp();
    if (mode === 'fight') { timerUi(); var wk = performance.now() - w0; work.n++; work.sum += wk; work.max = Math.max(work.max, wk); work.last.push(wk); if (work.last.length > 600) work.last.shift(); }
    raf = requestAnimationFrame(frame);
  }
  function timerUi() { var f = Math.max(0, tLeft / E.WAVE_TIME); $('btTimeBar').style.width = (f * 100).toFixed(1) + '%'; $('btTime').textContent = Math.ceil(Math.max(0, tLeft)) + '초'; $('btTimeBar').classList.toggle('low', tLeft < 8); }

  // ---------- panel ----------
  var UPS = [
    { k: 'atk', name: '공격', icon: 'sword', what: function (l) { return '한 발 피해 ×' + (1 + 0.25 * l).toFixed(2); } },
    { k: 'spd', name: '연사', icon: 'bolt', what: function (l) { return '초당 ' + (1 + 0.12 * l).toFixed(2) + '발'; } },
    { k: 'ring', name: '병사 자리', icon: 'ring', what: function (l) { return E.slots(l) + '자리'; } },
    { k: 'thr', name: '실 엮기', icon: 'spool', what: function (l) { return '한 발 피해 ×' + App.fmt100(Math.pow(1.1, l)); } }
  ];
  function ui() {
    if (!el) return;
    var a = layout(), b = B(), w = b.wave, need = E.bossHp(w), can = a.dps * E.WAVE_TIME;
    if (mode === 'idle') { maxHp = need; hp = need; } // bar shows the coming boss, not the last one
    var shownW = mode === 'won' ? w - 1 : w; // the beaten wave stays on the badge until the next boss comes
    $('btWave').textContent = '물결 ' + shownW; $('btBest').textContent = b.best > 1 ? '최고 기록 물결 ' + (b.best - 1) : '첫 도전';
    $('btArmy').innerHTML = '<b>' + a.field + '</b> / ' + E.slots(b.ring) + '자리' + (a.reserve ? ' · 예비 ' + a.reserve + ' (한 발 +' + (0.4 * a.reserve).toFixed(1) + '%)' : '');
    var vy = D().village.yard || 0, vt = D().village.tower || 0;
    $('btDps').innerHTML = '초당 피해 <b>' + (a.dps < 100 ? (Math.round(a.dps * 10) / 10) : App.fmt(a.dps)) + '</b>' +
      (vy || vt ? ' <span class="bt-vil">(마을 ' + [vy ? '한 발 피해 +' + (10 * vy) + '%' : '', vt ? '초당 +' + (0.05 * vt).toFixed(2) + '발' : ''].filter(Boolean).join(' · ') + ')</span>' : '');
    var guess = can >= need ? '<span class="ok">이길 수 있어요</span>' : '<span class="no">아직 힘들어요 (' + Math.round(can / need * 100) + '%)</span>';
    $('btGuess').innerHTML = guess;
    var why = $('btWhy');
    if (a.reserve > 0) {
      why.textContent = b.ring >= E.MAX.ring
        ? '자리가 모두 찼어요(' + E.slots(b.ring) + '자리). 남는 ' + a.reserve + '명은 예비로 한 발 피해를 +' + (0.4 * a.reserve).toFixed(1) + '% 올려 줘요. 더 세지려면 공격·연사·실 엮기를 강화하거나 마을 훈련장·망루를 올려요.'
        : '자리가 ' + E.slots(b.ring) + '개라 ' + a.reserve + '명은 예비로 응원해요. 아래 \'병사 자리\'를 올리면 더 많이 싸워요.';
      why.classList.remove('hidden');
    } else why.classList.add('hidden');
    $('btThread').textContent = App.fmt(D().thread);
    var go = $('btGo');
    if (a.field <= 0) { go.textContent = '퍼즐을 풀어 병사 모으기'; go.dataset.act = 'puzzle'; go.disabled = false; }
    else if (mode === 'fight') { go.textContent = '싸우는 중…'; go.dataset.act = ''; go.disabled = true; }
    else if (mode === 'won' && auto) { go.textContent = '곧 물결 ' + w + ' 시작…'; go.dataset.act = ''; go.disabled = true; }
    else if (mode === 'paused') { go.textContent = '이어서 싸우기'; go.dataset.act = 'resume'; go.disabled = false; }
    else { go.textContent = mode === 'lost' ? '다시 도전' : '물결 ' + w + ' 시작'; go.dataset.act = 'start'; go.disabled = false; }
    if (mode === 'paused') timerUi();
    else if (mode !== 'fight') { $('btTimeBar').style.width = '100%'; $('btTime').textContent = E.WAVE_TIME + '초'; $('btTimeBar').classList.remove('low'); }
    $('btAuto').classList.toggle('on', auto); $('btAuto').setAttribute('aria-pressed', auto ? 'true' : 'false');
    var h = '';
    UPS.forEach(function (u) {
      var lvl = b[u.k] || 0, max = lvl >= E.MAX[u.k], cost = E.upCost(u.k, lvl), th = E.PAY[u.k] === 'thread', ok = !max && (th ? D().thread : D().coins) >= cost;
      h += '<button class="up' + (ok ? ' ok' : '') + '" data-k="' + u.k + '"' + (max ? ' disabled' : '') + ' aria-label="' + u.name + ' 강화, 레벨 ' + lvl + (max ? ', 최고' : (th ? ', 실타래 ' : ', 동전 ') + cost) + '">' +
        '<span class="up-ico">' + upIcon(u.icon) + '</span><span class="up-t"><b>' + u.name + ' Lv.' + lvl + '</b><small>' + u.what(lvl) + (max ? '' : ' → ' + u.what(lvl + 1).replace(/^[^0-9×]*/, '')) + '</small></span>' +
        '<span class="up-c">' + (max ? '최고' : (th ? A.spool(16) : A.coin(16)) + App.fmt(cost)) + '</span></button>';
    });
    $('btUps').innerHTML = h;
  }
  function upIcon(n) {
    if (n === 'sword') return A.icon('sword', 22);
    if (n === 'spool') return A.spool(22);
    if (n === 'bolt') return '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M13 2 L5 13 H11 L10 22 L19 10 H13 Z" fill="currentColor"/></svg>';
    return '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><ellipse cx="12" cy="13" rx="9" ry="5" stroke="currentColor" stroke-width="2.2" fill="none"/><circle cx="12" cy="8" r="3" fill="currentColor"/></svg>';
  }
  function buy(k) {
    var b = B(), lvl = b[k] || 0;
    if (lvl >= E.MAX[k]) return;
    var cost = E.upCost(k, lvl), res = E.PAY[k] === 'thread' ? 'thread' : 'coins';
    if (D()[res] < cost) { App.toast((res === 'thread' ? '실타래가 ' : '동전이 ') + (cost - Math.floor(D()[res])) + '개 모자라요 — ' + (res === 'thread' ? '마을 실 공장과 다섯 번째 물결에서 모아요' : '퍼즐과 전투로 모아요')); Sfx.fail(); return; }
    D()[res] -= cost; b[k] = lvl + 1; App.save(); Sfx.build(); ui();
  }
  function resize() {
    if (!cv) return;
    dpr = Math.min(2, window.devicePixelRatio || 1); // 2x is sharp enough for small sprites and halves the pixels to paint on 3x phones
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    bg = null; sprites = {}; FONT = getComputedStyle(document.body).fontFamily;
  }

  window.Battle = {
    mount: function (e) {
      el = e;
      el.innerHTML =
        '<div class="card bt-card">' +
        '<div class="card-head"><span class="badge" id="btWave">물결 1</span><span class="bt-best" id="btBest">첫 도전</span>' +
        '<button class="bt-auto" id="btAuto" aria-pressed="true"><span class="sw"></span>자동 계속</button></div>' +
        '<div class="bt-time"><div class="bt-time-bar" id="btTimeBar"></div><span id="btTime">30초</span></div>' +
        '<div class="bt-stage"><canvas id="btCv" aria-label="전투 화면: 실뭉치 병사들이 먹물이를 공격해요"></canvas><div class="bt-banner hidden" id="btBanner" role="status" aria-live="polite"></div></div>' +
        '<div class="bt-info"><span id="btArmy"></span><span id="btDps"></span><span id="btGuess"></span></div>' +
        '<p class="bt-why hidden" id="btWhy"></p>' +
        '<button class="btn wide bt-go" id="btGo">물결 1 시작</button>' +
        '</div>' +
        '<h3 class="bt-h"><span>강화 <small>동전과 실타래로 병사를 더 세게</small></span><span class="bt-thr" title="실타래">' + A.spool(18) + ' 실타래 <b id="btThread">0</b></span></h3>' +
        '<p class="bt-cue">실타래는 다섯 번째 물결마다, 그리고 마을 실 공장에서 생겨요.</p><div class="bt-ups" id="btUps"></div>' +
        '<p class="bt-note">퍼즐을 처음 풀 때마다 실뭉치 병사가 늘어요. 자리보다 많은 병사는 예비로 남아 한 발 피해를 조금씩 올려 줘요. 마을 훈련장과 망루도 병사를 세게 해 줘요.</p>';
      cv = $('btCv'); g = cv.getContext('2d'); resize();
      window.addEventListener('resize', resize);
      $('btGo').addEventListener('click', function () { var act = this.dataset.act; if (act === 'puzzle') { Sfx.click(); App.show('vLevels'); } else if (act === 'start') { $('btBanner').classList.add('hidden'); startWave(); } else if (act === 'resume') { $('btBanner').classList.add('hidden'); resume(); } });
      $('btAuto').addEventListener('click', function () { auto = !auto; Sfx.click(); ui(); });
      $('btUps').addEventListener('click', function (ev) { var b = ev.target.closest('.up'); if (b && !b.disabled) buy(b.getAttribute('data-k')); });
      pick(); ui();
    },
    keep: keep,
    show: function () { visible = true; last = 0; ui(); if (!raf) raf = requestAnimationFrame(frame); },
    hide: function () { visible = false; if (raf) { cancelAnimationFrame(raf); raf = 0; } },
    reload: function () { mode = 'idle'; shots = []; drops = []; pops = []; bits = []; $('btBanner') && $('btBanner').classList.add('hidden'); ui(); },
    refresh: function () { if (mode !== 'fight') ui(); },
    state: function () { return { mode: mode, wave: B().wave, hp: hp, maxHp: maxHp, tLeft: tLeft, men: men.length, shots: shots.length, fps: fps.now, fpsMin: fps.min === 999 ? null : fps.min, fpsSamples: fps.samples.slice(), workAvgMs: work.n ? work.sum / work.n : null, workMaxMs: work.max, workP95Ms: work.last.length ? work.last.slice().sort(function (x, y) { return x - y; })[Math.floor(work.last.length * 0.95)] : null }; },
    test: { setSpeed: function (k) { speed = Math.max(1, Math.min(20, k | 0)); }, setAuto: function (v) { auto = !!v; ui(); } }
  };
})();
