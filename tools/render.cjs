/* Renders the reel frame by frame from index.html in headless Chromium, then
   encodes out/reel.mp4 with ffmpeg. Run by .github/workflows/render.yml, with
   playwright on NODE_PATH so nothing is added to the project. */
'use strict';

const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { pathToFileURL } = require('url');

const root = path.resolve(__dirname, '..');
const outDir = path.join(root, 'out');
const framesDir = path.join(outDir, 'frames');
const FPS = 60;

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(framesDir, { recursive: true });

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 432, height: 768 } });
  page.on('pageerror', (err) => {
    console.error('page error:', err);
    process.exitCode = 1;
  });

  await page.goto(pathToFileURL(path.join(root, 'index.html')).href);
  await page.waitForFunction(() => typeof window.renderAt === 'function');

  const dur = await page.evaluate(() => window.WORLD.dur);
  const total = Math.round(dur * FPS);
  console.log(`rendering ${total} frames at ${FPS} fps`);

  for (let i = 0; i < total; i++) {
    const dataUrl = await page.evaluate((t) => {
      window.renderAt(t);
      return document.getElementById('stage').toDataURL('image/png');
    }, i / FPS);
    const name = String(i).padStart(5, '0') + '.png';
    fs.writeFileSync(path.join(framesDir, name), Buffer.from(dataUrl.split(',')[1], 'base64'));
    if (i % 300 === 0) console.log(`frame ${i}/${total}`);
  }

  await browser.close();

  execFileSync('ffmpeg', [
    '-y',
    '-framerate', String(FPS),
    '-i', path.join(framesDir, '%05d.png'),
    '-c:v', 'libx264',
    '-preset', 'slow',
    '-crf', '16',
    '-pix_fmt', 'yuv420p',
    '-movflags', '+faststart',
    path.join(outDir, 'reel.mp4')
  ], { stdio: 'inherit' });

  console.log('wrote out/reel.mp4');
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
