/* Original low-resolution, pixel-rendered four-cylinder engine cutaway. The model
   is drawn as projected 3D faces into a 540x960 buffer, then enlarged with nearest
   neighbour sampling for the final 1080x1920 reel. */
(function (global) {
  'use strict';

  var C = global.WORLD.C, PX = global.PX;
  var TAU = Math.PI * 2;
  var camera = { zoom: 1, x: 0, yaw: 0 };
  var anchors = {};
  var phaseOffset = [0, Math.PI, Math.PI, 0];
  var centers = [-52, -17, 17, 52];

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function smooth(v) { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); }
  function px(ctx, x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
  }
  function point(x, y, z) {
    var xx = x - camera.x;
    var cs = Math.cos(camera.yaw), sn = Math.sin(camera.yaw);
    var rx = xx * cs - z * sn;
    var rz = xx * sn + z * cs;
    var sx = 270 + (rx * 0.91 + rz * 0.34) * camera.zoom;
    var sy = 266 - (y * 0.98) * camera.zoom + (rz * 0.26 + rx * 0.04) * camera.zoom;
    return [Math.round(sx * 2), Math.round(sy * 2)];
  }
  function face(ctx, pts, fill, stroke, width) {
    var p = point(pts[0][0], pts[0][1], pts[0][2]);
    ctx.beginPath(); ctx.moveTo(p[0], p[1]);
    for (var i = 1; i < pts.length; i++) {
      p = point(pts[i][0], pts[i][1], pts[i][2]);
      ctx.lineTo(p[0], p[1]);
    }
    ctx.closePath();
    ctx.fillStyle = fill; ctx.fill();
    if (stroke !== false) {
      ctx.strokeStyle = typeof stroke === 'string' ? stroke : C.ink;
      ctx.lineWidth = width || 2; ctx.lineJoin = 'bevel'; ctx.stroke();
    }
  }
  function line3(ctx, pts, color, width) {
    var p = point(pts[0][0], pts[0][1], pts[0][2]);
    ctx.beginPath(); ctx.moveTo(p[0], p[1]);
    for (var i = 1; i < pts.length; i++) {
      p = point(pts[i][0], pts[i][1], pts[i][2]);
      ctx.lineTo(p[0], p[1]);
    }
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'square'; ctx.lineJoin = 'bevel'; ctx.stroke();
  }
  function dot3(ctx, x, y, z, r, color) {
    var p = point(x, y, z); PX.disc(ctx, p[0], p[1], r, C.ink);
    PX.disc(ctx, p[0], p[1], Math.max(1, r - 1), color);
  }
  function cuboid(ctx, x1, x2, y1, y2, z1, z2, front, side, top, edge) {
    var e = edge || C.ink;
    face(ctx, [[x1,y1,z1],[x1,y2,z1],[x1,y2,z2],[x1,y1,z2]], side, e, 2);
    face(ctx, [[x1,y2,z1],[x2,y2,z1],[x2,y2,z2],[x1,y2,z2]], top, e, 2);
    face(ctx, [[x2,y1,z1],[x2,y2,z1],[x2,y2,z2],[x2,y1,z2]], side, e, 2);
    face(ctx, [[x1,y1,z2],[x2,y1,z2],[x2,y2,z2],[x1,y2,z2]], front, e, 2);
  }
  function circleFace(ctx, x, y, z, rx, ry, color, stroke) {
    var pts = [];
    for (var i = 0; i < 12; i++) {
      var a = i * TAU / 12;
      pts.push([x + Math.cos(a) * rx, y + Math.sin(a) * ry, z]);
    }
    face(ctx, pts, color, stroke || C.ink, 2);
  }
  function tube(ctx, pts, color, w) {
    line3(ctx, pts, C.ink, w + 5);
    line3(ctx, pts, color, w);
    var hi = pts.map(function (p) { return [p[0], p[1] + 1, p[2] + 1]; });
    line3(ctx, hi, color === C.brass ? C.goldL : C.steelL, Math.max(1, w / 4));
  }
  function drawSky(ctx, t) {
    px(ctx, 0, 0, 540, 160, '#30244e');
    px(ctx, 0, 160, 540, 115, '#63335f');
    px(ctx, 0, 275, 540, 100, '#b45370');
    px(ctx, 0, 375, 540, 120, '#e17474');
    px(ctx, 0, 495, 540, 145, '#f6b981');
    /* small stepped clouds and a broken, pixel-edged sun */
    for (var i = 0; i < 7; i++) {
      var x = (i * 103 + 35) % 540, y = 72 + (i % 3) * 44;
      px(ctx, x, y, 22, 3, '#f6b981'); px(ctx, x + 8, y - 4, 19, 4, C.cream);
      px(ctx, x + 31, y, 14, 3, '#e17474');
    }
    var sunX = 390, sunY = 490;
    PX.disc(ctx, sunX, sunY, 54, '#f9d19a');
    px(ctx, sunX - 42, sunY + 7, 85, 3, '#e17474');
    px(ctx, sunX - 47, sunY + 18, 94, 3, '#e17474');
    px(ctx, sunX - 37, sunY + 30, 74, 3, '#e17474');
    /* layered, sharply stepped mountains */
    for (var m = 0; m < 540; m += 3) {
      var h1 = 73 + 17 * Math.sin(m * 0.025) + 11 * Math.sin(m * 0.071 + 1.2);
      var h2 = 38 + 13 * Math.sin(m * 0.041 + 0.8) + 7 * Math.sin(m * 0.13);
      px(ctx, m, 640 - h1, 3, h1, '#49305f');
      px(ctx, m, 640 - h2, 3, h2, '#30244e');
    }
    /* perspective road with a sunset reflection */
    px(ctx, 0, 640, 540, 320, '#121026');
    face(ctx, [[205,0,0],[335,0,0],[540,0,0],[0,0,0]], '#121026', false);
    for (var r = 0; r < 9; r++) {
      var yy = 660 + r * r * 3;
      px(ctx, 0, yy, 540, 2, r % 2 ? '#1b1735' : '#241941');
    }
    for (var lane = 0; lane < 5; lane++) {
      var x0 = 270 + (lane - 2) * 7, x1 = 270 + (lane - 2) * 100;
      PX.line(ctx, x0, 645, x1, 960, 2, lane % 2 ? '#3d2a63' : '#54345f');
    }
    for (var d = 0; d < 6; d++) {
      var xx = ((d * 131 + t * 90) % 700) - 80;
      var yy2 = 790 + d * 23;
      px(ctx, xx, yy2, 36 + d * 5, 3, d % 2 ? '#f6b981' : '#a65470');
    }
  }
  function drawCar(ctx, t) {
    var bob = Math.round(Math.sin(t * 5) * 2);
    ctx.save(); ctx.translate(0, bob);
    /* low, long original coupe: stepped silhouette, contrasting panels */
    face(ctx, [[80,610,0],[108,568,0],[174,541,0],[300,538,0],[358,558,0],[430,600,0],[448,628,0],[425,650,0],[91,650,0]], '#090413', false);
    face(ctx, [[91,606,0],[116,572,0],[179,548,0],[299,546,0],[355,565,0],[422,603,0],[436,625,0],[414,638,0],[99,638,0]], '#c44349', C.ink, 5);
    face(ctx, [[118,573,0],[181,551,0],[294,550,0],[337,565,0],[278,572,0],[146,581,0]], '#f18b69', C.ink, 3);
    face(ctx, [[184,555,0],[218,555,0],[216,574,0],[154,579,0]], '#9bc3d0', C.ink, 3);
    face(ctx, [[226,555,0],[290,555,0],[326,568,0],[225,573,0]], '#9bc3d0', C.ink, 3);
    px(ctx, 219, 555, 4, 22, C.ink); px(ctx, 290, 555, 3, 16, C.ink);
    face(ctx, [[103,598,0],[163,587,0],[289,582,0],[400,602,0],[421,616,0],[99,620,0]], '#e17474', false);
    px(ctx, 105, 621, 309, 5, '#f6b981');
    px(ctx, 115, 630, 58, 5, '#f6b981'); px(ctx, 343, 630, 70, 5, '#f6b981');
    px(ctx, 408, 594, 20, 10, C.cream); px(ctx, 88, 600, 15, 11, '#f6b981');
    px(ctx, 292, 582, 29, 3, '#9d3b61');
    [158, 365].forEach(function (wx) {
      PX.disc(ctx, wx, 638, 28, C.ink); PX.disc(ctx, wx, 638, 21, '#6a566d');
      PX.disc(ctx, wx, 638, 14, '#d5d9db'); PX.disc(ctx, wx, 638, 6, '#49305f');
      PX.disc(ctx, wx, 638, 2, C.goldL);
    });
    ctx.restore();
  }
  function drawIntro(ctx, t, outro) {
    drawSky(ctx, t);
    drawCar(ctx, t);
    /* tiny star glints and road sparks, not decorative HUD clutter */
    for (var i = 0; i < 9; i++) {
      var x = (i * 71 + 34) % 520, y = 100 + (i * 47) % 420;
      px(ctx, x, y, 3, 3, i % 3 ? C.cream : C.peach);
    }
    if (outro) {
      px(ctx, 24, 20, 146, 22, C.ink);
      global.PF.draw(ctx, 'HOW IT WORKS', 34, 27, 2, C.goldL);
    }
  }
  function drawNight(ctx, t) {
    px(ctx, 0, 0, 540, 170, '#090413');
    px(ctx, 0, 170, 540, 220, '#110d25');
    px(ctx, 0, 390, 540, 220, '#17112d');
    px(ctx, 0, 610, 540, 350, '#100d24');
    /* pixelated ambient glow behind the metal */
    px(ctx, 58, 186, 424, 5, '#1b1433'); px(ctx, 88, 191, 364, 6, '#20183b');
    px(ctx, 116, 197, 308, 7, '#251b43'); px(ctx, 150, 204, 240, 6, '#2c2049');
    for (var i = 0; i < 24; i++) {
      var x = (i * 67 + 11) % 540, y = 40 + (i * 43) % 500;
      if (i % 3 === 0) px(ctx, x, y, 2, 2, '#59436e');
    }
    px(ctx, 0, 628, 540, 3, '#49305f');
    /* perspective hangar floor: nested bands and fine converging lines */
    for (var row = 0; row < 11; row++) {
      var y = 644 + row * row * 2.3;
      px(ctx, 0, y, 540, 2, row % 2 ? '#17132f' : '#1d1737');
    }
    for (var j = -8; j <= 8; j++) {
      var endX = 270 + j * 76;
      PX.line(ctx, 270, 630, endX, 960, 1, j % 2 ? '#261b43' : '#30204a');
    }
    for (var k = 0; k < 7; k++) {
      var yy = 720 + k * 36;
      px(ctx, 0, yy, 540, 1, '#251b40');
    }
    /* floor dashes drift slowly to make the shot feel alive */
    for (var d = 0; d < 12; d++) {
      var dx = (d * 79 + t * 38) % 620 - 40;
      px(ctx, dx, 785 + (d % 4) * 38, 26 + d % 3 * 8, 2, '#49305f');
    }
  }
  function drawPlatform(ctx) {
    PX.ellipse(ctx, 270, 805, 214, 35, '#090413');
    PX.ellipse(ctx, 270, 795, 194, 25, '#25203a');
    PX.ellipse(ctx, 270, 788, 174, 16, '#55536a');
    PX.ellipse(ctx, 270, 784, 158, 9, '#b48541');
    px(ctx, 110, 787, 320, 3, C.goldL);
  }
  function drawHeaders(ctx) {
    /* exhaust and intake runners pass behind the block */
    for (var i = 0; i < 4; i++) {
      var x = centers[i];
      tube(ctx, [[x,31,-25],[x + (i < 2 ? -8 : 8),22,-38],[x + (i < 2 ? -18 : 18),10,-43],[x + (i < 2 ? -20 : 20),-16,-42],[x + (i < 2 ? -28 : 28),-34,-35]], C.steelD, 8);
      tube(ctx, [[x,55,-26],[x + (i < 2 ? -10 : 10),43,-42],[x + (i < 2 ? -23 : 23),34,-43],[x + (i < 2 ? -26 : 26),15,-38]], C.brass, 6);
    }
    tube(ctx, [[-76,-35,-35],[-91,-48,-35],[-91,-61,-28]], C.steel, 10);
    tube(ctx, [[76,-35,-35],[91,-48,-35],[91,-61,-28]], C.exhaust, 10);
  }
  function drawValveTrain(ctx, t, crank) {
    /* twin camshafts and lobes */
    tube(ctx, [[-72,91,25],[72,91,25]], C.steel, 8);
    tube(ctx, [[-72,83,31],[72,83,31]], C.brass, 5);
    for (var i = 0; i < 4; i++) {
      var x = centers[i], a = crank * 0.5 + i * 1.1;
      for (var v = -1; v <= 1; v += 2) {
        var vx = x + v * 6;
        cuboid(ctx, vx - 2, vx + 2, 58, 78, 34, 39, '#969bb0', '#4f4d63', '#d5d9db');
        /* visible valve spring, as a stepped coil */
        var spring = [];
        for (var q = 0; q < 9; q++) spring.push([vx + (q % 2 ? 3 : -3), 61 + q * 2, 42]);
        line3(ctx, spring, C.ink, 5); line3(ctx, spring, C.steelL, 2);
        circleFace(ctx, x + v * 7, 88 + Math.sin(a + v) * 2, 24, 4, 8, C.brass, C.ink);
      }
      /* plug and high-voltage lead */
      tube(ctx, [[x,84,43],[x,96,44],[x + 5,101,36],[x + 14,99,23]], C.coral, 3);
      cuboid(ctx, x - 3, x + 3, 77, 88, 43, 47, C.steelL, C.steelD, C.white);
      if (i === 1) anchors.spark = point(x, 81, 48);
    }
  }
  function drawEngine(ctx, t, section) {
    var crank = t * TAU * 0.72;
    var mode = section.kind;
    var focused = mode === 'close' || mode === 'intake' || mode === 'compress' || mode === 'power' || mode === 'exhaust';
    var zoom = focused ? 1.17 : 0.97;
    if (mode === 'power') zoom = 1.23;
    var focusX = focused ? centers[1] : 0;
    var settle = smooth((t - section.start) / 0.45);
    camera.zoom = 0.94 + (zoom - 0.94) * settle + Math.sin(t * 0.7) * 0.012;
    camera.x = focusX * settle;
    camera.yaw = 0.14 + 0.055 * Math.sin(t * 0.22);
    drawNight(ctx, t);
    drawPlatform(ctx);
    anchors = {};
    drawHeaders(ctx);

    /* cast block and deep engine side */
    cuboid(ctx, -82, 82, -44, 42, -29, 29, '#30244e', '#201b36', '#49305f');
    /* transmission flange, sump and bolts */
    cuboid(ctx, -75, 75, -70, -43, -34, 31, '#563438', '#382738', '#b48541');
    cuboid(ctx, -68, 68, -91, -70, -27, 25, '#9d7845', '#563438', '#d7b157');
    px(ctx, 134, 760, 274, 4, '#e0b35b');
    for (var b = 0; b < 8; b++) {
      var bx = -70 + b * 20;
      dot3(ctx, bx, -55, 34, 3, C.goldL);
    }

    /* four deep cylinder bores and their reciprocating pistons */
    for (var i = 0; i < 4; i++) {
      var x = centers[i], a = crank + phaseOffset[i];
      cuboid(ctx, x - 13, x + 13, -8, 70, 30, 37, '#4b4c62', '#2b2940', '#8991a9');
      cuboid(ctx, x - 9, x + 9, -3, 65, 38, 40, '#111024', '#080714', '#34334c', '#090413');
      /* bore wall highlight and alternating vertical machining marks */
      tube(ctx, [[x - 7,-1,41],[x - 7,62,41]], '#717a92', 2);
      for (var m = 0; m < 4; m++) px(ctx, point(x - 5 + m * 3, -1, 41)[0], point(x - 5 + m * 3, -1, 41)[1], 1, 18, '#29263d');
      var py = 22 + Math.sin(a) * 26;
      cuboid(ctx, x - 8, x + 8, py - 10, py + 8, 41, 45, '#aeb6c7', '#5a637b', '#e2d8c0');
      face(ctx, [[x - 7,py + 8,45],[x + 7,py + 8,45],[x + 5,py + 11,44],[x - 5,py + 11,44]], C.steelL, C.ink, 1);
      px(ctx, point(x - 7, py + 2, 46)[0], point(x - 7, py + 2, 46)[1], 24, 2, '#f9efc5');

      var pinX = x + Math.cos(a) * 13;
      var pinY = -58 + Math.sin(a) * 13;
      tube(ctx, [[x,py - 10,46],[x,pinY + 14,46],[pinX,pinY,46]], C.brass, 7);
      circleFace(ctx, pinX, pinY, 48, 6, 7, C.gold, C.ink);
      dot3(ctx, x, py - 10, 47, 5, C.steelL);

      /* intake charge pixels move into the active bore */
      if (mode === 'intake' && i === 1) {
        for (var q = 0; q < 7; q++) {
          var fy = 47 - ((t * 34 + q * 11) % 50);
          var fx = x + ((q * 9) % 13) - 6;
          var fp = point(fx, fy, 43);
          px(ctx, fp[0], fp[1], 4, 4, q % 2 ? C.blue : C.coral);
        }
      }
      if (mode === 'power' && i === 1) {
        for (var sp = 0; sp < 7; sp++) {
          var sa = t * 22 + sp * TAU / 7;
          var spt = point(x + Math.cos(sa) * 10, py + Math.sin(sa) * 12, 48);
          px(ctx, spt[0], spt[1], 5, 5, sp % 2 ? C.goldL : C.white);
        }
      }
      if (i === 1) {
        anchors.piston = point(x + 12, py + 5, 47);
        anchors.intake = point(x - 9, 62, 43);
        anchors.spark = point(x, 82, 48);
      }
    }

    /* main crankshaft and rotating counterweights */
    tube(ctx, [[-92,-59,40],[92,-59,40]], C.steel, 9);
    for (var c = 0; c < 4; c++) {
      var cx = centers[c], ca = crank + phaseOffset[c];
      var offX = Math.cos(ca) * 13, offY = Math.sin(ca) * 13;
      cuboid(ctx, cx - 9, cx + 9, -69, -47, 36, 44, '#5b6178', '#33364f', '#c5bdad');
      face(ctx, [[cx - 4,-59,45],[cx + 5,-59,45],[cx + offX + 4,-59 + offY,45],[cx + offX - 4,-59 + offY,45]], '#d7b157', C.ink, 2);
      circleFace(ctx, cx + offX, -59 + offY, 47, 8, 8, C.steelL, C.ink);
      dot3(ctx, cx + offX, -59 + offY, 49, 3, C.brass);
    }
    anchors.crank = point(78, -58, 49);

    /* head deck, cam bridge, twin camshafts and firing plugs */
    cuboid(ctx, -84, 84, 43, 72, -31, 34, '#49305f', '#29213e', '#8b502e');
    drawValveTrain(ctx, t, crank);
    /* coral cam cover at the rear, ribbed and bolted */
    cuboid(ctx, -78, 78, 100, 119, -23, 8, '#c94a4a', '#7e3442', '#f18b69');
    for (var rib = 0; rib < 8; rib++) {
      var rx = -68 + rib * 19;
      tube(ctx, [[rx,104,11],[rx,114,11]], '#f6b981', 2);
    }
    for (var bolt = 0; bolt < 8; bolt++) dot3(ctx, -69 + bolt * 19.5, 101, 10, 3, C.cream);
    /* front block ribs, casting seams and readable tiny fasteners */
    for (var seam = 0; seam < 5; seam++) {
      var sx = -74 + seam * 36;
      tube(ctx, [[sx,-38,31],[sx,-27,31]], '#6b5871', 2);
    }
    for (var bx2 = 0; bx2 < 10; bx2++) dot3(ctx, -73 + bx2 * 16, 36, 33, 2, C.goldL);

    anchors.cam = point(46, 91, 30);
    anchors.exhaust = point(88, -29, -34);
    anchors.block = point(-72, 2, 33);

    /* active stroke: visible airflow, compression marks, ignition or exhaust */
    var active = mode === 'intake' || mode === 'compress' || mode === 'power' || mode === 'exhaust';
    if (active) {
      var ap = point(centers[1], 31, 51);
      if (mode === 'compress') {
        for (var cc = 0; cc < 5; cc++) {
          var yy = ap[1] - 24 + cc * 12;
          PX.line(ctx, ap[0] - 23 + cc * 3, yy, ap[0] + 22 - cc * 3, yy, 2, C.goldL);
        }
      }
      if (mode === 'power') {
        PX.disc(ctx, ap[0], ap[1] - 12, 37, 'rgba(241,139,105,0.22)');
        PX.disc(ctx, ap[0], ap[1] - 12, 22, 'rgba(254,208,71,0.22)');
        for (var ray = 0; ray < 8; ray++) {
          var ang = ray * TAU / 8 + t * 3;
          PX.line(ctx, ap[0], ap[1] - 12, ap[0] + Math.cos(ang) * 31, ap[1] - 12 + Math.sin(ang) * 31, 2, ray % 2 ? C.goldL : C.white);
        }
      }
      if (mode === 'exhaust') {
        for (var g = 0; g < 6; g++) {
          var gp = point(centers[1] + 10 + Math.sin(t * 5 + g) * 7, 39 - ((t * 28 + g * 13) % 46), 45);
          px(ctx, gp[0], gp[1], 4, 6, g % 2 ? '#f6b981' : '#a96c77');
        }
      }
    }
  }
  function setCamera(t) {
    var s = global.WORLD.sectionAt(t);
    if (s.kind === 'intro' || s.kind === 'outro') { camera.zoom = 1; return s; }
    return s;
  }
  function draw(ctx, t) {
    var s = setCamera(t);
    if (s.kind === 'intro' || s.kind === 'outro') drawIntro(ctx, t, s.kind === 'outro');
    else drawEngine(ctx, t, s);
  }

  global.SCENE = {
    draw: draw,
    screen: function (key) {
      var p = anchors[key] || point(0, 0, 40);
      return p;
    }
  };
})(window);
