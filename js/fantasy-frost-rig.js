'use strict';
// Half-pixel ice figures. The game still owns its timers, targeting, rank,
// ground shadow, mirroring, damage effects and dissolve.
(() => {
  const bank=globalThis.FantasyElementBank;
  if(!bank||typeof document==='undefined'||typeof naFrame!=='function'||typeof atob!=='function')return;
  const {sin,cos,hypot,round,min,max,PI}=Math,turn=2*PI;
  const clamp=t=>max(0,min(1,t));
  const ease=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
  const mix=(a,b,t)=>a+(b-a)*t;
  const blend=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t)];
  const rgb=(r,g,b)=>(255<<24)|(b<<16)|(g<<8)|r;
  const ramp=s=>s.split(' ').map(str=>{const n=parseInt(str,16);return rgb(n>>16,n>>8&255,n&255)});
  const ice=ramp('0b172b 142845 1e3c60 2d527e 4776a4 699ac7 93bfdf bfdef1 e7f5ff ffffff');
  const silk=ramp('0d1226 141b36 212c4e 344167 485983 67749d 909ec2 b5c0de e0e4f6 ffffff');
  const glow=ramp('0b2441 154679 155b91 147cb6 169ed9 42c7f7 73e1ff adeefa ebffff ffffff');
  // Bevels stay within their material ramps, with light fixed on the facet.
  const facets=new Map();
  for(const pal of [ice,silk,glow])for(let i=0;i<pal.length;i++){
    const a=pal[max(0,i-1)],b=pal[min(9,i+1)],shades=[];
    for(let j=0;j<=8;j++){
      const shade=s=>mix(a>>s&255,b>>s&255,j/8);
      shades.push(rgb(shade(0),shade(8),shade(16)));
    }
    facets.set(pal[i],shades);
  }
  const p=atob(bank.palette),colors=new Uint32Array(256);
  for(let i=1;i*3+2<p.length;i++)colors[i]=rgb(p.charCodeAt(3*i),p.charCodeAt(3*i+1),p.charCodeAt(3*i+2));
  const layers=new Map(),frames=new Map(),motion=new WeakMap(),contacts=new WeakMap();
  // The anchors in the construction drawing use a 115/124 unit tall
  // figure. Scale the geometry, never resample the master's pixels.
  const scaleOf={A:-bank.frostAE[1]/115,B:-bank.frostBS[1]/124};
  const views=['E','SE','S','SW','W','NW','N','NE'],opposite={SW:'SE',W:'E',NW:'NE'};
  // Shoulder caps, split between the boots, projected stride and toe depth.
  const cuts={
    S:  {A:[-42,42],B:[-23,23],split:0,dx:0,dy:1},
    SE: {A:[-34,34],B:[-15,24],split:6,dx:.72,dy:.7},
    E:  {A:[-10,15],B:[-4,17],split:0,dx:1,dy:0},
    NE: {A:[-28,32],B:[-18,20],split:-11,dx:.72,dy:-.7},
    N:  {A:[-42,42],B:[-23,23],split:0,dx:0,dy:-1},
  };
  function parts(look,view){
    const id='frost'+look+view;
    if(layers.has(id))return layers.get(id);
    const [x,y,w,h,encoded]=bank[id],data=atob(encoded),out=[[],[],[]];
    for(let i=0;i<data.length;i++){
      const index=data.charCodeAt(i);
      if(!index)continue;
      const u=x+i%w,v=y+Math.floor(i/w),split=cuts[view].split*scaleOf.A;
      let layer=0;
      if(look==='A'){
        // Keep the centre point of the breastplate in front of both knees.
        const rim=min(14,max(0,16-Math.abs(u/scaleOf.A-(view==='E'?21:cuts[view].split))*.87));
        const cut=(-37+rim)*scaleOf.A;
        if(v>=cut){
          layer=view==='E'||u<split?1:2;
          if(view==='E')out[2].push(u+5,v-3,colors[index]);
        }
      }else if(v>=-28*scaleOf.B)layer=v<-14*scaleOf.B?1:2;
      out[layer].push(u,v,colors[index]);
    }
    const result=out.map(a=>Int32Array.from(a));
    layers.set(id,result);
    return result;
  }

  // Integer scanlines for cut ice and its one-pixel seams. The bank and
  // hand-painted additions share a binary alpha channel on every platform.
  function painter(width,height,ax,ay,k){
    const cv=mkCanvas(width,height),c=cv.getContext('2d'),img=c.createImageData(width,height);
    const pixels=new Uint32Array(img.data.buffer);
    function dot(x,y,col){
      x=round(x*k)+ax;y=round(y*k)+ay;
      if(x>=0&&x<width&&y>=0&&y<height)pixels[y*width+x]=col;
    }
    function line(a,b,col){
      const dx=b[0]-a[0],dy=b[1]-a[1],n=max(1,Math.ceil(k*max(Math.abs(dx),Math.abs(dy))));
      for(let i=0;i<=n;i++)dot(a[0]+dx*i/n,a[1]+dy*i/n,col);
    }
    // All facets are convex.
    function poly(col,...points){
      let top=Infinity,bottom=-Infinity;
      for(const pt of points){top=min(top,pt[1]);bottom=max(bottom,pt[1])}
      for(let rowY=max(-ay,Math.ceil(top*k));rowY<=min(height-ay-1,bottom*k);rowY++){
        const y=rowY/k;
        let lo=Infinity,hi=-Infinity;
        for(let i=0;i<points.length;i++){
          const a=points[i],b=points[(i+1)%points.length];
          if(a[1]===b[1]||y<min(a[1],b[1])||y>max(a[1],b[1]))continue;
          const x=a[0]+(b[0]-a[0])*(y-a[1])/(b[1]-a[1]);
          lo=min(lo,x);hi=max(hi,x);
        }
        if(lo<=hi){
          const row=(rowY+ay)*width+ax;
          const start=row+max(-ax,round(lo*k)),end=row+min(width-ax,round(hi*k)+1);
          const tones=facets.get(col);
          if(!tones||bottom-top<4){pixels.fill(col,start,end);continue}
          const level=round(6-4*(y-top)/(bottom-top));
          const span=end-start;
          for(let j=0;j<span;j++){
            const crystal=((rowY-round(top*k))*11+j*7)%17===1;
            pixels[start+j]=tones[level+(j<span*.24?1:j>span*.78?-1:0)+(crystal?1:0)];
          }
        }
      }
    }
    function layer(src,x,y,shade=false){
      x=round(x*k)+ax;y=round(y*k)+ay;
      for(let i=0;i<src.length;i+=3){
        const xx=x+src[i],yy=y+src[i+1],col=src[i+2];
        if(xx>=0&&xx<width&&yy>=0&&yy<height)
          pixels[yy*width+xx]=shade?rgb((col&255)*.59,(col>>8&255)*.64,(col>>16&255)*.72):col;
      }
    }
    function finish(flash,fade){
      if(flash||fade)for(let i=0;i<pixels.length;i++){
        const col=pixels[i];
        if(!col)continue;
        if(fade&&((Math.imul(i,1597334677)>>>16)/65536)<fade)pixels[i]=0;
        else if(flash)pixels[i]=rgb(mix(col&255,240,flash),mix(col>>8&255,252,flash),mix(col>>16&255,255,flash));
      }
      c.putImageData(img,0,0);
      return cv;
    }
    function breakApart(f){
      // Separate fragments land on a shallow mound. No intact parts can
      // descend under the ground, including the last turn of the blizzard.
      if(f<=3)return;
      const src=pixels.slice();pixels.fill(0);
      for(let y=0;y<height;y++)for(let x=0;x<width;x++){
        const col=src[y*width+x];if(!col)continue;
        const seed=((x+(y>>1))>>3)*7919+((y-(x>>2))>>3)*5737;
        const t=ease(3+seed%5,14+seed%4,f);
        const shift=sin(seed);
        const u=round(x+t*(shift*29-(x-ax)*.43));
        const floor=ay-2-Math.abs(seed%21)*(1-Math.abs(shift)*.65)-(7-(y%8));
        const v=round(min(ay+1,mix(y,floor,t)-sin(t*PI)*Math.abs(shift)*7));
        if(u>=0&&u<width&&v>=0&&v<height)pixels[v*width+u]=col;
      }
    }
    return {dot,line,poly,layer,finish,breakApart};
  }
  function axis(a,b){
    const dx=b[0]-a[0],dy=b[1]-a[1],len=hypot(dx,dy)||1;
    return (t,s=0)=>[a[0]+dx*t-dy*s/len,a[1]+dy*t+dx*s/len];
  }
  function shard(g,a,b,w,pal=glow){
    const f=axis(a,b),left=f(.24,w),right=f(.24,-w),mid=f(.34,w*.12);
    g.poly(pal[2],a,left,b,right);
    g.poly(pal[4],a,left,mid);g.poly(pal[7],right,mid,a);
    g.poly(pal[5],mid,right,b);g.poly(pal[8],mid,left,b);
    g.line(left,b,pal[9]);g.line(a,left,pal[3]);g.line(a,right,pal[1]);g.line(right,b,pal[2]);
    g.line(mid,b,pal[7]);
  }
  function plate(g,a,b,w,h,pal,dark=0){
    const f=axis(a,b),color=i=>pal[max(0,i-dark)];
    const L=f(.19,w),R=f(.18,-w),E=f(.84,h),F=f(.88,-h);
    const root=f(-.09),tip=f(1.09),hip=f(.34,w*.17),knee=f(.84,-h*.19);
    const bright=L[0]+.5*L[1]<R[0]+.5*R[1];
    g.poly(color(2),root,L,E,tip,F,R);
    g.poly(color(bright?7:4),root,L,hip);g.poly(color(bright?5:7),root,hip,R);
    g.poly(color(bright?5:3),L,hip,knee,E);g.poly(color(bright?3:5),hip,R,F,knee);
    g.poly(color(4),E,knee,tip);g.poly(color(2),knee,F,tip);
    g.poly(color(6),hip,blend(hip,bright?L:R,.53),blend(hip,knee,.6));
    g.line(root,L,color(8));g.line(root,R,color(7));g.line(hip,knee,color(6));
    g.line(L,E,color(bright?6:1));g.line(R,F,color(bright?1:6));
    g.line(E,tip,color(1));g.line(F,tip,color(1));
    g.line(L,hip,color(8));g.line(hip,R,color(7));
    if(w>5&&hypot(a[0]-b[0],a[1]-b[1])>9){
      const side=bright?1:-1;
      g.poly(color(6),f(.22,side*w*.91),f(.32,side*w*.44),f(.63,side*h*.81));
      g.line(f(.22,side*w*.91),f(.51,side*h*.82),color(7));
      g.line(f(.72,-side*h*.94),knee,color(3));
      g.line(f(.48,side*w*.43),f(.51,side*w*.38),color(8));
      g.dot(...f(.36,-side*w*.28),color(6));
    }
  }

  function lookOf(N){
    if(N.frostLook==='A'||N.frostLook==='B')return N.frostLook;
    const id=N.id??N.lair?.id??N.lair;
    return Number.isFinite(id)?(id&1?'B':'A'):(FROST_LOOK==='B'?'B':'A');
  }
  function heading(N,target){
    const old=motion.get(N);
    if(N.st==='die'&&old)return old.dir;
    let dx=old?N.x-old.x:0,dy=old?N.y-old.y:0;
    if(N.frostStorm){dx=N.frostStorm.x-N.x;dy=N.frostStorm.y-N.y;}else if(target&&(N.st==='atk'||/^(parry|p\d)/.test(N.fr)||!old)){
      dx=target.x-N.x;dy=target.y-N.y;
    }else if(hypot(dx,dy)<.001){
      if(N.st==='home'){dx=N.hx-N.x;dy=N.hy-N.y}
      if(N.st==='roam'){dx=N.wx-N.x;dy=N.wy-N.y}
    }
    const dir=hypot(dx,dy)>.001?views[(round(Math.atan2(dy,dx)*4/PI)+8)%8]:
      (old?.face===N.face?old?.dir:null)||(N.vf?'S':N.face<0?'SW':'SE');
    motion.set(N,{x:N.x,y:N.y,dir,face:N.face});
    return dir;
  }
  const names={ready:['g',0],step:['w',3],windup:['a',5],strike:['a',9],recover:['a',14],
    parry:['p',8],hurt:['h',4],stagger:['h',11],roar:['r',9]};
  const strides=new WeakMap();
  function stride(N,sub){
    if(!R.inFrame||Game.coop)return N.ph;
    const old=strides.get(N);
    if(!old||old.ph!==N.ph||old.time!==Game.time){
      const dt=old&&Game.time-old.time;
      const rate=dt>0&&dt<=SIM_DT+1e-8&&N.ph>old.ph?(N.ph-old.ph)/dt:0;
      strides.set(N,{ph:N.ph,time:Game.time,rate});
      return N.ph+sub*rate;
    }
    return N.ph+sub*old.rate;
  }
  function sample(fr,N){
    if((fr==='step'||fr==='ready')&&N?.st==='chase'&&Number.isFinite(N.ph))fr=naWalkFr(N.ph);
    if(names[fr])return names[fr];
    if(!/^[iwarvphd]\d+$/.test(fr))return ['i',0];
    const mode=fr[0],n=mode==='p'||mode==='h'?NA_HURT_N:NA_N;
    const loop='iwv'.includes(mode);
    let cycle;
    if(N){
      // Only the fraction accumulated by the world clock. On pause it
      // remains fixed. A mirror and previews keep the native frame.
      const sub=R.inFrame&&!Game.coop&&typeof acc==='number'&&acc>0&&acc<SIM_DT?acc:0;
      if(mode==='i')cycle=((Game.time+sub)*10+N.id)/NA_N;
      else if(mode==='w')cycle=stride(N,sub)/8;
      else if(mode==='v')cycle=(N.winT-sub)/1.2;
      else if(mode==='d')cycle=(N.dt+sub)/(.055*NA_N);
      else if(mode==='a')cycle=(N.atkT+sub)/NA_ATK_T;
      else cycle=(N.ovT+sub)/((N.ovP||.14)*(N.ov?.length||n));
    }
    const t=Number.isFinite(cycle)?Math.floor(cycle*20+1e-8):round(+fr.slice(1)*(loop?20/n:19/(n-1)));
    return [mode,loop?(t%20+20)%20:min(19,max(0,t))];
  }

  function pose(look,view,mode,frame,waiting){
    const B=look==='B',a=frame*turn/20,w=mode==='w',attack=mode==='a',guard=mode==='p',hurt=mode==='h',dead=mode==='d';
    const wind=attack?ease(0,5,frame)*(1-ease(5,9,frame)):0;
    const hit=attack?min(waiting?.87:1,ease(5,8,frame))*(1-ease(10,18,frame)):0;
    const parry=guard?ease(0,5,frame)*(1-ease(10,19,frame)):0;
    const lift=mode==='v'?(1-cos(a))/2:mode==='r'?sin(frame*PI/19):0;
    const recoil=hurt?ease(0,3,frame)*(1-ease(6,19,frame)):dead?ease(0,3,frame)*(1-ease(4,8,frame)):0;
    const breath=mode==='i'?sin(a):0,step=w?sin(a):0;
    const drift=B?(mode==='i'||w?sin(a+.8)*3:0):0;
    const collapse=dead?ease(3,14,frame):0;
    const {dx,dy}=cuts[view];
    const lunge=13*hit-6*wind-5*parry-9*recoil;
    const x=round(dx*lunge+drift+dy*step*3);
    const follow=attack?(frame===9?2:frame===10?1:0):0;
    const y=round((B?4:1.55)*breath+(w?2*cos(2*a):0)-lift*4+hit*6+follow+recoil*3+dy*lunge*.22-wind*2);
    return {x,y,B,a,dx,dy,mode,frame,step,parry,wind,hit,lift,recoil,breath,collapse};
  }

  function hand(g,wrist,forward,pose,side,far){
    const {B,hit,lift,a,mode}=pose;
    const dark=far?1:0;
    const palm=blend(wrist,forward,B?.58:.67),f=axis(wrist,palm);
    const pal=B?silk:ice;
    const open=B?.68+lift*.32+hit*.3+.12*sin(a):.18+lift*.5+(mode==='r'?.35:0);
    const bend=(B?1.8:2.8)+2*(1-open);
    const width=B?5.2:8.8;
    plate(g,wrist,palm,width*.78,width,pal,dark);
    // Four folded knuckles and a separate opposed thumb. Claws open on
    // the spectral hand, the guardian locks his gauntlet around the crystal.
    for(let i=0;i<4;i++){
      const n=(i-1.5)/1.5;
      const base=f(.78+.18*(1-n*n),n*width*.77);
      const joint=f(1.25+.19*(1-n*n),n*(width*.8+open*2.7));
      const tip=f(1.6+.44*open-.13*n*n,n*(width*.85+open*4.5)+side*bend);
      const axisFinger=axis(base,joint),r=B?1.3:2;
      g.poly(ice[2-dark],axisFinger(-.05,r),axisFinger(-.05,-r),axisFinger(1,-r),axisFinger(1,r));
      g.poly(ice[5-dark],axisFinger(0,r),axisFinger(0,-r),axisFinger(.84,-r*.54),axisFinger(.84,r));
      g.line(axisFinger(.17,r),axisFinger(.17,-r),ice[7-dark]);
      g.poly(ice[5-dark],axisFinger(.8,r),axisFinger(.8,-r),tip);
      g.line(axisFinger(.8,-r),tip,ice[8-dark]);
    }
    const base=f(.38,-side*width*.52),knuckle=f(.82,-side*(width+2.6)),tip=f(1.36,-side*width*.8);
    plate(g,base,knuckle,B?2:3,B?2:2.55,ice,dark);
    shard(g,knuckle,tip,B?1.7:2.4,ice);
    if(!B){
      shard(g,f(.26),f(1.03),2.6,glow);
      shard(g,f(.16,side*3),f(-.35,side*7.7),2.2,ice);
    }
    return palm;
  }
  function arm(g,pose,view,side,aim,far){
    const {B,a,dx,dy,mode,frame,x,y,step,parry,wind,hit,lift,recoil,breath,collapse}=pose;
    const lead=side===-1,pal=B?silk:ice;
    const upper=cuts[view][B?'B':'A'][lead?0:1];
    const shoulder=[x+upper,y+(B?-64:-61)+side*2*step];
    const swing=side*step;
    const sx=shoulder[0],sy=shoulder[1],out=1-.6*dx;
    let elbow=[sx+side*(B?15:16)*out+dx*(lead?-11:5)+swing*dx*6,
      sy+(B?9:14)-Math.abs(swing)*2+side*breath];
    let wrist=[sx+side*(B?32:17)*out+dx*(lead?(B?-10:-4):24)+dx*swing*14+side*breath*1.8,
      sy+(B?22:34)+dy*swing*4-Math.abs(swing)*5+(B?4:2)*sin(a+side*.86)];
    let dir=[side*(B?8:-3)*out+dx*(B?12:8),B?10:12];
    function move(E,W,D,u){
      if(u<=0)return;
      elbow=blend(elbow,E,u);wrist=blend(wrist,W,u);dir=blend(dir,D,u);
    }
    if(mode==='g'||mode==='a'||mode==='p'){
      move([sx+side*13*out,sy+19],[sx+dx*19-side*5*out,sy+19],[dx*13-side*9,-6],.68);
    }
    move([sx-side*7*out+dx*13,sy+19],[sx-side*25*out+dx*21,sy+(lead?5:12)],
      [dx*7-side*6,-12],parry);
    move([sx+side*18*out,sy-10],[sx+side*21*out+dx*6,sy-31],[side*4,-15],lift);
    move([sx+side*18*out-dx*8,sy+5],[sx+side*24*out-dx*12,sy+19],[side*7,12],recoil);
    move([sx+side*13,sy+21],[sx+side*17,sy+37],[side*6,7],collapse);
    if(lead){
      move([sx-21,sy-10],[sx-23,sy-31],[-6,-14],wind);
      if(hit){
        const vx=aim[0]-sx,vy=aim[1]-sy,l=hypot(vx,vy)||1;
        const reach=min(l*.59,B?40:45),nx=vx/l,ny=vy/l;
        const W=[sx+nx*reach,sy+ny*reach],bend=5+11*(1-reach/48);
        move([sx+nx*reach*.46-ny*bend,sy+ny*reach*.46+nx*bend],W,[nx*14,ny*14],hit);
      }
    }else{
      move([sx+side*13,sy+9],[sx+dx*24,sy+12],[dx*10+5,-9],wind);
      move([sx+15-21*dx,sy+12],[sx+23-35*dx,sy+27],[side*7,11],hit);
    }
    if(mode==='p'||mode==='h'||mode==='r'){
      const turn=mode==='h'?recoil:mode==='r'?lift:parry;
      elbow[0]+=side*sin(a)*4*turn;
      wrist[1]+=side*sin(a+.33)*6*turn;
      wrist[0]+=cos(a)*3*turn;
      dir[0]+=sin(a)*5*turn;
    }
    // Both projected links shorten with perspective. The shoulder stays
    // attached and the wrist never stretches past the two links on guard.
    const length=B?22:25;
    const reach=hypot(wrist[0]-sx,wrist[1]-sy);
    if(reach>2*length)wrist=blend(shoulder,wrist,2*length/reach);
    const middle=blend(shoulder,wrist,.5);
    const outer=max(hypot(elbow[0]-sx,elbow[1]-sy),hypot(elbow[0]-wrist[0],elbow[1]-wrist[1]));
    if(outer>length){
      const half=min(length,reach*.5);
      elbow=blend(middle,elbow,(length-half)/(outer-half));
    }
    const dark=far?1:0;
    plate(g,shoulder,elbow,B?7:11,B?5:8,pal,dark);
    const sleeve=axis(elbow,wrist);
    if(B){
      plate(g,elbow,wrist,5.7,8,silk,dark);
      const rim=sleeve(.84);
      plate(g,sleeve(.69),rim,8.5,9,silk,dark);
      for(const s of [-1,1])shard(g,sleeve(.6,s*5),sleeve(1.28,s*10),2.6,silk);
      shard(g,sleeve(.65),sleeve(1.04),2.1,glow);
    }else{
      plate(g,elbow,wrist,12,8.5,ice,dark);
      shard(g,sleeve(.55,side*5),sleeve(-.27,side*13),4.8,ice);
      shard(g,sleeve(.28,side*4),sleeve(-.42,side*6),3.7,glow);
      plate(g,sleeve(.7),wrist,8.7,8,ice,dark);
    }
    const forward=[wrist[0]+dir[0],wrist[1]+dir[1]];
    const palm=hand(g,wrist,forward,pose,side,far);
    if(lead&&mode==='a'&&frame>0&&frame<18){
      const ext=max(wind,hit);
      const tip=blend([palm[0]+dir[0]*2*ext,palm[1]+dir[1]*2*ext],aim,hit);
      const blade=axis(palm,tip);
      for(const s of [-1,1])shard(g,blade(.03,s*2),blade(.51,s*10*ext),3.2*ext,ice);
      shard(g,palm,tip,(B?5:7)*ext,glow);
      if(hit===1&&frame>=8&&frame<=10){
        for(let i=0;i<7;i++){
          const a=i*turn/7+.22,d=(frame-7)*3;
          shard(g,[aim[0]+d*cos(a),aim[1]+d*sin(a)],[aim[0]+(d+7)*cos(a),aim[1]+(d+7)*sin(a)],1.55);
        }
      }
    }
  }

  function body(g,P,look,view,aim){
    const {B,a,dx,dy,x,y,mode,frame,step,hit,wind,lift,recoil,collapse}=P;
    const [main,left,right]=parts(look,view);
    const dead=mode==='d',back=view==='NE'||view==='N';
    const w=mode==='w',rest=mode==='i';
    if(frame<17||!dead){
      if(!B){
        const feet=[left,right];
        for(const i of [1,0]){
          const s=i?1:-1,stride=s*step,up=w?max(0,s*cos(a)):0;
          const tx=round(dx*stride*13+hit*dx*(i?6:-3)),ty=round((dy*stride*4-up*8)-lift*2);
          const joint=(view==='E'?0:cuts[view].split+s*20);
          plate(g,[joint+x,-44+y],[joint+tx,-23+ty],13,12,ice,2);
          g.layer(feet[i],tx,ty,view==='E'&&i===1);
        }
      }else{
        const flow=rest||w?sin(a-1.6)*5:0;
        g.layer(right,x+flow,min(y,0));g.layer(left,x+flow*.47,y);
        for(let i=0;i<5;i++){
          const t=i*.4*PI+a;
          const u=round(cos(t)*19+x*.4),v=round(-5+sin(t)*3);
          g.line([u,v],[u+2,v-1],ice[i%2?7:5]);
        }
      }
      // A sweep nearer the camera covers the chest. The opposite arm passes
      // behind the breastplate, including its whole blade on a north strike.
      if(view!=='S'&&view!=='N')arm(g,P,view,1,aim,true);
      if(back&&(mode==='a'||view==='N'))arm(g,P,view,-1,aim,true);
      if(view==='N')arm(g,P,view,1,aim,false);
      g.layer(main,x,y);
      if(view==='S')arm(g,P,view,1,aim,false);
      if(view!=='N'&&(!back||mode!=='a'))arm(g,P,view,-1,aim,false);
      if(!back&&rest){
        const center=B?({S:[0,-72],SE:[22,-72],E:[26,-72]})[view]:({S:[0,-53],SE:[20,-54],E:[34,-55]})[view];
        const u=x+center[0],v=y+center[1];
        const q=frame<6?min(frame,6-frame):0;
        if(q){g.line([u-q,v],[u+q,v],glow[7]);g.line([u,v-q-1],[u,v+q+1],glow[8]);g.dot(u,v,glow[9])}
      }
    }
    if(dead&&frame>2){
      g.breakApart(frame);
      const t=ease(2,17,frame);
      for(let i=0;i<33;i++){
        const d=sin(i*17.53),h=6+(i*19%14),u=d*(18+36*t),v=-4-(1-t)*(15+((i*37)%77))-t*(1-Math.abs(d))*12;
        shard(g,[u,v],[u+cos(i*4.7)*h,v-h*(1-.39*t)],3+i%4,i%4?ice:glow);
      }
    }
  }

  let area=0,active;
  function frame(look,dir,mode='i',index=0,aim=null,mirror=!!opposite[dir],waiting=false){
    const view=opposite[dir]||dir;
    const key=[look,dir,mode,index,mirror,aim,waiting].join('|');
    const found=frames.get(key);
    if(found){frames.delete(key);frames.set(key,found);return found}
    const P=pose(look,view,mode,index,waiting);
    const k=scaleOf[look];
    const tip=aim||[round(P.dx*96*k),round((-37+P.dy*46)*k)];
    const {ax,ay,w,h}=NA_SPEC.frost;
    const left=max(ax*2,22-tip[0]),right=max((w-ax)*2,22+tip[0]);
    const top=max(ay*2,22-tip[1]),bottom=max((h-ay)*2,22+tip[1]);
    const g=painter(left+right,top+bottom,left,top,k);
    body(g,P,look,view,[tip[0]/k,tip[1]/k]);
    let cv=g.finish(P.recoil*.36,mode==='d'?ease(10,20,index)*.71:0);
    if(mirror){
      const out=mkCanvas(cv.width,cv.height),c=out.getContext('2d');
      c.translate(out.width,0);c.scale(-1,1);c.drawImage(cv,0,0);cv=out;
    }
    cv.frost={look,view:dir,mode,frame:index,aim};
    const result={cv,w:cv.width/2,h:cv.height/2,ax:(mirror?right:left)/2,ay:top/2,hi:true,frost:cv.frost};
    frames.set(key,result);area+=cv.width*cv.height;
    while(area>8e6&&frames.size>1){
      const [old,entry]=frames.entries().next().value;
      frames.delete(old);area-=entry.cv.width*entry.cv.height;
    }
    return result;
  }

  const oldFrame=naFrame,oldDraw=neuDraw;
  naFrame=function(kind,fr='i0'){
    if(kind!=='frost'&&kind!=='frostA'&&kind!=='frostB')return oldFrame(kind,fr);
    const N=active?.actor,dir=active?.dir||'SE';
    const look=kind==='frost'?(N?lookOf(N):FROST_LOOK==='B'?'B':'A'):kind.slice(-1);
    const [mode,index]=sample(fr,N);
    const mirror=N&&Boolean(opposite[dir])!==(N.face<0)&&dir!=='N'&&dir!=='S';
    // At 120 Hz the visual approach can reach phase 8 before the simulation
    // has attempted damage. Never show an early contact burst over a target.
    const waiting=mode==='a'&&N?.st==='atk'&&!!N.tg&&!N.hit;
    return frame(look,dir,mode,index,mode==='a'?active?.aim:null,!!mirror,waiting);
  };
  neuDraw=function(c,N){
    if(N.k!=='frost')return oldDraw(c,N);
    const target=N.tg&&neuUnit(N.tg);
    if(N.st!=='atk'||!N.hit)contacts.delete(N);
    let contact=contacts.get(N);
    const dir=contact?.dir||heading(N,target);
    if(!contact&&target&&N.st==='atk'){
      const scale=typeof n2Sz==='function'?n2Sz(N):1;
      const sign=opposite[dir]||(dir==='N'||dir==='S')&&N.face<0?-1:1;
      const x=round((target.x*TILE-round(N.x*TILE))*2*sign/scale);
      const y=round((target.y*TILE-12-round(N.y*TILE+6))*2/scale);
      // Bound the sprite even if the target has escaped before the impact.
      if(hypot(x,y+36)<=(NSPEC.frost.rng+.8)*TILE*2+2){
        contact={dir,aim:[x,y]};
        if(N.hit)contacts.set(N,contact);
      }
    }
    const previous=active;
    active={actor:N,dir,aim:contact?.aim};
    try{return oldDraw(c,N)}finally{active=previous}
  };
  globalThis.FantasyFrostRig={frame,lookOf};
})();
