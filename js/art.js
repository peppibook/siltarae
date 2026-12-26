/* 실타래 수비대 - all pictures drawn by code (SVG strings + canvas helpers). Own character: 털실이 (a yarn ball). */
(function () {
  'use strict';
  var COLORS = ['#E8505B', '#3D8BFD', '#F2B705', '#22B573', '#9B5DE5', '#FF8A3D', '#14B8C4'];
  var NAMES = ['빨강', '파랑', '노랑', '초록', '보라', '주황', '청록'];
  var MARKS = ['circle', 'tri', 'square', 'diamond', 'star', 'plus', 'heart'];

  function yarnBall(c, size, opts) {
    opts = opts || {};
    var s = size || 64, dark = shade(c, -0.25), light = shade(c, 0.35);
    var eyes = opts.eyes === false ? '' :
      '<ellipse cx="25" cy="30" rx="4.2" ry="5.4" fill="#1d2233"/><ellipse cx="39" cy="30" rx="4.2" ry="5.4" fill="#1d2233"/>' +
      '<circle cx="26.4" cy="28.2" r="1.6" fill="#fff"/><circle cx="40.4" cy="28.2" r="1.6" fill="#fff"/>' +
      (opts.happy ? '<path d="M26 39 Q32 45 38 39" stroke="#1d2233" stroke-width="2.6" fill="none" stroke-linecap="round"/>' :
        '<path d="M28 39 Q32 41.5 36 39" stroke="#1d2233" stroke-width="2.4" fill="none" stroke-linecap="round"/>') +
      '<ellipse cx="19" cy="37" rx="3.6" ry="2.2" fill="#ff7a8a" opacity=".55"/><ellipse cx="45" cy="37" rx="3.6" ry="2.2" fill="#ff7a8a" opacity=".55"/>';
    return '<svg viewBox="0 0 64 64" width="' + s + '" height="' + s + '" aria-hidden="true">' +
      '<path d="M50 52 q8 4 11 -2" stroke="' + dark + '" stroke-width="2.4" fill="none" stroke-linecap="round"/>' +
      '<circle cx="32" cy="33" r="24" fill="' + c + '"/>' +
      '<path d="M12 26 Q32 14 52 26 M9 36 Q32 22 55 38 M14 47 Q34 32 50 52 M22 12 Q14 34 26 56 M40 10 Q52 30 42 56" stroke="' + dark + '" stroke-width="2" fill="none" opacity=".55"/>' +
      '<path d="M16 20 Q24 13 33 12" stroke="' + light + '" stroke-width="3" fill="none" stroke-linecap="round" opacity=".9"/>' +
      (opts.helmet ? '<path d="M14 22 Q32 2 50 22 Z" fill="#8f9bb3"/><path d="M14 22 Q32 2 50 22" stroke="#5d6a85" stroke-width="2" fill="none"/><rect x="30" y="2" width="4" height="9" rx="2" fill="#ffcc4d"/>' : '') +
      eyes + '</svg>';
  }
  function shade(hex, f) {
    var n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    function m(v) { return Math.max(0, Math.min(255, Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f))); }
    return '#' + ((1 << 24) + (m(r) << 16) + (m(g) << 8) + m(b)).toString(16).slice(1);
  }
  var ICONS = {
    back: '<path d="M15 5 L8 12 L15 19" stroke="currentColor" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
    undo: '<path d="M9 7 L4 12 L9 17" stroke="currentColor" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M5 12 H14 a6 6 0 0 1 0 12" transform="translate(0,-6)" stroke="currentColor" stroke-width="2.4" fill="none" stroke-linecap="round"/>',
    restart: '<path d="M19 12 a7 7 0 1 1 -2.2 -5.1" stroke="currentColor" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M18 3 V8 H13" stroke="currentColor" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
    hint: '<path d="M12 3 a6 6 0 0 1 3.6 10.8 V16 H8.4 V13.8 A6 6 0 0 1 12 3Z" stroke="currentColor" stroke-width="2.2" fill="none" stroke-linejoin="round"/><path d="M9 19 H15 M10 22 H14" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
    soundOn: '<path d="M4 9 H8 L13 5 V19 L8 15 H4Z" fill="currentColor"/><path d="M16 8.5 a5 5 0 0 1 0 7 M18.5 6 a8.5 8.5 0 0 1 0 12" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/>',
    soundOff: '<path d="M4 9 H8 L13 5 V19 L8 15 H4Z" fill="currentColor"/><path d="M16 9 L21 15 M21 9 L16 15" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
    gear: '<path fill-rule="evenodd" d="M19.76 10.07 L22.46 10.26 L22.46 13.74 L19.76 13.93 L18.85 16.13 L20.62 18.16 L18.16 20.62 L16.13 18.85 L13.93 19.76 L13.74 22.46 L10.26 22.46 L10.07 19.76 L7.87 18.85 L5.84 20.62 L3.38 18.16 L5.15 16.13 L4.24 13.93 L1.54 13.74 L1.54 10.26 L4.24 10.07 L5.15 7.87 L3.38 5.84 L5.84 3.38 L7.87 5.15 L10.07 4.24 L10.26 1.54 L13.74 1.54 L13.93 4.24 L16.13 5.15 L18.16 3.38 L20.62 5.84 L18.85 7.87 Z M15.4 12 A3.4 3.4 0 1 0 8.6 12 A3.4 3.4 0 1 0 15.4 12 Z" fill="currentColor"/>',
    puzzle: '<path d="M5 19 C8 11 10 15 12 10 S17 5 19 5" stroke="currentColor" stroke-width="2.6" fill="none" stroke-linecap="round"/><circle cx="5" cy="19" r="2.6" fill="currentColor"/><circle cx="19" cy="5" r="2.6" fill="currentColor"/>',
    sword: '<path d="M14.5 3.5 L20.5 3.5 L20.5 9.5 L10 20 L4 14 Z" stroke="currentColor" stroke-width="2.2" fill="none" stroke-linejoin="round"/><path d="M3 21 L7 17" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>',
    house: '<path d="M3.5 11 L12 4 L20.5 11 V20 H3.5Z" stroke="currentColor" stroke-width="2.2" fill="none" stroke-linejoin="round"/><path d="M10 20 V14 H14 V20" stroke="currentColor" stroke-width="2.2" fill="none"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2.5" fill="currentColor"/><path d="M8 11 V8 a4 4 0 0 1 8 0 V11" stroke="currentColor" stroke-width="2.4" fill="none"/>',
    check: '<path d="M5 12.5 L10 17 L19 7" stroke="currentColor" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
    star: '<path d="M12 2.8 L14.7 8.6 L21 9.3 L16.3 13.6 L17.6 19.9 L12 16.7 L6.4 19.9 L7.7 13.6 L3 9.3 L9.3 8.6Z" fill="currentColor"/>'
  };
  function icon(name, size) { return '<svg viewBox="0 0 24 24" width="' + (size || 24) + '" height="' + (size || 24) + '" aria-hidden="true">' + ICONS[name] + '</svg>'; }
  function coin(size) {
    return '<svg viewBox="0 0 24 24" width="' + (size || 20) + '" height="' + (size || 20) + '" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#F2B705"/><circle cx="12" cy="12" r="7" fill="none" stroke="#c98a00" stroke-width="1.6"/><path d="M9.5 9 h5 M12 9 v6.5" stroke="#9a6a00" stroke-width="2" stroke-linecap="round"/></svg>';
  }
  function spool(size) {
    return '<svg viewBox="0 0 24 24" width="' + (size || 20) + '" height="' + (size || 20) + '" aria-hidden="true"><rect x="5" y="3" width="14" height="3.4" rx="1.4" fill="#a86b3c"/><rect x="5" y="17.6" width="14" height="3.4" rx="1.4" fill="#a86b3c"/><rect x="7" y="6.4" width="10" height="11.2" fill="#E8505B"/><path d="M7 9 H17 M7 12 H17 M7 15 H17" stroke="#b8323c" stroke-width="1.2"/></svg>';
  }
  function soldierIcon(size) { return yarnBall('#3D8BFD', size || 20, { helmet: true }); }

  // canvas: the mark inside a dot (white), centred at x,y, radius r
  function drawMark(g, kind, x, y, r) {
    g.save(); g.translate(x, y); g.fillStyle = '#fff'; g.beginPath();
    var k;
    if (kind === 'circle') g.arc(0, 0, r * 0.42, 0, Math.PI * 2);
    else if (kind === 'tri') { g.moveTo(0, -r * 0.5); g.lineTo(r * 0.47, r * 0.34); g.lineTo(-r * 0.47, r * 0.34); g.closePath(); }
    else if (kind === 'square') g.rect(-r * 0.36, -r * 0.36, r * 0.72, r * 0.72);
    else if (kind === 'diamond') { g.moveTo(0, -r * 0.52); g.lineTo(r * 0.42, 0); g.lineTo(0, r * 0.52); g.lineTo(-r * 0.42, 0); g.closePath(); }
    else if (kind === 'star') { for (k = 0; k < 10; k++) { var a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? r * 0.22 : r * 0.55; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } g.closePath(); }
    else if (kind === 'plus') { var w = r * 0.2, L = r * 0.52; g.rect(-w, -L, 2 * w, 2 * L); g.rect(-L, -w, 2 * L, 2 * w); }
    else if (kind === 'heart') { g.moveTo(0, r * 0.42); g.bezierCurveTo(-r * 0.75, -r * 0.05, -r * 0.3, -r * 0.62, 0, -r * 0.22); g.bezierCurveTo(r * 0.3, -r * 0.62, r * 0.75, -r * 0.05, 0, r * 0.42); }
    g.fill(); g.restore();
  }
  window.Art = { COLORS: COLORS, NAMES: NAMES, MARKS: MARKS, yarnBall: yarnBall, icon: icon, coin: coin, spool: spool, soldierIcon: soldierIcon, drawMark: drawMark, shade: shade };
})();
