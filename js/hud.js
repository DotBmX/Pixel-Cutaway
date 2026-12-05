/* The overlay on the 270x480 grid: speed badge, segment meter, RPM counter,
   numbered chapter banners, part labels, the x2 FASTER event and REAL SPEED stamp. */
(function (global) {
  'use strict';

  var PF = global.PF, PX = global.PX;
  var W = global.WORLD, C = W.C, TL = W.TL, BEAT = W.BEAT;
  var HANDLE = '@YOURHANDLE';
  var CX = 135;

  /* ---- top row: speed badge, meter, RPM ------------------------------- */
  function row1(ctx, t) {
    var label = W.slowLabel(t);
    var age = W.fasterAge(t);
    var blank = age >= 0 && age < 0.1;
    var fast = age >= 0;
    var F = W.slowAt(t);

    var bw = PF.width(label, 1) + 14;
    PX.px(ctx, 4, 6, 4, 10, C.red);
    PX.frame(ctx, 8, 2, bw, 16, 3, 1, blank ? '#fff4c2' : fast ? C.cream : C.yellow, C.navy);
    if (!blank) PF.draw(ctx, label, 15, 6, 1, fast ? C.red : C.navy);

    /* segment meter: lit segments = current speed */
    var mx = 8 + bw + 4, mw = 196 - mx;
    PX.frame(ctx, mx, 2, mw, 16, 3, 1, C.navyL, C.slate);
    var n = 12, gap = 2;
    var sw = Math.floor((mw - 6 - (n - 1) * gap) / n);
    var fillN = Math.max(1, Math.min(n, n - Math.round(Math.log2(F))));
    var hot = F >= 32;
    for (var i = 0; i < n; i++) {
      var c = i < fillN ? (hot ? C.red : C.yellow) : C.navyD;
      PX.px(ctx, mx + 3 + i * (sw + gap), 6, sw, 8, c);
    }

    /* RPM counter on a green LCD */
    PX.frame(ctx, 200, 2, 66, 16, 2, 1, C.lcdD, C.slate);
    PF.draw(ctx, String(W.rpmAt(t)), 204, 3, 2, C.lcd, { shadow: '#08200a' });
    PF.draw(ctx, 'DRUM RPM', 200, 20, 1, C.ice);
  }

  /* ---- chapter banners ------------------------------------------------ */
  function banner(ctx, t) {
    var b = t / BEAT;
    for (var i = 0; i < TL.banners.length; i++) {
      var B = TL.banners[i];
      if (b < B.b0 || b > B.b1) continue;
      var el = (b - B.b0) * BEAT;
      var k = B.b0 === 0 ? 1 : W.easeOut(el / 0.35);
      var out = B.b1 >= 64 ? 1 : Math.min(1, (B.b1 - b) * BEAT / 0.3);
      var shown = B.b0 === 0 ? 999 : Math.floor(el * 40);

      var lh = 16, tw = 0;
      for (var j = 0; j < B.lines.length; j++) tw = Math.max(tw, PF.width(B.lines[j], 2));
      var pw = tw + 24, ph = B.lines.length * lh + 6;
      var px0 = CX - pw / 2;
      var py = 42 + (1 - k) * 6 - (1 - out) * 6;

      ctx.globalAlpha = k * out;

      /* hazard-striped end caps */
      for (var s = 0; s < ph; s += 2) {
        var stripe = (s / 2) % 2 ? C.yellow : C.navy;
        PX.px(ctx, px0 - 5, py + s, 5, 2, stripe);
        PX.px(ctx, px0 + pw, py + s, 5, 2, stripe);
      }

      /* title plate */
      PX.frame(ctx, px0, py, pw, ph, 2, 1, C.cream, C.navy);
      PX.px(ctx, px0 + 2, py + 1, pw - 4, 1, C.yellow);
      PX.px(ctx, px0 + 2, py + ph - 2, pw - 4, 1, C.yellow);

      /* numbered badge overlapping the top-left corner */
      if (B.n) {
        PX.disc(ctx, px0 - 2, py + 1, 5, C.red);
        PX.ring(ctx, px0 - 2, py + 1, 5, 4, C.yellow);
        PF.draw(ctx, String(B.n), px0 - 4, py - 2, 1, C.cream, { shadow: C.redD });
      }

      /* lines, typed on at 40 characters a second */
      var used = 0;
      for (var l = 0; l < B.lines.length; l++) {
        var s2 = B.lines[l];
        var vis = Math.max(0, Math.min(s2.length, shown - used));
        used += s2.length;
        PF.draw(ctx, s2.slice(0, vis), CX - PF.width(s2, 2) / 2, py + 4 + l * lh, 2,
          B.red === l ? C.red : C.navy);
      }

      /* answer subline */
      if (B.sub) {
        var sw2 = PF.width(B.sub, 1) + 10;
        PX.frame(ctx, CX - sw2 / 2, py + ph + 3, sw2, 11, 2, 1, C.red, C.navy);
        PF.draw(ctx, B.sub, CX - PF.width(B.sub, 1) / 2, py + ph + 6, 1, C.cream);
      }

      ctx.globalAlpha = 1;
    }
  }

  /* ---- part labels with leader lines --------------------------------- */
  function labels(ctx, t) {
    var b = t / BEAT;
    for (var i = 0; i < TL.labels.length; i++) {
      var L = TL.labels[i];
      if (b < L.b0 || b > L.b1) continue;
      var k = W.easeOut((b - L.b0) * BEAT / 0.3);
      var out = Math.min(1, (L.b1 - b) * BEAT / 0.25);
      ctx.globalAlpha = k * out;

      var w = PF.width(L.text, 1) + 6, h = 11;
      var sx = L.px < L.x ? L.x : (L.px > L.x + w ? L.x + w : L.x + w / 2);
      PX.line(ctx, sx, L.y + h / 2, L.px, L.py, 1, C.white);
      PX.px(ctx, L.px - 1, L.py - 1, 2, 2, C.white);
      PX.frame(ctx, L.x, L.y, w, h, 1, 1, '#f7f5ea', C.navy);
      PF.draw(ctx, L.text, L.x + 3, L.y + 2, 1, '#231a12');
      ctx.globalAlpha = 1;
    }
  }

  /* ---- x2 FASTER: a ring sweeps out and an x2 sticker pops ------------ */
  function faster(ctx, t) {
    var age = W.fasterAge(t);
    if (age < 0) return;
    if (age < 0.3) {
      var r = 40 + 110 * (age / 0.3);
      ctx.globalAlpha = 1 - age / 0.3;
      PX.ring(ctx, CX, 230, r, r - 1, C.white);
      ctx.globalAlpha = 1;
    }
    PF.draw(ctx, 'x2', 200, 300, 2, C.yellow, { outline: C.navy });
  }

  /* ---- back to real speed: a white flash, then the REAL SPEED stamp --- */
  function finale(ctx, t) {
    var b = t / BEAT, rb = TL.realAt;
    if (b >= rb && b < rb + 0.2) {
      ctx.globalAlpha = 0.9;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, 270, 480);
      ctx.globalAlpha = 1;
    } else if (b >= rb + 0.2 && b < rb + 8) {
      var k = W.easeOut((b - rb - 0.2) * BEAT / 0.25);
      var text = 'REAL SPEED';
      ctx.globalAlpha = k;
      PF.draw(ctx, text, CX - PF.width(text, 2) / 2, 250 - (1 - k) * 8, 2, C.red, { outline: C.navy });
      ctx.globalAlpha = 1;
    }
  }

  function draw(ctx, t) {
    row1(ctx, t);
    banner(ctx, t);
    labels(ctx, t);
    faster(ctx, t);
    finale(ctx, t);
    PF.draw(ctx, HANDLE, 4, 374, 1, C.purple, { shadow: 'rgba(0,0,0,0.5)' });
  }

  global.HUD = { draw: draw };
})(window);
