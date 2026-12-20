/* Authored raster forest roster, separate from the frozen pixie representative.
 * Presentation hooks only. No index, simulation, timings or saved actor writes. */
'use strict';
(()=>{
 if(window.FantasyForestRosterV4)return;
 const A=window.FantasyForestRosterV4={ready:false,assetErrors:[],version:4,pixelRatio:2};
 const base=new URL('../assets/fantasy/forest-neutrals-v4/',document.currentScript.src),dirs=['S','SE','E','NE','N','NW','W','SW'],views=dirs.slice(0,5),models={},cache=new Map(),motion=new WeakMap();
 const old={naFrame,neuDraw,lepFrame,lepDraw,sprBrownie,brownieDraw,sprEnder,endermanDraw,garA,garB,garC},stones={};
 let active=null,bytes=0,staticBytes=0,hits=0,misses=0;
 let brownieAtlas=null,brownieSourceReady=false,brownieSourceMode=false,brownieSourcePromise=null;
 A.brownieAssetErrors=[];
 const brownieAtlasFrames=['i0',...Array.from({length:9},(_,i)=>'peek'+i)];
 const brownieModelMeta={"S":{"p":{"id":5,"x":83,"y":49,"w":193,"h":600,"n":78983},"foot":96.5,"footY":649,"sockets":[[-3.7426829268292683,-18.180487804878048],[3.7426829268292683,-18.180487804878048]],"hips":[[-1.6671951219512193,-5.404878048780488],[1.5991463414634148,-5.404878048780488]]},"SE":{"p":{"id":1,"x":380,"y":45,"w":189,"h":607,"n":77100},"foot":102.5,"footY":652,"sockets":[[-3.7426829268292683,-18.312195121951216],[3.7426829268292683,-18.312195121951216]],"hips":[[-1.6331707317073172,-5.536585365853659],[1.6331707317073172,-5.536585365853659]]},"E":{"p":{"id":2,"x":678,"y":45,"w":165,"h":604,"n":66474},"foot":93.5,"footY":649,"sockets":[[-1.4970731707317073,-18.180487804878048],[1.4970731707317073,-18.180487804878048]],"hips":[[-0.5784146341463414,-5.404878048780488],[0.5103658536585365,-5.404878048780488]]},"NE":{"p":{"id":3,"x":962,"y":45,"w":181,"h":604,"n":74336},"foot":108.5,"footY":649,"sockets":[[-3.7426829268292683,-18.180487804878048],[3.7426829268292683,-18.180487804878048]],"hips":[[-1.6671951219512193,-5.404878048780488],[1.5991463414634148,-5.404878048780488]]},"N":{"p":{"id":4,"x":1260,"y":45,"w":192,"h":604,"n":79561},"foot":97.5,"footY":649,"sockets":[[-3.7426829268292683,-18.180487804878048],[3.7426829268292683,-18.180487804878048]],"hips":[[-1.6671951219512193,-5.404878048780488],[1.5991463414634148,-5.404878048780488]]}};
 const MAX_BYTES=48*1024*1024,MAX_STATIC=96*1024*1024,MAX_ENTRIES=512;
 const cfg={
  fairy:{scale:35.2833333333/500,sole:.4833333333,face:142,shoulder:220,legCut:515,wing:true,eye:{S:[[166,121,20,15],[198,120,20,15]],SE:[[516,121,21,15]],E:[[809,120,18,16]]}},
  leshy:{scale:47.6666666667/412,sole:1.6666666667,face:175,shoulder:240,legCut:470,eye:{S:[[139,164,17,15],[177,163,17,15]],SE:[[505,164,18,15]],E:[[813,166,17,15]]}},
  leprechaun:{scale:23.8833333333/374,sole:14.2833333333,face:174,shoulder:280,legCut:525,headCut:270,headScale:.08,headScaleX:.08,headY:-17.4,hatCut:150,hatScale:.123,eye:{S:[[126,161,22,16],[172,160,22,16]],SE:[[485,163,22,16]],E:[[815,158,21,18]]}},
  brownie:{scale:18/410,scaleX:1.55,sole:-.4,face:140,shoulder:244,legCut:535,headCut:215,headScale:.098,headScaleX:.078,headY:-24,eye:{S:[[151,126,20,17],[193,125,20,17]],SE:[[485,126,22,17]],E:[[805,125,18,17]]}},
  enderman:{scale:58/634,sole:-1.3333333333,face:70,shoulder:156,legCut:280}
 };
 function cv(w,h){const out=document.createElement('canvas');out.width=Math.max(1,Math.ceil(w));out.height=Math.max(1,Math.ceil(h));return out;}
 function own(out){staticBytes+=out.width*out.height*4;if(staticBytes>MAX_STATIC)throw Error('Roster static raster budget');return out;}
 function split(im){
  const source=cv(im.width,im.height),c=source.getContext('2d',{willReadFrequently:true});c.drawImage(im,0,0);const raw=c.getImageData(0,0,source.width,source.height),d=raw.data,W=source.width,H=source.height,labels=new Int32Array(W*H),queue=new Int32Array(W*H),parts=[];let id=0;
  for(let at=0;at<labels.length;at++){if(labels[at]||d[at*4+3]<220)continue;let head=0,tail=1,l=W,t=H,r=0,b=0;id++;queue[0]=at;labels[at]=id;
   while(head<tail){const q=queue[head++],x=q%W,y=Math.floor(q/W);l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);for(let yy=Math.max(0,y-1);yy<=Math.min(H-1,y+1);yy++)for(let xx=Math.max(0,x-1);xx<=Math.min(W-1,x+1);xx++){const v=yy*W+xx;if(!labels[v]&&d[v*4+3]>=220){labels[v]=id;queue[tail++]=v;}}}
   if(tail>400)parts.push({id,x:l,y:t,w:r-l+1,h:b-t+1,n:tail});
  }
  function crop(p){const out=own(cv(p.w,p.h)),oc=out.getContext('2d'),px=oc.createImageData(out.width,out.height);for(let y=0;y<p.h;y++)for(let x=0;x<p.w;x++){const at=(p.y+y)*W+p.x+x;if(labels[at]!==p.id)continue;const o=(y*p.w+x)*4;for(let j=0;j<3;j++)px.data[o+j]=Math.min(255,Math.round(d[at*4+j]/8)*8);px.data[o+3]=255;}oc.putImageData(px,0,0);return out;}
  return {parts,crop,W,H};
 }
 function cut(source,x,y,w,h){const out=own(cv(w,h)),c=out.getContext('2d');c.imageSmoothingEnabled=false;c.drawImage(source,x,y,w,h,0,0,out.width,out.height);return out;}
 function mask(source,predicate){const out=own(cv(source.width,source.height)),c=out.getContext('2d'),data=source.getContext('2d').getImageData(0,0,source.width,source.height);for(let y=0;y<source.height;y++)for(let x=0;x<source.width;x++)if(!predicate(x,y))data.data[(y*source.width+x)*4+3]=0;c.putImageData(data,0,0);return out;}
 function build(kind,im){const C=split(im),Q=cfg[kind],bodies=C.parts.filter(p=>p.y<C.H*.6&&p.y+p.h<C.H*.68).sort((a,b)=>b.n-a.n).slice(0,5).sort((a,b)=>a.x-b.x),arms=C.parts.filter(p=>p.y>C.H*.6&&p.y+p.h>C.H*.85).sort((a,b)=>b.n-a.n).slice(0,10).sort((a,b)=>a.x-b.x);if(bodies.length!==5||arms.length!==10)throw Error(kind+': expected 5 bodies /10 arms, got '+bodies.length+'/'+arms.length);
  models[kind]={};bodies.forEach((p,index)=>{const view=views[index],src=C.crop(p),raw=src.getContext('2d').getImageData(0,0,p.w,p.h).data;let l=p.w,r=0;for(let y=p.h-12;y<p.h;y++)for(let x=0;x<p.w;x++)if(raw[(y*p.w+x)*4+3]){l=Math.min(l,x);r=Math.max(r,x);}const foot=(l+r+1)/2,footY=p.y+p.h,gx=p.x+foot,legY=Q.legCut-p.y,centres=view==='E'?[foot-p.h*.014,foot+p.h*.014]:[foot-p.h*.04,foot+p.h*.04],half=kind==='leshy'?p.h*.075:kind==='enderman'?p.h*.035:p.h*.043,rects=centres.map(x=>({x:Math.max(0,Math.floor(x-half)),y:legY,w:Math.ceil(half*2),h:p.h-legY}));
   const wingAt=(x,y)=>{const gy=p.y+y,dx=p.x+x-gx;return Q.wing&&gy<420&&(Math.abs(dx)>(gy<60?45:gy<110?80:gy<180?65:gy<300?58:58+(gy-300)*.4));};
   const body=mask(src,(x,y)=>!wingAt(x,y)&&(!Q.headCut||p.y+y>=Q.headCut)&&!rects.some(v=>x>=v.x&&x<v.x+v.w&&y>=v.y));
   const wings=Q.wing?[mask(src,(x,y)=>wingAt(x,y)&&x<foot),mask(src,(x,y)=>wingAt(x,y)&&x>=foot)]:null;
   const head=Q.headCut?mask(src,(x,y)=>p.y+y<Q.headCut&&(!Q.hatCut||p.y+y>=Q.hatCut)):null,hat=Q.hatCut?mask(src,(x,y)=>p.y+y<Q.hatCut):null;
   const limbs=arms.slice(index*2,index*2+2).map(a=>{const im=C.crop(a);return {upper:cut(im,0,im.height*.12,im.width,im.height*.4),lower:cut(im,0,im.height*.48,im.width,im.height*.34),hand:cut(im,0,im.height*.80,im.width,im.height*.2)};});
   const legs=rects.map(v=>{const im=cut(src,v.x,v.y,v.w,v.h);return {upper:cut(im,0,0,im.width,im.height*.55),lower:cut(im,0,im.height*.5,im.width,im.height*.5),width:v.w*Q.scale,hip:[(v.x+v.w/2-foot)*Q.scale,Q.sole+(Q.legCut-footY)*Q.scale]};});
   const socketSpan=kind==='leshy'?90:kind==='leprechaun'?78:55,socketOffsets=kind==='leshy'?{S:[-90,90],SE:[65,-35],E:[-5,0],NE:[-65,45],N:[-90,90]}[view]:view==='E'?[-22,22]:[-socketSpan,socketSpan],sockets=socketOffsets.map(x=>[x*Q.scale*(Q.scaleX||1),Q.sole+(Q.shoulder-footY)*Q.scale]);if(kind==='brownie')for(const leg of legs){leg.width*=Q.scaleX;leg.hip[0]*=Q.scaleX;}if(kind==='enderman'){for(const leg of legs)leg.hip[1]=-25;for(const socket of sockets)socket[1]=-44.4;}
   const wingTops=wings?.map(image=>{const data=image.getContext('2d').getImageData(0,0,image.width,image.height).data;for(let y=0;y<image.height;y++)for(let x=0;x<image.width;x++)if(data[(y*image.width+x)*4+3])return y;return 0;});models[kind][view]={kind,Q,p,src,body,wings,wingTops,head,hat,foot,footY,limbs,legs,sockets};
  });
 }
 // Lossless, unscaled crops of the authored 2x fairy idle and walk frames.
 let fairyMotionAtlas=null;
 function loadFairyMotion(){
  const image=new Image();
  if(typeof image.decode!=="function")return;
  image.src=new URL("fairy-motion-v1.webp",base).href;
  Promise.all([image.decode(),A.readyPromise]).then(()=>{
   const cost=image.width*image.height*4;
   if(image.width===1152&&image.height===904&&staticBytes+cost<=MAX_STATIC){fairyMotionAtlas=image;staticBytes+=cost;}
  }).catch(()=>{}); // The original rig also serves missing or unsupported images.
 }
 function fairyMotionFrame(spec,dir,fr){
  const i=Number(fr.slice(1))+(fr[0]==="w"?12:0);
  const out=cv(spec.w*2,spec.h*2),context=out.getContext('2d');
  context.imageSmoothingEnabled=false;
  context.drawImage(fairyMotionAtlas,i*48,dirs.indexOf(dir)*113,48,113,196,128,48,113);
  out.fine=2;
  return {...spec,cv:out,pixelRatio:2};
 }
 function brownieReady(){return !!brownieAtlas||brownieSourceReady;}
 function loadBrownieSource(){
  if(brownieSourceReady)return Promise.resolve(true);
  if(brownieSourcePromise)return brownieSourcePromise;
  brownieSourcePromise=new Promise(resolve=>{
   const im=new Image();im.onload=()=>{try{build('brownie',im);brownieSourceReady=true;resolve(true);}catch(e){A.brownieAssetErrors.push('source: '+e.message);resolve(false);}};
   im.onerror=()=>{A.brownieAssetErrors.push('brownie authoring source');resolve(false);};im.src=new URL('brownie-pixel.png',base).href;
  });return brownieSourcePromise;
 }
 function loadBrownieAtlas(){return new Promise(resolve=>{
  const fail=message=>{A.brownieAssetErrors.push(message);loadBrownieSource();resolve(false);},im=new Image();
  im.onload=()=>{
   if(im.width!==960||im.height!==896)return fail('brownie atlas envelope');
   const weight=im.width*im.height*4;if(staticBytes+weight>MAX_STATIC)return fail('brownie atlas static budget');
   staticBytes+=weight;brownieAtlas=im;models.brownie=Object.fromEntries(views.map(view=>{const m=brownieModelMeta[view];return[view,{kind:'brownie',Q:cfg.brownie,...m,legs:m.hips.map(hip=>({hip})),baked:true}];}));resolve(true);
  };
  im.onerror=()=>fail('brownie atlas');im.src=new URL('brownie-peek-v1.png',base).href;
 });}
 function brownieBakedFrame(spec,dir,fr){
  const column=brownieAtlasFrames.indexOf(fr),row=dirs.indexOf(dir),out=cv(96,112),c=out.getContext('2d');c.imageSmoothingEnabled=false;
  c.drawImage(brownieAtlas,column*96,row*112,96,112,0,0,96,112);out.fine=2;return{...spec,cv:out,pixelRatio:2};
 }
 function brownieSourceFrame(fr='i0',dir='S',nativeFlip=false){
  if(!brownieSourceReady)return null;const prior=brownieSourceMode;brownieSourceMode=true;try{return frame('brownie',fr,dir,0,nativeFlip);}finally{brownieSourceMode=prior;}
 }
 function brownieAtlasStats(){return{ready:!!brownieAtlas,sourceReady:brownieSourceReady,frames:brownieAtlas?80:0,rgbaBytes:brownieAtlas?960*896*4:0};}
 function segment(c,image,a,b,width){c.save();c.translate(...a);c.rotate(Math.atan2(b[1]-a[1],b[0]-a[0])-Math.PI/2);c.drawImage(image,-width/2,-.3,width,Math.hypot(b[0]-a[0],b[1]-a[1])+.6);c.restore();}
 function blit(c,image,M){const q=M.Q,s=q.scale,sx=s*(q.scaleX||1),x=-M.foot*sx,y=q.sole-M.p.h*s;
  if(M.kind==='enderman'){const split=140-M.p.y,h=280-140,join=y+split*s;c.drawImage(image,0,0,image.width,split,x,y,image.width*sx,split*s+.25);c.drawImage(image,0,split,image.width,h,x,join,image.width*sx,-25-join+.25);return;}
  if(M.kind==='leshy'){const split=130-M.p.y,yy=y+split*s;c.drawImage(image,0,0,image.width,split,x,y-3.5,image.width*sx,split*s+3.5);c.drawImage(image,0,split,image.width,image.height-split,x,yy,image.width*sx,(image.height-split)*s);return;}
  c.drawImage(image,x,y,image.width*sx,image.height*s);}
 function fairyArm(P,near){const th=near?naTheta(P):P.up>.5?-2.7:.35+P.b*.2,bend=near?-.5+P.b*.6:-.4,ax=near?.8:-1.2,ay=near?-20:-19,l1=near?3.8:3.5,l2=near?3.6:3.4;return {e:[ax+Math.sin(th)*l1,ay+Math.cos(th)*l1],h:[ax+Math.sin(th)*l1+Math.sin(th+bend)*l2,ay+Math.cos(th)*l1+Math.cos(th+bend)*l2],angle:th+bend};}
 function barkArm(P,near){const hunch=P.up>.5?-.5:1,fighting=Math.abs(P.a)>.25||P.up>.5||P.b>.5,th=near?(fighting?naTheta(P):.75):P.b>.5?-1:P.up>.5?-2.8:.25-P.a*.5,bend=near?(P.up>.5?.2:fighting?-.5:-1):P.b>.5?1.6:.3,ax=near?9+hunch*.6:-3+hunch,ay=near?-36:-37,l1=near?8.6:9,l2=near?7.6:8,e=[ax+Math.sin(th)*l1,ay+Math.cos(th)*l1];return {e,h:[e[0]+Math.sin(th+bend)*l2,e[1]+Math.cos(th+bend)*l2],angle:th+bend,fighting};}
 function armRig(M,P,near,carry){const kind=M.kind;
  if(kind==='fairy'){const a=fairyArm(P,near),s=NA_SPEC.fairy.sc||1;return {...a,e:a.e.map(v=>v*s),h:a.h.map(v=>v*s),angle:a.angle};}
  if(kind==='leshy')return barkArm(P,near);
  if(kind==='leprechaun'){const s=near?[3.6,-9.6]:[-3.4,-9.6],hand=near?P.rh:P.ep==='tug'?[P.lh[0]-1.2,P.lh[1]+1.4]:P.lh;let pref=[-.5,1];if(P.ep==='hip')pref=near?[-1,.3]:[1,.2];else if(P.ep==='tug')pref=[.2,1];else if(P.ep==='up')pref=[near?-1:1,.4];else if(P.ep==='cheek')pref=[.4,1];const r=lepIK(...s,...hand,5.4,5.6,pref);return {e:r.e,h:r.b,angle:0};}
  if(kind==='enderman'){const h=carry?[16.5,near?-42:-36]:[near?9.7:-9.7,-22];return {e:[(M.sockets[near?1:0][0]+h[0])*.5,-32],h,angle:0};}
  const h=[near?10:-10,-9];return {e:[near?8:-8,-14],h,angle:0};
 }
 // X is relative to the torso axis; Y is relative to the authored shoulder height.
 // Each pair is ordered far/near so the far sleeve can pass behind the torso.
 const brownieArms={
  S: [[[-3.5,-.5],[-5,3],[-5,6.5]],[[3.5,-.5],[4.5,3],[4.5,6.5]]],
  SE:[[[-3,-.5],[-4.5,3],[-4.5,6]],[[3,-.5],[5,3.5],[5.5,6.5]]],
  E: [null,[[1,-.5],[2,3],[4,5.5]]],
  NE:[null,[[2.5,-1],[4.5,2.5],[5.5,6]]],
  N: [[[-3.5,-.5],[-4.5,3],[-4.5,6.5]],[[3.5,-.5],[4.5,3],[4.5,6.5]]],
 };
 function brownieArm(c,M,near,view){
  const chain=brownieArms[view][near?1:0];
  if(!chain)return;
  const shoulderY=Math.round(M.sockets[0][1]*2)/2;
  const [s,e,h]=chain.map(([x,y])=>[x,shoulderY+y]);
  const side=near?1:-1, profile=view==='E', rear=view==='NE'||view==='N';
  const even=view==='S'||view==='N';
  const seam='#2e2833', cloth=near||even?'#444e6b':'#414b64', lit=near?'#76839c':even?'#6b7892':'#5d6880';
  const w=1.65, u=1.4, v=1.15;
  const sleeve=(points,color)=>{
   c.beginPath();c.moveTo(...points[0]);
   for(const point of points.slice(1))c.lineTo(...point);
   c.closePath();c.fillStyle=color;c.fill();
  };
  sleeve([[s[0]-w,s[1]+.5],[s[0]+w,s[1]+.5],[e[0]+u,e[1]],[h[0]+v,h[1]+.5],
   [h[0]-v,h[1]+.5],[e[0]-u,e[1]]],seam);
  sleeve([[s[0]-w,s[1]],[s[0]+w-.4,s[1]],[e[0]+u-.5,e[1]],[h[0]+v-.5,h[1]],
   [h[0]-v+.5,h[1]],[e[0]-u+.5,e[1]]],cloth);
  sleeve([[s[0]-w+.15,s[1]],[s[0]+.4,s[1]+.5],[e[0]-.4,e[1]],[h[0]-.5,h[1]-.5],
   [e[0]-u+.5,e[1]]],lit);
  c.save();c.translate(...h);c.rotate(-Math.atan2(h[0]-e[0],h[1]-e[1]));
  const thumb=profile?-1:rear?side:-side;
  c.scale(thumb,1);
  const palm=1.5;
  c.fillStyle='#433036';
  c.fillRect(-palm,-.5,palm*2,3);
  c.fillRect(-1.5,2,1,1);
  c.fillRect(0,2,1,1.5);
  c.fillRect(palm-.25,.75,1.25,1.5);
  c.fillStyle=near?'#a56a4d':'#86543e';
  c.fillRect(-1,0,2,2);
  c.fillRect(-1,2,.5,.5);
  c.fillRect(.5,2,.5,1);
  c.fillRect(palm-.5,1,1.5,1);
  c.fillStyle=near?'#e3aa7e':'#b77e5d';
  c.fillRect(-1,.5,near&&view==='S'?2:1.5,near&&view==='S'?1.5:1);
  c.fillRect(.5,1,.5,.5);
  c.fillRect(palm,1,.75,.5);
  c.fillStyle='#714534';c.fillRect(palm-.5,1.5,.5,1);
  c.fillRect(-.5,2,1,.5);
  c.fillStyle='#d9b178';c.fillRect(-palm,-.5,palm*2,.5);
  c.restore();
 }
 function arm(c,M,P,near,carry){const r=armRig(M,P,near,carry),s=M.sockets[near?1:0],im=M.limbs[near?1:0],width=M.kind==='leshy'?4.8:M.kind==='leprechaun'?3:M.kind==='brownie'?2.8:M.kind==='enderman'?2.2:2.5;segment(c,im.upper,s,r.e,width);segment(c,im.lower,r.e,r.h,width*.85);
  if(near&&M.kind==='fairy'){const sc=NA_SPEC.fairy.sc||1,a=r.angle+.2,tip=[r.h[0]+Math.sin(a)*7.3*sc,r.h[1]+Math.cos(a)*7.3*sc];c.strokeStyle='#846744';c.lineWidth=1;c.beginPath();c.moveTo(...r.h);c.lineTo(...tip);c.stroke();c.fillStyle=P.dark?'#ac80c0':'#e5ddac';c.fillRect(tip[0]-1,tip[1]-1,2,2);if(P.cast){c.strokeStyle=c.fillStyle;c.lineWidth=.5;c.beginPath();c.ellipse(...tip,3+P.cast*7,(3+P.cast*7)*.8,0,0,7);c.stroke();}}
  if(near&&M.kind==='leshy'){const dx=Math.sin(r.angle+.15),dy=Math.cos(r.angle+.15),top=r.fighting?[r.h[0]+dx*20,r.h[1]+dy*20]:[r.h[0]+.4,r.h[1]-13],bottom=r.fighting?[r.h[0]-dx*6,r.h[1]-dy*6]:[r.h[0]+1.4+P.leg,-.4];c.strokeStyle='#60472f';c.lineWidth=2.8;c.beginPath();c.moveTo(...bottom);c.lineTo((bottom[0]+top[0])*.5+1.2,(bottom[1]+top[1])*.5);c.lineTo(...top);c.stroke();c.strokeStyle='#bc9a64';c.lineWidth=.7;c.stroke();c.fillStyle='#adc07c';c.fillRect(top[0]+.35,top[1]-2.05,2.5,2.5);}
  if (M.kind === 'enderman' && M === models.enderman.E && carry && near) {
    // Profile grip. The wrist origin stays at the native carry anchor.
    c.save();
    c.translate(...r.h);
    c.fillStyle = '#352538';
    c.fillRect(-1, -.5, 3.5, 2);
    c.fillRect(0, 1.5, 2, .5);
    c.fillStyle = '#6d5277';
    c.fillRect(-.5, -.5, 1.5, 1.5);
    c.fillStyle = '#a381ad';
    c.fillRect(.5, -.5, 2, .5);
    c.fillStyle = '#89688f';
    c.fillRect(1, .5, 1.5, .5);
    c.fillRect(1, 1.5, 1, .5);
    c.restore();
  } else {
  c.save();c.translate(...r.h);c.rotate(-r.angle);c.drawImage(im.hand,-width/2,-.6,width,width*im.hand.height/im.hand.width);c.restore();
  }
  if(near&&M.kind==='leprechaun'&&P.ingot)lepIngot(c,r.h[0]+(P.ingot===1?1.6:1.4),r.h[1]+(P.ingot===1?-.2:-2.6),P.ingot===1?-.3:-.4,P.ingot===1?.9:1);
 }
 function leg(c,M,P,near,view){const im=M.legs[near?1:0],kind=M.kind;let f;
  if(kind==='leprechaun'){const pt=near?P.rf:P.lf,hy=-12.2+P.y,wx=pt[0],wy=pt[1]-hy,cs=Math.cos(-P.rot),sn=Math.sin(-P.rot);f=[(wx*cs-wy*sn)*Math.sqrt(P.sq),(wx*sn+wy*cs)/P.sq];const r=lepIK(near?1.8:-1.8,0,f[0],f[1]-.6,6.2,6.4,[1,.1]);segment(c,im.upper,[near?1.8:-1.8,0],r.e,im.width);segment(c,im.lower,r.e,[r.b[0],r.b[1]+.8],im.width);return;}
  const swing=(P.leg||0)*(near?-1:1)*(kind==='leshy'?2.7:1.8),front=view==='S'||view==='N',fx=im.hip[0]+swing*(front?.2:1),fy=M.Q.sole-Math.max(0,swing)*.45;f=[fx,fy];const k=[(im.hip[0]+fx)*.5,(im.hip[1]+fy)*.5];segment(c,im.upper,im.hip,k,im.width);segment(c,im.lower,k,f,im.width);
 }
 function wing(c,M,P,near){if(!M.wings)return;const image=M.wings[near?1:0],top=M.wingTops[near?1:0],split=M.Q.shoulder-M.p.y,fold=P.dead||P.sleep,root=-28.42,above=23+(fold?-8:P.wing*3.2),below=14+(fold?-2:P.wing*1.2);c.save();c.translate(M.sockets[near?1:0][0],root);c.scale(fold?.48:.94+P.wing*.16,1);const x=-M.foot*M.Q.scale-M.sockets[near?1:0][0];c.drawImage(image,0,top,image.width,Math.max(1,split-top),x,-above,image.width*M.Q.scale,above);c.drawImage(image,0,split,image.width,image.height-split,x,0,image.width*M.Q.scale,below);c.restore();}
 function caps(c,M){for(let i=0;i<2;i++){const p=M.sockets[i],im=M.limbs[i].upper,w=M.kind==='leshy'?7:M.kind==='leprechaun'?4.5:M.kind==='brownie'?4:3.2;c.drawImage(im,0,0,im.width,im.height*.3,p[0]-w/2,p[1]-w*.45,w,w*.9);}}
 function eyes(c,M,P,view,head){if(!P.eye||view==='NE'||view==='N'||!M.Q.eye?.[view])return;const q=M.Q,f=q.headScale||q.scale,fx=q.headScaleX||f;c.save();c.translate(-M.foot*fx,q.headScale?q.headY+(M.p.y-q.face)*f:q.sole-M.p.h*f);c.scale(fx,f);
  for(const [gx,gy,w,h]of q.eye[view]){const x=gx-M.p.x,y=gy-M.p.y;c.fillStyle='#e8b080';c.fillRect(x,y,w,h);c.fillStyle='#603828';if(P.eye===3){for(let i=0;i<3;i++){c.fillRect(x+i*4,y+i*4,4,3);c.fillRect(x+w-4-i*4,y+i*4,4,3);}}else if(P.eye===2||P.eye===4){c.fillRect(x,y+h*.45,w,3);}else{c.fillStyle='#f0e8d0';c.fillRect(x+1,y+3,w-2,h-5);c.fillStyle='#486840';c.fillRect(x+w*.55,y+5,5,h-6);c.fillStyle='#603828';c.fillRect(x,y+(P.eye>=5?0:2),w*.55,3);if(P.eye===6){c.fillStyle='#a0c8d8';c.fillRect(x+w-3,y+h*.55,3,8);}}}c.restore();}
 function head(c,M,P,view){const q=M.Q;if(!M.head){eyes(c,M,P,view);return;}c.save();const origin=[0,q.headY];c.translate(...origin);c.rotate(P.head||0);c.translate(0,-origin[1]);c.drawImage(M.head,-M.foot*q.headScaleX,q.headY+(M.p.y-q.face)*q.headScale,M.head.width*q.headScaleX,M.head.height*q.headScale);eyes(c,M,P,view,true);
  if(M.hat){const pivot=q.headY+(q.hatCut-q.face)*q.headScale;c.save();c.translate(0,pivot);c.rotate((P.hat||0)+(P.tip?-.22:0));c.drawImage(M.hat,-M.foot*q.headScaleX,(M.p.y-q.hatCut)*q.hatScale,M.hat.width*q.headScaleX,M.hat.height*q.hatScale);c.restore();}c.restore();}
 function mouth(c,M,P,view){if(view==='N'||view==='NE'||Math.abs(P.mouth||0)<.3)return;const positions={fairy:{S:[192,158],SE:[540,158],E:[831,159]},leshy:{S:[164,202],SE:[536,202],E:[838,204]},leprechaun:{S:[160,216],SE:[523,217],E:[849,210]}},p=positions[M.kind]?.[view];if(!p)return;const q=M.Q,s=q.headScale||q.scale,sx=q.headScaleX||s,x=(p[0]-M.p.x-M.foot)*sx,y=q.headScale?q.headY+(p[1]-q.face)*s:q.sole+(p[1]-M.footY)*s;c.save();if(q.headScale){c.translate(0,q.headY);c.rotate(P.head||0);c.translate(0,-q.headY);}c.fillStyle='#583028';c.fillRect(x-7*sx,y-2*s,14*sx,(P.mouth>0?5+P.mouth*7:3)*s);if(P.mouth>.7){c.fillStyle='#e8c8a0';c.fillRect(x-5*sx,y-2*s,10*sx,2*s);}c.restore();}
 const treeBoxes=new WeakMap();function treeBox(tree){let b=treeBoxes.get(tree);if(b)return b;const source=cv(tree.width,tree.height),c=source.getContext('2d');c.drawImage(tree,0,0);const d=c.getImageData(0,0,source.width,source.height).data;let l=source.width,t=source.height,r=0,bottom=0;for(let y=0;y<source.height;y++)for(let x=0;x<source.width;x++)if(d[(y*source.width+x)*4+3]>=128){l=Math.min(l,x);t=Math.min(t,y);r=Math.max(r,x+1);bottom=Math.max(bottom,y+1);}b={x:l,y:t,w:r-l,h:bottom-t};treeBoxes.set(tree,b);return b;}
 function cargo(c){
  const tree=globalThis.FantasyTreesPolish?.sprite?.(0)||(typeof SPR!=='undefined'?SPR.trees?.[0]:null);
  if(!tree)return;
  const b=treeBox(tree);
  c.save();
  c.translate(15.5,-20);
  c.imageSmoothingEnabled=false;
  // The atlas includes the exposed roots. Keep the trunk between the hands.
  c.drawImage(tree,b.x,b.y,b.w,b.h,-25,-75,50,75);
  c.restore();
 }
 const transientCrop=new WeakMap();function cutTransient(src,x,y,w,h){let p=transientCrop.get(src);if(!p){p=cut(src,x,y,w,h);transientCrop.set(src,p);}return p;}
 function paint(c,kind,P,view,carry){const M=models[kind][view],rear=view==='N'||view==='NE';
  if(kind==='brownie'){c.save();leg(c,M,P,false,view);leg(c,M,P,true,view);if(Number.isFinite(P.browniePeek)){const y=M.legs[0].hip[1];c.save();c.beginPath();c.rect(-24,y,48,16);c.clip();blit(c,M.body,M);c.restore();c.beginPath();c.rect(-24,-56,48,56+y+.5);c.clip();c.translate(0,y);c.rotate((1-P.browniePeek)*-.055);c.translate(0,-y);}brownieArm(c,M,false,view);blit(c,M.body,M);brownieArm(c,M,true,view);head(c,M,P,view);c.restore();return;}
  c.save();
  if(kind==='fairy'){const sc=NA_SPEC.fairy.sc||1;c.translate(P.x*sc,(P.y-(P.dead?0:P.sleep?1:7))*sc);c.rotate(P.rot);}
  else if(kind==='leshy'){c.translate(P.x,P.y);c.rotate(P.rot);c.scale(1,P.sq);}
  else if(kind==='leprechaun'){c.scale(LEP_SPEC.sc,LEP_SPEC.sc);c.translate(P.x,-12.2+P.y);c.rotate(P.rot);c.scale(1/Math.sqrt(P.sq),P.sq);}
  else if(kind==='enderman')c.translate(-3.5,0);
  wing(c,M,P,false);if(!rear)wing(c,M,P,true);leg(c,M,P,false,view);leg(c,M,P,true,view);arm(c,M,P,false,carry);if(carry&&!rear)cargo(c,M);blit(c,M.body,M);caps(c,M);head(c,M,P,view);mouth(c,M,P,view);if(rear)wing(c,M,P,true);if(carry&&rear)cargo(c,M);arm(c,M,P,true,carry);c.restore();
 }
 function raster(spec,paint,fade,hurt,brownieHead=false){const out=cv(spec.w*2,spec.h*2),c=out.getContext('2d');c.imageSmoothingEnabled=false;c.scale(2,2);c.translate(spec.ax,spec.ay);paint(c);const data=c.getImageData(0,0,out.width,out.height),d=data.data;for(let y=0;y<out.height;y++)for(let x=0;x<out.width;x++){const i=(y*out.width+x)*4;if(d[i+3]<128||fade&&naHash(x>>1,y>>1)<fade){d[i+3]=0;continue;}d[i+3]=255;if(brownieHead&&y/2-spec.ay< -23&&d[i]>d[i+1]*1.15&&d[i+1]>d[i+2]*1.1&&(!x||!y||x===out.width-1||y===out.height-1||d[i-4+3]<128||d[i+4+3]<128||d[i-out.width*4+3]<128||d[i+out.width*4+3]<128)){d[i]=40;d[i+1]=32;d[i+2]=40;}for(let j=0;j<3;j++){let v=d[i+j];if(hurt)v+=(245-v)*hurt*.26;d[i+j]=Math.min(255,Math.round(v/8)*8);}}c.putImageData(data,0,0);out.fine=2;return {...spec,cv:out,pixelRatio:2};}
 function put(key,make){if(cache.has(key)){hits++;const out=cache.get(key);cache.delete(key);cache.set(key,out);return out;}misses++;const out=make(),cost=out.cv.width*out.cv.height*4;while(cache.size&&(cache.size>=MAX_ENTRIES||bytes+cost>MAX_BYTES)){const k=cache.keys().next().value,s=cache.get(k);bytes-=s.cv.width*s.cv.height*4;cache.delete(k);}if(cost<=MAX_BYTES){cache.set(key,out);bytes+=cost;}return out;}
 function canonicalLep(fr){if(LEP_ALL.includes(fr))return fr;const m=/^m([^~]+)~([^~]+)~([\d.]+)$/.exec(fr);if(!m)return 'i0';const t=+m[3],u=t===.33||t===.67?t:Math.round(Math.max(0,Math.min(1,t))*12)/12;return 'm'+(LEP_ALL.includes(m[1])?m[1]:'i0')+'~'+(LEP_ALL.includes(m[2])?m[2]:'i0')+'~'+u.toFixed(4);}
 const validNa=new Set(NA_ALL.concat(NA_FRAMES.parry||[],NA_FRAMES.roar||[],...(NA_EXTRA.fairy||[]).map(k=>NA_FRAMES[k])));
 function frame(kind,fr='i0',dir='E',carry=0,nativeFlip=false){
  const baked=kind==='brownie'&&!!brownieAtlas&&!brownieSourceMode&&(!validNa.has(fr)||fr==='i0');
  if(kind==='brownie'&&!baked&&!brownieSourceReady){if(brownieAtlas){loadBrownieSource();return frame(kind,'i0',dir,carry,nativeFlip);}return null;}
  if((!baked&&!models[kind])||!A.ready)return null;const mirror=['SW','W','NW'].includes(dir),view=({SW:'SE',W:'E',NW:'NE'})[dir]||dir;if(baked&&!dirs.includes(dir)||!baked&&!models[kind][view])return frame(kind,fr,'E',carry,nativeFlip);const peek=kind==='brownie'&&/^peek[0-8]$/.test(fr)?+fr.slice(4):null;fr=peek!==null?fr:kind==='leprechaun'?canonicalLep(fr):validNa.has(fr)?fr:'i0';const P=peek!==null?{...naPose('i0'),browniePeek:peek/8}:kind==='leprechaun'?lepPose(fr):naPose(fr),S=kind==='leprechaun'?LEP_SPEC:kind==='enderman'?{w:carry?84:40,h:carry?100:62,ax:carry?42:20,ay:carry?100:62}:kind==='brownie'?{w:40,h:48,ax:20,ay:48}:NA_SPEC[kind],pad=kind==='fairy'||kind==='leshy'?48:kind==='brownie'?4:0,spec={w:S.w+pad*2,h:S.h+pad*2,ax:S.ax+pad,ay:S.ay+pad};
  const grove=kind==='enderman'&&carry&&globalThis.FantasyTreesPolish?.variant?'|'+FantasyTreesPolish.variant:'';
  const key=(kind==='brownie'&&!baked?'source|':'')+[kind,fr,dir,carry,+nativeFlip].join('|')+grove;if(nativeFlip)return put(key,()=>{const original=frame(kind,fr,dir,carry,false),out=cv(original.cv.width,original.cv.height),c=out.getContext('2d');c.imageSmoothingEnabled=false;c.translate(out.width,0);c.scale(-1,1);c.drawImage(original.cv,0,0);out.fine=2;return {...original,ax:original.w-original.ax,cv:out};});
  if(baked)return put(key,()=>brownieBakedFrame(spec,dir,fr));
  if(kind==='fairy'&&!carry&&fairyMotionAtlas&&/^[iw](?:[0-9]|1[01])$/.test(fr))return put(key,()=>fairyMotionFrame(spec,dir,fr));
  return put(key,()=>raster(spec,c=>{if(mirror)c.scale(-1,1);paint(c,kind,P,view,carry);},P.fade,P.hurt,kind==='brownie'));}
 const visibleFrames=new Map();
 function visibleFrame(kind,fr,dir){
   if(!R.inFrame||R.cam.z>1)return frame(kind,fr,dir);
   fr=validNa.has(fr)?fr:'i0';
   const key=[kind,fr,dir,0,0].join('|'), motion=[kind,fr.replace(/\d+$/,''),dir].join('|');
   if(cache.has(key)){visibleFrames.set(motion,key);return frame(kind,fr,dir);}
   spriteDefer('forest-roster:'+key,()=>{
     frame(kind,fr,dir);visibleFrames.set(motion,key);
   });
   return cache.get(visibleFrames.get(motion));
 }
 function heading(o,target){const prev=motion.get(o);let dx=prev?o.x-prev.x:0,dy=prev?o.y-prev.y:0,d=prev?.d||(o.face<0?'W':'E');if(o.st!=='die'&&Math.hypot(dx,dy)<.0001&&target){dx=target[0]-o.x;dy=target[1]-o.y;}if(o.st!=='die'&&Number.isFinite(dx)&&Number.isFinite(dy)&&Math.hypot(dx,dy)>.0001)d=dirs[(Math.round(Math.atan2(dx,dy)/(Math.PI/4))+8)%8];motion.set(o,{x:o.x,y:o.y,d});return d;}
 function target(o){if(o.tg&&typeof neuUnit==='function'){const t=neuUnit(o.tg);if(t)return [t.x,t.y];}return o.st==='roam'?[o.wx,o.wy]:o.st==='home'?[o.hx,o.hy]:null;}
 const stoneCfg={A:{scale:13.6/222,face:90,headCut:120,wingRoot:140,root:-31.4,foot:-22,upper:14.6,lower:10,x:0},B:{scale:6.4/153,face:435,headCut:465,wingRoot:450,root:-24,foot:-18,upper:11,lower:8,x:7},C:{scale:12.2/316,face:674,headCut:710,wingRoot:750,root:-52.4,foot:-44.8,upper:13.6,lower:9,x:0}};
 function buildStones(im){const C=split(im),parts=C.parts.sort((a,b)=>b.n-a.n).slice(0,15);if(parts.length!==15)throw Error('Expected 15 complete gargoyle views');for(const [row,style]of ['A','B','C'].entries()){const q=stoneCfg[style],list=parts.filter(p=>row===0?p.y<320:row===1?p.y>=320&&p.y<610:p.y>=610).sort((a,b)=>a.x-b.x);if(list.length!==5)throw Error(style+' gargoyle row count '+list.length);stones[style]={};list.forEach((p,index)=>{const source=C.crop(p),view=views[index],raw=source.getContext('2d').getImageData(0,0,p.w,p.h).data;let l=p.w,r=0;for(let y=p.h-10;y<p.h;y++)for(let x=0;x<p.w;x++)if(raw[(y*p.w+x)*4+3]){l=Math.min(l,x);r=Math.max(r,x);}const foot=(l+r+1)/2,globalFoot=p.x+foot;
   const isWing=(x,y)=>{const gy=p.y+y,dx=p.x+x-globalFoot,limit=style==='B'?48:55;return gy<(style==='A'?245:style==='B'?540:880)&&Math.abs(dx)>limit;};
   const head=mask(source,(x,y)=>!isWing(x,y)&&p.y+y<q.headCut),body=mask(source,(x,y)=>!isWing(x,y)&&p.y+y>=q.headCut),wings=[mask(source,(x,y)=>isWing(x,y)&&x<foot),mask(source,(x,y)=>isWing(x,y)&&x>=foot)];const tops=wings.map(image=>{const d=image.getContext('2d').getImageData(0,0,image.width,image.height).data;for(let y=0;y<image.height;y++)for(let x=0;x<image.width;x++)if(d[(y*image.width+x)*4+3])return y;return 0;});stones[style][view]={q,p,foot,body,head,wings,tops};});}}
 function stoneFrame(style='A',dir='S',phase=0,eye=0){style=stoneCfg[style]?style:'A';const mirror=['SW','W','NW'].includes(dir),view=({SW:'SE',W:'E',NW:'NE'})[dir]||dir,M=stones[style]?.[view];if(!M)return null;phase=Math.max(0,Math.min(7,Math.round(phase)));eye=Math.max(0,Math.min(3,Math.round(eye)));return put('stone|'+style+'|'+dir+'|'+phase+'|'+eye,()=>raster({w:100,h:100,ax:50,ay:90},c=>{if(mirror)c.scale(-1,1);const q=M.q,root=q.root,s=q.scale,split=q.wingRoot-M.p.y,flap=phase/7;
   const wing=near=>{const image=M.wings[near?1:0],top=M.tops[near?1:0];c.save();c.translate(q.x,root);c.scale(.95+flap*.16,1);c.drawImage(image,0,top,image.width,Math.max(1,split-top),-M.foot*s,-q.upper-flap*2,image.width*s,q.upper+flap*2);c.drawImage(image,0,split,image.width,image.height-split,-M.foot*s,0,image.width*s,q.lower);c.restore();};
   wing(false);if(view!=='N'&&view!=='NE')wing(true);c.drawImage(M.body,q.x-M.foot*s,q.foot-M.p.h*s,M.body.width*s,M.body.height*s);
   const hs=style==='B'?.10:.159,hx=style==='B'?.08:.095,faceY=style==='A'?-35.6:style==='B'?-24.4:-57;c.drawImage(M.head,q.x-M.foot*hx,faceY+(M.p.y-q.face)*hs,M.head.width*hx,M.head.height*hs);
   if(view==='N'||view==='NE')wing(true);else if(eye){const xs=view==='E'?[2]:view==='SE'?[-.4,2]:[-1.6,1.6];c.fillStyle=['','#9c7848','#d5a35a','#f0ca80'][eye];for(const x of xs)c.fillRect(q.x+x-.4,faceY-.7,.9,.7);}
  },0,0));}
 function stoneHeading(turn){return turn<-.6?'NE':turn<-.2?'E':turn<.2?'SE':turn<.6?'S':'SW';}
 function drawStone(c,bx,by,style,ph){const t=Game.time,k=garEyeK(),turn=Math.sin(t*(style==='B'?.5:style==='C'?.4:.45)+ph)*(style==='B'?.3+.7*k:style==='C'?.4+.6*k:.35+.65*k),flap=style==='C'?(Math.sin(t*1.1+ph)*.5+.5)*(.25+.75*k):Math.max(0,Math.sin(t*(style==='B'?.8:.9)+ph))**6*k,s=stoneFrame(style,stoneHeading(turn),flap*7,k*3);if(s){c.save();c.imageSmoothingEnabled=false;c.drawImage(s.cv,bx-s.ax,by-s.ay,s.w,s.h);c.restore();}}
 garA=function(c,bx,by,lit,ph){if(!A.ready)return old.garA(c,bx,by,lit,ph);const t=Game.time;c.fillStyle='#6e685e';c.fillRect(bx-2.2,by-22,4.4,17);c.fillStyle='#9a9488';c.fillRect(bx-2.2,by-22,1.2,17);c.fillStyle='#5a554e';c.fillRect(bx-4.4,by-25,8.8,2.4);drawStone(c,bx,by,'A',ph);c.strokeStyle=IRON[0];c.lineWidth=.6;c.beginPath();c.moveTo(bx+4.4,by-23.6);c.lineTo(bx+5.6,by-18.4);c.stroke();lampCage(c,bx+5.6,by-11,4.4,7,lit,Math.round(Math.sin(t*6+ph)*18));if(lit)glow(c,bx+5.6,by-16,16,'255,196,100',.26+.06*Math.sin(t*5+ph));};
 garB=function(c,bx,by,lit,ph){if(!A.ready)return old.garB(c,bx,by,lit,ph);const t=Game.time,k=garEyeK(),turn=Math.sin(t*.5+ph)*(.3+.7*k);c.fillStyle='#6e685e';c.fillRect(bx-2.4,by-24,4.8,19);c.fillStyle='#9a9488';c.fillRect(bx-2.4,by-24,1.2,19);c.fillStyle='#5a554e';c.fillRect(bx-3.6,by-26.6,7.2,2.6);drawStone(c,bx,by,'B',ph);c.strokeStyle=IRON[0];c.lineWidth=.6;c.beginPath();c.moveTo(bx+11.4+turn*.5,by-19.4);c.lineTo(bx+11.4,by-15.4);c.stroke();lampCage(c,bx+11.4,by-8,4.6,7.4,lit,Math.round(Math.sin(t*6+ph)*18));if(lit)glow(c,bx+11.4,by-13,16,'255,196,100',.26+.06*Math.sin(t*5+ph));};
 garC=function(c,bx,by,lit,ph){if(!A.ready)return old.garC(c,bx,by,lit,ph);const t=Game.time;c.fillStyle=IRON[1];c.fillRect(bx-.9,by-30,1.8,25);c.fillStyle=IRON[2];c.fillRect(bx-.9,by-30,.6,25);for(const y of [-10,-17,-24]){c.fillStyle=IRON[0];c.fillRect(bx-2,by+y,4,1.2);}lampCage(c,bx,by-30,5.6,9,lit,Math.round(Math.sin(t*6+ph)*18));if(lit)glow(c,bx,by-35,17,'255,196,100',.26+.06*Math.sin(t*5+ph));drawStone(c,bx,by,'C',ph);};
 naFrame=function(kind,fr){return A.ready&&['fairy','leshy'].includes(kind)?frame(kind,fr,active?.dir||'E'):old.naFrame(kind,fr);};
 neuDraw=function(c,o){if(!A.ready||!['fairy','leshy'].includes(o.k))return old.neuDraw(c,o);const dir=heading(o,target(o)),s=visibleFrame(o.k,o.fr||'i0',dir);if(!s)return;const x=Math.round(o.x*TILE),y=Math.round(o.y*TILE+6),dead=o.st==='die';c.save();c.globalAlpha=dead?Math.max(0,Math.min(1,1-(o.dt-.9)/2.3)):1;c.imageSmoothingEnabled=false;c.drawImage(s.cv,x-s.ax,y-s.ay,s.w,s.h);c.restore();if(!dead&&o.hp<o.mhp-.5){c.fillStyle='#30251e';c.fillRect(x-10,y-86,20,4);c.fillStyle='#7eaa65';c.fillRect(x-9,y-85,18*Math.max(0,o.hp/o.mhp),2);}};
 lepFrame=function(fr){return A.ready?frame('leprechaun',fr,active?.dir||'E',0,!!active?.flip):old.lepFrame(fr);};
 lepDraw=function(c,o){if(!A.ready)return old.lepDraw(c,o);const u=o.st==='go'?Game.unitMap?.get(o.tg):null,t=o.st==='roam'?[o.wx,o.wy]:u?[u.x,u.y]:o.st==='duel'?[o.gx,o.gy]:null,before=active;active={dir:heading(o,t),flip:o.face<0};try{return old.lepDraw(c,o);}finally{active=before;}};
 function natural(kind,carry,dir,flip){const s=frame(kind,'i0',dir,carry,flip);if(kind!=='brownie')return s.cv;return put('natural|brownie|'+dir,()=>{const out=cv(80,96),c=out.getContext('2d');c.imageSmoothingEnabled=false;c.drawImage(s.cv,8,8,80,96,0,0,80,96);out.fine=2;return {cv:out,w:40,h:48,ax:20,ay:48,pixelRatio:2};}).cv;}
 // Source-space doorstep landmarks in the approved PNGs; artBox handles levels and mirrors.
 const brownieDoors={bakery:{size:[1303,1207],at:[528,1098]},mill:{size:[1199,1312],at:[496,1214]}};
 function brownieDoorAnchor(b){
  const point=brownieDoors[b.type],art=globalThis.FantasyPublishedArt?.images?.[b.type];
  if(!point||!art||art.image.width!==point.size[0]||art.image.height!==point.size[1])return null;
  const eraFx=b.eraFx&&!b.upg&&b.state==='done'&&typeof ERA_FX!=='undefined'&&Game.time-b.eraFx.t0<=ERA_FX.dur;
  let spr=buildingSprite(b.type,b.rot||0,b.level||1,eraFx?b.eraFx.from:undefined,b.hv||0);if(b.foreign&&typeof campForeignSpr==='function')spr=campForeignSpr(spr);const box=spr._artBox;
  if(!box||spr._publishedArtSource!=='png:'+b.type)return null;
  const bounds=art.bounds,u=(point.at[0]-bounds[0])/bounds[2],v=(point.at[1]-bounds[1])/bounds[3],x=(b.rot===1||b.rot===2)?1-u:u;
  return{x:Math.round((b.x*TILE-spr.padx+box[0]+x*box[2]-2)*2)/2,y:Math.round((b.y*TILE-spr.top+box[1]+v*box[3])*2)/2,depth:b.y+b.h+.001};
 }
 sprBrownie=function(){return A.ready&&brownieReady()?natural('brownie',0,active?.dir||'S',false):old.sprBrownie();};
 brownieDraw=function(list,c,F,x0,y0,x1,y1){
  if(!A.ready||!brownieReady())return old.brownieDraw(list,c,F,x0,y0,x1,y1);
  const nt=nightAmt(),k=nightIndex();
  for(const br of F.bw){
   const b=fyBuilding(br.bid);if(!b||!FY_SEE(b.doorX,b.doorY,x0,y0,x1,y1))continue;
   const [dx,dy]=fyDoor(b),anchor=brownieDoorAnchor(b),px=anchor?anchor.x:Math.round((dx-.8)*TILE),py=anchor?anchor.y:Math.round((dy+.25)*TILE);
   if(isEveningNow()&&br.milk===k)list.push([anchor?anchor.depth-.001:dy+.3,()=>fyBlit(c,sprBowl(1),anchor?px+9:(dx+.75)*TILE,anchor?py+2:(dy+.1)*TILE+6)]);
   if(nt<.3)continue;
   list.push([anchor?anchor.depth:dy+.35,()=>{
    const a=Math.min(1,(nt-.3)*2);
    if(br.pk>0){
     const f=Math.min(1,br.pk/1.2,(5-br.pk)/.8+.01),reveal=Math.max(0,Math.min(1,f)),phase=Math.round(reveal*reveal*(3-2*reveal)*8),s=frame('brownie','peek'+phase,'S');
     c.save();c.imageSmoothingEnabled=false;c.globalAlpha=.82*Math.max(0,Math.min(1,f))*a;c.drawImage(s.cv,px-s.ax,py-s.ay,s.w,s.h);c.restore();
    }else if(Math.sin(br.ph*.7)>-.2){
     const ex=anchor?Math.round(px-.1*TILE):Math.round((dx-.9)*TILE),ey=anchor?Math.round(py-.75*TILE):Math.round((dy-.5)*TILE),blink=Math.sin(br.ph*2.3)>.93;
     if(!blink){c.fillStyle=`rgba(250,226,70,${.9*a})`;c.fillRect(ex,ey,2,1);c.fillRect(ex+5,ey,2,1);c.fillStyle=`rgba(250,226,70,${.18*a})`;c.fillRect(ex-1,ey-1,4,3);c.fillRect(ex+4,ey-1,4,3);}
    }
   }]);
  }
 };
 sprEnder=function(carry){return A.ready?natural('enderman',carry,active?.dir||'E',!!active?.flip):old.sprEnder(carry);};
 endermanDraw=function(list,c,F,...bounds){if(!A.ready)return old.endermanDraw(list,c,F,...bounds);const local=[];old.endermanDraw(local,c,F,...bounds);for(const [z,draw]of local)list.push([z,()=>{const o=F.end;if(!o)return;const t=o.st==='carry'?o.dest:o.st==='goto'||o.st==='dig'?o.tg:o.go,before=active;active={dir:heading(o,Array.isArray(t)?t:t?[t.x,t.y]:null),flip:o.face<0};try{draw();}finally{active=before;}}]);};
 Object.assign(A,{frame,brownieDoorAnchor,loadBrownieSource,brownieSourceFrame,brownieAtlasStats,portrait:kind=>frame(kind,'i0','S'),models,stoneFrame,stones,headings:dirs,views,cfg,originals:old,nativeArm:(kind,P,near)=>kind==='fairy'?fairyArm(P,near):barkArm(P,near),stats:()=>({entries:cache.size,rgbaBytes:bytes,maxEntries:MAX_ENTRIES,maxRgbaBytes:MAX_BYTES,staticBytes,maxStaticBytes:MAX_STATIC,hits,misses}),clear:()=>{cache.clear();bytes=0;}});
 const ordinaryRoster=Object.keys(cfg).filter(kind=>kind!=='brownie').concat('gargoyles').map(kind=>new Promise(resolve=>{const im=new Image();im.onload=()=>{try{kind==='gargoyles'?buildStones(im):build(kind,im);}catch(e){A.assetErrors.push(e.message);}resolve();};im.onerror=()=>{A.assetErrors.push(kind+' asset');resolve();};im.src=new URL(kind==='fairy'?'fairy-rig-source-v2.png':kind+'-pixel.png',base).href;}));A.readyPromise=Promise.all([...ordinaryRoster,loadBrownieAtlas()]).then(()=>{A.ready=!A.assetErrors.length;return A;});loadFairyMotion();
})();
