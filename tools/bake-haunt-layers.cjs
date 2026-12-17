'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const {gzipSync, gunzipSync} = require('node:zlib');

const root = path.resolve(__dirname, '..');
const core = process.env.OG_PLAYWRIGHT || path.join(__dirname, 'browsers/node_modules/playwright-core');
const {PNG} = require(path.join(path.resolve(core), 'lib/utilsBundle.js'));
const sourceAssets = path.resolve(process.env.OG_HAUNT_PNG || path.join(root, 'assets/fantasy'));
const output = path.join(root, 'assets/fantasy/haunt-layers-v1.bin.gz');
const modulePath = path.join(root, 'js/fantasy-published-haunts.js');
const moduleText = fs.readFileSync(modulePath, 'utf8');
const source = moduleText.replaceAll('\r\n', '\n');
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const dirs = ['S', 'SE', 'E', 'NE', 'N'];
const digestField = /const layerBankSHA='([a-f0-9]{64})'/;

function part(start, end) {
  const first = source.indexOf(start);
  const last = source.indexOf(end, first + start.length);
  assert(first >= 0 && last > first, 'Missing runtime compiler section ' + start);
  return source.slice(first, last);
}

// The production compiler uses only 1:1 draws, rectangular reads, and full-layer writes.
function canvas(width, height) {
  const cv = {width, height};
  cv.getContext = () => ({
    drawImage(im, x, y) {
      assert(x === 0 && y === 0 && im.width === width && im.height === height);
      cv.data = im.data;
    },
    getImageData(x, y, w, h) {
      const data = new Uint8ClampedArray(w * h * 4);
      for (let j = 0; j < h; j++) {
        const from = ((y + j) * width + x) * 4;
        data.set(cv.data.subarray(from, from + w * 4), j * w * 4);
      }
      return {data};
    },
    createImageData(w, h) { return {width: w, height: h, data: new Uint8ClampedArray(w * h * 4)}; },
    putImageData(im, x, y) {
      assert(x === 0 && y === 0 && im.width === width && im.height === height);
      cv.data = im.data;
    }
  });
  return cv;
}

const compiler = part(' const sizes=', ' class PixelCache') + part(' const specs=', ' function pose(') +
  part(' // Atlas subjects', ' function clear()') + part(' function buildHeads(im)', ' const loadImage=');
const api = new Function('canvas', compiler + '\nreturn {assets,buildParts,buildHeads};')(canvas);
const inputs = {};
// Drawing a PNG on the readable sRGB source Canvas premultiplies into 8-bit storage.
// getImageData then unpremultiplies float32 channels and rounds them to even bytes.
// Straight PNG samples on translucent edges can otherwise select a different palette color.
const canvasBytes = new Uint8ClampedArray(256 * 256);
const float = Math.fround, unit = float(1 / 255);
for (let alpha = 220; alpha < 255; alpha++) {
  const inverse = float(1 / float(alpha * unit));
  for (let channel = 0; channel < 256; channel++) {
    const stored = Math.round(channel * alpha / 255);
    canvasBytes[alpha * 256 + channel] = float(float(float(stored * unit) * inverse) * 255);
  }
}
function load(url) {
  const name = path.basename(url), bytes = fs.readFileSync(path.join(sourceAssets, name));
  inputs[name] = sha(bytes);
  const image = PNG.sync.read(bytes), pixels = image.data;
  for (let i = 0; i < pixels.length; i += 4) {
    const alpha = pixels[i + 3];
    if (alpha < 220 || alpha === 255) continue;
    for (let c = i; c < i + 3; c++) pixels[c] = canvasBytes[alpha * 256 + pixels[c]];
  }
  return image;
}
api.buildParts(load(api.assets.source));
api.buildHeads(load(api.assets.headSource));
for (const view of dirs.slice(1)) api.buildParts(load(api.assets.viewSources[view]), view);

const rows = {}, layers = [];
for (const view of [...dirs, 'heads']) {
  const group = view === 'heads' ? api.assets.heads : api.assets.views[view];
  if (view !== 'heads') rows[view] = group.rus.map(cv => cv.hauntRows);
  for (const pair of Object.values(group)) for (const cv of pair) {
    assert.equal(cv.data.length, cv.width * cv.height * 4);
    layers.push(Buffer.from(cv.data));
  }
}
assert.equal(layers.length, 72);
const meta = Buffer.from(JSON.stringify({inputs, compilerSHA: sha(compiler), palettes: api.assets.palettes, rows}));
const header = Buffer.alloc(8);
header.write('HNT1'); header.writeUInt32LE(meta.length, 4);
const payload = Buffer.concat([header, meta, ...layers]);
const digest = sha(payload);
const field = moduleText.match(digestField);
assert(field, 'Missing runtime bank checksum');
if (process.argv[2] === '--write') {
  fs.writeFileSync(output, gzipSync(payload, {level: 9}));
  if (field[1] !== digest) fs.writeFileSync(modulePath, moduleText.replace(digestField, "const layerBankSHA='" + digest + "'"));
} else if (process.argv[2] === '--check') {
  assert.equal(sha(gunzipSync(fs.readFileSync(output))), digest, 'Baked bank is stale relative to PNGs or compiler');
  assert.equal(field[1], digest, 'Runtime bank checksum is stale');
} else {
  throw Error('Usage: node tools/bake-haunt-layers.cjs --write or --check');
}
console.log(JSON.stringify({layers: layers.length, raw: payload.length, compressed: fs.statSync(output).size, sha256: digest}));
