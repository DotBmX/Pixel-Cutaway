/* The washer as flat 2D pixel art, in the reference reels' style: chunky shapes,
   1 px dark outlines, flat fills with simple shading bands, a persistent sunset
   backdrop, and camera cuts and pans per chapter. Drawn at 270x480 so each pixel is
   one 4x4 block on screen. Every frame is a pure function of t. */
(function (global) {
  'use strict';

  var W = 270, H = 480, CX = 135, PI = Math.PI;
  var WD = global.WORLD, C = WD.C, PX = global.PX;
  var BEAT = WD.BEAT;
  var O = '#191233';   /* the 1 px outline ink for machine parts */

  function clamp01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function ease(x) { x = clamp01(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }

  /* ---- geometry of the machine, in world pixels ----------------------- */
  var BODY = { x: 62, y: 118, w: 146, h: 272 };       /* cabinet */
  var DOOR = { x: 128, y: 246, r: 62 };               /* porthole */
  var PUL = { x: 196, y: 330, r: 15 };                /* belt pulley */
  var MOTOR = { x: 196, y: 378, w: 44, h: 34 };       /* motor box */

  /* ---- camera: hard cut at each segment start, slow drift within ------ */
  var CAM = [
    { b0: 0, b1: 4, f0: [135, 258], f1: [132, 254], z: 1.0 },
    { b0: 4, b1: 12, f0: [128, 246], f1: [128, 240], z: 1.3 },
    { b0: 12, b1: 20, f0: [168, 296], f1: [172, 302], z: 1.55 },
    { b0: 20, b1: 28, f0: [198, 372], f1: [200, 376], z: 1.9 },
    { b0: 28, b1: 36, f0: [135, 286], f1: [137, 282], z: 0.92 },
    { b0: 36, b1: 44, f0: [135, 256], f1: [137, 250], z: 1.05 },
    { b0: 44, b1: 48, f0: [135, 250], f1: [135, 250], z: 1.05 },
    { b0: 48, b1: 56, f0: [135, 250], f1: [132, 248], z: 1.0 },
    { b0: 56, b1: 64, f0: [135, 250], f1: [86, 250], z: 1.0 }
  ];
  var camNow = { cx: 135, cy: 250, z: 1 };

  function cameraAt(b) {
    var g = CAM[CAM.length - 1];
    for (var i = 0; i < CAM.length; i++) if (b < CAM[i].b1) { g = CAM[i]; break; }
    var k = clamp01((b - g.b0) / (g.b1 - g.b0));
    camNow.cx = g.f0[0] + (g.f1[0] - g.f0[0]) * ease(k);
    camNow.cy = g.f0[1] + (g.f1[1] - g.f0[1]) * ease(k);
    camNow.z = g.z;
  }

  /* screen position, in the 270x480 pixel space, of a named part */
  function toScreen(wx, wy) {
    return [(wx - camNow.cx) * camNow.z + CX, (wy - camNow.cy) * camNow.z + H / 2];
  }
  function screen(key) {
    var p;
    switch (key) {
      case 'drum': p = [DOOR.x + DOOR.r - 4, DOOR.y - DOOR.r + 6]; break;
      case 'belt': p = [(DOOR.x + DOOR.r + PUL.x - PUL.r) / 2, (DOOR.y + PUL.y) / 2 - 18]; break;
      case 'pulley': p = [PUL.x + PUL.r - 2, PUL.y]; break;
      case 'coil': p = [MOTOR.x - MOTOR.w / 2 + 4, MOTOR.y - 10]; break;
      case 'magnet': p = [MOTOR.x, MOTOR.y]; break;
      default: p = [MOTOR.x, MOTOR.y + MOTOR.h / 2]; break;
    }
    return toScreen(p[0], p[1]);
  }

  /* ---- backdrop: banded sunset sky, dithered edges, sun, mountains ---- */
  var SKY = [
    [0, 70, C.sky0], [70, 140, C.sky1], [140, 200, C.sky2],
    [200, 250, C.sky3], [250, 286, C.sky4], [286, 302, C.sky5]
  ];

  function drawSky(ctx, t) {
    for (var i = 0; i < SKY.length; i++) PX.px(ctx, 0, SKY[i][0], W, SKY[i][1] - SKY[i][0], SKY[i][2]);
    /* 2 px checker dither at every band edge */
    for (i = 1; i < SKY.length; i++) {
      var y = SKY[i][0];
      for (var x = 0; x < W; x++) {
        if ((x + y) % 2 === 0) PX.px(ctx, x, y, 1, 2, SKY[i][2]);
        else PX.px(ctx, x, y - 2, 1, 2, SKY[i - 1][2]);
      }
    }
    /* stars, twinkling */
    for (i = 0; i < 34; i++) {
      var sx = (i * 61 + 13) % 270, sy = (i * 29 + 7) % 118 + 6;
      var a = 0.35 + 0.4 * (0.5 + 0.5 * Math.sin(t * 2 + i));
      if ((i * 7) % 5 < 3) {
        ctx.globalAlpha = a;
        PX.px(ctx, sx, sy, 1, 1, C.cream);
        ctx.globalAlpha = 1;
      }
    }
    /* low sun on the left horizon */
    PX.disc(ctx, 52, 284, 24, 'rgba(246,185,129,0.25)');
    PX.disc(ctx, 52, 284, 18, C.sun);
    PX.px(ctx, 36, 280, 33, 1, 'rgba(241,220,180,0.8)');
    /* mountains: two jagged silhouette layers */
    for (var mx = 0; mx < W; mx++) {
      var h1 = 26 + 10 * Math.sin(mx * 0.07) + 6 * Math.sin(mx * 0.19 + 2);
      for (var yy = Math.round(302 - h1); yy < 302; yy += 1) PX.px(ctx, mx, yy, 1, 1, C.mtnL);
      var h2 = 14 + 7 * Math.sin(mx * 0.13 + 1.4) + 4 * Math.sin(mx * 0.31);
      for (yy = Math.round(302 - h2); yy < 302; yy += 1) PX.px(ctx, mx, yy, 1, 1, C.mtn);
    }
  }

  /* ground: drawn in the world buffer, so it pans and zooms with the machine */
  function drawGround(ctx, t) {
    PX.px(ctx, -40, 302, W + 80, H - 302, C.ground);
    PX.px(ctx, -40, 302, W + 80, 2, C.sky5);
    PX.px(ctx, -40, 304, W + 80, 1, C.mtn);
    for (var row = 0; row < 6; row++) {
      var gy = 318 + row * 30;
      for (var d = 0; d < 5; d++) {
        var dx = ((d * 67 + row * 29 + t * (30 + row * 12)) % 320) - 25;
        PX.px(ctx, dx, gy, 16, 1, row % 2 ? C.dash : C.groundD);
      }
    }
  }

  /* ---- the machine ----------------------------------------------------- */
  var CLOTHES = [
    [0.3, '#d95f4c'], [1.35, '#4f7fb8'], [2.4, '#e8b64c'],
    [3.45, '#e8e2d0'], [4.5, '#8a4a6b'], [5.55, '#57a97b']
  ];

  function rivets(ctx, cx, cy, r0, r1, n, col) {
    for (var i = 0; i < n; i++) {
      var a = i / n * PI * 2;
      PX.disc(ctx, cx + Math.cos(a) * r0, cy + Math.sin(a) * r0, r1, col);
    }
  }

  /* clothes chunks inside the drum, at radius rd, angle from the drum angle */
  function clothes(ctx, cx, cy, rd, ang, smear) {
    for (var i = 0; i < CLOTHES.length; i++) {
      var a = ang + CLOTHES[i][0];
      var x = cx + Math.cos(a) * rd, y = cy + Math.sin(a) * rd;
      if (smear) {
        PX.line(ctx, x - Math.cos(a) * smear, y - Math.sin(a) * smear, x, y, 3, CLOTHES[i][1]);
      } else {
        PX.px(ctx, x - 4, y - 4, 8, 8, CLOTHES[i][1]);
        PX.px(ctx, x - 4, y - 4, 8, 2, 'rgba(13,11,32,0.25)');
      }
    }
  }

  /* drum: steel circle with a hole grid, clothes and a lip */
  function drum(ctx, cx, cy, r, ang, smear, alpha) {
    ctx.globalAlpha = alpha === undefined ? 1 : alpha;
    PX.disc(ctx, cx, cy, r, O);
    PX.disc(ctx, cx, cy, r - 1, C.steel);
    PX.disc(ctx, cx, cy, r - 3, C.steelD);
    /* hole grid, static; the clothes rotate under it */
    for (var hy = -3; hy <= 3; hy++) {
      for (var hx = -3; hx <= 3; hx++) {
        var hx2 = hx * 9, hy2 = hy * 9;
        if (hx2 * hx2 + hy2 * hy2 < (r - 8) * (r - 8) && (hx + hy) % 2 === 0) {
          PX.px(ctx, cx + hx2, cy + hy2, 2, 2, C.steel);
        }
      }
    }
    clothes(ctx, cx, cy, r * 0.55, ang, smear);
    /* rim light */
    PX.arcRing(ctx, cx, cy, r - 1, r - 4, PI * 1.05, PI * 1.7, C.steelL);
    ctx.globalAlpha = 1;
  }

  /* belt: two tangent lines and the wrap arcs around drum and pulley */
  function belt(ctx, c1, r1, c2, r2) {
    var dx = c2[0] - c1[0], dy = c2[1] - c1[1];
    var d = Math.hypot(dx, dy);
    var beta = Math.atan2(dy, dx);
    var phi = Math.acos(Math.max(-1, Math.min(1, (r1 - r2) / d)));
    for (var s = 0; s < 2; s++) {
      var a = beta + (s ? -phi : phi);
      var p1 = [c1[0] + Math.cos(a) * r1, c1[1] + Math.sin(a) * r1];
      var p2 = [c2[0] + Math.cos(a) * r2, c2[1] + Math.sin(a) * r2];
      PX.line(ctx, p1[0], p1[1], p2[0], p2[1], 3, C.belt);
      PX.line(ctx, p1[0], p1[1] - 1, p2[0], p2[1] - 1, 1, C.beltL);
    }
    /* the belt wraps the far side of the drum and the near side of the pulley */
    var span = PI * 2 - 2 * phi;
    PX.arcRing(ctx, c1[0], c1[1], r1 + 2, r1 - 1, beta + phi, span, C.belt);
    PX.arcRing(ctx, c2[0], c2[1], r2 + 2, r2 - 1, beta - phi, 2 * phi, C.belt);
  }

  function pulley(ctx, x, y, r, ang) {
    PX.disc(ctx, x, y, r, O);
    PX.disc(ctx, x, y, r - 1, C.navyL);
    for (var k = 0; k < 3; k++) {
      var a = ang + k * PI / 3;
      PX.line(ctx, x - Math.cos(a) * (r - 3), y - Math.sin(a) * (r - 3),
        x + Math.cos(a) * (r - 3), y + Math.sin(a) * (r - 3), 2, C.cream);
    }
    PX.disc(ctx, x, y, 2, C.gold);
  }

  /* motor: navy box; open face shows copper coils and the spinning rotor */
  var rotorSprite = PX.sprite(26, 26, function (c) {
    PX.disc(c, 13, 13, 12, O);
    PX.disc(c, 13, 13, 11, C.navyD);
    PX.px(c, 8, 2, 10, 9, C.red);
    PX.px(c, 8, 15, 10, 9, C.blue);
    PX.px(c, 8, 2, 10, 1, C.redD);
    PX.px(c, 8, 23, 10, 1, '#2a4a6e');
    PX.disc(c, 13, 13, 3, C.cream);
    PX.px(c, 13, 10, 1, 7, C.bodyO);
  });

  function motor(ctx, x, y, w, h, ang, open) {
    PX.rrect(ctx, x - w / 2, y - h / 2, w, h, 4, O);
    PX.rrect(ctx, x - w / 2 + 1, y - h / 2 + 1, w - 2, h - 2, 3, C.navyL);
    if (open) {
      PX.rrect(ctx, x - w / 2 + 3, y - h / 2 + 3, w - 6, h - 6, 2, C.navyD);
      /* four copper coils around the rotor */
      PX.px(ctx, x - 9, y - h / 2 + 4, 18, 6, C.copper);
      PX.px(ctx, x - 9, y - h / 2 + 4, 18, 2, C.copperL);
      PX.px(ctx, x - 9, y + h / 2 - 10, 18, 6, C.copper);
      PX.px(ctx, x - 9, y + h / 2 - 6, 18, 2, C.copperD);
      PX.px(ctx, x - w / 2 + 4, y - 8, 6, 16, C.copper);
      PX.px(ctx, x - w / 2 + 4, y - 8, 2, 16, C.copperL);
      PX.px(ctx, x + w / 2 - 10, y - 8, 6, 16, C.copper);
      PX.px(ctx, x + w / 2 - 6, y - 8, 2, 16, C.copperD);
      PX.blitRot(ctx, rotorSprite, x, y, ang, 1, 1);
    } else {
      /* vents on the closed body */
      for (var i = 0; i < 3; i++) PX.px(ctx, x - w / 2 + 6, y - 6 + i * 5, w - 12, 1, C.ink3);
    }
  }

  /* cabinet: cream body, orange control panel with knob and buttons, porthole */
  function cabinetSolid(ctx, ang, smear) {
    var B = BODY;
    PX.rrect(ctx, B.x, B.y, B.w, B.h, 10, O);
    PX.rrect(ctx, B.x + 1, B.y + 1, B.w - 2, B.h - 2, 9, C.body);
    PX.px(ctx, B.x + B.w - 10, B.y + 3, 7, B.h - 6, C.bodyD);
    PX.px(ctx, B.x + B.w - 3, B.y + 8, 2, B.h - 16, C.bodyO);
    /* feet */
    PX.px(ctx, B.x + 14, B.y + B.h, 20, 4, O);
    PX.px(ctx, B.x + B.w - 34, B.y + B.h, 20, 4, O);
    /* control panel */
    PX.px(ctx, B.x + 2, B.y + 6, B.w - 4, 26, C.orange);
    PX.px(ctx, B.x + 2, B.y + 6, B.w - 4, 2, C.orangeL);
    PX.px(ctx, B.x + 2, B.y + 30, B.w - 4, 2, C.orangeD);
    PX.disc(ctx, B.x + 22, B.y + 19, 8, O);
    PX.disc(ctx, B.x + 22, B.y + 19, 7, C.cream);
    PX.px(ctx, B.x + 21, B.y + 12, 2, 7, C.navy);
    for (var i = 0; i < 3; i++) PX.px(ctx, B.x + 40 + i * 12, B.y + 14, 7, 10, C.cream);
    PX.px(ctx, B.x + 92, B.y + 12, 34, 14, C.navyD);
    PX.px(ctx, B.x + 93, B.y + 13, 32, 12, C.ink);
    /* the glass door: drum visible behind the glass */
    var D = DOOR;
    PX.disc(ctx, D.x, D.y, D.r + 8, O);
    PX.disc(ctx, D.x, D.y, D.r + 7, C.orange);
    PX.disc(ctx, D.x, D.y, D.r, C.steelD);
    rivets(ctx, D.x, D.y, D.r + 4, 1, 10, C.cream);
    drum(ctx, D.x, D.y, D.r - 8, ang, smear, 0.9);
    PX.disc(ctx, D.x - 14, D.y - 16, 10, 'rgba(253,246,227,0.14)');
  }

  /* cutaway: outline shell only, drum fully visible, drive train exposed */
  function cabinetOpen(ctx, ang, smear, spread) {
    var B = BODY, s = spread;
    /* shell outline, pushed back when exploded */
    PX.rrect(ctx, B.x - s * 8, B.y + s * 6, B.w + s * 16, B.h - s * 6, 10, O);
    if (s < 0.4) {
      PX.rrect(ctx, B.x - s * 8 + 1, B.y + s * 6 + 1, B.w + s * 16 - 2, B.h - s * 6 - 2, 9, C.bodyD);
    }
    PX.px(ctx, B.x - s * 8 + 14, B.y + B.h + s * 6, 20, 4, O);
    PX.px(ctx, B.x + B.w - 34 + s * 8, B.y + B.h + s * 6, 20, 4, O);
    /* control panel stays on the shell */
    PX.px(ctx, B.x - s * 8 + 2, B.y + 6, B.w - 4 + s * 16, 24, C.orange);
    PX.px(ctx, B.x - s * 8 + 2, B.y + 6, B.w - 4 + s * 16, 2, C.orangeL);
    PX.disc(ctx, B.x + 22 - s * 8, B.y + 18, 8, O);
    PX.disc(ctx, B.x + 22 - s * 8, B.y + 18, 7, C.cream);
  }

  /* ---- world buffer: machine and ground at 1:1 pixel scale, so the camera
     zoom composites with nearest-neighbour and stays hard-edged ---------- */
  var worldCv = document.createElement('canvas');
  worldCv.width = W; worldCv.height = H;
  var wctx = worldCv.getContext('2d', { willReadFrequently: true });

  function draw(ctx, t) {
    var b = t / BEAT;
    var M = WD.angleAt(t);
    var dAng = M * 2 / 9;
    var slow = WD.slowAt(t);
    cameraAt(b);

    /* exploded spread, 28-36 */
    var s = 0;
    if (b >= 28 && b < 29) s = ease(b - 28);
    else if (b >= 29 && b < 35) s = 1;
    else if (b >= 35 && b < 36) s = 1 - ease(b - 35);

    /* uneven-load shake, 40-44 */
    var jig = (b >= 40 && b < 44) ? Math.sin((b - 40) * PI * 2 * 2) * 3 * Math.exp(-(b - 40) * 0.7) : 0;

    /* chapter state */
    var solid = b < 4 || b >= 48;
    var exploded = s > 0;
    var motorOnly = b >= 20 && b < 28;

    drawSky(ctx, t);

    wctx.setTransform(1, 0, 0, 1, 0, 0);
    wctx.globalAlpha = 1;
    wctx.clearRect(0, 0, W, H);
    drawGround(wctx, t);

    var smear = slow <= 2 ? Math.min(14, 260 / slow / 18) : 0;

    if (solid) {
      cabinetSolid(wctx, dAng, smear);
    } else if (motorOnly) {
      motor(wctx, MOTOR.x, MOTOR.y, MOTOR.w, MOTOR.h, M, true);
    } else {
      cabinetOpen(wctx, dAng, smear, s);
      var dx = -34 * s, dy = -26 * s;                 /* drum drifts up-left */
      var px2 = 30 * s, py2 = 8 * s;                 /* pulley drifts right */
      var mx2 = 22 * s, my2 = 26 * s;                /* motor drifts down-right */
      drum(wctx, DOOR.x + dx, DOOR.y + dy, DOOR.r - 8, dAng, smear);
      if (!exploded) belt(wctx, [DOOR.x, DOOR.y], DOOR.r - 8, [PUL.x, PUL.y], PUL.r);
      pulley(wctx, PUL.x + px2, PUL.y + py2, PUL.r, M);
      motor(wctx, MOTOR.x + mx2, MOTOR.y + my2, MOTOR.w, MOTOR.h, M, b >= 20);
    }

    /* sparks off the drum while it shakes */
    if (b >= 40 && b < 44) {
      var e = (b - 40) * BEAT;
      for (var i = 0; i < 10; i++) {
        var p = (e * 2.2 + i / 10) % 1;
        PX.px(wctx, 70 + i * 15, 380 - p * 60, 2, 2, i % 2 ? C.gold : C.cream);
      }
    }

    ctx.save();
    ctx.translate(CX, H / 2);
    ctx.scale(camNow.z, camNow.z);
    ctx.translate(-camNow.cx + jig, -camNow.cy + jig * 0.6);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(worldCv, 0, 0);
    ctx.restore();
  }

  global.SCENE = { draw: draw, screen: screen };
})(window);
