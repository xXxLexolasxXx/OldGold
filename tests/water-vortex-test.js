'use strict';
// node tests/water-vortex-test.js
const assert = require('node:assert/strict');
const sim = require('./lib/sim').newSim(18);
const run = code => sim.h.run(code);
const expect = (expr, expected) => assert.deepEqual(JSON.parse(run('JSON.stringify(' + expr + ')')), expected, expr);

run(`
  const hero = Game.hero, courier = spawnUnit('serf', 19, 16), worker = spawnUnit('farmer', 16, 14), extra = spawnUnit('miner', 13, 16);
  const roster = [hero, courier, worker, extra], pos = u => [u.x, u.y];
  const freshWater = () => newEnt({water:true, o:{}, x:16.5,y:16.5,hx:16,hy:16,wx:16,wy:15,k:1,state:'walk',wait:60});
  let water;
  function resetWater(units = [hero]) {
    Game.time = NIGHT_START + 12;
    Game.units = units;
    Game.ents = [water = freshWater()];
    Game.buildings = [];
    for (let y=10; y<=22; y++) for (let x=10; x<=22; x++) {
      const i=idx(x,y);
      World.obj[i]=null; World.terrain[i]=T_GRASS; World.bmap[i]=0; World.road[i]=0; World.occ[i]=0;
    }
    for (const [j,u] of roster.entries()) {
      const [x,y] = [[12.5,16.5],[19.5,16.5],[16.5,14.5],[16.5,20.5]][j];
      Object.assign(u,{x,y,inside:null,dead:false,brk:null,action:null,anim:null,glide:null,_bog:false,downUntil:0,rec:null});
    }
    hero.hero.hp=70; hero.hero.downT=0;
  }
  const advanceWater = step => {Game.time += step; updateEnts(step)};
  const targets = () => waterVortexTargets(water).map(u=>u.id);
  const distanceToWater = u => Math.hypot(u.x-water.x,u.y-water.y);
  resetWater(roster);
  const job = {walk:[20,16],path:[[20,16]],i:0}, cmd = {kind:'move'}, delivery = {picked:true,g:'trunk',n:2};
  hero.cmd=cmd;
  Object.assign(courier,{carry:'trunk',carryN:2,dlv:delivery,action:job,occT:idx(19,16),resT:idx(20,16)});
  World.occ[courier.occT]=World.occ[courier.resT]=courier.id;
  const before = roster.map(pos);
  advanceWater(.05);
`);
// Самые близкие два жителя и герой. Идентификаторы пригодны для передачи на клиент.
expect('JSON.stringify(targets())===JSON.stringify([hero.id,worker.id,courier.id])',true);
expect('water.vortexIds.every(Number.isInteger) && waterVortexTargets(JSON.parse(JSON.stringify(water)))[0]===hero',true);
expect('roster.map(pos)',[[12.5,16.5],[19.5,16.5],[16.5,14.5],[16.5,20.5]]);
run('advanceWater(.15)');
expect('JSON.stringify(roster.map(pos))===JSON.stringify(before)',true);
run('advanceWater(.5)');
expect('hero.x>before[0][0] && courier.x<before[1][0] && worker.y>before[2][1] && extra.y===before[3][1]',true);
expect('hero.cmd===cmd && hero.hero.hp===70 && !hero.dead && courier.dlv===delivery && courier.action===job',true);
expect('[courier.carry,courier.carryN,job.walk,job.path,courier.occT,courier.resT,World.occ[idx(19,16)],World.occ[idx(20,16)]]',['trunk',2,[20,16],null,-1,-1,0,0]);
run('for(let j=0;j<9;j++) advanceWater(.1)');
expect('roster.slice(0,3).every(u=>Math.abs(distanceToWater(u)-.95)<1e-6)',true);
run('const stopped = roster.map(pos); Game.time=water.vortexEnd; updateEnts(.05)');
expect('targets()',[]);
expect('JSON.stringify(roster.map(pos))===JSON.stringify(stopped)',true);
run('hero.x=12.5; Game.time=water.vortexNext-.01; updateEnts(.05)');
expect('targets()',[]);
run('advanceWater(.02)');
expect('targets()[0]===hero.id && Math.abs(water.vortexNext-water.vortexEnd-9)<1e-6',true);
run('for(let n=0;n<100;n++) if(courier.stepAction(.05)!==undefined)break');
expect('Math.floor(courier.x)===20 && courier.carryN===2',true);

// Две воронки не перетягивают одну цель. У второй остаётся другая доступная цель.
run('resetWater(roster);const other=freshWater();Game.ents.push(other);advanceWater(.05)');
expect('waterVortexTargets(other).length===1 && waterVortexTargets(other)[0]===extra',true);
for(const event of ['water.dead=true','water.hp=0','water.state="dying"','water.state="sleep"','water.state="drag";water.vx0=16;water.vy0=16','water.state="return"','Game.time=NIGHT_START+NIGHT_LEN+DAWN_LEN','hero.dead=true','hero.inside={}','hero._bog=true','hero.hero.hp=0','hero.hero.downT=Game.time+5','hero.downUntil=Game.time+8','hero.brk={kind:"wind"}','hero.glide={}','hero.anim="knocked"']){
  run('resetWater();advanceWater(.05)');
  expect('targets().length',1);
  run(event);
  expect('targets()',[]);
  run('advanceWater(.3)');
  expect('pos(hero)',[12.5,16.5]);
}
for(const block of ['World.bmap[i]=7','World.terrain[i]=T_WATER','World.terrain[i]=T_ROCK','World.obj[i]={t:"stone"}','World.obj[i]={blk:true}']){
  run('resetWater();{const i=idx(14,16);'+block+'}advanceWater(.05);advanceWater(.8)');
  expect('targets()',[]);
  expect('pos(hero)',[12.5,16.5]);
}
run('resetWater();hero.x=13.5;hero.y=13.5;World.bmap[idx(14,13)]=4;advanceWater(.05)');
expect('targets()',[]);
run('resetWater();advanceWater(.05);World.bmap[idx(14,16)]=3;advanceWater(1)');
expect('targets()',[]);
expect('pos(hero)',[12.5,16.5]);
run('resetWater();World.terrain[idx(16,16)]=T_WATER;water.x=16.95;hero.x=13.5;advanceWater(.05);advanceWater(1.5)');
expect('isWalkable(Math.floor(hero.x),Math.floor(hero.y))',true);
run('resetWater();hero.x=12.2;advanceWater(.05)');
expect('targets()',[]);
run('resetWater();Game.buildings=[{x:5,y:16,w:1,h:1,type:"bonfire",state:"done"}];advanceWater(.05)');
expect('targets()',[]);
run('resetWater();water.water=false;advanceWater(.05)');
expect('targets()',[]);
run('resetWater([hero,worker]);advanceWater(.05);entTakes(water,worker);advanceWater(.1)');
expect('water.state==="drag" && water.victim===worker && water.vsnap.id===worker.id && !hero.dead && !targets().length',true);
assert.deepEqual(sim.errors,[]);
console.log('OK: water vortex targets, obstacles, immunity, duration, cooldown, orders, cargo, release and normal grab.');
process.exit(0);
