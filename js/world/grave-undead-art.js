'use strict';
// Each file is a complete native animation row, with two image pixels per world pixel.
const GraveUndeadArt = (() => {
  const script = typeof document !== 'undefined' && document.currentScript?.src;
  const manifest = script && new URL('../../assets/fantasy/grave-undead/rows.json', script);
  const rows = new Map();
  const ready = manifest && typeof fetch === 'function' ? fetch(manifest)
    .then(response => response.ok ? response.json() : [])
    .then(names => {
      for (const name of names) rows.set(name, null);
    }).catch(() => {}) : Promise.resolve();

  function load(key, width, height, count) {
    if (!rows.has(key)) return null;
    let entry = rows.get(key);
    if (!entry) {
      const image = new Image();
      entry = {image, ready:false};
      rows.set(key,entry);
      image.src = new URL(key+'.png',manifest).href;
      image.decode().then(() => {
        entry.ready = image.naturalWidth === width*count && image.naturalHeight === height;
      }).catch(() => {});
    }
    return entry.ready ? entry.image : null;
  }

  function skeleton(look, view, pose) {
    if (!rows.size) return null;
    return load('skel'+look+'-'+view+'-'+pose, 2*SKA.W, 2*SKA.H, SKA.FR[pose]);
  }
  function reaper(horns, rag, pose) {
    if (!rows.size) return null;
    return load('reaper-R2-h'+horns+'-'+rag+'-'+pose,162,206,RPX_N[pose]);
  }
  function draw(c,image,frame,count,x,y,width,height) {
    const index = Math.max(0,Math.min(count-1,frame));
    c.drawImage(image,index*width*2,0,width*2,height*2,x,y,width,height);
  }
  return {ready,skeleton,reaper,draw};
})();
