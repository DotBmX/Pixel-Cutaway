/* Restrained pixel HUD and short chapter cards, matching the reference's dark
   mechanic-label language without covering the engine model. */
(function (global) {
  'use strict';
  var C = global.WORLD.C, PF = global.PF, PX = global.PX;
  var W = 540, H = 960, CX = 270;

  function panel(ctx, x, y, w, h, fill) {
    PX.px(ctx, x, y, w, h, C.ink);
    PX.px(ctx, x + 2, y + 2, w - 4, h - 4, fill || '#17112d');
    PX.px(ctx, x + 2, y + 2, w - 4, 2, '#49305f');
  }
  function drawTop(ctx, t, s) {
    panel(ctx, 16, 16, 172, 30);
    PF.draw(ctx, 'FOUR-STROKE ENGINE', 26, 25, 2, C.cream);
    panel(ctx, 392, 16, 132, 30, '#4b273d');
    var rpm = String(global.WORLD.rpmAt(t));
    PF.draw(ctx, rpm + ' RPM', 458, 25, 2, C.goldL, { align: 'center' });
    if (s.kind !== 'intro' && s.kind !== 'outro') {
      PF.draw(ctx, 'SLOW-MOTION', 20, 58, 1, '#d8c2d2');
      PF.draw(ctx, '129 BPM', 520, 58, 1, '#d8c2d2', { align: 'right' });
    }
  }
  function drawTitle(ctx, t, s) {
    if (s.kind === 'engine' && t > s.start + 0.95 && t < s.end - 0.45 && s.title[0] === 'FOUR PISTONS. ONE CRANK.') return;
    var intro = s.kind === 'intro' || s.kind === 'outro';
    var scale = intro ? 4 : 3;
    var lines = s.title;
    var widths = lines.map(function (line) { return PF.width(line, scale); });
    var w = Math.max.apply(Math, widths) + (intro ? 32 : 28);
    var h = lines.length * (7 * scale + 8) + (s.sub ? 34 : 18);
    var x = Math.round((CX - w / 2));
    var y = intro ? 86 : 104;
    if (intro && s.kind === 'outro') y = 96;
    panel(ctx, x, y, w, h, C.ink);
    var lh = 7 * scale + 8;
    for (var i = 0; i < lines.length; i++) {
      PF.draw(ctx, lines[i], CX, y + 12 + i * lh, scale, C.goldL, { align: 'center' });
    }
    if (s.sub) {
      var subY = y + 12 + lines.length * lh;
      var sw = PF.width(s.sub, 2) + 26;
      panel(ctx, CX - sw / 2, subY, sw, 24, '#8b3f45');
      PF.draw(ctx, s.sub, CX, subY + 8, 2, C.cream, { align: 'center' });
    }
    if (intro) {
      PX.px(ctx, x + 4, y + h - 5, w - 8, 3, C.coral);
      PX.px(ctx, x + 4, y + h - 2, w - 8, 2, C.gold);
    }
  }
  function drawPart(ctx, t, s) {
    if (s.kind === 'intro' || s.kind === 'outro' || t < 4.0) return;
    var key, text, x, y;
    if (s.kind === 'close') { key = 'cam'; text = 'CAMSHAFT'; x = 26; y = 500; }
    else if (s.kind === 'intake') { key = 'intake'; text = 'INTAKE VALVE'; x = 24; y = 450; }
    else if (s.kind === 'compress') { key = 'piston'; text = 'PISTON'; x = 394; y = 466; }
    else if (s.kind === 'power') { key = 'spark'; text = 'SPARK PLUG'; x = 388; y = 394; }
    else if (s.kind === 'exhaust') { key = 'exhaust'; text = 'EXHAUST'; x = 25; y = 495; }
    else { key = 'crank'; text = 'CRANKSHAFT'; x = 24; y = 700; }
    var a = global.SCENE.screen(key);
    var tw = PF.width(text, 2) + 18, th = 27;
    var fromX = a[0] < x ? x : (a[0] > x + tw ? x + tw : x + tw / 2);
    PX.line(ctx, fromX, y + 14, a[0], a[1], 2, '#e8d9ad');
    PX.disc(ctx, a[0], a[1], 5, C.goldL);
    panel(ctx, x, y, tw, th, '#17112d');
    PF.draw(ctx, text, x + 10, y + 9, 2, C.goldL);
  }
  function drawBeat(ctx, t, s) {
    if (s.kind === 'intro' || s.kind === 'outro') return;
    var age = t - s.start;
    if (age < 0.22) {
      var alpha = 1 - age / 0.22;
      ctx.globalAlpha = alpha;
      for (var i = 0; i < 4; i++) {
        var y = 104 + i * 188;
        PX.px(ctx, 0, y, W, 2, C.cream);
      }
      ctx.globalAlpha = 1;
    }
    if (age < 0.48) {
      panel(ctx, 438, 68, 78, 28, '#8b3f45');
      PF.draw(ctx, 'X2', 477, 78, 2, C.cream, { align: 'center' });
    }
  }
  function drawBottom(ctx, t, s) {
    if (s.kind === 'intro' || s.kind === 'outro') return;
    panel(ctx, 16, 914, 226, 28, '#17112d');
    PF.draw(ctx, 'FIRING ORDER 1 - 3 - 4 - 2', 25, 923, 2, '#d8c2d2');
    panel(ctx, 416, 906, 108, 40, '#30244e');
    PF.draw(ctx, String(global.WORLD.rpmAt(t)), 470, 911, 2, C.goldL, { align: 'center' });
    PF.draw(ctx, 'RPM', 470, 928, 1, C.cream, { align: 'center' });
  }
  function draw(ctx, t) {
    var s = global.WORLD.sectionAt(t);
    drawTop(ctx, t, s);
    drawTitle(ctx, t, s);
    drawPart(ctx, t, s);
    drawBeat(ctx, t, s);
    drawBottom(ctx, t, s);
  }
  global.HUD = { draw: draw };
})(window);
