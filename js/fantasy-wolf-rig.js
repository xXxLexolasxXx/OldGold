'use strict';
// Half-pixel grid. Coordinates are relative to the contact point, never to the camera.
// Decode the trimmed joint layers once per view. The pose cache belongs
// to fantasy-published-haunts; no motion state or sprite objects live on the actor.
(() => {
 const bank=globalThis.FantasyWolfBank;
 if(!bank||typeof atob!=='function'||typeof document==='undefined')return;
 const palette=atob(bank.palette),layers=new Map();
 // neck, bite (low/high), tail root; legs [root x,y, hock x,y, toe x,y, diagonal]
 const views={
  S:{neck:[0,-53],bite:[[0,-56],[0,-83]],legs:[
   [-9,-34,-8,-16,-8,-6,1],[9,-34,8,-16,8,-6,-1]
  ]},
  SE:{neck:[18,-54],bite:[[39,-59],[33,-86]],tail:[-23,-45],legs:[
   [-6,-32,-14,-19,-9,-8,1],[20,-32,23,-19,23,-8,-1],
   [-20,-35,-29,-18,-32,-6,-1],[9,-33,8,-18,9,-6,1]
  ]},
  E:{neck:[34,-55],bite:[[53,-59],[49,-87]],tail:[-22,-47],legs:[
   [-6,-32,-17,-19,-14,-8,1],[27,-32,26,-18,29,-8,-1],
   [-17,-36,-32,-19,-36,-6,-1],[19,-34,16,-18,17,-6,1]
  ]},
  NE:{neck:[23,-53],bite:[[40,-62],[34,-87]],tail:[-15,-44],legs:[
   [10,-30,10,-16,10,-7,-1],[-19,-32,-27,-19,-31,-6,1],
   [25,-32,24,-19,26,-8,1],[-1,-35,-11,-18,-10,-6,-1]
  ]},
  N:{neck:[0,-56],bite:[[0,-64],[0,-87]],tail:[-1,-50],legs:[
   [-10,-32,-10,-17,-11,-6,-1],[8,-32,9,-17,9,-6,1]
  ]}
 };
 function split(view,high){
  const key=(high?'howl':'rest')+view;
  if(layers.has(key))return layers.get(key);
  const parts=Object.create(null);
  for(const [id,[x,y,w,h,encoded]] of Object.entries(bank[key])){
   const src=atob(encoded),cv=document.createElement('canvas');cv.width=w;cv.height=h;
   const ctx=cv.getContext('2d'),img=ctx.createImageData(w,h);
   for(let i=0;i<src.length;i++){
    const k=src.charCodeAt(i);
    if(!k)continue;
    const j=4*i;
    img.data[j]=palette.charCodeAt(3*k);img.data[j+1]=palette.charCodeAt(3*k+1);
    img.data[j+2]=palette.charCodeAt(3*k+2);img.data[j+3]=255;
   }
   ctx.putImageData(img,0,0);
   parts[id]={cv,x,y};
  }
  layers.set(key,parts);
  return parts;
 }
 function pivot(c,x,y,angle){c.translate(x,y);c.rotate(angle);c.translate(-x,-y);}
 function paint(c,view,n,howl,death,count){
  const v=views[view],high=howl>=1.15,parts=split(view,high);
  const draw=id=>{const part=parts[id];if(part)c.drawImage(part.cv,part.x,part.y);};
  const t=n/count*2*Math.PI,dying=death>=0,lost=dying?death/(count-1):0;
  const straight=view==='S'||view==='N',side=view==='E'?1:straight?0:.72;
  const stride=dying?0:1-.31*howl,heave=-2.5*Math.cos(t*2)*stride-6*lost;
  const rear=view==='N'||view==='NE';
  c.save();c.imageSmoothingEnabled=false;
  c.translate(84+Math.round((1-side)*Math.sin(t)*1.5*stride),108+Math.round(heave));
  function limb(i){
   const [x,y,kx,ky,px,py,diagonal]=v.legs[i];
   const phase=t+(diagonal<0?Math.PI:0);
   // Diagonally paired trot. Hocks fold on the swing, paws level on contact.
   const swing=Math.max(0,Math.sin(phase)),reach=Math.cos(phase);
   const hind=straight?rear:view==='NE'?i%2===1:i%2===0;
   const upper=(-.34*reach+(hind?-.16:.18)*swing)*side*stride;
   const lower=(hind?.54:-.43)*swing*side*stride;
   const lift=(swing*6+reach*(rear?1:-1)*3*(1-side))*stride;
   c.save();
   // Correct height for the rotated contact and keep the planted foot on the ground.
   const dy=(kx-x)*Math.sin(upper)+(ky-y)*(Math.cos(upper)-1)
    +(px-kx)*Math.sin(upper+lower)+(py-ky)*(Math.cos(upper+lower)-1);
   c.translate(0,Math.round(-lift-dy-heave*(dying?0:1)));
   pivot(c,x,y,upper);
   draw(i+'thigh');
   pivot(c,kx,ky,lower);
   draw(i+'shin');
   pivot(c,px,py,-upper-lower+.28*side*swing*stride);
   draw(i+'paw');c.restore();
  }
  function tail(){
   if(!v.tail)return;
   c.save();pivot(c,...v.tail,Math.sin(t-.8)*(straight?.18:.11)+lost*.14);
   draw('tail');c.restore();
  }
  if(!rear)tail();
  if(!straight){limb(0);limb(1);}
  draw('body');
  if(straight){limb(0);limb(1);}else{limb(2);limb(3);}
  if(rear)tail();
  c.save();
  const nod=(Math.sin(2*t-.45)*.045*stride+(high?2-howl:-howl)*.25)*side;
  pivot(c,...v.neck,nod+(straight?.052*Math.sin(t-.36):0));
  c.translate(0,Math.round((straight?Math.sin(t)*1.3:0)-howl*.9));
  draw('head');
  const [bx,by]=v.bite[+high],m=c.getTransform();
  const jaw=[(bx*m.a+by*m.c+m.e-84)/2,(bx*m.b+by*m.d+m.f-108)/2];
  c.restore();c.restore();
  if(dying){
   const {width:w,height:h}=c.canvas,img=c.getImageData(0,0,w,h),d=img.data;
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=4*(y*w+x);if(!d[i+3])continue;
    const edge=111-107*lost+(x-84)*.13+Math.sin(.19*x+t)*4+Math.sin(x*.81)*2-y;
    if(edge<0)d[i+3]=0;
    else if(edge<3){d[i]=135;d[i+1]=246;d[i+2]=230;}
   }
   c.putImageData(img,0,0);
   for(let j=0;j<16;j++){
    const age=(lost*1.6+j*.67)%1;
    if(lost<.1*age||lost>.72+j%5*.08)continue;
    const x=(j%7-3)*(straight?6:14)*(1-lost*.7)+Math.sin(age*7+j)*4;
    const y=-12-43*lost-age*22+5*Math.sin(j*2.7);
    c.fillStyle=j%3?'#e4f6e8':'#56dcc5';
    c.fillRect(84+Math.round(x),108+Math.round(y),1,2+Math.round(age*2));
   }
  }
  return jaw;
 }
 window.FantasyWolfRig=Object.freeze({paint});
})();
