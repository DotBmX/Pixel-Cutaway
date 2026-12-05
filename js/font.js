/* 5x7 bitmap pixel font — the Minecraft-ish display face the format uses.
   Each glyph is 7 rows of 5 bits, MSB = leftmost pixel. */
(function (global) {
  'use strict';

  var G = {
    'A': [14, 17, 17, 31, 17, 17, 17],
    'B': [30, 17, 17, 30, 17, 17, 30],
    'C': [14, 17, 16, 16, 16, 17, 14],
    'D': [30, 17, 17, 17, 17, 17, 30],
    'E': [31, 16, 16, 30, 16, 16, 31],
    'F': [31, 16, 16, 30, 16, 16, 16],
    'G': [14, 17, 16, 23, 17, 17, 15],
    'H': [17, 17, 17, 31, 17, 17, 17],
    'I': [14, 4, 4, 4, 4, 4, 14],
    'J': [7, 2, 2, 2, 2, 18, 12],
    'K': [17, 18, 20, 24, 20, 18, 17],
    'L': [16, 16, 16, 16, 16, 16, 31],
    'M': [17, 27, 21, 21, 17, 17, 17],
    'N': [17, 25, 21, 19, 17, 17, 17],
    'O': [14, 17, 17, 17, 17, 17, 14],
    'P': [30, 17, 17, 30, 16, 16, 16],
    'Q': [14, 17, 17, 17, 21, 18, 13],
    'R': [30, 17, 17, 30, 20, 18, 17],
    'S': [15, 16, 16, 14, 1, 1, 30],
    'T': [31, 4, 4, 4, 4, 4, 4],
    'U': [17, 17, 17, 17, 17, 17, 14],
    'V': [17, 17, 17, 17, 17, 10, 4],
    'W': [17, 17, 17, 21, 21, 27, 17],
    'X': [17, 17, 10, 4, 10, 17, 17],
    'Y': [17, 17, 10, 4, 4, 4, 4],
    'Z': [31, 1, 2, 4, 8, 16, 31],
    '0': [14, 17, 19, 21, 25, 17, 14],
    '1': [4, 12, 4, 4, 4, 4, 14],
    '2': [14, 17, 1, 2, 4, 8, 31],
    '3': [31, 2, 4, 2, 1, 17, 14],
    '4': [2, 6, 10, 18, 31, 2, 2],
    '5': [31, 16, 30, 1, 1, 17, 14],
    '6': [6, 8, 16, 30, 17, 17, 14],
    '7': [31, 1, 2, 4, 8, 8, 8],
    '8': [14, 17, 17, 14, 17, 17, 14],
    '9': [14, 17, 17, 15, 1, 2, 12],
    ' ': [0, 0, 0, 0, 0, 0, 0],
    '?': [14, 17, 1, 2, 4, 0, 4],
    '!': [4, 4, 4, 4, 4, 0, 4],
    '.': [0, 0, 0, 0, 0, 0, 4],
    ',': [0, 0, 0, 0, 0, 4, 8],
    '-': [0, 0, 0, 31, 0, 0, 0],
    '/': [1, 1, 2, 4, 8, 16, 16],
    ':': [0, 4, 0, 0, 0, 4, 0],
    'x': [0, 0, 17, 10, 4, 10, 17],
    '@': [14, 17, 23, 21, 23, 16, 14],
    '%': [17, 2, 4, 4, 8, 8, 17],
    '+': [0, 4, 4, 31, 4, 4, 0],
    "'": [4, 4, 0, 0, 0, 0, 0],
    '(': [2, 4, 8, 8, 8, 4, 2],
    ')': [8, 4, 2, 2, 2, 4, 8],
    '=': [0, 0, 31, 0, 31, 0, 0],
    '#': [10, 31, 10, 10, 31, 10, 0]
  };

  function glyph(ch) {
    return G[ch] || G[ch.toUpperCase()] || G[' '];
  }

  function width(text, s, spacing) {
    var sp = spacing === undefined ? 1 : spacing;
    var n = String(text).length;
    return n * (5 + sp) * s - sp * s;
  }

  /* x is the left edge (or the centre / right edge with align). */
  function draw(ctx, text, x, y, s, color, o) {
    o = o || {};
    var str = String(text);
    var sp = o.spacing === undefined ? 1 : o.spacing;
    var adv = (5 + sp) * s;
    var tw = width(str, s, sp);
    var ox = Math.round(x);
    if (o.align === 'center') ox = Math.round(x - tw / 2);
    else if (o.align === 'right') ox = Math.round(x - tw);

    function paint(dx, dy, col) {
      ctx.fillStyle = col;
      for (var i = 0; i < str.length; i++) {
        var g = glyph(str[i]);
        var gx = ox + i * adv + dx;
        for (var r = 0; r < 7; r++) {
          var bits = g[r];
          if (!bits) continue;
          for (var b = 0; b < 5; b++) {
            if (bits & (16 >> b)) ctx.fillRect(gx + b * s, y + r * s + dy, s, s);
          }
        }
      }
    }

    if (o.shadow) paint(s, s, o.shadow);
    if (o.outline) {
      paint(-s, 0, o.outline); paint(s, 0, o.outline);
      paint(0, -s, o.outline); paint(0, s, o.outline);
    }
    paint(0, 0, color);
    return tw;
  }

  global.PF = { draw: draw, width: width, height: function (s) { return 7 * s; } };
})(window);
