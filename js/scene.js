/* The cutaway scenes, drawn on a 270x480 grid: each pixel is 4x4 on screen, as in
   the reference reels. Every scene is a pure function of time, so a given moment
   always looks the same. */
(function (global) {
  'use strict';

  var W = 270, H = 480, CX = 135, PI = Math.PI;
  var C = global.WORLD.C, PX = global.PX, PF = global.PF;

  /* ---- backdrop: navy, glow rings behind the hero, sparse stars ------- */
  var bgCanvas = (function () {
    var cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    var c = cv.getContext('2d');
    c.fillStyle = C.navy; c.fillRect(0, 0, W, H);
    PX.ring(c, CX, 230, 128, 124, 'rgba(86,136,179,0.10)');
    PX.ring(c, CX, 230, 96, 93, 'rgba(86,136,179,0.12)');
    PX.ring(c, CX, 230, 64, 62, 'rgba(86,136,179,0.14)');
    for (var y = 6; y < H; y += 12) {
      for (var x = 6; x < W; x += 12) {
        if ((x * 73 + y * 151) % 97 < 3) PX.px(c, x, y, 1, 1, 'rgba(254,245,221,0.7)');
      }
    }
    return cv;
  })();

  /* ---- shared sprites ------------------------------------------------- */
  var rotor = PX.sprite(200, 200, function (c) {
    PX.disc(c, 100, 100, 94, '#d33b2e');
    c.save(); c.beginPath(); c.rect(0, 99, 200, 101); c.clip();
    PX.disc(c, 100, 100, 94, '#2a6ad0');
    c.restore();
    PX.ring(c, 100, 100, 94, 88, '#0b0e26');
    PX.ring(c, 100, 100, 88, 85, C.steelL);
    PF.draw(c, 'N', 100, 38, 5, C.cream, { shadow: '#0b0e26', align: 'center' });
    PF.draw(c, 'S', 100, 118, 5, C.cream, { shadow: '#0b0e26', align: 'center' });
  });

  var CLOTHES = [
    { a: 0.5, d: 52, r: 26, c: '#e6553f' },
    { a: 2.3, d: 44, r: 21, c: '#3f8fe6' },
    { a: 4.0, d: 56, r: 22, c: C.yellow },
    { a: 5.5, d: 30, r: 15, c: '#e8f0ff' },
    { a: 1.3, d: 66, r: 13, c: C.redD },
    { a: 3.3, d: 62, r: 12, c: '#5fc98a' }
  ];

  /* Spinning clothes. With blur, trailing copies are drawn fainter behind. */
  function drawClothes(ctx, cx, cy, s, ang, blur) {
    var ghosts = blur > 0.05 ? 3 : 1;
    for (var g = ghosts - 1; g >= 0; g--) {
      var a0 = ang - g * blur * 0.5;
      ctx.globalAlpha = g === 0 ? 1 : 0.3;
      for (var i = 0; i < CLOTHES.length; i++) {
        var b = CLOTHES[i];
        var x = cx + Math.cos(b.a + a0) * b.d * s;
        var y = cy + Math.sin(b.a + a0) * b.d * s * 0.92;
        var r = b.r * s;
        PX.disc(ctx, x, y, r + 1, '#0c1030');
        PX.disc(ctx, x, y, r, b.c);
        PX.disc(ctx, x - r * 0.32, y - r * 0.34, r * 0.34, 'rgba(255,255,255,0.30)');
      }
    }
    ctx.globalAlpha = 1;
  }

  /* Moving dashes along the belt's straight runs. */
  function beltTicks(ctx, p1, p2, phase, col) {
    var len = Math.hypot(p2.x - p1.x, p2.y - p1.y);
    var n = Math.max(2, Math.round(len / 30));
    var off = phase % 1;
    for (var i = 0; i < n; i++) {
      var k = (i + off) / n;
      if (k > 1) continue;
      PX.px(ctx, p1.x + (p2.x - p1.x) * k - 1, p1.y + (p2.y - p1.y) * k - 1, 2, 2, col);
    }
  }

  /* Two external tangent lines between the drum rim and the motor pulley. */
  function belt(ctx, c1, r1, c2, r2, w, col, phase) {
    var dx = c2.x - c1.x, dy = c2.y - c1.y;
    var d = Math.hypot(dx, dy);
    if (d <= Math.abs(r1 - r2)) return;
    var a = Math.acos((r1 - r2) / d);
    var base = Math.atan2(dy, dx);
    for (var s = -1; s <= 1; s += 2) {
      var t = base + s * a;
      var p1 = { x: c1.x + Math.cos(t) * r1, y: c1.y + Math.sin(t) * r1 };
      var p2 = { x: c2.x + Math.cos(t) * r2, y: c2.y + Math.sin(t) * r2 };
      PX.line(ctx, p1.x, p1.y, p2.x, p2.y, w, col);
      beltTicks(ctx, p1, p2, phase, '#4a5580');
    }
    PX.ring(ctx, c1.x, c1.y, r1 + w / 2, r1 - w / 2, col);
    PX.ring(ctx, c2.x, c2.y, r2 + w / 2, r2 - w / 2, col);
  }

  /* =====================================================================
     BELT: the drum, belt and motor pulley, x-rayed
     ===================================================================== */
  function s1(ctx, ang, blur) {
    ctx.drawImage(bgCanvas, 0, 0);

    /* ghosted cabinet */
    PX.rrect(ctx, 10, 52, 250, 375, 16, 'rgba(24,30,64,0.62)');
    PX.frame(ctx, 10, 52, 250, 375, 16, 2, 'rgba(0,0,0,0)', C.ghost);

    var D = { x: 119, y: 185 }, mp = { x: 219, y: 296 }, rp = 21;

    /* outer tub, ghosted */
    PX.ring(ctx, D.x, D.y, 108, 100, C.ghost);
    PX.ring(ctx, D.x, D.y, 101, 96, '#20264c');

    /* the shaft, under everything */
    PX.line(ctx, D.x, D.y, mp.x, mp.y, 4, 'rgba(120,132,180,0.16)');

    belt(ctx, D, 94, mp, rp, 9, '#2f3459', ang * 1.6);

    /* drum cutaway */
    PX.ring(ctx, D.x, D.y, 88, 79, C.steelL);
    PX.ring(ctx, D.x, D.y, 79, 74, C.steel);
    PX.ring(ctx, D.x, D.y, 74, 69, C.steelD);
    PX.disc(ctx, D.x, D.y, 69, '#0c1030');

    /* perforations, turning with the drum */
    for (var i = 0; i < 8; i++) {
      var a = ang + i * PI / 4;
      PX.disc(ctx, D.x + Math.cos(a) * 62, D.y + Math.sin(a) * 62, 4, '#1c2350');
    }

    drawClothes(ctx, D.x, D.y, 0.625, ang, blur);

    /* rim drive marks */
    for (var k = 0; k < 4; k++) {
      var a2 = ang + k * PI / 2;
      PX.line(ctx,
        D.x + Math.cos(a2) * 80, D.y + Math.sin(a2) * 80,
        D.x + Math.cos(a2) * 86, D.y + Math.sin(a2) * 86, 3, C.yellow);
    }

    /* motor */
    PX.rrect(ctx, 179, 312, 70, 55, 6, '#232a4e');
    PX.frame(ctx, 179, 312, 70, 55, 6, 1, '#232a4e', C.ghostL);

    /* pulley */
    PX.disc(ctx, mp.x, mp.y, rp + 3, '#1b2145');
    PX.ring(ctx, mp.x, mp.y, rp, rp - 5, '#3a4370');
    PX.disc(ctx, mp.x, mp.y, rp - 5, '#2b3258');
    var pa = -ang * 4.4;
    for (var s = 0; s < 3; s++) {
      var t = pa + s * 2.094;
      PX.line(ctx, mp.x + Math.cos(t) * 3, mp.y + Math.sin(t) * 3,
        mp.x + Math.cos(t) * (rp - 6), mp.y + Math.sin(t) * (rp - 6), 2, C.steelL);
    }
    PX.disc(ctx, mp.x, mp.y, 4, C.steelL);
  }

  /* =====================================================================
     MOTOR: inside the motor, looking down the shaft
     ===================================================================== */
  function s2(ctx, ang) {
    ctx.drawImage(bgCanvas, 0, 0);
    var cx = CX, cy = 201;

    /* ghosted housing */
    PX.ring(ctx, cx, cy, 122, 118, C.ghost);
    PX.ring(ctx, cx, cy, 111, 110, '#20264c');
    for (var i = 0; i < 8; i++) {
      var a = i * PI / 4 + 0.39;
      PX.line(ctx, cx + Math.cos(a) * 111, cy + Math.sin(a) * 111,
        cx + Math.cos(a) * 121, cy + Math.sin(a) * 121, 1, '#232a4e');
    }

    var pulse = 0.30 + 0.55 * Math.abs(Math.cos(ang * 0.09));

    /* four stator coils */
    var coils = [
      { x: cx, y: cy - 80, w: 55, h: 20 },
      { x: cx, y: cy + 80, w: 55, h: 20 },
      { x: cx - 80, y: cy, w: 20, h: 55 },
      { x: cx + 80, y: cy, w: 20, h: 55 }
    ];
    for (var j = 0; j < coils.length; j++) {
      var k = coils[j];
      PX.rrect(ctx, k.x - k.w / 2, k.y - k.h / 2, k.w, k.h, 4, C.copperD);
      PX.rrect(ctx, k.x - k.w / 2 + 2, k.y - k.h / 2 + 2, k.w - 4, k.h - 4, 3, C.copper);
      ctx.globalAlpha = pulse;
      PX.rrect(ctx, k.x - k.w / 2 + 2, k.y - k.h / 2 + 2, k.w - 4, k.h - 4, 3, C.copperL);
      ctx.globalAlpha = 1;
      for (var q = -1; q <= 1; q++) {
        if (k.w > k.h) PX.px(ctx, k.x + q * 14, k.y - k.h / 2 + 3, 1, k.h - 6, C.copperD);
        else PX.px(ctx, k.x - k.w / 2 + 3, k.y + q * 14, k.w - 6, 1, C.copperD);
      }
    }

    /* the spinning rotor: two magnet poles on a shaft */
    PX.blitRot(ctx, rotor, cx, cy, ang * 0.65, 0.625, 1);
    PX.ring(ctx, cx, cy, 60, 59, 'rgba(0,0,0,0.35)');
    PX.disc(ctx, cx, cy, 13, '#0b0e26');
    PX.disc(ctx, cx, cy, 12, C.steelL);
    PX.disc(ctx, cx, cy, 6, C.steelD);
    PX.disc(ctx, cx - 2, cy - 2, 2, '#eef2ff');

    /* chevrons: the field pulling the poles round */
    var ch = 0.35 + 0.55 * Math.abs(Math.cos(ang * 0.65));
    ctx.globalAlpha = ch;
    for (var m = 0; m < 4; m++) {
      var ang2 = PI / 4 + m * PI / 2;
      for (var n = 0; n < 3; n++) {
        var rr = 74 - n * 6;
        var ax = cx + Math.cos(ang2) * rr, ay = cy + Math.sin(ang2) * rr;
        var ta = ang2 + PI / 2;
        PX.line(ctx, ax + Math.cos(ta) * 4, ay + Math.sin(ta) * 4,
          cx + Math.cos(ang2 + 0.16) * (rr - 6), cy + Math.sin(ang2 + 0.16) * (rr - 6), 1, C.yellowL);
        PX.line(ctx, ax - Math.cos(ta) * 4, ay - Math.sin(ta) * 4,
          cx + Math.cos(ang2 - 0.16) * (rr - 6), cy + Math.sin(ang2 - 0.16) * (rr - 6), 1, C.yellowL);
      }
    }
    ctx.globalAlpha = 1;
  }

  /* =====================================================================
     EXPLODED: drum, pulley and motor pulled apart along the axis
     u is seconds into the chapter.
     ===================================================================== */
  function s3(ctx, u, ang, blur) {
    ctx.drawImage(bgCanvas, 0, 0);
    var y = 206;
    var spread = 15 * (1 - global.WORLD.easeOut(u / 1.0));

    /* axis dashes */
    for (var x = 28; x < 245; x += 9) PX.px(ctx, x, y - 1, 4, 1, C.ghost);

    /* drum */
    var dx = 65 - spread;
    PX.disc(ctx, dx, y, 38, C.steelD);
    PX.ring(ctx, dx, y, 38, 32, C.steel);
    PX.ring(ctx, dx, y, 32, 30, C.steelL);
    PX.disc(ctx, dx, y, 30, '#0c1030');
    drawClothes(ctx, dx, y, 0.275, ang, blur);

    /* belt + pulley */
    var px2 = 135;
    PX.ring(ctx, px2, y, 32, 29, '#2f3459');
    PX.disc(ctx, px2, y, 25, '#2b3258');
    PX.ring(ctx, px2, y, 25, 21, '#3a4370');
    var pa = -ang * 2.2;
    for (var s = 0; s < 3; s++) {
      var t = pa + s * 2.094;
      PX.line(ctx, px2 + Math.cos(t) * 2, y + Math.sin(t) * 2,
        px2 + Math.cos(t) * 19, y + Math.sin(t) * 19, 2, C.steelL);
    }
    PX.disc(ctx, px2, y, 4, C.steelL);

    /* motor */
    var mx = 206 + spread;
    PX.rrect(ctx, mx - 30, y - 21, 60, 43, 5, '#232a4e');
    PX.frame(ctx, mx - 30, y - 21, 60, 43, 5, 1, '#232a4e', C.ghostL);
    PX.rrect(ctx, mx - 25, y - 16, 50, 33, 3, '#2b3258');
    PX.ring(ctx, mx, y, 12, 10, C.copperD);
    PX.disc(ctx, mx, y, 10, C.copper);

    /* flow arrows between the parts */
    for (var a = 0; a < 2; a++) {
      var axx = a === 0 ? dx + 44 : px2 + 39;
      PX.px(ctx, axx, y - 1, 9, 3, C.yellow);
      PX.px(ctx, axx + 6, y - 4, 3, 9, C.yellow);
    }
  }

  /* =====================================================================
     CABINET: the whole washer, front on. Used for the hook, the payoff and the loop.
     jig shakes the drum for the uneven-load beat; u is seconds for the suds.
     ===================================================================== */
  function s4(ctx, ang, u, jig, blur, rpm) {
    ctx.drawImage(bgCanvas, 0, 0);
    var x = CX + jig;

    PX.ellipse(ctx, CX, 375, 77, 9, 'rgba(4,6,18,0.55)');

    /* cabinet */
    PX.rrect(ctx, 65, 92, 140, 270, 10, '#b8c1dc');
    PX.rrect(ctx, 65, 92, 129, 270, 10, '#e6ebf9');
    PX.px(ctx, 70, 98, 4, 258, 'rgba(255,255,255,0.65)');

    /* control panel */
    PX.rrect(ctx, 65, 92, 140, 46, 10, '#cbd3e8');
    PX.px(ctx, 65, 128, 140, 9, '#b3bbd6');
    PX.frame(ctx, 78, 102, 42, 21, 2, 2, '#0e1130', '#5a6489');
    PF.draw(ctx, String(rpm), 82, 107, 1, C.lcd, { shadow: '#08200a' });
    PX.disc(ctx, 135, 107, 9, '#8a93b5');
    PX.ring(ctx, 135, 107, 9, 7, '#6b749b');
    PX.px(ctx, 134, 100, 3, 7, '#e6ebf9');
    PX.disc(ctx, 170, 107, 7, '#8a93b5');
    PX.ring(ctx, 170, 107, 7, 5, '#6b749b');
    PX.disc(ctx, 198, 107, 2, C.lcd);

    /* door */
    PX.ring(ctx, x, 249, 62, 55, C.steelD);
    PX.ring(ctx, x, 249, 55, 51, C.steelL);
    PX.disc(ctx, x, 249, 51, C.water);
    drawClothes(ctx, x, 249, 0.41, ang, blur);
    PX.ring(ctx, x, 249, 51, 50, '#0e1130');

    /* suds, on a 4 second cycle so the loop closes */
    for (var i = 0; i < 4; i++) {
      var yb = 236 - ((u * 16 + i * 16) % 64);
      var xb = x + Math.sin(u * PI / 2 + i * 1.9) * 16 + (i % 3 - 1) * 6;
      var r = 2 + (i % 2);
      PX.ring(ctx, xb, yb, r + 1, r - 1, 'rgba(220,235,255,0.75)');
    }

    /* glass sheen */
    ctx.globalAlpha = 0.16;
    PX.disc(ctx, x, 249, 48, '#dce9ff');
    ctx.globalAlpha = 1;
    PX.px(ctx, x - 20, 200, 9, 2, 'rgba(255,255,255,0.35)');
    PX.px(ctx, x - 25, 206, 5, 2, 'rgba(255,255,255,0.22)');

    /* handle + feet + brand plate */
    PX.rrect(ctx, 189, 215, 9, 34, 4, C.steel);
    PX.rrect(ctx, 191, 219, 4, 26, 2, C.steelL);
    PX.px(ctx, 74, 360, 21, 9, '#3a4270');
    PX.px(ctx, 175, 360, 21, 9, '#3a4270');
    PX.px(ctx, 78, 148, 25, 3, '#aab3d0');
  }

  /* Sparks off the drum while it shakes. e is seconds into the beat. */
  function sparks(ctx, e) {
    for (var i = 0; i < 8; i++) {
      var p = (e * 2 + i / 8) % 1;
      PX.px(ctx, 60 + i * 13, 380 - p * 60, 1, 1, C.yellow);
    }
  }

  /* One pure function of t: the reel's scene for that moment. */
  /* One pure function of t: the reel's scene for that moment.
     Beats: 0-12 cabinet (dive), 12-20 belt, 20-28 motor, 28-36 exploded,
     36-40 all together, 40-44 uneven load, 44-64 cabinet (ramp, real speed, loop). */
  function draw(ctx, t) {
    var WD = global.WORLD, B = WD.BEAT;
    var b = t / B;
    var F = WD.slowAt(t);
    var blur = Math.max(0, Math.min(1, 1 - Math.log2(F) / 6));
    var rpm = WD.rpmAt(t);
    var ang = WD.angleAt(t);

    if (b < 12 || (b >= 36 && b < 40) || (b >= 44 && b < 48) || b >= 48) {
      s4(ctx, ang, t, 0, blur, rpm);
    } else if (b < 20) {
      s1(ctx, ang, blur);
    } else if (b < 28) {
      s2(ctx, ang);
    } else if (b < 36) {
      s3(ctx, (b - 28) * B, ang, blur);
    } else {
      var e = (b - 40) * B;
      var jig = Math.sin(e * PI * 4) * 3 * Math.exp(-e * 1.5);
      s4(ctx, ang, t, jig, blur, rpm);
      sparks(ctx, e);
    }
  }

  global.SCENE = { draw: draw, rotor: rotor };
})(window);
