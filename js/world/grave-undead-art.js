'use strict';
// Each file is a complete native animation row, with two image pixels per world pixel.
const GraveUndeadArt = (() => {
  const count = 20;
  const script = typeof URL === 'function' && typeof document !== 'undefined' && document.currentScript?.src;
  const manifest = script && new URL('../../assets/fantasy/grave-undead/rows.json', script);
  const rows = new Map();
  const attackLooks = new WeakMap();
  const idleBobX = [0,0,-1,-1,-2,-3,-4,-5,-6,-6,-6,-6,-5,-4,-3,-2,-1,-1,0,0];
  const idleBobY = [0,1,2,3,4,4,4,3,2,1,-1,-2,-3,-4,-4,-4,-3,-2,-1,0];
  // The authored grab row assigns each cell to its nearest original
  // contact pose. The hold and victim anchor must use that same group.
  const grabCells = Array.from({length:13},()=>[]);
  for(let i=0;i<count;i++) grabCells[Math.round(i*12/(count-1))].push(i);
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

  function reaperPresentation(g, look, rag, pose, time) {
    const key='reaper-R2-h'+look+'-'+rag;
    const frame=reaperFrame(g,pose,time);
    const matched=load(key+'-atk2',162,206);
    if(pose!=='atk'){
      if(!(g.atkT>0)) attackLooks.delete(g);
      return {sheet:reaper(look,rag,pose),frame,x:0,y:0};
    }

    // Keep the first available presentation for a swing. A cold download
    // must not change the sprite geometry halfway across the weapon arc.
    let active=attackLooks.get(g);
    if(!active||active.key!==key||g.atkT<active.elapsed||time-active.time>=GHOST_ATK_DUR){
      active={key,sheet:matched||reaper(look,rag,pose),matched:!!matched,elapsed:0,time};
      attackLooks.set(g,active);
    }
    active.elapsed=g.atkT;
    active.time=time;
    if(!active.matched) return {sheet:active.sheet,frame,x:0,y:0};

    // The twenty shipped idle cells are integer translations at 2×.
    // Match that bob at the edges without moving the world anchor.
    const idle=reaperFrame(g,'idle',time);
    const edge=Math.max(0,1-Math.min(frame,count-1-frame)/6);
    const weight=edge*edge*(3-2*edge);
    return {sheet:active.sheet,frame,x:Math.round(idleBobX[idle]*weight)/2,y:Math.round(idleBobY[idle]*weight)/2};
  }

  const once = progress => Math.max(0,Math.min(count-1,Math.floor(progress*count)));
  const loop = progress => ((Math.floor(progress*count)%count)+count)%count;
  function skeletonGrabFrame(s,legacy) {
    if(s._gi!==undefined) return Math.round(legacy*(count-1)/12);
    const cells=grabCells[legacy];
    if(cells.length===1) return cells[0];
    const start=legacy<SK_T.length?(SK_T[legacy-1]||0):0;
    const carryPhase=s.phase/1.12;
    const progress=legacy<SK_T.length?(s.t-start)/(SK_T[legacy]-start):carryPhase-Math.floor(carryPhase);
    return cells[Math.max(0,Math.min(cells.length-1,Math.floor(progress*cells.length)))];
  }
  function skeletonFrame(s,pose,legacy) {
    if(pose==='grab')return skeletonGrabFrame(s,legacy);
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
  return {ready,skeleton,reaper,reaperPresentation,skeletonFrame,reaperFrame,draw,count};
})();
