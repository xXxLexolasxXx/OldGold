'use strict';
// node tests/fallen-roster-test.js
// Run the actual simulation scripts. Artwork and browser-only modules have their own tests.
const assert = require('node:assert/strict');
const {newSim} = require('./lib/sim');

function world(seed) {
  const {h, errors} = newSim(seed);
  const run = script => h.run(script);
  const read = expression => JSON.parse(run('JSON.stringify(' + expression + ')'));
  const check = (expression, expected = true) => assert.deepEqual(read(expression), expected, expression);
  run(`
    Game.time=DAY_LEN/2;
    const queue=()=>Game.fallenPending||[];
    const echoes=()=>Game.ghosts.filter(g=>g.fallen);
    const ordinary=()=>Game.ghosts.filter(g=>!g.fallen&&!g.kind&&!g.slain);
    const pendingRows=()=>queue().map(g=>[g.name,g.role,g.night]);
    const echoRows=()=>echoes().map(g=>[g.ename,g.profession]);
    const saveCopy=()=>JSON.parse(JSON.stringify(serializeGame()));
    const restoreCopy=data=>{const copy=JSON.parse(JSON.stringify(data));saveSanitize(copy);applySave(copy)};
    const loadAgain=()=>restoreCopy(saveCopy());
    const balance=()=>[Game.lostGnomes||0,skelCount(),ghostsCap()];
    const fixedRoll=(v,fn)=>{const random=Math.random;try{Math.random=()=>v;return fn()}finally{Math.random=random}};
    const resident=(role,name)=>{const u=spawnUnit(role,13,14);u.fam=null;u.cname=name;return u};
    const foe=()=>({x:13,y:14,z:15});
    const tower=()=>{Game.raiders=[];Game.foe={tiers:{open:0,n:1,fallen:[],as:{tr:{st:'rant'},wk:[],deals:[]}}}};
  `);
  return {run, read, check, restore:data=>{h.ctx.incomingSave=data;run('restoreCopy(incomingSave)')}, done:()=>assert.deepEqual(errors,[])};
}

