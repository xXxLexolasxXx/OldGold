'use strict';
// node tests/spire-resume-test.js [путь к сохранению Шпиля до поддержки состояния боя]
const assert = require('node:assert/strict');
const {newSim} = require('./lib/sim');
const {h, errors} = newSim(11);
const run = code => h.run(code);
const read = expr => JSON.parse(run('JSON.stringify(' + expr + ')'));
const check = (expr, expected) => assert.deepEqual(read(expr), expected, expr);
run(`
  const save = () => JSON.parse(JSON.stringify(serializeGame()));
  const load = s => { const copy=JSON.parse(JSON.stringify(s)); saveSanitize(copy); applySave(copy); };
  const B = () => Game.foe.boss;
  const live = k => Game.raiders.filter(n => n.k===k && foeLive(n));
  const stats = () => [Game.hero.hero.cxp||0,Game.nstat.xp,Game.foe.kills,Game.ghostSlain||0];
  const boss = () => [B().hp,B().mhp,Game.foe.bossHp,B().fz,B()._ps,B().inv,B().cdS,B().tg===Game.hero.id];
  const wave = () => live('echo').map(n => [n.ename,n.look.k,n.look.c,n.hp,n.mhp,n.x,n.y,n.st,n.t,n.tg===Game.hero.id,n.atkT,n.hit]);
  const tick = () => foeTick(.05);
  const clearWave = () => {for(const n of live('echo')) foeKill(n,Game.hero);};
  const hp = fraction => { B().hp=Game.foe.bossHp=B().mhp*fraction; };
  Game.time=30;
  const home=save(), T=gdBuild(Game.foe);
  T.open=T.n;
  T.as.deals.push('test');
  if(!B())foeSpawnBoss(Game.foe);
  Game.hero.x=B().x+1;Game.hero.y=B().y;Game.hero.inside=null;
  B().tg=Game.hero.id; B().woke=true;
  const person=(role,name) => {const u=spawnUnit(role,T.cx,T.cy);u.fam=null;u.cname=name;return u;};
  for(let i=0;i<3;i++) person('archer','A'+i).rec={name:'A'+i,cls:'archer',lvl:1,xp:0,order:'follow',leader:Game.hero.id};
  for(const [role,name] of [['woodcutter','One'],['woodcutter','Two'],['mage','Three']]) {
    const u=person(role,name); fallenDwarfDeath(u); fallenDwarfDeath(u);
  }
  gdFallenTick(T); asTick(.25);
  const start=save();
`);
check('home.fo.fight===undefined',true);
check('T.fallen.map(f=>[f.n,f.c])',[['One','woodcutter'],['Two','woodcutter'],['Three','mage']]);
check('B()._ps>1 && T.as.bm>1',true);
const initial = read('boss()');
run('load(start); gdFallenTick(gdT()); asTick(.25); load(save()); gdFallenTick(gdT()); asTick(.25)');
check('boss()',initial);
check('gdT().fallen.length',3);

// Два разных бойца с одним именем и классом. Повторное падение одного бойца — всё ещё одна тень.
run(`const pair=()=>Game.units.filter(u=>u.rec).slice(0,2);
  const fall=u=>{u.rec.hp=0;u.downUntil=Game.time+30;gdFallenTick(gdT());asTick(.25);};
  const recover=()=>{for(const u of pair()){u.rec.hp=5;u.downUntil=0;}gdFallenTick(gdT());};
  const recorded=()=>gdT().fallen.filter(f=>f.k==='rec').map(f=>[f.n,f.c]);
  for(const u of pair()) u.rec.name='Same';
  fall(pair()[0]);recover();load(save());fall(pair()[0]);`);
check('recorded()',[['Same','archer']]);
run('fall(pair()[1]);recover();load(save());fall(pair()[0]);recover()');
check('recorded()',[['Same','archer'],['Same','archer']]);

