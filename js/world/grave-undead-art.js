'use strict';
// Each file is a complete native animation row, with two image pixels per world pixel.
const GraveUndeadArt = (() => {
  const count = 20;
  const script = typeof URL === 'function' && typeof document !== 'undefined' && document.currentScript?.src;
  const manifest = script && new URL('../../assets/fantasy/grave-undead/rows.json', script);
  const rows = new Map();
  const ready = manifest && typeof fetch === 'function' ? fetch(manifest)
    .then(response => response.ok ? response.json() : [])
    .then(names => {
      for (const name of names) rows.set(name, null);
    }).catch(() => {}) : Promise.resolve();

  function load(key, width, height) {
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
    return load('skel'+look+'-'+view+'-'+pose, 2*SKA.W, 2*SKA.H);
  }
  function reaper(horns, rag, pose) {
    if (!rows.size) return null;
    return load('reaper-R2-h'+horns+'-'+rag+'-'+pose,162,206);
  }

  function reaperLook(horns, phase) {
    // Use the ghost's fixed phase seed to vary hornless outfits.
    return horns !== 1 && phase >= 6 ? 3 : horns;
  }
  const once = progress => Math.max(0,Math.min(count-1,Math.floor(progress*count)));
  const loop = progress => ((Math.floor(progress*count)%count)+count)%count;
  function skeletonFrame(s,pose,legacy) {
    if(pose==='grab')return Math.round(legacy*(count-1)/12);
    if(pose==='die')return once(s.t/SKA.DIE_DUR);
    if(pose==='hit')return once((Game.time-s.hitT)/SKA.HIT_DUR);
    if(pose==='atk')return s.scared>0&&!(s.atk>0)?7:once((Game.time-s.atk)/SKA.ATK_DUR);
    return loop((pose==='walk'?s.phase*1.4:Game.time*2+s.phase)/(2*Math.PI));
  }
  function reaperFrame(g,pose,time) {
    if(pose==='die')return once(1-g.alpha/(g.da||1));
    if(pose==='hurt')return once((time-g.hurtT)/GPX_HURT_DUR);
    if(pose==='atk')return once(g.atkT/GHOST_ATK_DUR);
    return loop((time*10+g.ph*1.27)/12);
  }
  function draw(c,image,frame,x,y,width,height) {
    const index = Math.max(0,Math.min(count-1,frame));
    c.drawImage(image,index*width*2,0,width*2,height*2,x,y,width,height);
  }
  return {ready,skeleton,reaper,reaperLook,skeletonFrame,reaperFrame,draw,count};
})();
