'use strict';
// node tests/visual/water-window-qa.cjs
// Fill shores after both camera windows are live, panning once before the
// queue drains. Check each shore against a full redraw and all other tiles
// against the same phase before the fill (no re-sampling translucent crests).
const inForestBrowser = require('./forest-resources-qa.cjs');

function shoreWindows() {
  const check = (v, msg) => { if (!v) throw Error(msg); };
  if (StartMenu.open) smClose();
  setupStart(712121, {biome:'coast', size:'small'});
  const O = oceanPrep(true);
  check(O.hasSea && O.kind[idx(45,16)] === OC_RIVER, 'Missing reference shore');
  Game.paused = true;
  Fps.eco = true;
  R.noFarCache = false;
  R.zoomPending = 0;
  ocCacheFree();
  O.shore.clear();
  OC_SHORE_PENDING.clear();
  const c = mkCanvas(32,32).getContext('2d');
  const schedule = scheduleOcWarmShore;
  try {
    // Drive the real idle handler synchronously, one key at a time.
    scheduleOcWarmShore = () => {};
    function paint(z, bounds, phases) {
      R.cam.z = z;
      for (let n = 0; n < phases; n++) {
        Game.time = 10 + n*.4;
        oceanDraw(c, ...bounds);
      }
    }
    paint(1, [9,40,29,60], 2);
    paint(.5 / screenDPR(), [0,5,45,63], 4);
    paint(1, [37,8,52,24], 2);
    const windows = [O.cache, O.overviewCache];
    check(windows.every(w => w?.pending.size), 'Both windows should have gaps');
    check(windows[0].scale === 1 && windows[1].scale === .5, 'Missing reduced window');
    const slots = windows.map(w => w.f.join());
    const data = cv => new Uint32Array(cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data.buffer);
    // Reading the live canvas here can switch Chrome to a different
    // rasterizer midway through the fill. Snapshot it like the game does.
    const before = windows.map(w => w.cv.map(cv => {
      const copy = mkCanvas(cv.width,cv.height);
      copy.getContext('2d').drawImage(cv,0,0);
      return data(copy);
    }));
    const backlog = OC_SHORE_PENDING.size;
    while (OC_SHORE_PENDING.size) {
      const n = OC_SHORE_PENDING.size;
      ocWarmShore({didTimeout:true});
      check(OC_SHORE_PENDING.size === n-1, 'Expected exactly one completed mask');
    }
    let frames = 0, pixels = 0, shore = 0, filled = 0;
    for (const [j, w] of windows.entries()) {
      check(w.f.join() === slots[j] && !w.pending.size, 'Invalidated live wave phases');
      const [x0,y0,x1,y1] = w.key.split(',').map(Number);
      for (const [slot,f] of w.f.entries()) {
        check(f >= 0, 'Missing phase');
        const cv = w.cv[slot], ref = mkCanvas(cv.width,cv.height).getContext('2d');
        ref.setTransform(w.scale,0,0,w.scale,0,0);
        ref.imageSmoothingEnabled = w.scale < 1;
        ocPaintTiles(ref,O,f,x0,y0,x1,y1,x0*TILE,y0*TILE);
        const a = data(cv), b = data(ref.canvas), old = before[j][slot];
        const block = TILE * w.scale;
        for (let i=0; i<a.length; i++) {
          const x = x0 + Math.floor((i % cv.width) / block);
          const y = y0 + Math.floor(i / (cv.width * block));
          const bank = O.m9[idx(x,y)];
          if (bank) shore++;
          if (a[i] !== old[i]) filled++;
          if (a[i] !== (bank ? b[i] : old[i])) {
            throw Error('Water mismatch in window '+j+', phase '+f+', tile '+x+','+y);
          }
        }
        frames++;
        pixels += a.length;
      }
    }
    check(frames === 6 && filled > 10000 && !OC_SHORE_PENDING.size, 'Incomplete result');
    return {backlog, frames, pixels, shore, filled};
  } finally { scheduleOcWarmShore = schedule; }
}
inForestBrowser(shoreWindows).catch(e => { console.error(e); process.exitCode = 1; });
