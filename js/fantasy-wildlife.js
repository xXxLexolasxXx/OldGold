'use strict';
// Wild animals in the main map, yard, carriers and bestiary. All coordinates
// below are half world pixels, measured on the five original projections.
const WoodlandArt = (() => {
  const {sin,cos,round,floor,min,max,abs}=Math;
  const tau=Math.PI*2,mirror={NW:'NE',W:'E',SW:'SE'};
  const views=['S','SE','E','NE','N'];
  const has=k=>k==='deer'||k==='packgoat'||Object.hasOwn(art,k);
  const baseCache=new Map();
  // Each view registers the poll, muzzle, face boundary (x,y,top), eyes,
  // then four leg anchors (root, resting hoof, distance behind ground).
  const art={
    elk:{
      cut:61, thick:2.55, lift:9, ink:0x321919,
      leg:[0x351e1c,0x684031,0x946247,0xcd9871,0xf2ce96],
      S:[[45,36],[45,51],[34,52,32],[41,49],[[35,34,2],[50,46,3],[40,39,0],[51,51,0]]],
      SE:[[53,36],[63,49],[48,52,31],[56],[[32,34,3],[49,51,2],[25,23,1],[43,43,0]]],
      E:[[66,35],[78,49],[63,54,30],[71],[[28,30,3],[54,61,2],[20,15,0],[47,46,0]]],
      NE:[[56,34],[66,46],[58,48,29],[62],[[41,40,4],[25,23,1],[50,51,2],[34,33,0]]],
      N:[[46,33],[46,45],[34,34,32],[],[[39,37,3],[51,55,3],[42,42,0],[50,50,0]]],
      eyeY:[37,36,38,35,0]
    },
    goat:{
      cut:38, thick:1.55, lift:5, ink:0x412836,
      leg:[0x4c3027,0x93603c,0xc58b57,0xffd697,0xffedcd],
      S:[[28,22],[28,27],[21,29,18],[25,30],[[23,21,2],[31,34,2],[25,25,0],[30,30,0]]],
      SE:[[37,21],[43,25],[32,30,17],[38],[[19,21,2],[32,33,2],[14,13,0],[28,28,0]]],
      E:[[43,20],[50,24],[41,31,16],[46],[[17,18,2],[34,36,2],[10,8,0],[31,31,0]]],
      NE:[[38,19],[45,23],[40,25,16],[42],[[29,29,3],[15,14,2],[33,33,1],[20,20,0]]],
      N:[[28,18],[28,22],[20,17,17],[],[[24,22,2],[31,33,2],[25,25,0],[30,30,0]]],
      eyeY:[19,19,18,18,0]
    },
    fox:{
      cut:26,thick:1.21,lift:4,ink:0x341e20,
      leg:[0x28171b,0x432028,0x572a22,0x88371c,0xc7591e],
      S:[[28,16],[28,20],[21,22,14],[26,30],[[22,21,3],[30,30,3],[25,25,0],[30,31,0]]],
      SE:[[33,16],[40,19],[30,21,14],[35],[[25,25,2],[33,34,1],[20,20,1],[29,29,0]]],
      E:[[42,16],[50,18],[39,20,13],[46],[[24,25,1],[36,37,1],[20,17,0],[33,34,0]]],
      NE:[[35,15],[42,17],[36,20,13],[39],[[30,30,2],[23,22,1],[34,34,0],[27,27,0]]],
      N:[[28,14],[28,18],[21,16,15],[],[[24,23,3],[32,33,3],[24,24,1],[31,31,1]]],
      eyeY:[15,15,15,14,0]
    },
    rabbit:{
      cut:22,thick:1.2,lift:3,ink:0x482333,
      leg:[0x452a24,0x804531,0xb46a44,0xf2955c,0xffdfae],
      S:[[18,14],[18,17],[13,17,13],[16,20],[[14,13,1],[21,22,1],[16,16,0],[19,19,0]]],
      SE:[[22,14],[26,16],[19,17,12],[22],[[15,15,1],[22,22,1],[13,16,0],[20,20,0]]],
      E:[[23,14],[28,16],[20,17,12],[25],[[16,17,1],[23,24,1],[14,16,0],[21,22,0]]],
      NE:[[22,14],[25,16],[22,16,11],[24],[[21,20,1],[14,15,1],[23,23,0],[17,18,0]]],
      N:[[18,12],[18,16],[14,12,12],[],[[15,14,2],[20,21,2],[15,14,0],[21,21,0]]],
      eyeY:[14,13,13,13,0]
    }
  };

  function original(kind,v){
    const key=kind+'|'+v;
    if(baseCache.has(key))return baseCache.get(key);
    const [x0,y0,rw,rh,bytes]=FantasyWildlifeBank[kind][v];
    const raw=atob(bytes),pal=atob(FantasyWildlifeBank.palette);
    const w=2*CR_SIZE[kind][0],h=2*CR_SIZE[kind][1],pixels=new Uint32Array(w*h);
    for(let i=0;i<rw*rh;i++){
      const n=3*raw.charCodeAt(i);
      if(n)pixels[(y0+floor(i/rw))*w+x0+i%rw]=pal.charCodeAt(n)<<16|pal.charCodeAt(n+1)<<8|pal.charCodeAt(n+2);
    }
    const cfg=art[kind], [,nose,,eyes]=cfg[v],eye=cfg.eyeY[views.indexOf(v)];
    for(const x of eyes){
      const k=eye*w+x;
      pixels[k]=0x211522;pixels[k-w]=0xffebaf;
      if(kind!=='rabbit'){pixels[k+1]=0x331923;pixels[k+1-w]=0x6a381b;}
      if(kind==='elk'){pixels[k+w]=0xfbb358;pixels[k-1]=0x34181b;pixels[k-1-w]=0x4e2113;}
    }
    if(v!=='N'&&v!=='NE'){
      const [x,y]=nose;
      pixels[y*w+x]=kind==='rabbit'?0x9c4842:0x2d1b1b;
      if(kind!=='rabbit')pixels[y*w+x-1]=0x5e3028;
      if(kind==='elk')pixels[y*w+x+(v==='S'?2:1)]=0x311a18;
    }
    baseCache.set(key,pixels);
    return pixels;
  }

  // Roots belong to the painted shoulder / haunch, far hooves to the far plane.
  // The foot stays down through the stance and clears the ground on the return.
  function legs(kind,v,pose,phase,bob,pixel){
    const cfg=art[kind],limbs=cfg[v][4],C=cfg.leg;
    const run=pose==='run'||pose==='charge',hop=kind==='rabbit',big=kind==='elk';
    const yaw=v==='E'?1:v.length===2 ? 0.7:0;
    const depth=v==='S'?1:v==='N'?-1:v==='E'?0:v==='SE'?.7:-.7;
    const order=v==='S'?[0,2,1,3]:v==='N'?[1,3,0,2]:v==='NE'?[1,0,3,2]:[0,1,2,3];
    for(let i=0;i<4;i++){
      const far=i<2,[root,rest,z]=limbs[i],slot=order[i],front=slot%2===1;
      const offset=run?[.62,.12,.48,0]:[.5,.75,0,.25];
      const u=(phase+offset[slot])%1,plant=run ? 0.31:.43;
      const q=max(0,(u-plant)/(1-plant));
      const progress=u<plant ? 0.5-u/plant:(q*q*(3-2*q)-.5);
      const flex=sin(q*Math.PI)**2;
      const travel=progress*min(plant*TILE*1.6,big?24:kind==='goat'?13:11);
      let advance=travel,lift=flex*cfg.lift*(run?1:.72);
      if(hop){
        advance=(front?1:-1)*3.2*sin(phase*tau*2+.4);
        lift=-bob+(front?1:-1)*sin(phase*tau*2)*.7;
      }
      const foot=CR_SIZE[kind][3]*2-1;
      const x3=round(rest+yaw*(advance+(root-rest)*.35));
      const y3=round(foot-z-lift+depth*advance*.14);
      const y0=cfg.cut+bob-(big?7:3);
      const kneeX=root+(x3-root)*.46+yaw*(front?1:-1)*(big?1.8:.8)*(1+flex)+(1-yaw)*(root<CR_SIZE[kind][2]*2?-1:1)*(big?1.1:.65)*flex;
      const kneeY=y0+(y3-y0)*.47;
      const toe=round(yaw*(hop?2:big?1.8:1));
      const width=cfg.thick;
      for(let y=y0;y<y3;y++){
        const upper=y<kneeY,t=upper?(y-y0)/(kneeY-y0):(y-kneeY)/(y3-kneeY);
        const x=upper?root+(kneeX-root)*t:kneeX+(x3-kneeX)*t;
        const j=abs(y-kneeY)<1.35;
        const r=big?(upper?2.1+2.7*(1-t)**1.55:1.95+.51*t)+(j ? 0.60:0):
          width+(upper?(front ? 0.55:1.05)*(1-t):0)+(j ? 0.35:0);
        const a=round(x-r),b=round(x+r);
        for(let l=a;l<=b;l++){
          let shade=l===a||l===b?0:l===a+1?j?4:3:l===b-1?1:2;
          if(big){
            // Shaggy coat tapers over the light stockings with a staggered edge.
            const tuft=cfg.cut+bob+((l+2*i)%4===1?4:(l+i)%3);
            if(y<=tuft&&shade)shade=max(1,shade-(y===tuft?1:2));
            if(!upper&&y>=y3-5)shade=max(0,shade-1);
            if(j&&l>a&&l<=a+2)shade=4;
            if(upper&&l===a+2&&y>tuft+1)shade=3;
          }
          pixel(l,y,C[max(0,shade-(far?1:0))]);
        }
      }
      const radius=big?3:1;
      for(let x=x3-radius;x<=x3+toe+radius;x++){
        pixel(x,y3,0x21161c);
        pixel(x,y3-1,hop?C[far?1:3]:x===x3?0x694234:0x372328);
        if(big&&x>x3-radius&&x<x3+toe+radius){pixel(x,y3-2,x===x3-1?0xab7456:0x533935);pixel(x,y3-3,x===x3-1?0x906044:0x432725);}
      }
    }
  }

  function paint(kind,v,pose,frame){
    const cfg=art[kind],src=original(kind,v),[w0,h0]=CR_SIZE[kind],w=2*w0,h=2*h0;
    const [[cx,cy],[mx,my],[left,base,top],eyes]=cfg[v];
    const phase=frame/20,t=tau*phase,idle=pose==='idle',hop=kind==='rabbit';
    const run=pose==='run'||pose==='charge',big=kind==='elk',fox=kind==='fox';
    const bob=idle?0:hop?-round(abs(sin(t))*(run?3.4:3)):
      round((cos(t*2)-1)*(big?run?1.26:.85:run ? 0.85:.53));
    const dst=new Uint32Array(w*h);
    const pixel=(x,y,k)=>{if(x>=0&&x<w&&y>=0&&y<h)dst[y*w+x]=k;};
    if(!idle)legs(kind,v,pose,phase,bob,pixel);
    const front=v==='E'||v==='SE';
    const strike=pose==='charge'?(front ? 0.27:0):0;
    const a=strike+(idle ? 0.105*sin(t)+.038*sin(2*t+.45):.058*sin(t)+.038*sin(2*t-.5));
    const nod=idle?(1-cos(t))*(big?1.2:.81):sin(2*t)*(hop ? 0.3:.52);
    const headY=nod+(pose==='charge'?(v==='S'?5:front?3:1):0);
    const headX=(hop||fox?1:.66)*sin(t+(idle?(hop ? 0.17:fox?-.28:0):-.43));
    const C=cos(a),S=sin(a);
    const isHead=(x,y)=>{
      if(hop&&y<11)return false;
      if(big&&v==='E'&&y<top)return x>48||y<26;
      return y<top||y<=base&&x>=left&&(v!=='S'||x<=2*cx-left);
    };
    const tail=fox&&({S:[22,24,21],SE:[22,20,17],E:[20,19,15],NE:[23,19,16],N:[28,18,14]})[v];
    function onTail(x,y){
      if(!tail||y<tail[2])return false;
      if(v==='N')return abs(x-28)<=5;
      if(v==='E')return x<(y>27?16:y>23?18:20);
      return x<tail[0]-(y>24?2:0);
    }
    const turn=(idle ? 0.126:.17)*sin(t+.62);
    const ct=cos(turn),st=sin(turn);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const k=src[y*w+x];
      if(!k)continue;
      if(hop&&y<11)continue;
      if(fox&&onTail(x,y))continue;
      if(isHead(x,y)&&(y<top+2||x>left+2&&y<base-1))continue;
      const cut=cfg.cut+(big?(x%3===0?1:x%5===1?2:0):0);
      if(!idle&&y>=cut&&!(big&&v==='E'&&x>=64&&y<=65))continue;
      pixel(x,y+bob,k);
    }
    if(tail){
      const [tx,ty]=tail;
      for(let y=ty-9;y<h;y++)for(let x=0;x<=tx+8;x++){
        const u=round(tx+(x-tx)*ct+(y-ty)*st),r=round(ty-(x-tx)*st+(y-ty)*ct);
        if(u<0||u>=w||r<0||r>=h||!onTail(u,r))continue;
        if(src[r*w+u])pixel(x,y+bob,src[r*w+u]);
      }
    }
    // Rotate only the articulated head. Antlers, muzzle, ears and the carried
    // item share its pivot. The underside of the neck covers the shoulder joint.
    for(let y=0;y<min(h,base+12);y++)for(let x=0;x<w;x++){
      const dx=x-cx-headX,dy=y-cy-headY;
      const u=round(cx+dx*C+dy*S),r=round(cy-dx*S+dy*C);
      if(u<0||u>=w||r<0||r>=h||!isHead(u,r))continue;
      let k=src[r*w+u];
      if(!k)continue;
      if(idle&&frame===15&&r===cfg.eyeY[views.indexOf(v)]-1&&eyes.includes(u))k=cfg.leg[2];
      pixel(x,y+bob,k);
    }
    if(hop){
      // Ears pivot separately and fold towards the back at the apex of a hop.
      const offset={S:18,SE:21,E:22,NE:21,N:18}[v];
      const side=v==='E'||v==='NE'||v==='SE',back=v==='N'||v==='NE';
      for(const sign of [1,-1]){
        const root=offset+round(headX)+sign*(side?1:2);
        const sweep=(side?-2.8+.65*bob:0)+sign*(side?1.9:2.6);
        const tilt=sweep+sin(t+.8*sign)*1.28+.65*sin(2*t-.35*sign);
        const y0=12+bob+round(nod),tip=max(2,3+bob+(side&&sign===1?1:0)+round(.8*cos(t+sign)));
        for(let y=tip;y<=y0;y++){
          const p=(y0-y)/(y0-tip),x=round(root+tilt*p);
          pixel(x,y,y===tip?0x5a2d24:back?0xb97644:0xf18a64);
          if(y===tip)continue;
          pixel(x-1,y,back?0xde9959:0xffcb8b);pixel(x+1,y,0x743c30);
          if(p>.19&&p<.8)pixel(x-2,y,0x794229);
        }
      }
      if(v==='E'||v==='SE'||v==='NE'){
        const tx=v==='E'?9:12;
        pixel(tx,20+bob,0xfff0cc);pixel(tx+1,19+bob,0xffe6be);
      }
    }
    const cv=mkCanvas(w,h),c=cv.getContext('2d'),im=c.createImageData(w,h);
    for(let i=0;i<dst.length;i++){
      const x=i%w,y=floor(i/w);
      let k=dst[i];
      if(!k&&y<cfg.cut+bob&&(dst[i-1]||dst[i+1]||dst[i-w]||dst[i+w]))k=cfg.ink;
      if(!k)continue;
      const j=4*i;
      im.data[j]=k>>16;im.data[j+1]=(k>>8)&255;im.data[j+2]=k&255;im.data[j+3]=255;
    }
    c.putImageData(im,0,0);
    cv.muzzle=[round(cx+headX+(mx-cx)*C-(my-cy)*S),
      round(cy+bob+headY+(mx-cx)*S+(my-cy)*C)];
    cv.bob=bob;
    cv.fine=2;
    return cv;
  }

  // A saddle and both panniers are attached to the withers, never the head.
  function panniers(c,v,y,load,n){
    const x={S:27,SE:22,E:22,NE:22,N:28}[v];
    c.save();c.translate(x,y);
    const rect=(color,a,b,w,h)=>{c.fillStyle=color;c.fillRect(a,b,w,h);};
    const edge='#361c1d';
    if(v!=='S'&&v!=='N'){
      rect(edge,-8,-1,16,6);rect('#743c20',-7,0,14,4);
      rect('#df9241',-6,0,11,1);
    }
    for(const offset of v==='N'||v==='S'?[-10,10]:[0]){
      const x0=offset-5;
      rect(edge,x0+2,2,7,15);rect(edge,x0,4,11,10);rect(edge,x0+1,3,9,13);
      rect('#66351e',x0+2,10,7,6);rect('#985327',x0+2,10,5,4);
      rect('#bf7039',x0+1,4,9,4);rect('#87411f',x0+2,7,7,3);
      rect('#ffb666',x0+2,4,6,1);rect('#cd8242',x0+1,5,1,2);
      rect('#56251b',x0+2,9,7,1);rect('#44221a',x0+4,5,3,9);
      rect('#995222',x0+5,5,1,7);rect('#f8bd59',x0+4,8,3,3);
      rect('#673521',x0+5,9,1,1);rect('#ffefac',x0+4,8,1,1);
      rect('#d08a45',x0+2,13,1,1);rect('#c07a3a',x0+7,13,1,1);
    }
    if(load){
      if(v==='S'||v==='N'){
        // Separate bales ride over the left and right packs, clear of the horns.
        for(let i=0;i<min(n,2);i++){
          c.save();c.translate(i?11:-11,2);c.scale(.93,.93);drawLoad(c,load);c.restore();
        }
      }else{
        c.translate(-1,-1);c.scale(1.18,1.18);drawLoads(c,load,n);
      }
    }
    c.restore();
  }

  function accessories(c,kind,v,cv,load,n,pet){
    const bob=cv.bob||0;
    if(kind==='packgoat')return panniers(c,v,18+bob,load,n);
    if(!load)return;
    const facingBack=v==='N'||v==='NE';
    if(kind==='rabbit'&&load!=='trash'){
      const [x,y]=cv.muzzle;
      c.save();c.translate(0,bob);c.scale(2,2);
      const flags=petFlags(load);
      if(flags.tame)petGear(c,'T',facingBack?10:(x-(v==='S'?0:4))/2,facingBack?8:(y-bob+2)/2,0,0);
      if(flags.cargo){
        c.translate(v==='S'||v==='N'?5.4:6.5,v==='N'?8:7.8);
        c.scale(.72,.72);petGear(c,'c:'+flags.cargo,0,0,0,0);
      }
      c.restore();return;
    }
    // A frontal mouth is hidden by the head when seen directly from behind.
    const [x,y]=cv.muzzle||({S:[35,24],SE:[53,24],E:[62,23],NE:[50,24],N:[36,24]})[v];
    const rearFox=kind==='fox'&&v==='N';
    const px=rearFox?x+9:v==='N'?floor(cv.width/2)+({deer:9,elk:13,goat:10,rabbit:5})[kind]:min(cv.width-7,max(7,x));
    const py=min(cv.height-7,y+(rearFox?0:v==='N'?1:3));
    if(load==='pet'){
      const prey=pet==='duck'?creatureSprite('duck',null):sprite('rabbit','E','idle',0);
      c.save();c.translate(px,py);c.scale(-1,1);
      c.drawImage(prey,-8,-6,16,13);c.restore();
    }else{
      c.save();c.translate(px,py);c.scale(.79,.79);drawLoad(c,load);c.restore();
    }
    if(rearFox){
      // In a rear view the fox looks slightly to one side to carry its catch.
      // Draw the far cheek and muzzle behind the crown, over the item.
      c.fillStyle='#381b1d';c.fillRect(px-6,py-6,5,6);c.fillRect(px-3,py-4,5,4);
      c.fillStyle='#a73f16';c.fillRect(px-6,py-6,4,5);c.fillRect(px-4,py-4,4,3);
      c.fillStyle='#ee8537';c.fillRect(px-4,py-5,2,2);c.fillRect(px-2,py-4,2,1);
      c.fillStyle='#ffe0a9';c.fillRect(px-4,py-2,4,2);
      c.fillStyle='#21161b';c.fillRect(px,py-4,2,2);
    }
  }

  function sprite(kind,view='E',pose='idle',frame=0,load=null,n=1,pet=null){
    if(!views.includes(view)&&!mirror[view])view='E';
    frame=((floor(frame)%20)+20)%20;
    if(kind==='deer'&&!load)return DeerArt.sprite(view,pose,frame);
    const v=mirror[view]||view,base=kind==='packgoat'?'goat':kind;
    const key=['grove',kind,view,pose,frame,load||'',n,pet||''].join('|');
    const cached=CR_CACHE.get(key);
    if(cached)return cached;
    let cv;
    if(mirror[view]){
      const right=sprite(kind,v,pose,frame,load,n,pet);
      cv=mkCanvas(right.width,right.height);
      const c=cv.getContext('2d');c.imageSmoothingEnabled=false;
      c.translate(cv.width,0);c.scale(-1,1);c.drawImage(right,0,0);
    }else if(load||kind==='packgoat'){
      const plain=sprite(base,v,pose,frame);
      const [w,h]=CR_SIZE[kind];
      cv=mkCanvas(w*2,h*2);
      const c=cv.getContext('2d');
      c.imageSmoothingEnabled=false;c.translate(0,cv.height-plain.height);
      const rear=v==='N'&&kind!=='packgoat'&&(kind!=='rabbit'||load==='trash');
      const pouch=v==='S'&&kind==='rabbit'&&load!=='trash';
      if(rear||pouch)accessories(c,kind,v,plain,pouch?load.replace('T',''):load,n,pet);
      c.drawImage(plain,0,0);
      if(!rear&&!pouch)accessories(c,kind,v,plain,load,n,pet);
      if(pouch&&petFlags(load).tame)accessories(c,kind,v,plain,'T',n,pet);
    }else cv=paint(kind,v,pose,frame);
    cv.fine=2;cv.wildKind=kind;cv.wildView=view;cv.wildFrame=frame;cv.wildPose=pose;
    return CR_CACHE.set(key,cv);
  }

  function draw(c,kind,px,py,face,moving,phase,load,n,view,actor){
    const dir=actor?DeerArt.heading(actor):face<0&&view==='E'?'W':view;
    const state=actor?.state;
    const pose=!moving?'idle':state==='charge'?'charge':
      state==='run'||state==='chase'||state==='petchase'||state==='flee'||actor?.hunted||actor?.chasedBy?'run':'walk';
    const f=floor((phase||0)*5+(moving?0:Game.time*8))%20;
    const spr=sprite(kind,dir,pose,f,load,n,actor?.stolenPet?.kind??actor?.lootPetKind);
    const [w,h,ax,ay]=CR_SIZE[kind];
    c.save();c.fillStyle='rgba(10,8,4,0.3)';
    c.beginPath();c.ellipse(px+1,py,w*.32,2.2,0,0,7);c.fill();
    c.imageSmoothingEnabled=false;c.drawImage(spr,px-ax,py-ay,w,h);
    c.restore();
  }
  return {has,sprite,draw};
})();
