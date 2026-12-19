'use strict';
/* Full-body fairy2 art. New torso/legs/arms/hands/weapon, native gameplay rig only.
   Visual sampling is a half-world-pixel grid. Native simulation and death recipes
   are deliberately outside this render-only module. */
(() => {
 if(globalThis.FantasyPublishedHaunts)return;
 const raw={noon:fzNoonPx,ban:fzBansheePx,les:fzLeshyPx,kik:fzKikPx,vod:fzVodPx,rus:fzRusPx};
 const sizes={noon:[60,88,30,80],ban:[64,84,32,30],les:[36,50,18,48],kik:[26,32,13,30],vod:[30,28,15,26],rus:[22,30,11,28]};
 class PixelCache extends Map{
  constructor(maxEntries,maxBytes){super();this.maxEntries=maxEntries;this.maxBytes=maxBytes;this.bytes=0;this.hits=0;this.misses=0;}
  cost(v){return v.width*v.height*4+(v.fzSol?.byteLength||0)+(v.hauntLive?v.hauntLive.width*v.hauntLive.height*4:0)+(v.waterRGBA?.byteLength||0)+(v.hauntLive?.waterRGBA?.byteLength||0);}
  get(k){const v=super.get(k);if(v){this.hits++;super.delete(k);super.set(k,v);}return v;}
  set(k,v){this.delete(k);this.misses++;super.set(k,v);this.bytes+=this.cost(v);while(this.size>this.maxEntries||this.bytes>this.maxBytes)this.delete(this.keys().next().value);return this;}
  delete(k){const v=super.get(k);if(v)this.bytes-=this.cost(v);return super.delete(k);}
  clear(){super.clear();this.bytes=0;}
 }
 const nativeSprite=fzPxSprite,nativeBanArt=fzBansheeArt,nativeLive=fzLive,nativeDrawList=fairy2DrawList,cache=new PixelCache(512,24*1024*1024),displayCache=new PixelCache(256,8*1024*1024);let down=new WeakMap(),rawMode=false,activeView='S',activeCorrection=false;
 const headings=['S','SE','E','NE','N','NW','W','SW'],views=['S','SE','E','NE','N','NE','E','SE'];
 const actorMeta=new WeakMap(),actorMotion=new WeakMap(),pinned=new WeakMap();
 const phaseSteps={noon:.5,ban:1,les:.5,kik:1/3,vod:1/3,rus:1/3};
 function normalize(kind,args){
  const finite=x=>Number.isFinite(Number(x))?Number(x):0;
  const phase=(v,period)=>((Math.round(v*FZ_N/period)%FZ_N+FZ_N)%FZ_N)*period/FZ_N;
  return[Math.round(clamp(finite(args[0]),0,2)*12)/12,phase(finite(args[1]),phaseSteps[kind]*12),Number(args[2])>=0?phase(finite(args[2]),6):-1];
 }
 function context(direction,nativeFace,fn){const n=headings.indexOf(direction),i=n<0?0:n,old=[activeView,activeCorrection];activeView=views[i];activeCorrection=(i>=5)!==(nativeFace<0);try{return fn();}finally{[activeView,activeCorrection]=old;}}
 function waterFlip(data,w,h){const out=new Uint8ClampedArray(data.length);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const a=(y*w+x)*4,b=(y*w+w-1-x)*4;for(let q=0;q<4;q++)out[b+q]=data[a+q];}return out;}
 function mirror(cv){
  const out=canvas(cv.width,cv.height),c=out.getContext('2d',{willReadFrequently:!!cv.waterRGBA});
  if(cv.waterRGBA){out.waterRGBA=waterFlip(cv.waterRGBA,cv.width,cv.height);c.putImageData(new ImageData(out.waterRGBA,cv.width,cv.height),0,0);}
  else{c.imageSmoothingEnabled=false;c.translate(out.width,0);c.scale(-1,1);c.drawImage(cv,0,0);}
  out.fzO=cv.fzO?.slice();out.fzPx=true;return out;
 }
 function viewPose(kind,args){return pose(kind,args).map((q,i)=>{const a=q.a.slice(),h=q.h.slice(),b=q.b.slice(),side=i?1:-1,x=Math.abs(a[0]);if(activeView==='E'){a[0]=i?-x*.18:x*.10;a[1]-=i?0:.5;}else if(activeView==='SE'){a[0]=i?-x*.48:x*.55;a[1]-=i?0:.35;}else if(activeView==='NE'){a[0]=side*x*.68;a[1]-=i?0:.35;}if(activeCorrection){h[0]*=-1;b[0]*=-1;}const sourceA=activeCorrection?-q.a[0]:q.a[0];b[0]+=(a[0]-sourceA)*.55;b[1]+=(a[1]-q.a[1])*.5;return{...q,a,b,h};});}
 function headingOf(o){if(pinned.has(o))return pinned.get(o);const r=actorMotion.get(o);let x=Number(o.x)||0,y=Number(o.y)||0,dx=r?x-r.x:0,dy=r?y-r.y:0;
  const meta=actorMeta.get(o),kind=meta?.kind,placement=kind==='vod'?waterWellAnchor(meta?.pond):null;if(placement){x=placement.x;y=placement.y+.1;dx=r?x-r.x:0;dy=r?y-r.y:0;}let unit=Number.isFinite(o.tgt)?Game.unitMap?.get(o.tgt):o.hit?.u;if(kind==='vod'&&!unit)unit=o.hit?.u;
  // Stationary spirits face an already affected listener/cutter or existing gift.
  // These are native simulation facts, not newly selected AI targets.
  if(!unit&&kind==='rus'&&o.state==='sing')unit=Game.units.find(u=>u._lure&&!u.dead&&!u.inside&&Math.hypot(u.x-x,u.y-y)<=9);
  if(!unit&&kind==='les'&&o.state==='angry')unit=Game.units.find(u=>u.type==='woodcutter'&&u.fzWander>Game.time&&!u.dead&&!u.inside&&Math.hypot(u.x-x,u.y-y)<=26);
  const point=unit||(kind==='vod'&&o.hit?.p?{x:o.hit.p.x+.5,y:o.hit.p.y+.5}:o.hit?.p)||(kind==='les'&&o.state==='calm'?o.gift:null);
  if(point&&['chase','come','haunt','grab','sing','angry','calm'].includes(o.state)){dx=point.x-x;dy=point.y-y;}
  if(Math.hypot(dx,dy)<.001&&Number.isFinite(o.tx)&&Number.isFinite(o.ty)){dx=o.tx-x;dy=o.ty-y;}
  let index=r?.index??(o.face<0?6:o.face>0?2:0);if(Math.hypot(dx,dy)>.003){const a=Math.atan2(dx,dy)/(Math.PI/4),next=(Math.round(a)+8)%8,delta=Math.abs(((a-index+12)%8)-4);if(!r||delta>.59)index=next;}
  actorMotion.set(o,{x,y,index});return headings[index];
 }
 fairy2DrawList=function(list,c,...bounds){const F=Game.fairy2;if(F){const add=(o,kind,flip)=>{if(o)actorMeta.set(o,{kind,flip});};add(F.les,'les',false);add(F.noon,'noon',true);for(const o of F.wolves||[])add(o,'wolf',true);for(const o of F.kik||[])add(o,'kik',true);for(const o of F.ban||[])add(o,'ban',true);if(F.pond?.vod)actorMeta.set(F.pond.vod,{kind:'vod',flip:true,pond:F.pond});add(F.pond?.rus,'rus',false);for(const pond of F.wp||[])if(pond.vod)actorMeta.set(pond.vod,{kind:'vod',flip:true,pond});}return nativeDrawList(list,c,...bounds);};
 // Match only the current published well artwork; legacy/unloaded wells keep native placement.
 function waterWellSpec(pond){
  if(!pond?.well||typeof FantasyPublishedArt==='undefined')return null;
  const b=Game.buildings.find(q=>q.id===pond.well&&!q.removed&&q.state==='done'),art=FantasyPublishedArt.images?.well;
  if(!b||!art)return null;
  const spr=buildingSprite('well',b.rot||0,b.level||1,undefined,b.hv||0),box=spr._artBox;
  if(!box||spr._publishedArtSource!=='png:well')return null;
  const bounds=art.bounds,px=box[0]+(638-bounds[0])/bounds[2]*box[2],py=box[1]+(900-bounds[1])/bounds[3]*box[3];
  return{x:(b.x*TILE-spr.padx+px)/TILE,y:(b.y*TILE-spr.top+py-4)/TILE,depth:b.y+b.h+.001,b,spr};
 }
 function waterWellAnchor(pond){const a=waterWellSpec(pond);return a?{x:a.x,y:a.y,depth:a.depth}:null;}
 let waterUpperActor=null;
 function waterWellUpper(c,pond,draw){
  const a=waterWellSpec(pond);if(!a)return;
  const prior=waterUpperActor;waterUpperActor=pond.vod;try{draw();}finally{waterUpperActor=prior;}
  // Restore the actual front rim from the same cached well sprite, without a
  // guessed opaque polygon, extra image generation, or per-frame readback.
  const{b,spr}=a,k=spr.canvas.height/spr.h,cut=Math.floor((spr._artBox[1]+spr._artBox[3]*.70)*k),ox=b.x*TILE-spr.padx,oy=b.y*TILE-spr.top;
  c.save();c.imageSmoothingEnabled=false;c.beginPath();c.rect(Math.round(a.x*TILE)-16,Math.round(a.y*TILE+4)-30,32,70);c.clip();
  c.drawImage(spr.canvas,0,cut,spr.canvas.width,spr.canvas.height-cut,ox,oy+cut/k,spr.w,spr.h-cut/k);c.restore();
 }
 function waterReady(){return !!assets.palettes.vod&&!!assets.heads.vod&&['S','SE','E','NE','N'].every(v=>assets.views[v]?.vod);}
 const waterShown=new WeakMap(),waterMirror=new WeakMap(),waterLoads=new WeakMap(),waterCargoShown=new WeakMap();
 let waterPending=null;
 // Ownership comes from the actual fzLive actor, never from shared draw depth.
 fzLive=function(o,get){
  const meta=actorMeta.get(o);if(!meta){waterPending=null;return nativeLive(o,get);}
  const direction=headingOf(o),face=meta.flip?(o.face||1):1;
  if(meta.kind!=='vod'||!waterReady()){waterPending=null;return context(direction,face,()=>nativeLive(o,get));}
  return context(direction,face,()=>{
   let frame=nativeLive(o,()=>{
    const cv=get();
    if(cv){
     const level=o.state==='grab'?fzLv(Math.min(1,o.t/1.8),.17,.8):0,args=normalize('vod',[level,fzPhase(o.ph,6)/3,-1]);
     const hand=waterArms(args)[1].h;
     waterShown.set(o,{direction,face,args,grabbing:o.state==='grab'&&!o.dying,hand:[hand[0]*(activeCorrection?-1:1)*face,hand[1]]});
    }
    return cv;
   });
   const shown=waterShown.get(o);
   if(frame&&shown&&(shown.face<0)!==(face<0)){
    let mirrored=waterMirror.get(frame);
    if(!mirrored){mirrored=mirror(frame);if(frame.fine!==undefined)mirrored.fine=frame.fine;waterMirror.set(frame,mirrored);}
    frame=mirrored;
   }
   waterPending={actor:o,frame,shown,pond:meta.pond};return frame;
  });
 };
 const nativeWaterDraw=fzDrawHi;
 fzDrawHi=function(c,cv,x,y,alpha,face,dy){
  const pending=waterPending;waterPending=null;
  if(pending?.actor===waterUpperActor){c.save();c.beginPath();c.rect(Math.round(x*TILE)-16,Math.round(y*TILE+dy)-28,32,20);c.clip();nativeWaterDraw.apply(this,arguments);c.restore();}
  else nativeWaterDraw.apply(this,arguments);
  if(pending?.frame===cv&&(!pending.pond?.well||!waterWellAnchor(pending.pond)||pending.actor===waterUpperActor))waterCargo(c,pending,x,y,dy);
 };
 function waterCargo(c,{actor:v,frame,shown,pond},x,y,dy){
  waterCargoShown.delete(v);
  if(!shown||!pond||v.state!=='grab'||v.dying||v.alpha<=0){waterLoads.delete(v);return;}
  const hit=v.hit,target=hit?.u||hit?.p,good=hit?.u?.carry||hit?.g;
  let load=waterLoads.get(v);
  if(target&&good&&v.t<=.9){
   load={good,target,captured:false,pile:!!hit.p,from:[(target.x+(hit.p?.5:0))*TILE,(target.y+(hit.p?.5:0))*TILE-(hit.p?0:15)],hoardLength:pond.hoard?.length||0};
   waterLoads.set(v,load);
  }
  if(!load||v.t<=.9||v.t>1.49)return;
  // The simulation must have actually moved this resource into this pond.
  const hoard=pond.hoard||[],last=hoard[hoard.length-1];
  if(hoard.length<=load.hoardLength||last?.[0]!==load.good)return;
  if(!load.captured){load.from=[(load.target.x+(load.pile?.5:0))*TILE,(load.target.y+(load.pile?.5:0))*TILE-(load.pile?0:15)];load.target=null;load.captured=true;}
  // A deferred idle frame has no receiving hand for this load.
  if(!shown.grabbing)return;
  const progress=clamp((v.t-.9)/.15),sink=clamp((v.t-1.13)/.36);
  const hand=[Math.round(x*TILE)+shown.hand[0],Math.round(y*TILE+dy)+shown.hand[1]];
  const at=[snap(load.from[0]+(hand[0]-load.from[0])*progress),snap(load.from[1]+(hand[1]-load.from[1])*progress+sink*9)];
  c.save();c.globalAlpha*=v.alpha*(1-sink);c.translate(...at);c.scale(.5,.5);drawLoad(c,load.good);c.restore();
  let maskPixels=0;
  if(progress===1&&sink<.65){
   let mask=waterMasks.get(frame);
   if(!mask){mask=context(shown.direction,v.face||1,()=>waterVisibleHand(shown.args,frame));if(waterMasks.size>=24)waterMasks.delete(waterMasks.keys().next().value);waterMasks.set(frame,mask);}
   nativeWaterDraw(c,mask,x,y,v.alpha*(1-sink),v.face,dy);maskPixels=mask.waterMaskPixels||0;
  }
  waterCargoShown.set(v,{hand,at,from:load.from.slice(),maskPixels,progress,sink,good:load.good,direction:shown.direction,args:shown.args.slice()});
 }

 const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),snap=v=>Math.round(v*2)/2,TAU=Math.PI*2;
 const canvas=(w,h)=>{const cv=document.createElement('canvas');cv.width=w;cv.height=h;return cv;};
 const specs={
  noon:{x:.115,y:[[0,-71],[90,-54.6],[170,-44.7],[300,-25],[495,1]],skin:['#49372b','#916246','#c79266','#e7bd8e','#f4d5a6'],cloth:['#494332','#82765c','#b6aa85','#dacda6','#f1e4c3'],arm:1.3},
  ban:{x:.16,y:[[0,-29],[90,-7.5],[170,5.5],[300,28],[495,51]],skin:['#27303d','#526477','#8f9eaa','#c7d0d0','#e7e7d8'],cloth:['#1e2633','#354357','#57677d','#83909f','#b5bcc1'],arm:1.8},
  les:{x:.10,y:[[0,-46],[95,-29.7],[170,-25.3],[300,-13.3],[495,1]],skin:['#2d281d','#57402b','#87643c','#b38d54','#dcc18a'],cloth:['#2a3f27','#4b6033','#788547','#a4ae62','#c2ca80'],arm:2.15},
  kik:{x:.075,y:[[0,-29],[95,-19.7],[170,-15.7],[300,-7.8],[495,1]],skin:['#30382a','#5c6648','#89916b','#b7bc8d','#d7d7ac'],cloth:['#312e23','#544831','#7e6d44','#aa925e','#d0ba83'],arm:.9},
  vod:{x:.105,y:[[0,-28],[90,-19.7],[170,-10],[300,-3],[380,1],[512,5]],skin:['#253f32','#3c6750','#659273','#99b18a','#c9cba1'],cloth:['#2d482b','#506834','#849146','#b5b45c','#d8cd84'],arm:1.8},
  rus:{x:.072,y:[[0,-28],[90,-21.3],[170,-16],[260,-8.8],[495,1]],skin:['#654834','#a47955','#d5a67e','#edc7a0','#f5ddba'],cloth:['#4e665d','#839b86','#b5c5a6','#dfdfbd','#f2e9cb'],arm:.8}
 };
 const ramps={
  noon:['29251f','59422c','855b38','ba8753','d8ae76','f0d4a3','655e4e','a69a7b','d6c6a3','f0e2bf','74542d','b58437','d8ac51','efce7d','633b31','a15843','d38b60'],
  ban:['202632','344356','4f6074','768794','a8b7bd','d7dbd2','4b4f58','7c8490','afb5ba','e2dfd0','53666d','8bada9','bee2cc','994d42','d68264'],
  les:['29291f','493927','6e5132','9e7c49','c19c62','e2c28b','304a2d','536936','84944a','b2be69','67482d','b5804c','dfb67e','b9d76e','e9e3a0'],
  kik:['26291e','414431','5e6945','8a9463','b4bd8c','4d3f2b','776340','a28a57','c3aa72','a7a18c','d5ccb0','e8dfc2','b6c66a','e4dfa1'],
  vod:['24392e','315c4e','4e7f67','7ba185','aec29a','3a4f29','637c36','97a84e','c3bf70','8a632e','bd963e','e5c65f','f4e1a2','76674b','b8a77c','e1cfa1','f0e2bf'],
  rus:['353529','704e33','a4774c','d2a273','efc7a0','836335','ba8f46','dfb85f','f1d58b','3f6243','6a8c55','a6b87b','e5ddbd','f3e8cd','325b59','538c84','86b9a8','b9d9bf','995d50']
 };

 function pose(kind,args){
  const lv=Number(args[0])||0,p=Number(args[1])||0,walk=args[2]??-1,kk=lv/2,S=sizes[kind],paths=[];
  const add=(a,b,h,r,hr)=>paths.push({a,b,h,r,hr});
  if(kind==='noon'){
   const poses=[{L:[-34,-94,Math.PI/2+.3],R:[34,-100,Math.PI/2-.25]},{L:[-40,-142,-Math.PI/2-.55],R:[24,-186,-Math.PI/2-.65]},{L:[-44,-124,Math.PI+.15],R:[50,-116,.35]}],li=Math.min(1,Math.floor(lv)),t=lv-li,pose=t?{L:poses[li].L.map((v,i)=>v+(poses[li+1].L[i]-v)*t),R:poses[li].R.map((v,i)=>v+(poses[li+1].R[i]-v)*t)}:poses[lv];
   const elbows={};
   for(const side of[-1,1]){const a=[side*16,-134],h=side<0?pose.L:pose.R,dx=h[0]-a[0],dy=h[1]-a[1],len=Math.hypot(dx,dy)||1;let nx=-dy/len,ny=dx/len;if(nx*side<0){nx=-nx;ny=-ny;}const e=[(a[0]+h[0])/2+nx*7,(a[1]+h[1])/2+ny*7+2];elbows[side]=e;add(a.map(v=>v/3),e.map(v=>v/3),h.slice(0,2).map(v=>v/3),2.1,1.4);}
   const h=pose.L;
   for(const j of[-1.5,-.5,.5,1.5,-3.2]){const thumb=j< -2,a=h[2]-j*(thumb?.4:.36),a2=a-.2,l1=thumb?4.5:Math.abs(j)>1?6:7.5,l2=thumb?3.5:Math.abs(j)>1?4.5:5.5,b=[h[0]+Math.cos(a)*2.5,h[1]+Math.sin(a)*2.5],q=[b[0]+Math.cos(a)*l1,b[1]+Math.sin(a)*l1],r=[q[0]+Math.cos(a2)*l2,q[1]+Math.sin(a2)*l2];add(b.map(v=>v/3),q.map(v=>v/3),r.map(v=>v/3),.55,.7);}
   const e=elbows[1],rh=pose.R,fa=Math.atan2(rh[1]-e[1],rh[0]-e[0]),ha=[fa+Math.PI/2-.35,fa-Math.PI/2+.35].reduce((b,c)=>Math.cos(c)*.6-Math.sin(c)>Math.cos(b)*.6-Math.sin(b)?c:b);
   let x=rh[0]+Math.cos(ha)*11,y=rh[1]+Math.sin(ha)*11,d=ha;const sg=-Math.sin(ha+Math.PI/2)>-Math.sin(ha-Math.PI/2)?1:-1;
   for(let j=0;j<40;j++){const t=j/40,w=t<.3?3+t*5.5:4.65*(1-(t-.3)/.7)+.25;d+=sg*(t<.1?.02:.095);const xx=x+Math.cos(d)*1.35,yy=y+Math.sin(d)*1.35;add([x/3,y/3],[xx/3,yy/3],[xx/3,yy/3],w/3+.3,.4);x=xx;y=yy;}
  }else if(kind==='ban'){
   const ar=Math.min(1,lv),wob=Math.sin(p/12*Math.PI*2),wob2=Math.sin(p/12*Math.PI*2+1.3),mix=(a,b)=>a+(b-a)*ar;
   for(const side of[-1,1])add([side*9,mix(35.5,34.5)-30],[side*mix(15.8+wob2*.4,17.6+wob2*.3),mix(44,27+wob*.6)-30],[side*mix(15.2+wob*.6,16.8+wob*.4),mix(50.6+wob*.8,18.6+wob*1.2)-30],2.2,6);
  }else if(kind==='les'||kind==='kik'){

   const wk=walk>=0,wp=walk/6*Math.PI*2,ph=kind==='les'?(wk?walk:p)/6*Math.PI*2:wk?wp:p/4*Math.PI*2;
   const bx=wk?Math.round(-Math.sin(wp)*(kind==='les'?1.5:1))/3:0,by=wk?-Math.round(Math.abs(Math.sin(wp))*(kind==='les'?2:1.5))/3:0;
   for(const side of[-1,1]){
    const sw=wk?Math.sin(wp+(side>0?Math.PI:0))*(kind==='les'?4:2)*(1-kk):0;
    const a=kind==='les'?[side*19,-76]:[side*9,-47],b=kind==='les'?[side*(32+3*kk),-54-36*kk+sw*.5]:[side*(16+6*kk),-32-20*kk+sw*.5];
    const h=kind==='les'?[side*(30+7*kk)+Math.sin(ph)*side*1.5*(1-kk),-30-86*kk+sw]:[side*(15+11*kk),-18-58*kk+Math.sin(ph+side)*1.5*(1-kk)+sw];
    add(a.map((v,i)=>v/3+(i?by:bx)),b.map((v,i)=>v/3+(i?by:bx)),h.map((v,i)=>v/3+(i?by:bx)),kind==='les'?2.5:1.1,kind==='les'?5.5:4);
   }
  }else if(kind==='vod'){
   const ph=p/4*Math.PI*2;for(const side of[-1,1])add([side*8,-10],[side*(31+3*kk)/3,(-16-22*kk)/3],[side*(26+12*kk)/3,(-6-58*kk+Math.sin(ph+side)*(1-kk))/3],2.1,5);
  }else if(kind==='rus'){
   add([3,-16],[13/3,-12],[14/3,-8],1.1,1.1);
   add([-3,-16],lv>=1.5?[-16/3,-40/3]:[(-14-2*kk)/3,(-38-2*kk)/3],lv>=1.5?[-22/3,-49/3]:[(-7.5-12.5*kk)/3,(-29.5-17*kk)/3],1.1,1.3);
  }
  return kind==='noon'?paths.slice(0,2):paths;
 }

 // Atlas subjects are not perfectly cell-centred: align the face and sternum,
 // rather than treating the nominal cell midpoint as an anatomical landmark.
 Object.assign(specs.noon,{cx:162,arm:1.65});Object.assign(specs.ban,{cx:164,arm:2.6});
 Object.assign(specs.les,{cx:138});Object.assign(specs.kik,{cx:126});
 Object.assign(specs.vod,{cx:100});Object.assign(specs.rus,{cx:96});
 const headSpecs={noon:[128,211,.08,-54.6,350,-44.7],ban:[128,199,.11,-7.4,350,5.5],les:[131,204,.075,-29.7,320,-25.3],kik:[133,207,.053,-19.7,320,-15.7],vod:[128,180,.075,-19.7,350,-10],rus:[128,192,.055,-19,330,-16]};
 const assets={errors:[],image:null,frames:{},views:{},heads:{},palettes:{},source:'assets/fantasy/haunt-bodies-v3.png',headSource:'assets/fantasy/haunt-busts-v2.png',viewSources:Object.fromEntries(['SE','E','NE','N'].map(v=>[v,'assets/fantasy/haunt-bodies-v4-'+v+'.png']))};
 const colorCache={};
 const extras={noon:['a34f39','c97850','e7aa71','342b25','94382b','d26746'],ban:['96b8b8','d4e4d8','94d7c0','a74738','e99266'],les:['c59654','ead49b','3d5829','5f7a31','8ba346'],kik:['667c4b','9aa46c','b3c56a','e2dca3','dad0ab'],vod:['3c806d','79a78d','b3c5a1','d2b755','eed485','e7d5a8','3c3028','705034'],rus:['ac753c','d1a453','efd082','3b746c','68a695','9ac8b1','d5d9b7']};
 function connectedBody(sd,w,h){
  const labels=new Int32Array(w*h),queue=new Int32Array(w*h);let label=0,best=0,bestSize=0;
  for(let start=0;start<labels.length;start++){
   if(labels[start]||sd[start*4+3]<220)continue;label++;let head=0,tail=1;queue[0]=start;labels[start]=label;
   while(head<tail){const i=queue[head++],x=i%w,y=Math.floor(i/w);for(let yy=Math.max(0,y-1);yy<=Math.min(h-1,y+1);yy++)for(let xx=Math.max(0,x-1);xx<=Math.min(w-1,x+1);xx++){const j=yy*w+xx;if(!labels[j]&&sd[j*4+3]>=220){labels[j]=label;queue[tail++]=j;}}}
   if(tail>bestSize){bestSize=tail;best=label;}
  }
  // Adjacent atlas columns contain loose chaff. Keep this character's connected
  // silhouette; all detached motes/ripples are animated by effects(), not baked.
  for(let i=0;i<labels.length;i++)if(labels[i]!==best)sd[i*4+3]=0;
  return sd;
 }
 function inverseY(points,y){for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i];if(y<=b[1])return a[0]+(y-a[1])/(b[1]-a[1])*(b[0]-a[0]);}return 999;}
 // Nine source samples vote for one palette colour. Distinct indices retain their
 // first-seen order so a tied vote produces exactly the original Map result.
 function paletteWriter(palette,offsetX,offsetY){
  const votes=new Uint8Array(palette.length),order=new Uint16Array(9);
  return function writePixel(out,at,source,width,height,sx,sy){
   let hits=0,distinct=0;
   for(let j=0;j<3;j++){
    const py=Math.max(0,Math.min(height-1,Math.floor(sy+offsetY[j])));
    for(let i=0;i<3;i++){
     const px=Math.max(0,Math.min(width-1,Math.floor(sx+offsetX[i])));
     const p=(py*width+px)*4;
     if(source[p+3]<220)continue;
     let best=Infinity,index=0;
     for(let k=0;k<palette.length;k++){
      const rgb=palette[k];
      const distance=(rgb[0]-source[p])**2*.8+(rgb[1]-source[p+1])**2+(rgb[2]-source[p+2])**2*.8;
      if(distance<best){best=distance;index=k;}
     }
     if(!votes[index])order[distinct++]=index;
     votes[index]++;
     hits++;
    }
   }
   let winner=0,most=0;
   for(let i=0;i<distinct;i++){
    const index=order[i];
    if(votes[index]>most){winner=index;most=votes[index];}
    votes[index]=0;
   }
   if(hits>=4){
    const color=palette[winner];
    out[at]=color[0];out[at+1]=color[1];out[at+2]=color[2];out[at+3]=255;
   }
  };
 }
 function buildParts(im,view='S'){const target={};
  const source=canvas(im.width,im.height),c=source.getContext('2d',{willReadFrequently:true});c.drawImage(im,0,0);if(view==='S')assets.image=source;
  const cw=im.width/6,ch=im.height/2;
  Object.keys(sizes).forEach((kind,col)=>{
   const S=sizes[kind],sp=specs[kind],pal=[...new Set([...ramps[kind],...extras[kind],...sp.skin.map(x=>x.slice(1)),...sp.cloth.map(x=>x.slice(1))])].map(h=>[0,2,4].map(i=>parseInt(h.slice(i,i+2),16)));
   target[kind]=[];
   const common=['30362e','9dada0','dfe2c9','392b23','654830','a17c48','c5a46a','e5c586','c3ae83','302f25','789f91','b6d1bd','6e998f','b6d7bd','a97b35','e0bd69','c99d4f','e9cc83','9cb6a0','9eae5d'];
   assets.palettes[kind]=[...pal,...common.map(h=>[0,2,4].map(i=>parseInt(h.slice(i,i+2),16)))];colorCache[kind]=new Map();
   const writePixel=paletteWriter(pal,[-.28/sp.x/2,0,.28/sp.x/2],[-.28*3,0,.28*3]);
   for(let row=0;row<2;row++){
    const sd=connectedBody(c.getImageData(col*cw,row*ch,cw,ch).data,cw,ch),cv=canvas(S[0]*2,S[1]*2),o=cv.getContext('2d'),id=o.createImageData(cv.width,cv.height),d=id.data;let cx=sp.cx;if(view!=='S'){const centres=[];for(let yy=240;yy<285;yy++){let left=cw,right=-1;for(let xx=0;xx<cw;xx++)if(sd[(yy*cw+xx)*4+3]>=220){left=Math.min(left,xx);right=Math.max(right,xx);}if(right>=left)centres.push((left+right)/2);}centres.sort((a,b)=>a-b);cx=centres[Math.floor(centres.length/2)]||128;}
    for(let y=0;y<cv.height;y++)for(let x=0;x<cv.width;x++){
     const wy=(y+.5)/2-S[3],wx=(x+.5)/2-S[2];if((view==='S'&&wy<headSpecs[kind][5])||(kind==='vod'&&wy>1))continue;
     const sy=inverseY(sp.y,wy)*ch/512,sx=(cx+wx/sp.x)*cw/256;if(sy<0||sy>=ch||sx<0||sx>=cw)continue;
     // Palette votes preserve a deliberate pixel cluster instead of averaging it.
     writePixel(d,(y*cv.width+x)*4,sd,cw,ch,sx,sy);
    }
    o.putImageData(id,0,0);
    if(kind==='rus'){cv.hauntRows=[];for(let y=0;y<cv.height;y++){let l=cv.width,r=-1;for(let x=0;x<cv.width;x++)if(d[(y*cv.width+x)*4+3]){l=Math.min(l,x);r=Math.max(r,x);}cv.hauntRows.push([l,r]);}}
    target[kind].push(cv);
   }
  });assets.views[view]=target;if(view==='S')assets.frames=target;
 }
 function clear(){cache.clear();displayCache.clear();down=new WeakMap();for(const k of Object.keys(FZ_CVC))if(/^(noon|ban|les|kik|vod|rus|hauntv[2345]:)/.test(k)){delete FZ_CVC[k];const n=FZ_ORD.get(k)||0;FZ_ORD.delete(k);FZ_PX-=n;}}
 function buildHeads(im){
  const source=canvas(im.width,im.height),c=source.getContext('2d',{willReadFrequently:true});c.drawImage(im,0,0);const cw=im.width/6,ch=im.height/2;
  Object.keys(sizes).forEach((kind,col)=>{const S=sizes[kind],[ax,ay,sc,eye,bottom]=headSpecs[kind],pal=assets.palettes[kind];assets.heads[kind]=[];
   const offsets=[-.25/sc/2,0,.25/sc/2],writePixel=paletteWriter(pal,offsets,offsets);
   for(let row=0;row<2;row++){
    const sd=connectedBody(c.getImageData(col*cw,row*ch,cw,ch).data,cw,ch),cv=canvas(S[0]*2,S[1]*2),o=cv.getContext('2d'),id=o.createImageData(cv.width,cv.height),d=id.data;
    for(let y=0;y<cv.height;y++)for(let x=0;x<cv.width;x++){
     const wx=(x+.5)/2-S[2],wy=(y+.5)/2-S[3],sx=ax+wx/sc,sy=ay+(wy-eye)/sc;if(sx<0||sx>=cw||sy<0||sy>=bottom)continue;
     writePixel(d,(y*cv.width+x)*4,sd,cw,ch,sx,sy);
    }
    o.putImageData(id,0,0);assets.heads[kind].push(cv);
   }
  });
 }
 const loadImage=src=>new Promise(resolve=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=()=>{assets.errors.push(src);resolve(null);};im.src=src;});
 const layerBank='assets/fantasy/haunt-layers-v1.bin.gz';
 const layerBankSHA='5f4390b43608370d8c513c7b02d591c7dd8d2a5921f0908c0a096eafeb75847c';
 const bodyImage=loadImage(assets.source);
 async function loadLayerBank(){
  if(typeof DecompressionStream!=='function'||!globalThis.crypto?.subtle)throw Error('gzip or SHA-256 unavailable');
  const response=await fetch(layerBank);
  if(!response.ok||!response.body)throw Error('bank HTTP '+response.status);
  const buffer=await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',buffer)),n=>n.toString(16).padStart(2,'0')).join('');
  if(sha!==layerBankSHA)throw Error('bank checksum');
  const header=new DataView(buffer);
  if(header.getUint32(0)!==0x484e5431)throw Error('bank format');
  const headerBytes=header.getUint32(4,true);
  const {palettes,rows}=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,8,headerBytes)));
  const views={},heads={};
  let offset=8+headerBytes;
  for(const view of ['S','SE','E','NE','N','heads']){
   const group=view==='heads'?heads:(views[view]={});
   for(const [kind,[w,h]] of Object.entries(sizes)){
    const width=w*2,height=h*2,size=width*height*4;
    group[kind]=[];
    for(let i=0;i<2;i++){
     const cv=canvas(width,height);
     const pixels=new Uint8ClampedArray(buffer,offset,size);
     cv.getContext('2d').putImageData(new ImageData(pixels,width,height),0,0);
     if(kind==='rus'&&view!=='heads')cv.hauntRows=rows[view][i];
     group[kind].push(cv);
     offset+=size;
    }
   }
  }
  if(offset!==buffer.byteLength)throw Error('bank length');
  return {views,frames:views.S,heads,palettes};
 }
 async function readyLayers(){
  try{
   const [layers,body]=await Promise.all([loadLayerBank(),bodyImage]);
   if(!body)throw Error('source image unavailable');
   const image=canvas(body.width,body.height);
   image.getContext('2d',{willReadFrequently:true}).drawImage(body,0,0);
   for(const kind of Object.keys(sizes))colorCache[kind]=new Map();
   Object.assign(assets,layers,{image,layerSource:'bank'});
  }catch(error){
   assets.layerBankFallback=String(error);
   const [body,head,...images]=await Promise.all([bodyImage,loadImage(assets.headSource),...Object.values(assets.viewSources).map(loadImage)]);
   if(body)buildParts(body);
   if(head&&body)buildHeads(head);
   Object.keys(assets.viewSources).forEach((v,i)=>{if(images[i])buildParts(images[i],v);});
   assets.layerSource='atlases';
  }
  clear();
 }
 assets.ready=readyLayers();
 function poly(c,pts,col){c.fillStyle=col;c.beginPath();pts.forEach(([x,y],i)=>c[i?'lineTo':'moveTo'](x,y));c.closePath();c.fill();}
 function line(c,pts,col,w=.5){c.strokeStyle=col;c.lineWidth=w;c.beginPath();pts.forEach(([x,y],i)=>c[i?'lineTo':'moveTo'](x,y));c.stroke();}
 function oval(c,x,y,rx,ry,col){c.fillStyle=col;c.beginPath();c.ellipse(x,y,rx,ry,0,0,TAU);c.fill();}
 // Five nested asymmetric bands model each limb; joints and tendons share material.
 function segment(c,a,b,r0,r1,pal,grain=false){
  const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy)||1,n=[-dy/len,dx/len],point=(u,t)=>[a[0]+dx*u+n[0]*(r0+(r1-r0)*u)*t,a[1]+dy*u+n[1]*(r0+(r1-r0)*u)*t];
  poly(c,[point(0,-1),point(1,-1),point(1,1),point(0,1)],pal[0]);
  for(const[l,r,k]of[[-.78,.76,1],[-.7,.40,2],[-.56,-.06,3],[-.5,-.28,4]])poly(c,[point(.06,l),point(.96,l),point(.96,r),point(.06,r)],pal[k]);
  if(grain){for(let i=1;i<5;i++){const u=i/5;line(c,[point(u,-.55),point(u+.12,-.22),point(u+.16,-.4)],pal[i%2?0:3],.4);}}
 }
 // Water-only refinement from the preserved night-arms package. Other kinds
 // continue through their original body/limbs implementations below.
 const waterShoulders={S:[-4.7,4.7],SE:[-2.5,-5.1],E:[-1,-3.8],NE:[-3,3.8],N:[-5,5]};
 function waterArms(args){
  const paths=viewPose('vod',args),energy=clamp(args[0]/2),bob=snap(Math.sin(args[1]/4*TAU)*.175);
  const arms=paths.map((q,index)=>{
   const a=[waterShoulders[activeView][index],q.a[1]+bob],b=q.b.slice(),h=q.h.slice();
   if(index===1&&(activeView==='SE'||activeView==='E'))a[1]-=.8;
   if(index===1&&activeView==='SE')a[1]-=.45;
   if(activeView==='S')a[1]-=1.25;
   if(index===0&&activeView!=='S'&&activeView!=='N'){
    const forward=Math.sign(paths[1].h[0]),reach=activeView==='NE'?.33:.70;
    h[0]=paths[1].h[0]*reach;b[0]=a[0]+forward*Math.abs(h[0]-a[0])*.49;
    h[1]+=activeView==='NE'?2.7:-.8;b[1]+=.7;
   }else{
    b[0]+=(a[0]-q.a[0])*.44;b[0]+=(h[0]-b[0])*.30;b[1]+=(h[1]-b[1])*.22;
    if(index===1&&(activeView==='SE'||activeView==='E')){
     const raised=clamp((-h[1]-5)/15);
     b[0]+=(a[0]-b[0])*.38*(1-raised)+Math.sign(h[0])*raised;b[1]+=(a[1]-b[1])*.56*raised;
    }
   }
   // Let each elbow follow the surge independently. The grip and cargo stay fixed.
   const wave=args[1]/4*TAU+index*1.25;
   b[0]+=Math.cos(wave)*.48;b[1]+=Math.sin(wave)*.58;
   return{...q,a,b,h};
  });
  const support=arms[0];support.b[1]+=3.1*energy;support.h[1]+=6.2*energy;
  support.h[0]=support.a[0]+(support.h[0]-support.a[0])*(1-.30*energy);
  return arms;
 }
 function waterShoulderJoin(c,a,b,r,skin,index){
  const [x,y]=a,s=index?1:-1;
  if(activeView==='S'){
   poly(c,[[x-s*1.05,y-.86],[x+s*.65,y-1.25],[x+s*1.34,y-.66],[x+s*1.48,y+.67],[x+s*.77,y+2.23],[x-s*.98,y+2.34]],'#315c4e');
   poly(c,[[x-s*.83,y-.28],[x+s*.32,y-.86],[x+s*1.02,y-.29],[x+s*.65,y+.77],[x-s*.58,y+1.21]],'#4e7f67');
   c.fillStyle='#7ba185';c.fillRect(snap(x-s*.38),snap(y-.43),.5,.5);
  }
  if(activeView==='SE'&&index===1){
   const dx=(b[0]-x)*.23,dy=(b[1]-y)*.23;
   poly(c,[[x-1.95,y-.42],[x-1.14,y-1.34],[x+.12,y-1.42],[x+1.33,y-.86],[x+2.08,y+.56],[x+1.61,y+1.91],[x+.43,y+2.59],[x-.93,y+2.38],[x-1.74,y+1.61]],'#315c4e');
   poly(c,[[x-1.34,y-.05],[x-.62,y-.88],[x+.53,y-.85],[x+1.26,y-.19],[x+.88,y+.71],[x-.20,y+1.11],[x-1.08,y+.73]],'#4e7f67');
   poly(c,[[x-r*.76,y-r*.48],[x-r*.26,y-r*.85],[x+r*.53,y-r*.69],[x+dx+r*.54,y+dy-r*.22],[x+dx+r*.44,y+dy+r*.50],[x-r*.22,y+r*.74],[x-r*.74,y+r*.38]],skin[1]);
   poly(c,[[x-r*.53,y-r*.29],[x-r*.19,y-r*.58],[x+r*.39,y-r*.42],[x+dx+r*.32,y+dy+r*.25],[x-r*.23,y+r*.41]],'#4e7f67');
  }
 }
 function waterContinuousArm(c,a,b,h,r,skin,covered){
  const normal=(u,v)=>{const dx=v[0]-u[0],dy=v[1]-u[1],length=Math.hypot(dx,dy)||1;return[-dy/length,dx/length];};
  const upper=normal(a,b),lower=normal(b,h),sum=[upper[0]+lower[0],upper[1]+lower[1]],length=Math.hypot(...sum),joint=length>.65?sum.map(v=>v/length):lower;
  const at=(u,v,t)=>u.map((value,i)=>value+(v[i]-value)*t);
  const sections=[[a,upper,r*.87],[at(a,b,.25),upper,r*1.27],[at(a,b,.59),upper,r*1.17],[b,joint,r*.91],[at(b,h,.40),lower,r*1.12],[at(b,h,.76),lower,r*.66],[h,lower,r*.43]];
  const band=(start,left,right)=>{const points=sections.slice(start),edge=(list,side)=>list.map(([p,n,w])=>p.map((v,i)=>v+n[i]*w*side));return[...edge(points,left),...edge(points.slice().reverse(),right)];};
  const patch=points=>points.map(([i,v])=>{const[p,n,w]=sections[i];return p.map((x,j)=>snap(x+n[j]*w*v));});
  poly(c,band(covered?0:1,-1,1),skin[0]);poly(c,band(0,-.82,.81),skin[1]);
  poly(c,patch([[0,-.4],[1,-.69],[2,-.50],[3,-.27],[3,.33],[2,.69],[1,.62],[0,.36]]),skin[2]);
  poly(c,patch([[3,-.47],[4,-.78],[5,-.46],[6,-.16],[6,.29],[5,.41],[4,.57],[3,.31]]),skin[2]);
  const scales=covered?['#315c4e','#637c36','#7ba185']:['#4e7f67','#97a84e','#aec29a'];
  c.save();const silhouette=band(0,-.86,.85);c.beginPath();silhouette.forEach(([x,y],i)=>c[i?'lineTo':'moveTo'](x,y));c.closePath();c.clip();
  for(const[i,u]of [[1,-.46],[1,.33],[2,-.16],[2,.54],[3,.12],[4,-.48],[4,.30],[5,-.06]]){
   const[p,n,w]=sections[i],x=snap(p[0]+n[0]*w*u),y=snap(p[1]+n[1]*w*u);
   c.fillStyle=scales[0];c.fillRect(x-.5,y,1.5,1);c.fillStyle=scales[i%2];c.fillRect(x-.5,y-.5,1,.5);c.fillStyle=scales[2];c.fillRect(x,y-.5,.5,.5);
  }c.restore();
 }
 function waterLimbs(c,args,layer,handOnly=false){
  const sp=specs.vod,lv=Number(args[0])||0,ph=(Number(args[1])||0)/4*TAU;
  waterArms(args).forEach((q,idx)=>{
   if(handOnly&&idx!==1||layer==='far'&&idx!==0||layer==='near'&&idx!==1||activeView==='E'&&idx===0)return;
   const side=idx?1:-1,a=q.a,b=q.b,h=q.h,r=sp.arm*(activeView==='E'?.82:1),skin=layer==='far'?[sp.skin[0],sp.skin[0],sp.skin[1],sp.skin[2],sp.skin[3]]:sp.skin,cloth=sp.cloth,angle=Math.atan2(h[1]-b[1],h[0]-b[0]);
   if(!handOnly){waterShoulderJoin(c,a,b,r,skin,idx);waterContinuousArm(c,a,b,h,r,skin,layer==='far'||activeView==='N');}
   const palm=1.6;oval(c,h[0],h[1],palm,palm*.85,skin[0]);oval(c,h[0]-.15,h[1]-.2,palm*.78,palm*.68,skin[3]);oval(c,h[0]-.26,h[1]-.32,palm*.49,palm*.37,skin[4]);
   const tips=[];
   for(let j=0;j<4;j++){
    const spread=(j-1.5)*.40,ang=angle+spread,len=3.1*(j===0||j===3?.78:1),bend=(lv>=1?-.46:lv>.8?-.2:.35)*side;
    const root=[h[0]+Math.cos(angle+Math.PI/2)*(j-1.5)*palm*.42,h[1]+Math.sin(angle+Math.PI/2)*(j-1.5)*palm*.42],mid=[root[0]+Math.cos(ang)*len*.55,root[1]+Math.sin(ang)*len*.55],tip=[mid[0]+Math.cos(ang+bend)*len*.5,mid[1]+Math.sin(ang+bend)*len*.5];
    mid[0]=clamp(mid[0],-13.5,13.5);tip[0]=clamp(tip[0],-13.5,13.5);tips.push(tip);
    if(j){poly(c,[h,tips[j-1],tip],skin[2]);line(c,[tips[j-1],tip],skin[3],.35);}
    segment(c,root,mid,.28,.23,skin);segment(c,mid,tip,.24,.14,skin);
    line(c,[tip,[clamp(tip[0]+Math.cos(ang+bend+.4)*.8,-14,14),tip[1]+Math.sin(ang+bend+.4)*.8]],'#302f25',.4);
   }
   const ta=angle-side*.95,thumb=[clamp(h[0]+Math.cos(ta)*palm*1.8,-13.5,13.5),h[1]+Math.sin(ta)*palm*1.8];segment(c,h,thumb,.4,.2,skin);
   if(handOnly)return;
   line(c,[[b[0]-.3,b[1]-.2],[h[0]-.3,h[1]-.2]],skin[1],.35);
   for(let j=0;j<2;j++){const x=a[0]+side*j*.6,y=a[1]+j;line(c,[[x,y],[x+Math.sin(ph+j)*.5,y+2+j]],cloth[j+1],.45);}
  });
 }

 const waterMouth={
  S:[[-6.5,-15.9],[-4,-16.5],[-1.5,-17.15],[1.3,-17.15],[3.8,-16.55],[6.1,-15.95]],
  SE:[[-3.8,-15.9],[-2,-16.6],[.3,-17],[2.8,-17.4],[4.6,-17.4],[6.6,-16.65]],
  E:[[.4,-15.75],[1.8,-16],[3.4,-16.35],[4.9,-16.95],[6.25,-17.25],[7.5,-17.05]]
 };
 function waterJaw(c,args){
  const lip=waterMouth[activeView];if(!lip)return;
  const lv=args[0],ph=args[1]/4*TAU;
  const open=clamp(lv*.5+.065*Math.max(0,Math.sin(ph)));
  const bob=snap(Math.sin(ph)*.28);
  const top=lip.map(([x,y])=>[x,y+bob]);
  const lower=top.map(([x,y],i)=>[x,y+.42+open*[.2,2.8,4.8,4.7,2.8,.3][i]]);
  // The muzzle is a solid plane across the old atlas seam. The jaw hinges at the corners.
  poly(c,[...top.map(([x,y])=>[x,y-.65]),...lower.slice().reverse().map(([x,y])=>[x,y+.78])],'#b8a77c');
  if(open>.15){
   poly(c,[...top,...lower.slice().reverse()],'#3c3028');
   if(open>.48){
    const [x,y]=lower[2],tip=[lower[3][0],lower[3][1]];
    poly(c,[[x-1.15,y-.54],[x-.44,y-1.42],[tip[0]-.2,tip[1]-1.65],[tip[0]+.6,tip[1]-.95],[tip[0]+1.15,tip[1]-.3],[x,y]],'#705034');
    line(c,[[x-.42,y-.77],[tip[0]-.38,tip[1]-1.16],[tip[0]+.48,tip[1]-.77]],'#8a632e',.5);
   }
   line(c,lower.slice(1,-1).map(([x,y])=>[x,y+.34]),'#d2b755',.5);
  }else{
   line(c,top.slice(1,-1).map(([x,y])=>[x,y+.43]),'#b8a77c',.55);
  }
  for(const i of [1,4]){
   const [x,y]=top[i],width=activeView==='E'?.69:.92;
   const length=.76+open*(i===4?1.2:1.02);
   poly(c,[[x-width*.65,y-.24],[x+width*.67,y-.17],[x+width*.3,y+length*.65],[x-width*.12,y+length]],'#8a632e');
   poly(c,[[x-width*.53,y-.27],[x+width*.34,y-.21],[x+width*.15,y+length*.49],[x-width*.17,y+length*.8]],'#e7d5a8');
  }
 }

 function waterBody(c,args){
  const S=sizes.vod,phase=(Number(args[1])||0)/4*TAU,hasJaw=waterMouth[activeView],row=hasJaw?0:args[0]>=.8?1:0,src=assets.views[activeView]?.vod?.[row];if(!src)return;
  const offset=wy=>Math.round(Math.sin(phase)*.7*clamp(-wy/20));
  c.save();c.setTransform(1,0,0,1,0,0);c.imageSmoothingEnabled=false;
  for(let y=0;y<src.height;y++){
   const wy=y/2-S[3],dy=hasJaw&&wy<-10?Math.round(Math.sin(phase)*.56):offset(wy),next=hasJaw&&wy+.5<-10?dy:offset(wy+.5);
   c.drawImage(src,0,y,src.width,1,0,y+dy,src.width,1+Math.max(0,next-dy));
  }
  const head=activeView==='S'?assets.heads.vod?.[row]:null;if(head)c.drawImage(head,0,0);
  c.restore();if(hasJaw)waterJaw(c,args);
 }

 const bansheeShoulders={S:[-7.5,7.5],SE:[-3.5,3.5],E:[-1.5,2.8],NE:[-3.5,4.5],N:[-7,7]};
 function bansheeSleeve(c,a,b,h,r,cloth,covered){
  const normal=(u,v)=>{const dx=v[0]-u[0],dy=v[1]-u[1],length=Math.hypot(dx,dy)||1;return[-dy/length,dx/length];};
  const upper=normal(a,b),lower=normal(b,h),sum=[upper[0]+lower[0],upper[1]+lower[1]],length=Math.hypot(...sum);
  const joint=length>.65?sum.map(v=>v/length):lower;
  const between=(u,v,t)=>u.map((value,i)=>value+(v[i]-value)*t);
  const sections=[[a,upper,r],[between(a,b,.27),upper,r*1.26],[between(a,b,.64),upper,r*1.24],
   [b,joint,r*.91],[between(b,h,.43),lower,r*.8],[between(b,h,.78),lower,r*.66],[h,lower,r*.43]];
  const point=(i,side)=>sections[i][0].map((value,j)=>snap(value+sections[i][1][j]*sections[i][2]*side));
  const band=(start,left,right)=>{
   const indices=sections.slice(start).map((_,i)=>start+i);
   return [...indices.map(i=>point(i,left)),...indices.reverse().map(i=>point(i,right))];
  };
  poly(c,band(covered?0:1,-1,1),cloth[0]);
  poly(c,band(0,-.82,.81),cloth[1]);
  poly(c,[[0,-.24],[1,-.74],[2,-.52],[3,-.18],[4,-.43],[5,-.33],[6,-.12],[5,.10],[4,.04],[3,.22],[2,-.12],[1,-.22]].map(([i,n])=>point(i,n)),cloth[3]);
  line(c,[point(1,.51),point(2,.30),point(3,.11),point(4,.43),point(5,.29)],cloth[0],.50);
  line(c,[point(2,-.36),point(3,-.13),point(4,-.27),point(5,-.28)],cloth[4],.47);
  poly(c,[point(5,-.82),point(6,-.74),point(6,.69),point(5,.65)],cloth[4]);
 }

 function limbs(c,kind,args,layer='all'){
  if(kind==='vod')return waterLimbs(c,args,layer);
  const sp=specs[kind],lv=Number(args[0])||0,p=Number(args[1])||0,paths=viewPose(kind,args);
  const ph=p/(kind==='ban'?12:kind==='noon'||kind==='les'?6:4)*TAU;
  paths.forEach((q,idx)=>{if(layer==='far'&&idx!==0||layer==='near'&&idx!==1)return;
   const side=idx===0?-1:1,a=q.a,b=q.b,h=q.h,r=sp.arm*(activeView==='E'?.82:1),skin=layer==='far'?[sp.skin[0],sp.skin[0],sp.skin[1],sp.skin[2],sp.skin[3]]:sp.skin,cloth=layer==='far'?[sp.cloth[0],sp.cloth[0],sp.cloth[1],sp.cloth[2],sp.cloth[3]]:sp.cloth;
   if(kind==='ban'){
    a[0]=bansheeShoulders[activeView][idx];
    a[1]-=activeView==='E'&&idx===1?1.5:.65;
    if(activeView==='E'&&idx===1){
     b[0]=a[0]+(h[0]-a[0])*.57;
     b[1]=(a[1]+h[1])*.5+2;
    }
    bansheeSleeve(c,a,b,h,r,cloth,layer==='far'||activeView==='N');
   }else{
    if(kind==='les'&&activeView==='E'&&idx===1){
     // Keep the wrist in place and turn the elbow under the existing shoulder.
     b[0]=a[0]+(h[0]-a[0])*.48+1;
     b[1]=(a[1]+h[1])*.5+1.1;
    }
    // Sleeves end above the elbow; no sockets or old silhouette are left exposed.
    // Breathing continues even when the raised hands hold their contact points.
    if(kind==='les'||kind==='kik'||kind==='rus'){
     const wave=ph+side*.83,flex=kind==='les'?.9:.48;
     b[0]+=Math.cos(wave)*flex;b[1]+=Math.sin(wave)*flex;
    }
    const sleeved=kind==='noon'||kind==='rus'||kind==='kik';
    segment(c,a,b,r*1.15,r*.78,sleeved?cloth:skin,kind==='les');
    if(sleeved){
     const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy)||1,nx=-dy/len,ny=dx/len;
     for(let j=0;j<3;j++){const u=.22+j*.21,x=a[0]+dx*u,y=a[1]+dy*u;line(c,[[x+nx*r*.65,y+ny*r*.65],[x-nx*r*.15-dx*.08,y-ny*r*.15-dy*.08]],cloth[j%2?1:4],.4);}
    }
    oval(c,b[0],b[1],r*.85,r*.8,skin[1]);oval(c,b[0]-.22,b[1]-.25,r*.55,r*.5,skin[3]);
    segment(c,b,h,r*.75,r*.48,skin,kind==='les');
    if(sleeved){const u=.72,ex=a[0]+(b[0]-a[0])*u,ey=a[1]+(b[1]-a[1])*u;line(c,[[ex-r*.7,ey-.2],[ex+r*.7,ey+.4]],kind==='noon'?'#b45a3c':cloth[4],.6);}
   }
   const angle=Math.atan2(h[1]-b[1],h[0]-b[0]);
   // The weapon hand has a closed grip around the existing wrist/contact point.
   if(kind==='noon'&&idx===1){
    line(c,[[b[0]-.3,b[1]-.2],[h[0]-.3,h[1]-.2]],skin[1],.35);
    oval(c,h[0],h[1],1.05,.89,skin[0]);
    oval(c,h[0]-.15,h[1]-.2,.82,.71,skin[2]);
    const angle=sickle(c,b,h);
    sickleGrip(c,h,angle,skin);
    return;
   }
   // The other hands keep their existing native contact and articulated fingers.
   const palm=kind==='vod'?1.6:kind==='ban'?1.7:kind==='les'?1.35:kind==='noon'?1.05:.8;
   oval(c,h[0],h[1],palm,palm*.85,skin[0]);oval(c,h[0]-.15,h[1]-.2,palm*.78,palm*.68,skin[3]);
   const tips=[];
   for(let j=0;j<4;j++){
    const spread=(j-1.5)*(kind==='vod'?.40:.28),ang=angle+spread,len=(kind==='ban'?5:kind==='les'?3.4:kind==='vod'?3.1:kind==='kik'?2.5:1.7)*(j===0||j===3?.78:1),bend=(kind==='rus'?-.4:lv>.8?-.2:.35)*side;
    const root=[h[0]+Math.cos(angle+Math.PI/2)*(j-1.5)*palm*.42,h[1]+Math.sin(angle+Math.PI/2)*(j-1.5)*palm*.42],mid=[root[0]+Math.cos(ang)*len*.55,root[1]+Math.sin(ang)*len*.55],tip=[mid[0]+Math.cos(ang+bend)*len*.5,mid[1]+Math.sin(ang+bend)*len*.5];
    if(kind==='vod'){mid[0]=clamp(mid[0],-13.5,13.5);tip[0]=clamp(tip[0],-13.5,13.5);}tips.push(tip);
    if(kind==='vod'&&j){poly(c,[h,tips[j-1],tip],skin[2]);line(c,[tips[j-1],tip],skin[3],.35);}
    segment(c,root,mid,kind==='ban'?.32:.28,.23,skin);segment(c,mid,tip,.24,.14,skin);
    if(kind!=='rus'&&kind!=='noon')line(c,[tip,[clamp(tip[0]+Math.cos(ang+bend+.4)*.8,kind==='vod'?-14:-99,kind==='vod'?14:99),tip[1]+Math.sin(ang+bend+.4)*.8]],kind==='les'?'#d6c28a':'#302f25',.4);
   }
   const ta=angle-side*.95,thumb=[h[0]+Math.cos(ta)*palm*1.8,h[1]+Math.sin(ta)*palm*1.8];if(kind==='vod')thumb[0]=clamp(thumb[0],-13.5,13.5);segment(c,h,thumb,.4,.2,skin);
   line(c,[[b[0]-.3,b[1]-.2],[h[0]-.3,h[1]-.2]],skin[1],.35);
   if(kind==='les'){for(let j=0;j<3;j++){const u=.25+j*.25,x=a[0]+(b[0]-a[0])*u,y=a[1]+(b[1]-a[1])*u;oval(c,x-side*r*.8,y,.8,.5,cloth[1+j%3]);}}
   if(kind==='kik'||kind==='vod'){for(let j=0;j<2;j++){const x=a[0]+side*j*.6,y=a[1]+j;line(c,[[x,y],[x+Math.sin(ph+j)*.5,y+2+j]],cloth[j+1],.45);}}
  });
 }
 function sickle(c,b,h){
  const fa=Math.atan2(h[1]-b[1],h[0]-b[0]),opts=[fa+Math.PI/2-.35,fa-Math.PI/2+.35],ang=opts.reduce((a,b)=>Math.cos(b)*.6-Math.sin(b)>Math.cos(a)*.6-Math.sin(a)?b:a),end=[h[0]+Math.cos(ang)*4,h[1]+Math.sin(ang)*4];
  segment(c,[h[0]-Math.cos(ang)*1.8,h[1]-Math.sin(ang)*1.8],end,.6,.5,['#392b23','#654830','#a17c48','#c5a46a','#e5c586']);
  for(let i=-1;i<=2;i++){const x=h[0]+Math.cos(ang)*i*.65,y=h[1]+Math.sin(ang)*i*.65;line(c,[[x-.45,y-.2],[x+.45,y+.2]],'#c3ae83',.3);}
  const sign=-Math.sin(ang+Math.PI/2)>-Math.sin(ang-Math.PI/2)?1:-1,pts=[end];let[x,y]=end,d=ang;
  for(let i=0;i<27;i++){d+=sign*.10;x+=Math.cos(d)*.55;y+=Math.sin(d)*.55;pts.push([x,y]);}
  line(c,pts,'#30362e',1.25);line(c,pts,'#9dada0',.8);line(c,pts.slice(4),'#dfe2c9',.35);
  return ang;
 }
 function sickleGrip(c,hand,angle,skin){
  const ux=Math.cos(angle),uy=Math.sin(angle);
  const point=(along,across)=>[hand[0]+ux*along-uy*across,hand[1]+uy*along+ux*across];
  // Dark knuckle mass covers the middle of the shaft, leaving both ends visible.
  poly(c,[point(-1.25,-.48),point(.94,-.60),point(1.2,.3),point(.74,1),point(-1.04,.89)],skin[0]);
  for(const along of[-.86,-.31,.24,.79]){
   segment(c,point(along,.73),point(along+.13,-.30),.30,.25,skin);
  }
  segment(c,point(-1.05,-.57),point(-.29,-.33),.33,.24,skin);
 }
 function body(c,kind,args){
  if(kind==='vod')return waterBody(c,args);
  const S=sizes[kind],lv=Number(args[0])||0,p=Number(args[1])||0,walk=args[2]??-1,ph=p/(kind==='ban'?12:kind==='noon'||kind==='les'?6:4)*TAU,wp=walk/6*TAU,row=lv>=(kind==='ban'?.35:.8)?1:0,src=assets.views[activeView]?.[kind]?.[row];if(!src)return;
  const walking=(kind==='les'||kind==='kik')&&walk>=0,bx=walking?snap(-Math.sin(wp)*.45):0,bob=walking?snap(-Math.abs(Math.sin(wp))*.55):0;
  const cut=kind==='les'?-13.3:kind==='kik'?-4:null,cutpx=cut===null?src.height:Math.round((S[3]+cut)*2);
  c.save();c.setTransform(1,0,0,1,0,0);c.imageSmoothingEnabled=false;
  // Legs are independent moving pieces attached at hips; the raised foot compresses
  // smoothly up to the knee, while the planted root/foot remains on the ground.
  if(cut!==null){for(const side of[-1,1]){
   const lift=walking?Math.max(0,Math.sin(wp+(side>0?0:Math.PI)))*(kind==='les'?3:1.6):0,x=side<0?0:S[2]*2,w=side<0?S[2]*2:src.width-S[2]*2,h=src.height-cutpx,sway=walking?Math.sin(wp+side)*.35:0,start=cutpx+Math.round(bob*2),end=src.height-Math.round(lift*2);
   for(let y=start;y<end;y++){const u=(y-start)/Math.max(1,end-start),sy=cutpx+Math.min(h-1,Math.floor(u*h)),dx=Math.round((bx*(1-u)+sway*Math.sin(u*Math.PI))*2);c.drawImage(src,x,sy,w,1,x+dx,y,w,1);}
  }}
  for(let y=0;y<cutpx;y++){
   const wy=y/2-S[3],u=clamp((wy+(kind==='ban'?0:25))/(kind==='ban'?53:27));let dx=bx,dy=bob;
   if(kind==='ban')dx+=snap(Math.sin(ph+u*3)*u*2.5);
   if(kind==='noon'&&wy>-35)dx+=snap(Math.sin(ph+u*2)*u*.9);
   if(kind==='rus'&&wy>-10){dx+=snap(Math.sin(ph+u*2)*u*.8);const q=src.hauntRows?.[y];if(q&&q[1]>=q[0])dx=clamp(dx,(1-q[0])/2,(src.width-2-q[1])/2);}
   if(kind==='vod')dy+=snap(Math.sin(ph)*.35*clamp((-wy)/20));
   if(kind==='kik'&&wy>-18)dx+=snap(Math.sin(ph+u*4)*u*.35);
   c.drawImage(src,0,y,src.width,1,Math.round(dx*2),y+Math.round(dy*2),src.width,1);
  }
  const head=activeView==='S'?assets.heads[kind]?.[row]:null;if(head)c.drawImage(head,Math.round(bx*2),Math.round(bob*2));
  c.restore();
 }
 function effects(c,kind,args,front){
  const p=Number(args[1])||0,lv=Number(args[0])||0,ph=p/(kind==='ban'?12:kind==='noon'||kind==='les'?6:4)*TAU;
  if(kind==='noon'){
   if(!front){c.strokeStyle='#a97b35';c.lineWidth=.5;c.beginPath();c.ellipse(0,-55.5,14.5,16.5,0,0,TAU);c.stroke();for(let j=0;j<12;j++){const a=j/12*TAU+ph/12;line(c,[[Math.cos(a)*15,-55.5+Math.sin(a)*17],[Math.cos(a)*17,-55.5+Math.sin(a)*19]],'#e0bd69',.5);}}
   for(let j=0;j<22;j++){const t=j/22,a=ph*(1+(j%3)*.15)+j*2.4,sn=Math.sin(a);if((sn>0)!==front)continue;const x=Math.cos(a)*(3+t*13),y=-2-t*26+Math.sin(a)*2;line(c,[[x,y],[x+.8,y-.5]],j%3?'#c99d4f':'#e9cc83',.5);}
  }
  if(front&&(kind==='vod'||kind==='rus'))for(let j=0;j<9;j++){const x=(kind==='vod'?-11:-9)+j*(kind==='vod'?2.7:2)+Math.sin(ph+j)*.4,y=.5+Math.sin(ph+j*.7)*.35;line(c,[[x,y],[x+1.5,y]],j%2?'#789f91':'#b6d1bd',.5);}
  if(front&&kind==='ban')for(let j=0;j<10;j++){const x=Math.sin(ph+j*2)*8,y=32+j*1.5+Math.sin(ph+j)*1.3;c.fillStyle=j%2?'#6e998f':'#b6d7bd';c.fillRect(snap(x),snap(y),.5,.5);}
  if(front&&kind==='kik')for(let j=0;j<3;j++){const y=-8+(p+j)%4*2.2,x=(j-1)*5+Math.sin(ph+j);c.fillStyle='#9cb6a0';c.fillRect(snap(x),snap(y),.5,.5);}
  if(front&&kind==='les')for(let j=0;j<3;j++){const x=Math.sin(ph+j*2)*9,y=-36+(p+j*2)%6*5;c.fillStyle='#9eae5d';c.fillRect(snap(x),snap(y),.5,1);}
 }
 const waterMasks=new Map();
 function waterVisibleHand(args,frame){
  const cv=canvas(60,56),c=cv.getContext('2d',{willReadFrequently:true});c.scale(2,2);c.translate(15,26);c.lineJoin='round';c.lineCap='round';
  c.beginPath();c.rect(-15,-26,30,26.8);c.clip();waterLimbs(c,args,'near',true);
  const id=c.getImageData(0,0,60,56),d=id.data,pal=assets.palettes.vod,lookup=colorCache.vod;
  for(let i=0;i<d.length;i+=4){if(d[i+3]<128){d[i+3]=0;continue;}const key=d[i]*65536+d[i+1]*256+d[i+2];let rgb=lookup.get(key);if(!rgb){let best=Infinity;for(const p of pal){const ds=(p[0]-d[i])**2*.8+(p[1]-d[i+1])**2+(p[2]-d[i+2])**2*.8;if(ds<best){best=ds;rgb=p;}}if(lookup.size>=4096)lookup.clear();lookup.set(key,rgb);}d[i]=rgb[0];d[i+1]=rgb[1];d[i+2]=rgb[2];d[i+3]=255;}
  const mask=activeCorrection?waterFlip(d,60,56):d,visible=frame.waterRGBA;
  for(let i=0;i<mask.length;i+=4)if(!visible?.[i+3]||mask[i]!==visible[i]||mask[i+1]!==visible[i+1]||mask[i+2]!==visible[i+2])mask[i+3]=0;
  // A short dark joint on the already-visible near fingers reads over warm cargo.
  // Keep exact alpha: this cannot create a third hand or reveal an occluded limb.
  const h=waterArms(args)[1].h,hx=activeCorrection?59-(30+h[0]*2):30+h[0]*2,hy=52+h[1]*2;
  for(let y=0;y<56;y++)for(let x=0;x<60;x++){const i=(y*60+x)*4,r2=(x-hx)**2+(y-hy)**2;if(mask[i+3]&&r2>=16&&r2<30){mask[i]=49;mask[i+1]=92;mask[i+2]=78;}}
  c.putImageData(new ImageData(mask,60,56),0,0);cv.fzO=[15,26,30,28];cv.fzPx=true;let pixels=0;for(let i=3;i<mask.length;i+=4)if(mask[i])pixels++;cv.waterMaskPixels=pixels;return cv;
 }

 function render2(kind,args){
  const S=sizes[kind],cv=canvas(S[0]*2,S[1]*2),c=cv.getContext('2d',{willReadFrequently:true});c.imageSmoothingEnabled=false;c.scale(2,2);c.translate(S[2],S[3]);c.lineJoin='round';c.lineCap='round';
  effects(c,kind,args,false);
  const arms=layer=>{c.save();if(kind==='vod'){c.beginPath();c.rect(-15,-26,30,26.8);c.clip();}limbs(c,kind,args,layer);c.restore();};
  if(activeView==='N'){arms('all');body(c,kind,args);}else if(activeView==='S'){body(c,kind,args);arms('all');}else{arms('far');body(c,kind,args);arms('near');}
  if(kind==='vod'&&activeView==='E'){const ph=args[1]/4*TAU,open=clamp(args[0]*.5+.065*Math.max(0,Math.sin(ph))),bob=snap(Math.sin(ph)*.28);line(c,waterMouth.E.slice(1,-1).map(([x,y],i)=>[x,y+bob+1.2+open*[2.8,4.8,4.7,2.8][i]]),'#253f32',.6);}
  effects(c,kind,args,true);
  const id=c.getImageData(0,0,cv.width,cv.height),d=id.data,pal=assets.palettes[kind],lookup=colorCache[kind];
  for(let i=0;i<d.length;i+=4){d[i+3]=d[i+3]>=128?255:0;if(!d[i+3]||!pal)continue;const key=d[i]*65536+d[i+1]*256+d[i+2];let rgb=lookup.get(key);if(!rgb){let best=Infinity;for(const p of pal){const ds=(p[0]-d[i])**2*.8+(p[1]-d[i+1])**2+(p[2]-d[i+2])**2*.8;if(ds<best){best=ds;rgb=p;}}if(lookup.size>=4096)lookup.clear();lookup.set(key,rgb);}d[i]=rgb[0];d[i+1]=rgb[1];d[i+2]=rgb[2];}
  c.putImageData(id,0,0);cv.fzO=[S[2],S[3],S[0],S[1]];cv.fzPx=true;if(kind==='vod')cv.waterRGBA=d;return activeCorrection?mirror(cv):cv;
 }
 // Three-quarter, profile and end views share a projected spine, feet and jaw.
 // All parts are painted on the same half-world-pixel grid as the forest roster.
 function wolfFrame(phase,howl,death=-1){
  const n=((Math.round(phase*FZ_N/4)%FZ_N)+FZ_N)%FZ_N;
  const key=['wispWolf',activeView,activeCorrection,n,howl,death].join('|');
  if(cache.has(key))return cache.get(key);
  if(FZ_DEFER)return null;
  const W=168,H=124,cv=canvas(W,H),c=cv.getContext('2d',{willReadFrequently:true});
  const profile=activeView==='E',back=activeView==='NE'||activeView==='N',straight=activeView==='N'||activeView==='S';
  const axis=profile?1:straight?0:.68,depth=profile?0:(back?-1:1)*(straight?1:.74);
  const t=n/FZ_N*TAU,dying=death>=0,lost=dying?death/(FZ_N-1):0,how=Math.max(howl*.5,Math.sin(lost*Math.PI)*.65);
  const run=dying?0:1,heave=Math.sin(2*t-.6)*2*run,lift=heave-6*lost;
  // Night indigo, silver-blue fur and the sea-green light in the bones.
  const ink='#0e1c32',shadow='#203353',dark='#325477',mid='#527da1',sky='#81afc7',pale='#b2d8e0',ice='#e4f6e8',jade='#56dcc5',spark='#caffde';
  const fill=(col,...p)=>poly(c,p,col),stroke=(col,w,...p)=>line(c,p,col,w);
  const point=(x,y,z=0)=>[x*axis-z*depth,y+depth*x*.225+z*axis*.29];
  const hip=point(-31,-39+lift),breast=point(17,-39+lift),head=point(43,-48+lift*.62-how*8);
  c.translate(84,108);c.lineJoin='round';c.lineCap='round';
  function tail(){
   const [x,y]=hip,side=straight?(back?-1:1):0;
   // Each tuft trails the hip. The pale upper edge continues into the side of the rump.
   const knot=(u,j)=>[x-48*axis*u+side*(45*u+Math.sin(t+u*2)*6*u),y-6+u*(18-j*5-depth*6)+Math.sin(t-3.1*u+j*.7)*u*7+j*6.2-Math.pow(u,4)*10];
   for(let j=2;j>=0;j--){
    const edge=[],inner=[],veil=[];
    for(let i=0;i<=10;i++){
     const u=i/10*(1-j*.1),[x,y]=knot(u,j),w=(1-i/10)*10;
     edge.push([x,y-w*.5]);inner.unshift([x,y+w]);veil.unshift([x,y-w*.26]);
    }
    fill(j?dark:mid,...edge,...inner);fill(j===2?mid:j?sky:pale,...edge,...veil);
    stroke(j?sky:ice,1.35,...edge.slice(1,8));
    const end=edge[9];stroke(j?sky:jade,1.3,[end[0],end[1]-3],[end[0]+3*(side||-1),end[1]-4]);
    stroke(j===1?jade:pale,1.5,...edge.slice(3,10).map(([x,y],i)=>[x,y+5+Math.sin(i*.54+t+j)]));
   }
  }
  function leg(hind,z){
   const far=profile?z<0:back?!hind:hind,ph=t+(hind?Math.PI+.35:0)+(z>0?Math.PI:0);
   const stride=Math.sin(ph)*14*run,up=Math.max(0,Math.cos(ph))*9*run;
   const x=hind?-30:18,side=z*(hind?11:10);
   const top=point(x,-38+lift,side*.85),knee=point(x+stride*.42+(hind?7:-5),-21+lift*.45-up*.45,side);
   const hock=point(x+stride*.7+(hind?-7:1),-10-up,side);
   const paw=point(x+stride,-2-up-lost*9,side);
   const a=far?shadow:dark,b=far?dark:sky,d=far?mid:pale;
   stroke(ink,8,knee,hock,paw);stroke(a,6,knee,hock,paw);
   stroke(b,3.8,knee,hock,paw);stroke(d,1.3,[knee[0]-1,knee[1]],[hock[0]-1,hock[1]],[paw[0]-1,paw[1]]);
   oval(c,top[0],top[1]+4,hind?10:8,12,a);
   stroke(a,12,top,knee);stroke(b,7,[top[0]-1,top[1]+4],knee);
   stroke(d,2.1,[top[0]-3,top[1]],[top[0]-4,top[1]+8],[knee[0]-2,knee[1]]);
   c.save();c.translate(...paw);
   oval(c,axis*2,-.5,5,3,a);oval(c,axis*2,-1,4,2,b);
   for(let j=-1;j<2;j++){const px=axis*3+j*2.7;
    stroke(a,2.8,[px,-1],[px+axis*1.6,1]);stroke(far?sky:ice,1.35,[px,-1],[px+axis*1.7,1]);}
   c.restore();
  }
  function flank(){
   stroke(shadow,26,hip,breast);
   stroke(dark,21,[hip[0],hip[1]-2],[breast[0],breast[1]-3]);
   oval(c,...hip,16,15,dark);oval(c,...breast,18,19,shadow);
   if(!straight){
    c.save();c.translate(...hip);c.transform(axis,depth*.225,0,1,0,0);
    fill(mid,[-14,1],[-13,-10],[-5,-16],[18,-16],[36,-19],[57,-12],[42,-6],[29,-10],[17,-7],[19,-11],[4,-6],[7,-10]);
    fill(sky,[-13,-7],[-5,-16],[18,-17],[37,-20],[41,-15],[8,-13],[-5,-9],[-1,-13]);
    stroke(pale,2,[-12,-9],[-6,-15],[17,-16],[35,-19]);
    for(let j=0;j<5;j++){
     const x=16+j*5,y=-9+(j&1);
     stroke(ink,4,[x,y],[x+3,y+5],[x+2,4+j*1.6],[x-1,6+j*1.45]);
     stroke(j<2?sky:pale,2.25,[x,y],[x+3,y+5],[x+2,3+j*1.6],[x-1,6+j*1.45]);
     stroke(j===2?jade:mid,1,[x+1,y+3],[x+1,1]);
    }
    c.restore();
   }
   c.save();c.translate(...hip);
   fill(mid,[-15,0],[-14,-9],[-5,-15],[5,-14],[13,-7],[8,-4],[11,1],[1,-4],[-5,4],[-4,-3]);
   stroke(sky,3,[-14,-4],[-10,-11],[-3,-13],[4,-13]);stroke(pale,1.45,[-10,-10],[-3,-13],[3,-13]);
   c.restore();
  }
  function mane(){
   stroke(shadow,32,breast,head);
   stroke(mid,25,[breast[0]-2,breast[1]-3],[head[0],head[1]-3]);
   c.save();c.translate(...breast);
   const v=how*5;
   fill(dark,[-24,-11],[-12,-22-v],[5,-23-v],[17,-12],[21,-2],[16,-4],[12,17],[9,12],[3,23],[-1,16],[-6,21],[-9,12],[-12,14],[-15,6],[-20,8],[-16,-3],[-24,0],[-17,-10]);
   for(const [x,y,a] of [[-18,-12,.6],[-13,-7,.45],[-8,-3,.34],[-2,1,-.12],[4,-3,-.25],[9,-4,-.48],[13,-6,-.6]]){
    c.save();c.translate(x,y-v);c.rotate(a);
    fill(mid,[-4,-9],[4,-8],[6,1],[3,0],[4,14],[0,9],[-2,13],[-5,1]);
    fill(sky,[-3,-7],[2,-9],[4,0],[0,-2],[0,7],[-4,2]);
    stroke(pale,1.3,[-3,-7],[-4,-2],[-2,3]);c.restore();
   }
   fill(pale,[-22,-13],[-13,-23-v],[-4,-25-v],[11,-24-v],[6,-17-v],[-2,-20-v],[-11,-14-v],[-10,-18-v]);
   stroke(ice,1.5,[-22,-13],[-12,-23-v],[-4,-24-v]);
   if(!back){stroke(dark,3,[-6,5],[2,11],[9,3]);fill(jade,[-1,11],[2,9],[5,11],[2,16]);stroke(spark,1.5,[2,11],[2,13]);}
   c.restore();
  }
  let jaw;
  function skull(){
   c.save();c.translate(...head);c.rotate(-how*(straight?0:.93)+Math.sin(t)*.04*run);
   const ear=(x,y,s)=>{
    c.save();c.translate(x,y);c.scale(s,1);c.rotate(-.05+Math.sin(t+.5*s)*.095);
    fill(ink,[-7,1],[-6,-7],[5,-17],[7,-14],[6,-4],[3,4]);
    fill(sky,[-6,1],[-4,-6],[5,-15],[4,-4],[1,3]);
    fill(back?dark:shadow,[-2,-3],[4,-12],[3,-3],[1,1]);
    stroke(ice,1.5,[-5,-4],[4,-14]);c.restore();
   };
   ear(straight?10:4,-10,1);ear(straight?-10:-7,-10,-1);
   fill(shadow,[-14,-8],[-6,-15],[6,-15],[14,-7],[16,5],[18,11],[12,9],[8,14],[1,17],[-12,11],[-18,14],[-15,6],[-19,7]);
   fill(mid,[-15,-7],[-6,-14],[6,-14],[14,-6],[13,1],[17,7],[8,3],[8,11],[1,14],[-7,10],[-14,11],[-11,6],[-17,5]);
   fill(sky,[-12,-9],[-5,-14],[5,-14],[11,-10],[12,-5],[6,-8],[9,1],[0,5],[-10,-1],[-13,3],[-10,-6]);
   stroke(pale,2,[-10,-10],[-4,-13],[5,-13],[10,-10]);
   if(back){
    fill(dark,[-14,-2],[-7,1],[-10,-7],[0,0],[5,-6],[12,-2],[17,8],[10,4],[12,12],[3,9],[0,16],[-6,9],[-14,10]);
    fill(sky,[-12,-7],[-5,-9],[-1,-3],[6,-8],[11,-4],[4,-1],[1,6],[-3,1],[-10,4]);
    if(!straight){
     fill(shadow,[12,-10],[19,-10],[22,-14],[25,-11],[23,-5],[13,0]);
     stroke(pale,2,[10,-10],[19,-11],[21,-13]);
     stroke(jade,2,[10,-5],[13,-7]);
    }
   }else{
    const open=how*4+Math.sin(t)*1.1+5;
    const length=straight?0:profile?25:17,low=straight?9:profile?1:5;
    const muzzle=straight?6:5;
    const lower=[[-5,8],[length-muzzle,low+open+5],[length+2,low+open+3]];
    fill(ink,[-5,4],[length+4,low],[length+3,low+open+4],[length-5,low+open+7],[-2,13]);
    stroke('#8c4066',2.7,[-2,8],[length-1,low+open+2]);
    stroke(ink,6,...lower);stroke(sky,3.8,...lower);stroke(pale,1.6,...lower.map(([x,y])=>[x,y-.8]));
    stroke(ink,2.5,[-8,4],[length-6,low+3],[length+4,low+1]);
    fill(pale,[-4,1],[2,-5],[length+3,low-4],[length+4,low+1],[length-muzzle,low+3],[-7,5],[-9,3]);
    fill(sky,[-1,-1],[1,-7],[length+1,low-4],[length-3,low-1],[0,1]);
    fill(ink,[length-4,low-4],[length+3,low-5],[length+5,low-3],[length+3,low+1],[length,low+2],[length-3,low]);
    stroke(sky,1.4,[length-2,low-3],[length+2,low-4]);
    stroke(ice,1.8,[-8,2],[-4,1],[-1,-2]);stroke(ice,1.5,[-4,-8],[0,-12],[4,-10]);
    for(const dx of straight?[-4,4]:[0,-6,-12]){
     const x=length+dx,y=low+2;
     fill(ice,[x-3,y],[x+1,y],[x-2,y+(dx===-6?3:6)]);
    }
    for(const s of [-1,1]){
     if(s>0&&profile)continue;
     c.save();c.translate(straight?0:profile?13:4,straight?1:-2);c.scale(s,1);
     fill(pale,[1,-8],[6,-9],[14,-6],[8,-6],[13,5],[6,7],[3,2]);
     fill(ink,[1,-3],[12,-7],[10,0],[8,5],[7,1],[3,2]);
     stroke(dark,2,[0,-5],[7,-8],[11,-9]);stroke(jade,3,[4,-1],[8,-3]);stroke(spark,1.7,[4,-1],[7,-2]);
     stroke(ice,1.4,[7,5],[11,3],[15,5]);c.restore();
    }
   }
   const mat=c.getTransform(),bite=new DOMPoint(back?10:straight?0:profile?22:14,back?2:straight?13:8).matrixTransform(mat);
   jaw=[(bite.x-84)*.5,(bite.y-108)*.5];c.restore();
  }
  if(!back)tail();
  leg(true,-1);leg(false,-1);
  if(back){skull();mane();leg(false,1);flank();leg(true,1);tail();}
  else{flank();leg(true,1);leg(false,1);mane();skull();}
  // A single evaporation front rises through fur. Wind strips trail the silhouette.
  const id=c.getImageData(0,0,W,H),d=id.data;
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
   const k=(y*W+x)*4;
   if(d[k+3]<120){d[k+3]=0;continue;}
   d[k+3]=255;
   if(!dying)continue;
   const band=124-120*lost+(x-84)*.19+Math.sin(.19*x+t)*4+Math.sin(x*.81)*2-y;
   if(band<0)d[k+3]=0;
   else if(band<3){d[k]=135;d[k+1]=246;d[k+2]=230;}
  }
  for(let k=4;k<d.length-4;k+=4){
   if(!d[k+3]&&(d[k-1]===255||d[k+7]===255||d[k-W*4+3]===255||d[k+W*4+3]===255)){
    d[k]=14;d[k+1]=28;d[k+2]=50;d[k+3]=245;
   }
  }
  c.putImageData(id,0,0);
  if(dying)for(let j=0;j<16;j++){
   const age=(lost*1.6+j*.67)%1,x=(j%7-3)*(straight?6:14)*(1-lost*.7)+Math.sin(age*7+j)*4,y=-12-43*lost-age*22+5*Math.sin(j*2.7);
   if(lost<.1*age||lost>.72+j%5*.08)continue;
   stroke(j%3?pale:jade,1.6,[x,y],[x+2,y-3],[x+1,y-4-age*2]);
  }
  cv.fzO=[42,54,84,62];cv.fzPx=true;
  const frame=activeCorrection?mirror(cv):cv;
  frame.wolfJaw=[jaw[0]*(activeCorrection?-1:1),jaw[1]];
  cache.set(key,frame);return frame;
 }
 fzWolfSprite=(phase,howl)=>wolfFrame(phase,howl);
 FZ_DIE.wolf=f=>wolfFrame(4*f/FZ_N,0,f);
 function make(kind,args){
  args=normalize(kind,args);const key=activeView+'|flip:'+activeCorrection+'|'+kind+'|'+args.join('|')+'|'+FZ_NOOUT;if(cache.has(key))return cache.get(key);const S=sizes[kind],live=render2(kind,args),cv=canvas(S[0]*3,S[1]*3),c=cv.getContext('2d',{willReadFrequently:true});c.imageSmoothingEnabled=false;c.drawImage(live,0,0,cv.width,cv.height);
  const d=c.getImageData(0,0,cv.width,cv.height).data;cv.fzSol=new Uint8Array(cv.width*cv.height);for(let i=0;i<cv.fzSol.length;i++)cv.fzSol[i]=d[i*4+3]>150?1:0;cv.hauntLive=live;cv.hauntKind=kind;cv.hauntArgs=args.slice();if(cache.size>=900)cache.delete(cache.keys().next().value);cache.set(key,cv);return cv;
 }
 fzNoonSprite=(...a)=>{a=normalize('noon',a);return fzPxSprite('noon'+a.join('_'),60,88,30,80,()=>make('noon',a));};
 fzBansheeSprite=(...a)=>{a=normalize('ban',a);return fzPxSprite('ban'+a.join('_'),64,84,32,30,()=>make('ban',a));};
 fzLeshySprite=(...a)=>{a=normalize('les',a);return fzPxSprite('les'+a.join('_'),36,50,18,48,()=>make('les',a));};
 fzKikSprite=(...a)=>{a=normalize('kik',a);return fzPxSprite('kik'+a.join('_'),26,32,13,30,()=>make('kik',a));};
 fzVodSprite=(...a)=>{a=normalize('vod',a);if(!waterReady())return nativeSprite('vodPending'+a.join('_'),30,28,15,26,()=>raw.vod(...a));return fzPxSprite('vod'+a.join('_'),30,28,15,26,()=>make('vod',a));};
 fzRusSprite=(...a)=>{a=normalize('rus',a);return fzPxSprite('rus'+a.join('_'),22,30,11,28,()=>make('rus',a));};
 fzNoonPx=(...a)=>make('noon',a);fzBansheePx=(...a)=>make('ban',a);fzLeshyPx=(...a)=>make('les',a);fzKikPx=(...a)=>make('kik',a);fzVodPx=(...a)=>waterReady()?make('vod',a):raw.vod(...a);fzRusPx=(...a)=>make('rus',a);
 fzPxSprite=function(key,w,h,ox,oy,draw){
  if(!/^(noon|ban|les|kik|vod|rus)/.test(key))return nativeSprite(key,w,h,ox,oy,draw);
  const source=nativeSprite('hauntv5:'+(key.startsWith('vod')?'waterwell1:':'')+activeView+':'+activeCorrection+':'+key,w,h,ox,oy,draw);if(!source)return source;if(down.has(source))return down.get(source);
  // Death effects are already present on the cached 3x surface.
  const material=/D\d+$/.test(key)?null:draw();let cv;
  if(material?.hauntLive)cv=material.hauntLive;else{cv=canvas(w*2,h*2);const c=cv.getContext('2d');c.imageSmoothingEnabled=false;c.drawImage(source,0,0,cv.width,cv.height);cv.fzO=[ox,oy,w,h];cv.fzPx=true;}down.set(source,cv);return cv;
 };
 fzBansheeArt=function(lv,p,Q,wide=0){return Q===3&&!rawMode?make('ban',[lv,p]):nativeBanArt(lv,p,Q,wide);};
 clear();
 globalThis.FantasyPublishedHaunts={version:4,phaseCount:FZ_N,ready:assets.ready,assets,kinds:Object.keys(raw),sizes,raw,cache,render:make,
  before(kind,args){rawMode=true;try{const source=raw[kind](...args),cv=canvas(source.width,source.height),S=sizes[kind];cv.getContext('2d').drawImage(source,0,0);cv.fzO=[S[2],S[3],S[0],S[1]];return cv;}finally{rawMode=false;}},
  after:make,pose,headings,viewPose,headingOf,requiredAssets:[assets.source,assets.headSource,...Object.values(assets.viewSources)],
  frame(kind,args=[0,0,-1],direction='S',face){args=normalize(kind,args);direction=headings.includes(direction)?direction:'S';const i=headings.indexOf(direction),f=face??(i>=5?-1:1),key='frame|'+kind+'|'+args.join('_')+'|'+direction+'|'+f;if(displayCache.has(key))return displayCache.get(key);const cv=context(direction,f,()=>{const source=make(kind,args).hauntLive;return f<0?mirror(source):source;});displayCache.set(key,cv);return cv;},
  death(kind,frame=0,direction='S',face){direction=headings.includes(direction)?direction:'S';const i=headings.indexOf(direction),f=face??(i>=5?-1:1),n=((Math.round(Number(frame)||0)%FZ_N)+FZ_N)%FZ_N,key='death|'+kind+'|'+n+'|'+direction+'|'+f;if(displayCache.has(key))return displayCache.get(key);const cv=context(direction,f,()=>{const source=FZ_DIE[kind](n);return f<0?mirror(source):source;});displayCache.set(key,cv);return cv;},
  setHeading(actor,direction){if(headings.includes(direction))pinned.set(actor,direction);else pinned.delete(actor);},
  anchors(kind,args=[0,0,-1],direction='S',face){const i=headings.indexOf(direction),f=face??(i>=5?-1:1);return context(direction,f,()=>({foot:[0,0],native:pose(kind,normalize(kind,args)).map(q=>[q.h[0]*f,q.h[1]]),actual:(kind==='vod'?waterArms(normalize(kind,args)):viewPose(kind,normalize(kind,args))).map(q=>[q.h[0]*(activeCorrection?-1:1)*f,q.h[1]])}));},
  wellAnchor:waterWellAnchor,wellUpper:waterWellUpper,
  waterMaskStats(){let bytes=0;for(const[frame,mask]of waterMasks)bytes+=(frame.width*frame.height+mask.width*mask.height)*4+(frame.waterRGBA?.byteLength||0);return{entries:waterMasks.size,rgbaBytes:bytes,maxEntries:24,maxRgbaBytes:967680};},
  waterFrameState(actor){const s=waterShown.get(actor);return s?{...s,args:s.args.slice(),hand:s.hand.slice()}:null;},
  waterCargoState(actor){const s=waterCargoShown.get(actor);return s?{...s,args:s.args.slice(),hand:s.hand.slice(),at:s.at.slice(),from:s.from.slice()}:null;},
  cacheStats:()=>({entries:cache.size,rgbaBytes:cache.bytes,maxEntries:cache.maxEntries,maxRgbaBytes:cache.maxBytes,hits:cache.hits,misses:cache.misses,displayEntries:displayCache.size,displayRgbaBytes:displayCache.bytes,displayMaxEntries:displayCache.maxEntries,displayMaxRgbaBytes:displayCache.maxBytes}),
  renderSpec:{backingScale:2,worldPixelStep:.5,handRig:'native coordinates; entirely new painted limbs',autoOutline:false,body:'complete v3 atlas, no native pixels'},nativeBanArt};
})();
