/* Palette and timeline, in beats on a 120 BPM grid (one beat = 0.5 s). Everything
   is a pure function of t, so the in-page recorder makes the same reel every time. */
(function (global) {
  'use strict';

  var PI = Math.PI;

  var C = {
    navy: '#09112d', navyL: '#1b1a33', navyD: '#2b2a3f', slate: '#4a4c6b',
    steel: '#697194', steelL: '#90a6d1', steelD: '#636e91',
    yellow: '#fcc121', yellowL: '#fcdb61', cream: '#fef5dd',
    red: '#c45244', redD: '#7a2a1e', blue: '#5688b3', ice: '#c0d7dc',
    lcd: '#8ff0c9', lcdD: '#0c3a26', purple: '#7d74a8', white: '#ffffff',
    water: '#1b3f86', copper: '#d68a4a', copperD: '#8f5a2e', copperL: '#f5b57a',
    ghost: '#2a3054', ghostL: '#39406e'
  };

  var BEAT = 0.5;

  var TL = {
    dur: 32,            /* 16 bars of 4 beats */
    realAt: 48,         /* beat of the REAL SPEED stamp */
    /* [beat, slow factor]: the dive steps once per beat, and every x2 FASTER halves it again */
    slow: [
      [0, 1], [4, 2], [5, 4], [6, 8], [7, 16], [8, 32], [9, 64], [10, 128], [11, 256],
      [12, 128], [20, 64], [28, 32], [36, 16], [40, 8], [44, 4], [46, 2], [48, 1]
    ],
    /* beats where an x2 FASTER event fires */
    faster: [12, 20, 28, 36, 40, 44, 46],
    banners: [
      { b0: 0, b1: 4, n: 0, lines: ['HOW DOES A', 'WASHER WORK?'], red: 1, sub: 'MOTOR: 1400 RPM IN SPIN' },
      { b0: 4, b1: 10, n: 0, lines: ['TOO FAST TO SEE'], red: -1, sub: "LET'S SLOW IT DOWN" },
      { b0: 12, b1: 20, n: 1, lines: ['WHAT SPINS IT?'], red: -1, sub: 'A MOTOR AND A BELT' },
      { b0: 20, b1: 28, n: 2, lines: ['WHAT PULLS IT?'], red: -1, sub: 'COILS PULL A MAGNET' },
      { b0: 28, b1: 36, n: 3, lines: ['WHAT LINKS THEM?'], red: -1, sub: 'ONE BELT, THREE PARTS' },
      { b0: 36, b1: 40, n: 0, lines: ['ALL TOGETHER'], red: -1, sub: '' },
      { b0: 40, b1: 44, n: 0, lines: ['UNEVEN LOAD?'], red: -1, sub: 'SENSORS CATCH IT' },
      { b0: 52, b1: 56, n: 0, lines: ['1400 RPM.', 'ONE DRUM.'], red: 0, sub: '' },
      { b0: 56, b1: 64, n: 0, lines: ['HOW DOES A', 'WASHER WORK?'], red: 1, sub: 'MOTOR: 1400 RPM IN SPIN' }
    ],
    /* part labels: a tag at (x, y) on a leader line to the 3D anchor, tracked every frame */
    labels: [
      { b0: 13, b1: 20, text: 'DRUM', x: 6, y: 96, anchor: 'drum' },
      { b0: 14, b1: 20, text: 'BELT', x: 6, y: 300, anchor: 'belt' },
      { b0: 15, b1: 20, text: 'PULLEY', x: 196, y: 330, anchor: 'pulley' },
      { b0: 21, b1: 28, text: 'COIL', x: 6, y: 150, anchor: 'coil' },
      { b0: 22, b1: 28, text: 'MAGNET', x: 170, y: 250, anchor: 'magnet' },
      { b0: 29, b1: 36, text: 'DRUM', x: 6, y: 150, anchor: 'drum' },
      { b0: 30, b1: 36, text: 'PULLEY', x: 196, y: 300, anchor: 'pulley' },
      { b0: 31, b1: 36, text: 'MOTOR', x: 170, y: 380, anchor: 'motor' }
    ]
  };

  function slowAt(t) {
    var b = t / BEAT, v = 1;
    for (var i = 0; i < TL.slow.length; i++) if (b >= TL.slow[i][0]) v = TL.slow[i][1];
    return v;
  }

  /* The motor shaft turns at 1400 RPM at real speed; each slow-down step divides its
     rate. The drum turns 2/9 as fast as the motor (pulley radius 0.2, drum 0.9). The
     last 8 s run at real speed, with a rate set so the reel ends on a whole number of
     turns: the last frame matches the first. */
  var OMEGA = 2 * PI * 1400 / 60;
  var DT = 1 / 120;
  var NT = Math.round(24 / DT) + 1;
  var MA = new Float64Array(NT);
  var acc = 0;
  for (var i = 1; i < NT; i++) { acc += OMEGA / slowAt(i * DT) * DT; MA[i] = acc; }
  var TURN = 2 * PI * 9;
  var TARGET = TURN * Math.round((acc + OMEGA * 8) / TURN);
  var RHO = (TARGET - acc) / 8;

  function angleAt(t) {
    if (t <= 24) return MA[Math.max(0, Math.min(NT - 1, Math.round(t / DT)))];
    return acc + RHO * (t - 24);
  }

  function rpmAt(t) {
    return Math.round(1400 / slowAt(t));
  }

  /* Seconds since the latest x2 FASTER event, or -1 when none is in its 0.6 s window. */
  function fasterAge(t) {
    var b = t / BEAT;
    for (var i = 0; i < TL.faster.length; i++) {
      var age = (b - TL.faster[i]) * BEAT;
      if (age >= 0 && age < 0.6) return age;
    }
    return -1;
  }

  function slowLabel(t) {
    if (fasterAge(t) >= 0) return 'x2 FASTER!';
    var s = slowAt(t);
    if (s <= 1) return 'REAL SPEED';
    return s + 'x SLOWER';
  }

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function easeOut(t) { return 1 - Math.pow(1 - clamp(t, 0, 1), 3); }

  global.WORLD = {
    C: C, TL: TL, dur: TL.dur, BEAT: BEAT,
    slowAt: slowAt, angleAt: angleAt, rpmAt: rpmAt, slowLabel: slowLabel, fasterAge: fasterAge,
    clamp: clamp, easeOut: easeOut
  };
})(window);
