'use strict';
// Armless five-view masters in the same half-pixel grid as the forest roster.
// The original world anchor stays at the root tips. Each limb pivots separately.
(() => {
 const bank=globalThis.FantasyGroveBank;
 if(!bank||typeof document==='undefined'||typeof atob!=='function')return;
 const palette=atob(bank.palette),masters=new Map();
 function master(key){
  if(masters.has(key))return masters.get(key);
  const [x,y,w,h,encoded]=bank[key],bytes=atob(encoded),cv=document.createElement('canvas');
  cv.width=w;cv.height=h;
  const c=cv.getContext('2d'),im=c.createImageData(w,h);
  for(let i=0;i<bytes.length;i++){
   const k=bytes.charCodeAt(i)*3;
   if(!k)continue;
   for(let j=0;j<3;j++)im.data[i*4+j]=palette.charCodeAt(k+j);
   im.data[i*4+3]=255;
  }
  c.putImageData(im,0,0);
  const m={x,y,w,h,cv};masters.set(key,m);return m;
 }
 function motion(kind,[level,p,walk],view){
  const tree=kind==='les',walking=walk>=0,ang=level*.5;
  const t=(walking?walk/6:p/(tree?6:4))*2*Math.PI;
  const step=walking?Math.sin(t):0,sway=Math.sin(t+.3);
  const x=walking?-step*(tree?1.5:1):.45*sway;
  const y=walking?-Math.abs(step)*(tree?2:1.2):Math.sin(t)*(tree?.85:.62);
  const side=view==='E'?1:view==='SE'||view==='NE'?.63:0;
  return {tree,t,x,y,side,ang,step};
 }
 function draw(c,kind,args,view,S){
  const {tree,t,x,y,side,ang,step}=motion(kind,args,view);
  const m=master(kind+view),hip=tree?-20:-10,neck=tree?-49:-29;
  const cut=(left,top,right,bottom)=>{
   left=Math.max(left,m.x);right=Math.min(right,m.x+m.w);
   top=Math.max(top,m.y);bottom=Math.min(bottom,m.y+m.h);
   c.drawImage(m.cv,left-m.x,top-m.y,right-left,bottom-top,left,top,right-left,bottom-top);
  };
  c.save();c.setTransform(1,0,0,1,S[2]*2,S[3]*2);c.imageSmoothingEnabled=false;
  for(const sign of [-1,1]){
   const f=step*sign,dx=side*f*(tree?3:1.25),dy=Math.max(0,f)*(tree?3:2);
   c.save();c.translate(dx,hip-dy);c.rotate(side*f*.10);c.translate(0,-hip);
   cut(sign<0?-40:-1,hip-5,sign<0?1:40,0);c.restore();
  }
  c.translate(x,y);
  c.save();c.translate(0,hip);c.rotate(Math.sin(t-.5)*.021+ang*side*.021);c.translate(0,-hip);
  cut(-40,neck-5,40,hip+3);c.restore();
  const nod=.024*Math.sin(t+.55)+.028*step-ang*side*.041;
  c.translate(0,neck);c.rotate(nod);c.translate(0,-neck);
  cut(-40,-99,40,neck+1);c.restore();
 }
 function arms(kind,args,view,paths){
  const {tree,t,x,y,side,ang,step}=motion(kind,args,view);
  // When the actor turns, keep the far hand behind the body. Arms unfold
  // outwards first, so a raised wrist never has to pass through the face.
  return paths.map((q,i)=>{
   const sign=side?(i?-1:1):(i?1:-1);
   const sh=tree?6.8:4.0,upper=tree?7.95:5.25,lower=tree?8:4.95;
   const a=[x/2+sign*sh*(1-side*.59),y/2+(tree?-25.6:-15.3)-(side&&!i?.6:0)];
   const breathe=Math.cos(t+sign*.82),swing=side*step*sign*(1-ang);
   const low=tree?10.4:5.9,high=tree?12.75:8.75;
   const dist=low+(high-low)*ang+Math.sin(ang*Math.PI)*(tree?.68:.78)+(.42*breathe-swing*.78)*(1-ang);
   const h=[x/2+sign*dist,y/2+(tree?-10.6-27.5*ang:-6.2-18.2*ang)+.52*Math.sin(t+sign)+swing*.5];
   const vx=h[0]-a[0],vy=h[1]-a[1],d=Math.hypot(vx,vy)||1;
   // Solve the bend on the outside when lifted. At waist height the elbow
   // sits below the forearm, so the joint does not flip at the midpoint.
   const bend=.49+ang*.12;
   const reach=Math.min(d,upper+lower-.1);
   const along=(reach*reach+upper*upper-lower*lower)/(2*reach);
   const curve=Math.sqrt(Math.max(0,upper*upper-along*along));
   const b=[a[0]+vx*bend+sign*curve*.46,a[1]+vy*.5+curve*.79];
   return {...q,a,b,h};
  });
 }
 window.FantasyGroveRig=Object.freeze({draw,arms});
})();
