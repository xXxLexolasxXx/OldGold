'use strict';
// node tests/frost-blizzard-test.js
const assert = require('node:assert/strict');
const sim = require('./lib/sim').newSim(53);
const run = code => sim.h.run(code);
const expect = (expr, expected) => assert.deepEqual(JSON.parse(run('JSON.stringify(' + expr + ')')), expected, expr);

run(`
 const h=Game.hero, worker=spawnUnit('serf',20,17), guard=spawnUnit('farmer',19,16), goat=spawnUnit('goat',20,16);
 const party=[h,worker,guard,goat];
 let spirit;
 function resetFrost() {
   Game.time=72;
   Game.units=party;
   Game.lairs=[];
   for(let y=10;y<=22;y++)for(let x=10;x<=26;x++){
     const i=idx(x,y); World.obj[i]=null;World.terrain[i]=T_GRASS;World.bmap[i]=0;World.occ[i]=0;World.road[i]=0;
   }
   for (const [j,u] of party.entries()){
     const [x,y]=[[20.5,16.5],[20.5,17.5],[19.5,16.5],[20.5,16.5]][j];
     Object.assign(u,{x,y,inside:null,dead:false,brk:null,action:null,anim:null,glide:null,_bog:false,downUntil:0,injury:null});
     delete u.frostFreezeUntil; delete u.frostSlowUntil;
   }
   h.hero.hp=70;h.hero.downT=h.hero.rollT=0;
   guard.rec={lvl:1,hp:38,armor:true};
   spirit=neuMake('frost',{x:16,y:16,id:915,lv:1},0);
   Object.assign(spirit,{x:16.5,y:16.5,tg:h.id,prov:Game.time,frostLook:'B'});
   Game.neutrals=[spirit];
   Math.random=()=>.95;
 }
 const act = (dt=.05) => neuThink(spirit,dt);
 function at(t) {const dt=t-Game.time;Game.time=t;act(dt)}
 const cast = () => {resetFrost();act()};
 const miss = () => h.hero.hp===70 && !h.frostSlowUntil && !h.frostFreezeUntil;
 resetFrost();
 const cmd={kind:'move'}, order={walk:[20,18],path:[[20,18]],i:0}, load={picked:true,g:'trunk',n:2};
 h.cmd=cmd;worker.action=order;worker.dlv=load;worker.carry='trunk';worker.carryN=2;
 act();
 const storm=spirit.frostStorm;
`);
expect('[typeof frostBlizzardTick,typeof frostBlizzardDraw,storm.x,storm.y,storm.radius,storm.hit]', ['function','function',20.5,16.5,1.8,false]);
expect('Math.abs(storm.hitAt-storm.start-1.9)<1e-8 && Math.abs(spirit.stormNext-storm.end-9)<1e-8',true);
expect('neuMirror()[0].frostStorm.hitAt===storm.hitAt && neuMirror()[0].frostStorm!==storm',true);
// Когда герой севернее духа, зона должна остаться под всеми, кого может задеть.
expect(`(() => {
  const y=storm.y, list=[];
  storm.y=spirit.y-4;
  neuDrawList(list,{},8,8,28,28);
  const under=list.some(([depth])=>depth < storm.y-storm.radius && depth >= storm.y-storm.radius-1);
  storm.y=y;
  return under;
})()`,true);
run(`
 const paint = () => {
   const dots=[], stack=[], c={globalAlpha:1,save(){stack.push(this.globalAlpha)},restore(){this.globalAlpha=stack.pop()},translate(x,y){dots.push([x,y])},fillRect(...a){dots.push(a)}};
   frostBlizzardDraw(c,spirit);
   return dots;
 };
 const first=paint(),second=paint();
 at(storm.hitAt-.01);
 const telegraph=paint();
`);
expect('JSON.stringify(first)===JSON.stringify(second) && JSON.stringify(telegraph)!==JSON.stringify(first)',true);
expect('first.length>150 && first.flat().every(x=>Number.isInteger(2*x))',true);
expect('miss() && !worker.injury && !storm.hit && spirit.frostStorm===storm',true);
expect('!spirit.atkN && spirit.st!=="atk" && spirit.fr===naAtkFr(spirit.atkT)',true);
run('at(storm.hitAt); const after=party.map(u=>[u.hero?.hp,u.rec?.hp,u.injury,u.frostSlowUntil,u.frostFreezeUntil]);');
expect('Math.abs(h.hero.hp-(70-7*dif().neuDmg*(1-heroDef(h))))<1e-6 && h.cmd===cmd && !h.frostFreezeUntil && h.frostSlowUntil===Game.time+2.5',true);
expect('Math.abs(guard.rec.hp-(38-7*dif().neuDmg*.7))<1e-6 && guard.frostFreezeUntil===Game.time+1.75',true);
expect('worker.frostFreezeUntil===Game.time+1.75 && !worker.frostSlowUntil && worker.injury==="leg" && worker.hp==null && !worker.dead',true);
expect('!goat.frostFreezeUntil && !goat.injury && storm.hit',true);
run(`
 const heroWalk = () => {h.action={walk:[21,16],path:[[21,16]],i:0};h.x=20.5;h.stepAction(.1);return h.x-20.5};
 const slow=heroWalk();h.x=20.5;
 const oldY=worker.y;worker.update(.1);
 act();at(storm.end-.01);paint();
`);
expect('slow>0 && worker.y===oldY && worker.action===order && worker.dlv===load && worker.carryN===2',true);
expect('JSON.stringify(after)===JSON.stringify(party.map(u=>[u.hero?.hp,u.rec?.hp,u.injury,u.frostSlowUntil,u.frostFreezeUntil]))',true);
run(`
 at(storm.end);const ended=!spirit.frostStorm;
 Game.time=worker.frostFreezeUntil+.01;worker.update(.1);
 Game.time=h.frostSlowUntil+.01;const normal=heroWalk();h.x=20.5;
`);
expect('ended && worker.y>oldY && worker.carryN===2 && worker.dlv===load && slow<normal',true);
run('at(spirit.stormNext-.01)');
expect('!!spirit.frostStorm',false);
run('spirit.x=16.5;spirit.y=16.5;at(spirit.stormNext)');
expect('spirit.frostStorm!==storm && !spirit.frostStorm.hit',true);

