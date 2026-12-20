'use strict';
// Combat time (seconds), in the authoritative simulation. Rendering never advances a roll.
const FROST_GUARD = Object.freeze({wind:.55,seek:1.5,straight:1,speed:4.6,push:1.65,disarm:5});
// Outer gate, after all strike decorators. A sure hit, a critical or an
// open target can deal damage before reaching the basic strike.
if(typeof strike==='function'){
  const attack=strike;
  strike=function(u,f){
    if(u?.frostDisarmUntil>Game.time||u?.frostFreezeUntil>Game.time)return;
    return attack(u,f);
  };
}
function frostClearCast(N){
  N.frostRoll=null; N.frostStorm=null;
}
function frostStepClear(x,y,nx,ny){
  const ax=Math.floor(x),ay=Math.floor(y),bx=Math.floor(nx),by=Math.floor(ny);
  return isWalkable(bx,by)&&(ax===bx||ay===by||isWalkable(ax,by)&&isWalkable(bx,ay));
}
function frostGuardStart(N,tg){
  const d=Math.hypot(tg.x-N.x,tg.y-N.y);
  if(d>7||N.st==='atk'||N.guardSpent||N.winT>0)return;
  N.guardSpent=true;
  N.frostRoll={age:0,dx:d?(tg.x-N.x)/d:N.face||1,dy:d?(tg.y-N.y)/d:0,hero:!!tg.hero};
  N.tel=null;N.ov=null;N.st='chase';N.atkT=9;N.hit=1;
  floater(N.x,N.y-2.8,'Ледяной щит','#bbf7ff');
}
function frostStagger(u,dx,dy){
  const now=Game.time;
  if(u.frostDisarmUntil>now||u.hero.downT||u.hero.stunUntil>now||u.hero.rollT>now)return false;
  let x=u.x,y=u.y;
  // Sweep in subtiles. Never land inside a wall or cut a blocked corner.
  for(let i=0;i<16;i++){
    const nx=x+dx*FROST_GUARD.push/16,ny=y+dy*FROST_GUARD.push/16;
    if(!frostStepClear(x,y,nx,ny))break;
    x=nx;y=ny;
  }
  heroStopUnit(u);
  u.hero.stunUntil=now+1.92;
  u.frostDisarmUntil=now+FROST_GUARD.disarm;
  u.proc=knockGen(u,x-u.x,y-u.y);
  floater(u.x,u.y-1.6,'Без атаки 5 с','#c2eeff');
  fxBurst(u.x*TILE,u.y*TILE-10,15,['#86d8f5','#defaff','#ffffff'],70,40,.48,1.3,125);
  return true;
}
function frostGuardTick(N,tg,dt){
  if(!N.frostRoll)frostGuardStart(N,tg);
  const r=N.frostRoll;
  if(!r)return false;
  const {wind,seek,straight,speed}=FROST_GUARD;
  N.fr='p2';N.cdA=Math.max(N.cdA,.7);
  const until=r.hero?wind+seek+straight:wind+seek;
  const end=Math.min(until,r.age+dt);
  while(r.age<end-1e-8){
    const tracking=r.age<wind+seek;
    const boundary=r.age<wind?wind:tracking?wind+seek:until;
    const step=Math.min(end-r.age,boundary-r.age,.045);
    const d=Math.hypot(tg.x-N.x,tg.y-N.y);
    if(tracking&&d>.001){r.dx=(tg.x-N.x)/d;r.dy=(tg.y-N.y)/d;}
    const moving=r.hero&&r.age>=wind;
    r.age=Math.min(boundary,r.age+step);
    if(!moving)continue;
    const nx=N.x+r.dx*speed*step,ny=N.y+r.dy*speed*step;
    if(!frostStepClear(N.x,N.y,nx,ny)){r.age=until;break;}
    N.x=nx;N.y=ny;N.face=r.dx<0?-1:1;
    if(Math.hypot(tg.x-nx,tg.y-ny)<.84&&tg.hero&&!(tg.hero.rollT>Game.time)){
      frostStagger(tg,r.dx,r.dy);
      r.age=until;break;
    }
  }
  if(r.age>=until-1e-8){N.frostRoll=null;N.fr='ready';N.cdA=1.1;}
  return true;
}
function frostCombat(N,tg,dt){
  if(!tg||neuUnitOut(tg)||N.st==='die'||N.winT>0){
    frostClearCast(N);N.guardSpent=false;return false;
  }
  if(neuFrostLook(N)==='B')return frostBlizzardTick(N,tg,dt);
  return frostGuardTick(N,tg,dt);
}