function roster() {
  const {run, read, check, done}=world(22);
  const npc=('serf builder woodcutter carpenter stonemason farmer miller baker miner smelter breeder butcher tanner '+
    'armorer enchanter hopgrower brewer herder stableman carter gm_warrior gm_archer gm_rogue gm_mage '+
    'warrior archer rogue mage fisher healer kid lamplighter scribe').split(' ');
  const extra=['barbarian','druid','paladin','monk','bard','priest'];
  assert.deepEqual(read('Object.keys(UNIT_TYPES).filter(type=>type!=="hero"&&isPerson({type})).sort()'),npc.slice().sort());
  assert.deepEqual(read('Object.keys(GCLS).filter(k=>GCLS[k].guild).sort()'),extra.slice().sort());
  // The six advanced classes are compatibility fixtures, not extra village jobs.
  // Read names before calling a death handler, independently of the Echo helper.
  run(`
    const fallenRoster=[], expectedRoster=[];
    const roles=${JSON.stringify([...npc,...extra])};
    for (const [i,role] of roles.entries()) {
      const cls=GCLS[role], type=cls?.guild||role;
      const u=spawnUnit(type,12+i%13,14+Math.floor(i/13));
      let name;
      if(role==='lamplighter'){asMakeLamp(u,8);name=AS_LAMP.name}
      else if(role==='scribe'){spyMakeScribe(u);name=SPY_NAME}
      else if(role.startsWith('gm_')){u.gm=i+1;name=u.gmName='Глава '+i}
      else if(cls){name='Рекрут '+i;u.rec={cls:role,lvl:1,xp:0,guild:0,order:'hold',train:0,name}}
      else if(u.fam){name=u.fam.n+' '+u.fam.r}
      else {name=u.cname='Житель '+i}
      fallenRoster.push(u);
      expectedRoster.push([name,role]);
    }
    // Two different residents may legitimately share the very same name and job.
    for(let i=0;i<2;i++){
      const u=resident('fisher','Тёзка');u.x+=i;
      fallenRoster.push(u);expectedRoster.push(['Тёзка','fisher']);
    }
  `);
  const source=read('expectedRoster');
  const scheduled=source.map(row=>[...row,0]);
  run(`
    for(const u of fallenRoster){removeGroundVictim(u);fallenDwarfDeath(u);removeGroundVictim(u)}
    const toll=Game.lostGnomes;
    const livingRoles=()=>Game.units.filter(u=>!u.dead).map(u=>u.type).sort();
    fallenNightTick();
  `);
  assert.deepEqual(read('pendingRows()'),scheduled,'pre-death identity / first night');
  check('fallenRoster.every(u=>u.dead) && !echoes().length');
  check('toll===(fallenRoster.length-1)*dif().lossW'); // carter is excluded from threat
  const cost=read('balance()');
  const survivors=read('livingRoles()');
  run('const daytime=saveCopy();restoreCopy(daytime);loadAgain();');
  assert.deepEqual(read('pendingRows()'),scheduled,'daytime save');
  check('balance()',cost);
  check('livingRoles()',survivors);
  check('!echoes().length && Game.units.every(u=>Game.unitMap.get(u.id)===u)');
  run(`
    Game.noGrace=true;
    const yard=placeBuilding('graveyard',6,4,true);
    Game.time=DAY_LEN+EVE_LEN-5;nightTick(.5);
    ghostsSpawn(ghostsCap()+1);
    const ambient=ordinary().slice(), bones=Game.skels.slice();
  `);
  check('!echoes().length && ordinary().length===ghostsCap() && Game.skels.length===skelCount() && Game.skels.length>0');
  run(`
    Game.time=NIGHT_START+2;nightTick(.05);nightTick(.05);fallenNightTick();ghostsSpawn(5);
  `);
  check('!queue().length && ambient.every(g=>ordinary().includes(g)) && bones.every(s=>Game.skels.includes(s))');
  check('ordinary().length===ghostsCap() && Game.skels.length===bones.length && echoes().every(g=>g.rev&&g.fromGy)');
  assert.deepEqual(read('echoRows()'),source,'first night NPC and class identities');
  check('balance()',cost);
  run(`
    // Give the two namesakes different health so that a dropped/duplicated record is visible.
    const twins=echoes().slice(-2);twins[0].hp=11;twins[1].hp=24;
    const active=saveCopy();
    restoreCopy(active);loadAgain();fallenNightTick();
  `);
  assert.deepEqual(read('echoRows()'),source,'active save');
  check('echoes().slice(-2).map(g=>g.hp)',[11,24]);
  // Reload in another world so no live unit or previous ghost object can mask a missing field.
  const reopened=world(23);
  reopened.restore(read('active'));
  reopened.run('fallenNightTick();loadAgain();fallenNightTick()');
  reopened.check('echoRows()',source);
  reopened.check('echoes().slice(-2).map(g=>g.hp)',[11,24]);
  reopened.check('!queue().length && Game.skels.length===skelCount() && ordinary().length===ghostsCap()');
  reopened.check('balance()',cost);
  reopened.done();
  run('nightTick(.05)');
  check('!queue().length && Game.skels.length===bones.length && ordinary().length===ghostsCap()');
  check('balance()',cost);
  run(`
    const next=resident('healer','Ночной лекарь');
    fallenDwarfDeath(next);fallenNightTick();loadAgain();
  `);
  check('pendingRows()',[['Ночной лекарь','healer',1]]);
  assert.deepEqual(read('echoRows()'),source,'a night death must wait');
  run(`
    Game.time=NIGHT_START+cycleAt(Game.time).nl+1;
    for(let i=0;i<90;i++)ghostsTick(.2);
    const dawn=resident('fisher','Рассвет');
    fallenDwarfDeath(dawn);fallenNightTick();loadAgain();
  `);
  check('echoRows()',[]);
  check('pendingRows()',[['Ночной лекарь','healer',1],['Рассвет','fisher',1]]);
  run('Game.time=CYCLE+NIGHT_START+1;fallenNightTick();fallenNightTick();loadAgain();fallenNightTick()');
  check('echoRows()',[['Ночной лекарь','healer'],['Рассвет','fisher']]);
  check('pendingRows()',[]);
  done();
}

