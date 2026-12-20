'use strict';
// A 34 by 37 world-pixel wild stag, registered at the original hoof pivot (17,34).
// Only the visual heading is remembered. Network snapshots do not contain a path.
const DeerArt = (() => {
  const size=68, height=74, ground=68, frames=20, tau=Math.PI*2;
  const {sin,cos,round,abs,floor,max,min}=Math;
  const angles=['E','SE','S','SW','W','NW','N','NE'];
  const right={W:'E',NW:'NE',SW:'SE'};
  const previous=new WeakMap();
  function heading(a){
    const was=previous.get(a);
    let view=was?.view || (a.face<0?'W':'E');
    if(a.moving){
      const step=a.path?.[a.pi || 0];
      let dx=(step?step[0]+.5:a.tx??a.x)-a.x,dy=(step?step[1]+.5:a.ty??a.y)-a.y;
      if(Math.hypot(dx,dy)<=.015&&was){dx=a.x-was.x;dy=a.y-was.y;}
      if(Math.hypot(dx,dy)>.001)view=angles[(round(Math.atan2(dy,dx)*4/Math.PI)+8)%8];
      else if(!was||was.face!==a.face)view=a.face<0?'W':'E';
    }else if(was&&a.face!==was.face)view=a.face<0?'W':'E';
    if(!was||a.x!==was.x||a.y!==was.y||a.face!==was.face||was.view!==view)
      previous.set(a,{x:a.x,y:a.y,view,face:a.face});
    return view;
  }

  // The four columns for each leg are the hip (or shoulder), hock, pastern
  // and resting hoof. Far legs are placed first. Each view is an independent drawing.
  const poses={
    S: {pivot:[35,24],eyes:[[32,20],[38,20]],nose:[35,23],yaw:0,depth:1,
      legs:[[28,27,26,65],[40,41,42,65],[32,32,32,67],[37,37,37,67]]},
    SE:{pivot:[46,24],eyes:[[47,20]],nose:[53,23],yaw:.68,depth:.7,
      legs:[[32,29,32,65],[45,45,47,66],[24,21,20,66],[39,39,39,67]]},
    E: {pivot:[51,23],eyes:[[55,20]],nose:[62,22],yaw:1,depth:0,
      legs:[[26,21,24,65],[47,46,48,66],[20,15,13,67],[42,42,42,67]]},
    NE:{pivot:[44,23],eyes:[],yaw:.67,depth:-.7,
      legs:[[24,22,20,67],[38,38,38,65],[32,28,30,67],[44,43,45,66]]},
    N: {pivot:[34,23],eyes:[],yaw:0,depth:-1,
      legs:[[32,32,31,65],[37,37,37,65],[28,27,25,67],[40,41,43,67]]}
  };
  const masters=new Map();
  const black=0x291721,edge=0x401d17;
  function master(view){
    if(masters.has(view))return masters.get(view);
    const [x0,y0,w,h,str]=FantasyDeerBank[view],pal=atob(FantasyDeerBank.palette),data=atob(str);
    const rows=new Uint32Array(size*height),cfg=poses[view];
    for(let i=0;i<w*h;i++){
      const n=data.charCodeAt(i)*3;
      if(n)rows[(y0+floor(i/w))*size+x0+i%w]=pal.charCodeAt(n)<<16|pal.charCodeAt(n+1)<<8|pal.charCodeAt(n+2);
    }
    const p=(x,y,color)=>{rows[y*size+x]=color};
    for(const [x,y] of cfg.eyes){
      p(x,y,0x211522);p(x,y-1,0x332024);p(x-1,y-1,0xffedb5);
      if(view!=='S'){p(x+1,y,0x28151a);p(x+1,y-1,0x724532);p(x,y+1,0xffd692);}
    }
    if(cfg.nose){
      const [x,y]=cfg.nose;
      p(x,y,black);p(x-1,y,0x35212a);p(x-1,y-1,0x624137);
    }
    for(const [x,y] of (view==='E'?[[25,34],[28,37],[34,35],[39,38],[31,39],[41,34]]:view==='SE'?[[27,35],[31,37],[34,34],[29,39]]:view==='NE'?[[31,34],[35,37],[38,34]]:[])){
      p(x,y,0xffedb1);p(x+1,y,0xffcf80);p(x,y+1,0xd78a4b);
    }
    masters.set(view,rows);
    return rows;
  }
  const nearCoat=[0x4e241d,0x873815,0xc45c1f,0xf7993b,0xffc56d];
  const farCoat=[0x321f20,0x552921,0x75351b,0x914921,0xb85e2b];
  // Tangents around the pastern and the forward bend of a knee differ from a rear hock.
  function limb(pixel,cfg,index,phase,pose,bob){
    const [root,joint,rest,base]=cfg.legs[index],front=cfg.depth===1?index>1:cfg.depth===-1?index<2:index%2===1;
    const far=index<2,C=far?farCoat:nearCoat,run=pose==='run';
    const offset=run?[.62,.12,.48,0]:[.5,.75,0,.25];
    const slot=cfg.depth===1?[0,2,1,3][index]:cfg.depth===-1?[1,3,0,2][index]:index;
    const u=(phase+offset[slot])%1,plant=run ? 0.31:.43;
    const q=max(0,(u-plant)/(1-plant));
    const stride=pose==='idle'?0:u<plant ? 0.5-u/plant:(q*q*(3-2*q)-.5);
    const lift=pose==='idle'?0:sin(q*Math.PI)**2*(run?8:4.7);
    // animalStep advances the original phase by 5 per tile. The planted hoof
    // moves back the same distance as the body travels during its stance.
    const advance=stride*plant*(4/5)*TILE*2,moving=pose!=='idle';
    const x0=root,y0=43+bob;
    const x3=round(rest+cfg.yaw*(advance+(moving?(root-rest)*.65:0)));
    const y3=round(base-lift+cfg.depth*advance*.17);
    const x2=x3-cfg.yaw*(.75+(front?1.5:1)*lift*.25),y2=y3-4;
    const hock=joint+(x3-rest)*.48+cfg.yaw*(front ? 0.58:-.48)*lift;
    const y1=53+bob*.47-lift*.58;
    // Explicit, opaque scanlines keep the three sections joined even at a full stride.
    for(let y=y0;y<=y3-1;y++){
      const first=y<y1,second=y<y2;
      const t=first?(y-y0)/(y1-y0):second?(y-y1)/(y2-y1):(y-y2)/(y3-y2);
      const x=first?x0+(hock-x0)*t:second?hock+(x2-hock)*t:x2+(x3-x2)*t;
      const knee=abs(y-y1)<1.6;
      const width=first?1.48+(front ? 0.68:1.55)*(1-t)**1.5:1.38+(knee ? 0.42:abs(y-y2)<1 ? 0.35:0);
      const l=round(x-width),r=round(x+width);
      for(let j=l;j<=r;j++){
        const color=j===l||j===r?C[0]:j===l+1?(y>=y3-3?C[2]:knee?C[4]:C[3]):j===r-1?C[1]:C[2];
        pixel(j,y,color);
      }
    }
    const toe=x3+(cfg.yaw>.5?1:0);
    for(let j=x3-1;j<=toe+1;j++){pixel(j,y3-1,black);pixel(j,y3,0x23151b);}
    pixel(toe,y3-1,far?0x483035:0x865544);
    pixel(x3-1,y3-2,C[1]);
  }

  function sprite(view='E',pose='idle',frame=0){
    if(!angles.includes(view))view='E';
    frame=((floor(frame)%frames)+frames)%frames;
    const key='deer2|'+view+'|'+pose+'|'+frame;
    const cached=CR_CACHE.get(key);
    if(cached)return cached;
    const v=right[view]||view,cfg=poses[v],src=master(v);
    const dst=new Uint32Array(size*height),phase=frame/frames,t=tau*phase;
    const idle=pose==='idle',run=pose==='run';
    const bob=idle?0:round((cos(2*t)-1)*(run?1.08:.67));
    const pixel=(x,y,k)=>{if(x>=0&&x<size&&y>=0&&y<height)dst[y*size+x]=k;};
    if(!idle||!cfg.yaw)for(let i=0;i<4;i++)limb(pixel,cfg,i,phase,pose,bob);

    // Keep the planted feet and the spots on the coat still while looking around.
    const [cx,cy]=cfg.pivot;
    const end=idle&&cfg.yaw?ground:46;
    for(let y=cy-1;y<end;y++)for(let x=0;x<size;x++){
      const k=src[y*size+x];
      if(k)pixel(x,y+bob,k);
    }
    // Turn the skull and its antlers as one rigid piece at the top of the neck.
    const a=idle ? 0.103*sin(t)+.038*sin(2*t+.45):.058*sin(t)+.032*sin(2*t-.4);
    const C=cos(a),S=sin(a),nod=idle?1.2*(1-cos(t)):round(.68*sin(2*t));
    for(let y=0;y<cy+9;y++)for(let x=0;x<size;x++){
      const dx=x-cx-(idle ? 0.7*sin(t):0),dy=y-cy-nod;
      const u=round(cx+dx*C+dy*S),w=round(cy-dx*S+dy*C);
      if(u<0||u>=size||w<0||w>cy+2)continue;
      let k=src[w*size+u];
      if(idle&&frame===15&&cfg.eyes.some(([ex,ey])=>w===ey-1&&abs(u-ex)<=1))k=0xb65a28;
      if(k)pixel(x,y+bob,k);
    }
    const cv=mkCanvas(size,height),ctx=cv.getContext('2d'),img=ctx.createImageData(size,height);
    for(let i=0;i<dst.length;i++){
      const x=i%size,y=floor(i/size);
      let k=dst[i];
      if(!k&&y<46+bob&&(dst[i-1]||dst[i+1]||dst[i-size]||dst[i+size]))k=edge;
      if(!k)continue;
      const j=4*(right[view]?i+size-1-2*x:i);
      img.data[j]=k>>16;img.data[j+1]=(k>>8)&255;img.data[j+2]=k&255;img.data[j+3]=255;
    }
    ctx.putImageData(img,0,0);
    cv.fine=2;cv.deerView=view;cv.deerFrame=frame;cv.deerPose=pose;
    return CR_CACHE.set(key,cv);
  }

  return {sprite,heading};
})();
