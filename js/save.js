/* 실타래 수비대 - local save (localStorage, versioned). Never leaves the device. */
(function () {
  'use strict';
  var KEY = 'siltarae-save-v1';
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
      lastSeen: Date.now(), hintClock: 0, vtick: Date.now(), pend: { coins: 0, thread: 0 }, stats: { draws: 0, strikes: 0, wins: 0, waves: 0 }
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
  var S = {
    // stars of an endless level: 1..3, or 0 = solved but too long ago to remember / not solved
    runStars: function (d, id) { var i = d.run.s.length - 1 - (d.run.top - id); return id > 60 && id <= d.run.top && i >= 0 ? +d.run.s.charAt(i) : 0; },
    runSet: function (d, id, st) {
      var r = d.run, i;
      if (id === r.top + 1) { r.top = id; r.s = (r.s + st).slice(-RUN_KEEP); }
      else { i = r.s.length - 1 - (r.top - id); if (id > 60 && id <= r.top && i >= 0 && st > +r.s.charAt(i)) r.s = r.s.slice(0, i) + st + r.s.slice(i + 1); }
    },
    RUN_KEEP: RUN_KEEP,
    data: fresh(),
    load: function () {
      try { var raw = localStorage.getItem(KEY); if (raw) S.data = tidy(merge(fresh(), JSON.parse(raw))); } catch (e) { S.data = fresh(); }
      return S.data;
    },
    save: function () { try { localStorage.setItem(KEY, JSON.stringify(S.data)); return true; } catch (e) { return false; } },
    reset: function () { try { localStorage.removeItem(KEY); } catch (e) { } S.data = fresh(); S.save(); },
    fresh: fresh, KEY: KEY
  };
  window.Save = S;
})();