function twilight() {
  const {run, read, check, done}=world(22);
  run(`
    Game.noGrace=true;
    placeBuilding('graveyard',6,4,true);
    fallenDwarfDeath(resident('fisher','Вечер'));
    Game.time=DAY_LEN+EVE_LEN-5;nightTick(.5);
    fixedRoll(.1,()=>ghostsSpawn(ghostsCap()));
    const natural=()=>Game.ghosts.filter(g=>!g.fallen&&g.kind!=='reaper');
    const appearance=()=>natural().map(g=>[g.kind||'ordinary',g.look,g.rag,g.hp,g.x,g.y]);
    const bones=()=>Game.skels.map(s=>[s.hx,s.hy]);
    const firstGhost=ordinary()[0];
    firstGhost.hp=13;firstGhost.tg=Game.hero.id;firstGhost.atkU=Game.hero;
    const dusk=saveCopy();
  `);
  check('!isNightNow() && isEveningNow() && Game.entNight===nightIndex()');
  check('natural().some(g=>g.kind==="banshee") && ordinary().length===ghostsCap() && bones().length>0');
  const original=read('[appearance(),bones(),pendingRows(),echoRows()]');
  run('restoreCopy(dusk);loadAgain()');
  check('[appearance(),bones(),pendingRows(),echoRows()]',original);
  check('ordinary()[0].atkU===Game.hero && ordinary()[0].tg===Game.hero.id');
  run(`
    const invalid=saveCopy();
    invalid.units.unshift({type:'unknown-type',x:10,y:11});
    for (const g of invalid.night.ambient) for(const key of ['targetUnit','strikeUnit']) if(g[key]!=null)g[key]++;
    restoreCopy(invalid);
  `);
  check('ordinary()[0].atkU===Game.hero && ordinary()[0].tg===Game.hero.id');
  run('Game.time=NIGHT_START+2;fallenNightTick();loadAgain();fallenNightTick()');
  check('[appearance(),bones()]',original.slice(0,2));
  check('!queue().length && echoes().length===1 && echoes()[0].ename==="Вечер"');
  run(`
    // An empty evening is an explicit result, not a request for a new roll.
    const empty=saveCopy();empty.night.ambient=[];
    const oldSpawn=ghostsSpawn;let rolls=0;
    ghostsSpawn=function(n){rolls++;return oldSpawn(n)};
    try {restoreCopy(empty);loadAgain()} finally {ghostsSpawn=oldSpawn}
  `);
  check('!rolls && !natural().length && echoes().length===1 && Game.skels.length>0');
  run(`
    const legacy=saveCopy();
    delete legacy.night.ambient;
    ghostsSpawn=function(n){rolls++;return oldSpawn(n)};
    try {restoreCopy(legacy);loadAgain()} finally {ghostsSpawn=oldSpawn}
  `);
  check('rolls===1 && echoes().length===1 && Game.skels.length>0 && ordinary().length<=ghostsCap()');
  done();
}

