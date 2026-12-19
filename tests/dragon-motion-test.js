'use strict';
// node tests/dragon-motion-test.js
// Intercept only raster creation and the final paint in a private simulation.
// Pixel and silhouette checks live in tools/bake-dragons.cjs --check.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const sim = require('./lib/sim').newSim(9);

function probe() {
  const calls = [];
  const c = { fillRect() {}, save() {}, restore() {}, scale() {}, translate(x,y) { this.x = x; this.y = y; } };
  const loads = [];
  drawLoad = (ctx, type) => loads.push([ctx.x, ctx.y, type]);
  fyShadow = () => {};
  fzDragonSprite = (mode, frame) => ['adult', mode, frame];
  pxbBaby = (sp, mode, frame) => [sp, mode, frame];
  pxbBlit = (_, sprite, x, y, face = 1, opacity = 1, scale = 1) => calls.push({sprite, x, y, face, opacity, scale});
  const tests = [
    ['nest', 0, 'sleep', 2],
    ['talk', 0, 'idle', 1.5],
    ['back', 17, 'fly', 2 / 9],
    ['fire', 17, 'flyatk', 0.5]
  ];
  for (const kind of ['adult', 'baby', 'pet']) {
    const pet = kind === 'pet', adult = kind === 'adult';
    for (const [st, z, mode, period] of tests) {
      if (pet && (mode === 'sleep' || mode === 'flyatk')) continue;
      const duration = adult && mode === 'fly' ? 0.25 : period;
      for (const face of [-1, 1]) for (let i = 0; i < 40; i++) {
        const d = { x: 5.5, y: 7.5, stage: +adult, sp: 'ice', st, z, face,
          ph: (i + 0.25) * duration / 20, fire: st === 'fire' ? [1,2,{}] : null, lv: 5, sick: pet, loot: i < 20 ? 2 : 0 };
        const before = JSON.stringify(d), queue = [];
        if (pet) dpDraw(queue, c, {dp:{pets:[d]}}, 0, 0, 10, 10);
        else dragonDraw(queue, c, {dr:d}, 0, 0, 10, 10);
        const start = calls.length, count = loads.length;
        queue.forEach(([,draw]) => draw());
        const a = calls[start], tag = [kind, mode, face, i].join('/');
        if (calls.length !== start + 1 || JSON.stringify(d) !== before) throw Error('Draw mutated state or count ' + tag);
        const [who, action, frame] = a.sprite;
        if (who !== (adult ? 'adult' : d.sp) || mode !== action || frame !== i % 20) throw Error('Pose ' + tag);
        if (a.x !== d.x * TILE || a.y !== d.y * TILE + 4 - z || a.face !== (mode === 'sleep' ? 1 : face)) throw Error('Anchor ' + tag);
        if (a.opacity !== (pet ? 0.75 : 1) || Math.abs(a.scale - (pet ? 0.95 : 1)) > 1e-8) throw Error('Scale ' + tag);
        const carrying = !pet && d.loot && z > 1;
        if (loads.length !== count + (carrying ? 1 : 0)) throw Error('Cargo count ' + tag);
        if (carrying) {
          const [cx, cy, type] = loads[count];
          const gripHeight = (adult ? 14 : 22) / 3 + Math.sin(i * Math.PI / 10) * 2 / 3;
          if (type !== 'gold' || cx !== a.x + face * (adult ? 9 : 6) || Math.abs(a.y - cy - gripHeight) > 0.36) throw Error('Cargo grip ' + tag);
        }
      }
    }
  }
  return calls.length;
}

for (const [kind,w,h] of [['adult',1856,1440], ['young',960,880]]) {
  const png = fs.readFileSync(path.join(__dirname, '../assets/fantasy/dragon-20-' + kind + '.png'));
  assert.equal(png.readUInt32BE(16), w);
  assert.equal(png.readUInt32BE(20), h);
}
assert.equal(sim.h.run('(' + probe.toString() + ')()'), 800);
assert.deepEqual(sim.errors, []);
console.log('Dragon render routing, two full periods, anchors and mirror: OK');
process.exit(0);