// Предатель добивает поднявшегося бойца. Его первая потеря уже учтена.
run(`const spy=person('archer','Spy');spy.pim=2;gdT().as.tr={st:'forgiven',fx:[],fn:0};
  const victim=spyVictim(spy)[1];spyBetray(spy);`);
check('[pair().includes(victim),victim.dead,recorded().length]',[true,true,2]);
run('load(save());gdFallenTick(gdT());asTick(.25)');
check('recorded().length',2);

// В старой записи с одной однозначной тенью герой после нового падения не двоится.
run(`load(start); hlDown(Game.hero,'test');gdFallenTick(gdT());hlRespawn(Game.hero,'test');
  const oldHero=save();delete oldHero.fo.tr.ec;
  for(const d of oldHero.units)delete d.ec;
  load(oldHero);Game.hero.x=B().x;Game.hero.y=B().y;hlDown(Game.hero,'test');gdFallenTick(gdT());`);
check("gdT().fallen.filter(f=>f.k==='hero').length",1);

// Фаза 2. Живой рыцарь возвращает щит, после победы его нельзя получить снова.
run(`load(start);hp(.5);tick();tick();const guard=live('knight').find(n=>n.id===B().guard);guard.hp=13;load(save());`);
check("[B().fz,B().shield,live('knight').filter(n=>n.id===B().guard).map(n=>n.hp)]",[2,true,[13]]);
run(`foeKill(live('knight').find(n=>n.id===B().guard),Game.hero);tick();load(save());tick();`);
check("[B().fz,B().shield,live('knight').length]",[2,false,0]);

// Фаза 3. Из трёх осталось двое, в разных состояниях и с разным здоровьем.
run(`hp(.22);tick();
  const first=live('echo');foeKill(first[0],Game.hero);
  first[1].hp=11;first[1].tg=Game.hero.id;first[1].st='atk';first[1].atkT=.3;first[1].hit=1;
  first[2].hp=19;first[2].tg=0;
  const partial=save();`);
check("live('echo').map(n=>[n.ename,n.hp])",[['Two',11],['Three',19]]);
const partial = read('[boss(),wave(),stats()]');
run('load(partial);asTick(.25);load(save());asTick(.25)');
check('[boss(),wave(),stats()]',partial);
check('Game.raiders.every((n,i,a)=>n.id<Game.nextId && a.findIndex(m=>m.id===n.id)===i && !Game.unitMap.has(n.id))',true);
run('tick()');
check("live('echo').map(n=>n.ename)",['Two','Three']);
run('clearWave();tick();const cleared=save()');
const after = read('stats()');
run('load(cleared);tick();clearWave();load(save());tick();clearWave()');
check("[B().fz,wave(),stats()]",[3,[],after]);
run('hp(.82);load(save());hp(.2);tick()');
check("[B().fz,wave(),stats()]",[3,[],after]);

// Неизвестный житель в файле не должен превратить чужую цель в героя.
run(`const shifted=JSON.parse(JSON.stringify(partial));shifted.units.unshift({type:'unknown',x:10,y:12});
  for(const n of shifted.fo.fight)if(n.target!==undefined)n.target++;shifted.fo.fight[2].target=0;load(shifted);`);
check("[B().tg===Game.hero.id,...live('echo').map(n=>n.tg===Game.hero.id)]",[true,true,false]);

// В старом сохранении нет сведений о побеждённых. Первая загрузка ведёт прежний бой.
if(process.argv[2]) {
  h.ctx.oldSpire=JSON.parse(require('node:fs').readFileSync(process.argv[2],'utf8'));
  run('load(oldSpire)');
} else {
  run('const oldSpire=JSON.parse(JSON.stringify(cleared));delete oldSpire.fo.fight;load(oldSpire)');
}
const oldCount=read('gdT().fallen.length'), oldStats=read('stats()');
run('tick()');
check("[B().fz,live('echo').length,stats()]",[3,oldCount,oldStats]);
run('clearWave(); const legacyWon=stats();load(save());tick();clearWave()');
check("[wave(),stats()]",[[],read('legacyWon')]);

