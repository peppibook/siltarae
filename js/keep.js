/* 실타래 수비대 - the screens around the record: 「이어서 하기」, 「기록 옮기기」, 「놀이하는 사람」, the quiet hint, the warning when saving fails. */
(function () {
  'use strict';
  var S = window.Save, T = window.Transfer, $ = function (id) { return document.getElementById(id); }, incoming = null, armed = 0, naming = 0;
  function show(id, on) { $(id).classList.toggle('hidden', on === false); }
  function count(d) { return Object.keys(d.solved).length + (d.run.top - 60); }
  function line(d) { return '푼 레벨 ' + count(d) + '개 · 물결 ' + d.battle.wave; }

  // ---------- 「이어서 하기」 on the level list ----------
  function resume() {
    var d = S.data, box = $('resume'), h = '', p = d.play, f = d.fight, n;
    if (p && Array.isArray(p.lines)) { n = p.lines.filter(Boolean).length; h += '<button class="rs" data-go="play"><b>하던 퍼즐 이어서 하기</b><span>레벨 ' + (+p.id) + ' · 이은 실 ' + n + '개' + (p.strikes ? ' · ✕ ' + (+p.strikes) + '번' : '') + '</span></button>'; }
    if (f && f.wave === d.battle.wave) h += '<button class="rs" data-go="fight"><b>하던 전투 이어서 하기</b><span>물결 ' + (+f.wave) + ' · ' + Math.ceil(+f.t) + '초 남음</span></button>';
    box.innerHTML = h; show('resume', !!h);
    var who = S.people(), me = who.list.filter(function (x) { return x.id === who.cur; })[0];
    $('whoBtn').textContent = me ? '놀이하는 사람: ' + me.name : ''; show('whoBtn', who.list.length > 1);
    hint();
  }

  // ---------- 「기록 옮기기」 ----------
  function openMove() {
    App.keep(); incoming = null; $('mvCode').value = T.encode(S.data); $('mvIn').value = ''; $('mvMsg').textContent = ''; $('mvNow').textContent = '지금 기록: ' + line(S.data);
    show('mvBack', !!S.before()); show('ovMenu', false); show('ovMove');
  }
  function copy() {
    var t = $('mvCode'), ok = function () { App.toast('코드를 복사했어요'); };
    function old() { t.focus(); t.select(); t.setSelectionRange(0, t.value.length); var y = false; try { y = document.execCommand('copy'); } catch (e) { } if (y) ok(); else App.toast('코드를 길게 눌러 복사해 주세요'); }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t.value).then(ok, old); else old();
  }
  var WHY = { none: '코드를 찾지 못했어요. SIL1. 로 시작하는 글자를 모두 붙여 넣어 주세요.', newer: '더 새로운 게임에서 만든 코드예요. 게임을 새로 연 뒤 다시 해 주세요.', two: '코드가 둘 이상 들어 있어요. 가져올 코드 하나만 붙여 넣어 주세요. 지금 기록은 그대로예요.', broken: '코드가 잘렸거나 바뀌었어요. 처음부터 끝까지 다시 복사해 주세요. 지금 기록은 그대로예요.' };
  function check() {
    var r = T.decode($('mvIn').value, S.fresh());
    if (!r.data) { $('mvMsg').textContent = WHY[r.why]; Sfx.fail(); return; }
    incoming = r.data; $('mvMsg').textContent = '';
    var a = S.data, b = incoming, rows = [['푼 레벨', count(a), count(b)], ['전투 물결', a.battle.wave, b.battle.wave], ['실뭉치 병사', a.yarn, b.yarn], ['동전', a.coins, b.coins]];
    $('mvTable').innerHTML = '<tr><th></th><th>지금 여기</th><th>가져올 기록</th></tr>' + rows.map(function (x) { return '<tr><th>' + x[0] + '</th><td>' + App.fmt(x[1]) + '</td><td>' + App.fmt(x[2]) + '</td></tr>'; }).join('');
    $('mvWarn').textContent = count(a) > count(b) || a.battle.wave > b.battle.wave ? '지금 여기 기록이 더 앞선 것이 있어요. 잘 보고 골라 주세요.' : '';
    show('ovMove', false); show('ovSwap');
  }
  function again(msg) { S.setTip('say', msg); location.reload(); }
  function swap() { if (!incoming) return; if (S.replace(incoming)) again('기록을 가져왔어요'); else { show('ovSwap', false); App.toast('저장하지 못했어요. 지금 기록은 그대로예요.'); } }

  // ---------- 「놀이하는 사람」 ----------
  function openWho() {
    App.keep(); show('ovMenu', false); show('ovWho'); armed = naming = 0; who();
  }
  function who() {
    var p = S.people(), box = $('whoList'); box.textContent = '';
    p.list.forEach(function (x) {
      var row = document.createElement('div'); row.className = 'who' + (x.id === p.cur ? ' on' : '');
      var b = document.createElement('button'); b.className = 'who-go'; b.dataset.id = x.id; b.innerHTML = '<b></b><span></span>'; b.firstChild.textContent = x.name; b.lastChild.textContent = (x.id === p.cur ? '지금 놀이 중 · ' : '') + (x.data && (count(x.data) || x.data.battle.wave > 1) ? line(x.data) : '아직 기록이 없어요');
      var r = document.createElement('button'); r.className = 'who-x'; r.dataset.id = x.id; r.dataset.act = x.id === p.cur ? 'name' : 'del'; r.textContent = x.id === p.cur ? '이름' : armed === x.id ? '정말요?' : '지우기';
      row.appendChild(b); row.appendChild(r); box.appendChild(row);
    });
    var full = p.list.length >= p.max; show('whoForm', !full || naming > 0); $('whoName').maxLength = p.nameMax; $('whoAdd').textContent = naming ? '바꾸기' : '더하기';
  }
  function whoClick(e) {
    var b = e.target.closest('button'); if (!b) return; var id = +b.dataset.id, p = S.people(); Sfx.click();
    if (b.classList.contains('who-go')) { if (id === p.cur) { show('ovWho', false); return; } if (S.usePerson(id)) location.reload(); else App.toast('저장하지 못해 바꿀 수 없어요'); }
    else if (b.dataset.act === 'name') { naming = id; who(); $('whoName').value = p.list.filter(function (x) { return x.id === id; })[0].name; $('whoName').focus(); $('whoName').select(); }
    else if (armed !== id) { armed = id; who(); App.toast('이 사람의 기록이 모두 지워져요. 한 번 더 누르면 지워요.'); }
    else { armed = 0; S.removePerson(id).then(function (ok) { if (!ok) App.toast('저장하지 못해 지울 수 없어요'); who(); resume(); }); }
  }

  // ---------- the quiet hint: only after something is worth keeping, at most three times, a month apart ----------
  function place() {
    var u = navigator.userAgent, alone = navigator.standalone === true || (window.matchMedia && matchMedia('(display-mode: standalone)').matches);
    if (alone || !/^https?:$/.test(location.protocol)) return '';
    if (/KAKAOTALK/i.test(u)) return 'kakao';
    var ios = /iPhone|iPad|iPod/.test(u) || (/Macintosh/.test(u) && navigator.maxTouchPoints > 1);
    return ios && /Version\/[\d.]+.*Safari\//.test(u) && !/CriOS|FxiOS|EdgiOS|OPiOS|NAVER|DaumApps|Line\//i.test(u) ? 'safari' : '';
  }
  var hinted = false;
  function hint() {
    var w = place(), t = S.tips(), n = t.hintN || 0;
    if (hinted || !w || count(S.data) < 3 || n >= 3 || Date.now() - (t.hintAt || 0) < 30 * 86400000) return;
    hinted = true; S.setTip('hintN', n + 1); S.setTip('hintAt', Date.now());
    $('tipText').textContent = w === 'kakao'
      ? '카카오톡 안에서 하고 있어요. 여기 기록은 다른 브라우저와 따로예요. 메뉴의 「다른 브라우저로 열기」로 연 다음, 코드로 기록을 가져가면 더 안전해요.'
      : '사파리는 7일 넘게 안 오면 기록을 지울 수 있어요. 공유 단추의 「홈 화면에 추가」로 만든 아이콘으로 열면 오래 남아요. 아이콘은 새 기록으로 시작하니 코드로 옮겨 주세요.';
    show('tip');
  }

  function bind() {
    $('resume').addEventListener('click', function (e) { var b = e.target.closest('.rs'); if (!b) return; Sfx.unlock(); Sfx.click(); if (b.dataset.go === 'play') App.play(S.data.play.id); else App.show('vBattle'); });
    $('mMove').addEventListener('click', openMove); $('tipMove').addEventListener('click', function () { show('tip', false); openMove(); }); $('sfMove').addEventListener('click', openMove);
    $('mvCopy').addEventListener('click', copy); $('mvGo').addEventListener('click', check);
    $('mvBack').addEventListener('click', function () { if (S.takeBack()) again('앞의 기록으로 되돌렸어요'); else App.toast('저장하지 못했어요. 지금 기록은 그대로예요.'); });
    $('swNo').addEventListener('click', function () { incoming = null; show('ovSwap', false); App.toast('그대로 두었어요'); }); $('swYes').addEventListener('click', swap);
    $('mvClose').addEventListener('click', function () { show('ovMove', false); });
    $('mWho').addEventListener('click', openWho); $('whoBtn').addEventListener('click', openWho); $('whoClose').addEventListener('click', function () { show('ovWho', false); });
    $('whoList').addEventListener('click', whoClick);
    $('whoForm').addEventListener('submit', function (e) { e.preventDefault(); var v = $('whoName').value; if (!v.trim()) { App.toast('이름을 적어 주세요'); return; } if (naming) { if (!S.renamePerson(naming, v)) { App.toast('저장하지 못해 바꿀 수 없어요'); return; } naming = 0; $('whoName').value = ''; $('whoName').blur(); who(); resume(); return; } if (S.addPerson(v)) { $('whoName').value = ''; $('whoName').blur(); who(); resume(); } else App.toast('저장하지 못해 더할 수 없어요'); });
    $('tipClose').addEventListener('click', function () { show('tip', false); });
    S.onFail = function (bad) { show('saveFail', bad); };
    var say = S.tips().say;
    if (say) S.setTip('say', '');
    if (S.restored === 'second') say = '기록 한 벌이 상해서 다른 한 벌로 되살렸어요';
    if (S.restored === 'lost') say = '저장된 기록을 읽지 못했어요. 옮기기 코드가 있으면 되살릴 수 있어요';
    if (say) setTimeout(function () { App.toast(say, 4000); }, 500);
  }
  window.Keep = { bind: bind, resume: resume };
})();
