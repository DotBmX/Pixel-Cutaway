/* The overlay on the 270x480 grid, in the reference reels' style: a red speed badge
   top-left, a yellow counter top-right, black ribbon chapter titles with a red sub
   badge, black part tags on leader lines, x2 stickers, blur streaks, and the
   REAL SPEED stamp. */
(function (global) {
  'use strict';

  var PF = global.PF, PX = global.PX;
  var W = global.WORLD, C = W.C, TL = W.TL, BEAT = W.BEAT;
  var CX = 135, Wd = 270, H = 480;

  /* ---- top row: red speed badge left, yellow counter right ------------- */
  function row1(ctx, t) {
    var label = W.slowLabel(t);
    var age = W.fasterAge(t);
    var blank = age >= 0 && age < 0.1;
    var bw = PF.width(label, 1) + 10;
    if (!blank) {
      PX.frame(ctx, 6, 4, bw, 15, 2, 1, C.badge, C.ink);
      PF.draw(ctx, label, 11, 8, 1, C.cream);
    }
    var rpm = String(W.drumRpm(t));
    var cw = PF.width(rpm, 2) + 12;
    PX.frame(ctx, Wd - 6 - cw, 4, cw, 19, 2, 1, C.gold, C.ink);
    PF.draw(ctx, rpm, Wd - 6 - cw / 2, 9, 2, C.ink, { align: 'center' });
    PF.draw(ctx, 'DRUM RPM', Wd - 6, 25, 1, C.cream, { align: 'right' });
  }

  /* ---- chapter ribbons: black bar, yellow caps, red sub badge ---------- */
  function banner(ctx, t) {
    var b = t / BEAT;
    for (var i = 0; i < TL.banners.length; i++) {
      var B = TL.banners[i];
      if (b < B.b0 || b > B.b1) continue;
      var el = (b - B.b0) * BEAT;
      var k = B.b0 === 0 ? 1 : W.easeOut(el / 0.3);
      var out = B.b1 >= 64 ? 1 : Math.min(1, (B.b1 - b) * BEAT / 0.3);
      var shown = B.b0 === 0 ? 999 : Math.floor(el * 40);
      var sc = B.big ? 3 : 2;

      var lh = sc * 7 + 3, tw = 0;
      for (var j = 0; j < B.lines.length; j++) tw = Math.max(tw, PF.width(B.lines[j], sc));
      var pw = tw + 16, ph = B.lines.length * lh + 8;
      var px0 = CX - pw / 2, py = B.big ? 118 : 52 + (1 - k) * 5 - (1 - out) * 5;

      ctx.globalAlpha = k * out;
      PX.px(ctx, px0, py, pw, ph, C.ink);
      PX.px(ctx, px0, py, pw, 1, C.ink3);
      PX.px(ctx, px0, py + ph - 1, pw, 1, C.ink3);

      var used = 0;
      for (var l = 0; l < B.lines.length; l++) {
        var s2 = B.lines[l];
        var vis = Math.max(0, Math.min(s2.length, shown - used));
        used += s2.length;
        PF.draw(ctx, s2.slice(0, vis), CX - PF.width(s2, sc) / 2, py + 4 + l * lh, sc, C.yellow);
      }

      if (B.sub) {
        var sw = PF.width(B.sub, 1) + 10;
        PX.frame(ctx, CX - sw / 2, py + ph + 4, sw, 13, 2, 1, C.badge, C.ink);
        PF.draw(ctx, B.sub, CX - PF.width(B.sub, 1) / 2, py + ph + 8, 1, C.cream);
      }
      ctx.globalAlpha = 1;
    }
  }

  /* ---- part tags: black chip, yellow text, leader line ----------------- */
  function labels(ctx, t) {
    var b = t / BEAT;
    for (var i = 0; i < TL.labels.length; i++) {
      var L = TL.labels[i];
      if (b < L.b0 || b > L.b1) continue;
      var k = W.easeOut((b - L.b0) * BEAT / 0.3);
      var out = Math.min(1, (L.b1 - b) * BEAT / 0.25);
      ctx.globalAlpha = k * out;

      var w = PF.width(L.text, 1) + 8, h = 13;
      var a = global.SCENE.screen(L.anchor);
      var sx = a[0] < L.x ? L.x : (a[0] > L.x + w ? L.x + w : L.x + w / 2);
      PX.line(ctx, sx, L.y + h / 2, a[0], a[1], 1, C.line);
      PX.px(ctx, a[0] - 1, a[1] - 1, 3, 3, C.line);
      PX.frame(ctx, L.x, L.y, w, h, 1, 1, C.ink, C.ink3);
      PF.draw(ctx, L.text, L.x + 4, L.y + 3, 1, C.yellow);
      ctx.globalAlpha = 1;
    }
  }

  /* ---- x2 FASTER: ring sweep, then a yellow sticker under the counter -- */
  function faster(ctx, t) {
    var age = W.fasterAge(t);
    if (age < 0) return;
    if (age < 0.3) {
      var r = 40 + 110 * (age / 0.3);
      ctx.globalAlpha = 1 - age / 0.3;
      PX.ring(ctx, CX, 240, r, r - 1, C.cream);
      ctx.globalAlpha = 1;
    }
    var k = Math.min(1, age / 0.12);
    ctx.globalAlpha = k;
    PF.draw(ctx, 'x2', Wd - 16, 40, 2, C.yellowL, { outline: C.ink });
    ctx.globalAlpha = 1;
  }

  /* ---- blur streaks at high speed -------------------------------------- */
  function streaks(ctx, t) {
    var f = W.slowAt(t);
    if (f < 4) return;
    var n = f >= 32 ? 16 : 9;
    for (var i = 0; i < n; i++) {
      var y = (i * 53 + ((t * 320) | 0)) % (H - 30) + 20;
      var len = 24 + ((i * 31) % 46);
      var x = ((i * 97 - t * 300) % 340) - 35;
      ctx.globalAlpha = 0.16;
      PX.px(ctx, x, y, len, 2, C.white);
      ctx.globalAlpha = 1;
    }
  }

  /* ---- bottom row: chapter tag pill left, rpm disc right --------------- */
  function bottom(ctx, t) {
    var b = t / BEAT, tag = 'WASHER';
    for (var i = 0; i < TL.banners.length; i++) {
      if (b >= TL.banners[i].b0 && b <= TL.banners[i].b1) tag = TL.banners[i].tag || tag;
    }
    var tw = PF.width(tag, 1) + 10;
    PX.frame(ctx, 6, H - 22, tw, 15, 2, 1, C.ink, C.ink3);
    PF.draw(ctx, tag, 11, H - 18, 1, C.cream);

    PX.disc(ctx, Wd - 24, H - 24, 13, C.ink);
    PX.ring(ctx, Wd - 24, H - 24, 13, 12, C.gold);
    var rpm = String(W.drumRpm(t));
    PF.draw(ctx, rpm, Wd - 24, H - 31, 1, C.yellow, { align: 'center' });
    PF.draw(ctx, 'RPM', Wd - 24, H - 22, 1, C.cream, { align: 'center' });
  }

  /* ---- shake flash and the REAL SPEED stamp ---------------------------- */
  function finale(ctx, t) {
    var b = t / BEAT, rb = TL.realAt;
    if (b >= 40 && b < 44) {
      var ph = (b - 40) % 2;
      if (ph < 0.5) {
        ctx.globalAlpha = 1 - ph * 2;
        PF.draw(ctx, 'SHAKE!', CX, 300, 2, C.red, { outline: C.ink, align: 'center' });
        ctx.globalAlpha = 1;
      }
    }
    if (b >= rb && b < rb + 0.2) {
      ctx.globalAlpha = 0.9;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, Wd, H);
      ctx.globalAlpha = 1;
    } else if (b >= rb + 0.2 && b < rb + 8) {
      var k = W.easeOut((b - rb - 0.2) * BEAT / 0.25);
      var text = 'REAL SPEED';
      ctx.globalAlpha = k;
      PF.draw(ctx, text, CX - PF.width(text, 2) / 2, 250 - (1 - k) * 8, 2, C.badge,
        { outline: C.cream });
      ctx.globalAlpha = 1;
    }
  }

  function draw(ctx, t) {
    streaks(ctx, t);
    row1(ctx, t);
    banner(ctx, t);
    labels(ctx, t);
    faster(ctx, t);
    bottom(ctx, t);
    finale(ctx, t);
  }

  global.HUD = { draw: draw };
})(window);
