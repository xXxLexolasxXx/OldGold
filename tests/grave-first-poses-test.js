'use strict';
// Run with node tests/grave-first-poses-test.js. No network or browser required.
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const names=JSON.parse(fs.readFileSync(path.join(root,'assets/fantasy/grave-undead/rows.json')));
// The game still has a smaller procedural fallback. Check the delivered rows
// separately so a missing view cannot silently pass via that fallback.
for (let i=0;i<4;i++) for (const view of ['S','SE','E','NE','N']) {
  const actions=view==='E'?['idle','walk','atk','hit','grab','die']:['idle','walk'];
  for (const action of actions) {
    const key='skel'+i+'-'+view+'-'+action;
    assert(names.includes(key),key);
    const png=fs.readFileSync(path.join(root,'assets/fantasy/grave-undead',key+'.png'));
    assert.equal(png.readUInt32BE(16),104*20,key);
    assert.equal(png.readUInt32BE(20),112,key);
  }
}
for(let i=0;i<4;i++)for(const rag of ['T1','T2'])for(const action of ['idle','boo','hurt','atk','atk2','die']){
  const key='reaper-R2-h'+i+'-'+rag+'-'+action;
  assert(names.includes(key),key);
  const png=fs.readFileSync(path.join(root,'assets/fantasy/grave-undead',key+'.png'));
  assert.equal(png.readUInt32BE(16),162*20,key);
  assert.equal(png.readUInt32BE(20),206,key);
}
async function fixture(offline=false,height=1420,list=names,blocked=[]) {
  const waiting=new Map();
  class Image {
    decode() {
      this.key=this.src.split('/').pop().split('.')[0];
      if(this.key==='first-poses'){
        if(offline)return Promise.reject(Error('offline'));
        this.naturalWidth=1296;
        this.naturalHeight=height;
        return Promise.resolve();
      }
      const skeleton=this.key.startsWith('skel');
      if(this.key.includes('h3-T2-atk')||this.key==='skel1-E-atk'||blocked.includes(this.key))return Promise.reject(Error('offline'));
      this.naturalWidth=20*(skeleton?104:162);
      this.naturalHeight=skeleton?112:206;
      return new Promise(resolve=>waiting.set(this.key,resolve));
    }
  }
  const scope={document:{currentScript:{src:'https://test.invalid/js/world/grave-undead-art.js'}},Image,URL,
    fetch:async()=>({ok:true,json:async()=>list}),GHOST_ATK_DUR:.9,Game:{time:10},SKA:{W:52,H:56,ATK_DUR:1}};
  const art=vm.runInNewContext(fs.readFileSync(path.join(root,'js/world/grave-undead-art.js'),'utf8')+'\nGraveUndeadArt;',scope);
  await art.ready;
  return {art,waiting};
}
(async()=>{
  const {art,waiting}=await fixture();
  assert.equal(waiting.size,0);
  assert.equal(art.skeletonFrame({atk:1,scared:1},'atk',4),7);
  assert.equal(art.skeletonFrame({atk:9.5,scared:1},'atk',4),10);
  const old=await fixture(false,1308);
  assert.equal(old.art.skeleton(0,'SE','walk').cell,1);
  assert.equal(old.art.skeleton(3,'NE','walk').cell,10);
  assert.equal(art.skeleton(0,'SE','walk').cell,0);
  assert.equal(art.skeleton(3,'NE','walk').cell,7);
  assert.deepEqual([...waiting.keys()],['skel0-SE-walk','skel3-NE-walk']);
  for(const resolve of waiting.values())resolve();
  await Promise.resolve();
  assert.equal(art.skeleton(0,'SE','walk').key,'skel0-SE-walk');
  assert.equal(art.skeleton(3,'NE','walk').key,'skel3-NE-walk');
  for(const view of ['SE','NE']) for(const pose of ['idle','walk']) {
    const key='skel2-'+view+'-'+pose, side='skel2-E-'+pose;
    for(const missing of [true,false]){
      const cache=await fixture(false,1420,missing?names.filter(n=>n!==key):names,[key]);
      const get=()=>cache.art.skeleton(2,view,pose);
      if(!missing) assert.ok(get().diagonal);
      await new Promise(resolve=>setImmediate(resolve));
      get();
      cache.waiting.get(side)();
      await Promise.resolve();
      assert.equal(get().key,side);
      const xs=new Set();
      for(let f=0;f<20;f++)cache.art.draw({drawImage:(img,x)=>xs.add(x)},get(),f,-22,-50,52,56);
      assert.equal(xs.size,20);
    }
    const none=await fixture(false,1420,names,[key,side]);
    for(let i=0;i<2;i++){
      none.art.skeleton(2,view,pose);
      await new Promise(resolve=>setImmediate(resolve));
    }
    assert.equal(none.art.skeleton(2,view,pose),null);
  }
  const slow=await fixture();
  for(let i=0;i<4;i++) {
    slow.art.skeleton(i,'E','idle');
    slow.waiting.get('skel'+i+'-E-idle')();
    await Promise.resolve();
    for(const [v,view] of ['SE','NE'].entries()) {
      const row=slow.art.skeleton(i,view,'idle');
      let rect;
      slow.art.draw({drawImage:(...a)=>rect=a},row,9,-22,-50,52,56);
      assert.deepEqual(rect.slice(1,5),[104*(2*i+v),1308,104,112]);
      slow.waiting.get('skel'+i+'-'+view+'-idle')();
      await Promise.resolve();
      assert.equal(slow.art.skeleton(i,view,'walk').key,'skel'+i+'-'+view+'-idle');
    }
  }
  for(let look=0;look<4;look++){
    const row=art.skeleton(look,'E','grab');
    for(let frame=0;frame<20;frame++) {
      const cell=look*20+frame;
      let capture;
      art.draw({drawImage:(...args)=>{capture=args;}},row,frame,-22,-50,52,56);
      assert.equal(capture[0].key,'first-poses');
      assert.deepEqual(capture.slice(1),[104*(cell%12),318+112*Math.floor(cell/12),104,112,-22,-50,52,56]);
    }
  }
  const g={atkT:.1,ph:0};
  const action=()=>art.reaperPresentation(g,1,'T1','atk',g.atkT);
  assert(action().sheet.first);
  waiting.get('reaper-R2-h1-T1-atk2')();
  await Promise.resolve();
  g.atkT=.54;
  assert.equal(action().sheet.key,'reaper-R2-h1-T1-atk2');
  assert.equal(action().frame,12);
  const next=()=>art.reaperPresentation(g,2,'T2','atk',g.atkT);
  g.atkT=.1;
  assert(next().sheet.first);
  waiting.get('reaper-R2-h2-T2-atk')();
  await Promise.resolve();
  assert.equal(next().sheet.key,'reaper-R2-h2-T2-atk');
  const backupEdge=next();
  const primaryEdge=art.reaperPresentation({atkT:g.atkT,ph:g.ph},1,'T1','atk',g.atkT);
  assert.deepEqual([backupEdge.x,backupEdge.y],[primaryEdge.x,primaryEdge.y]);
  assert.notEqual(backupEdge.y,0);
  waiting.get('reaper-R2-h2-T2-atk2')();
  await Promise.resolve();
  g.atkT=.6;
  assert.equal(next().sheet.key,'reaper-R2-h2-T2-atk');
  g.atkT=.01;
  assert.equal(next().sheet.key,'reaper-R2-h2-T2-atk2');
  assert(art.reaperPresentation(g,3,'T2','atk',0).sheet.first);
  assert(art.skeleton(1,'E','atk').first);
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(art.reaperPresentation(g,3,'T2','atk',.1).sheet,null);
  assert.equal(art.skeleton(1,'E','atk'),null);
  assert(art.skeleton(1,'E','die').die);
  assert(art.reaperPresentation({...g,alpha:.4,da:1},3,'T2','die',.1).sheet.die);
  const cold=await fixture(true);
  assert.equal(cold.art.skeleton(2,'E','grab'),null);
  assert.equal(cold.art.reaperPresentation(g,0,'T1','atk',0).sheet,null);
  console.log('Grave first poses OK: 80 contacts, late attack, locked backup, next swing, offline.');
})().catch(err=>{console.error(err);process.exitCode=1;});
