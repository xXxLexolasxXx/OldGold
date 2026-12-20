'use strict';
// node tests/visual/forest-resources-qa.cjs
// Exercise the real world renderer, without writing any files or player saves.
const path = require('node:path');
const fs = require('node:fs');
const { chromium, devices } = require(process.env.PW_CORE || path.resolve(__dirname, '../../tools/browsers/node_modules/playwright-core'));
const root = path.resolve(__dirname, '../..');

async function exercise() {
  const check = (v, msg) => { if (!v) throw Error(msg); };
  const art = window.FantasyTreesPolish;
  check(art && art.kinds.join() === 'oak,oak,oak,birch,pine,fir,pine', 'Changed resource slots');
  // Building ordinary trees should start loading the articulated parts
  // before the first awake actor can be drawn. Do not warm it manually.
  art.sprite(0);
  const started = performance.now();
  while (!performance.getEntriesByType('resource').some(r=>r.name.endsWith('/arm-parts.png'))) {
    check(performance.now()-started < 10000, 'Arms did not load with forest');
    await new Promise(resolve=>setTimeout(resolve,25));
  }
  await Promise.all([LandElementalArt.prepare(), FantasyForestRosterV4.readyPromise]);
  check(!LandElementalArt.errors.length, 'Arm sheet failed to decode');
  Game.paused = true;
  Game.time = 24;
  R.smooth = false;
  const slots = ENT_KIND.map((kind, n) => {
    let i = 0;
    while (i < MAP_W * MAP_H && hash(i) % ENT_KIND.length !== n) i++;
    check(i < MAP_W * MAP_H, 'No tile for ' + n);
    return { i, x: i % MAP_W, y: Math.floor(i / MAP_W), n };
  });
  // Use matching surfaces so the first readback cannot switch the other draw
  // to a different antialiasing path along the translucent shadow.
  const surface = () => mkCanvas(128, 184).getContext('2d', {willReadFrequently:true});
  const resource = surface(), actor = surface();
  function compare({ i, x, y, n }, label) {
    const o = { t:'tree', g:1 };
    const e = newEnt({x:x + .5, y:y + .5, i, o});
    const { bx, by } = entBase(e);
    const tree = art.sprite(n);
    check(tree.width === 128 && tree.height === 184 && tree === art.sprite(n), 'Atlas ' + label);
    for (const g of [resource, actor]) {
      g.setTransform(2, 0, 0, 2, 64 - bx * 2, 176 - by * 2);
      g.clearRect(bx - 32, by - 88, 64, 92);
    }
    drawTree(resource, x, y, o, i);
    o.awake = true;
    drawEnt(actor, e);
    const day = resource.getImageData(0, 0, 128, 184).data;
    const sleep = actor.getImageData(0, 0, 128, 184).data;
    for (let j = 0; j < day.length; j++) {
      if (day[j] !== sleep[j]) throw Error('Disguise changed at ' + [label, n, j >> 2]);
    }
    const p = treeEyePos(e), radius = art.eyes(i)[2] * 8;
    const at = (p.y - by + 88) * 2 * 128 + (p.x - bx + 32) * 2;
    for (let v = -2; v < 2; v++) for (let u = -radius; u < radius; u++) {
      check(day[(at + v * 128 + u) * 4 + 3] === 255, 'Eye outside trunk ' + [label, n]);
    }
    check(day.some((a, j) => (j & 3) === 3 && a === 255), 'Invisible tree ' + label);
    return tree;
  }
  let pairs = 0;
  const modes = [['base',0,0,0], ['au1',1,2,0], ['au2',1,6,0], ['win',2,0,1]];
  for (const biome of [null, 'meadow', 'forest', 'mountain', 'steppe', 'swamp', 'winter', 'coast']) {
    MapOpt.biome = biome;
    biomeSpritesApply();
    let first, cargo;
    for (const [mode, fixed, off, snow] of modes) {
      Object.assign(SEA(), {fixed, off, len:8, snow});
      seaApplySprites();
      check(SEAV.mode === mode, 'Unexpected season ' + SEAV.mode);
      const frames = slots.map(s => compare(s, art.variant));
      pairs += frames.length;
      const carried = FantasyForestRosterV4.frame('enderman', 'i0', 'E', 1).cv;
      if (mode === 'base') { first = frames[0]; cargo = carried; }
      if (mode === 'win') {
        check(first !== frames[0] && cargo !== carried, 'Wrong season on carried tree');
        check(Object.keys(art.cache).length === 4, 'Unbounded seasonal cache');
      }
    }
  }
  return {pairs, slots:slots.length, seasons:modes.length};
}

async function inForestBrowser(run) {
  const executablePath = process.env.VT_CHROME || (process.platform === 'win32' ?
    'C:/Program Files/Google/Chrome/Application/chrome.exe' : undefined);
  const browser = await chromium.launch({executablePath, args:['--disable-background-networking']});
  try {
    for (const mobile of [false,true]) {
      const ctx = await browser.newContext({...(mobile ? devices['Pixel 7'] : {}), offline:true, serviceWorkers:'block'});
      try {
        await ctx.route('**/*', route => {
          const u = new URL(route.request().url());
          const f = path.resolve(root, '.' + decodeURIComponent(u.pathname));
          if (u.origin !== 'https://oldgold.invalid' || !f.startsWith(root + path.sep) ||
              !fs.existsSync(f) || !fs.statSync(f).isFile()) return route.abort();
          return route.fulfill({path:f});
        });
        const page = await ctx.newPage(), errors = [];
        await page.addInitScript(()=>performance.setResourceTimingBufferSize(4000));
        page.on('pageerror', e => errors.push(e.message));
        await page.goto('https://oldgold.invalid/index.html', {waitUntil:'domcontentloaded'});
        await page.waitForFunction(() => typeof Game !== 'undefined' && Game.hero &&
          Game.buildings.length && document.querySelector('#start-menu')?.dataset.ready);
        const stats = await page.evaluate(run);
        if (errors.length) throw Error(errors.join('\n'));
        console.log(mobile ? 'Mobile' : 'Desktop', stats);
      } finally { await ctx.close(); }
    }
  } finally { await browser.close(); }
}

module.exports = inForestBrowser;
if (require.main === module) {
  inForestBrowser(exercise).catch(e => { console.error(e); process.exitCode = 1; });
}
