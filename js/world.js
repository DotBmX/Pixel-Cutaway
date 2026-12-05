/* Timing, copy and palette for an original four-stroke engine reel. */
(function (global) {
  'use strict';

  var C = {
    ink: '#090413', ink2: '#0d0b20', night: '#17112d', violet: '#30244e', violetL: '#49305f',
    floor: '#14102b', floorL: '#241941', floorHi: '#392450',
    coral: '#e17474', coralD: '#9d3b61', peach: '#f6b981', cream: '#f9efc5',
    gold: '#fed047', goldL: '#fee080', brass: '#b48541', brassD: '#563438',
    steel: '#8e9ab5', steelL: '#d5d9db', steelD: '#3a415c', blue: '#6c93ac',
    red: '#c94a4a', redL: '#f18b69', white: '#fff4d0', exhaust: '#c77e5a'
  };

  var DUR = 22.45;
  var BPM = 129.2;
  var BEAT = 60 / BPM;
  var sections = [
    { start: 0, end: 2.8, kind: 'intro', title: ['HOW DOES A', 'CAR ENGINE WORK?'], sub: 'FOUR STROKES - ONE CYCLE' },
    { start: 2.8, end: 6.53, kind: 'engine', title: ['FOUR PISTONS. ONE CRANK.'], sub: '720 DEGREES TO MAKE POWER' },
    { start: 6.53, end: 8.4, kind: 'close', title: ['WATCH ONE CYLINDER'], sub: 'THE SAME CYCLE REPEATS' },
    { start: 8.4, end: 11.2, kind: 'intake', title: ['1 SUCK'], sub: 'AIR AND FUEL IN' },
    { start: 11.2, end: 13.07, kind: 'compress', title: ['2 SQUEEZE'], sub: 'BOTH VALVES CLOSED' },
    { start: 13.07, end: 14.93, kind: 'power', title: ['3 BANG!'], sub: 'SPARK DRIVES THE PISTON DOWN' },
    { start: 14.93, end: 17.73, kind: 'exhaust', title: ['4 BLOW'], sub: 'BURNT GAS OUT' },
    { start: 17.73, end: 19.6, kind: 'engine', title: ['FOUR STROKES. ONE ROAR.'], sub: 'FIRING ORDER 1 - 3 - 4 - 2' },
    { start: 19.6, end: DUR, kind: 'outro', title: ['HOW DOES A', 'CAR ENGINE WORK?'], sub: 'ONE CYCLE. EVERY TWO TURNS.' }
  ];

  function sectionAt(t) {
    for (var i = 0; i < sections.length; i++) if (t < sections[i].end) return sections[i];
    return sections[sections.length - 1];
  }

  function phaseAt(t) {
    var s = sectionAt(t);
    var p = (t - s.start) / Math.max(0.001, s.end - s.start);
    if (s.kind === 'intake') return 0.15 + p * 0.85;
    if (s.kind === 'compress') return 1.2 + p * 0.8;
    if (s.kind === 'power') return 2.1 + p * 0.9;
    if (s.kind === 'exhaust') return 3.15 + p * 0.85;
    return (t * 1.45) % 4;
  }

  function rpmAt(t) {
    var pulse = Math.sin(t * 2 * Math.PI * BPM / 60) * 160;
    return Math.round(1800 + pulse + (t > 13 && t < 17.73 ? 900 : 0));
  }

  global.WORLD = {
    C: C, dur: DUR, BPM: BPM, BEAT: BEAT, sections: sections,
    sectionAt: sectionAt, phaseAt: phaseAt, rpmAt: rpmAt
  };
})(window);
