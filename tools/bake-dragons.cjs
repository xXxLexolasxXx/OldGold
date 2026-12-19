'use strict';
// node tools/bake-dragons.cjs [--check]
// OG_PLAYWRIGHT and VT_CHROME select a local playwright-core and Chromium installation.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const core = process.env.OG_PLAYWRIGHT || path.join(__dirname, 'browsers/node_modules/playwright-core');
const { chromium } = require(core);
const { PNG } = require(path.join(path.resolve(core), 'lib/utilsBundle.js'));
const root = path.join(__dirname, '..');

function bake(adult) {
  const { origin, image } = adult ? DRAGON_ADULT : DRAGON_YOUNG;
  if (image) throw Error('Must render from geometry');
  const w = origin[2] * 2, h = origin[3] * 2;
  const atlas = document.createElement('canvas');
  atlas.width = w * DRAGON_COLS;
  atlas.height = h * DRAGON_MODES.length * 20 / DRAGON_COLS;
  const ctx = atlas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  for (const [row, mode] of DRAGON_MODES.entries()) {
    const poses = new Set();
    const far = Array.from({length:16}, () => new Set());
    for (let frame = 0; frame < 20; frame++) {
      const tile = pxbDragonPose(adult, mode, frame);
      const n = row * 20 + frame;
      ctx.drawImage(tile, n % DRAGON_COLS * w, Math.floor(n / DRAGON_COLS) * h);
      const rgba = tile.getContext('2d').getImageData(0, 0, w, h).data;
      // At zoom 0.5 each output pixel samples one of 4×4 source pixels.
      // Check every offset, so a moving camera cannot collapse a sleep cycle.
      const samples = new Array(16).fill(2166136261);
      for (let k = 0; k < rgba.length; k += 4) {
        const offset = ((k >> 2) % w) % 4 + 4 * (Math.floor((k >> 2) / w) % 4);
        const pixel = rgba[k] | (rgba[k + 1] << 8) | (rgba[k + 2] << 16) | (rgba[k + 3] << 24);
        samples[offset] = Math.imul(samples[offset] ^ pixel, 16777619);
      }
      samples.forEach((v, i) => far[i].add(v));
      // Count body poses without the plume, sparks, coloured eyes or atmosphere.
      let silhouette = '';
      for (let i = 3; i < rgba.length; i += 4) {
        if (rgba[i] !== 255) continue;
        const x = (i >> 2) % w, y = Math.floor((i >> 2) / w);
        if (!x || !y || x === w - 1 || y === h - 1) throw Error('Clipped ' + mode + ' ' + frame + ' at ' + [x, y]);
        if (x < origin[0] * 2 + 10) silhouette += String.fromCharCode(i >> 2);
      }
      poses.add(silhouette);
    }
    if (poses.size !== 20) throw Error('Silhouettes ' + [adult, mode, poses.size]);
    if (far.some(s => s.size !== 20)) throw Error('Zoom 0.5 lost a pose ' + [adult, mode]);
  }
  return atlas.toDataURL().split(',')[1];
}

async function main() {
  const browser = await chromium.launch({executablePath: process.env.VT_CHROME});
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    // Inline scripts on a blank page leave document.currentScript.src empty.
    for (const name of ['fairy2', 'neutralart', 'pxbeasts']) {
      const source = fs.readFileSync(path.join(root, 'js/world', name + '.js'), 'utf8');
      await page.addScriptTag({ content: source });
    }
    assert.deepEqual(errors, []);
    for (const age of ['adult', 'young']) {
      const file = path.join(root, 'assets/fantasy/dragon-20-' + age + '.png');
      const data = PNG.sync.read(Buffer.from(await page.evaluate(bake, age === 'adult'), 'base64'));
      if (process.argv.includes('--check')) {
        const saved = PNG.sync.read(fs.readFileSync(file));
        assert.equal(saved.width, data.width);
        assert.equal(saved.height, data.height);
        assert.ok(saved.data.equals(data.data), 'Rebuild ' + file);
      } else {
        fs.writeFileSync(file, PNG.sync.write(data, { deflateLevel: 9, deflateStrategy: 0 }));
      }
      console.log(path.basename(file), data.width, data.height, fs.statSync(file).size, 'bytes');
    }
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
}
main().catch(e => { console.error(e); process.exitCode = 1; });
