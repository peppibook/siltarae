/* 실타래 수비대 - local save, never leaves the device. Two copies: localStorage (first, written at once) and IndexedDB (second).
   Up to 4 players, each with an own record. Player 1 uses the key of 1.0.0 / 1.1.0, so an old record simply is player 1. */
(function () {
  'use strict';
  var BASE_KEY = 'siltarae-save-v1', PEOPLE_KEY = 'siltarae-people-v1', TIPS_KEY = 'siltarae-tips-v1', MAX_PEOPLE = 4, NAME_MAX = 8;
  function fresh() {
    return {
      v: 1, created: Date.now(),
      solved: {},          // level id -> best stars (1..3)
      firstClear: {},      // level id -> true (first-clear reward given)
      run: { top: 60, s: '' }, // endless levels: highest solved number, and the stars of the last RUN_KEEP of them (one digit each, newest last)
      hints: 3, sound: true, guide: false,
      yarn: 0,             // 실뭉치 병사 (soldiers) earned from puzzles
      coins: 0, thread: 0, // village resources
      battle: { wave: 1, best: 1, atk: 0, spd: 0, ring: 0, thr: 0 },
      village: { mill: 1, market: 1, yard: 0, tower: 0, library: 0, store: 1 },
      lastSeen: Date.now(), hintClock: 0, vtick: Date.now(), pend: { coins: 0, thread: 0 }, stats: { draws: 0, strikes: 0, wins: 0, waves: 0 },
      play: null,          // unfinished puzzle: {id, gen, lines, order, strikes, hint}
      fight: null,         // running wave: {wave, hp, t}
      seq: 0               // counts the saves: tells which copy is newer
    };
  }
  var MAPS = { solved: 0, firstClear: true }; // open maps: level id -> value (type taken from the sample)
  function merge(base, got) {
    for (var k in base) {
      if (!Object.prototype.hasOwnProperty.call(got, k)) continue;
      var b = base[k], g = got[k];
      if (Object.prototype.hasOwnProperty.call(MAPS, k)) { if (g && typeof g === 'object' && !Array.isArray(g)) { var m = {}; for (var id in g) if (typeof g[id] === typeof MAPS[k]) m[id] = g[id]; base[k] = m; } }
      else if (b && typeof b === 'object' && !Array.isArray(b)) { if (g && typeof g === 'object') base[k] = merge(b, g); }
      else if (typeof g === typeof b) base[k] = g;
    }
    return base;
  }
  var RUN_KEEP = 600; // the save stays this small however many levels are solved
  function tidy(d) { // whatever was stored, run is usable afterwards
    var r = d.run; r.top = Math.floor(r.top); if (!(r.top >= 60 && r.top < 1e9)) r.top = 60;
    var n = Math.min(RUN_KEEP, r.top - 60); r.s = n ? r.s.replace(/[^0-3]/g, '').slice(-n) : '';
    return d;
  }
  // ---------- one copy as text: plain JSON as before, plus a check number at the end (an older version of the game just ignores it) ----------
  function sum(s) { var h = 0x811c9dc5; for (var i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; }
  function pack(d) { var s = JSON.stringify(d); return s.slice(0, -1) + ',"ck":' + sum(s) + '}'; }
  function unpack(raw) { // -> data, or null when the text is damaged
    if (typeof raw !== 'string') return null;
    try {
      var m = /,"ck":(\d+)\}$/.exec(raw); if (m && sum(raw.slice(0, m.index) + '}') !== +m[1]) return null;
      var o = JSON.parse(raw); if (!o || typeof o !== 'object' || Array.isArray(o)) return null;
      var d = tidy(merge(fresh(), o)); if (!m) d.seq = 0; return d;
    } catch (e) { return null; }
  }
  // ---------- localStorage / IndexedDB, both may be missing or full ----------
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }
  function lsDel(k) { try { localStorage.removeItem(k); } catch (e) { } }
  // several texts together: all of them are written, or none (null = remove). Only after that the second copy is touched, so a refused change is in no store.
  function lsAll(pairs) {
    pairs = pairs.filter(function (p) { return p[1] !== null; }).concat(pairs.filter(function (p) { return p[1] === null; })); // removing comes last: what is gone could not be put back into a full store
    var old = pairs.map(function (p) { return lsGet(p[0]); });
    for (var i = 0; i < pairs.length; i++) {
      if (pairs[i][1] === null) { lsDel(pairs[i][0]); if (lsGet(pairs[i][0]) === null) continue; } else if (lsSet(pairs[i][0], pairs[i][1])) continue;
      while (--i >= 0) if (old[i] === null) lsDel(pairs[i][0]); else lsSet(pairs[i][0], old[i]);
      return false;
    }
    return true;
  }
  var db = null, dbWait = null;
  function openDb() {
    if (!dbWait) dbWait = new Promise(function (ok) {
      try {
        var r = indexedDB.open('siltarae', 1);
        r.onupgradeneeded = function () { r.result.createObjectStore('copy'); };
        r.onsuccess = function () { db = r.result; db.onversionchange = function () { db.close(); db = null; dbWait = null; }; db.onclose = function () { db = null; dbWait = null; }; ok(db); };
        r.onerror = r.onblocked = function () { ok(null); };
      } catch (e) { ok(null); }
    });
    return dbWait;
  }
  function idb(mode, f) { // -> promise of the value, or undefined when it did not work
    return openDb().then(function (d) {
      if (!d) return undefined;
      return new Promise(function (ok) {
        try { var t = d.transaction('copy', mode), q = f(t.objectStore('copy')); t.oncomplete = function () { ok(mode === 'readonly' ? q.result : true); }; t.onerror = t.onabort = function () { ok(undefined); }; }
        catch (e) { ok(undefined); }
      });
    });
  }
  function idbGet(k) { return idb('readonly', function (s) { return s.get(k); }); }
  function idbSet(k, v) { return idb('readwrite', function (s) { return s.put(v, k); }); }
  function idbDel(k) { return idb('readwrite', function (s) { return s.delete(k); }); }

  // ---------- players ----------
  function slotKey(i) { return i === 1 ? BASE_KEY : BASE_KEY + '-p' + i; }
  function cleanName(s) { return String(s == null ? '' : s).replace(/[\u0000-\u001f<>&"']/g, '').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX); }
  function readPeople(raw) {
    var p = null, seen = {}; try { p = JSON.parse(raw); } catch (e) { }
    if (!p || !Array.isArray(p.list)) return null;
    var list = p.list.filter(function (x) { return x && x.id >= 1 && x.id <= MAX_PEOPLE && x.id === Math.floor(x.id) && !seen[x.id] && (seen[x.id] = 1); }).map(function (x) { return { id: x.id, name: cleanName(x.name) || '사람 ' + x.id }; });
    if (!list.length) return null;
    return { cur: seen[p.cur] ? p.cur : list[0].id, list: list };
  }
  var people = { cur: 1, list: [{ id: 1, name: '사람 1' }] };
  // the list of players changes only when the first copy took it (more = other texts that belong to the same change)
  function setPeople(next, more) { var s = JSON.stringify(next); if (!lsAll([[PEOPLE_KEY, s]].concat(more || []))) return false; people = next; idbSet(PEOPLE_KEY, s); return true; }
  function others(id) { return people.list.filter(function (p) { return p.id !== id; }); }

  var stale = false, failed = false;
  var S = {
    // stars of an endless level: 1..3, or 0 = solved but too long ago to remember / not solved
    runStars: function (d, id) { var i = d.run.s.length - 1 - (d.run.top - id); return id > 60 && id <= d.run.top && i >= 0 ? +d.run.s.charAt(i) : 0; },
    runSet: function (d, id, st) {
      var r = d.run, i;
      if (id === r.top + 1) { r.top = id; r.s = (r.s + st).slice(-RUN_KEEP); }
      else { i = r.s.length - 1 - (r.top - id); if (id > 60 && id <= r.top && i >= 0 && st > +r.s.charAt(i)) r.s = r.s.slice(0, i) + st + r.s.slice(i + 1); }
    },
    RUN_KEEP: RUN_KEEP, KEY: BASE_KEY, fresh: fresh, unpack: unpack, pack: pack,
    data: fresh(), restored: '', // '' | 'second' = the first copy was missing or damaged and the second one was used | 'lost' = both damaged
    onFail: null,                 // called with true/false when saving stops / works again

    // reads both copies, then calls f once. A copy that is damaged is never used; of two good ones the newer.
    ready: function (f) {
      var done = false, k;
      function people1(raw2) { people = readPeople(lsGet(PEOPLE_KEY)) || readPeople(raw2) || guessPeople(); }
      function guessPeople() { var l = []; for (var i = 1; i <= MAX_PEOPLE; i++) if (i === 1 || lsGet(slotKey(i))) l.push({ id: i, name: '사람 ' + i }); return { cur: 1, list: l }; }
      function go(raw2) {
        if (done) return; done = true;
        var raw1 = lsGet(k), a = unpack(raw1), b = unpack(raw2);
        S.KEY = k; S.restored = '';
        if (a && b && a.seq && b.seq > a.seq) { a = b; } // the last write reached only the second copy
        else if (!a && b) { a = b; S.restored = 'second'; }
        else if (!a && raw1) { S.restored = 'lost'; lsSet(k + '-damaged', raw1); } // both copies unreadable: the text is kept aside, not overwritten
        S.data = a || fresh(); if (b) S.data.seq = Math.max(S.data.seq, b.seq); // a record written by an older version has no count: it must not look older than the second copy
        f(S.data);
        S.save();
      }
      var wait = setTimeout(function () { people1(null); k = slotKey(people.cur); go(null); }, 1200); // a browser whose IndexedDB never answers
      idbGet(PEOPLE_KEY).then(function (p2) { if (done) return; people1(p2); k = slotKey(people.cur); return idbGet(k).then(function (r) { clearTimeout(wait); go(r); }); });
    },
    // true = at least the first copy is written
    save: function () {
      if (stale) return false;
      var now = lsGet(S.KEY), m = now && /"seq":(\d+)/.exec(now);
      if (m && +m[1] > S.data.seq) { S.newer(); return false; } // the same record was played on in another tab: never write the older one over it
      S.data.seq++;
      var s = pack(S.data), ok = lsSet(S.KEY, s);
      idbSet(S.KEY, s).then(function (ok2) { var bad = !ok && !ok2; if (bad !== failed) { failed = bad; if (S.onFail) S.onFail(bad); } });
      return ok;
    },
    isStale: function () { var now = lsGet(S.KEY), m = now && /"seq":(\d+)/.exec(now); return !!(m && +m[1] > S.data.seq); },
    newer: function () { if (!stale) { stale = true; location.reload(); } },
    reset: function () { var q = S.data.seq; S.data = fresh(); S.data.seq = q; lsDel(S.KEY + '-before'); lsDel(S.KEY + '-damaged'); S.save(); },
    askPersist: function () { try { if (navigator.storage && navigator.storage.persist) navigator.storage.persisted().then(function (y) { if (!y) return navigator.storage.persist(); }).catch(function () { }); } catch (e) { } },

    // replace, takeBack, usePerson: true = it is stored; the page is loaded again and this page writes nothing more.
    // false = nothing changed, neither here nor in one of the two copies.
    swap: function (d, before) {
      if (stale) return false; if (S.isStale()) { S.newer(); return false; }
      d.seq = S.data.seq + 1; var s = pack(d); if (!lsAll([[S.KEY + '-before', before], [S.KEY, s]])) return false;
      S.data = d; stale = true; idbSet(S.KEY, s); return true;
    },
    // replace the whole record (from a transfer code); the present one is kept once and can be taken back
    replace: function (d) { return S.swap(d, pack(S.data)); },
    before: function () { return unpack(lsGet(S.KEY + '-before')); },
    takeBack: function () { var b = S.before(); return !!b && S.swap(b, null); },

    people: function () { return { cur: people.cur, max: MAX_PEOPLE, nameMax: NAME_MAX, list: people.list.map(function (p) { return { id: p.id, name: p.name, data: p.id === people.cur ? S.data : unpack(lsGet(slotKey(p.id))) }; }) }; },
    addPerson: function (name) { // -> id or 0
      if (people.list.length >= MAX_PEOPLE) return 0;
      var id = 1; while (people.list.some(function (p) { return p.id === id; })) id++;
      // starts with an own empty record, counted from now: whatever an earlier player left in this place is always older
      var d = fresh(); d.seq = Date.now(); return setPeople({ cur: people.cur, list: people.list.concat([{ id: id, name: cleanName(name) || '사람 ' + id }]) }, [[slotKey(id), pack(d)], [slotKey(id) + '-before', null], [slotKey(id) + '-damaged', null]]) ? id : 0;
    },
    renamePerson: function (id, name) { var n = cleanName(name); return !!n && setPeople({ cur: people.cur, list: people.list.map(function (p) { return { id: p.id, name: p.id === id ? n : p.name }; }) }); },
    usePerson: function (id) { if (!people.list.some(function (p) { return p.id === id; }) || !S.save() || !setPeople({ cur: id, list: people.list })) return false; stale = true; return true; },
    removePerson: function (id) { if (id === people.cur || people.list.length < 2) return Promise.resolve(false); var k = slotKey(id); if (!setPeople({ cur: people.cur, list: others(id) }, [[k, null], [k + '-before', null], [k + '-damaged', null]])) return Promise.resolve(false); return idbDel(k).then(function () { return true; }); },

    // small notes of this device (which hints were closed), not of a player
    tips: function () { try { return JSON.parse(lsGet(TIPS_KEY)) || {}; } catch (e) { return {}; } },
    setTip: function (k, v) { var t = S.tips(); t[k] = v; lsSet(TIPS_KEY, JSON.stringify(t)); }
  };
  window.Save = S;
})();
