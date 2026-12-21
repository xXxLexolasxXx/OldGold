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
  if(e.state==='drag')return e.t>=GRAB_T[6]&&e.t<GRAB_TURN&&waterGrabHand(e)[0]<15?'S':'SE';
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
 // A single silhouette joins the shoulder, elbow and wrist on the half-pixel
 // grid. The depth of each overlapping wave controls the shaded ridges.
 const sea=['#091831','#0b283a','#123c56','#1d5469','#237383','#388893','#61a5ad','#8ccadd','#d2eef6','#f5fbfd'];
 const deep=['#060f24','#0b172b','#0e2843','#123655','#104358','#1a5a6f','#388893','#61a5ad','#a9d8de','#d2eef6'];
 const armPaint=surface(128,128),paint=armPaint.getContext('2d');
 const armInk=paint.createImageData(128,128),depths=new Float32Array(128*128);
 const rgb=colors=>colors.map(v=>[1,3,5].map(i=>parseInt(v.slice(i,i+2),16)));
 const nearRGB=rgb(sea),farRGB=rgb(deep);
 function swell(c,a,h,j,t,far){
  const tone=far?deep:sea;
  const [ax,ay]=a,[x,y]=h,[ex,ey]=j;
  const span=(u,v,q,b)=>[u[0]+(v[0]-u[0])*q,u[1]+(v[1]-u[1])*q+b];
  const s=ax<0?-1:1;
  const shoulder=span(a,j,.21,-.5),bicep=span(a,j,.55,-.58);
  const ulna=span(j,h,.27,.25),wrist=span(j,h,.68,.12);
  const left=Math.floor((Math.min(ax,ex,x)-8)*2),top=Math.floor((Math.min(ay,ey,y)-8)*2);
  const w=Math.ceil((Math.max(ax,ex,x)+8)*2)-left,b=Math.ceil((Math.max(ay,ey,y)+8)*2)-top;
  const shades=far?farRGB:nearRGB,ink=armInk.data;
  ink.fill(0,0,b*512);depths.fill(0,0,b*128);
  const advance=.22*Math.sin(t);
  const upper=span(bicep,j,.65,-.3),lower=span(j,ulna,.55,.18);
  const crook=span(upper,lower,.5,0),bend=span(crook,j,.47,0);
  const knots=[[a,3.75],[shoulder,5.2],[bicep,4.8+advance],[upper,4.05],[bend,3.85],[lower,3.74],[ulna,3.95],[wrist,2.95],[h,2.5]];
  for(let m=1;m<knots.length;m++){
   const [[u,v],r0]=knots[m-1],[[p,q],r1]=knots[m],n=Math.ceil(Math.hypot(p-u,q-v)*2);
   for(let k=0;k<=n;k++){
    const f=n?k/n:1,cx=(u+(p-u)*f)*2-left,cy=(v+(q-v)*f)*2-top,r=(r0+(r1-r0)*f)*2;
    const i0=Math.floor(cx-r),i1=Math.ceil(cx+r),j0=Math.floor(cy-r),j1=Math.ceil(cy+r);
    for(let j=j0;j<j1;j++){
     const dy=j+.5-cy,sy=dy*dy;
     for(let i=i0;i<i1;i++){
      const dx=i+.5-cx,d2=dx*dx+sy;if(d2>=r*r)continue;
      const at=j*128+i,d=r-Math.sqrt(d2);if(d<=depths[at])continue;
      depths[at]=d;
      const lit=d/r*.69-(dy*.57+dx*.23)/r;
      // Fade the inside of the shoulder into the actual chest and foam.
      const root=s*((i+left+.5)*.5-ax),blend=m<3?clamp((root+3.3)/4.3):1;
      const col=shades[d<1.38?(blend<.75?2:0):lit<-.22?1:lit<-.01?2:lit<.23?3:lit<.42?4:lit<.58?5:6];
      const id=at*4;ink[id]=col[0];ink[id+1]=col[1];ink[id+2]=col[2];ink[id+3]=Math.abs((j+top+.5)*.5-ay)<5.4?255*blend:255;
     }
    }
   }
  }
  paint.putImageData(armInk,0,0,0,0,w,b);
  c.drawImage(armPaint,0,0,w,b,left/2,top/2,w/2,b/2);
  // The shoulder cap and the folding forearm have different crests.
  // Arc coordinates follow the same joints as the silhouette and hand.
  const edge=(u,v,sign)=>{
   const dx=v[0]-u[0],dy=v[1]-u[1],d=Math.hypot(dx,dy)||1;
   return (p,o)=>[u[0]+dx*p-dy/d*o*sign,u[1]+dy*p+dx/d*o*sign];
  };
  const topEdge=edge(a,j,-s),outer=edge(j,h,-s);
  const line=(q,w,k,...p)=>stroke(c,p.map(([f,g])=>q(f,g)),tone[k],w);
  line(topEdge,1.28,3,[.16,3.55],[.23,1.35],[.4,1.9],[.58,2.55],[.7,2.3]);
  line(topEdge,1.35,4,[-.04,.2],[.07,2.6],[.26,3.9],[.43,3.55],[.66,2.4]);
  line(topEdge,1.23,7,[-.09,.7],[-.03,2.2],[.10,3.6],[.23,3.92],[.38,3.68],[.45,3.1],[.6,2.8]);
  line(topEdge,.78,9,[-.01,2.07],[.04,3.41],[.18,4.23],[.28,3.87],[.31,3.48]);
  line(topEdge,.65,8,[.34,2.8],[.44,2.55],[.52,3.03]);
  line(topEdge,1.05,3,[.02,-1.7],[.22,-2.9],[.37,-2.7],[.59,.05],[.79,.24]);
  line(topEdge,.83,7,[.02,-.8],[.16,-1.7],[.34,-1.25],[.38,.22],[.26,.68],[.23,.14]);
  line(topEdge,.54,9,[.10,-1.3],[.2,-1.66],[.28,-1.36]);
  line(topEdge,.73,8,[.44,.52],[.56,1.76],[.71,1.66],[.81,1.16]);
  line(topEdge,.5,9,[.58,1.5],[.65,1.7]);
  line(topEdge,.56,6,[.44,-2.95],[.56,-2.22],[.66,-2.22]);
  line(topEdge,.55,7,[.78,1.5],[.91,1.23],[1,.37]);
  line(topEdge,.8,8,[-.08,.12],[-.09,.99],[-.03,1.64],[.02,1.35],[.07,1.72]);
  line(topEdge,.6,9,[.38,3.2],[.4,3.22]);
  line(outer,1.5,2,[.13,-2.5],[.12,-.4],[.31,1.3],[.54,1.55]);
  line(outer,1.05,6,[.11,-2.3],[.17,-.55],[.32,.72],[.48,1.1],[.71,1.82]);
  line(outer,.78,8,[.11,-1.8],[.14,-.65],[.23,.05],[.41,.7]);
  line(outer,.55,9,[.15,-.82],[.28,.13]);
  line(outer,1.05,6,[-.12,1.65],[-.02,2.41],[.09,2.75],[.24,2.35],[.29,1.75],[.43,2.21]);
  line(outer,.65,8,[.0,2.29],[.08,2.88],[.19,2.53]);
  line(outer,.62,4,[.18,-2.5],[.32,-1.35],[.62,-1.31]);
 }
 function arm(c,a,h,side,t,gripping,strike){
  const [x,y]=h,cols=side<0?dark:light,spread=a[0]<0?-1:1;
  const dx=x-a[0],dy=y-a[1],lift=clamp((5-dy)/20);
  const extension=clamp((Math.hypot(dx,dy)-19)/13);
  const fold=clamp(1-Math.abs(dy)/14);
  const elbow=[a[0]+dx*.46+spread*(8.4+lift*2+fold*2.6-extension*5.2+.48*Math.cos(t)),
   a[1]+dy*.42-1.2+lift*6.6+fold*5.5];
  // In a strike the elbow leads while the hand rises, then passes beneath
  // the wrist. Keep the same side of the arc throughout the follow-through.
  if(strike){
   const length=Math.hypot(dx,dy)||1;
   const arc=11.2-7.7*clamp((length-17)/14);
   elbow[0]=Math.max(a[0]+1,a[0]+dx*.5-dy*arc/length);
   elbow[1]=a[1]+dy*.5+dx*arc/length;
  }
  // Keep the loaded elbow below the palm. The lifted forearm curls in
  // from the chest side of the dwarf, clear of the legs and beard.
  if(gripping){
   const raised=clamp((-y-19)/19),cross=clamp((20-x)/22);
   elbow[0]=18-6*raised-4*cross;
   elbow[1]=-14-7*raised+1.5*cross;
  }
  // Leave room between the elbow and cuff in strongly foreshortened poses.
  const vertical=y-elbow[1],reach=8.6;
  if(Math.abs(vertical)<reach){
   const along=Math.sqrt(reach*reach-vertical*vertical),dir=strike||gripping&&x>elbow[0]?-1:spread;
   elbow[0]=x+dir*Math.max(along,dir*(elbow[0]-x));
  }
  swell(c,a,h,elbow,t,side<0);
  const theta=Math.atan2(y-elbow[1],x-elbow[0]);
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
  const h=held?waterGrabHand(e):null,gi=held?grabIdx(e.t):-1,gripping=gi>=2;
  const reach=gi===1?Math.round(4*clamp((e.t-GRAB_T[0])/(GRAB_T[1]-GRAB_T[0])))/4:0;
  const key=[view,n,!!e.moving,hit,a,gi,reach,h?.map(round)].join(':');
  if(poses.has(key))return poses.get(key);
  const cv=surface(220,164),c=cv.getContext('2d',{willReadFrequently:true});
  c.imageSmoothingEnabled=false;c.setTransform(2,0,0,2,110,134);c.lineCap=c.lineJoin='round';
  cv.waterPose={view,phase:n,attack:a};
  const b=body(view),rise=held&&view==='S'?-1.5:round(Math.sin(t)*1.3);
  const swing=Math.sin(t)*(e.moving?3.5:2.1);
  let lead=gi===0?[19,-49]:gi===1?[23-2*reach,round(-43+19*reach)]:h||[22+swing,-13+swing],far=[-21-swing*.7,-15-swing];
  const rear=view==='N'||view==='NE',profile=view==='E',se=view==='SE';
  const shoulder=profile?[-10,-29]:se?[-12,-28]:held?[-14,-29]:[15,-29];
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
  if(held){
   const support=gripping?clamp((16-h[0])/18):0;
   far=[-13+support*10,-15-swing*(1-support)+support*2];
  }
  // In profile the near arm hangs down beside the wave. In the three-quarter
  // view its wrist turns towards the belly. Keep the gripping arm independent.
  if(profile&&!held)lead=[lead[0]-(hit?1.5:3),lead[1]+1];
  // The far arm reaches behind the dwarf. Once the fingers close, the elbow
  // comes around the body. The dwarf stays between the palm and the curls.
  const lateral=profile||se,folded=view==='S'||gi>=3;
  const other=()=>arm(c,lateral?[13,-30]:held?[15,-29]:[-14,-29],held?lead:far,held||lateral&&hit?1:-1,t,gripping,hit&&lateral);
  if(!folded)other();
  if(gi===2)grip(c,lead[0],lead[1],1,0,true);
  const front=()=>arm(c,shoulder,held?far:lead,1,t+.8,false,hit&&!lateral);
  if(rear)front();
  // Foam stays at the ground while the wave rises above it.
  c.drawImage(b.cv,0,0,b.cv.width,b.cv.height-11,b.x,b.y+rise,b.w,b.h-5.5);
  c.drawImage(b.cv,0,b.cv.height-18,b.cv.width,18,b.x,-9,b.w,9);
  for(let j=0;j<4;j++){
   const angle=t+j*1.47;
   c.beginPath();c.ellipse(0,-2.4-j*.85,14.4-j*.78,2.6,.02,angle,angle+1.85);
   c.strokeStyle=j%2?'#9ae6ea':'#e9ffff';c.lineWidth=.72;c.stroke();
  }
  if(folded)other();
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
  const captive=e.state==='drag'&&(e.victim||e.vsnap);
  const behind=captive&&e.vy0<e.y&&grabIdx(e.t)<4;
  if(k<.3)drawWaterEyes(c,e,e.alpha*(1-k/.3)*Math.min(1,nightAmt()*4));
  c.save();c.globalAlpha=e.alpha;
  // A dwarf approached from below still stands on the far side of the wave.
  if(behind)drawVictim(c,e);
  c.fillStyle='rgba(36,104,119,.35)';c.beginPath();c.ellipse(bx,by,19*k+3,5.8,0,0,TAU);c.fill();
  vortex(c,e,bx,by);
  if(k>.02&&H>1){
   c.translate(bx,by);c.scale(e.face<0?-1:1,H/40);c.imageSmoothingEnabled=false;
   c.drawImage(pose(e,viewOf(e)),-55,-67,110,82);
  }
  c.restore();
  if(captive&&!behind){
   c.save();c.globalAlpha*=e.alpha;drawVictim(c,e);c.restore();
  }
 };
 // Three fine curls go in front of the carried dwarf, leaving the face exposed.
 function grip(c,x,y,face,k,behind=false){
  c.save();c.translate(x,y);c.scale(face,1);c.lineJoin=c.lineCap='round';
  // On approach the fingers still pass behind the cap. Only the outside
  // of the wrist is in front until the hand reaches the dwarf's belt.
  if(!k&&!behind){
   ribbon(c,[[-4,-3.4],[-3.4,-1.7],[-2.8,.5],[-3,3.8]],3.1,light);
   c.restore();return;
  }
  // The heel of the palm bridges the forearm behind the victim to the knuckles.
  ribbon(c,[[-4,-.7],[-2,-3.3],[.4,-3.5],[-.4,-.4],[-1.5,2.7],[.5,3.8]],3.5,light);
  ribbon(c,[[-3,-.6],[-4.5,-4.1],[-2.2,-5.3],[.4,-5+k]],2.25,light);
  for(let j=1;j>=-1;j--){
   const y0=j*2.7,y1=j*(4.7-1.6*k);
   ribbon(c,[[-1,y0],[4,y1],[8.2-1.4*Math.abs(j),y1+1.3],[10-5*k,y1+1.1+k*1.3]],2.4,light);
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
