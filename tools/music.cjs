/* Original 129.2 BPM workshop score: tight mechanical percussion, a warm low
   pulse and short metallic accents. No sampled or copyrighted music is used. */
'use strict';

const fs = require('fs');
const SR = 44100;
const BPM = 129.2;
const BEAT = 60 / BPM;
const TAU = Math.PI * 2;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);
const tri = (x) => (2 / Math.PI) * Math.asin(Math.sin(x));

function writeMusic(file, seconds) {
  const n = Math.round(seconds * SR);
  const mix = new Float32Array(n);
  const noise = new Float32Array(n);
  let seed = 75431;
  for (let i = 0; i < n; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    noise[i] = seed / 4294967296 * 2 - 1;
  }
  function addAt(start, duration, fn, gain = 1) {
    const from = Math.max(0, Math.round(start * SR));
    const to = Math.min(n, from + Math.round(duration * SR));
    for (let i = from; i < to; i++) mix[i] += fn((i - from) / SR, i) * gain;
  }

  const beats = Math.ceil(seconds / BEAT);
  /* restrained kick and snare groove; syncs to the reel's measured tempo */
  for (let b = 0; b < beats; b++) {
    const at = b * BEAT;
    addAt(at, 0.24, (t) => Math.sin(TAU * (72 * t - 19 * t * t)) * Math.exp(-17 * t), b % 4 === 0 ? 0.7 : 0.45);
    if (b % 4 === 2) {
      addAt(at, 0.16, (t, i) => (noise[i] * 0.7 + Math.sin(TAU * 185 * t) * 0.3) * Math.exp(-24 * t), 0.18);
    }
    addAt(at + BEAT * 0.5, 0.045, (t, i) => (noise[i] - noise[Math.max(0, i - 1)]) * Math.exp(-105 * t), 0.08);
    /* metallic clank on the four cylinder firing rhythm */
    addAt(at, 0.11, (t) => (Math.sin(TAU * 640 * t) + 0.45 * Math.sin(TAU * 1180 * t)) * Math.exp(-30 * t), b % 2 === 0 ? 0.11 : 0.07);
  }

  /* warm four-note motor pulse under the percussion */
  const roots = [45, 48, 43, 50];
  for (let b = 0; b < beats; b++) {
    const root = roots[Math.floor(b / 4) % roots.length];
    addAt(b * BEAT, BEAT * 0.85, (t) => {
      const f = midi(root + (b % 4 === 2 ? 7 : 0));
      return (tri(TAU * f * t) * 0.65 + Math.sin(TAU * f * 0.5 * t) * 0.35) * Math.exp(-1.8 * t);
    }, 0.16);
  }

  /* tiny rising metal chirp at each educational stroke change */
  [2.8, 6.53, 8.4, 11.2, 13.07, 14.93, 17.73, 19.6].forEach((at, i) => {
    addAt(at, 0.16, (t) => Math.sin(TAU * (480 * t + 1800 * t * t)) * Math.exp(-9 * t), i === 5 ? 0.16 : 0.08);
  });

  /* low, softly modulated engine note; fades under the title outro */
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const fadeIn = clamp(t / 0.8, 0, 1);
    const fadeOut = clamp((seconds - t) / 1.8, 0, 1);
    const wobble = 48 + 1.6 * Math.sin(TAU * 2.15 * t);
    mix[i] += Math.sin(TAU * wobble * t) * 0.045 * fadeIn * fadeOut;
  }

  const dataBytes = n * 4;
  const buf = Buffer.alloc(44 + dataBytes);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + dataBytes, 4); buf.write('WAVE', 8);
  buf.write('fmt ', 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(2, 22); buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28);
  buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36);
  buf.writeUInt32LE(dataBytes, 40);
  for (let i = 0; i < n; i++) {
    const sample = Math.round(Math.tanh(mix[i] * 1.25) * 0.82 * 32767);
    buf.writeInt16LE(sample, 44 + i * 4);
    buf.writeInt16LE(sample, 46 + i * 4);
  }
  fs.writeFileSync(file, buf);
}
module.exports = { writeMusic };
