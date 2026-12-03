'use strict';

// Bake with the game's own rig, including native pose, palette and alpha threshold.
// Usage: node tools/art/bake-fairy-motion.cjs <output.webp>
// Requires tools/browsers/playwright-core, Chrome and Python with Pillow's WebP support.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '../..');
const { chromium } = require(process.env.PW_CORE || path.join(root, 'tools/browsers/node_modules/playwright-core'));
const bank = '/assets/fantasy/forest-neutrals-v4/fairy-motion-v1.webp';
const rig = '/assets/fantasy/forest-neutrals-v4/fairy-rig-source-v2.png';
const sha256 = bytes => crypto.createHash('sha256').update(bytes).digest('hex');

async function bake(output) {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe'
  });
  let png;
  try {
    const page = await browser.newPage({ serviceWorkers: 'block' });
    // The local page cannot use a previously baked bank, the network, or a player save.
    await page.route('**/*', async route => {
      const url = new URL(route.request().url());
      if (url.origin !== 'http://127.0.0.1' || url.pathname === bank) return route.abort();
      const file = path.resolve(root, '.' + decodeURIComponent(url.pathname));
      if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
        return route.fulfill({ status: 404, body: '' });
      }
      return route.fulfill({ path: file });
    });
    await page.goto('http://127.0.0.1/index.html', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.FantasyForestRosterV4?.ready, null, { timeout: 90000 });
    const data = await page.evaluate(() => {
      Game.paused = true;
      Game.time = 0;
      const roster = FantasyForestRosterV4;
      const motions = [...NA_FRAMES.idle, ...NA_FRAMES.walk];
      const directions = ['S', 'SE', 'E', 'NE', 'N', 'NW', 'W', 'SW'];
      const cell = { x: 196, y: 128, w: 48, h: 113 };
      const sheet = document.createElement('canvas');
      sheet.width = cell.w * motions.length;
      sheet.height = cell.h * directions.length;
      const dst = sheet.getContext('2d');
      if (motions.length !== 24) throw Error('Review motion count and the runtime atlas layout');
      roster.clear();
      for (const [row, dir] of directions.entries()) {
        for (const [column, phase] of motions.entries()) {
          const s = roster.frame('fairy', phase, dir);
          if (s.cv.width !== 400 || s.cv.height !== 400 || s.ax !== 110 || s.ay !== 130) {
            throw Error('Review fairy geometry: ' + dir + '/' + phase);
          }
          const src = s.cv.getContext('2d');
          const data = src.getImageData(0, 0, s.cv.width, s.cv.height);
          let ink = 0;
          for (let i = 3; i < data.data.length; i += 4) {
            if (!data.data[i]) continue;
            const x = (i >> 2) % data.width;
            const y = Math.floor((i >> 2) / data.width);
            if (x < cell.x || y < cell.y || x >= cell.x + cell.w || y >= cell.y + cell.h) {
              throw Error('Frame exceeds the agreed crop: ' + dir + '/' + phase);
            }
            ink++;
          }
          if (!ink) throw Error('Empty frame: ' + dir + '/' + phase);
          dst.putImageData(data, column * cell.w - cell.x, row * cell.h - cell.y,
            cell.x, cell.y, cell.w, cell.h);
        }
      }
      return sheet.toDataURL('image/png').split(',')[1];
    });
    png = Buffer.from(data, 'base64');
  } finally {
    await browser.close();
  }
  const encoder = [
    'import io, sys',
    'from PIL import Image',
    'source = Image.open(io.BytesIO(sys.stdin.buffer.read())).convert("RGBA")',
    'encoded = io.BytesIO()',
    'source.save(encoded, format="WEBP", lossless=True, method=3, exact=True)',
    'assert Image.open(encoded).convert("RGBA").tobytes() == source.tobytes()',
    'sys.stdout.buffer.write(encoded.getvalue())'
  ].join('\n');
  const python = process.env.PYTHON || (process.platform === 'win32' ? 'python' : 'python3');
  const result = spawnSync(python, ['-c', encoder], { input: png, maxBuffer: 8 * 1024 * 1024 });
  if (result.error) throw result.error;
  assert.equal(result.status, 0, result.stderr.toString());
  fs.writeFileSync(output, result.stdout);
  console.log(JSON.stringify({ rig, rigSha256: sha256(fs.readFileSync(path.join(root, rig))),
    output, bytes: result.stdout.length, sha256: sha256(result.stdout) }));
}

if (!process.argv[2]) throw Error('Supply an output.webp path');
bake(path.resolve(process.argv[2])).catch(error => { console.error(error); process.exitCode = 1; });
