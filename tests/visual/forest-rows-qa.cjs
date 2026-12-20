'use strict';
// node tests/visual/forest-rows-qa.cjs
// Only the isolated browser world is changed. No game files or saves.
const inForestBrowser = require('./forest-resources-qa.cjs');

function exerciseRows() {
  const check = (v, msg) => { if (!v) throw Error(msg); };
  Game.paused = true;
  Game.stress = true;
  const y = 12, cols = 32, x = 7, stone = idx(x,y), tree = idx(x+3,y);
  const c = R.ctx;
  R.cam.z = .5 / screenDPR();
  R.cam.x = 0;
  R.cam.y = y*TILE-80;
  R.noFarCache = false;
  R.smooth = true;
  check(devScale()===.5, 'Expected overview');
  for (let j=0; j<cols; j++) World.obj[idx(j,y)] = null;
  World.obj[stone] = {t:'stone',n:5};
  World.obj[tree] = {t:'tree',g:1};
  const key = rockArtKey(World.obj[stone],stone), queued = 'rock:'+key;
  delete ROCK_SPR[key];
  SPR_QUEUE.clear();
  rowcFree();
  const oldPaint = rowcPaint;
  let paints = 0;
  rowcPaint = function(...args) { paints++; return oldPaint(...args); };
  const push = () => {
    const list = [];
    R.inFrame = true;
    try {
      check(rowcPush(list,c,0,y,cols-1,y),'No forest row');
      check(list.length===1,'Missing or duplicate row');
      return ROWC.map.get(rowcKey(y,0,.5));
    } finally { R.inFrame = false; }
  };
  const pixels = e => new Uint32Array(e.cv.getContext('2d').getImageData(0,0,e.cv.width,e.cv.height).data.buffer);
  try {
    let entry = push();
    check(entry.waiting?.includes(key) && SPR_QUEUE.has(queued),'Not waiting for the stone');
    const before = pixels(entry);
    check(before.some(p=>p!==0),'Tree disappeared while waiting');
    for(let n=0;n<40;n++) push();
    check(paints===1,'Repainted while still waiting');
    // Simulate eviction, then a growth change before the rock arrives.
    SPR_QUEUE.delete(queued);
    push();
    check(paints===2 && SPR_QUEUE.has(queued),'Eviction did not requeue');
    World.obj[tree].g = .4;
    push();
    check(paints===3 && pixels(entry).some((p,i)=>p!==before[i]),'Ignored growth');
    World.obj[tree].g = 1;
    push();
    check(paints===4,'Grown tree not restored');
    // A real queue delivery must wake the row and include the actual stone.
    spriteQueueBuild(queued,SPR_QUEUE.get(queued));
    check(rockArtReady(World.obj[stone],stone),'Actual sprite missing');
    entry = push();
    const ready = pixels(entry);
    // A reused surface and a new one can antialias the tree's ellipse
    // differently. Check the entire stone footprint, clear of the tree.
    const limit = Math.floor((ROWC_PAD + (x+2)*TILE) * .5), stride = entry.cv.width;
    const changed = ready.reduce((n,p,i)=>n+(i%stride<limit && p!==before[i]),0);
    check(!entry.waiting && paints===5 && changed>25,'Rock never reached the canvas');
    push();
    check(paints===5,'Settled row rebuilt');
    rowcFree();
    const fresh = pixels(push());
    check(fresh.every((p,i)=>p===ready[i]),'Fresh and deferred rows differ');
    World.obj[stone].awake = true;
    check(pixels(push()).every((p,i)=>i%stride>=limit || p===before[i]),'Awakened rock left a second copy');
    rowcFree();
    check(pixels(push()).every((p,i)=>p===before[i]),'Awakened rock changed the fresh row');
    // Saturate the same queue with synthetic requests. The gesture is
    // protected. Afterwards, one callback must execute exactly one job.
    const schedule = scheduleSpriteQueueIdle, oldPending = R.zoomPending;
    const served = [];
    try {
      scheduleSpriteQueueIdle = () => {};
      for (const id of ['actor1','actor2','actor3','rock:S3','rock:L4']) {
        SPR_QUEUE.set(id,()=>{served.push(id);});
      }
      R.zoomPending = performance.now()+1000;
      spriteQueueIdle();
      check(!served.length,'Scheduled work during zoom');
      R.zoomPending = 0;
      for(let i=1;i<=5;i++){
        spriteQueueIdle();
        check(served.length===i,'Budget per idle slot changed');
      }
      check(served.filter(id=>id.startsWith('actor')).join() === 'actor1,actor2,actor3','Actor order changed');
      check(served.indexOf('rock:S3')<=1 && served.indexOf('rock:L4')<=3,'Scenery starved');
    } finally { R.zoomPending = oldPending; scheduleSpriteQueueIdle = schedule; }
    return {waitingFrames:40, paints, changed, served};
  } finally { rowcPaint = oldPaint; rowcFree(); }
}

inForestBrowser(exerciseRows).catch(e=>{console.error(e);process.exitCode=1;});
