'use strict';
// Run with node tests/grave-first-poses-test.js. No network or browser required.
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const names=JSON.parse(fs.readFileSync(path.join(root,'assets/fantasy/grave-undead/rows.json')));
async function fixture(offline=false) {
  const waiting=new Map();
  class Image {
    decode() {
      this.key=this.src.split('/').pop().split('.')[0];
      if(this.key==='first-poses'){
        if(offline)return Promise.reject(Error('offline'));
        this.naturalWidth=1296;
        this.naturalHeight=1308;
        return Promise.resolve();
      }
      const skeleton=this.key.startsWith('skel');
      if(this.key.includes('h3-T2-atk')||this.key==='skel1-E-atk')return Promise.reject(Error('offline'));
      this.naturalWidth=20*(skeleton?104:162);
      this.naturalHeight=skeleton?112:206;
      return new Promise(resolve=>waiting.set(this.key,resolve));
    }
  }
  const scope={document:{currentScript:{src:'https://test.invalid/js/world/grave-undead-art.js'}},Image,URL,
    fetch:async()=>({ok:true,json:async()=>names}),GHOST_ATK_DUR:.9,SKA:{W:52,H:56}};
  const art=vm.runInNewContext(fs.readFileSync(path.join(root,'js/world/grave-undead-art.js'),'utf8')+'\nGraveUndeadArt;',scope);
  await art.ready;
  return {art,waiting};
}
(async()=>{
  const {art,waiting}=await fixture();
  assert.equal(waiting.size,0);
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
