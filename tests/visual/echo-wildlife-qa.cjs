'use strict';
// node tests/visual/echo-wildlife-qa.cjs
// Test through the same selectors and draws as the world. Exclude the water ripple,
// position, shadow and carried food. No screenshots or saves are written.
const path = require('node:path');
const fs = require('node:fs');
const { chromium, devices } = require(process.env.PW_CORE || path.resolve(__dirname, '../../tools/browsers/node_modules/playwright-core'));
const root = path.resolve(__dirname, '../..');

function exercise() {
  const count = 20;
  const requireThat = (ok, message) => { if (!ok) throw Error(message); };
  const host = mkCanvas(192, 192).getContext('2d');
  host.translate(80, 90);
  let frame;
  const paint = host.drawImage.bind(host);
  host.drawImage = (source, ...args) => {
    frame = source;
    paint(source, ...args);
  };
  function sample(name, sprite) {
    requireThat(sprite && sprite.fine === 2, name + ' missing or wrong pixel grid');
    const { width: w, height: h } = sprite;
    const rgba = sprite.getContext('2d').getImageData(0, 0, w, h).data;
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let i = 3; i < rgba.length; i += 4) {
      if (!rgba[i]) continue;
      const x = (i >> 2) % w, y = Math.floor((i >> 2) / w);
      x0 = Math.min(x0, x); x1 = Math.max(x1, x);
      y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
    requireThat(x1 >= 0 && x0 && y0 && x1 < w - 1 && y1 < h - 1, name + ' blank or clipped');
    let shape = '';
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) shape += String.fromCharCode(rgba[(y*w+x)*4+3]);
      shape += '|';
    }
    return shape;
  }
  const clock = Game.time;
  let rows = 0;
  function verify(name, draw) {
    const originals = [];
    for (const face of [1,-1]) {
      const masks = new Set();
      for (let f = 0; f < count; f++) {
        frame = null;
        draw((f + .1) / count, face);
        const mask = sample(name + ' ' + f, frame);
        if (face === 1) originals.push(mask);
        else requireThat(originals[f] === mask, name + ' changed its source when facing left');
        masks.add(mask);
      }
      requireThat(masks.size === count, name + ' only ' + masks.size + ' distinct silhouettes');
    }
    rows++;
  }
  const animals = [
    ['squirrel', drawSquirrel, .25, {}], ['squirrel/snack', drawSquirrel, 2, {moving:false}],
    ['mouse', drawMouse, 2, {carry:true}], ['mouse/idle', drawMouse, 2, {moving:false}],
    ['woodpecker', drawPecker, 2/7, {}], ['hedgehog', drawHedgehog, 2, {}],
    ['hedgehog/idle', drawHedgehog, 2, {moving:false}], ['hedgehog/ball', drawHedgehog, 2, {ball:1}],
    ['otter/swim', wlDraw, 1.5, {sw:true}], ['otter/run', wlDraw, 12/18, {}],
    ['otter/idle', wlDraw, 3, {mv:false}], ['otter/react', wlDraw, .72, {st:'react'}],
  ];
  try {
    for (const [name, draw, seconds, props] of animals) {
      verify(name, (p, face) => {
        Game.time = seconds*p;
        draw(host, {x:0, y:0, face, moving:true, ph:Game.time, state:'peck', tree:[0,0],
          k:'otter', mv:true, st:'roam', id:0, life:0, rt:Game.time, ...props});
      });
    }
    const roles = new Set([...Object.keys(UNIT_TYPES).filter(k=>!UNIT_TYPES[k].animal&&k!=='hero'),...Object.keys(GCLS)]);
    for (const profession of roles) {
      for (const action of ['hov','in','hurt','atk','out']) {
        verify(profession + '/' + action, (p,face) => {
          Game.time = action === 'hov' ? p*1.2 : 8;
          const g = {profession,face,ph:0,risenAt:-1,alpha:1};
          if (action === 'in') g.risenAt = Game.time - p*.9;
          if (action === 'hurt') g.hurtT = Game.time - p*.3;
          if (action === 'atk') g.atkT = p*GHOST_ATK_DUR;
          if (action === 'out') Object.assign(g,{mode:'leave',alpha:1-p});
          frame = fallenNightSprite(g, Game.time, !!g.atkT, false);
          requireThat((frame?.approvedEcho || frame?.echoVariant) === 'g'+profession, 'Wrong echo for ' + profession);
          requireThat(frame === FantasyEchoPolish.residentSprite(profession,action,Math.floor(count*p)),
            profession + ' lost its ' + action + ' phase');
        });
      }
    }
    return {rows, count, directions:2};
  } finally { Game.time = clock; }
}

async function main() {
  const executablePath = process.env.VT_CHROME || (process.platform === 'win32' ?
    'C:/Program Files/Google/Chrome/Application/chrome.exe' : undefined);
  const browser = await chromium.launch({executablePath});
  try {
    for (const mobile of [false,true]) {
      const ctx = await browser.newContext({...(mobile ? devices['Pixel 7'] : {}), serviceWorkers:'block'});
      try {
        await ctx.route('**/*', route => {
          const u = new URL(route.request().url());
          const f = path.resolve(root, '.' + decodeURIComponent(u.pathname));
          if (u.origin !== 'https://oldgold.invalid' || !f.startsWith(root + path.sep) ||
              !fs.existsSync(f) || !fs.statSync(f).isFile()) return route.abort();
          return route.fulfill({path:f});
        });
        const page = await ctx.newPage(), errors = [];
        page.on('pageerror', e => errors.push(e.message));
        await page.goto('https://oldgold.invalid/index.html', {waitUntil:'domcontentloaded'});
        await page.waitForFunction(() => typeof Game !== 'undefined' && Game.hero &&
          Game.buildings.length && document.querySelector('#start-menu')?.dataset.ready);
        const stats = await page.evaluate(exercise);
        if (errors.length) throw Error(errors.join('\n'));
        console.log(mobile ? 'Mobile' : 'Desktop', stats);
      } finally { await ctx.close(); }
    }
  } finally { await browser.close(); }
}

main().catch(e => { console.error(e); process.exitCode = 1; });
