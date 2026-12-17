/* Humanoid frogfolk only. Artwork and transient direction context only. */
(() => {
 'use strict';if(window.FrogDirections)return;
 const frogKinds=['ftG','ftB','ftP','ftR','ftK','ftQ','ftZ','ftZF'];
 const kinds=frogKinds.filter(k=>NA_SPEC[k]);
 const headings=['S','SE','E','NE','N','NW','W','SW'],views=['S','SE','E','NE','N','NE','E','SE'];
 const oldFrame=naFrame,oldDraw=neuDraw,oldBlit=blitFine;
 const facing=new WeakMap(),forced=new WeakMap();
 function headingOf(n){
  if(forced.has(n))return forced.get(n);
  const prev=facing.get(n),target=n.tg&&typeof neuUnit==='function'?neuUnit(n.tg):null;
  let dx=0,dy=0,h=prev?.h??(n.vf?0:n.face<0?6:2);
  if(target&&['atk','chase','idle'].includes(n.st)){dx=target.x-n.x;dy=target.y-n.y}
  else if(prev){dx=n.x-prev.x;dy=n.y-prev.y}
  if(n.st!=='die'){
   if(Math.hypot(dx,dy)>.0005)h=(Math.round(Math.atan2(dx,dy)/(Math.PI/4))+8)%8;
   else if(prev&&n.face!==prev.face)h=n.face<0?6:2;
  }
  facing.set(n,{x:n.x,y:n.y,face:n.face,h});
  return headings[h];
 }
 const cache=new Map(),publicFrames=new WeakMap(),lastWorldFrame=new WeakMap(),projectileStarts=new WeakMap();
 const errors=[];
 let redraw;
 const redrawCount=20;
 const redrawFrames=new Map();
 const redrawStartup=window.FrogRedrawStart;
 let redrawBytes=0;
 const startup=window.FrogStartFrames;
 // Texel coordinates of the staff light on the five bundled ftR idle poses.
 // These match ember[view].i0 in frogfolk-redraw/frames.json even before either request completes.
 const startupEmbers={S:[116,84],SE:[119,85],E:[117,74],NE:[119,84],N:[119,84]};
 let frequent,rare,activeActor=null,proceduralBuilds=0,pendingHolds=0,fullMaterializations=0;
 const script=document.currentScript;
 const redrawReady=loadRedraw();
 const useRedraw=!!script?.dataset.redraw;
 const frequentFile=useRedraw?null:script?.dataset.frequentFrames,rareFile=useRedraw?null:script?.dataset.rareFrames;
 const gzipAvailable=typeof DecompressionStream==='function';
 let frequentPending=!!(frequentFile&&gzipAvailable&&startup),rarePending=!!(rareFile&&gzipAvailable&&startup);
 if((frequentFile||rareFile)&&!startup)errors.push('Frog startup poses missing');
 const frequentReady=loadBank(frequentFile,readFrequentFrames).then(bank=>{
  frequent=bank;frequentPending=false;return !!bank;
 });
 const rareReady=loadBank(rareFile,readRareFrames).then(bank=>{
  rare=bank;rarePending=false;return !!bank;
 });
 const bakedReady=useRedraw?redrawReady:Promise.all([frequentReady,rareReady]).then(results=>results.every(Boolean));
 async function loadBank(file,read){
  if(!file)return;
  if(!gzipAvailable){errors.push('Frog frame bank: gzip unavailable');return;}
  try{
   const response=await fetch(new URL(file,script.src));
   if(!response.ok||!response.body)throw Error('HTTP '+response.status);
   const bytes=new Uint8Array(await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
   const {frames,unique}=read(bytes,new DataView(bytes.buffer));
   return {frames,unique,bytes:bytes.byteLength};
  }catch(e){errors.push('Frog frame bank '+file+': '+e.message);}
 }
 async function loadRedraw(){
  if(!script?.dataset.redraw)return false;
  try{
   const base=new URL(script.dataset.redraw,script.src);
   const atlas=new Image();
   atlas.src=new URL('atlas.png',base);
   const [index]=await Promise.all([fetch(new URL('frames.json',base)).then(response=>{
    if(!response.ok)throw Error('HTTP '+response.status);
    return response.json();
   }),atlas.decode()]);
   if(index.size[0]!==atlas.naturalWidth||index.size[1]!==atlas.naturalHeight)throw Error('atlas geometry');
   // Decode the full atlas off the scene draw. Keep the original source
   // rectangles and transforms, including rotated and mirrored poses.
   let source=atlas;
   if(typeof createImageBitmap==='function'){
    try{source=await createImageBitmap(atlas);}catch(error){/* keep the decoded image */}
   }
   redraw={cells:index.cells,atlas:source,ember:index.ember};
   return true;
  }catch(error){errors.push('Frog redraw: '+error.message);return false;}
 }
 function redrawPose(kind,view,phase){
  const has=frame=>Object.hasOwn(redraw.cells,[kind,view,frame].join('/'));
  let pose=phase;
  if(/^i\d+$/.test(phase)||phase==='ready')pose='i0';
  if(/^w\d+$/.test(phase)||phase==='step'){
   const tick=phase==='step'?3:Number(phase.slice(1));
   pose='w'+[0,0,3,3,3,6,6,6,9,9,9,0][tick];
   if(!has(pose))pose=tick<6?'w0':'w6';
  }
  if(/^c\d+$/.test(phase)&&has('c4')){
   const tick=Number(phase.slice(1));
   if(tick>=2&&tick<=6)return 'c4';
  }
  if(/^[ac]\d+$/.test(phase)||['windup','strike','recover'].includes(phase)){
   const tick=Number(phase.slice(1));
   if(!has('a5'))return null;
   if(phase==='windup')pose=has('a3')?'a3':'i0';
   else if(phase==='strike')pose='a5';
   else if(phase==='recover')pose=has('a9')?'a9':'i0';
   else{
    pose=['i0','i0','a3','a3','a3','a5','a6','a7','a7','a9','a9','i0'][tick];
    if(!has(pose))pose=tick<4||tick>8?'i0':'a5';
   }
  }
  if(/^d\d+$/.test(phase))return Number(phase.slice(1))>=6&&has('d11')?'d11':'i0';
  if(/^z\d+$/.test(phase))return has('z0')?'z0':'i0';
  if(/^j\d+$/.test(phase)||/^v\d+$/.test(phase))return has('j6')?'j6':'w6';
  if(/^t\d+$/.test(phase))return Number(phase.slice(1))>=3&&Number(phase.slice(1))<=8?(has('t5')?'t5':'a5'):'i0';
  if(!has(pose))return 'i0';
  return pose;
 }
 function redrawMotion(kind,phase,key,blend=0){
  const marker=/^([a-z])(\d+)$/.exec(phase);
  const P=blend&&marker?naMix(pose(kind,phase),pose(kind,marker[1]+(Number(marker[2])+1)),blend):pose(kind,phase);
  if(/^d\d+$/.test(phase))return key==='d11'?[0,0,0]:[P.x||0,P.y||0,P.rot||0];
  if(/^j\d+$/.test(phase)||/^v\d+$/.test(phase)){
   if(/^j/.test(phase)&&(P.air||0)<.15)return [0,P.crouch?1:0,0,'w6'];
   return [Math.round(P.x||0),Math.round(P.y||0),P.rot||0];
  }
  if(/^z\d+$/.test(phase))return [0,-(1-Math.cos((Number(phase.slice(1))+blend)/12*Math.PI*2))*.45,0];
  if(/^w\d+$/.test(phase))return [0,P.y||0,(P.leg||0)*.024];
  if(/^a\d+$/.test(phase)&&kind!=='ftR')return [(P.x||0)*.36,P.y||0,(P.rot||0)*.22];
  if(/^[ct]\d+$/.test(phase)&&['c4','t5'].includes(key))return [P.x||0,P.y||0,P.rot||0];
  if(/^i\d+$/.test(phase))return [0,Math.round((P.y||0)*2)/2,0];
  if(/^[hrp]\d+$/.test(phase)||['parry','hurt','stagger','roar'].includes(phase)){
   return [P.x||0,P.y||0,P.rot||0];
  }
  return [0,0,0];
 }
 function visualSample(phase,actor){
  const match=/^([a-z])(\d+)$/.exec(phase);
  if(!match||!actor)return [phase,0];
  const [,prefix,number]=match,index=Number(number);
  const nativeCount=prefix==='h'||prefix==='p'?NA_HURT_N:NA_N;
  let clock;
  if(actor.ov?.[index]===phase)clock=actor.ovT/(actor.ovP||.14);
  else if(prefix==='d'&&actor.st==='die')clock=actor.dt/.055;
  else if(prefix==='a'&&actor.st==='atk')clock=actor.atkT/NA_ATK_T*NA_N;
  else if(prefix==='w')clock=actor.ph*1.5;
  else if(prefix==='i')clock=Game.time*10+actor.id;
  else if(prefix==='v')clock=actor.winT*10;
  else if(prefix==='z')clock=Game.time*4.8+actor.id;
  if(!Number.isFinite(clock))return [phase,0];
  const loop=/^[iwvz]$/.test(prefix)&&!actor.ov;
  const native=loop?((clock%nativeCount)+nativeCount)%nativeCount:Math.min(nativeCount-.001,Math.max(0,clock));
  if(Math.floor(native)!==index)return [phase,0];
  const sample=Math.min(nativeCount-1,Math.floor(native/nativeCount*redrawCount)*nativeCount/redrawCount);
  const floor=Math.floor(sample);
  return [prefix+floor,sample-floor];
 }
 function redrawnFrame(kind,view,phase,actor){
  const keyKind=kind==='ftZF'?'ftZ':kind;
  const base=[keyKind,view,'i0'].join('/');
  const [sample,blend]=visualSample(phase,actor);
  const key=redraw?redrawPose(keyKind,view,phase):'i0';
  const motion=redraw?redrawMotion(kind,sample,key,blend):[0,0,0];
  const [mx,my,rotation,override]=motion;
  const id=[keyKind,view,override||key].join('/');
  const cell=redraw?.cells[id]||redraw?.cells[base],starting=redrawStartup?.[base];
  const tx=Math.round(mx*2),ty=Math.round(my*2);
  // The raster moves in half-pixel steps. Poses with the same rounded
  // translation already draw the same canvas, even if the clock is between ticks.
  const code=(redraw?'atlas:':'start:')+id+':'+tx+':'+ty+':'+rotation;
  if(redrawFrames.has(code))return redrawFrames.get(code);
  const spec=NA_SPEC[kind],ax=spec.ax*2,ay=spec.ay*2;
  const [x,y,width,height,dx,dy]=cell||[0,0,starting?.[2]||1,starting?.[3]||1,starting?.[0]||0,starting?.[1]||0];
  const cs=Math.cos(rotation),sn=Math.sin(rotation);
  const pivotY=/^d/.test(phase)?ay-height*.31:ay;
  const corners=[[dx,dy],[dx+width,dy],[dx,dy+height],[dx+width,dy+height]].map(([px,py])=>[
   ax+tx+(px-ax)*cs-(py-pivotY)*sn,
   pivotY+ty+(px-ax)*sn+(py-pivotY)*cs,
  ]);
  const left=Math.min(0,Math.floor(Math.min(...corners.map(p=>p[0]))));
  const top=Math.min(0,Math.floor(Math.min(...corners.map(p=>p[1]))));
  const right=Math.max(spec.w*2,Math.ceil(Math.max(...corners.map(p=>p[0]))));
  const bottom=Math.max(spec.h*2,Math.ceil(Math.max(...corners.map(p=>p[1]))));
  const cv=mkCanvas(right-left,bottom-top),context=cv.getContext('2d');
  context.imageSmoothingEnabled=false;
  if(cell){
   context.translate(ax+tx-left,pivotY+ty-top);
   context.rotate(rotation);
   context.drawImage(redraw.atlas,x,y,width,height,dx-ax,dy-pivotY,width,height);
  }else if(starting){
   const {img}=decodeBaked(starting);
   context.putImageData(img,dx-left,dy-top);
  }
  cv.fine=2;cv.creatureDirections=true;cv.frogRedraw=true;
  cv.frogRedrawSource=cell?'atlas':starting?'startup':'missing';
  cv.frogRedrawPose=cell?cell===redraw.cells[id]?id.split('/').at(-1):'i0':'i0';
  const frame={cv,w:cv.width/2,h:cv.height/2,ax:(ax-left)/2,ay:(ay-top)/2,view};
  const size=cv.width*cv.height*4;
  redrawFrames.set(code,frame);redrawBytes+=size;
  while(redrawBytes>18*1024*1024&&redrawFrames.size>1){
   const first=redrawFrames.keys().next().value,old=redrawFrames.get(first).cv;
   redrawBytes-=old.width*old.height*4;redrawFrames.delete(first);
  }
  return frame;
 }
 function readPayload(bytes,view,p){
  const x=view.getUint16(p,true),y=view.getUint16(p+2,true),w=view.getUint16(p+4,true),h=view.getUint16(p+6,true);
  const size=view.getUint32(p+8,true),start=p+12,end=start+size;
  if(!w||!h||size<2||end>bytes.length)throw Error('Invalid frame record');
  return {record:[x,y,w,h,bytes.subarray(start,end)],end};
 }
 function readFrequentFrames(bytes,view){
  const frames=new Map();
  if(view.getUint32(0)!==0x46524731||view.getUint16(4,true)!==1440)throw Error('Invalid frequent header');
  let p=6;
  for(let i=0;i<1440;i++){
   const kind=frogKinds[bytes[p]],direction=views[bytes[p+1]],tick=bytes[p+2];
   if(!kind||!direction||bytes[p+1]>=5||tick>=36)throw Error('Invalid frequent key');
   const {record,end}=readPayload(bytes,view,p+3);
   const key=kind+'|'+direction+'|'+'iwa'[Math.floor(tick/12)]+tick%12;
   frames.set(key,record);p=end;
  }
  if(p!==bytes.length||frames.size!==1440)throw Error('Invalid frequent table');
  return {frames,unique:frames.size};
 }
 function readRareFrames(bytes,view){
  const size=view.getUint16(4,true),count=view.getUint16(6,true),data=[];
  if(view.getUint32(0)!==0x46524732||size!==3540||!count||count>size)throw Error('Invalid rare header');
  let p=8+size*6;
  for(let i=0;i<count;i++){
   const {record,end}=readPayload(bytes,view,p);
   data.push(record);p=end;
  }
  const frames=new Map();
  for(let i=8;i<8+size*6;i+=6){
   const kind=frogKinds[bytes[i]],direction=views[bytes[i+1]],prefix=bytes[i+2];
   const fr=prefix?String.fromCharCode(prefix)+bytes[i+3]:NA_FRAMES.fight[bytes[i+3]];
   const record=data[view.getUint16(i+4,true)];
   if(!kind||!direction||bytes[i+1]>=5||!record||!statesByKind.get(kind)?.has(fr)||isFrequent(fr))throw Error('Invalid rare key');
   frames.set(kind+'|'+direction+'|'+fr,record);
  }
  if(p!==bytes.length||frames.size!==size)throw Error('Invalid rare table');
  return {frames,unique:count};
 }
 function isFrequent(fr){return /^[iwa]\d+$/.test(fr);}
 let active='E',bytes=0,hits=0;const maxBytes=32*1024*1024,maxEntries=1100;
 function stateSet(kind){return new Set([...NA_ALL,...NA_FRAMES.parry,...NA_FRAMES.roar,...(NA_EXTRA[kind==='ftZF'?'ftZ':kind]||[]).flatMap(s=>NA_FRAMES[s]||[])])}
 const statesByKind=new Map(kinds.map(kind=>[kind,stateSet(kind)]));
 const clamp=x=>Math.max(0,Math.min(1,x)),lerp=(a,b,t)=>a+(b-a)*t;
 function tools(c,P){const K=x=>naK(P,x);
  let matrix,inverse,radius;
  const fitWeapon=enabled=>{
   c.directionWeaponFit=enabled;
   if(!enabled)return;
   matrix=c.getTransform();
   if(c.directionPost)matrix=c.directionPost.multiply(matrix);
   inverse=matrix.inverse();
   radius=Math.max(Math.hypot(matrix.a,matrix.b),Math.hypot(matrix.c,matrix.d))*.5;
  };
  const point=(x,y,width=0)=>{if(!c.directionWeaponFit)return[x,y];const p=matrix.transformPoint({x,y}),margin=4+width*radius,q={x:Math.max(margin,Math.min(c.canvas.width-margin,p.x)),y:Math.max(margin,Math.min(c.canvas.height-margin,p.y))},r=inverse.transformPoint(q);return[r.x,r.y]};
  const poly=(p,col)=>{c.fillStyle=col;c.beginPath();c.moveTo(...point(...p[0]));for(const a of p.slice(1))c.lineTo(...point(...a));c.closePath();c.fill()};return{K,
   dot:(x,y,w,h,col)=>c.directionWeaponFit?poly([[x,y],[x+w,y],[x+w,y+h],[x,y+h]],col):(c.fillStyle=col,c.fillRect(x,y,w,h)),
   ell:(x,y,w,h,col)=>{if(!c.directionWeaponFit)return ellipse(c,x,y,w,h,col);poly(Array.from({length:20},(_,i)=>[x+Math.cos(i*Math.PI/10)*w,y+Math.sin(i*Math.PI/10)*h]),col)},
   line:(x,y,X,Y,w,col)=>{c.lineCap='round';naLimb(c,...point(x,y,w),...point(X,Y,w),w,col)},poly,fitWeapon
  }
 }
 function frogRig(kind,P,front=false){const role=kind==='ftZF'?'Z':kind.slice(2),cr=P.sleep?1:P.crouch||0,air=P.air||0,dy=cr*3.2,norm=3*NA_SPEC.ftZ.sc,sx=front?-36/norm:role==='Z'?14/norm:3.2+(P.x>0?.4:0),sy=front?-60/norm:role==='Z'?(-58+cr*7)/norm:-17+dy,pipe=P.pipe||0,hx=9.4+(P.a>.5&&role!=='P'?1.2:0)-(P.hurt>.5?1.4:0),hy=-22.4+dy*.8+(P.hurt>.5?1:0)+(P.sleep?1.6:0);let H,phi;
  const r0=[sx+9,sy+6],wnd=[sx-3.5,sy+1],str=[sx+14,sy-.5];
  if(air>.3)H=[sx+6,sy-2-air*4];else if(P.up>.5)H=[sx+4,sy-14+(1-P.up)*6];else if(P.b>.5)H=[sx+8,sy-2.5];else if(P.cast>0&&['P','R','K','Q'].includes(role))H=[sx+8+P.cast*2,sy-7-P.cast*5];else if(pipe>0)H=[hx+5-pipe,hy+4+(1-pipe)*4];else H=P.a<0?[lerp(r0[0],wnd[0],-P.a),lerp(r0[1],wnd[1],-P.a)]:[lerp(r0[0],str[0],Math.min(1,P.a)),lerp(r0[1],str[1],Math.min(1,P.a))];
  phi=air>.3?-.6:P.up>.5?-1.35:P.b>.5?-1.9:P.a<0?lerp(-1.25,['P','R'].includes(role)?-2.5:-.4,-P.a):lerp(-1.25,['P','R'].includes(role)?.25:.06,Math.min(1,P.a));
  if(role==='Z'){const zdy=cr*7;if(air>.3){H=[44/norm,(-96+zdy)/norm];phi=-1.6}else if(P.up>.5){H=[30/norm,-120/norm];phi=-1.7}else if(P.b>.5){H=[48/norm,(-76+zdy)/norm];phi=-2.5}else if(P.a<0){const t=-P.a;H=[(42-t*22)/norm,(-34-t*56+zdy)/norm];phi=-2.15-t*.5}else{const t=Math.min(1,P.a);H=[(42+t*16)/norm,(-34-t*22+zdy)/norm];phi=-2.15+t*.95}}
  if(front){H=[-54/norm,(-34-(P.leg||0)*2)/norm];phi=-Math.PI/2}
  let far=[7+(P.leg||0)*1.6,-1.3-Math.max(0,-(P.leg||0))*1.4];if(air>.3||P.up>.5)far=[sx+10,sy+1-air*8];let farShoulder=[sx-2,sy];if(role==='Z'){const up=air>.3||P.up>.5;far=up?[30/norm,-100/norm]:[(46+(P.leg||0)*4)/norm,-6/norm];farShoulder=[4/norm,(-62+cr*7)/norm]}if(front){far=[(56+(P.leg||0)*2)/norm,-6/norm];farShoulder=[36/norm,-60/norm]}return{far:{shoulder:farShoulder,elbow:[(farShoulder[0]+far[0])/2,(farShoulder[1]+far[1])/2+1],hand:far},shoulder:[sx,sy],elbow:[(sx+H[0])/2-.5,(sy+H[1])/2+2.2],hand:H,angle:phi,hx,hy};
 }
 const materials={
  G:{cloth:'#49503a',fold:'#292e25',seam:'#92916a',plane:'#71764e',rim:'#c7bf87',metal:'#887454',edge:'#dfc082'},
  B:{cloth:'#374e56',fold:'#25383e',seam:'#7c9a91',plane:'#52736e',rim:'#b6cfb3',metal:'#657a73',edge:'#c5d6b9'},
  P:{cloth:'#45375a',fold:'#2b263d',seam:'#8d7ea5',plane:'#68577d',rim:'#b9a5d1',metal:'#737c9e',edge:'#bbd3ec'},
  R:{cloth:'#693c32',fold:'#392522',seam:'#a8674c',plane:'#96533d',rim:'#e6a36d',metal:'#925735',edge:'#e6b467'},
  K:{cloth:'#6d4830',fold:'#372b24',seam:'#ae8760',plane:'#996648',rim:'#dcc295',metal:'#997348',edge:'#f1cb79'},
  Q:{cloth:'#523353',fold:'#302436',seam:'#a07891',plane:'#78516f',rim:'#d4a9b2',metal:'#a07947',edge:'#f2ce83'},
  Z:{cloth:'#503450',fold:'#302537',seam:'#907090',plane:'#715477',rim:'#c9a8b0',metal:'#80583b',edge:'#e4bd70'},
 };
 function frog(c,kind,P,v,fr){const {K,dot,ell,line,poly,fitWeapon}=tools(c,P),role=kind==='ftZF'?'Z':kind.slice(2),T=FT_PAL[role],back=v==='N'||v==='NE',quarter=v==='SE'||v==='NE',side=v==='E',royal=role==='K'||role==='Q',mage=role==='P'||role==='R',norm=3*NA_SPEC.ftZ.sc,nativeFront=kind==='ftZF'&&/^[iw]/.test(fr);
  const M=materials[role],hood=role==='G'||mage||role==='Z';
  const ink=K('#2d3026'),skin=K(T.skin),deep=K(T.skin2),lit=K(shade(T.skin,.25)),cloth=K(M.cloth),fold=K(M.fold),seam=K(M.seam),tan=K(T.belly2),cream=K(T.belly),gold=K('#c39a4f');
  const bronze=K(M.metal),gilt=K(M.edge),rim=K(M.rim),plane=K(M.plane);
  const tassels=role==='Z'?[T.fe[0],'#874d79','#a16579']:T.fe;
  const staffDark=K('#503626'),staffLight=K('#b68a55');
  function onSilhouette(draw){
   c.save();c.globalCompositeOperation='source-atop';
   draw();
   c.restore();
  }
  const volume=(x,y,w,h,col=skin,dark=deep,light=lit)=>{ell(x,y,w+.35,h+.35,ink);ell(x,y,w,h,dark);ell(x-.3,y-.3,w*.84,h*.82,col);ell(x-w*.27,y-h*.4,w*.36,h*.22,light)};
  const limb=(a,b,w,col)=>{line(...a,...b,w+.6,ink);line(...a,...b,w,col);line(a[0]-.35,a[1]-.3,b[0]-.35,b[1]-.3,w*.2,lit)};
  function stitch(x,y){
   switch(role){
    case 'G':
     line(x-2,y-1,x,y+1,.65,bronze);line(x,y+1,x+2,y-1,.55,gilt);
     line(x-2,y+.6,x,y+2.6,.65,bronze);line(x,y+2.6,x+2,y+.6,.55,gilt);
     break;
    case 'B':
     for(let i=0;i<3;i++)line(x-1.6+i*1.35,y-1.25,x-2.1+i*1.35,y+1,.58,i===0?gilt:bronze);
     break;
    case 'P':
     poly([[x-1,y-2],[x+.85,y-.65],[x+.2,y+.1],[x+1.25,y+.35],[x-.9,y+2.2],[x-.35,y+.7],[x-1.45,y+.2]],gilt);
     break;
    case 'R':
     poly([[x-1.8,y+.9],[x-1,y-1.4],[x-.1,y-.5],[x+.6,y-2],[x+1.65,y+1],[x,y+2]],bronze);
     dot(x-.4,y+.25,1,.8,gilt);
     break;
    case 'K':
     line(x-1.8,y-1,x+1.8,y-1,.65,bronze);
     for(const dx of[-1.55,0,1.55])line(x+dx,y-1.55,x+dx,y+1.35,.52,gilt);
     break;
    case 'Q':
     poly([[x-2,y-1.3],[x,y-2.2],[x+2,y-1.3],[x+1.7,y+.9],[x,y+2],[x-1.7,y+.9]],bronze);
     poly([[x-1.15,y-.9],[x,y-1.4],[x+1.15,y-.9],[x+.85,y+.6],[x,y+1.1],[x-.85,y+.6]],gilt);
     break;
   }
  }
  const cr=P.sleep?1:P.crouch||0,air=P.air||0,sw=P.sleep?0:P.leg||0,dy=cr*3.2,R=frogRig(kind,P,nativeFront),headX=(side?R.hx:quarter?4.1:0)+(role==='K'&&fr[0]==='d'?clamp((Math.abs(P.rot)-.5)/.6)*(side||quarter?2:7):0),headY=R.hy+(role==='Z'?air*3.2:0);
  function hand(x,y,far=false){
   volume(x,y,2,1.2);
   const fingers=far&&nativeFront&&v==='S'?[[-1.45,1.75],[0,2.32],[1.45,1.75]]:[[3,.6],[2.6,-.6],[2,1.4]];
   for(const [xx,yy] of fingers){
    line(x,y,x+xx,y+yy,1.1,ink);
    line(x,y,x+xx,y+yy,.65,far?deep:skin);
    dot(x+xx-.4,y+yy-.2,.4,.35,far?skin:lit);
   }
   if(far&&side)onSilhouette(()=>{
    line(x+.65,y+.25,x+2.25,y+.5,.48,lit);
    dot(x+1.7,y-.52,.7,.42,lit);
   });
  }
  function grip(x,y){
   poly([[x-2.05,y-.62],[x-1.22,y-1.36],[x+.45,y-1.23],[x+1.06,y-.36],[x+.85,y+.95],[x-.65,y+1.32],[x-1.89,y+.62]],ink);
   poly([[x-1.75,y-.55],[x-1.12,y-1.02],[x+.28,y-.89],[x+.72,y-.2],[x+.59,y+.61],[x-.54,y+1.03],[x-1.57,y+.4]],skin);
   line(x-1.5,y-.65,x-.74,y-.83,.42,lit);
   line(x-1.64,y-.11,x-.83,y-.2,.4,deep);
   line(x-1.46,y+.45,x-.7,y+.32,.37,deep);
  }
  function weapon(){const H=R.hand;limb(R.shoulder,R.elbow,2.7,skin);limb(R.elbow,H,2.3,skin);line(...R.elbow,...H,1.5,fold);c.save();c.translate(...H);c.rotate(R.angle);fitWeapon(true);
   const shaft=(lo,hi,w=1.4)=>{line(lo,0,hi,0,w+.65,ink);line(lo,0,hi,0,w,K('#8e704a'));line(lo,-.3,hi,-.3,.4,K('#cfb27a'));for(const x of[-2,-1,0,1,2])line(x,-.8,x+.4,.8,.3,tan)};
   if(nativeFront){/* Native straight staff is placed below in body coordinates. */}
   else if(role==='B'){
    if(!P.pipe){
     shaft(-4,8,.8);
     poly([[8,-.9],[11.6,0],[8,.9]],deep);
     line(8.4,-.33,10.35,0,.48,gilt);
     line(-3.5,-.6,-1.7,.45,.5,bronze);
    }
   }else if(role==='G'||royal){
    const lo=role==='Q'?-14:role==='K'?-10:-9,hi=role==='Q'?22:role==='K'?17:14;
    shaft(lo,hi,role==='Q'?1.9:1.3);
    if(role==='G'){
     poly([[hi-1,-1.4],[hi+6,0],[hi-1,1.4],[hi-2,0]],ink);
     poly([[hi,-.8],[hi+5,0],[hi,.8]],K('#83948c'));
     line(hi-.1,-.48,hi+4,.02,.5,gilt);
    }else if(role==='K'){
     for(const y of[-2.2,0,2.2]){
      line(hi-1,y,hi+3.6,y,1.1,bronze);
      line(hi+3.6,y,hi+7,y*.4,.8,gilt);
     }
     line(hi-1,-2,hi-1,2,1.05,fold);
    }else{
     poly([[hi-3,-1.4],[hi+2,-6],[hi+9,-3.4],[hi+9,0],[hi+2,-1.2]],ink);
     poly([[hi-2,-1.8],[hi+2,-5],[hi+8,-3],[hi+7,-1],[hi+2,-1.5]],K('#a8bbb4'));
     line(hi+2,-4.6,hi+7.5,-3.1,.5,gilt);
     dot(hi+4.1,-3.45,.85,.8,K('#716e8e'));
     line(hi+9,0,hi+14,0,1.2,gold);
    }
   }else{
    const hi=role==='Z'?102/norm:19,lo=role==='Z'?-36/norm:-15;
    shaft(lo,hi,1.7);
    if(role==='Z'){
     line(hi-7/norm,0,hi-3/norm,4/norm,.4,staffLight);
     line(hi-9/norm,0,hi-3/norm,-5/norm,.4,staffDark);
     line(lo,0,lo-2,2,.8,staffDark);
    }else{
     line(hi,0,hi+4,3,1.7,fold);
     line(hi+4,3,hi+7,1,1.5,fold);
     const s=2+(P.cast||.18)*2;
     if(role==='P'){
      poly([[24-s,1.6],[24,1.6-s],[24+s,1.6],[24,1.6+s]],bronze);
      poly([[24-s*.65,1.6],[24-.4,1.6-s*.7],[24+.6,1.6],[24,1.6+s*.6]],gilt);
     }else{
      poly([[24-s,1.6+s],[24-s*.75,1.6],[24-s*.18,1.6-s],[24+s*.2,1.6-s*.15],[24+s*.7,1.6-s*.6],[24+s,1.6+s]],fold);
      poly([[24-s*.75,1.6+s*.65],[24-s*.05,1.6-s*.55],[24+s*.65,1.6+s*.55]],K('#cf7b48'));
      dot(23.6,1.6,.85,.7,gilt);
     }
    }
    for(const x of[8,10.2,12.4]){
     line(x,-1.5,x-1,-5-(x%3),.5,tan);
     ell(x-1,-5-(x%3),.5,.6,bronze);
    }
   }
   c.restore();
   fitWeapon(true);
   // Keep the strike marks and the upright flame at their original reach.
   if(side){
    const tip=length=>[H[0]+Math.cos(R.angle)*length,H[1]+Math.sin(R.angle)*length];
    if((role==='G'||royal)&&P.a>.6){
     const [x,y]=tip((role==='Q'?22:role==='K'?17:14)+9);
     for(const s of [-1,1])line(x-2,y+s*5,x+4,y+s*4,.8,K('#d9d6ae'));
    }else if(role==='B'&&!P.pipe&&P.a>.8){
     const [x,y]=tip(8);
     for(const s of [-1,1])line(x+4,y+s*3,x+10,y+s*2.4,.7,K('#cdd9b1'));
    }else if(role==='R'&&!P.dead){
     const [x,y]=tip(24),glow=P.cast>0?P.cast:P.a>.3?.5:.18;
     for(const [i,offset] of [[0,-4],[1,0],[2,3]]){
      const top=y-4.5-glow*4-i;
      poly([[x+offset-1.2,y-1],[x+offset-.55,top+1.2],[x+offset,top],[x+offset+.65,top+1.45],[x+offset+1.2,y-1]],K(i===1?'#d99a5a':'#b86742'));
     }
     dot(x-.4,y-2,.8,.9,gilt);
    }
   }
   if(nativeFront){
    const x=-60/norm, tip=x+8/norm;
    line(x,-2/norm,tip,-152/norm,1.6,staffDark);
    line(x-.2,-2/norm,tip-.2,-152/norm,.7,staffLight);
    line(tip,-152/norm,x+14/norm,-160/norm,.4,staffLight);
    line(tip,-150/norm,x+2/norm,-158/norm,.4,staffDark);
    onSilhouette(()=>{
     for(const y of [-33,-28,-12]){
      const xx=x+8/norm*(y+2/norm)/(-150/norm);
      line(xx-.46,y,xx+.46,y,1.05,bronze);
      line(xx-.48,y-.28,xx+.24,y-.28,.58,gilt);
     }
    });
   }
   fitWeapon(false);
   // Closed fingers overlap the wood. H remains the native wrist point.
   if(nativeFront)grip(...H);
   else if(role==='B'&&P.pipe)hand(...H);
   else{
    c.save();c.translate(...H);c.rotate(R.angle+Math.PI/2);
    grip(0,0);c.restore();
   }
  }
  if(role==='Z'&&!P.dead){fitWeapon(true);line(3,-11+dy,-7,-36+dy,1.55,staffDark);line(-7,-36+dy,-9.4,-39+dy,.9,staffLight);line(-5.6,-32.4+dy,-3.4,-28+dy,.45,tan);ell(-3.4,-27.4+dy,.55,.65,deep);ell(-2.4,-26.6+dy,.55,.65,staffDark);fitWeapon(false)}
  limb(R.far.shoulder,R.far.elbow,2.5,deep);limb(R.far.elbow,R.far.hand,2.1,deep);hand(...R.far.hand,true);
  if(back)weapon();
  // Separate leg projections: paired spread toes in front/back, long tarsus in profile.
  for(const s of[-1,1]){let hip=[s*5,-10+dy*.5],knee=[s*(side?6:9),-7+dy],foot=[s*(side?6:7)+sw*s*(side?3:1),-1.7-Math.max(0,sw*s)*2.4];if(side){hip=[-5+s*3,-10+dy*.55];knee=[hip[0]+lerp(7,-6,air),hip[1]+.6];foot=[lerp(hip[0]+.5+sw*s*3.2,hip[0]-13,air),lerp(-1.9-Math.max(0,sw*s)*2.4-cr*.3,hip[1]+3.4,air)]}else if(air>.3){knee=[s*12,-11];foot=[s*13,-5-air*4]}
   const planted=role==='Z'&&air<=.3&&!P.sleep&&fr[0]!=='d'&&Math.abs(P.rot)<.45&&s*sw<=0;
   const toeDrop=planted?(side?2.1:nativeFront&&v==='S'?-.65:0):0;
   limb(hip,knee,5,s<0?deep:skin);volume((hip[0]+knee[0])/2,(hip[1]+knee[1])/2,4,2.7);limb(knee,foot,2.6,s<0?deep:skin);
   for(const t of[-1,0,1]){
    const x=foot[0]+(side?4:t*1.5),y=foot[1]+(side?t*.6:1.8)+toeDrop;
    line(...foot,x,y,1.2,deep);
    line(foot[0]-.2,foot[1]-.2,x-.2,y-.2,.55,lit);
   }
   onSilhouette(()=>{
    const [kx,ky]=knee,[fx,fy]=foot;
    if(s<0){
     const tx=(hip[0]+kx)/2,ty=(hip[1]+ky)/2;
     poly([[tx-3.1,ty-1.1],[tx-1.9,ty+.1],[kx-.3,ky+.65],[fx+.35,fy-.2],[fx-.8,fy+.6],[kx-1.15,ky+1.2],[tx-2.6,ty+1.7]],role==='Z'?K('#38492f'):deep);
     poly([[tx-2.2,ty-1.9],[tx-.2,ty-2.3],[tx+1,ty-1.35],[tx-.65,ty-.5],[tx-1.8,ty-.65]],role==='Z'?K('#69754a'):skin);
    }
    poly([[kx-1.6,ky-.7],[kx+.8,ky-.9],[kx+1.4,ky+.3],[kx+.3,ky+1.2],[kx-1.5,ky+.7]],bronze);
    line(kx-1.2,ky-.7,kx+.5,ky-.65,.55,gilt);
    line(kx+.6,ky+1.4,fx+.7,fy-.5,.7,deep);
    dot(fx-.65,fy-.7,.8,.45,lit);
   });
  }
  // Hunched torso and a genuinely rear-facing mantle, with fixed stitch clusters.
  const cape=back||role!=='B';if(cape){const fall=clamp((Math.abs(P.rot)-.5)/.6),L=side?lerp(-19,-7,fall):quarter?lerp(-14,-7,fall):lerp(-13,-7,fall),RX=side?2:quarter?9:13;poly([[L*.6,-24+dy],[side?-5:quarter?1:5,-26+dy],[RX,-21+dy],[RX+3+sw*.4,-5],[quarter?0:5,-7],[L+sw*.5,-4]],ink);poly([[L*.6+.6,-23.5+dy],[side?-5:quarter?1:5,-25.3+dy],[RX-.6,-20.5+dy],[RX+2+sw*.4,-6],[quarter?0:5,-8],[L+1+sw*.5,-5]],cloth);for(const x of[-8,-3,3]){const xx=Math.max(L+1,Math.min(RX-1,x));line(xx,-21+dy,xx+sw*.3,-7,.55,fold)}for(let j=0;j<7;j++)dot(L+2+j*(RX-L-4)/6,-6+(j%2)*.4,.45,.6,royal?gold:seam);if(back){poly([[-8,-16+dy],[-4,-16.4+dy],[-3.5,-11],[-7.5,-10.5]],fold);for(let j=0;j<3;j++)line(-7.8+j*1.4,-15.9+dy,-7.3+j*1.4,-15.2+dy,.3,seam);if(quarter){poly([[5,-24+dy],[9,-20+dy],[11+sw*.4,-6],[6,-7],[3,-15]],fold);line(5.8,-22+dy,8.5+sw*.4,-7,.55,seam)}}}
  if(cape)onSilhouette(()=>{
   const left=side?-11:quarter?-9:-9.5,right=side?1:quarter?7.5:10;
   const sway=sw*.4;
   poly([[left,-19+dy],[left+3,-23+dy],[left+5,-22+dy],[left+3+sway,-7],[left+sway,-6]],plane);
   poly([[right-3,-20+dy],[right,-18+dy],[right+1+sway,-7],[right-1+sway,-7.5],[right-4,-14+dy]],fold);
   line(left+1.4,-19+dy,left+1.8+sway,-8.3,.65,seam);
   line(left+1.6,-20.9+dy,left+3.2,-22.3+dy,.78,rim);
   line(left+1.4,-18.5+dy,left+1.3,-16.6+dy,.66,rim);
   if(back){
    const center=quarter?2.8:-1;
    if(role==='Z'){
     poly([[center,-22+dy],[center+3,-17+dy],[center+.6,-13+dy],[center-2.6,-17.4+dy]],bronze);
     poly([[center,-20.8+dy],[center+1.8,-17.1+dy],[center+.5,-14.8+dy],[center-1.6,-17.4+dy]],gilt);
     poly([[center,-19.5+dy],[center+.8,-17.5+dy],[center+.4,-16+dy],[center-.7,-17.4+dy]],fold);
    }else stitch(center,-16.5+dy);
    const patch=left+3.8+sway;
    poly([[patch-1.5,-12.1],[patch+.9,-12.7],[patch+1.7,-10.4],[patch-.9,-9.6]],fold);
    line(patch-1.05,-11.8,patch+.75,-12.25,.55,K('#a17f8e'));
    dot(patch-.8,-10.65,.55,.5,bronze);
   }
   for(let j=0;j<5;j++){
    const x=left+1+j*(right-left-2)/4+sway,y=-7.3+(j%2)*.4;
    line(x-.65,y-.7,x,y,.65,bronze);line(x,y,x+.65,y-.7,.55,gilt);
   }
  });
  if(!back){volume(side?0:quarter?1:0,-13+dy,side?9.6-clamp((Math.abs(P.rot)-.5)/.6)*1.4:quarter?8.5:8,8);volume(side?3.6:quarter?3:0,-11.4+dy,side?5:4.8,5.8,cream,tan,K(shade(T.belly,.2)));line(-5,-17+dy,6,-9+dy,1.6,fold);line(-5.2,-17.3+dy,5.8,-9.3+dy,.45,seam);for(const x of[-2,0,2])ell(x,-14+x*.7+dy,.4,.5,gold);if(mage||royal)volume(3,-12+dy,1.1,1.5,K(role==='R'?'#df9552':'#94c6b6'),fold,K('#efce80'))}
  if(!back)onSilhouette(()=>{
   const x=side?2.1:quarter?.8:-.5,y=-13.7+dy;
   poly([[x-3,y-2.2],[x+1,y-2.8],[x+3,y-1],[x+.9,y+1.2],[x-2.7,y+.4]],fold);
   line(x-2.3,y-1.6,x+.6,y-2.1,.8,bronze);
   poly([[x+.4,y-2.1],[x+1.8,y-1],[x+.6,y+.2],[x-.5,y-.8]],gilt);
   dot(x+.4,y-.95,.75,.6,K('#6a91a1'));
   line(x-2,y+2,x+1.7,y+2.5,.65,tan);
   if(role!=='Z')stitch(x-2,y+2.3);
  });
  for(let j=0;j<3;j++){const x=-1+j*1.8,sway=Math.sin(j+sw*1.6)*1.1;line(x,-9.2+dy*.5,x+sway,-1.6-j%2,1.9,ink);line(x-.2,-9,x+sway-.2,-2.3-j%2,1.1,K(tassels[j]));line(x,-8.5,x+sway,-1.6-j%2,.3,K('#efce80'))}for(let j=0;j<4;j++){const x=-4.5+j*2.8;poly([[x,-9+dy*.6],[x+2,-9+dy*.6],[x+2.1+sw*.2,-4.8],[x+.6,-3.8]],j%2?fold:cloth);line(x+.4,-8+dy*.5,x+.6,-5,.35,seam)}line(-6,-9+dy*.6,6,-9+dy*.6,1.3,fold);
  if(!back){volume(headX+1,headY+3.5,4.4+(P.sac||0)*3,2.5+(P.sac||0)*3,cream,tan,K(shade(T.belly,.2)));volume(headX,headY,side?8.2:quarter?8.8:9.2,4.9);volume(headX+(side?2.6:quarter?1.8:0),headY+2.2,side?6.6:7,2.4,cream,tan,K('#f0dfb3'));const eyes=side?[1.8]:quarter?[-3.1,4.8]:[-5.1,5.1];for(const ex of eyes){volume(headX+ex,headY-3.5,3.1,3);if(P.eye>=2||P.sleep)line(headX+ex-1.8,headY-3,headX+ex+1.7,headY-2.6,.65,deep);else{ell(headX+ex,headY-3.5,2.1,2,K('#d3ba68'));dot(headX+ex-.2,headY-4.9,.65,2.9,ink);dot(headX+ex-1,headY-4.8,.65,.65,K('#fff2cf'))}}line(headX-4,headY+2,headX+7,headY+2.2,.5,deep);if(P.mouth>.35)ell(headX+2,headY+3,4,1+P.mouth,ink);for(const x of[-5,-2,1])dot(headX+x,headY-.4,.6,.4,K(T.mark))}
  else{volume(headX,headY,quarter?7.4:8.8,4.8);line(headX-3,headY-2,headX-1,headY+2,.6,deep);line(headX+1,headY-3,headX+3,headY+1,.5,deep)}
  if(['G','P','R','Z'].includes(role)){if(back){poly([[headX-8,headY+1],[headX-7,headY-5],[headX-2,headY-7],[headX+5,headY-6],[headX+8,headY-2],[headX+7,headY+4],[headX-4,headY+5]],cloth);line(headX-2,headY-6,headX,headY+3,.7,fold);for(let j=0;j<4;j++)dot(headX-.8,headY-4+j*1.7,.4,.5,seam)}else{poly([[headX-8,headY],[headX-7,headY-5],[headX-2,headY-7],[headX+5,headY-6],[headX+8,headY-2],[headX+5.6,headY-3],[headX,headY-5.8],[headX-5.4,headY-3],[headX-6,headY+2.5]],cloth);line(headX-5,headY-4.2,headX-1,headY-6,.5,seam)}}
  if(['G','P','R','Z'].includes(role)){
   // The hood's raised fold changes plane as the head turns.
   const x=headX,y=headY;
   if(back){
    const ridge=quarter?1.7:-.4;
    poly([[x-5.8,y-3.7],[x-1.8,y-6],[x+ridge,y-5.2],[x+ridge-.5,y-2.5],[x-3.6,y+.1]],seam);
    poly([[x+ridge,y-5.2],[x+5.3,y-4.8],[x+6.8,y-1.9],[x+5.6,y+2.5],[x+ridge-.5,y+3.6],[x+ridge+.8,y-.4]],fold);
    for(const j of[0,1,2])dot(x+ridge+.2+j*.55,y-3.6+j*1.65,.55,.45,seam);
   }else{
    if(side&&(role==='R'||role==='G')){
     poly([[x-7.4,y-4],[x-6.6,y-7.4],[x-2.8,y-9.15],[x+.7,y-9.4],[x+5.6,y-7],[x+7.8,y-3.1],[x+3.7,y-5.5],[x-2.6,y-5.8]],fold);
     line(x-6.1,y-7,x-2.8,y-8.55,.55,seam);
     line(x-2.8,y-8.55,x+.3,y-8.8,.55,plane);
    }
    line(x-5.8,y-3.4,x-2,y-5.7,.65,fold);
    line(x-4.5,y-4.6,x-1.8,y-5.9,.55,seam);
    line(x-6.6,y+.4,x-5.8,y-2.2,.55,fold);
   }
   const bend=sw*.4;
   if(back){
    poly([[-5,-21+dy],[-1.7,-23+dy],[1.2,-21+dy],[.1+bend,-15],[-2+bend,-13],[-3.3+bend,-17]],fold);
    line(-1.6,-21+dy,-2+bend,-16,.65,seam);
   }else{
    line(-3.7,-16+dy,-1.6,-14.7+dy,.55,seam);
    dot(-2.5,-15.6+dy,.7,.65,gold);
   }
  }
  if(royal){for(let j=0;j<5;j++){const x=headX-5.4+j*2.7,tip=headY-9.4-(j%2)*1.6-(role==='Q'?3+(j===2?2:0):0);poly([[x-1.2,headY-5.2],[x,tip],[x+1.2,headY-5.2]],fold);poly([[x-.7,headY-5.4],[x,tip+.8],[x+.7,headY-5.4]],gold)}line(headX-6,headY-5.2,headX+6.4,headY-5.2,1.7,gold)}
  onSilhouette(()=>{
   const x=headX,y=headY;
   if(hood){
    poly([[x-7,y-2.4],[x-5.3,y-5.1],[x-2.4,y-6.1],[x-.9,y-5.5],[x-4.6,y-4.3],[x-6,y-1]],plane);
    line(x-6.6,y-2.3,x-5.1,y-4.6,.7,bronze);
    dot(x-5.45,y-4.8,.65,.65,gilt);
    line(x-5.05,y-4.85,x-3.25,y-5.7,.65,rim);
    line(x-2.45,y-5.8,x-1.35,y-5.58,.55,rim);
   }
   if(!back){
    const cheek=side?x+4:quarter?x+3:x-3;
    const jaw=side?x+1.7:quarter?x+.65:x;
    poly([[jaw-4.5,y+2.8],[jaw-1.5,y+3.5],[jaw+2.1,y+3.2],[jaw+4.8,y+2.65],[jaw+4.1,y+4.4],[jaw+.6,y+5.7],[jaw-2.9,y+5.35],[jaw-4.5,y+4.35]],role==='Z'?K('#625b36'):K(shade(T.belly2,-.32)));
    poly([[jaw-3.7,y+4],[jaw-.9,y+4.7],[jaw+2.1,y+4.05],[jaw+2.7,y+4.8],[jaw+.6,y+5.75],[jaw-2.2,y+5.5]],role==='Z'?K('#413f28'):fold);
    line(jaw-2.25,y+2.55,jaw+1.25,y+2.6,.6,role==='Z'?K('#b39b60'):tan);
    poly([[cheek-1.2,y+.2],[cheek+1.3,y+.5],[cheek+2.1,y+1.15],[cheek-.2,y+1.4]],lit);
   }
  });
  if(royal){
   const collar=quarter?2:0;
   if(back){
    if(role==='Q')onSilhouette(()=>{
     const x=headX,y=headY;
     poly([[x-6.5,y-2.8],[x-3,y-.4],[x+2.9,y+.15],[x+6.8,y-1.8],[x+5.8,y+2.2],[x+2.2,y+4.9],[x-2.6,y+4.1],[x-5.5,y+2.1]],deep);
     line(x-2.8,y+.45,x+2.2,y+1,.62,K(shade(T.skin2,-.26)));
     line(x+2.2,y+1,x+4.6,y+.4,.55,K(shade(T.skin2,-.26)));
    });
    line(collar-4,-21+dy,collar,-22+dy,1.2,fold);
    line(collar,-22+dy,collar+3,-20+dy,.6,seam);
    line(collar-1,-19+dy,collar+.3,-13,.6,seam);
   }else{
    line(collar-4,-17.7+dy,collar+.8,-16+dy,1.1,gold);
    line(collar-3.6,-18+dy,collar-1.1,-17.4+dy,.42,cream);
   }
   line(headX-4,headY-5.6,headX-1,headY-5.6,.45,cream);
  }
  if(role==='B'){
   if(side){
    line(headX-5.1,headY-4.9,headX+3.9,headY-5,.85,fold);
    for(const [i,col] of T.fe.entries()){
     const a=-2.4+i*.28+(P.wing||0)*.05,x=headX-8+Math.cos(a)*7,y=headY-8.4+i*2.2;
     const baseX=headX-3.6+i*.6,baseY=headY-5.4;
     poly([[baseX,baseY],[x+1.35,y-.6],[x,y],[x+.8,y+1.4],[baseX-.5,baseY+.55]],K(shade(col,-.2)));
     line(x+.65,y+.3,baseX-.5,baseY+.1,.45,K(col));
    }
   }
   for(const [x,y] of [[-4,-14],[-2.4,-15],[4.3,-10.5]])dot(x,y+dy,.65,.55,deep);
   line(-5,-10.5+dy,-3.3,-9.4+dy,.45,lit);
  }
  if(!back)weapon();
  if(role==='B'&&P.pipe&&!back){const mx=R.hx+8.4,my=R.hy+2.4;line(mx-2,my,mx+14,my-.4,2,ink);line(mx-2,my,mx+14,my-.4,1.4,K('#b89562'));if(P.puff)for(let j=0;j<3;j++)ell(mx+16+j*3,my-.6-j*.3,1.5-j*.3,.8,K('#c9dab2'))}
  if(P.cast>0&&(mage||royal)){
   const wave=role==='P'?K('#9eb9ec'):role==='R'?K('#e7a05d'):role==='K'?K('#dbc280'):K('#9fbcaa');
   for(let j=0;j<3;j++){
    const rx=14+j*6+P.cast*6,ry=6+j*2.4+P.cast*2;
    if(mage){
     const side=j%2?1:-1;
     const x=2+side*(rx-2),y=-10+(j-1)*ry*.56;
     if(role==='P'){
      line(x-side*5,y+2,x-side*2,y-1,.65,wave);
      line(x-side*2,y-1,x-side,y+.5,.65,wave);
      line(x-side,y+.5,x,y-2,.65,gilt);
     }else{
      poly([[x-1,y+1],[x-.65,y-.65],[x+.4,y-1.55],[x+.9,y+.55]],wave);
      dot(x-side*3,y+1.55,.85,.7,gilt);
     }
    }else{
     c.strokeStyle=wave;c.lineWidth=.65;c.beginPath();
     const start=role==='K'?Math.PI*1.08:Math.PI*.12+j*.17;
     c.ellipse(2,-10,rx,ry,0,start,start+(role==='K'?Math.PI*.84:Math.PI*1.45));
     c.stroke();
    }
   }
  }
 }
 function pose(kind,fr){const P=naPose(fr);if(/^ft/.test(kind)&&typeof FT_DEAD!=='undefined'&&FT_DEAD[fr])Object.assign(P,FT_DEAD[fr],/^ftZ/.test(kind)?{x:6,y:0}:{});if(/^z\d+$/.test(fr))P.sq=(P.sq||1)*(1+.012*(1-Math.cos(+fr.slice(1)/12*Math.PI*2)));return P}
 const quantized=Uint8Array.from({length:256},(_,i)=>Math.min(255,Math.round(i/16)*16));
 const rgb=new Uint8ClampedArray(3);
 function reduce2x(c,w,h){
  const stride=w*8,src=c.getImageData(0,0,w*2,h*2).data;
  const img=new ImageData(w,h),dst=img.data;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const a=y*stride*2+x*8,b=a+4,d=a+stride,e=d+4;
   const A=src[a+3],B=src[b+3],D=src[d+3],E=src[e+3],sum=A+B+D+E;
   if(sum<400)continue;
   for(let ch=0;ch<3;ch++)rgb[ch]=(src[a+ch]*A+src[b+ch]*B+src[d+ch]*D+src[e+ch]*E)/sum;
   const i=(y*w+x)*4;
   dst[i]=quantized[rgb[0]];dst[i+1]=quantized[rgb[1]];dst[i+2]=quantized[rgb[2]];dst[i+3]=255;
  }
  return img;
 }
 function compact(img,fade){
  const {data,width:w,height:h}=img;
  let left=w,right=0,top=h,bottom=0;
  for(let y=0,i=3;y<h;y++)for(let x=0;x<w;x++,i+=4){
   if(!data[i])continue;
   if(fade>0&&naHash(x,y)<fade){data[i]=0;continue;}
   left=Math.min(left,x);right=Math.max(right,x+1);
   top=Math.min(top,y);bottom=Math.max(bottom,y+1);
  }
  // Keep transparent sampling neighbors when the camera uses linear filtering.
  left=Math.max(0,(left-2)&~1);top=Math.max(0,(top-2)&~1);
  right=Math.min(w,(right+3)&~1);bottom=Math.min(h,(bottom+3)&~1);
  const cv=mkCanvas(Math.max(1,right-left),Math.max(1,bottom-top));
  if(right>left&&bottom>top)cv.getContext('2d').putImageData(img,-left,-top,left,top,right-left,bottom-top);
  cv.fine=2;cv.creatureDirections=true;cv.directionCrop={left,top,w,h};
  return cv;
 }
 function buildFrame(kind,fr,view){
  const S=NA_SPEC[kind],P=pose(kind,fr),z=/^ftZ/.test(kind),[,c]=mkScratch(S.w,S.h,4);c.translate(S.ax,S.ay);c.scale(S.sc||1,S.sc||1);
  if(z){const ax=S.ax*4,ay=S.ay*4;c.directionPost=new DOMMatrix().translate(ax+Math.round(P.x*(S.sc||1)*2)*2,ay+Math.round(P.y*(S.sc||1)*2)*2).rotate((P.rot||0)*180/Math.PI).scale(1/Math.sqrt(P.sq||1),P.sq||1).translate(-ax,-ay)}
  if(!z){c.translate(P.sleep?0:P.x,P.sleep?0:P.y);c.rotate(P.sleep?0:P.rot);c.scale(1,P.sq)}
  frog(c,kind,P,view,fr);
  const w=S.w*2,h=S.h*2;
  let img=reduce2x(c,w,h);
  if(z){
   const base=mkCanvas(w,h),bc=base.getContext('2d');
   img.data.fill(0,0,w*8);
   bc.putImageData(img,0,0);
   const q=mkCanvas(w,h).getContext('2d');
   q.imageSmoothingEnabled=false;
   q.translate(S.ax*2+Math.round(P.x*(S.sc||1)*2),S.ay*2+Math.round(P.y*(S.sc||1)*2));
   q.rotate(P.rot||0);q.scale(1/Math.sqrt(P.sq||1),P.sq||1);q.drawImage(base,-S.ax*2,-S.ay*2);
   img=q.getImageData(0,0,w,h);
  }
  return compact(img,P.fade);
 }
 function decodeBaked(record){
  const [x,y,width,height,payload]=record;
  let data=payload;
  if(typeof payload==='string'){
   const decoded=atob(payload);
   data=new Uint8Array(decoded.length);
   for(let i=0;i<decoded.length;i++)data[i]=decoded.charCodeAt(i);
  }
  const count=data[0]+data[1]*256,colors=new Uint32Array(count+1),rgba=new Uint8Array(colors.buffer);
  let pos=2;
  for(let i=4;i<rgba.length;i++)rgba[i]=data[pos++];
  const img=new ImageData(width,height),pixels=new Uint32Array(img.data.buffer);
  let offset=0;
  while(pos<data.length){
   const length=data[pos++]+1,end=offset+length;
   let index=data[pos++];
   if(count>255)index+=data[pos++]*256;
   if(length===1)pixels[offset]=colors[index];
   else pixels.fill(colors[index],offset,end);
   offset=end;
  }
  return {img,x,y};
 }
 const frameKey=(kind,view,fr)=>kind+'|'+view+'|'+fr;
 const bakedRecord=key=>frequent?.frames.get(key)||rare?.frames.get(key)||startup?.[key];
 const available=key=>cache.has(key)||!!bakedRecord(key);
 function cachedFrame(kind,fr,view){
  const key=frameKey(kind,view,fr);
  let s=cache.get(key);
  if(s){hits++;cache.delete(key);cache.set(key,s);return s;}
  const S=NA_SPEC[kind],record=bakedRecord(key);
  s={w:S.w,h:S.h,ax:S.ax,ay:S.ay,view};
  if(record){
   s.pixels=decodeBaked(record);s.bytes=s.pixels.img.data.byteLength;
  }else{
   proceduralBuilds++;s.cv=buildFrame(kind,fr,view);s.bytes=s.cv.width*s.cv.height*4;
  }
  bytes+=s.bytes;cache.set(key,s);
  while(bytes>maxBytes||cache.size>maxEntries){const k=cache.keys().next().value,v=cache.get(k);bytes-=v.bytes;cache.delete(k)}
  return s;
 }
 function fullFrame(s){
  const existing=s.full?.deref();
  if(existing)return existing;
  fullMaterializations++;
  const cv=mkCanvas(s.w*2,s.h*2),c=cv.getContext('2d');
  if(s.pixels){const {img,x,y}=s.pixels;c.putImageData(img,x,y);}
  else{const {left,top}=s.cv.directionCrop;c.drawImage(s.cv,left,top);}
  cv.fine=2;cv.creatureDirections=true;
  const full={cv,w:s.w,h:s.h,ax:s.ax,ay:s.ay,view:s.view};
  if(typeof WeakRef==='function'){
   s.full=new WeakRef(full);
   publicFrames.set(cv,full);
  }
  return full;
 }
 function resolvedFrame(kind,fr,direction,actor){
  if(!statesByKind.has(kind)||window.FantasyPublishedFrogs?.enabled===false)return oldFrame(kind,fr);
  if(!statesByKind.get(kind).has(fr))fr='i0';
  const view=views[headings.indexOf(direction)]||'E';
  if(useRedraw){
   if(actor)lastWorldFrame.set(actor,{kind,view,fr});
   return redrawnFrame(kind,view,fr,actor);
  }
  if(actor){
   const last=lastWorldFrame.get(actor);
   if((isFrequent(fr)?frequentPending:rarePending)&&!available(frameKey(kind,view,fr))){
    fr=last?.kind===kind&&last.view===view&&available(frameKey(kind,view,last.fr))?last.fr:'i0';
    pendingHolds++;
   }
   if(last?.full&&last.kind===kind&&last.view===view&&last.fr===fr)return last.full;
   if(last?.kind!==kind||last.view!==view||last.fr!==fr)lastWorldFrame.set(actor,{kind,view,fr});
  }
  const full=fullFrame(cachedFrame(kind,fr,view));
  if(actor)lastWorldFrame.get(actor).full=full;
  return full;
 }
 function frame(kind,fr,direction='E'){return resolvedFrame(kind,fr,direction,null);}
 // Presentation only. No actor, projectile, mirror or saved-state fields.
 function projectileOrigin(actor,event,birthFrame){
  if(actor.k!=='ftR'||event?.o!==2||actor.st==='die'||window.FantasyPublishedFrogs?.enabled===false)return null;
  const now=typeof ftNow==='function'?ftNow():Game.time;
  const key=[actor.id,Game.seed,event.t,event.x,event.y,event.o].join('|');
  const saved=projectileStarts.get(actor);
  // Replacing a network snapshot or correcting its clock must not move an
  // already observed shot. A new actor/id, seed or event starts a new record.
  if(saved?.key===key)return saved.point;
  const age=Math.max(0,now-event.t),shown=lastWorldFrame.get(actor)?.fr||actor.fr||'i0';
  let fr=birthFrame??'ready';
  if(birthFrame===undefined){
   // A first network snapshot has no launch history. Ordinary attacks can be
   // reconstructed from their clock/numbered phase. The special fireball is
   // emitted before its cast override, while the native body is ready/walking.
   const elapsed=/^c\d+$/.test(shown)?null:Number.isFinite(actor.atkT)&&actor.atkT>=0&&actor.atkT<NA_ATK_T?actor.atkT:/^a\d+$/.test(shown)?(+shown.slice(1)+.5)*NA_ATK_T/NA_N:actor.st==='atk'?.24+age:null;
   if(elapsed!==null&&elapsed-age>=.23)fr=naAtkFr(Math.max(.24,elapsed-age));
  }
  const P=pose(actor.k,fr),rig=frogRig(actor.k,P),S=NA_SPEC[actor.k];
  // The authored flame/core is at (24,1.6) in the weapon's own coordinates.
  const a=rig.angle,lx=rig.hand[0]+Math.cos(a)*24-Math.sin(a)*1.6;
  const ly=(rig.hand[1]+Math.sin(a)*24+Math.cos(a)*1.6)*P.sq;
  const rotation=P.sleep?0:P.rot,cos=Math.cos(rotation),sin=Math.sin(rotation);
  const dx=(P.sleep?0:P.x)+lx*cos-ly*sin,dy=(P.sleep?0:P.y)+lx*sin+ly*cos;
  const size=(S.sc||1)*(typeof n2Sz==='function'?n2Sz(actor):1);
  // The caster may turn before first observation. The event retains the
  // original aim; avoid guessing a side inside its coordinate rounding.
  const aimX=event.x-actor.x;
  const mirror=birthFrame!==undefined?(actor.face<0?-1:1):Math.abs(aimX)>.01?(aimX<0?-1:1):(actor.face<0?-1:1);
  const aimY=event.y-actor.y,view=views[(Math.round(Math.atan2(aimX,aimY)/(Math.PI/4))+8)%8];
  const frameKey=redraw?redrawPose(actor.k,view,fr):null;
  const ember=redraw?redraw.ember?.[view]?.[frameKey]:
   useRedraw&&redrawStartup?.['ftR/'+view+'/i0']?startupEmbers[view]:null;
  const rank=typeof n2Sz==='function'?n2Sz(actor):1;
  let spotX=dx*size,spotY=dy*size;
  if(ember){
   const [mx,my,rot]=redraw?redrawMotion(actor.k,fr,frameKey):[0,0,0];
   const cx=ember[0]/2-S.ax,cy=ember[1]/2-S.ay;
   spotX=(Math.round(mx*2)/2+cx*Math.cos(rot)-cy*Math.sin(rot))*rank;
   spotY=(Math.round(my*2)/2+cx*Math.sin(rot)+cy*Math.cos(rot))*rank;
  }
  const x=Math.round(actor.x*TILE)+spotX*mirror;
  const y=Math.round((actor.y-(actor.pch ? .62 : 0))*TILE+6)+spotY;
  const point=[Math.round(x*2)/2,Math.round(y*2)/2];
  projectileStarts.set(actor,{key,point});return point;
 }
 naFrame=function(kind,fr){return kinds.includes(kind)?resolvedFrame(kind,fr,active,activeActor):oldFrame(kind,fr)};
 // An actor inside the ordinary camera rect takes the existing draw path without a matrix read.
 // For an outside actor, test the full transformed sprite including mirrors, rank scaling and rotation.
 function hiddenWorldFrame(c,x,y,w,h){
  if(!activeActor||!R.inFrame||c!==R.ctx)return false;
  const ax=activeActor.x*TILE,ay=activeActor.y*TILE;
  if(!outsideWorldView(ax,ay,ax,ay)||c.globalCompositeOperation!=='source-over'||
     c.filter!=='none'||c.shadowBlur||c.shadowOffsetX||c.shadowOffsetY)return false;
  const m=c.getTransform(),cx=x+w/2,cy=y+h/2;
  const mx=m.a*cx+m.c*cy+m.e,my=m.b*cx+m.d*cy+m.f;
  const rx=(Math.abs(m.a*w)+Math.abs(m.c*h))/2,ry=(Math.abs(m.b*w)+Math.abs(m.d*h))/2;
  return mx+rx < -2 || my+ry < -2 || mx-rx > c.canvas.width+2 || my-ry > c.canvas.height+2;
 }
 blitFine=function(c,cv,x,y,w,h){
  if(!cv.creatureDirections)return oldBlit(c,cv,x,y,w,h);
  const width=w??cv.width/2,height=h??cv.height/2;
  if(hiddenWorldFrame(c,x,y,width,height))return;
  const smooth=c.imageSmoothingEnabled;
  c.imageSmoothingEnabled=cv.frogRedraw?false:R.smooth;
  c.drawImage(cv,x,y,width,height);
  c.imageSmoothingEnabled=smooth;
 };
 neuDraw=function(c,N){
  const prev=active,prevActor=activeActor;
  activeActor=kinds.includes(N.k)?N:null;
  if(activeActor)active=headingOf(N);
  try{return oldDraw(c,N)}finally{active=prev;activeActor=prevActor;}
 };

 const stats=bank=>bank?{frames:bank.frames.size,unique:bank.unique,bytes:bank.bytes}:null;
 window.FrogDirections={ready:true,frequentReady,rareReady,bakedReady,redrawReady,errors,kinds,headings,frame,headingOf,projectileOrigin,observeProjectileLaunch:(n,event,fr)=>{projectileOrigin(n,event,fr||n.fr||'i0')},rig:(kind,fr)=>frogRig(kind,pose(kind,fr),kind==='ftZF'&&/^[iw]/.test(fr)),portrait:(kind,fr='i0')=>frame(kind,fr,'S'),setHeading:(n,d)=>headings.includes(d)?forced.set(n,d):forced.delete(n),cacheStats:()=>({entries:cache.size,rgbaBytes:bytes,maxEntries,maxRgbaBytes:maxBytes,hits}),bankStats:()=>({frequent:stats(frequent),rare:stats(rare),frequentPending,rarePending,proceduralBuilds,pendingHolds,fullMaterializations}),states:kind=>[...(statesByKind.get(kind)||stateSet(kind))]};
})();
