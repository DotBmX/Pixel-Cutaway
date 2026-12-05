/* Pixel primitives. Every shape is rasterised to whole pixels — no paths, no
   antialiasing — so the 432x768 buffer keeps its chunky look when it is blown
   up with nearest-neighbour scaling. */
(function (global) {
  'use strict';

  function px(ctx, x, y, w, h, c) {
    if (w <= 0 || h <= 0) return;
    ctx.fillStyle = c;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  function disc(ctx, cx, cy, r, c) {
    if (r <= 0) return;
    ctx.fillStyle = c;
    var y0 = Math.ceil(cy - r), y1 = Math.floor(cy + r);
    for (var y = y0; y <= y1; y++) {
      var dy = y - cy + 0.5;
      var hw = Math.sqrt(Math.max(0, r * r - dy * dy));
      if (hw <= 0) continue;
      var xa = Math.round(cx - hw), xb = Math.round(cx + hw);
      if (xb > xa) ctx.fillRect(xa, y, xb - xa, 1);
    }
  }

  /* Ring between rOut and rIn — the interior is left alone. */
  function ring(ctx, cx, cy, rOut, rIn, c) {
    if (rOut <= 0) return;
    ctx.fillStyle = c;
    var y0 = Math.ceil(cy - rOut), y1 = Math.floor(cy + rOut);
    for (var y = y0; y <= y1; y++) {
      var dy = y - cy + 0.5;
      var ho = Math.sqrt(Math.max(0, rOut * rOut - dy * dy));
      if (ho <= 0) continue;
      var xo0 = Math.round(cx - ho), xo1 = Math.round(cx + ho);
      var di = Math.abs(dy);
      if (di < rIn) {
        var hi = Math.sqrt(Math.max(0, rIn * rIn - dy * dy));
        var xi0 = Math.round(cx - hi), xi1 = Math.round(cx + hi);
        if (xi0 > xo0) ctx.fillRect(xo0, y, xi0 - xo0, 1);
        if (xo1 > xi1) ctx.fillRect(xi1, y, xo1 - xi1, 1);
      } else if (xo1 > xo0) {
        ctx.fillRect(xo0, y, xo1 - xo0, 1);
      }
    }
  }

  /* Angled ring segment (radians; 0 is +x, positive turns anticlockwise on
     screen because y grows downwards). */
  function arcRing(ctx, cx, cy, rOut, rIn, a0, a1, c) {
    ctx.fillStyle = c;
    var span = a1 - a0;
    for (var y = Math.ceil(cy - rOut); y <= cy + rOut; y++) {
      var dy = y - cy + 0.5;
      for (var x = Math.ceil(cx - rOut); x <= cx + rOut; x++) {
        var dx = x - cx + 0.5;
        var d2 = dx * dx + dy * dy;
        if (d2 > rOut * rOut || d2 < rIn * rIn) continue;
        var a = Math.atan2(dy, dx) - a0;
        while (a < 0) a += Math.PI * 2;
        while (a >= Math.PI * 2) a -= Math.PI * 2;
        if (a <= span) ctx.fillRect(x, y, 1, 1);
      }
    }
  }

  function ellipse(ctx, cx, cy, rx, ry, c) {
    ctx.fillStyle = c;
    for (var y = Math.ceil(cy - ry); y <= cy + ry; y++) {
      var dy = (y - cy + 0.5) / ry;
      var hw = rx * Math.sqrt(Math.max(0, 1 - dy * dy));
      var xa = Math.round(cx - hw), xb = Math.round(cx + hw);
      if (xb > xa) ctx.fillRect(xa, y, xb - xa, 1);
    }
  }

  function line(ctx, x0, y0, x1, y1, w, c) {
    ctx.fillStyle = c;
    var x = Math.round(x0), y = Math.round(y0);
    var xe = Math.round(x1), ye = Math.round(y1);
    var dx = Math.abs(xe - x), dy = Math.abs(ye - y);
    var sx = x < xe ? 1 : -1, sy = y < ye ? 1 : -1;
    var err = dx - dy;
    var h = Math.floor(w / 2);
    var guard = 0;
    for (;;) {
      ctx.fillRect(x - h, y - h, w, w);
      if ((x === xe && y === ye) || guard++ > 4000) break;
      var e2 = 2 * err;
      if (e2 > -dy) { err -= dy; x += sx; }
      if (e2 < dx) { err += dx; y += sy; }
    }
  }

  function rrect(ctx, x, y, w, h, r, c) {
    ctx.fillStyle = c;
    x = Math.round(x); y = Math.round(y);
    w = Math.round(w); h = Math.round(h);
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    for (var j = 0; j < h; j++) {
      var inset = 0;
      var top = r - j - 0.5;
      var bot = j - (h - r) + 0.5;
      if (top > 0) inset = r - Math.sqrt(Math.max(0, r * r - top * top));
      else if (bot > 0) inset = r - Math.sqrt(Math.max(0, r * r - bot * bot));
      var iw = w - 2 * inset;
      if (iw <= 0) continue;
      ctx.fillRect(x + Math.round(inset), y + j, Math.round(inset + iw) - Math.round(inset), 1);
    }
  }

  /* Filled plate with a border — used by the HUD cards and banners. */
  function frame(ctx, x, y, w, h, r, t, fill, border) {
    rrect(ctx, x, y, w, h, r, border);
    rrect(ctx, x + t, y + t, w - 2 * t, h - 2 * t, Math.max(0, r - t), fill);
  }

  /* Sprite: rasterise once into an ImageData we can rotate by sampling. */
  function sprite(w, h, paint) {
    var cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    var c = cv.getContext('2d');
    paint(c, w, h);
    return { w: w, h: h, img: c.getImageData(0, 0, w, h) };
  }

  /* Nearest-neighbour rotation, so rotating parts stay hard-edged. */
  function blitRot(ctx, spr, cx, cy, ang, scale, alpha) {
    scale = scale || 1;
    alpha = alpha === undefined ? 1 : alpha;
    var w = spr.w, h = spr.h, d = spr.img.data;
    var cos = Math.cos(ang) / scale, sin = Math.sin(ang) / scale;
    var R = Math.ceil(Math.hypot(w, h) * scale / 2) + 2;
    var x0 = Math.max(0, Math.floor(cx - R));
    var y0 = Math.max(0, Math.floor(cy - R));
    var dw = Math.min(Math.ceil(R * 2), ctx.canvas.width - x0);
    var dh = Math.min(Math.ceil(R * 2), ctx.canvas.height - y0);
    if (dw <= 0 || dh <= 0) return;
    var img = ctx.getImageData(x0, y0, dw, dh);
    var o = img.data;
    var hw = w / 2, hh = h / 2;
    for (var y = 0; y < dh; y++) {
      var dy = y0 + y + 0.5 - cy;
      for (var x = 0; x < dw; x++) {
        var dx = x0 + x + 0.5 - cx;
        var sx = Math.floor(dx * cos + dy * sin + hw);
        var sy = Math.floor(-dx * sin + dy * cos + hh);
        if (sx < 0 || sy < 0 || sx >= w || sy >= h) continue;
        var si = (sy * w + sx) << 2;
        var a = d[si + 3];
        if (!a) continue;
        var di = (y * dw + x) << 2;
        var al = (a / 255) * alpha;
        o[di] = o[di] * (1 - al) + d[si] * al;
        o[di + 1] = o[di + 1] * (1 - al) + d[si + 1] * al;
        o[di + 2] = o[di + 2] * (1 - al) + d[si + 2] * al;
        o[di + 3] = 255;
      }
    }
    ctx.putImageData(img, x0, y0);
  }

  /* A little lightning bolt for the RPM plate. */
  function bolt(ctx, x, y, s, c) {
    var m = [
      [3, 0], [4, 0], [2, 2], [3, 2], [4, 2],
      [1, 4], [2, 4], [3, 4], [4, 4], [5, 4],
      [2, 6], [3, 6], [1, 8]
    ];
    ctx.fillStyle = c;
    for (var i = 0; i < m.length; i++) {
      ctx.fillRect(Math.round(x + m[i][0] * s), Math.round(y + m[i][1] * s), s, s);
    }
  }

  global.PX = {
    px: px, disc: disc, ring: ring, arcRing: arcRing, ellipse: ellipse,
    line: line, rrect: rrect, frame: frame, sprite: sprite, blitRot: blitRot,
    bolt: bolt
  };
})(window);
