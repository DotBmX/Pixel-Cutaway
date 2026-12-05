/* Palette and timeline, in beats on a 120 BPM grid (one beat = 0.5 s). Everything
   is a pure function of t, so the in-page recorder makes the same reel every time.
   The palette is matched to the reference pixel reels: indigo night sky up top,
   pink-peach sunset at the horizon, dark indigo ground, cream and orange machine. */
(function (global) {
  'use strict';

  var PI = Math.PI;

  var C = {
    ink: '#0d0b20', ink2: '#191233', ink3: '#31214f',
    sky0: '#0d0b20', sky1: '#231941', sky2: '#472a5e', sky3: '#9a5692',
    sky4: '#e17474', sky5: '#f6b981', sun: '#f9efc5',
    mtn: '#1a1437', mtnL: '#241a44',
    ground: '#2a1f47', groundD: '#14102b', dash: '#3a2f5a',
    body: '#ecd7b2', bodyD: '#dcc4a5', bodyO: '#b39877',
    orange: '#ca7241', orangeD: '#a34f2a', orangeL: '#f9c781',
    cream: '#f9efc5', white: '#fdf6e3',
    navy: '#231941', navyD: '#14102b', navyL: '#31214f',
    steel: '#636e91', steelL: '#8a93b5', steelD: '#4a5474',
    belt: '#3a3f66', beltL: '#6f7bb0',
    gold: '#f9c781', yellow: '#fedda9', yellowL: '#ffe9b0',
    red: '#e07373', redD: '#a34a42', badge: '#c73e34',
    copper: '#d68a4a', copperL: '#f5b57a', copperD: '#a35f2c',
    blue: '#4f7fb8',
    line: '#c9c3de'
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
      { b0: 0, b1: 4, lines: ['HOW DOES A', 'WASHER WORK?'], sub: 'MOTOR: 1400 RPM IN SPIN', big: 1, tag: 'WASHER' },
      { b0: 4, b1: 10, lines: ['TOO FAST TO SEE'], sub: "LET'S SLOW IT DOWN", tag: 'CUTAWAY' },
      { b0: 12, b1: 20, lines: ['WHAT SPINS THE DRUM?'], sub: 'A MOTOR AND A BELT', tag: 'DRIVE' },
      { b0: 20, b1: 28, lines: ['WHAT PULLS THE BELT?'], sub: 'COILS DRAG A MAGNET', tag: 'MOTOR' },
      { b0: 28, b1: 36, lines: ['WHAT LINKS THEM?'], sub: 'ONE BELT, THREE PARTS', tag: 'BELT' },
      { b0: 36, b1: 40, lines: ['ALL TOGETHER'], sub: '', tag: 'ALL' },
      { b0: 40, b1: 44, lines: ['UNEVEN LOAD?'], sub: 'IT SHAKES. SENSORS CATCH IT.', tag: 'LOAD' },
      { b0: 44, b1: 48, lines: ['FLOOR IT!'], sub: '', tag: 'MAX', big: 1 },
      { b0: 52, b1: 56, lines: ['1,400 RPM. ONE DRUM.'], sub: '', tag: 'SPIN' },
      { b0: 56, b1: 64, lines: ['HOW DOES A', 'WASHER WORK?'], sub: 'REMEMBER? NOW YOU KNOW.', big: 1, tag: 'WASHER' }
    ],
    /* part labels: a tag at (x, y) on a leader line to the anchor, tracked every frame */
    labels: [
      { b0: 13, b1: 20, text: 'DRUM', x: 8, y: 120, anchor: 'drum' },
      { b0: 14, b1: 20, text: 'BELT', x: 8, y: 306, anchor: 'belt' },
      { b0: 15, b1: 20, text: 'PULLEY', x: 186, y: 262, anchor: 'pulley' },
      { b0: 21, b1: 28, text: 'COIL', x: 8, y: 150, anchor: 'coil' },
      { b0: 22, b1: 28, text: 'MAGNET', x: 168, y: 226, anchor: 'magnet' },
      { b0: 29, b1: 36, text: 'DRUM', x: 8, y: 140, anchor: 'drum' },
      { b0: 30, b1: 36, text: 'PULLEY', x: 182, y: 296, anchor: 'pulley' },
      { b0: 31, b1: 36, text: 'MOTOR', x: 158, y: 424, anchor: 'motor' }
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

  /* drum rpm for the HUD counters */
  function drumRpm(t) { return Math.round(rpmAt(t) * 2 / 9); }

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function easeOut(t) { return 1 - Math.pow(1 - clamp(t, 0, 1), 3); }

  global.WORLD = {
    C: C, TL: TL, dur: TL.dur, BEAT: BEAT,
    slowAt: slowAt, angleAt: angleAt, rpmAt: rpmAt, drumRpm: drumRpm,
    slowLabel: slowLabel, fasterAge: fasterAge,
    clamp: clamp, easeOut: easeOut
  };
})(window);
