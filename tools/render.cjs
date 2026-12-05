/* Renders the reel frame by frame from index.html in headless Chromium, writes the
   soundtrack, then encodes out/reel.mp4 with ffmpeg (frames are 270x480, scaled 4x
   with hard pixels to 1080x1920). Run by .github/workflows/render.yml, with
   playwright on NODE_PATH so nothing is added to the project. */
'use strict';

const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { pathToFileURL } = require('url');
const { writeMusic } = require('./music.cjs');

const root = path.resolve(__dirname, '..');
const outDir = path.join(root, 'out');
const framesDir = path.join(outDir, 'frames');
const FPS = 60;

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(framesDir, { recursive: true });

(async () => {
  const browser = await chromium.launch({
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
  });
  const page = await browser.newPage({ viewport: { width: 540, height: 960 } });
  let failed = null;
  page.on('pageerror', (err) => { failed = err; });
  page.on('console', (m) => { if (m.type() === 'error') console.error('console:', m.text()); });

  await page.goto(pathToFileURL(path.join(root, 'index.html')).href);
  await page.waitForFunction(
    () => typeof window.renderAt === 'function' && typeof window.grab === 'function',
    null,
    { timeout: 60000 }
  );

  const dur = await page.evaluate(() => window.WORLD.dur);
  const total = Math.round(dur * FPS);
  console.log(`rendering ${total} frames at ${FPS} fps`);

  for (let i = 0; i < total; i++) {
    if (failed) throw failed;
    const url = await page.evaluate((t) => {
      window.renderAt(t);
      return window.grab();
    }, i / FPS);
    fs.writeFileSync(path.join(framesDir, String(i).padStart(5, '0') + '.png'),
      Buffer.from(url.split(',')[1], 'base64'));
    if (i % 300 === 0) console.log(`frame ${i}/${total}`);
  }
  if (failed) throw failed;

  await browser.close();

  writeMusic(path.join(outDir, 'music.wav'), dur);

  execFileSync('ffmpeg', [
    '-y',
    '-framerate', String(FPS),
    '-i', path.join(framesDir, '%05d.png'),
    '-i', path.join(outDir, 'music.wav'),
    '-map', '0:v', '-map', '1:a',
    '-vf', 'scale=1080:1920:flags=neighbor',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-b:a', '192k',
    '-shortest',
    '-movflags', '+faststart',
    path.join(outDir, 'reel.mp4')
  ], { stdio: 'inherit' });

  console.log('wrote out/reel.mp4');
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
