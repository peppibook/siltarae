/* 실타래 수비대 - puzzle rules (shared by the game and the Node tests).
   Board units: the board is the square 0..1 x 0..1. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Core = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var C = {
    DOT_R: 0.032,      // drawn dot radius
    TOUCH_R: 0.068,    // a finger press this close to a dot starts a line
    END_R: 0.052,      // the line commits when it comes this close to its partner dot
    FOREIGN_R: 0.028,  // the centre line must stay this far from another colour's dot centre
    OWN_ZONE: 0.05,    // around a line's own dots the outline rule is relaxed (dots sit on the outline)
    MIN_STEP: 0.006    // input points closer than this to the last kept point are skipped
  };

  function dist(ax, ay, bx, by) { var dx = ax - bx, dy = ay - by; return Math.sqrt(dx * dx + dy * dy); }

  // closest point on segment a-b to p: {d, x, y, t}
  function segPoint(ax, ay, bx, by, px, py) {
    var vx = bx - ax, vy = by - ay, L = vx * vx + vy * vy, t = 0;
    if (L > 1e-12) { t = ((px - ax) * vx + (py - ay) * vy) / L; if (t < 0) t = 0; else if (t > 1) t = 1; }
    var x = ax + vx * t, y = ay + vy * t;
    return { d: dist(x, y, px, py), x: x, y: y, t: t };
  }

  // proper intersection of p1-p2 and p3-p4: {t (along p1-p2), x, y} or null
  function segCross(x1, y1, x2, y2, x3, y3, x4, y4) {
    var d = (x2 - x1) * (y4 - y3) - (y2 - y1) * (x4 - x3);
    if (Math.abs(d) < 1e-14) return null; // parallel: treated as not crossing (centre lines cannot overlap exactly in practice)
    var t = ((x3 - x1) * (y4 - y3) - (y3 - y1) * (x4 - x3)) / d;
    var u = ((x3 - x1) * (y2 - y1) - (y3 - y1) * (x2 - x1)) / d;
    if (t < 0 || t > 1 || u < 0 || u > 1) return null;
    return { t: t, x: x1 + (x2 - x1) * t, y: y1 + (y2 - y1) * t };
  }

  function inPoly(poly, x, y) {
    var inside = false;
    for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      var xi = poly[i][0], yi = poly[i][1], xj = poly[j][0], yj = poly[j][1];
      if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) inside = !inside;
    }
    return inside;
  }

  function distToPoly(poly, x, y) {
    var m = Infinity;
    for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      var r = segPoint(poly[j][0], poly[j][1], poly[i][0], poly[i][1], x, y);
      if (r.d < m) m = r.d;
    }
    return m;
  }

  /* level = {shape:[[x,y]...], pairs:[{c, a:[x,y], b:[x,y]}...], sol:[[[x,y]...]...]} */
  function Puzzle(level) {
    this.level = level;
    this.shape = level.shape;
    this.dots = [];
    for (var i = 0; i < level.pairs.length; i++) {
      var p = level.pairs[i];
      this.dots.push({ pair: i, end: 0, x: p.a[0], y: p.a[1] });
      this.dots.push({ pair: i, end: 1, x: p.b[0], y: p.b[1] });
    }
    this.lines = new Array(level.pairs.length); // committed point lists (null = not connected)
    for (var k = 0; k < this.lines.length; k++) this.lines[k] = null;
    this.active = null;
    this.history = [];
    this.strikes = 0;
  }

  Puzzle.prototype.dotAt = function (x, y, radius) {
    var best = null, bd = radius;
    for (var i = 0; i < this.dots.length; i++) {
      var d = dist(this.dots[i].x, this.dots[i].y, x, y);
      if (d <= bd) { bd = d; best = this.dots[i]; }
    }
    return best;
  };

  // start a line; returns {ok, pair}
  Puzzle.prototype.begin = function (x, y) {
    this.active = null;
    var dot = this.dotAt(x, y, C.TOUCH_R);
    if (!dot) return { ok: false };
    var pair = dot.pair, other = this.dots[pair * 2 + (1 - dot.end)];
    this.active = { pair: pair, pts: [[dot.x, dot.y]], target: other, prev: this.lines[pair] };
    if (this.lines[pair]) this.lines[pair] = null; // redraw: the old line is lifted while drawing
    return { ok: true, pair: pair };
  };

  // first rule broken by segment (ax,ay)-(bx,by) for line `pair`: {t,x,y,kind} or null
  Puzzle.prototype.check = function (pair, ax, ay, bx, by) {
    var hit = null;
    function take(t, x, y, kind) { if (!hit || t < hit.t) hit = { t: t, x: x, y: y, kind: kind }; }
    var i, j, r;
    // other colours' dots
    for (i = 0; i < this.dots.length; i++) {
      var d = this.dots[i];
      if (d.pair === pair) continue;
      r = segPoint(ax, ay, bx, by, d.x, d.y);
      if (r.d < C.FOREIGN_R) take(r.t, r.x, r.y, 'dot');
    }
    // other committed lines
    for (i = 0; i < this.lines.length; i++) {
      var L = this.lines[i];
      if (!L || i === pair) continue;
      for (j = 1; j < L.length; j++) {
        r = segCross(ax, ay, bx, by, L[j - 1][0], L[j - 1][1], L[j][0], L[j][1]);
        if (r) take(r.t, r.x, r.y, 'cross');
      }
    }
    // outline
    var own0 = this.dots[pair * 2], own1 = this.dots[pair * 2 + 1], S = this.shape;
    function nearOwn(x, y) { return dist(x, y, own0.x, own0.y) < C.OWN_ZONE || dist(x, y, own1.x, own1.y) < C.OWN_ZONE; }
    for (i = 0, j = S.length - 1; i < S.length; j = i++) {
      r = segCross(ax, ay, bx, by, S[j][0], S[j][1], S[i][0], S[i][1]);
      if (r && !nearOwn(r.x, r.y)) take(r.t, r.x, r.y, 'out');
    }
    if (!nearOwn(bx, by) && !inPoly(S, bx, by)) take(1, bx, by, 'out');
    return hit;
  };

  // continue the active line; returns {} | {done:true, pair} | {fail:{x,y,kind}, pair}
  Puzzle.prototype.move = function (x, y) {
    var a = this.active;
    if (!a) return {};
    var last = a.pts[a.pts.length - 1];
    if (dist(last[0], last[1], x, y) < C.MIN_STEP) return {};
    var tg = a.target;
    var near = segPoint(last[0], last[1], x, y, tg.x, tg.y);
    var endX = x, endY = y, finishing = false;
    if (near.d < C.END_R) { endX = near.x; endY = near.y; finishing = true; }
    var hit = this.check(a.pair, last[0], last[1], endX, endY);
    if (!hit && finishing) hit = this.check(a.pair, endX, endY, tg.x, tg.y);
    if (hit) return this.refuse(hit);
    if (finishing) {
      if (dist(endX, endY, last[0], last[1]) > 1e-9 && dist(endX, endY, tg.x, tg.y) > 1e-9) a.pts.push([endX, endY]);
      a.pts.push([tg.x, tg.y]);
      this.lines[a.pair] = a.pts;
      this.history.push({ pair: a.pair, prev: a.prev });
      var p = a.pair;
      this.active = null;
      return { done: true, pair: p };
    }
    a.pts.push([x, y]);
    return {};
  };

  Puzzle.prototype.refuse = function (hit) {
    var a = this.active;
    this.strikes++;
    if (a.prev) this.lines[a.pair] = a.prev; // a refused redraw gives the old line back
    this.active = null;
    return { fail: { x: hit.x, y: hit.y, kind: hit.kind }, pair: a.pair };
  };

  // finger lifted before the partner dot: the unfinished line is dropped
  Puzzle.prototype.end = function () {
    var a = this.active;
    if (!a) return {};
    if (a.prev) this.lines[a.pair] = a.prev;
    this.active = null;
    return { dropped: true, pair: a.pair };
  };

  Puzzle.prototype.undo = function () {
    if (this.active) this.end();
    var h = this.history.pop();
    if (!h) return false;
    this.lines[h.pair] = h.prev;
    return true;
  };

  Puzzle.prototype.restart = function () {
    this.active = null;
    for (var i = 0; i < this.lines.length; i++) this.lines[i] = null;
    this.history = [];
  };

  Puzzle.prototype.solved = function () {
    for (var i = 0; i < this.lines.length; i++) if (!this.lines[i]) return false;
    return true;
  };

  Puzzle.prototype.connected = function () {
    var n = 0;
    for (var i = 0; i < this.lines.length; i++) if (this.lines[i]) n++;
    return n;
  };

  // draw a stored solution path through the same rules (used by hint replay and tests)
  Puzzle.prototype.replayPath = function (pts) {
    var r = this.begin(pts[0][0], pts[0][1]);
    if (!r.ok) return { ok: false, why: 'start' };
    for (var i = 1; i < pts.length; i++) {
      var m = this.move(pts[i][0], pts[i][1]);
      if (m.fail) return { ok: false, why: m.fail.kind, at: m.fail };
      if (m.done) return { ok: true };
    }
    this.end();
    return { ok: false, why: 'unfinished' };
  };

  return { C: C, Puzzle: Puzzle, dist: dist, segPoint: segPoint, segCross: segCross, inPoly: inPoly, distToPoly: distToPoly };
});
