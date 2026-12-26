/* 실타래 수비대 - VILLAGE: six buildings, resources that grow also while the game is closed (capped by the storehouse). */
(function () {
  'use strict';
  var E = window.Econ, A = window.Art;
  var el = null, timer = 0, visible = false, lastKey = '';
  var $ = function (id) { return document.getElementById(id); };
  function D() { return App.data; }
  function V() { return D().village; }

  var LIST = [
    { k: 'market', name: '시장', what: function (l) { return l ? '동전 시간당 ' + App.fmt(E.coinRate({ market: l }, D().battle.best)) : '아직 없음'; } },
    { k: 'mill', name: '실 공장', what: function (l) { return l ? '실타래 시간당 ' + E.threadRate({ mill: l }) : '아직 없음'; } },
    { k: 'yard', name: '훈련장', what: function (l) { return '한 발 피해 +' + (10 * l) + '%'; } },
    { k: 'tower', name: '망루', what: function (l) { return '연사 초당 +' + (0.05 * l).toFixed(2) + '발'; } },
    { k: 'library', name: '도서관', what: function (l) { return l ? '힌트 ' + fmtH(E.hintHours({ library: l })) + '마다 1개' : '힌트 없음'; } },
    { k: 'store', name: '창고', what: function (l) { return '비운 동안 ' + E.capHours({ store: l }) + '시간까지 모아 둠'; } }
  ];
  function fmtH(h) { var m = Math.round(h * 60); return m >= 60 ? Math.floor(m / 60) + '시간' + (m % 60 ? ' ' + (m % 60) + '분' : '') : m + '분'; }

  // ---------- pictures (own drawings) ----------
  function building(k, size, lvl) {
    var s = size || 56, body = '';
    var roof = lvl >= 5 ? '#e8505b' : '#c96b4a', flag = lvl >= 3 ? '<path d="M50 6 V20" stroke="#5d4030" stroke-width="2"/><path d="M50 6 L60 10 L50 14Z" fill="#F2B705"/>' : '';
    if (k === 'market') body = '<rect x="12" y="30" width="40" height="24" rx="3" fill="#ffe2b8"/><path d="M8 30 L14 18 H50 L56 30Z" fill="#fff"/><path d="M14 18 L11 30 M22 18 L20 30 M30 18 L29 30 M38 18 L38 30 M46 18 L47 30" stroke="#E8505B" stroke-width="4"/><rect x="18" y="38" width="10" height="16" fill="#a86b3c"/><circle cx="40" cy="42" r="5" fill="#F2B705"/>';
    else if (k === 'mill') body = '<rect x="10" y="28" width="30" height="26" rx="2" fill="#f4e3c8"/><path d="M6 30 L25 14 L44 30Z" fill="' + roof + '"/><rect x="20" y="40" width="9" height="14" fill="#a86b3c"/><circle cx="46" cy="40" r="11" fill="none" stroke="#8a5a3c" stroke-width="3"/><path d="M46 29 V51 M35 40 H57 M38 32 L54 48 M54 32 L38 48" stroke="#8a5a3c" stroke-width="1.6"/><circle cx="46" cy="40" r="3" fill="#E8505B"/>';
    else if (k === 'yard') body = '<path d="M6 52 H58" stroke="#a86b3c" stroke-width="3"/><path d="M10 40 V54 M22 40 V54 M34 40 V54 M46 40 V54 M58 40 V54 M6 44 H58" stroke="#a86b3c" stroke-width="3"/><circle cx="32" cy="24" r="13" fill="#fff" stroke="#E8505B" stroke-width="4"/><circle cx="32" cy="24" r="6" fill="#E8505B"/><path d="M32 37 V44" stroke="#8a5a3c" stroke-width="3"/>';
    else if (k === 'tower') body = '<path d="M22 56 L26 20 H38 L42 56Z" fill="#d9d4cc"/><rect x="20" y="14" width="24" height="8" fill="#bdb6ab"/><path d="M20 14 V10 H24 V14 M28 14 V10 H32 V14 M36 14 V10 H40 V14 M40 14 V10 H44 V14" fill="#bdb6ab" stroke="#bdb6ab"/><rect x="29" y="28" width="6" height="9" rx="3" fill="#3d4466"/><rect x="28" y="44" width="8" height="12" fill="#a86b3c"/>';
    else if (k === 'library') body = '<rect x="10" y="26" width="44" height="28" fill="#e9ecf7"/><path d="M6 27 L32 12 L58 27Z" fill="#7b8fd6"/><path d="M16 30 V52 M26 30 V52 M38 30 V52 M48 30 V52" stroke="#c7cde6" stroke-width="4"/><rect x="27" y="40" width="10" height="14" fill="#a86b3c"/><path d="M26 18 h12 v6 h-12z" fill="#fff"/><path d="M32 18 v6" stroke="#7b8fd6" stroke-width="1.2"/>';
    else if (k === 'store') body = '<rect x="10" y="26" width="44" height="28" fill="#d9774f"/><path d="M6 28 L32 12 L58 28Z" fill="' + roof + '"/><rect x="22" y="34" width="20" height="20" fill="#f4e3c8"/><path d="M22 34 L42 54 M42 34 L22 54" stroke="#d9774f" stroke-width="3"/>';
    return '<svg viewBox="0 0 64 64" width="' + s + '" height="' + s + '" aria-hidden="true">' + body + flag + '</svg>';
  }
  function scene() {
    var pos = { market: [52, 112], mill: [118, 96], yard: [186, 120], tower: [246, 84], library: [304, 110], store: [150, 138] };
    var h = '<svg viewBox="0 0 360 180" class="vl-scene-svg" role="img" aria-label="마을 풍경: 건물은 레벨이 오를수록 커져요">' +
      '<defs><linearGradient id="vsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bfe6ff"/><stop offset="1" stop-color="#eaf7ff"/></linearGradient></defs>' +
      '<rect width="360" height="180" fill="url(#vsky)"/>' +
      '<circle cx="312" cy="34" r="16" fill="#ffe08a"/>' +
      '<path d="M0 120 Q90 70 180 110 T360 96 V180 H0Z" fill="#a9dc95"/><path d="M0 150 Q120 110 230 140 T360 132 V180 H0Z" fill="#8ccf78"/>' +
      '<path d="M0 162 Q100 150 180 160 T360 158" stroke="#fff" stroke-width="2" stroke-dasharray="6 6" fill="none" opacity=".7"/>';
    var order = ['tower', 'mill', 'library', 'market', 'yard', 'store'];
    order.forEach(function (k) {
      var l = V()[k] || 0, p = pos[k], sz = l ? 40 + Math.min(10, l) * 3 : 34;
      if (!l) h += '<ellipse cx="' + p[0] + '" cy="' + (p[1] + 14) + '" rx="18" ry="7" fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="4 4"/>';
      else h += '<g transform="translate(' + (p[0] - sz / 2) + ',' + (p[1] + 18 - sz) + ')">' + building(k, sz, l).replace('<svg', '<svg x="0" y="0"') + '</g>';
    });
    return h + '</svg>';
  }

  // ---------- time ----------
  function tick() {
    var d = D(), now = Date.now(), dt = now - (d.vtick || now);
    var r = E.grow(V(), d.pend, d.hintClock || 0, d.hints, dt, d.battle.best);
    var hintsUp = r.hints > d.hints;
    d.pend = r.pend; d.hintClock = r.hintClock; d.hints = r.hints; d.vtick = now;
    return { hours: r.hours, hintsUp: hintsUp };
  }
  function collect() {
    tick();
    var d = D(), c = Math.floor(d.pend.coins), t = Math.floor(d.pend.thread);
    if (c < 1 && t < 1) { App.toast('아직 모을 것이 없어요'); return; }
    d.coins += c; d.thread += t; d.pend.coins -= c; d.pend.thread -= t;
    App.save(); Sfx.coin(); App.toast('동전 +' + c + (t ? ' · 실타래 +' + t : ''));
    ui();
  }
  function buy(k) {
    tick();
    var d = D(), l = V()[k] || 0;
    if (l >= E.VMAX) return;
    var c = E.vCost(k, l);
    if (d.coins < c.coins || d.thread < c.thread) {
      var miss = [];
      if (d.coins < c.coins) miss.push('동전 ' + Math.ceil(c.coins - d.coins));
      if (d.thread < c.thread) miss.push('실타래 ' + Math.ceil(c.thread - d.thread));
      App.toast(miss.join(', ') + '개가 모자라요'); Sfx.fail(); return;
    }
    d.coins -= c.coins; d.thread -= c.thread; V()[k] = l + 1;
    App.save(); Sfx.build(); ui();
    if (window.Battle && Battle.refresh) Battle.refresh();
  }

  function ui() {
    if (!el) return;
    App.refresh();
    var d = D(), v = V(), cap = E.capHours(v), cr = E.coinRate(v, d.battle.best), tr = E.threadRate(v);
    var maxC = cr * cap, maxT = tr * cap, full = (maxC + maxT) > 0 ? (d.pend.coins + d.pend.thread) / (maxC + maxT) : 0;
    $('vlThread').textContent = App.fmt(d.thread);
    $('vlPendC').textContent = '+' + App.fmt(d.pend.coins); $('vlPendT').textContent = '+' + App.fmt(d.pend.thread);
    $('vlBar').style.width = Math.min(100, full * 100).toFixed(1) + '%';
    var leftH = cr > 0 ? Math.max(0, (maxC - d.pend.coins) / cr) : 0;
    $('vlFill').textContent = full >= 0.999 ? '창고가 가득 찼어요 — 모아 주세요' : '가득 차기까지 ' + fmtH(leftH) + ' (최대 ' + cap + '시간)';
    $('vlGet').disabled = d.pend.coins < 1 && d.pend.thread < 1;
    var per = E.hintHours(v);
    $('vlHint').textContent = per ? (d.hints >= E.HINT_MAX ? '힌트가 가득해요 (' + E.HINT_MAX + '개)' : '다음 무료 힌트까지 ' + fmtH(Math.max(0, per - (d.hintClock || 0)))) : '도서관을 지으면 힌트가 저절로 생겨요';
    var key = JSON.stringify(v) + '|' + Math.floor(d.coins) + '|' + Math.floor(d.thread) + '|' + d.battle.best;
    if (key === lastKey) return; // only redraw buttons when something changed (a redraw under a finger would swallow the tap)
    lastKey = key;
    $('vlScene').innerHTML = scene();
    var h = '';
    LIST.forEach(function (b) {
      var l = v[b.k] || 0, max = l >= E.VMAX, c = E.vCost(b.k, l), ok = !max && d.coins >= c.coins && d.thread >= c.thread;
      var cost = max ? '최고' : A.coin(16) + App.fmt(c.coins) + (c.thread ? ' ' + A.spool(16) + c.thread : '');
      h += '<div class="vb"><span class="vb-pic">' + building(b.k, 52, Math.max(1, l)) + '</span><span class="vb-t"><b>' + b.name + ' <span class="lvl">Lv.' + l + '</span></b><small>' + b.what(l) + (max ? '' : '<br>→ ' + b.what(l + 1)) + '</small></span>' +
        '<button class="vb-up' + (ok ? ' ok' : '') + '" data-k="' + b.k + '"' + (max ? ' disabled' : '') + ' aria-label="' + b.name + (l ? ' 올리기' : ' 짓기') + (max ? ', 최고 레벨' : ', 동전 ' + c.coins + (c.thread ? ', 실타래 ' + c.thread : '')) + '"><span>' + (max ? '' : l ? '올리기' : '짓기') + '</span><span class="vb-c">' + cost + '</span></button></div>';
    });
    $('vlList').innerHTML = h;
  }

  window.Village = {
    mount: function (e) {
      el = e;
      el.innerHTML =
        '<div class="card vl-card"><div class="vl-scene" id="vlScene"></div>' +
        '<div class="vl-store"><div class="vl-store-top"><b>창고에 모인 것</b><span class="vl-thread">' + A.spool(18) + ' 실타래 <b id="vlThread">0</b></span></div>' +
        '<div class="vl-pend"><span>' + A.coin(20) + '<b id="vlPendC">+0</b></span><span>' + A.spool(20) + '<b id="vlPendT">+0</b></span>' +
        '<button class="btn vl-get" id="vlGet">모으기</button></div>' +
        '<div class="vl-barw"><div class="vl-bar" id="vlBar"></div></div><p class="vl-fill" id="vlFill"></p><p class="vl-fill" id="vlHint"></p></div></div>' +
        '<h3 class="bt-h"><span>건물 <small>동전과 실타래로 짓고 올려요</small></span></h3><div class="vl-list" id="vlList"></div>' +
        '<p class="bt-note">게임을 닫아 둔 동안에도 시장과 실 공장이 일해요. 전투에서 멀리 갈수록 시장 벌이가 늘어요(깬 물결 최고 기록 1단계마다 +5%). 창고가 차면 멈추니 가끔 모아 주세요. 실타래는 실 공장과 다섯 번째 물결마다 생겨요.</p>';
      $('vlGet').addEventListener('click', collect);
      $('vlList').addEventListener('click', function (ev) { var b = ev.target.closest('.vb-up'); if (b && !b.disabled) buy(b.getAttribute('data-k')); });
      var r = tick(); App.save();
      if (r.hintsUp) setTimeout(function () { App.toast('도서관에서 힌트가 생겼어요'); }, 600);
      ui();
    },
    show: function () { visible = true; tick(); App.save(); ui(); if (!timer) timer = setInterval(function () { if (!visible) return; var r = tick(); ui(); if (r.hintsUp) App.save(); }, 1000); },
    hide: function () { visible = false; if (timer) { clearInterval(timer); timer = 0; } if (el) { tick(); App.save(); } },
    reload: function () { if (el) { lastKey = ''; tick(); ui(); } },
    tick: tick
  };
})();