// Обычная ночь. Шпиль не участвует и упокоенный маг не даёт опыт вторично.
run(`load(home);const mage=person('mage','Night');fallenDwarfDeath(mage);load(save());
  Game.time=NIGHT_START+2;nightTick(.05);nightTick(.05);const night=()=>Game.ghosts.filter(g=>g.fallen);
  night()[0].alpha=1;ghHoly(night()[0],Game.hero);ghHoly(night()[0],Game.hero);`);
const nightStats=read('stats()');
run('load(save());load(save());fallenNightTick()');
check('[night().length,night()[0].profession,night()[0].slain,ghHoly(night()[0],Game.hero),stats()]',[1,'mage',true,0,nightStats]);

// Сохранение зелёного огня до и после прекращения слежения за героем.
run(`const fireAtHero = fraction => {
    load(start); hp(fraction); B().cdF=0; B().atkT=9; rdBoss(B(),.05);
    foeShotsTick(.1);
  };
  const fire = () => Game.foeShots[0];
  const flight = () => Game.foeShots.map(s=>[s.x,s.y,s.gx,s.gy,s.t,s.dur,s.ph,s.tg===Game.hero.id]);
  fireAtHero(.5);
  const early=save(), fireHp=Game.hero.hero.hp;
  const shiftedShot=save();
  shiftedShot.units.unshift({type:'unknown',x:10,y:12});
  for(const n of [...shiftedShot.fo.fight,...shiftedShot.fo.shots]) if(n.target!==undefined)n.target++;`);
const flying=read('flight()');
run('load(shiftedShot);load(save())');
check('flight()',flying);
check('[B().fz,B().cdF,fire().ph,fire().tg===Game.hero.id]',[2,3.2,2,true]);
run('Game.hero.x+=2;foeShotsTick(.1)');
check('fire().gx===Game.hero.x',true);
run('foeShotsTick(.2);const late=save(),locked=fire().gx;load(late);Game.hero.x+=2;foeShotsTick(.05)');
check('[fire().gx===locked,fire().gx!==Game.hero.x,Game.hero.hero.hp===fireHp]',[true,true,true]);
run('Game.hero.x=locked;foeShotsTick(.06);const hitHp=Game.hero.hero.hp;load(save());foeShotsTick(1)');
check('[hitHp<fireHp,Game.hero.hero.hp===hitHp,Game.foeShots.length,save().fo.shots===undefined]',[true,true,0,true]);
run(`shiftedShot.fo.shots[0].target=0;load(shiftedShot);Game.hero.x+=2;foeShotsTick(.1);`);
check('[fire().tg,fire().gx===early.fo.shots[0].gx]',[0,true]);
run(`fireAtHero(.22);
  Game.foeShots.push({...fire(),vis:true,fix:true});
  const thirdFire=save();load(thirdFire);`);
check('[Game.foeShots.length,fire().ph,B().cdF]',[1,3,2]);
run(`const invalidShot=save();
  invalidShot.fo.shots=[null,{...fire(),vis:true},{...fire(),t:fire().dur},{...fire(),ph:5},{...fire(),gx:null}];
  load(invalidShot);`);
check('Game.foeShots.length',0);
run('delete thirdFire.fo.shots;load(thirdFire)');
check('[B().fz,Game.foeShots.length]',[3,0]);
console.log('OK: fire tracking, locked target, one impact, missing targets and legacy shots');
assert.deepEqual(errors,[]);
console.log('OK: distinct losses, party/deal HP, shield, partial and defeated wave, targets, legacy and village night');
console.log(JSON.stringify({initial,partial,after,oldCount,oldStats,nightStats,fightBytes:Buffer.byteLength(run('JSON.stringify(partial.fo.fight)'))}));
process.exit(0);
