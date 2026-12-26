/* 실타래 수비대 - battle/village numbers in one place. UMD: the game and Node (balance sim, tests) use the same file. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Econ = factory();
})(this, function () {
  'use strict';
  var WAVE_TIME = 30;            // seconds to beat one boss
  var MAX = { atk: 40, spd: 20, ring: 7, thr: 200 };
  function slots(ring) { return 8 + ring * 8; }                       // soldiers on the field
  function bossHp(w) { return Math.round(30 * Math.pow(1.26, w - 1)); }
  function waveCoins(w) { return 10 + w * 5; }
  function waveThread(w) { return w % 5 === 0 ? 2 + Math.floor(w / 5) : 0; }
  function upCost(kind, lvl) {
    var base = { atk: 30, spd: 45, ring: 80, thr: 20 }[kind], grow = { atk: 1.32, spd: 1.42, ring: 1.9, thr: 1.3 }[kind]; // thr is paid in thread, the rest in coins
    return Math.round(base * Math.pow(grow, lvl));
  }
  // vill = village levels object (may be missing). yard = training yard: +10% damage per level.
  function army(b, yarn, vill) {
    vill = vill || {};
    var field = Math.min(yarn, slots(b.ring)), reserve = Math.max(0, yarn - field);
    var dmg = (1 + 0.25 * b.atk) * (1 + 0.004 * reserve) * (1 + 0.1 * (vill.yard || 0)) * Math.pow(1.1, b.thr || 0); // 실 엮기: x1.1 per level
    var rate = 1 + 0.12 * b.spd + 0.05 * (vill.tower || 0);            // shots per second per soldier
    return { field: field, reserve: reserve, dmg: dmg, rate: rate, dps: field * dmg * rate };
  }
  function canWin(b, yarn, vill, w) { return army(b, yarn, vill).dps * WAVE_TIME >= bossHp(w); }
  // ---------- village ----------
  var VMAX = 20;
  var BUILD = {
    market:  { c: 40,  cg: 1.6,  t: 0, tg: 1.5,  tFrom: 2 },   // coins per hour
    mill:    { c: 60,  cg: 1.6,  t: 0, tg: 1.5,  tFrom: 99 },  // thread per hour
    yard:    { c: 80,  cg: 1.55, t: 3, tg: 1.45, tFrom: 0 },   // +10% battle damage
    tower:   { c: 100, cg: 1.55, t: 4, tg: 1.45, tFrom: 0 },   // +0.05 shots/s
    library: { c: 120, cg: 1.7,  t: 5, tg: 1.5,  tFrom: 0 },   // free hints over time
    store:   { c: 70,  cg: 1.6,  t: 2, tg: 1.5,  tFrom: 1 }    // hours kept while away
  };
  function vCost(k, lvl) {
    var b = BUILD[k];
    return { coins: Math.round(b.c * Math.pow(b.cg, lvl)), thread: lvl >= b.tFrom ? Math.max(1, Math.round((b.t || 2) * Math.pow(b.tg, lvl))) : 0 };
  }
  function coinRate(v, best) { return 30 * (v.market || 0) * (1 + 0.05 * Math.max(0, (best || 1) - 1)); } // per hour; +5% per best wave beyond 1
  function threadRate(v) { return 2 * (v.mill || 0); }               // per hour
  function capHours(v) { return 2 + 2 * (v.store || 0); }
  function hintHours(v) { return v.library ? 6 / v.library : 0; }    // hours per free hint (0 = none)
  var HINT_MAX = 9;
  // Time passes: returns the new state pieces. dtMs is clamped: negative (clock set back) = 0, more than the cap = cap.
  function grow(v, pend, hintClock, hints, dtMs, best) {
    var cap = capHours(v), h = Math.max(0, Math.min(cap, dtMs / 3600000));
    var cr = coinRate(v, best), pc = Math.min(cr * cap, pend.coins + cr * h);
    var pt = Math.min(threadRate(v) * cap, pend.thread + threadRate(v) * h);
    var hc = hintClock, hs = hints, per = hintHours(v);
    if (per > 0 && hs < HINT_MAX) { hc += h; while (hc >= per && hs < HINT_MAX) { hc -= per; hs++; } if (hs >= HINT_MAX) hc = 0; } else hc = 0;
    return { pend: { coins: pc, thread: pt }, hintClock: hc, hints: hs, hours: h };
  }
  return { WAVE_TIME: WAVE_TIME, MAX: MAX, slots: slots, bossHp: bossHp, waveCoins: waveCoins, waveThread: waveThread, upCost: upCost, PAY: { atk: 'coins', spd: 'coins', ring: 'coins', thr: 'thread' }, army: army, canWin: canWin, VMAX: VMAX, BUILD: BUILD, vCost: vCost, coinRate: coinRate, threadRate: threadRate, capHours: capHours, hintHours: hintHours, HINT_MAX: HINT_MAX, grow: grow };
});
