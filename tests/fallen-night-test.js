'use strict';
const assert = require('node:assert/strict');
const {newSim} = require('./lib/sim');
const game = newSim(41).h;
const run = code => game.run(code);
function expect(code, expected) { assert.deepEqual(JSON.parse(run('JSON.stringify('+code+')')), expected, code); }
run(`const remember = () => JSON.parse(JSON.stringify(serializeGame()));
 const spirits = () => Game.ghosts.filter(g=>g.fallen);
 const entries = () => Game.fallenPending || [];
 const resident = (role, name, x=12) => {const u=spawnUnit(role,x,14);u.fam=null;u.cname=name;return u;};
 Game.time=30;
 {const lost=resident('woodcutter','А'), mate=resident('mage','Б',15);
 removeGroundVictim(lost); removeGroundVictim(lost); fallenDwarfDeath(lost);
 ghTakes({x:15,y:14},mate);
 const cart=resident('carter','В'); fallenDwarfDeath(cart);
 const goat=resident('goat','Тестовая коза'); fallenDwarfDeath(goat);
 const leaving=resident('serf','Ушёл'); removeUnit(leaving);
 const old=resident('farmer','Г');old.fam={a:84,old:false,n:'Г',r:'Старший',kn:[]};famPassAway(old);
 const hero=Game.hero; hlDown(hero,'test');hlRespawn(hero,'test');
 fallenNightTick();}`);
expect('entries().map(e=>[e.name,e.role,e.night])', [['А','woodcutter',0],['Б','mage',0],['В','carter',0],['Г Старший','farmer',0]]);
expect('spirits().length', 0);
run(`const roster=Game.units.slice(), chronBefore=JSON.stringify(Game.chronPend);
 const beforeNight=remember();`);
expect('Game.units.length===roster.length && roster.every((u,i)=>Game.units[i]===u && Game.unitMap.get(u.id)===u)',true);
expect('JSON.stringify(Game.chronPend)===chronBefore',true);
run('applySave(beforeNight)');
expect('JSON.stringify(Game.chronPend)===chronBefore',true);
run('chronFlushDeaths();const chronCount=Game.chron.lost;chronFlushDeaths()');
expect('chronCount>0&&Game.chron.lost===chronCount',true);
expect('entries().length',4);
expect('beforeNight.units.filter(u=>u.y===14 && (u.type==="woodcutter" && u.x===12 || u.type==="mage" && u.x===15)).every(u=>u.dead)',true);
expect('Game.units.some(u=>!u.dead && u.y===14 && (u.type==="woodcutter" && u.x===12 || u.type==="mage" && u.x===15))',false);
run('Game.time=NIGHT_START+2; nightTick(.05); nightTick(.05);');
expect('spirits().map(g=>[g.ename,g.profession])',[['А','woodcutter'],['Б','mage'],['В','carter'],['Г Старший','farmer']]);
expect('entries().length',0);
run(`const a=spirits()[0];a.alpha=1;
 ghHurt(a,Game.hero,3,'physical','test'); ghostStrike(a,Game.hero);
 const hurt=a.hp; const saveActive=remember(); applySave(saveActive);`);
expect('spirits().length',4);
expect('spirits()[0].hp===hurt && spirits()[0].atkU===Game.hero && spirits()[0].tg===Game.hero.id',true);
run(`const damaged=remember(), aimed=damaged.night.fallen[0], other=damaged.night.fallen[1];
 damaged.units.unshift({type:'unknown-profession',x:12,y:12});
 aimed.targetUnit++;aimed.strikeUnit++;other.targetUnit=0;other.strikeUnit=0;
 saveSanitize(damaged);applySave(damaged);`);
expect('spirits()[0].atkU===Game.hero && spirits()[0].tg===Game.hero.id && !spirits()[1].atkU && !spirits()[1].tg',true);
run(`const current=spirits()[0];ghHoly(current,Game.hero);ghHoly(current,Game.hero);
 const died=Game.ghostSlain; const repeat=resident('builder','Д');
 fallenDwarfDeath(repeat);fallenNightTick();`);
expect('spirits()[0].slain',true);
expect('entries().map(e=>[e.name,e.night])',[['Д',1]]);
run('applySave(remember());fallenNightTick()');
expect('spirits().filter(g=>!g.slain).length',3);
run('Game.time=NIGHT_START+cycleAt(Game.time).nl+1;for(let i=0;i<100;i++)ghostsTick(.2);fallenNightTick();');
expect('spirits().length',0);
run('const dawn=resident("smelter","Е");fallenDwarfDeath(dawn);fallenNightTick();');
expect('entries().map(e=>e.night)',[1,1]);
run(`Game.time=CYCLE+NIGHT_START+1;
 const yard=placeBuilding('graveyard',6,4,true);for(let i=0;i<3;i++)fallenNightTick();`);
