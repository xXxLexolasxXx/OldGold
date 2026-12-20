'use strict';
// node tests/frost-guard-test.js
const assert = require('node:assert/strict');
const sim = require('./lib/sim').newSim(53);

function probe() {
  const check = (ok, label) => { if (!ok) throw Error(label); };
  const near = (x, y) => Math.abs(x - y) < 1e-6;
  Game.diff = 'normal';
  Game.time = 120;
  seaSpawnFrost();
  const frost = list => list.filter(n => n.k === 'frost').sort((a,b) => a.id - b.id);
  const snapshot = list => frost(list).map(n => [n.id, n.lair, n.frostLook, n.hp]);
  const winter = frost(Game.neutrals);
  const a = winter.find(n => n.frostLook === 'A'), b = winter.find(n => n.frostLook === 'B');
  check(a && b, 'Both winter looks must spawn');
  a.frostLook = 'B'; b.frostLook = 'A'; a.hp = 46; b.hp = 37;
  // Timers are absolute deadlines. Use different remainders for both saved slots.
  const keys = ['frostDisarmUntil','frostFreezeUntil','frostSlowUntil'];
  const slots = [Game.units.indexOf(Game.hero), Game.units.findIndex(u => u.type==='serf' && !u.dead && !u.inside)];
  const timers = (units, time) => slots.map(i => {
    const u = units[i];
    return [u.type, u.look, ...keys.map(k => u[k]-time)];
  });
  slots.forEach((i,j) => keys.forEach((k,t) => { Game.units[i][k] = Game.time + [4.75,1.5,2.25][t] - j*.5; }));
  const deadlines = JSON.stringify(timers(Game.units, Game.time));
  const before = snapshot(winter), save = JSON.parse(JSON.stringify(serializeGame()));
  check(save.time===120 && JSON.stringify(timers(save.units,save.time))===deadlines, 'Saved frost timers');
  const same = list => JSON.stringify(snapshot(list)) === JSON.stringify(before);
  check(same(save.nt.mem), 'Saved look, lair and HP by actor');
  applySave(JSON.parse(JSON.stringify(save)));
  check(same(Game.neutrals), 'Restored swapped looks by actor');
  check(Game.hero===Game.units[slots[0]] && Game.time===120 &&
    JSON.stringify(timers(Game.units,Game.time))===deadlines, 'Hero and villager timers after load');
  Game.time+=5;
  check(serializeGame().units.every(u => keys.every(k => u[k]==null)), 'Expired timers not saved');
  for (const u of save.units) for (const k of keys) delete u[k];
  for (const n of frost(save.nt.mem)) delete n.frostLook;
  applySave(save);
  check(slots.every(i => keys.every(k => !Game.units[i][k])), 'Legacy save has no frost timers');
  for (const row of before) row[2] = row[0] & 1 ? 'B' : 'A';
  check(same(Game.neutrals), 'Legacy looks follow saved IDs');

  const u = Game.hero, worker = spawnUnit('serf',20,16), dt = SIM_DT;
  Game.units = [u, worker]; Game.lairs = [];
  for (let y=10; y<=24; y++) for (let x=10; x<=32; x++) {
    const i = idx(x,y);
    World.terrain[i] = T_GRASS; World.obj[i] = null; World.bmap[i] = 0; World.occ[i] = 0;
  }
  Math.random = () => .95; // No incidental parry or critical hit.
  let n;
  function reset(distance = 4) {
    heroStopUnit(u);
    Object.assign(u, {x:16.5+distance, y:16.5, inside:null, knock:null, frostDisarmUntil:0, cmbN:0, cmbT:-99});
    Object.assign(u.hero, {rollT:0, stunUntil:0, downT:0});
    n = neuMake('frost', {x:16,y:16,id:915,lv:1}, 0);
    Object.assign(n, {x:16.5,y:16.5,tg:u.id,prov:Game.time,st:'chase',frostLook:'A'});
    Game.neutrals = [n];
  }
  const tick = () => { Game.time += dt; neuThink(n,dt); };
  const loss = () => { const hp=n.hp; neuHit(n,u,12); return hp-n.hp; };
  reset(); tick();
  const shielded = loss();
  reset();
  check(shielded > 0 && near(loss(), 4*shielded), 'Shield absorbs 75%');
  reset(); n.tg = worker.id; tick();
  check(n.frostRoll?.hero === false, 'Stationary shield against villager');
  for (let i=1; i<41; i++) tick();
  check(!n.frostRoll && n.x===16.5 && n.y===16.5 && !worker.frostDisarmUntil, 'No charge at villager');

  reset(6.5);
  let dx, dy;
  for (let i=1; i<=61; i++) {
    if (i<=41) { u.x+=.105; u.y=17.49+1.05*Math.sin((i-11)*.112); }
    else { u.x-=.03; u.y+=.085; }
    const x=n.x, y=n.y, d=Math.hypot(u.x-x,u.y-y);
    tick();
    if (i<=11) { check(n.x===x && n.y===y, 'Windup 0.55 s'); continue; }
    if (i<=41) { dx=(u.x-x)/d*4.6*dt; dy=(u.y-y)/d*4.6*dt; }
    check(near(n.x-x,dx) && near(n.y-y,dy), 'Seek 1.5 s then straight 1 s, tick '+i);
  }
  check(!n.frostRoll && n.guardSpent && !u.frostDisarmUntil, 'Escaped charge');
  tick(); check(!n.frostRoll, 'One roll per fight');
  n.tg=0; tick(); check(!n.guardSpent, 'Rearm on combat exit');
  n.tg=u.id; n.prov=Game.time; tick(); check(n.frostRoll, 'Next fight');
  u.inside={}; tick(); check(!n.tg && !n.frostRoll && !n.guardSpent, 'Invalid target cancels charge');

  const stone = {t:'stone',blk:true};
  reset(5); World.obj[idx(19,16)]=stone;
  tick();
  for (let i=1; i<41 && n.frostRoll; i++) tick();
  check(!n.frostRoll && n.x>18.75 && n.x<19 && !u.frostDisarmUntil, 'Wall stops charge');
  World.obj[idx(19,16)]=null;
  function impact() {
    for (let i=0; i<40 && !u.frostDisarmUntil; i++) tick();
    const hit=Game.time;
    check(near(u.frostDisarmUntil-hit,5) && !n.frostRoll, 'Five seconds from impact');
    u.update(dt);
    check(u.action?.anim==='fly', 'Knockback started');
    issueCmd(u,resolveCmd([24,16]));
    for (let i=0; i<42; i++) { Game.time+=dt; u.update(dt); }
    return hit;
  }
  reset(3.8); World.obj[idx(21,16)]=stone; impact();
  check(u.x>=20.3 && u.x<21, 'Wall stops knockback');
  World.obj[idx(21,16)]=null;
  reset();
  const hit = impact();
  check(near(u.x,20.5+1.65), 'Movement order cannot interrupt knockback');

  // Exercise the decorated strike independently of command and generator gates.
  for (const delay of [2.2,4.999,5]) for (const open of [false,true]) {
    Game.time=hit+delay;
    const foe={kind:'neu',o:n,sure:!open}, allowed=delay===5;
    const label=(open?'open target':'sure hit')+' at +'+delay;
    n.prov=-99; n.hp=n.mhp; n.fx=open?{open:Game.time+2}:{};
    strike(u,foe);
    check(allowed ? n.hp<n.mhp && n.prov===Game.time : n.hp===n.mhp && n.prov===-99, 'strike: '+label);
    u.cmd=null; issueCmd(u,{kind:'foe',f:foe});
    check(!!u.cmd===allowed, 'issueCmd: '+label);
    const fight=fightGen(u,foe), action=fight.next(); fight.return();
    check(!action.done===allowed, 'fightGen: '+label);
  }
}

sim.h.run('(' + probe.toString() + ')()');
assert.deepEqual(sim.errors, []);
console.log('PASS frost guard: save variants and timers, shield, steering, walls, knockback, disarm and recovery.');
process.exit(0);
