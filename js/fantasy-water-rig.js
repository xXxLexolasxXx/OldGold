'use strict';
// Half-pixel water spirit. The existing rise, dying height, bite and victim own gameplay.
(() => {
 const bank=globalThis.FantasyElementBank;
 if(!bank||typeof document==='undefined'||typeof atob!=='function'||typeof drawWaterEnt!=='function')return;
 const pal=atob(bank.palette),bodies=new Map(),poses=new Map(),motion=new WeakMap();
 const TAU=2*Math.PI,round=x=>Math.round(x*2)/2,clamp=x=>Math.max(0,Math.min(1,x));
 const surface=(w,h)=>{const a=document.createElement('canvas');a.width=w;a.height=h;return a;};
 function body(view){
  if(bodies.has(view))return bodies.get(view);
  const [x,y,w,h,encoded]=bank['water'+view],bytes=atob(encoded);
  const cv=surface(w,h),c=cv.getContext('2d'),im=c.createImageData(w,h);
  for(let i=0;i<bytes.length;i++){
   const k=bytes.charCodeAt(i);if(!k)continue;
   const o=4*i;im.data[o]=pal.charCodeAt(3*k);im.data[o+1]=pal.charCodeAt(3*k+1);
   im.data[o+2]=pal.charCodeAt(3*k+2);im.data[o+3]=255;
  }
  c.putImageData(im,0,0);
  const b={cv,x:x/2,y:y/2,w:w/2,h:h/2};bodies.set(view,b);return b;
 }
 function viewOf(e){
  const first=motion.get(e);
  let dx=first?e.x-first.x:0,dy=first?e.y-first.y:0;
  if(e.state==='drag')return 'SE';
  const goal=e.foe||e.goal;
  if(Math.hypot(dx,dy)<.001&&Number.isFinite(goal?.x)&&Number.isFinite(goal.y)){
   dx=goal.x-e.x;dy=goal.y-e.y;
  }
  const i=Math.hypot(dx,dy)>.001?Math.round(Math.atan2(Math.abs(dx),dy)/(Math.PI/4)):first?.i??1;
  motion.set(e,{x:e.x,y:e.y,i});
  return ['S','SE','E','NE','N'][i];
 }
 function stroke(c,p,col,width){
  c.lineWidth=width;c.strokeStyle=col;c.beginPath();c.moveTo(...p[0]);
  for(let i=1;i<p.length-1;i++){
   const a=p[i],b=p[i+1];c.quadraticCurveTo(...a,(a[0]+b[0])/2,(a[1]+b[1])/2);
  }
  c.lineTo(...p[p.length-1]);c.stroke();
 }
 const light=['#092134','#12435b','#167686','#2ca0aa','#9be2e2','#f9ffff'];
 const dark=['#071929','#0b3347','#125568','#228290','#5fb2ba','#b6edf7'];
 function ribbon(c,path,r,colors){
  for(const [j,w] of [1,.84,.65,.42,.21,.08].entries()){
   const d=-r*.053*j;
   stroke(c,path.map(([x,y])=>[x+d,y+d]),colors[j],Math.max(.5,r*w));
  }
 }
 function arm(c,a,h,side,t,gripping){
  const [x,y]=h,cols=side<0?dark:light;
  const spread=a[0]<0?-1:1,raised=clamp((-y-22)/17);
  const elbow=[a[0]+(x-a[0])*.48+spread*(5.2+1.15*Math.cos(t)),(a[1]+y)*.5+2+raised*9];
  // Keep the cuff between the two joints even when the off hand folds
  // towards the chest during the wind-up. Never displace the contact point.
  const vertical=y-elbow[1];
  if(Math.abs(vertical)<8.6){
   const gap=Math.sqrt(8.6*8.6-vertical*vertical);
   elbow[0]=x+spread*Math.max(gap,spread*(elbow[0]-x));
  }
  ribbon(c,[a,[(a[0]+elbow[0])*.5+spread*1.6,(a[1]+elbow[1])*.5-1.6],elbow],8.6,cols);
  const mid=[(elbow[0]+x)*.5+spread*1.5,(elbow[1]+y)*.5+1.25];
  ribbon(c,[elbow,mid,h],6.8,cols);
  // Raised foam breaks at the crook of the elbow and follows the wrist.
  const [ex,ey]=elbow;
  stroke(c,[[ex-3,ey-1],[ex-2,ey-2.5],[ex+.5,ey-2],[ex+2,ey-2.6]],cols[4],1);
  stroke(c,[[ex-2,ey+.2],[ex-1,ey-1.6],[ex+.6,ey-1]],cols[5],.55);
  for(let i=1;i<=3;i++){
   const k=i*.21;
   c.fillStyle=cols[i%2?4:2];
   c.fillRect(round(ex+(x-ex)*k-1.8),round(ey+(y-ey)*k+1),1,.5);
  }
  const theta=Math.atan2(y-elbow[1],x-elbow[0]);
  // A crest rolls down the outer forearm. Leave the underside dark.
  const foam=(k,d)=>[ex+(x-ex)*k-Math.sin(theta)*d,ey+(y-ey)*k+Math.cos(theta)*d];
  stroke(c,[foam(.08,1.8),foam(.28,2.4),foam(.31,1),foam(.48,2),foam(.64,1)],cols[3],.95);
  stroke(c,[foam(.16,1.6),foam(.26,2),foam(.33,1.25)],cols[4],.65);
  c.save();c.translate(x,y);c.rotate(theta);
  ribbon(c,[[-5,-2.8],[-4,.5],[-5,2.8]],2.2,['#2d1f24','#60432b','#94603b','#cd9352','#fae098','#fff2c2']);
  if(!gripping){
   ribbon(c,[[-1,-.9],[.9,-1.7],[1.6,.6],[.3,1.3]],4.8,cols);
   for(let j=2;j>=-1;j--){
    const u=j-1,open=Math.cos(t+u*.36);
    ribbon(c,[[0,u],[2.5,u*2],[4.4-Math.abs(u)*.6,u*(2.5+open*.4)-1],[4.8-Math.abs(u),u*2.7-2]],2.25,cols);
   }
   ribbon(c,[[-2,-1],[0,-4],[2,-4]],2.1,cols);
  }
  c.restore();
 }
 function pose(e,view){
  const hit=e.state==='fight'||e.state==='smash',held=e.state==='drag';
  const now=Game.time+(R.inFrame&&!Game.coop&&typeof acc==='number'&&acc>0&&acc<SIM_DT?acc:0);
  const age=hit&&e.atk!=null?now-e.atk:9;
  const n=Math.floor(((now*(e.moving?1.15:.76)+(e.i||0)*.24)%1+1)%1*20),t=n/20*TAU;
  const a=age>=0&&age<.8?Math.floor(age/.8*20):-1;
  const h=held?waterGrabHand(e):null,gripping=held&&grabIdx(e.t)>=2;
  const key=[view,n,!!e.moving,hit,a,gripping,h?.map(round)].join(':');
  if(poses.has(key))return poses.get(key);
  const cv=surface(220,164),c=cv.getContext('2d',{willReadFrequently:true});
  c.imageSmoothingEnabled=false;c.setTransform(2,0,0,2,110,134);c.lineCap=c.lineJoin='round';
  cv.waterPose={view,phase:n,attack:a};
  const b=body(view),rise=round(Math.sin(t)*1.3);
  const swing=Math.sin(t)*(e.moving?3.5:2.1);
  let lead=held&&!gripping?[grabIdx(e.t)?23:19,grabIdx(e.t)?-43:-49]:h||[22+swing,-13+swing],far=[-21-swing*.7,-15-swing];
  const rear=view==='N'||view==='NE',profile=view==='E',se=view==='SE';
  const shoulder=profile?[-10,-29]:se?[-12,-28]:[15,-29];
  if(profile||se){
   // In side views the arm on the far shoulder winds up OUTSIDE the face.
   // The near hand braces below the beard. It never has to reach over the eyes.
   far=[22+swing,-13-swing];
   if(!held)lead=[-12+swing*1.35,-10-swing*.56];
  }
  if(hit){
   const f=a/20,up=a<0?0:clamp(f/.36)*clamp((.59-f)/.16),down=a<0?0:clamp((f-.40)/.16)*clamp((1-f)/.4);
   const thrust=[round(24+swing*.4+1.8*up+6*down),round(-19+swing*.55-28*up+14*down)];
   const brace=[round(-17+up-3*down),round(-14-swing*.5-2*up+4*down)];
   if(se||profile){far=thrust;lead=brace;}else{lead=thrust;far=brace;}
  }
  if(held)far=[-13,-15-swing];
  const highGrip=held;
  // The actual holding hand is always driven by waterGrabHand, including the throw.
  const raisedFar=(profile||se)&&(hit||highGrip);
  const other=()=>arm(c,profile||se?[13,-30]:[-14,-29],highGrip?lead:far,raisedFar?1:-1,t,highGrip&&gripping);
  if(view!=='S')other();
  const front=()=>arm(c,shoulder,highGrip?far:lead,1,t+.8,!highGrip&&gripping);
  if(rear)front();
  // Foam stays at the ground while the wave rises above it.
  c.drawImage(b.cv,0,0,b.cv.width,b.cv.height-11,b.x,b.y+rise,b.w,b.h-5.5);
  c.drawImage(b.cv,0,b.cv.height-18,b.cv.width,18,b.x,-9,b.w,9);
  for(let j=0;j<4;j++){
   const angle=t+j*1.47;
   c.beginPath();c.ellipse(0,-2.4-j*.85,14.4-j*.78,2.6,.02,angle,angle+1.85);
   c.strokeStyle=j%2?'#9ae6ea':'#e9ffff';c.lineWidth=.72;c.stroke();
  }
  if(view==='S')other();
  if(!rear)front();
  for(let j=0;j<8;j++){
   const u=(n/20+j*.21)%1,x=(j%2?1:-1)*(9+u*6+Math.sin(j)*3);
   c.fillStyle=j%2?'#c5f9fa':'#5abcc2';c.fillRect(round(x),round(-4-Math.sin(u*Math.PI)*8),1,1.5);
  }
  const img=c.getImageData(0,0,220,164);
  for(let i=3;i<img.data.length;i+=4)img.data[i]=img.data[i]>=120?255:0;
  c.putImageData(img,0,0);
  if(poses.size>=72)poses.delete(poses.keys().next().value);
  poses.set(key,cv);return cv;
 }
 function vortex(c,e,x,y){
  if(!(e.vortexEnd>Game.time)||typeof waterVortexTargets!=='function')return;
  const list=waterVortexTargets(e);
  if(!list.length)return;
  const u=clamp((Game.time-e.vortexStart)/(e.vortexEnd-e.vortexStart)),angle=u*TAU*3;
  c.save();c.translate(x,y);c.globalAlpha*=Math.min(1,(1-u)*7);c.lineCap=c.lineJoin='round';
  for(let j=0;j<5;j++){
   const r=(j+1)*7,sp=angle-j*.88;
   c.beginPath();c.ellipse(0,0,r,r*.49,0,sp,sp+4.9);
   c.strokeStyle=['#062839','#075369','#188597','#53cfd6','#9ae4df'][j];c.lineWidth=9-j*1.45;c.stroke();
  }
  list.forEach((v,j)=>{
   const dx=v.x*TILE-x,dy=v.y*TILE-y-7,d=Math.max(1,Math.hypot(dx,dy));
   const a=Math.sin(j*2.1+angle*.65)*Math.min(13,d*.35),extend=clamp(u*8);
   const p=[[0,0]];
   for(let k=1;k<=7;k++){
    const f=k/7*extend,wave=a*Math.sin(f*TAU);
    p.push([dx*f-dy/d*wave,dy*f+dx/d*wave-Math.sin(f*Math.PI)*8]);
   }
   ribbon(c,p,6.6,light);
   if(extend===1)ribbon(c,[[dx,dy],[dx-7,dy-4],[dx-5,dy+2],[dx+5,dy+1],[dx+6,dy-3]],3.3,light);
  });
  c.restore();
 }
 drawWaterEnt=function(c,e){
  const {bx,by,H}=waterGeom(e),k=e.k;
  if(k<.3)drawWaterEyes(c,e,e.alpha*(1-k/.3)*Math.min(1,nightAmt()*4));
  c.save();c.globalAlpha=e.alpha;
  c.fillStyle='rgba(36,104,119,.35)';c.beginPath();c.ellipse(bx,by,19*k+3,5.8,0,0,TAU);c.fill();
  vortex(c,e,bx,by);
  if(k>.02&&H>1){
   c.translate(bx,by);c.scale(e.face<0?-1:1,H/40);c.imageSmoothingEnabled=false;
   c.drawImage(pose(e,viewOf(e)),-55,-67,110,82);
  }
  c.restore();
  if(e.state==='drag'&&(e.victim||e.vsnap))drawVictim(c,e);
 };
 // Three fine curls go in front of the carried dwarf, leaving the face exposed.
 function grip(c,x,y,face,k){
  c.save();c.translate(x,y);c.scale(face,1);c.lineJoin=c.lineCap='round';
  // The heel of the palm bridges the forearm behind the victim to the knuckles.
  ribbon(c,[[-4,-.7],[-2,-3.3],[.4,-3.5],[-.4,-.4],[-1.5,2.7],[.5,3.8]],3.5,light);
  ribbon(c,[[-3,-.6],[-4.5,-4.7],[-2.2,-6.5],[.4,-6+k]],2.25,light);
  for(let j=1;j>=-1;j--){
   const y0=j*3.1,y1=j*(5.1-1.4*k)-.7;
   ribbon(c,[[-1,y0],[4,y1],[8.2-1.4*Math.abs(j),y1+1.3],[10-5*k,y1+1.1+k*1.3]],2.7,light);
  }
  c.restore();
 }
 // Depth order varies as actors move. Paint the near side of a coil after
 // its recipient, even when the caster stands behind. Index once per tick.
 const coils=new WeakMap();
 let lastTime, lastEnts;
 function wrap(c,u,x,y){
  if(!Game.ents?.length)return;
  if(lastTime!==Game.time||lastEnts!==Game.ents){
   lastEnts=Game.ents;lastTime=Game.time;
   for(const e of Game.ents){
    if(!(e.vortexEnd>lastTime&&lastTime>=e.vortexStart+.2))continue;
    for(const v of waterVortexTargets(e))coils.set(v,{e,at:lastTime});
   }
  }
  const link=coils.get(u);
  if(link?.at!==Game.time||!link.e.vortexIds.includes(u.id))return;
  const e=link.e,alpha=Math.min(1,(e.vortexEnd-Game.time)*7/1.6);
  c.save();c.translate(x,y-7);c.scale(e.x<u.x?1:-1,1);
  c.globalAlpha*=alpha*e.alpha;c.lineCap=c.lineJoin='round';
  ribbon(c,[[-8,-2],[-7,0],[-1,1.3],[6,0],[7,-2.5]],3.6,light);
  c.restore();
 }
 window.FantasyWaterRig=Object.freeze({viewOf,pose,poses,grip,wrap});
})();
