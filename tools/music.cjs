/* Synthesizes the reel's soundtrack as a 16-bit WAV, with no dependencies:
   120 BPM, Am-F-C-G, kick and snare on the beat, hats and bass on the 8ths, a
   square-wave arpeggio, and a rising chirp on each x2 FASTER beat. The beats
   match js/world.js, so the sound lands on the same frames as the picture. */
'use strict';

const fs = require('fs');

const SR = 44100;
const BEAT = 0.5;
const ROOTS = [45, 41, 48, 43];
const BASS = [0, 0, 12, 0, 0, 12, 0, 7];
const TONES = [[57, 60, 64, 60], [53, 57, 60, 57], [60, 64, 67, 64], [55, 59, 62, 59]];
const CHIRPS = [12, 20, 28, 36, 40, 44, 46];

const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
const tri = (x) => (2 / Math.PI) * Math.asin(Math.sin(x));
const sq = (x) => (Math.sin(x) >= 0 ? 1 : -1);

function writeMusic(file, seconds) {
  const n = Math.round(seconds * SR);
  const mix = new Float32Array(n);
  const noise = new Float32Array(n);
  let seed = 12345;
  for (let i = 0; i < n; i++) {
    seed = (Math.imul(seed, 1103515245) + 12345) >>> 0;
    noise[i] = (seed / 4294967296) * 2 - 1;
  }

  /* gen(t, i) gives the sample at local time t and absolute index i */
  function add(startBeat, dur, gen) {
    const i0 = Math.round(startBeat * BEAT * SR);
    const i1 = Math.min(n, i0 + Math.round(dur * SR));
    for (let i = i0; i < i1; i++) mix[i] += gen((i - i0) / SR, i);
  }

  const beats = Math.floor(seconds / BEAT);
  for (let k = 0; k < beats; k++) {
    add(k, 0.3, (t) =>
      Math.sin(2 * Math.PI * (40 * t + (80 * (1 - Math.exp(-30 * t))) / 30)) * Math.exp(-14 * t) * 0.9);
    if (k % 2 === 1) {
      add(k, 0.2, (t, i) =>
        (noise[i] * 0.5 * Math.exp(-22 * t) + Math.sin(2 * Math.PI * 180 * t) * Math.exp(-30 * t) * 0.6) * 0.22);
    }
    add(k + 0.5, 0.08, (t, i) =>
      (noise[i] - noise[i > 0 ? i - 1 : 0]) * Math.exp(-80 * t) * 0.12);
  }

  for (let e = 0; e < beats * 2; e++) {
    const bar = Math.floor(e / 8);
    const pitch = ROOTS[bar % 4] + BASS[e % 8];
    add(e * 0.5, 0.22, (t) => tri(2 * Math.PI * mtof(pitch) * t) * Math.exp(-6 * t) * 0.16);
  }

  for (let j = 0; j < beats * 4; j++) {
    const bar = Math.floor(j / 16);
    const pitch = TONES[bar % 4][j % 4] + (Math.floor(j / 4) % 2 ? 12 : 0);
    add(j * 0.25, 0.12, (t) => sq(2 * Math.PI * mtof(pitch) * t) * Math.exp(-10 * t) * 0.05);
  }

  for (const b of CHIRPS) {
    add(b, 0.14, (t) => Math.sin(2 * Math.PI * (300 * t + 0.5 * (1200 / 0.14) * t * t)) * (1 - t / 0.14) * 0.08);
  }
  add(48, 0.6, (t) => Math.sin(2 * Math.PI * (1500 * t - 0.5 * (1300 / 0.6) * t * t)) * (1 - t / 0.6) * 0.09);

  const dataBytes = n * 4;
  const buf = Buffer.alloc(44 + dataBytes);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataBytes, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * 4, 28);
  buf.writeUInt16LE(4, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(dataBytes, 40);
  for (let i = 0; i < n; i++) {
    const s = Math.round(Math.tanh(mix[i] * 1.1) * 0.85 * 32767);
    buf.writeInt16LE(s, 44 + i * 4);
    buf.writeInt16LE(s, 46 + i * 4);
  }
  fs.writeFileSync(file, buf);
}

module.exports = { writeMusic };
