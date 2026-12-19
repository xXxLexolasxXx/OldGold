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
  let first = null, listed = false;
  const firstReady = manifest && typeof Image === 'function' ? (async () => {
    try {
      const image = new Image();
      image.src = new URL('first-poses.png',manifest).href;
      await image.decode();
      if(image.naturalWidth===1296 && [1308,1420].includes(image.naturalHeight)) first=image;
    } catch { /* The full rows and native drawing still work without this sheet. */ }
  })() : Promise.resolve();
  const namesReady = manifest && typeof fetch === 'function' ? fetch(manifest)
    .then(response => response.ok ? response.json() : [])
    .then(names => {
      for (const name of names) rows.set(name, null);
    }).catch(() => {}) : Promise.resolve();
  const ready = Promise.all([namesReady.then(()=>{listed=true;}),firstReady]);

  function available(key) {
    const entry=rows.get(key);
    return entry?.ready ? entry.image : null;
  }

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
        entry.failed = !entry.ready;
      }).catch(() => {entry.failed=true;});
    }
    return entry.ready ? entry.image : null;
  }

  function skeleton(look, view, pose) {
    const key='skel'+look+'-'+view+'-';
    const sheet=load(key+pose, 2*SKA.W, 2*SKA.H);
    if(sheet) return sheet;
    // A held dwarf must use the exact authored contact cell, never idle.
    const grab=pose==='grab';
    const die=pose==='die';
    const diagonal=view==='SE'||view==='NE';
    if(diagonal && (pose==='idle'||pose==='walk')) {
      // Only a pending download can use the still diagonal pose. Older
      // manifests and partial caches must keep the current animation clock.
      if(rows.get(key+pose)?.failed || (listed && !rows.has(key+pose))) {
        const side='skel'+look+'-E-'+pose;
        if(!rows.has(side) || rows.get(side)?.failed) return null;
        return skeleton(look,'E',pose);
      }
      const idle=available(key+'idle');
      if(idle)return idle;
      // Older cached sheets stop at y=1308. Keep their side-view fallback.
      if(first?.naturalHeight===1420 && Number.isInteger(look) && look>=0 && look<4)
        return {first,diagonal:true,cell:2*look+Number(view==='NE')};
    }
    if(!grab && !die && rows.get(key+pose)?.failed) return null;
    const fallbackView=diagonal?'E':view;
    const idle=!grab && !die && available('skel'+look+'-'+fallbackView+'-idle');
    if(idle) return idle;
    const column=['S','E','N'].indexOf(fallbackView);
    if(!first || column<0 || !Number.isInteger(look) || look<0 || look>3) return null;
    return {first,grab,die,cell:grab?20*look:die?80+look:3*look+column};
  }
  function reaper(horns, rag, pose) {
    if (!rows.size) return null;
    return load('reaper-R2-h'+horns+'-'+rag+'-'+pose,162,206);
  }

  function reaperPresentation(g, look, rag, pose, time) {
    const key='reaper-R2-h'+look+'-'+rag;
    const frame=reaperFrame(g,pose,time);
    const matched=load(key+'-atk2',162,206);
    const idleSheet=available(key+'-idle');
    const initial=first && Number.isInteger(look) && look>=0 && look<4 && (rag==='T1'||rag==='T2')
      ? {first,reaper:true,cell:look*2+(rag==='T2'?1:0)} : null;
    if(pose!=='atk'){
      if(!(g.atkT>0)) attackLooks.delete(g);
      const sheet=reaper(look,rag,pose);
      if(sheet) return {sheet,frame,x:0,y:0};
      if(pose==='die') return {sheet:initial && {...initial,die:true},frame,x:0,y:0};
      if(rows.get(key+'-'+pose)?.failed) return {sheet:null,frame,x:0,y:0};
      return waiting();
    }
    function waiting() {
      const bob=reaperFrame(g,'idle',time);
      return idleSheet ? {sheet:idleSheet,frame:bob,x:0,y:0}
        : {sheet:initial,frame:bob,x:idleBobX[bob]/2,y:idleBobY[bob]/2};
    }

    // Keep the first available presentation for a swing. A cold download
    // must not change the sprite geometry halfway across the weapon arc.
    let active=attackLooks.get(g);
    if(!active||active.key!==key||g.atkT<active.elapsed||time-active.time>=GHOST_ATK_DUR){
      // Only lock a real attack row. A still-pending download must be
      // reconsidered each frame, without restarting the action clock.
      const sheet=matched||reaper(look,rag,pose);
      if(!sheet) {
        attackLooks.delete(g);
        if(rows.get(key+'-atk2')?.failed && rows.get(key+'-atk')?.failed) return {sheet:null,frame,x:0,y:0};
        return waiting();
      }
      active={key,sheet,elapsed:0,time};
      attackLooks.set(g,active);
    }
    active.elapsed=g.atkT;
    active.time=time;
    // Both attack rows share the grip and blade anchors, including their
    // 2× offsets in the first and last six frames.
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
    if(pose==='atk'){
      const age=Game.time-s.atk;
      return s.scared>0 && !(s.atk>0 && age>=0 && age<SKA.ATK_DUR) ? 7 : once(age/SKA.ATK_DUR);
    }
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
    if(image.first) {
      const cell=image.cell+(image.grab?index:0);
      const sx=(image.reaper?cell:cell%12)*width*2;
      const sy=image.reaper?(image.die?1102:0):image.diagonal?1308:(image.grab||image.die)?318+Math.floor(cell/12)*112:206;
      c.drawImage(image.first,sx,sy,width*2,height*2,x,y,width,height);
      return;
    }
    c.drawImage(image,index*width*2,0,width*2,height*2,x,y,width,height);
  }
  return {ready,skeleton,reaper,reaperPresentation,skeletonFrame,reaperFrame,draw,count};
})();