function losses() {
  const {run, read, check, done}=world(58);
  const seen=[];
  let due=0;
  function route(label,code,rows) {
    run('{'+code+'}');
    seen.push(...rows);
    assert.deepEqual(read('pendingRows()'),seen.map(row=>[...row,due]),label);
  }
  route('plague',`const u=resident('healer','Чума');u.food=0;u.ill={k:'pox',s:1};fixedRoll(0,()=>sickCheck(u,Game.time,Game.units))`,[['Чума','healer']]);
  route('pet defence',`const u=resident('fisher','Утка');
    fixedRoll(.9,()=>{const gen=petAvengeGen(u,{x:u.x,y:u.y,state:'roam'},{kind:'duck'});while(!gen.next(true).done){}})`,[['Утка','fisher']]);
  route('campaign collapse',`const u=resident('miner','Обвал');u.y=6;
    const camp={flags:{wave:{y:8}}};camp2WaveTick(camp,.5)`,[['Обвал','miner']]);
  const prior=read('balance()');
  route('old age',`const u=resident('fisher','Старость');u.fam={a:87,n:'Долгий',r:'Век',kn:[]};famPassAway(u)`,[['Долгий Век','fisher']]);
  check('balance()',prior);
  run('Game.time=NIGHT_START+2;fallenNightTick();fallenNightTick()');
  const day=seen.splice(0);
  check('echoRows()',day);
  due=1;
  for(const kind of ['tree','water','rock']) {
    route(kind,`entTakes(newEnt({...foe(),${kind}:true}),resident('builder','${kind}'))`,[[kind,'builder']]);
  }
  route('ghost',"ghTakes(foe(),resident('armorer','Тень'))",[['Тень','armorer']]);
  route('bat',"batTakes(foe(),resident('brewer','Мышь'))",[['Мышь','brewer']]);
  route('owl',"owlTakes(foe(),{u:resident('miller','Сова')})",[['Сова','miller']]);
  route('skeleton',"skTakes(foe(),resident('tanner','Скелет'))",[['Скелет','tanner']]);
  for(const f of ['resolveFight','skelResolve']){
    route(f+' multiple deaths',`const fighters=[resident('carpenter','${f} А'),resident('farmer','${f} Б')];
      for(const u of fighters)u.brk={kind:'fight'};
      Game.nightTake=null;fixedRoll(0,()=>${f}(newEnt({...foe(),fighters})))`,
      f==='resolveFight'?[[f+' А','carpenter'],[f+' Б','farmer']]:[[f+' Б','farmer'],[f+' А','carpenter']]);
  }
  run('tower()');
  route('fallen lamplighter',"const u=resident('lamplighter','Не то имя');asMakeLamp(u,10);asLampDown(u)",[['Ойвин Фитиль','lamplighter']]);
  route('liberated captive',"const u=resident('archer','Пленник');u.freed=1;u.rec={name:'Стрела',cls:'archer'};asFreedFall(u)",[['Стрела','archer']]);
  route('pact',`const u=resident('mage','Сделка');u.freed=1;u.rec={name:'Свет',cls:'mage'};asDealApply({pris:true,malgor:'weak'},[])`,[['Свет','mage']]);
  route('betrayal',`const P=resident('rogue','Пим');P.pim=2;const victim=resident('warrior','Страж');
    victim.rec={name:'Клинок',cls:'warrior'};spyBetray(P)`,[['Клинок','warrior']]);
  const before=read('[balance(),Game.chronPend?.length||0]');
  route('scribe falls',`const P=resident('scribe','Писарь');spyMakeScribe(P);spyFall(P);spyFall(P)`,[['Пим Чернилкин','scribe']]);
  check('[balance(),Game.chronPend?.length||0]',before);
  run('fallenNightTick()');
  check('echoRows()',day);
  run(`
    Game.time=NIGHT_START+cycleAt(Game.time).nl+1;
    for(let i=0;i<90;i++)ghostsTick(.2);
    Game.time=CYCLE+NIGHT_START+2;fallenNightTick();fallenNightTick();
  `);
  assert.deepEqual(read('echoRows()'),seen,'night losses return once on the following night');
  check('pendingRows()',[]);
  done();
}

function survivors() {
  const {run,check,done}=world(71);
  run(`
    const before=balance();
    const h=Game.hero;
    hlDown(h,'test');hlRespawn(h,'test');
    const guard=resident('warrior','Оглушённый');guard.rec={name:'Оглушённый',cls:'warrior',lvl:1,hp:3};
    neuHurtUnit(guard,8);
    const goat=resident('goat','Коза');fallenDwarfDeath(goat);
    const served=Game.units.filter(u=>u.type==='serf'&&!u.dead&&!u.inside).length;
    dilApply({people:-1},[]);
    const L=resident('lamplighter','Домой');asMakeLamp(L,5);
    const archive=resident('scribe','Архив');spyMakeScribe(archive);
    Game.foe={defeated:true};
    const finish=gen=>{for(let n=0;n<40;n++)if(gen.next(true).done)return;throw Error('generator did not finish')};
    finish(asLampGen(L));finish(spyScribeGen(archive));
    const leaver=resident('serf','Ушёл');mdOf(leaver).m=0;
    const departure=mdLeaveGen(leaver,{left:0});departure.next();leaver.x=MAP_W-2;departure.next(true);
    tower();
    const pardoned=resident('scribe','Прощённый');spyMakeScribe(pardoned);spyForgive();
    const spy=Game.units.find(u=>u.pim===2&&!u.dead);spyVanish(spy);
    Game.time=NIGHT_START+2;fallenNightTick();
  `);
  check('!h.dead && !guard.dead && guard.downUntil>DAY_LEN/2 && goat.dead');
  check('L.dead && archive.dead && leaver.dead && pardoned.dead && spy.dead');
  check('served===Game.units.filter(u=>u.type==="serf"&&!u.dead&&!u.inside).length+1');
  check('!queue().length && !echoes().length && JSON.stringify(balance())===JSON.stringify(before)');
  done();
}

roster();
twilight();
losses();
survivors();
console.log('OK: 33 NPC roles, 6 advanced class fixtures, real losses and departures, saves, namesakes, dawn and simultaneous night populations.');
process.exit(0);
