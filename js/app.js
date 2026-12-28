/* 실타래 수비대 - app shell: level list, rewards, tabs, settings, save */
window.Save.ready(function () {
  'use strict';
  var A = window.Art, S = window.Save, L = window.LEVELS, EL = window.Endless, BASE = EL.BASE, PAGE = 60;
  var D = S.data;
  var cur = null, view = 'vLevels', page = -1, wanted = 0; // page: which 60 levels the list shows (-1 = the ones with the next level)
  var $ = function (id) { return document.getElementById(id); };

  function fmt(n) { n = Math.floor(n); return n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e4 ? (n / 1e3).toFixed(1) + 'K' : String(n); }
  // top bar: at most 4 characters so the name keeps its room on a 360 px phone (exact numbers stay in the title tooltip and the other screens)
  function short(n) { n = Math.floor(n); return n < 1000 ? String(n) : n < 1e4 ? (Math.floor(n / 100) / 10) + 'K' : n < 1e6 ? Math.floor(n / 1e3) + 'K' : n < 1e7 ? (Math.floor(n / 1e5) / 10) + 'M' : Math.floor(n / 1e6) + 'M'; }
  function stars(strikes) { return strikes === 0 ? 3 : strikes <= 2 ? 2 : 1; }
  function solvedAt(id) { return id <= BASE ? !!D.solved[id] : id <= D.run.top; }
  function starsAt(id) { return id <= BASE ? D.solved[id] || 0 : S.runStars(D, id); }
  function unlocked(id) { return id === 1 || solvedAt(id) || solvedAt(id - 1); }
  function nextId() { for (var i = 1; i <= BASE; i++) if (!D.solved[i]) return i; return D.run.top + 1; }
  // coins stop growing at level 60, so endless levels feed the army and the village without flooding them (tools/balance_sim.js)
  function reward(lv) { return { yarn: 4 + lv.pairs.length * 2, coins: 10 + Math.min(lv.id, BASE) * 3 }; }
  function ahead() { var n = nextId(); if (n > BASE) EL.prepare(n); if (n >= BASE) EL.prepare(n + 1); } // the next level and the one after it are made before they are asked for

  function refreshRes() {
    $('resYarn').textContent = short(D.yarn); $('resCoin').textContent = short(D.coins);
    $('resYarn').parentNode.setAttribute('title', '실뭉치 병사 ' + Math.floor(D.yarn)); $('resCoin').parentNode.setAttribute('title', '동전 ' + Math.floor(D.coins));
    $('hintN').textContent = D.hints; $('btnHint').disabled = D.hints <= 0;
    var tip = $('hintTip'); tip.classList.toggle('hidden', D.hints > 0);
    if (D.hints <= 0) tip.textContent = (D.village && D.village.library) ? '힌트를 다 썼어요. 마을 도서관에서 시간이 지나면 하나씩 생겨요.' : '힌트를 다 썼어요. 마을에 도서관을 지으면 시간이 지나며 힌트가 생겨요.';
    $('btnSound').innerHTML = A.icon(D.sound ? 'soundOn' : 'soundOff', 22);
    $('btnSound').setAttribute('aria-label', D.sound ? '소리 끄기' : '소리 켜기');
    $('mSound').textContent = '소리: ' + (D.sound ? '켜짐' : '꺼짐');
  }
  function lastPage() { return Math.floor((nextId() - 1) / PAGE); }
  function grid() { // one page of 60 only, however many levels are solved
    var h = '', nx = nextId(), lp = lastPage();
    if (page < 0 || page > lp) page = lp;
    for (var id = page * PAGE + 1; id <= (page + 1) * PAGE; id++) {
      var s = starsAt(id), done = solvedAt(id), open = unlocked(id);
      if (!open) { h += '<button class="lv locked" aria-label="레벨 ' + id + ' 잠김" disabled>' + A.icon('lock', 18) + '<span class="sz">' + id + '</span></button>'; continue; }
      var st = '';
      for (var k = 1; k <= 3; k++) st += '<span class="' + (k <= s ? '' : 'off') + '">' + A.icon('star', 12) + '</span>';
      h += '<button class="lv' + (id === nx ? ' next' : '') + (id > 99999 ? ' far' : id > 999 ? ' long' : '') + '" data-id="' + id + '" aria-label="레벨 ' + id + (s ? ', 별 ' + s + '개' : done ? ', 완성' : '') + '">' + id + (s ? '<span class="st">' + st + '</span>' : '<span class="sz">' + (done ? '완성' : EL.colors(id) + '색') + '</span>') + '</button>';
    }
    $('levelGrid').innerHTML = h;
    $('pgLabel').textContent = '레벨 ' + (page * PAGE + 1) + '–' + (page + 1) * PAGE;
    $('pgPrev').disabled = page === 0; $('pgNext').disabled = page >= lp;
    $('goForm').classList.toggle('hidden', lp < 1); $('goNum').max = nx;
    Keep.resume(); ahead();
  }
  function turn(p) { page = Math.max(0, Math.min(lastPage(), p)); grid(); }
  function show(v) {
    view = v;
    setTimeout(syncHist, 0);
    ['vLevels', 'vPlay', 'vBattle', 'vVillage'].forEach(function (x) { $(x).classList.toggle('hidden', x !== v); });
    var tab = v === 'vPlay' ? 'vLevels' : v;
    var tabs = document.querySelectorAll('.tab');
    for (var i = 0; i < tabs.length; i++) tabs[i].classList.toggle('on', tabs[i].getAttribute('data-v') === tab);
    if (v !== 'vPlay') PuzzleUI.close();
    if (window.Battle) { if (v === 'vBattle') Battle.show(); else Battle.hide(); }
    if (window.Village) { if (v === 'vVillage') Village.show(); else Village.hide(); }
    if (v === 'vLevels') { page = wanted && wanted < nextId() - 1 ? Math.floor((wanted - 1) / PAGE) : -1; wanted = 0; grid(); } // back from an old level: stay on its page
    window.scrollTo(0, 0);
  }
  function play(id) {
    if (!(id >= 1) || !unlocked(id)) return;
    $('lvBadge').textContent = '레벨 ' + id;
    $('lvInfo').textContent = EL.colors(id) + '색';
    wanted = id; show('vPlay'); refreshRes();
    var lv = EL.get(id);
    $('making').classList.toggle('hidden', !!lv);
    if (!lv) PuzzleUI.blank();
    EL.prepare(id, function (made) {
      if (wanted !== id || view !== 'vPlay') return; // left again before it was ready
      $('making').classList.add('hidden');
      if (!made) { show('vLevels'); return; }
      cur = made; $('lvInfo').textContent = made.pairs.length + '색'; PuzzleUI.open(made, D.play && D.play.id === id && D.play.gen === Gen.VERSION ? D.play : null); ahead();
    }, true);
    if (!D.guide) openGuide();
  }
  // the unfinished puzzle, written down after every change
  function keepPlay() { var s = cur && view === 'vPlay' ? PuzzleUI.snapshot() : null; if (!s) return; s.id = cur.id; s.gen = Gen.VERSION; if (s.lines.some(Boolean) || s.strikes || s.hint >= 0) D.play = s; else if (D.play && D.play.id === cur.id) D.play = null; }
  function keep() { keepPlay(); if (window.Battle && Battle.keep) Battle.keep(); D.lastSeen = Date.now(); return S.save(); }
  function win(lv, strikes) {
    D.play = null;
    var st = stars(strikes), first = lv.id <= BASE ? !D.firstClear[lv.id] : lv.id > D.run.top, rw = first ? reward(lv) : { yarn: 1, coins: 5 };
    if (lv.id <= BASE) { D.solved[lv.id] = Math.max(D.solved[lv.id] || 0, st); D.firstClear[lv.id] = true; } else S.runSet(D, lv.id, st);
    D.yarn += rw.yarn; D.coins += rw.coins; D.stats.wins++;
    var extraHint = first && lv.id % 5 === 0 && D.hints < 9;
    if (extraHint) D.hints++;
    S.save(); S.askPersist(); refreshRes(); ahead();
    var sh = '';
    for (var k = 1; k <= 3; k++) sh += '<span class="' + (k <= st ? '' : 'off') + '" style="animation-delay:' + (k * 0.15) + 's">' + A.icon('star', 40) + '</span>';
    $('winStars').innerHTML = sh;
    $('winTitle').textContent = st === 3 ? '완벽해요!' : '완성!';
    $('winText').innerHTML = '실뭉치 병사 <b>+' + rw.yarn + '</b> · 동전 <b>+' + rw.coins + '</b>' + (extraHint ? '<br>힌트 <b>+1</b>' : '') + (strikes ? '<br><span class="small">✕ ' + strikes + '번 — 0번이면 별 3개</span>' : '');
    if (first && lv.id === BASE) $('winText').innerHTML += '<br><b>이제 61번부터 새 레벨이 끝없이 나와요!</b>';
    $('ovWin').classList.remove('hidden');
    Sfx.coin();
  }
  function openGuide() { $('ovGuide').classList.remove('hidden'); guideAnim(); }
  var gRaf = 0;
  function guideAnim() {
    var c = $('guideCv'), g = c.getContext('2d'), t0 = performance.now();
    function f(now) {
      if ($('ovGuide').classList.contains('hidden')) { gRaf = 0; return; }
      var t = ((now - t0) % 3200) / 3200, w = 300, h = 200;
      g.clearRect(0, 0, w, h);
      g.lineWidth = 6; g.strokeStyle = '#2e3350'; g.beginPath(); g.ellipse(150, 100, 135, 85, 0, 0, 6.283); g.stroke();
      var a = [60, 100], b = [240, 100], blk = [150, 100], blk2 = [150, 40];
      // blocking pair (blue) drawn straight up/down
      g.lineCap = 'round'; g.strokeStyle = A.COLORS[1]; g.lineWidth = 7; g.beginPath(); g.moveTo(150, 70); g.lineTo(150, 165); g.stroke();
      [[150, 70], [150, 165]].forEach(function (p) { g.beginPath(); g.arc(p[0], p[1], 10, 0, 6.283); g.fillStyle = A.COLORS[1]; g.fill(); A.drawMark(g, A.MARKS[1], p[0], p[1], 10); });
      // red goes around the top of the blue line
      var path = [], n = 60, k = Math.min(1, t / 0.75) * n;
      for (var i = 0; i <= k; i++) { var u = i / n, x = 60 + 180 * u, y = 100 - Math.sin(u * Math.PI) * 62; path.push([x, y]); }
      if (path.length > 1) { g.strokeStyle = A.COLORS[0]; g.lineWidth = 7; g.beginPath(); g.moveTo(path[0][0], path[0][1]); for (var j = 1; j < path.length; j++) g.lineTo(path[j][0], path[j][1]); g.stroke(); }
      [a, b].forEach(function (p) { g.beginPath(); g.arc(p[0], p[1], 10, 0, 6.283); g.fillStyle = A.COLORS[0]; g.fill(); A.drawMark(g, A.MARKS[0], p[0], p[1], 10); });
      var hp = path[path.length - 1] || a;
      if (t < 0.85) { g.fillStyle = 'rgba(255,220,190,.95)'; g.strokeStyle = '#8a5a3c'; g.lineWidth = 2; g.beginPath(); g.ellipse(hp[0] + 8, hp[1] + 14, 9, 13, -0.4, 0, 6.283); g.fill(); g.stroke(); }
      void blk; void blk2;
      gRaf = requestAnimationFrame(f);
    }
    if (!gRaf) gRaf = requestAnimationFrame(f);
  }

  function bind() {
    $('logo').innerHTML = A.yarnBall('#E8505B', 34, { helmet: true });
    $('heroBall').innerHTML = A.yarnBall('#3D8BFD', 64, { happy: true });
    $('winBall').innerHTML = A.yarnBall('#22B573', 88, { happy: true, helmet: true });
    $('icoYarn').innerHTML = A.soldierIcon(22); $('icoCoin').innerHTML = A.coin(20);
    $('btnMenu').innerHTML = A.icon('gear', 22); $('btnBack').innerHTML = A.icon('back', 24);
    $('btnUndo').querySelector('.ti').innerHTML = A.icon('undo', 22);
    $('btnRestart').querySelector('.ti').innerHTML = A.icon('restart', 22);
    $('btnHint').querySelector('.ti').innerHTML = A.icon('hint', 22);
    var tis = document.querySelectorAll('.tab .ti'); for (var i = 0; i < tis.length; i++) tis[i].innerHTML = A.icon(tis[i].getAttribute('data-i'), 24);

    $('levelGrid').addEventListener('click', function (e) { var b = e.target.closest('.lv'); if (b && b.getAttribute('data-id')) { Sfx.unlock(); Sfx.click(); play(+b.getAttribute('data-id')); } });
    $('pgPrev').innerHTML = $('pgNext').innerHTML = A.icon('back', 22);
    $('pgPrev').addEventListener('click', function () { Sfx.click(); turn(page - 1); });
    $('pgNext').addEventListener('click', function () { Sfx.click(); turn(page + 1); });
    $('goNow').addEventListener('click', function () { Sfx.click(); $('goNum').value = ''; turn(lastPage()); });
    $('goForm').addEventListener('submit', function (e) {
      e.preventDefault(); var n = Math.floor(+$('goNum').value), top = nextId(); $('goNum').blur();
      if (!(n >= 1)) return; if (n > top) { PuzzleUI.toast('아직 ' + top + '번까지 열렸어요'); n = top; }
      Sfx.click(); turn(Math.floor((n - 1) / PAGE)); var b = $('levelGrid').querySelector('[data-id="' + n + '"]'); if (b) { b.focus(); b.scrollIntoView({ block: 'center' }); }
    });
    $('btnBack').addEventListener('click', function () { Sfx.click(); show('vLevels'); });
    $('btnUndo').addEventListener('click', function () { PuzzleUI.undo(); });
    $('btnRestart').addEventListener('click', function () { PuzzleUI.restart(); });
    $('btnHint').addEventListener('click', function () { if (D.hints > 0 && PuzzleUI.hint()) { D.hints--; keepPlay(); S.save(); refreshRes(); } });
    $('winNext').addEventListener('click', function () { $('ovWin').classList.add('hidden'); Sfx.click(); play(cur.id + 1); });
    $('winList').addEventListener('click', function () { $('ovWin').classList.add('hidden'); Sfx.click(); show('vLevels'); });
    $('guideOk').addEventListener('click', function () { D.guide = true; S.save(); $('ovGuide').classList.add('hidden'); Sfx.unlock(); Sfx.click(); });
    $('btnSound').addEventListener('click', toggleSound); $('mSound').addEventListener('click', toggleSound);
    $('btnMenu').addEventListener('click', function () { Sfx.click(); $('ovMenu').classList.remove('hidden'); });
    $('mClose').addEventListener('click', function () { $('ovMenu').classList.add('hidden'); });
    $('mGuide').addEventListener('click', function () { $('ovMenu').classList.add('hidden'); openGuide(); });
    $('mReset').addEventListener('click', function () { $('ovMenu').classList.add('hidden'); $('ovConfirm').classList.remove('hidden'); });
    $('cNo').addEventListener('click', function () { $('ovConfirm').classList.add('hidden'); });
    $('cYes').addEventListener('click', function () { S.reset(); D = S.data; App.D = D; $('ovConfirm').classList.add('hidden'); Sfx.setOn(D.sound); refreshRes(); wanted = 0; show('vLevels'); PuzzleUI.toast('처음부터 다시 시작해요'); if (window.Battle && Battle.reload) Battle.reload(); if (window.Village) Village.reload && Village.reload(); });
    var tabs = document.querySelectorAll('.tab');
    for (var t = 0; t < tabs.length; t++) tabs[t].addEventListener('click', function () { Sfx.unlock(); Sfx.click(); show(this.getAttribute('data-v')); });
    document.addEventListener('visibilitychange', function () { if (document.hidden) { keep(); Sfx.pause(); } else if (S.isStale()) S.newer(); else Sfx.resume(); });
    window.addEventListener('pagehide', keep);
    window.addEventListener('pageshow', function (e) { if (e.persisted && S.isStale()) S.newer(); });
    window.addEventListener('popstate', onBack);
    var mo = new MutationObserver(function () { setTimeout(syncHist, 0); });
    OVS.forEach(function (id) { mo.observe($(id), { attributes: true, attributeFilter: ['class'] }); });
    // offline + install when served from a web host (not when opened by double click: file:// has no service worker)
    if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) { window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () { }); }); }
  }
  // Back button (Android, browser): one extra history entry while something is open; back closes the top thing.
  var pushed = false, ignorePop = false, OVS = ['ovConfirm', 'ovSwap', 'ovMove', 'ovWho', 'ovMenu', 'ovGuide', 'ovWin'];
  function topOverlay() { for (var i = 0; i < OVS.length; i++) if (!$(OVS[i]).classList.contains('hidden')) return OVS[i]; return null; }
  function deep() { return !!topOverlay() || view !== 'vLevels'; }
  function syncHist() {
    try {
      if (deep() && !pushed) { history.pushState({ siltarae: 1 }, ''); pushed = true; }
      else if (!deep() && pushed) { pushed = false; ignorePop = true; history.back(); }
    } catch (e) { }
  }
  function onBack() {
    pushed = false;
    if (ignorePop) { ignorePop = false; return; }
    var ov = topOverlay();
    if (ov === 'ovGuide') { D.guide = true; S.save(); $(ov).classList.add('hidden'); }
    else if (ov === 'ovWin') { $(ov).classList.add('hidden'); show('vLevels'); }
    else if (ov) $(ov).classList.add('hidden');
    else if (view !== 'vLevels') show(view === 'vPlay' ? 'vLevels' : 'vLevels');
    setTimeout(syncHist, 0);
  }
  function toggleSound() { D.sound = !D.sound; Sfx.setOn(D.sound); S.save(); refreshRes(); if (D.sound) Sfx.click(); }

  window.App = { D: D, save: function () { S.save(); refreshRes(); }, refresh: refreshRes, play: play, show: show, keep: keep, toast: function (m, ms) { PuzzleUI.toast(m, ms); }, fmt: fmt, fmt100: function (x) { return x < 100 ? x.toFixed(2) : fmt(x); }, get data() { return S.data; } };
  Sfx.setOn(D.sound);
  PuzzleUI.init({ onWin: win, onState: function () { keepPlay(); S.save(); } });
  Keep.bind(); bind(); refreshRes(); grid();
  $('appVer').textContent = '버전 ' + (window.APP_VERSION || '');
  if (window.Battle) Battle.mount($('vBattle'));
  if (window.Village) Village.mount($('vVillage'));
});
