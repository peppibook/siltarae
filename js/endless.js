/* 실타래 수비대 - one place to ask for a level: 1..60 from levels.js, 61.. made by gen.js in small slices, ahead of time.
   No worker: a worker cannot be started from a page opened by double click, and slices keep one way for every place. */
(function () {
  'use strict';
  var L = window.LEVELS, Gen = window.Gen, BASE = L.length;
  var KEEP = 8, SLICE = 5;      // made levels kept in memory; milliseconds of work per slice
  var ready = {}, used = [], jobs = [], timer = 0, stats = [];
  function get(id) { return id <= BASE ? L[id - 1] || null : ready[id] || null; }
  function colors(id) { return id <= BASE ? L[id - 1].pairs.length : (ready[id] ? ready[id].pairs.length : Gen.spec(id).colors); }
  function touch(id) { var i = used.indexOf(id); if (i >= 0) used.splice(i, 1); used.push(id); while (used.length > KEEP) delete ready[used.shift()]; }
  function tick() {
    timer = 0; if (!jobs.length) return;
    var j = jobs[0], t0 = performance.now(), s, t;
    do { try { s = j.it.next(); } catch (e) { s = { done: true, value: null }; } t = performance.now(); } while (!s.done && t - t0 < SLICE);
    j.work += t - t0; j.longest = Math.max(j.longest, t - t0);
    if (s.done) {
      jobs.shift(); if (s.value) { ready[j.id] = s.value; touch(j.id); }
      stats.push({ id: j.id, work: j.work, longest: j.longest, wall: t - j.t0 }); if (stats.length > 200) stats.shift();
      j.cbs.forEach(function (f) { f(s.value); });
    }
    if (jobs.length) timer = setTimeout(tick, 4);
  }
  // cb (optional) gets the level; first = do this one before the others
  function prepare(id, cb, first) {
    var lv = get(id); if (lv) { if (id > BASE) touch(id); if (cb) cb(lv); return; }
    var j = null; for (var i = 0; i < jobs.length; i++) if (jobs[i].id === id) j = jobs.splice(i, 1)[0];
    if (!j) j = { id: id, it: Gen.make(id, L), cbs: [], work: 0, longest: 0, t0: performance.now() };
    if (cb) j.cbs.push(cb);
    if (first) jobs.unshift(j); else jobs.push(j);
    if (!timer) timer = setTimeout(tick, 4);
  }
  window.Endless = { BASE: BASE, get: get, colors: colors, prepare: prepare, stats: stats };
})();