// Проверка точки, положения, уклонения и укрытий именно к моменту попадания.
for(const escape of ['h.x+=2','h.inside={}','h.hero.rollT=Game.time+3','Math.random=()=>0','World.bmap[idx(18,16)]=1','World.terrain[idx(18,16)]=T_ROCK','spirit.st="die"','spirit.winT=1','spirit.prov=-99']){
  run('cast();{const due=spirit.frostStorm.hitAt;'+escape+';at(due)}');
  expect('miss()',true);
}
run('cast();h.x+=2;at(spirit.frostStorm.hitAt)');
expect('miss() && !!worker.injury && spirit.frostStorm.x===20.5',true);
run('cast();worker.y=18.2;World.bmap[idx(20,17)]=33;at(spirit.frostStorm.hitAt)');
expect('!worker.injury && !worker.frostFreezeUntil && h.hero.hp<70',true);
for(const avoid of ['spirit.frostLook="A"','h.x=22','World.obj[idx(18,16)]={blk:true}','spirit.tg=0','spirit.st="die"','spirit.winT=1','h.dead=true','h.inside={}']){
  run('resetFrost();'+avoid+';act()');
  expect('!!spirit.frostStorm',false);
}
run('cast();h.hero.hp=1;const losses=Game.nstat.lost;at(spirit.frostStorm.hitAt);act()');
expect('h.hero.hp<=0 && !spirit.tg && Game.nstat.lost===losses+1 && !spirit.frostStorm',true);
assert.deepEqual(sim.errors,[]);
console.log('OK: frost B cast, telegraph, one hit, defensive stats, hero dodge and slowdown, NPC freeze and thaw, cover, cooldown and cancellation.');
process.exit(0);
