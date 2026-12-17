'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const core = process.env.OG_PLAYWRIGHT || path.join(__dirname, 'browsers/node_modules/playwright-core');
const {PNG} = require(path.join(path.resolve(core), 'lib/utilsBundle.js'));

const root = path.resolve(__dirname, '..');
const moduleFile = path.join(root, 'js/fantasy-published-art.js');
const original = fs.readFileSync(moduleFile, 'utf8');
const source = original.replaceAll('\r\n', '\n');
const table = /const FPA_PNG_METADATA = \{\n[\s\S]*?\n?\};/;
const names = /const FPA_PUBLISHED_TYPES = (\[[\s\S]*?\]);/.exec(source)[1];

function section(start, end) {
  const first = source.indexOf(start), last = source.indexOf(end, first + start.length);
  assert(first >= 0 && last > first, start);
  return source.slice(first, last);
}
const geometry = vm.runInNewContext(section('function fpaBounds(', 'function fpaOpenImage(') +
  section('function faSliceFrames(', 'const faNativePersonSprite') + '({fpaBounds,faSliceFrames});');

const namesList = vm.runInNewContext(names);
const rows = [];
let frameCount = 0;
for (const type of namesList) {
  const bytes = fs.readFileSync(path.join(root, 'assets/fantasy', type + '-v1.png'));
  const {width, height, data} = PNG.sync.read(bytes);
  const dwarf = type.startsWith('gnome-');
  if (dwarf) for (let i = 3; i < data.length; i += 4) data[i] = data[i] >= 220 ? 255 : 0;
  const meta = {
    sha: createHash('sha256').update(bytes).digest('base64'),
    size: [width,height],
    bounds: geometry.fpaBounds({width,height}, data),
  };
  if (dwarf || type === 'bonfire-flames') {
    const small = type === 'gnome-child' || type === 'bonfire-flames';
    geometry.faSliceFrames(meta, data, width, height, small ? 4 : 8, small ? 2 : 3);
    frameCount += meta.frames.length;
  }
  rows.push('  ' + JSON.stringify(type) + ': ' + JSON.stringify(meta) + ',');
}
const generated = 'const FPA_PNG_METADATA = {\n' + rows.join('\n') + '\n};';
const updated = source.replace(table, generated);
assert(source.match(table), 'Cannot find metadata table');
if (process.argv.includes('--write')) {
  fs.writeFileSync(moduleFile, original.includes('\r\n') ? updated.replaceAll('\n', '\r\n') : updated);
} else {
  assert.equal(updated === source, true, 'PNG or geometry changed. Rebuild using --write.');
}
console.log(namesList.length + ' published PNG bounds, ' + frameCount + ' atlas frames.');
