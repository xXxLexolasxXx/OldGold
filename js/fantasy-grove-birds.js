/* Birds of the grove. Every coordinate in the painters is a half-world-pixel
 * relative to the original sole (or, in flight, the centre of lift).
 * Native AI, game clocks, grab contacts and flock offsets remain external. */
'use strict';
(() => {
  if (typeof window==='undefined' || window.FantasyGroveBirds || typeof mkCanvas!=='function') return;
  const {sin,cos,PI,round,floor,min,max,abs,hypot}=Math, tau=2*PI;
  const names=['S','SE','E','NE','N','NW','W','SW'], memory=new WeakMap();
  const loop=t=>floor(((t||0)-floor(t||0))*20), once=t=>min(19,max(0,floor(t*20)||0));
  const canonical=d=>d>4?8-d:d;
  function heading(o,face=1,view='E',target=null) {
    const d=names.indexOf(view);
    const start=d<0||d===2?(face<0?6:2):d;
    if(!o)return start;
    const prev=memory.get(o);
    let dx=prev?o.x-prev.x:0,dy=prev?o.y-prev.y:0;
    if(!(hypot(dx,dy)>.0001)&&target){
      dx=target[0]-o.x; dy=target[1]-o.y;
    }
    let dir=prev?.dir??start;
    if(hypot(dx,dy)>.0001)dir=(round(Math.atan2(dx,dy)*4/PI)+8)%8;
    else if(prev&&prev.face!==face&&dir!==0&&dir!==4)dir=face<0?8-canonical(dir):canonical(dir);
    if(!prev||prev.x!==o.x||prev.y!==o.y||prev.dir!==dir||prev.face!==face)
      memory.set(o,{x:o.x,y:o.y,dir,face});
    return dir;
  }

  // Warm edges of the lit feathers, cold plum and blue on the underside.
  const ramp=s=>s.split(' ').map(v=>parseInt(v,16));
  const pearl=ramp('372333 625064 958498 bfb5b8 e9decf fff3d8 fffff3');
  const slate=ramp('101225 202544 394463 52678b 889ab6 b8cadd eff8f5');
  const ink=ramp('100c1b 17172d 272843 374267 536490 879bc0 c9dedc');
  const ochre=ramp('2c1822 4e2725 78402f a6572a cb8142 ecb56a ffd890');
  const umber=ramp('261727 45252b 653938 916051 ba8660 eab985 ffdda1');
  const cream=ramp('3e2124 734034 9e6450 c4916d e3b986 ffdda5 fff5d4');
  const blue=ramp('141222 202344 263d81 2c5dad 488de2 93c6f5 e5f8ff');
  const pine=ramp('111725 102432 074245 106359 219269 77c875 d7ec9d');
  const red=ramp('350f23 6c1923 9f1d29 d62e27 ef4833 ff8860 ffc07a');
  const gold=ramp('421820 813121 af491b e3761c f8a92a ffd54b fff39d');
  const skin=ramp('3c1922 753034 a14f43 cd7052 f39b67 ffc191 ffe2b7');
  const water=ramp('243349 37516a 50778c 81aab7 9acabf d0e3ce fffce2');
  const shade=(p,n)=>p[max(0,min(6,round(n)))];

  // Integer raster, no vector antialiasing. Rows of quills taper towards
  // their tips. The outline only follows the completed visible silhouette.
  function grid(w,h,ax,ay,mirror) {
    const cv=mkCanvas(w,h), c=cv.getContext('2d'), im=c.createImageData(w,h);
    const buf=new Uint32Array(w*h);
    function dot(x,y,col) {
      x=round(x)+ax; y=round(y)+ay;
      if(x>=0&&y>=0&&x<w&&y<h)buf[y*w+x]=col;
    }
    function oval(x,y,rx,ry,p,bias=0,tilt=0) {
      for(let xx=Math.ceil(x-rx);xx<=x+rx;xx++){
        const u=(xx-x)/rx,cy=y+tilt*u,r=ry*Math.sqrt(max(0,1-u*u));
        for(let yy=Math.ceil(cy-r);yy<=cy+r;yy++){
          const v=(yy-cy)/ry,z=1-u*u-v*v;
          dot(xx,yy,typeof p==='number'?p:shade(p,3.55+bias-1.05*u-2.1*v+.95*z-(z<.14?.9:0)));
        }
      }
    }
    function stroke(x,y,tx,ty,r,tip,p,bias=0) {
      const dx=tx-x,dy=ty-y,l=max(.01,hypot(dx,dy));
      const n=max(1,Math.ceil(l*1.4));
      for(let k=0;k<=n;k++){
        const t=k/n,rad=r+(tip-r)*t;
        if(rad<.7)dot(x+t*dx,y+t*dy,typeof p==='number'?p:shade(p,3+bias));
        else oval(x+t*dx,y+t*dy,rad,rad,p,bias);
      }
    }
    function line(x,y,tx,ty,col) {stroke(x,y,tx,ty,0,0,col);}
    function quill(x,y,tx,ty,r,p,b=0) {
      stroke(x,y+.75,tx,ty+.6,r,.45,shade(p,1+b));
      stroke(x,y,tx,ty,r-.1,.4,p,b);
      line(x-.2,y-r*.5,x+(tx-x)*.74,y+(ty-y)*.74-.35,shade(p,5+b));
    }
    function finish() {
      const data=im.data;
      for(let y=0;y<h;y++)for(let x=0;x<w;x++){
        const id=y*w+x,n=buf[id];
        const border=!n&&(buf[id-w]||buf[id+w]||(x&&buf[id-1])||(x<w-1&&buf[id+1]));
        if(!n&&!border)continue;
        const col=n||(buf[id-w]?0x281821:0x40252a);
        const j=(y*w+(mirror?w-1-x:x))*4;
        data[j]=(col>>16)&255; data[j+1]=(col>>8)&255; data[j+2]=col&255; data[j+3]=255;
      }
      c.putImageData(im,0,0);
      cv.fine=2; cv.ax=mirror?w-ax:ax;cv.ay=ay;
      return cv;
    }
    return {cv,c,dot,line,oval,stroke,quill,finish};
  }

  // Ground proportions by projection. S, SE, E, NE and N have independent
  // breast, nape and back widths, head offsets, tail angles and wing layers.
  //                       radius by view      y   ry  head X         head Y  r   tail  leg step
  const anatomy={
    chicken:[[7,8,9,8,7],    -12,6, [0,5,7,5,0],    -18, 3.8, 12, 3,  3, pearl,pearl,pearl,gold],
    duck:   [[7,9,11,10,7],  -11,6, [0,6,9,6,0],    -21, 4.5, 15, 3,  3, cream,umber,pine,gold],
    goose:  [[8,12,14,12,9], -17,8, [0,10,14,9,0],  -35, 3.4, 17, 4,  4, pearl,pearl,pearl,gold],
    pheasant:[[6,8,10,8,6],  -11,5, [0,6,9,6,0],    -17, 3.6, 21, 3,  4, ochre,umber,pine,umber],
    crow:   [[6,8,10,9,6],   -11,6, [0,5,8,5,0],    -19, 4.3, 16, 3,  4, ink,ink,ink,umber],
    bird:   [[4,5,5.75,5,4],  -6.45,4.35, [0,3,4,3,0],     -9, 2.7,  8, 2,  2, ochre,umber,umber,umber],
    birdW:  [[4,5,5.75,5,4],  -6.45,4.35, [0,3,4,3,0],     -9, 2.7,  8, 2,  2, red,slate,ink,ink],
    stork:  [[7,10,12,10,7], -20,6, [0,4,6,4,0],    -34, 3.3, 14, 3,  5, pearl,ink,pearl,red],
    heron:  [[7,9,10,9,7],   -21,7, [0,2,3,2,0],    -34, 3.3, 13, 3,  5, pearl,slate,pearl,gold],
    gull:   [[5,7,8,7,5],    -10,5, [0,5,7,5,0],    -17, 3.1, 13, 2,  3, pearl,slate,pearl,gold],
    corm:   [[6,8,9,8,6],    -11,6, [0,4,6,4,0],    -23, 3.2, 16, 3,  3, ink,ink,ink,ink],
    pecker: [[4,5,5,5,4],    -10,6, [0,2,3,2,0],    -17, 3.5,  9, 2,  2, pearl,ink,ink,ink]
  };
  // Native soles and flight centre. Reserve transparent space for the outstretched foot and wind-up.
  const sizes={chicken:[32,30,16,26],henbuff:[56,60,28,56],duck:[44,40,22,34],
    goose:[52,48,24,42],owl:[32,40,16,38],bird:[28,28,14,24],birdW:[28,28,14,24],
    stork:[60,50,27,45],heron:[64,50,26,45],pecker:[36,36,18,26],pheasant:[54,40,27,36]};
  const longBills={duck:9,goose:8,pheasant:6,stork:13,heron:12,corm:8,gull:7,crow:9,pecker:8};
  function head(g,k,v,x,y,r,p,nod=0,mad=false) {
    const {dot,oval,line,stroke,quill}=g;
    const back=v===4,hen=k==='chicken',owl=k==='owl',tiny=k==='bird'||k==='birdW';
    if(owl)return owlHead(g,v,x,y,r,nod,mad);
    const beak=longBills[k]||(tiny?4:hen?5:6);
    const dx=[0,.68,1,.62,0][v]*(1-.62*nod);
    const dy=[1,.5,.13,-.42,-.8][v]*(1-nod)+nod;
    const tx=x+beak*dx,ty=y+(v===0?r+1:beak*dy);
    const bill=k==='stork'?red:k==='birdW'||k==='pecker'?ink:k==='crow'?cream:gold;
    const beakWide=k==='duck'||k==='goose';
    if(!back&&v===3)stroke(x,y,tx,ty,1.8,.4,bill);
    if(k==='heron')quill(x-1,y-1,x-9,y-.5,1.5,ink);
    oval(x,y,r,r*.94,p);
    if(k==='pecker'||k==='gull'||k==='heron'||k==='stork')oval(x,y+.4,r*.86,r*.72,pearl);
    if(k==='corm')oval(x+dx,y+1.5,2.4,1.5,cream);
    if(hen||k==='pecker') {
      for(let i=0;i<3;i++)oval(x-2+i*1.7,y-r+.4-(i===1?.9:0),1.25,1.35,red);
      if(hen&&!back)oval(x+1.4*dx,y+r,1.1,1.6,red);
    }
    if(k==='heron'||k==='pecker')line(x-r,y-1,x+1,y-1,ink[1]);
    if(k==='duck'||k==='pheasant')line(x-1,y-r*.65,x+1,y-r*.65,pine[5]);
    if(!back&&v!==3) {
      if(v===0){
        oval(x,y+r*.65,beakWide?2.7:1.55,1.3,bill);
        dot(x,y+r+.5,bill[2]);
      }else{
        const rx=x+r*.55*dx,ry=y+1;
        if(mad)stroke(rx,ry+1,tx-1,ty+2,1.3,.5,gold,-1);
        stroke(rx,ry,tx,ty,beakWide?1.75:1.25,beakWide?.85:.35,bill);
        line(rx+.3,ry-.6,tx-.75,ty-.55,bill[5]);
        dot(tx,ty,bill[1]);
      }
    }
    if(v<=2)for(const side of (v===2?[1]:[-1,1])){
      const ex=x+(v===2?.2*r:(v===1?.33*r:0)+side*r*.59);
      const ey=y-.65+.65*nod;
      if(k==='pheasant')oval(ex,ey+.25,1.75,1.5,red);
      if(k==='duck'||k==='crow'||k==='corm')oval(ex,ey,1.25,1.25,k==='crow'?slate[4]:gold[4]);
      if(!tiny)oval(ex,ey,1.1,1.12,ink[0]);
      dot(ex,ey,0x100c18);
      if(!tiny)dot(ex-.8,ey-.85,0xfff8d4);
      if(mad)line(ex-1.6,ey-2,ex+1,ey-1,umber[0]);
    }
    if(v===3||v===4) {
      line(x-r*.58,y+1,x,y+r*.65,p[2]);
      line(x,y+r*.65,x+r*.55,y+1,p[3]);
    }
    g.cv.bill=[round(tx),round(ty)];
  }
  function folded(g,k,v,x,y,rx,ry,p,shift) {
    const {oval,quill,line,dot}=g,profile=v===2;
    const wide=v===0||v===4;
    for(const s of (wide?[-1,1]:[-1])) {
      const shoulder=x+(wide?s*rx*.75:v===1?-rx*.22:v===3?rx*.2:rx*.2);
      const sy=y-ry*.33+shift;
      const ex=x+(wide?s*rx*.67:-rx*.94),ey=y+(wide?(v===4?ry*.74:ry*.49):ry*.19);
      const width=wide?rx*.31:rx*.54;
      oval(shoulder,sy,width,ry*.59,p,-.3,wide?0:-.6);
      for(let n=0;n<3;n++) {
        const a=n/2, q=(k==='duck'&&n===0)?blue:(k==='gull'&&n===0)?ink:p;
        quill(shoulder,sy+ry*(.68-a*.57),ex+(wide?-s*a:a*2),ey-a*ry*.61,ry*.29,q,-.65+a*1.3);
      }
      for(let i=0;i<(wide?2:3);i++){
        const tx=shoulder+(ex-shoulder)*(.18+.21*i),ty=sy+ry*.22*(i%2)-.5;
        line(tx-1,ty,tx,ty+1,p[2]);dot(tx,ty,p[5]);dot(tx+1,ty-.5,p[4]);
      }
      if(k==='pecker')for(let i=0;i<3;i++)line(ex+i*.8,ey-i*2,ex+i*.8+1,ey-i*2,pearl[5]);
      if(k==='pheasant'||k==='crow')for(let i=0;i<3;i++)dot(shoulder-i*2,sy-1.5+i%2,p[6]);
      if(k==='duck'&&profile)line(ex+1,ey-1,ex+6,ey,pearl[5]);
    }
  }
  function buffFoot(g,pose,side,v) {
    // The leg bones follow the native thighs, knees and kick angles.
    const {L,a,b,ka2,kb2}=pose,far=side<0;
    const A=far?ka2:a, B=A-(far?kb2:b),len=L*1.04,s=[0,.73,1,.73,0][v];
    const x=side*3,y=-4.8-L*2,kx=x+sin(A)*len*s,ky=y+cos(A)*len;
    const fx=kx+sin(B)*len*s,fy=far?-2:min(-2,ky+cos(B)*len+1.6);
    const q=.55+.45*L/9;
    g.stroke(x,y,kx,ky,3.8*q,2.4*q,skin,far?-1:0);
    g.stroke(kx,ky,fx,fy,2.3*q,1.3*q,skin,far?-1:0);
    g.oval(kx+(fx-kx)*.36-.4,ky+(fy-ky)*.36,2.7*q,2.35*q,skin,far?-1:0);
    g.line(kx-1,ky-1,kx+1,ky-.4,skin[2]);
    g.stroke(fx-.5,fy,fx+3*cos(B),fy-2.5*sin(B),1.6,1.2,skin);
    if(!far)g.line(x-.7,y+1,kx-.5,ky-2,skin[5]);
  }
  function foot(g,x,y,side,step,v,long,colour,walk) {
    const far=side<0, b=far?-1.35:0;
    const lift=walk?max(0,sin(step)*(long?4:2)):0;
    const stride=walk?cos(step):0;
    const fx=x+[0,.75,1,.75,0][v]*stride*(long?4:2.6);
    const fy=-lift+(far&&v!==0&&v!==4?-1:0)-1;
    const knee=x-(long?2:.5)+stride,ky=(y+fy)*.46;
    g.stroke(x,y,knee,ky,long?1.26:1,1,colour,b);
    g.stroke(knee,ky,fx,fy,.85,.68,colour,b);
    g.line(knee,ky,fx,fy,shade(colour,4+b));
    if(long)g.dot(knee-1,ky,colour[1]);
    g.line(fx-1,fy,fx+2,fy,shade(colour,3+b));
    g.line(fx,fy,fx+1,fy,shade(colour,5+b));
  }
  function ground(g,k,v,state,t,load) {
    const buff=k==='henbuff', pose=buff?henBuffPose(load):null;
    if(buff)k='chicken';
    const [radii,base,ry,heads,top,r,tail,spread,,body,wing,crown,legs]=anatomy[k];
    const rx=radii[v],back=v>2,profile=v===2,tiny=k==='bird'||k==='birdW';
    const wader=k==='stork'||k==='heron',chick=k==='chicken';
    const {dot,oval,line,stroke,quill}=g;
    const swim=state==='swim'||state==='float', nest=state==='nest', attack=state==='attack';
    const walk=state==='walk'||attack,react=state==='react',strike=state==='strike';
    const down=attack?1:state==='peck'?.6+.4*sin(t):strike?sin(t*.5):state==='drum'?.5+.5*cos(t):
      state==='idle'&&(tiny||k==='pheasant')?max(0,sin(t*(tiny?2:1)))**4*.87:0;
    const turn=[0,.7,1,.67,0][v],breath=sin(t),step=cos(t);
    const offset=buff?-2*pose.L+1.2:swim?(k==='goose'?11:k==='corm'?6:4):nest?12:0;
    const x=chick||k==='duck'?-turn:0, y=base+offset+(walk?-1.45*abs(step):breath*.45);
    let hx=heads[v]+(walk?step*.7:.35*step)*turn;
    let hy=top+offset+breath*(tiny?1.12:.74)+(walk?sin(2*t)*.75:0)+(v===0?1:0);
    if(attack){hx=17*turn;hy=-21+1.5*breath}
    else if(strike){hx+=turn*down*13;hy+=down*24}
    else if(k==='pecker'){hx+=turn*2.7*down;hy+=down*1.7}
    else if(down){hx+=turn*down*(tiny?1.1:chick?2.75:3.4);hy+=down*(tiny?4.7:11)}
    if(k==='stork'&&state==='wade'){hx+=turn*2.5*breath;hy+=3+3*step}
    if(k==='heron'&&state==='gulp'){hy-=1.5*step;hx+=turn*breath*1.6}
    if(swim) {
      const w=rx+4;
      for(let s of [-1,1]) {
        line(s*w,-4,s*(w+2+breath),-2,water[4]);
        line(s*(w+2+breath),-2,s*(w-1),0,water[5]);
        line(s*(w-2),-1,s*(w-4),0,water[3]);
      }
    }else if(!nest&&k!=='pecker'){
      if(buff)buffFoot(g,pose,-1,v);
      else for(const s of [-1,1])foot(g,s*spread,y+ry*.35,s,s>0?t:t+PI,v,wader,legs,walk);
    }
    function fan() {
      const up=chick?-6:k==='pecker'?9:k==='crow'?5:k==='pheasant'?-2:k==='gull'?2:-3;
      for(let i=0;i<3;i++){
        const end=-tail*turn+(profile?i*.85:(i-1)*3);
        const ty=y+up+(back?ry*.71:v===0?-ry*.35:0)-i*.95+sin(t-.45)*(tiny?.97:.55);
        const p=k==='gull'?ink:wing;
        quill(x-rx*turn*.54,y-1,end,ty,max(1.05,ry*.37),p,-1+i*.7);
        if(k==='pheasant'&&i===2)for(let j=0;j<4;j++)dot(end+2*j*turn,ty+j*.5,umber[0]);
      }
    }
    function neck() {
      const nx=x+rx*.56*turn,ny=y-1;
      const n=k==='duck'?umber:k==='pheasant'?pine:k==='pecker'?pearl:body;
      if(wader||k==='goose'||k==='corm'){
        const cx=hx+(k==='heron'||k==='corm'?-3.2:1.55)*turn,cy=hy+(y-hy)*.44;
        stroke(nx,ny,cx,cy,3.9,2.5,n);
        stroke(cx,cy,hx,hy,2.5,2.25,n);
        line(nx-1,ny,cx-1,cy,n[5]);line(cx-1,cy,hx-1,hy,n[5]);
        if(k==='heron')for(let j=0;j<3;j++)dot(nx-1+j,ny-j*2,ink[2]);
      }else stroke(nx,ny,hx,hy,r+.5,r*.84,n);
      if(k==='duck'||k==='pheasant'){
        const cx=hx*.72+nx*.28,cy=hy*.56+ny*.44;
        oval(cx,cy,r*.86,1.5,pearl);
        line(cx-r*.6,cy,cx+r*.62,cy,pearl[5]);
      }
      head(g,k,v,hx,hy,r,crown,attack||k==='pecker'?0:down,attack||pose?.kick);
    }
    if(!back)fan();
    if(back)neck();
    if(attack||react)openWing(g,k,v,-1,x,y,attack?18:tiny?7:13,-.94+.27*step,wing);
    oval(x,y,rx,ry,back?wing:body,0,-turn*.65);
    if(k==='duck'&&!back)oval(x+turn*rx*.59,y-.7,4.4,4.6,ochre,-.7);
    if(k==='pecker')oval(x,y+ry*.48,rx*.74,ry*.4,red);
    for(let i=0;i<(tiny?2:5);i++){
      const tx=x+(i%3-1)*rx*.39,ty=y+(i<3?.12:.49)*ry;
      const p=back?wing:body;
      dot(tx,ty,p[3]);dot(tx+.8,ty-.7,p[5]);if(!tiny)dot(tx+.6,ty+.6,p[2]);
    }
    if(!back)neck();
    if(attack||react)openWing(g,k,v,1,x,y,attack?18:tiny?7:13,-.94+.27*step,wing);
    else folded(g,k,v,x,y,rx,ry,wing,sin(t-.8)*.62);
    if(back)fan();
    if(buff)buffFoot(g,pose,1,v);
    if(k==='pecker') {
      line(1,-8,5,-6,cream[2]);line(3,-7,5,-8,cream[5]);
    }
    if(swim) {
      line(-rx*.72,0,rx*.71,0,water[3]);line(-rx*.47,0,rx*.37,0,water[5]);
      line(-rx+breath,-1,-rx*.52+breath,-1,water[5]);
    }
    if(k==='duck'&&load){
      const flags=petFlags(load);
      if(flags.tame||flags.cargo)g.cv.gear=[hx*.72,hy+4,back?2:-4,y-4];
    }
  }

  function openWing(g,k,v,s,x,y,span,flap,p) {
    const {quill,oval,stroke}=g;
    const across=[1,.72,k==='goose'?.36:.23,-.72,-1][v]*s;
    const depth=[0,.6,1,.6,0][v]*s,bias=depth<0?-1:.15;
    const sweep=[0,.19,k==='goose'?.17:.41,.19,0][v];
    const root=x+across*2, base=y-2+depth*1.7;
    const tip=x+span*(across*(1-abs(flap)*.22)-sweep);
    const edge=y+span*(flap*.66+depth*.22)-2;
    const elbow=x+span*(across*.5-sweep*.08),ey=base+span*(flap*.41-.13+depth*.05);
    const w=max(1.3,span*.137);
    stroke(root,base,elbow,ey,w*1.16,w,p,bias);
    stroke(elbow,ey,tip,edge,w,.3,p,bias);
    for(let i=0;i<6;i++) {
      const q=i/5, kx=root+(elbow-root)*(.46+.54*q),ky=base+(ey-base)*(.46+.54*q);
      const tx=tip+(elbow-tip)*(1-q)*.95-(1-q)*span*sweep*.85;
      const ty=edge+(ey-edge)*(1-q)*.9+span*(.32-.28*q);
      quill(kx,ky,tx,ty,max(.9,w*.75),p,bias-(i%2?.15:.85));
    }
    quill(root,base,elbow,ey,w*.9,p,bias+.45);
    quill(elbow,ey,tip,edge,w*.75,p,bias+.65);
    for(let i=0;i<4;i++) {
      const q=(i+1)/5;
      oval(root+(elbow-root)*q,base+(ey-base)*q+w*.56,max(.8,w*.33),.7,shade(p,5+bias));
    }
  }
  function owlHead(g,v,x,y,r,look,blink) {
    const {dot,oval,line,quill}=g;
    const profile=v===2;
    oval(x,y,r,r*.86,umber);
    for(let s of [-1,1]){
      quill(x+s*r*.47,y-r*.44,x+s*r*.93,y-r*1.1,r*.27,umber);
      line(x+s*r*.5,y-r*.39,x+s*r*.85,y-r*.9,cream[4]);
    }
    if(v>=3) {
      for(let j=0;j<3;j++)for(let s of [-1,1]) {
        const cy=y-r*.38+j*2;
        line(x+s*(r*.69-j*.7),cy,x+s*.9,cy+1.6,umber[j%2?2:4]);
        dot(x+s*1.7,cy+.6,cream[4]);
      }
      return;
    }
    const cx=x+[0,.24,.52][v]*r+look*.53;
    for(const s of (profile?[1]:[-1,1])){
      const ex=cx+(profile?-.13*r:s*r*(v===1?.36:.43)),ey=y+.2;
      const scale=v===1&&s===1?.74:1;
      oval(ex,ey,r*.47*scale,r*.59,cream);
      oval(ex,ey,r*.42*scale,r*.52,cream,1);
      if(blink)line(ex-r*.21,ey,ex+r*.21,ey+.3,ink[0]);
      else {
        oval(ex,ey,r*.29*scale,r*.31,umber[0]);
        oval(ex,ey,r*.2*scale,r*.22,gold,1);
        oval(ex+look*.38,ey,r*.126,r*.17,ink[0]);
        dot(ex-.72,ey-.95,0xfffcde);
      }
      line(ex-s*r*.29,ey-r*.24,ex+s*r*.33,ey-r*.52,umber[0]);
      line(ex-s*r*.25,ey-r*.31,ex+s*r*.39,ey-r*.63,cream[5]);
    }
    const bx=profile?x+r:cx,by=y+r*.3;
    g.stroke(bx,by,bx+(profile?1.55:0),by+r*.3,r*.17,.42,gold);
    dot(bx,by,cream[6]);dot(bx+(profile?1:0),by+r*.35,umber[0]);
  }
  function perch(g,v,t,load) {
    const {dot,oval,line,quill}=g;
    const y=-10.5+sin(t)*.5,look=Number(load)||0;
    const back=v>=3,side=[0,.63,1,.63,0][v];
    for(let i=-1;i<2;i++)quill(0,y,-5*side+i*2,-2+sin(t+i)*.52,2,umber);
    oval(0,y,v===2?6.6:8,9.5,umber);
    if(!back) {
      oval(side*2,y+1,5.75,7.3,cream);
      for(let j=0;j<4;j++)for(let s of [-1,1]){
        const x=side*2+s*(j%2?1.6:3),cy=y-3+j*2.6;
        line(x-.8,cy,x,cy+1.2,umber[j%2?2:3]);dot(x+1,cy,cream[6]);
      }
    }
    for(let s of (v===0||v===4?[-1,1]:[-1])){
      const x=s*(v===0||v===4?6.5:3.4);
      oval(x,y,3.2,7.6,umber,-.42);
      for(let i=0;i<4;i++){
        const cy=y-4+i*2.6;
        line(x-1,cy,x,cy+1,cream[4]);line(x,cy+1,x+1,cy,cream[6]);
      }
    }
    owlHead(g,v,side*3,-20+cos(t)*.56,7.6,look===2?0:look,load==='blink');
    for(let s of [-1,1]){
      line(s*1.55,-2,s*3.8,-1,gold[3]);line(s*1.6,-1,s*3.6,-1,gold[5]);
      dot(s*2.55,-2,cream[6]);dot(s*3,-.76,umber[2]);
    }
  }

  function flight(g,k,v,state,t,index,load) {
    const owl=k==='owl',tiny=k==='bird'||k==='birdW',long=k==='stork'||k==='heron';
    const dive=state==='dive'?index/19:0,death=state==='die'?index/19:0;
    const {oval,stroke,quill,dot,line}=g;
    const span=owl?27:tiny?9:long?31:k==='crow'?25:22;
    const amp=owl?.64:long?.78:.72;
    const sweep=owl?-.75*cos(t):-.8*cos(t);
    const turn=[0,.7,1,.68,0][v],back=v>=3;
    const p=owl?umber:anatomy[k][9],wing=owl?umber:anatomy[k][10];
    const y=(owl?-.25:tiny?-2:long?-8:-7)+sin(t-.25)*(tiny?.5:1.05)+death*6;
    const rx=tiny?3.5+turn:owl?6+turn*1.4:long?5+turn*6:5+turn*3.4,ry=tiny?2.8:owl?5.4:4.7;
    const diff=k==='corm'?dive*24:dive*6;
    const neck=owl?6.3:tiny?4:k==='stork'?16:k==='heron'?11:k==='corm'?12:8;
    const hx=neck*turn*(1-.5*dive-.4*death);
    const hy=y+(owl?-4:tiny?-1.5:-3)-(back?2:0)+diff+death*7;
    const far=-1,near=1;
    const extended=span*(1-.55*dive-.4*death);
    const flap=(state==='fly'?sweep:dive?-1+.42*dive:.18+death*.4)*amp;
    function wings(side) {
      // The wrist leads the primaries. Far primaries pass behind the breast.
      openWing(g,k,v,side,0,y,extended,flap+.09*sin(t)*side,wing);
    }
    function crown() {
      if(owl)owlHead(g,v,hx,hy,5.8,0,false);
      else {
        const radius=anatomy[k][5];
        if(k==='heron'){
          stroke(rx*.52*turn,y,hx-3,hy+4,3.6,2.1,pearl);
          stroke(hx-3,hy+4,hx,hy,2.1,1.9,pearl);
        }else stroke(rx*.49*turn,y,hx,hy,ry*.76,radius*.68,p);
        head(g,k,v,hx,hy,radius,anatomy[k][11],dive, false);
      }
    }
    if(back)crown();
    if(long)for(let s of [-1,1]){
      const tx=s*1.5-turn*25,ty=y+2.6+s*1.4+(back?4:0);
      stroke(s,y,tx,ty,1.05,.56,k==='stork'?red:gold,-.75);
      line(tx,ty,tx-2*turn,ty+1,k==='stork'?red[2]:gold[2]);
    }
    for(let i=-1;i<2;i++){
      const tx=i*(tiny?1:2.5)-turn*(tiny?7:owl?10:14);
      const ty=y+(tiny?2:owl?9:4)-turn*(owl?5:3)-dive*7;
      quill(0,y,tx,ty,tiny?1.2:2.2,wing,-.75+i*.25);
    }
    wings(far);
    if(!turn||(!back&&v===1))wings(near);
    oval(0,y,rx,ry,p);
    if(!back) {
      oval(turn*rx*.28,y+1,rx*.61,ry*.7,owl?cream:p,.17);
      if(owl)for(let i=-1;i<2;i++){
        line(i*2,y+1,i*2+.6,y+3,umber[3]);dot(i*2-.5,y+1,cream[6]);
      }
      crown();
    }
    if(turn&&(back||v===2))wings(near);
    if(owl&&load==='item'){
      for(const s of [-1,1]){
        stroke(s*2.7,y+3,s*2.4,10.5,1.5,.9,umber);
        line(s*2.5,10,s*1.5,11,gold[5]);dot(s*2,12,gold[3]);
      }
    }
  }

  function meal(c,cv,x,y,kind) {
    if(!kind||!cv.bill)return;
    const bx=x+cv.bill[0]/2,by=y+cv.bill[1]/2;
    c.save();c.imageSmoothingEnabled=false;c.translate(round(bx*2)/2,round(by*2)/2);
    if(kind==='fish'||kind==='bread'){
      const food=kind==='fish'?water:ochre;
      const rect=(x,y,w,h,tone)=>{c.fillStyle='#'+tone.toString(16).padStart(6,'0');c.fillRect(x/2,y/2,w/2,h/2)};
      rect(-3,0,6,3,food[0]);rect(-3,.0,5,2,food[3]);rect(-2,.0,4,1,food[6]);
      if(kind==='fish'){rect(-5,-1,2,4,food[1]);rect(-4,0,1,2,food[4]);rect(1,1,1,1,ink[0])}
    }else{
      c.translate(0,1.5); c.scale(.3,.3);drawLoad(c,kind);
    }
    c.restore();
  }
  function carry(c,cv,x,y,dir,food) {
    if(food&&canonical(dir)>2)meal(c,cv,x,y,food);
    put(c,cv,x,y);
    if(food&&canonical(dir)<=2)meal(c,cv,x,y,food);
  }

  const cache=afLru(1500000);
  function frame(k,dir,state,index=0,load='') {
    index=(floor(index||0)%20+20)%20;
    const v=canonical(dir), key=[k,dir,state,index,load].join('|');
    const old=cache.get(key);if(old)return old;
    const flying=state==='fly'||state==='dive'||state==='die';
    const dims=flying?(k==='owl'?[68,40,34,22]:[80,64,40,36]):sizes[k]||[44,38,22,32];
    const g=grid(...dims,dir>4), t=tau*index/20;
    if(flying)flight(g,k,v,state,t,index,load);
    else if(k==='owl')perch(g,v,t,load);
    else ground(g,k,v,state,t,load);
    const cv=g.finish();
    if(cv.bill&&dir>4)cv.bill[0]=-cv.bill[0]-1;
    if(cv.gear){
      const ctx=g.c;
      ctx.save();ctx.translate(cv.ax,cv.ay);ctx.scale(dir>4?-2:2,2);
      petGear(ctx,load,...cv.gear.map(a=>a/2));ctx.restore();
    }
    return cache.set(key,cv);
  }
  function put(c,cv,x,y) {
    c.save();c.imageSmoothingEnabled=false;
    c.drawImage(cv,round(x*2-cv.ax)/2,round(y*2-cv.ay)/2,cv.width/2,cv.height/2);
    c.restore();
  }
  function shadow(c,x,y,rx,ry,alpha=.27) {
    c.save();c.fillStyle='rgba(10,8,4,'+alpha+')';
    c.beginPath();c.ellipse(x,y,rx,ry,0,0,7);c.fill();c.restore();
  }
  const farm=new Set(['chicken','henbuff','duck','goose']);
  function farmFrame(kind,dir,load,walk,index) {
    if(kind==='chicken'&&load?.[0]==='B'){kind='henbuff';load=load.slice(1)||'s'}
    const state=kind==='henbuff'?'buff':load==='attack'?'attack':load==='peck'?'peck':
      (kind==='duck'||kind==='goose')&&petFlags(load).swim?'swim':walk?'walk':'idle';
    return frame(kind,dir,state,index,load||'');
  }
  if(typeof creatureSprite==='function'&&typeof drawCreatureAt==='function'){
    const before=creatureSprite,at=drawCreatureAt;
    creatureSprite=function(k,f,load,n,view='E') {
      if(!farm.has(k))return before.apply(this,arguments);
      return farmFrame(k,heading(null,1,view),load,f!=null,f??0);
    };
    drawCreatureAt=function(c,k,x,y,face,moving,phase,load,n,view='E',actor) {
      if(!farm.has(k))return at.apply(this,arguments);
      const path=actor?.path,point=path?.[actor?.pi||0];
      const target=moving&&actor&&(actor.tgt||actor.go||(point&&[point[0]+.5,point[1]+.5]));
      const dir=heading(actor,face,view,target);
      const index=loop(moving||load==='peck'?phase/4:Game.time/(load==='attack'?.66:2.6)+(phase||0)/4);
      const cv=farmFrame(k,dir,load,moving,index);
      shadow(c,x+1,y,CR_SIZE[k][0]*.32,2.2,.3);put(c,cv,x,y);
    };
  }
  if(typeof wlDraw==='function'){
    const native=wlDraw;
    wlDraw=function(c,o) {
      if(o.k!=='bird'&&o.k!=='pheasant')return native.apply(this,arguments);
      const tiny=o.k==='bird',wild=tiny&&o.win?'birdW':o.k,t=Game.time;
      const flee=o.st==='flee',react=o.st==='react',air=tiny&&(flee||(react&&o.rt>.5));
      const target=flee?[o.fx,o.fy]:o.mv?[o.tx,o.ty]:null;
      const base=heading(o,o.face,'E',target);
      const alpha=o.fade?max(0,1-o.fade/1.2):min(1,(WL_SPEC[o.k].life[1]-o.life)/1.5+.2);
      c.save();c.globalAlpha*=alpha;
      for(let j=0;j<(tiny?o.n||1:1);j++){
        const a=j*2.4+o.id,dir=tiny&&j%3===1?(8-base)%8:base;
        const x=o.x*TILE+(tiny?round(cos(a)*(2+j*1.6)):0),y=o.y*TILE+3+(tiny?round(sin(a)*(1+j)):0);
        const mv=o.mv||(tiny&&!flee&&floor(t*.7+j)%4===0);
        const state=air?'fly':react?'react':mv?'walk':'idle';
        const raw=t*(air?24:mv?(tiny?20:flee?28:16):tiny?4:2.5)+(o.id+j*5)*.37;
        const index=state==='react'?once(o.rt/(tiny?.5:.72)):loop(raw/(air||mv?12:6));
        const lift=air?4+(floor(raw)%6>2?1:0)+(flee?6+j*2+(o.rt||0):0):
          react&&!tiny?min(3,floor(o.rt/.18)):tiny&&mv?(WL_HOP[floor(raw)%12]>1?1:0):0;
        if(!flee||!tiny)shadow(c,x,y,tiny?2.45:5,1.4,.26);
        put(c,frame(wild,dir,state,index),x,y-lift);
      }
      c.restore();
    };
  }
  if(typeof drawPecker==='function')drawPecker=function(c,p) {
    if(p.state!=='peck')return;
    put(c,frame('pecker',p.face>0?6:2,'drum',loop(p.ph*3.5)),
      (p.tree[0]+.5)*TILE+p.face*4,(p.tree[1]+.5)*TILE-11);
  };
  if(typeof drawCrow==='function')drawCrow=function(c,o) {
    const fly=o.state==='in'||o.state==='out',x=o.x*TILE,y=o.y*TILE+4;
    const target=fly?o.state==='out'?[o.ex,o.ey]:[o.tx,o.ty]:o.go;
    const dir=heading(o,o.face,'E',target);
    const state=fly?'fly':o.walking?'walk':o.peck>0?'peck':'idle';
    const index=loop(o.ph*(fly?27/12:o.walking?21/12:o.peck>0?3:.5));
    shadow(c,x,y,fly?6:6.5,2,fly?.16:.3);
    carry(c,frame('crow',dir,state,index),x,y-(fly?o.z:0),dir,fly&&o.item);
  };
  if(typeof beDrawFlock==='function')beDrawFlock=function(c,fl) {
    // Same spacing and flight paths as the crop raid.
    const land=fl.state==='land',circle=fl.state==='circle';
    for(const o of fl.crows) {
      const x=(land?fl.fx+.5+o.ox:circle?fl.fx+.5+cos(o.a)*(2+o.r):fl.x+cos(o.a*.4)*o.r*1.5)*TILE;
      const y=(land?fl.fy+.5+o.oy:circle?fl.fy+.5+sin(o.a)*(1.4+o.r*.5):fl.y+sin(o.a*.4)*o.r)*TILE+3;
      const dx=circle?-sin(o.a)*(2+o.r):land?(o.ox<0?-1:1):fl.face;
      const dy=circle?cos(o.a)*(1.4+o.r*.5):0;
      const dir=(round(Math.atan2(dx,dy)*4/PI)+8)%8;
      shadow(c,x,y,land?6:5,land?2:1.6,land?.3:.12);
      put(c,frame('crow',dir,land?'peck':'fly',loop(o.ph*(land?1.5:9/4))),x,y-(land?0:o.z));
    }
  };

  if(typeof FieldBirdArt!=='undefined'){
    const native=FieldBirdArt.draw;
    FieldBirdArt.draw=function(c,k,state,o,x,y,phase,food) {
      if(k!=='gull'&&k!=='corm')return native.apply(this,arguments);
      const dir=heading(o,o.face);
      const index=k==='corm'&&state==='idle'?loop(o.ph/2.5):once(phase);
      const cv=frame(k,dir,state,index);
      if(k==='corm'&&state==='dive') {
        c.save();c.beginPath();c.rect(x-24,y-36,48,37);c.clip();
        put(c,cv,x,y-(o.z||0)+max(0,phase-.52)*23);c.restore();
      }else carry(c,cv,x,y,dir,food);
      return true;
    };
  }
  if(typeof WadingBirdArt!=='undefined'){
    const native=WadingBirdArt.draw;
    WadingBirdArt.draw=function(c,key,o,x,y,column=0,fish=false) {
      if(!['stork-idle','stork-fly','stork-nest','heron-idle','heron-strike','heron-fly'].includes(key))
        return native.apply(this,arguments);
      const [k,part]=key.split('-');
      const dir=heading(o,o.face,'E',o.moving?o.go:null);
      const state=part!=='idle'?part:o.state==='gulp'?'gulp':o.moving?'walk':o.state==='wade'?'wade':'idle';
      const index=state==='fly'?column:state==='strike'?once(1-o.t/.45):state==='gulp'?once(1-o.t/1.6):loop(o.ph/(state==='walk'?.9:2.2));
      carry(c,frame(k,dir,state,index),x,y,dir,fish||k==='heron'&&o.hold?'fish':null);
      return true;
    };
  }

  if(typeof owlSprite==='function'){
    // Keep the twelve legacy pose numbers accepted by the grab preview.
    owlSprite=function(kind,look=0,blink=false,f=0){
      return kind==='fly'?frame('owl',0,'fly',f>=10?loop((f-10)/12):[0,5,10][f]):
        frame('owl',0,'perch',0,blink?'blink':String(look));
    };
    drawOwls=function(c) {
      for(const o of Game.owls||[]) {
        if(o.state==='grab'){drawOwlGrab(c,o);continue}
        if(o.state==='away'||typeof onScreen==='function'&&!onScreen(o.x,o.y,80))continue;
        const fly=o.state==='fly',x=o.x,y=o.y;
        const dir=fly?heading(o,o.face,'E',o.to):0;
        if(fly)shadow(c,x,o.from[1]+(o.to[1]-o.from[1])*o.f+34,8,2,.18);
        if(o.item){
          c.save();c.translate(x+(fly?0:.5),y+(fly?6:.6));c.scale(fly?.4:.38,fly?.4:.38);
          drawLoad(c,o.item);c.restore();
        }
        const cv=fly?frame('owl',dir,'fly',loop(o.ph/.4),o.item?'item':''):
          frame('owl',dir,'perch',loop(o.ph/2.4),o.blink>0?'blink':String(o.look||0));
        put(c,cv,x,y);
      }
      for(const f of Game.falling||[]) {
        c.save();c.translate(f.x,f.y);c.rotate(f.rot);c.scale(.45,.45);drawLoad(c,f.g);c.restore();
      }
    };
  }
  // The dwarf renderer stores a sprite on its input. Keep this cache
  // separate from the simulation's victim snapshot.
  const preyImages=new WeakMap();
  function preyImage(v) {
    if(!preyImages.has(v))preyImages.set(v,{...v});
    return preyImages.get(v);
  }
  if(typeof drawOwlGrab==='function')drawOwlGrab=function(c,o) {
    const gi=owGrabIndex(o),pose=owPoseAt(gi),hold=gi>=5,dir=o.face<0?-1:1;
    const gx=o.vx0*TILE,gy=o.vy0*TILE+6,tal=owTalonY(pose);
    const vx=hold?o.x:gx,vy=hold?o.y+tal+9:gy-(o.vsnap?14:8);
    c.save();c.globalAlpha*=o.valpha??1;
    shadow(c,vx,gy,8,2,.2);
    if(o.vsnap)drawGrabbed(c,preyImage(o.vsnap),vx,vy,hold?sin(Game.time*5+o.vsnap.id)*.1:0,hold);
    else if(o.pkind){
      c.save();c.translate(vx,vy+8);c.scale(.8,.8);
      drawCreatureAt(c,o.pkind,0,0,o.pface||1,hold,Game.time*6,null);c.restore();
    }
    const progress=(o.gt||0),start=OW_T[gi-1]||0;
    const q=smooth01((progress-start)/(OW_T[gi]-start||1));
    const key=[0,0,5,5,0,0,10,20,30];
    const index=gi>=9?loop((progress-OW_T[8])/.5+.5):round(key[gi]+((key[gi+1]??key[gi])-key[gi])*q);
    const view=gi===0?0:gi<5?1:gi<=7?0:1;
    const cv=frame('owl',view,pose.spr==='perch'?'perch':'fly',index);
    // The small-prey socket is nine pixels below the shoulder socket.
    // Crouch into the catch during talon extension. The victim and the
    // flight path keep their original world coordinates.
    const crouch=!o.vsnap&&o.pkind?9*(o._gi!=null?pose.tal:smooth01((progress-OW_T[2])/(OW_T[4]-OW_T[2]))):0;
    c.save();c.translate(o.x,o.y+crouch);c.rotate(pose.tilt*dir);
    if(pose.spr==='perch')c.translate(0,6);
    c.scale(dir*pose.S,pose.S);put(c,cv,0,0);c.restore();
    // The target's origin stays exactly where grab.js put it. On a small
    // animal the back is lower than a dwarf's shoulders. Wrap the toes
    // around that surface, with the ankle emerging from the ventral feathers.
    if(hold||pose.tal>0)for(const side of [-1,1]){
      const arm=side*(hold?(o.vsnap?4:2.35):2.5);
      const hx=o.x+arm,hy=o.y+tal;
      c.save();c.translate(o.x,o.y+crouch);c.scale(.5,.5);
      const x0=side*2.6*pose.S,y0=4.2*pose.S;
      c.fillStyle='#42212a';pxLine(c,x0,y0,2*arm,2*tal,4);
      c.fillStyle='#c37b37';pxLine(c,x0,y0,2*arm,2*tal,2);
      c.fillStyle='#ffcb5c';pxLine(c,x0-1,y0,2*arm-1,2*tal,1);
      if(hold&&!o.vsnap){
        const lower=2*(vy+8-o.y-crouch-(o.pkind==='rabbit'?6:6.6));
        for(let i=0;i<2;i++){
          const xt=2*arm-side*i*2.4;
          c.fillStyle='#45232b';pxLine(c,2*arm,2*tal,xt,lower,3);
          c.fillStyle='#d28438';pxLine(c,2*arm,2*tal,xt,lower,2);
          c.fillStyle='#ffe595';pxLine(c,xt,lower-1,xt-side,lower+1,1);
        }
      }
      c.restore();
      if(hold&&o.vsnap)drawGrip(c,hx,hy,-side,pose.k,OW_PAL,.6);
    }
    if(!hold&&o.vsnap&&gi>=2){c.fillStyle='#ff6040';c.font='bold 9px serif';c.fillText('!',round(gx)-1,round(gy)-32)}
    c.restore();
  };
  window.FantasyGroveBirds={frame,heading,cache,phases:20,ready:Promise.resolve(true),errors:[]};
})();