expect('spirits().map(g=>g.ename)',['Д','Е']);
expect('spirits().every(g=>g.fromGy&&g.x>=yard.x&&g.x<yard.x+yard.w)',true);
run('const legacy=remember();delete legacy.night.fallen;delete legacy.night.pendingFallen;applySave(legacy);fallenNightTick();');
expect('entries().length+spirits().length',0);
run(`
 globalThis.FantasyEchoPolish={frames:20,residentSprite:(role,pose,frame)=>({role,pose,frame})};
 Game.time=DAY_LEN/2;
 fallenDwarfDeath(resident('stonemason','Диссольв'));
 Game.time=NIGHT_START+2;
 fallenNightTick();
 const youngEcho=spirits()[0];
 youngEcho.alpha=.35;
 ghHurt(youngEcho,Game.hero,youngEcho.hp,'holy','test');
 const atDeath=fallenNightSprite(youngEcho,Game.time,false,false);
 applySave(remember());
 const restoredShade=spirits()[0];
 const afterLoad=fallenNightSprite(restoredShade,Game.time,false,false);
 ghostsTick(.35);
 const halfFade=fallenNightSprite(restoredShade,Game.time,false,false);
`);
expect('[atDeath.pose,atDeath.frame,afterLoad.frame,halfFade.frame]', ['out',0,0,10]);

run(`
 function probeSkeletonCarry(sink) {
  Game.skels = [];
  Game.time = NIGHT_START + 2;
  const captive = resident('builder','Ноша',6);
  const carrier = skelRise(5.053,5.049);
  carrier.k = 1; carrier.state = 'roam';
  skTakes(carrier,captive);
  carrier.t = 1.1;
  if (sink) {
   carrier.t = SK_T[8] + .2;
   skGrabTick(carrier,.05);
   skeletonsTick(.8);
  }
  const pick = s => [s.state,s.vsnap?.id,s.t,s.k,s.face,s.phase,s.hx,s.hy,skelLook(s)];
  const before = pick(carrier);
  applySave(remember());
  const restored = Game.skels[0];
  return restored != null && JSON.stringify(pick(restored)) === JSON.stringify(before);
 }
`);
expect('probeSkeletonCarry(false)&&probeSkeletonCarry(true)',true);

async function checkArtworkReadiness() {
 const readFile = require('node:fs').readFileSync;
 const vm = require('node:vm');
 const canvas = (width, height) => {
  const context = {
   drawImage(){}, translate(){}, rotate(){}, scale(){}, save(){}, restore(){},
   putImageData(pixels) { assert.equal(pixels.data.length, width * height * 4); },
   createImageData(w,h) { return {width:w,height:h,data:new Uint8ClampedArray(w * h * 4)}; },
  };
  return {width,height,getContext:()=>context};
 };
 const host = vm.createContext({window:{},atob,mkCanvas:canvas,OUTFIT:{serf:{}}});
 for (const file of ['world/echoart','fantasy-dwarf-workwear','fantasy-echo-pose-bank','fantasy-echo-polish']) {
  vm.runInContext(readFile(require.resolve('../js/'+file+'.js'),'utf8'),host);
 }
 const art=host.window.FantasyEchoPolish;
 const roles=['builder','woodcutter','stonemason','smelter','farmer'];
 for(const role of roles) assert.equal(art.residentSprite(role,'hov',0).approvedEcho,'g'+role);
 const builder=art.residentSprite('builder','hov',0);
 for(const key of ['gmissing','hunknown','runknown']) assert.equal(host.ecSprite({key},'hov',0),builder);
 const npc=JSON.parse(run("JSON.stringify(Object.keys(UNIT_TYPES).filter(k=>!UNIT_TYPES[k].animal&&k!=='hero'))"));
 const classes=JSON.parse(run('JSON.stringify(Object.keys(GCLS))'));
 const roster=Array.from(new Set([...npc,...classes]));
 const images=new Set();
 for(const role of roster){
  const sprite=art.residentSprite(role,'hov',0);
  assert.equal(art.residentArtKey(role),'g'+role,role);
  assert.equal(sprite.echoVariant||sprite.approvedEcho,'g'+role,role);
  if(classes.includes(role))for(const p of ['h','r'])assert.equal(host.ecSprite({key:p+role},'hov',0),sprite);
  images.add(sprite);
 }
 assert.equal(images.size,roster.length);
 const professions=Array.from(vm.runInContext('Object.keys(EC_TOOL)',host));
 const variants=professions.filter(role=>!roles.includes(role));
 assert.equal(variants.length,16);
 for(const role of variants){
  const key='g'+role,cv=art.residentSprite(role,'hov',0);
  assert.equal(art.residentArtKey(role),key);
  assert.equal(cv.echoVariant,key);
  assert.equal(cv.approvedEcho,undefined);
  assert.equal(host.ecSprite({key},'hov',0),cv);
  assert.notEqual(cv,builder);
 }
 assert.equal(new Set(professions.map(role=>art.residentSprite(role,'hov',0))).size,professions.length);
 assert.deepEqual(Array.from(await art.approvedReady).sort(),roles.map(role=>'g'+role).sort());
}
// The normal game UI leaves recurring timers live in a simulation host.
checkArtworkReadiness().then(()=>{
 console.log('OK: next night, real losses, dawn, departures, hero, cart, age, animals, graves, combat, saves, no duplicates, legacy saves and immediate approved artwork.');
 process.exit(0);
},error=>{console.error(error);process.exit(1);});
