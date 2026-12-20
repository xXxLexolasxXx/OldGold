'use strict';
// node tests/troll-motion-test.js
// Run the actual visual sampler on a 20 Hz simulation clock. The remainder
// belongs to main.frame, never to the saved actor. Browser evidence separately
// checks silhouettes, actual strikes and the SE hand/weapon layers.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const world = {
  Game: {time:0}, R: {inFrame:true}, acc:0,
  document: {createElement:()=>({getContext:()=>({})})},
};
const src = ['js/config.js', 'js/world/neutralart.js']
  .map(file=>fs.readFileSync(path.resolve(__dirname,'..',file),'utf8')).join('\n');
const {sample, dt, phases, duration} = vm.runInNewContext(src+
  '\n({sample:TrollMotion.sample, dt:SIM_DT, phases:NA_FRAMES, duration:NA_ATK_T})',world);
const times = {a:duration, h:.3, p:.3, d:.66, r:.042*12, i:1.2, v:1.2, w:8/(3.6*1.3)};
const all = Array.from({length:20},(_,i)=>i);
for (const [mode,span] of Object.entries(times)) {
  const values = new Set(), ticks = new Set();
  const actor = {id:0,ov:({p:phases.parry,h:phases.hurt,r:phases.roar})[mode],ovP:mode==='r'?.042:.05};
  for (let n=0;n/120<span;n++) {
    const t=n/120, sim=Math.floor((t+1e-8)/dt)*dt;
    Object.assign(actor,{atkT:sim,dt:sim,ovT:sim,winT:span-sim,ph:sim*8/span});
    const saved=JSON.stringify(actor);
    world.Game.time=sim;
    world.acc=0;
    ticks.add(sample(actor,mode+'0').frame);
    world.acc=Math.max(0,t-sim);
    const frame=sample(actor,mode+'0').frame;
    values.add(frame);
    assert.equal(sample(actor,mode+'0').frame,frame,'repeated draw during pause');
    assert.equal(JSON.stringify(actor),saved,'render changed the actor');
  }
  assert.deepEqual([...values].sort((a,b)=>a-b),all,mode+' phases');
  if (span<1) assert.ok(ticks.size<20,mode+' negative control without intermediate renders');
}
const actor = Object.freeze({atkT:.2,ph:1,st:'chase',hurtT:.1});
world.acc=.04;
assert.equal(sample(actor,'a4').frame,8);
assert.equal(sample(actor,'h0',true).frame,19);
world.Game.time=.1;
assert.equal(sample(actor,'h0',true).frame,2,'campaign hurt clock');
world.R.inFrame=false;
assert.equal(sample(actor,'a4').frame,7,'preview inherited a fractional tick');
world.R.inFrame=true;
world.Game.coop=true;
assert.equal(sample(actor,'a4').frame,7,'mirror inherited a local fractional tick');
world.Game.coop=false;
assert.equal(sample(actor,'step').frame,2);
world.Game.time+=dt;
assert.equal(sample(actor,'ready').frame,2,'stationary guard moved');
assert.equal(sample({st:'atk'},'ready'),null);
assert.equal(sample({},'a0'),null);
console.log('Troll motion: 8 × 20 visual phases, native tick control, pause, campaign, preview and mirror OK');
