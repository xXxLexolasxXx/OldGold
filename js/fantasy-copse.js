'use strict';
// Half-pixel artwork for the smaller forest and farm animals. The actor is read
// only. All projected joints, previous display positions and bitmaps live here.
const CopseArt=(()=>{
  const {min,max,cos,sin,round,floor,abs,PI}=Math,turn=2*PI;
  const clamp=x=>max(0,min(1,x)), dirs=['S','SE','E','NE','N','NW','W','SW'];
  const stride=['walk','run','swim'],still=['sleep','root','dig','honey','kitten'];
  const bases=new Map(),frames=afLru(900000),positions=new WeakMap();
  // Fraction below the belly, foot sweep, lift, hind/front leg boundaries
  // in the three oblique and profile paintings. Tails have separate roots.
  const legs={
    starfox:[.30,8,4, [10,16,22],[21,30,36],[16,21,26]],
    stag:   [.36,14,7,[9,18,26],[8,23,35],[7,15,23]],
    boar:   [.27,7,3, [8,15,20],[10,20,27],[6,13,19]],
    hare:   [.22,6,3, [6,10,13],[9,14,17],[6,10,13]],
    bear:   [.32,11,5,[10,18,23],[11,24,36],[10,23,29]],
    badger: [.24,6,3, [9,16,21],[9,17,25],[8,16,24]],
    otter:  [.20,5,2, [11,14,18],[17,23,29],[16,22,28]],
    marmot: [.20,4,2, [5,10,13],[6,12,16],[5,11,14]],
    pig:    [.29,7,3, [6,10,14],[6,14,22],[6,13,16]],
    piggy:  [.29,5,2, [5,8,10],[4,10,17],[4,10,12]],
    piglet: [.29,4,2, [3,6,8],[3,8,12],[3,7,9]],
    cat:    [.30,7,3, [6,11,15],[7,15,21],[9,14,19]],
    hedgehog:[.18,4,2,[6,10,13],[7,12,16],[6,11,13]],
    mouse:  [.22,3,1, [6,9,11],[7,11,14],[6,9,11]]
  };
  // Iris centres on the source projections: front, front diagonal, profile,
  // and rear diagonal (where the eye remains visible).
  const eyes={
    starfox:[[.38,.29],[.76,.29],[.84,.29],[.93,.27]],
    stag:[[.41,.30],[.79,.30],[.88,.27],[.92,.28]],
    boar:[[.37,.46],[.77,.44],[.82,.47],[.91,.46]],
    hare:[[.33,.38],[.71,.39],[.81,.36],[.9,.38]],
    bear:[[.41,.29],[.80,.29],[.88,.29],[.95,.28]],
    badger:[[.41,.41],[.79,.37],[.85,.35],[.91,.37]],
    otter:[[.35,.17],[.78,.17],[.84,.16],[.92,.14]],
    marmot:[[.34,.16],[.78,.16],[.84,.16],[.90,.16]],
    pig:[[.35,.29],[.69,.29],[.78,.30]],
    cat:[[.36,.27],[.83,.26],[.89,.26]],
    hedgehog:[[.37,.58],[.72,.56],[.83,.53],[.89,.56]],
    mouse:[[.37,.39],[.79,.35],[.83,.36],[.90,.36]]
  };
  function heading(o,moving,target){
    const was=positions.get(o),side=o.face<0?6:2;
    let d=was?.d??side;
    let dx=was?o.x-was.x:0,dy=was?o.y-was.y:0;
    if(target&&Number.isFinite(target.x)&&Number.isFinite(target.y)){
      dx=target.x-o.x;dy=target.y-o.y;
    }else if(moving&&abs(dx)+abs(dy)<.0001){
      const step=o.path?.[o.pi||0];
      if(step){dx=step[0]+.5-o.x;dy=step[1]+.5-o.y;}
      else if(o.st==='flee'){dx=o.fx-o.x;dy=o.fy-o.y;}
      else if(o.st==='walk'){dx=o.tx-o.x;dy=o.ty-o.y;}
    }
    if((moving||target)&&abs(dx)+abs(dy)>.0001)d=(round(Math.atan2(dx,dy)*4/PI)+8)%8;
    else if(was&&was.side!==side)d=side;
    positions.set(o,{x:o.x,y:o.y,d,side});
    return dirs[d];
  }
  function shade(rgb,k){
    return (min(255,round((rgb>>>16)*k))<<16)|(min(255,round((rgb>>8&255)*k))<<8)|min(255,round((rgb&255)*k));
  }
  function tint(rgb,type,v,x,y){
    if(!v)return rgb;
    const r=rgb>>16,g=rgb>>8&255,b=rgb&255;
    const l=round(.32*r+.58*g+.10*b);
    if(type==='hare'){
      if(l<48)return 0x332738;
      const t=clamp((l-40)/128);
      return (round(94+161*t)<<16)|(round(105+148*t)<<8)|round(132+118*t);
    }
    if(type!=='cat'&&type!=='sleep')return rgb;
    if(v===3){
      const spot=(x-.64)**2+1.6*(y-.52)**2<.041||x<.18||x>.82&&y<.24;
      return spot?shade(0x71412c,.22+l/255):shade(0xfffaf2,min(1,.17+l/190));
    }
    return v===2?shade(0x5a5367,.09+1.05*(l/255)**1.5):shade(0xecebf5,.05+l/245);
  }
  function base(type,vi,variant){
    const key=type+':'+vi+':'+variant;
    if(bases.has(key))return bases.get(key);
    const raw=CopsePixels[type],pal=atob(raw[0]),[w,h,bytes]=raw[vi+1],indices=atob(bytes);
    const rgb=new Uint32Array(w*h),eye=eyes[type==='piggy'||type==='piglet'?'pig':type]?.[vi];
    for(let i=0;i<rgb.length;i++){
      const n=indices.charCodeAt(i)*3;
      if(!n)continue;
      const col=(pal.charCodeAt(n)<<16)|(pal.charCodeAt(n+1)<<8)|pal.charCodeAt(n+2);
      const farHock=type==='boar'&&vi===2&&i/w>h*.69&&i%w>=10&&i%w<20;
      rgb[i]=farHock?shade(col,1.24):tint(col,type,variant,(i%w)/w,floor(i/w)/h);
    }
    const a={w,h,rgb,eye};
    bases.set(key,a);
    return a;
  }
  // Joint order is from the far pair to the near pair. Each hoof is
  // planted for part of its stride and clears the ground on the return.
  function step(leg,t,width,lift,running,hop){
    const u=(t+(running?[.61,.14,.46,0]:[.5,.75,0,.25])[leg])%1,plant=running? .32:.49;
    const swing=clamp((u-plant)/(1-plant));
    const dx=u<plant? .5-u/plant:swing*swing*(3-2*swing)-.5;
    const arc=sin(PI*swing)**2;
    return hop?[width*(leg%2?1:-1)*.52*sin(turn*t+.6),lift*arc*.76]:
      [width*dx*(running?1.32:1),lift*arc*(running?1.28:1)];
  }
  function make(kind,dir,pose,f,v){
    const type=pose==='eat'?'honey':pose==='sleep'?(kind==='kitten'?'kitten':'sleep'):pose==='dig'?'dig':pose==='root'?'root':kind;
    const d=dirs.indexOf(dir),vi=min(d,8-d),flip=d>4;
    const {w,h,rgb,eye}=base(type,vi,v);
    const W=w+20+(w&1),H=h+20+(h&1),ox=(W-w)>>1,oy=H-h-4;
    const cv=mkCanvas(W,H),g=cv.getContext('2d'),im=g.createImageData(W,H),a=im.data;
    const t=f/20,ang=turn*t,s=sin(ang),c=cos(ang),pulse=sin(2*ang);
    const moving=stride.includes(pose),swim=pose==='swim',hop=kind==='hare'&&moving;
    const side=vi===2?1:vi%2? .71:0,depth=cos(vi*PI/4);
    const rig=legs[type],run=pose==='run';
    const leap=run&&kind==='stag';
    const strideAmp=leap?-7*sin(PI*t)**2:hop?-(run?7:4)*sin(PI*t)**2:moving?min(1.7,h*.045)*pulse:0;
    const alert=pose==='react'?(type==='starfox'?1:-1)*sin(PI*t)*min(3,h*.15):0;
    const breath=(moving? .28:min(1.1,h*.048))*s;
    const special=still.includes(type),digging=type==='dig'||type==='root';
    const grazing=type==='stag'&&pose==='idle'? .5-.5*c:0;
    const reach=pose==='maul'?max(0,sin(ang))**2:0;
    const shiftY=swim?round(h*.34+1.2*s):strideAmp+alert;
    const cut=rig?round(h*(1-rig[0])):h;
    const joints=[];
    if(moving&&rig&&!swim){
      for(let j=0;j<4;j++)joints.push(step(j,t,rig[1],rig[2],run,hop));
    }
    function dot(x,y,col){
      x=round(x)+ox;y=round(y)+oy;
      if(x<0||x>=W||y<0||y>=H)return;
      const i=(y*W+(flip?W-1-x:x))*4;
      a[i]=col>>16;a[i+1]=col>>8&255;a[i+2]=col&255;a[i+3]=255;
    }
    function line(x,y,dx,dy,col){
      const m=max(1,abs(dx-x),abs(dy-y));
      for(let j=0;j<=m;j++)dot(x+(dx-x)*j/m,y+(dy-y)*j/m,col);
    }
    function legAt(x,y){
      if(vi===0)return x<w/2?1:3;
      if(vi===4)return x<w/2?2:0;
      if(vi===1&&type==='boar'&&y>=28)return x<8?2:x<15?0:x<21?1:3;
      const [a,b,c]=rig[2+vi],i=x<a?0:x<b?1:x<c?2:3;
      return (vi===3?[0,2,1,3]:[2,0,1,3])[i];
    }
    function tail(x,y){
      if(type==='starfox'){
        if(vi===4)return (abs(x-.5)<.29||y>.86)&&y>.38;
        return vi!==0&&x<(vi===2? .315 : .34)&&y>.4;
      }
      if(type==='otter'||type==='mouse')return vi!==0&&vi!==4&&x<.31&&y>.58;
      if(type==='cat')return vi>0&&vi<4&&x<.26&&y<.56;
      return false;
    }
    // Project the paw around the wrist/hock, then the hock around the
    // shoulder. Knees turn forward and hind hocks turn back. Keep the
    // contact pixel at ground height during stance.
    if(joints.length){
      for(const j of [0,1,2,3]){
        const [travel,lift]=joints[j],z=depth*travel*.14;
        const toe=leap||hop?shiftY-lift*.45:z-lift;
        const root=shiftY+breath*.15;
        const bend=(j&1?1:-1)*side*(lift+.3*abs(travel))*.52;
        const len=h-cut;
        for(let x=0;x<w;x++){

          let prevX=x,prevY=round(cut-1+root),connected=false;
          for(let y=cut;y<h;y++){
            const col=rgb[y*w+x],q=(y-cut+1)/len;
            if(!col||legAt(x,y)!==j||tail(x/w,y/h)){connected=false;continue;}
            const xx=round(x+travel*q*side+bend*sin(q*PI)),yy=round(y+root*(1-q)+toe*q);
            const lit=j<2?shade(col,.82):col;
            if(connected||y===cut)line(prevX,prevY,xx,yy,lit);
            dot(xx,yy,lit);prevX=xx;prevY=yy;connected=true;
          }
        }
      }
    }
    const headBand=type==='stag'? .5:type==='hare'? .59:.54;
    const nod=digging?1.9*pulse-1.6:type==='honey'?1.5*sin(ang*2+.8):
      moving?sin(2*ang-.85)*.7:pose==='react'?-1.35*sin(t*PI):-.5*c;
    function project(x,y){
      const u=x/w,r=y/h;
      const head=vi===4?0:(vi===0?1:clamp((u-.48)*3.9))*clamp((headBand+.24-r)*4.5);
      const rib=clamp(1-r/.84);
      let dx=side*reach*4*head,dy=shiftY+breath*rib+head*(nod+2*reach);
      if(!moving&&!special)dx+=head*.55*sin(ang+.5);
      if(grazing){
        const q=grazing*head;
        dx+=side*q*(h*.55-y)*.34;
        dy+=q*(6+side*(x-w*.68)*.48);
      }
      if(digging){dx+=side*.94*head*s;dy+=clamp((u-.56)*4)*clamp((r-.45)*4)*(1.2*pulse-1.2);}
      if(type==='sleep'||type==='kitten'){
        dy+=sin(ang-.4)*rib*.35;dx+=clamp((r-.7)*4)*sin(ang+.7)*.8;
      }
      if(type==='honey'&&r>.45&&r<.84){
        const paw=clamp((r-.45)*7)*clamp((.84-r)*6);
        dy+=paw*(.84*pulse-.4);dx+=side*paw*.65*s;
      }
      if(pose==='react'&&type==='marmot'){dy-=3*(1-r)*sin(PI*t);dx-=2*side*(1-r)*sin(PI*t);}
      if(!moving&&y>=cut)dy*=clamp((h-1-y)/max(1,h-cut));
      if(tail(u,r)){
        const q=vi===4?clamp((r-.42)*2):clamp((.34-u)*3.3);
        if(vi===4||type==='cat')dx+=q*1.6*sin(ang-.7*q);
        else dy+=q*(type==='mouse'?1:1.9)*sin(ang-q);
      }
      if(type==='hare'&&r<.32)dx+=clamp((.32-r)*3.1)*(moving?-2.4:1)*sin(ang-.4);
      if(swim)dy+=.7*sin(ang+u*5);
      return [round(x+dx),round(y+dy)];
    }
    if(pose==='ball'){
      // In defence the quills close over the face. The spine tips move
      // towards the ground while the animal tucks its paws underneath.
      const cx=w/2,cy=h-8,radius=7.6+.32*c;
      for(let y=-9;y<=8;y++)for(let x=-10;x<=10;x++){
        const r=Math.hypot(x*.94,y),a=Math.atan2(y,x)+.09*s;
        const tip=sin(15*a+r*1.3);
        if(r>radius+.62*tip||cy+y>=h)continue;
        const source=rgb[(2+((y+9)%6))*w+round(cx+.73*x)];
        dot(cx+x,cy+y,r>radius-1?0x422324:shade(source||0x8c4f30,(1-.045*y-.021*x)*(.98+tip*.2)));
      }
    }else{
      // Torso, articulated head and ears, and the free end of the tail.
      // Keep neighbouring coat pixels joined as rounded joint offsets
      // diverge by one pixel. Never span an opening in the source alpha.
      const stride=w+2,xy=new Uint16Array(stride*(h+1));
      function seam(p,x,y,col){
        if(!p)return;
        const u=(p&255)-32,v=(p>>8)-32;
        const n=max(abs(x-u),abs(y-v));
        for(let i=1;i<n;i++)dot(x+(u-x)*i/n,y+(v-y)*i/n,col);
      }
      for(let y=0;y<h;y++)for(let x=0;x<w;x++){
        let col=rgb[y*w+x];if(!col)continue;
        if(joints.length&&y>=cut&&!tail(x/w,y/h))continue;
        const [xx,yy]=project(x,y);
        if(swim&&yy>=h-1)continue;
        // A rolling highlight follows the expansion of the rib cage.
        const mid=clamp(1-abs(x/w-.47)*2.5)*clamp(1-abs(y/h-.43)*3.2);
        if(mid)col=shade(col,1+mid*.087*sin(ang-1.7*x/w+.5));
        const m=(y+1)*stride+x+1;
        seam(xy[m-1],xx,yy,col);
        seam(xy[m-stride],xx,yy,col);
        if(!xy[m-1]&&!xy[m-stride])seam(xy[m-stride-1],xx,yy,col);
        if(!xy[m-stride]&&!rgb[y*w+x+1])seam(xy[m-stride+1],xx,yy,col);
        xy[m]=((yy+32)<<8)|(xx+32);
        dot(xx,yy,col);
      }
      if(eye&&rgb[round(eye[1]*(h-1))*w+round(eye[0]*(w-1))]){
        for(let e=0;e<=(vi===0?1:0);e++){
          const [x,y]=project(round((e?1-eye[0]:eye[0])*(w-1)),round(eye[1]*(h-1)));
          const blink=f===16&&!moving&&pose!=='react';
          if(!swim||y<h-1){
            dot(x,y,blink?0x653727:0x241315);
            if(!blink){
              if(h>=21)dot(x+(e?-1:1),y,0x331d17);
              dot(x,y-1,type==='starfox'?0xffce44:type==='cat'?0xd0ee53:0xffe6aa);
            }
          }
        }
      }
      if(type==='starfox'){
        const sx=round(w*(vi===0? .34:vi===4? .57:.25)),sy=round(h*(vi===0? .54:vi===4? .48:.50));
        const [xx,yy]=project(sx,sy);
        if(rgb[sy*w+sx]){
          for(let j=-1;j<2;j++){dot(xx+j,yy,0xf1a438);dot(xx,yy+j,0xf3bd55);}
          dot(xx,yy,shade(0xfffccc,.86+.14*c));
        }
      }
      if(type==='mouse'&&vi>=3){
        const sx=vi===4?round(w*.5):4,tx=sx-5-round(c*1.25);
        line(sx,h-3,tx,h-2,0x682f2a);line(tx,h-2,tx-1,h-4,0x9e5948);
        line(sx,h-4,tx,h-3,0xf4a77b);
      }
      if(type==='honey'&&vi<3){
        const x=round(w*[.50,.72,.91][vi]),y=round(h*(.60+.19*t));
        dot(x,y,0xe68816);dot(x,y+1,0xffdb55);
      }
      if(swim){
        for(let x=-2;x<w+2;x++){
          if(sin(x*.8+ang)>-.4)dot(x,h-1+(sin(ang+x*.45)>.4?1:0),x%3?0xb7e1d6:0x74beb6);
        }
      }
    }
    // Close only isolated one-pixel cracks inside a solid coat.
    for(let i=4*W;i<a.length-W*4;i+=4){
      if(!a[i+3]&&a[i-1]&&a[i+7]&&a[i-4*W+3]&&a[i+4*W+3]){
        a[i]=a[i-4];a[i+1]=a[i-3];a[i+2]=a[i-2];a[i+3]=255;
      }
    }
    g.putImageData(im,0,0);
    cv.fine=2;
    cv.copse={kind,dir,pose,f,v,ax:W/2,ay:H-4,w,h};
    return cv;
  }

  function sprite(kind,dir,pose,frame,variant=0){
    const f=(floor(frame)%20+20)%20,key=kind+'|'+dir+'|'+pose+'|'+f+'|'+variant;
    const cached=frames.get(key);
    if(cached)return cached;
    return frames.set(key,make(kind,dir,pose,f,variant));
  }
  function place(c,cv,px,py,shadow=true){
    const {w,h,ax,ay,pose}=cv.copse;
    const x=round(px*2)/2,y=round(py*2)/2;
    if(shadow&&pose!=='swim'){
      c.fillStyle='rgba(15,9,5,.28)';
      c.beginPath();c.ellipse(x,y,max(2,w*.19),max(1.25,min(3,h*.064)),0,0,turn);c.fill();
    }
    c.imageSmoothingEnabled=false;
    c.drawImage(cv,x-ax/2,y-ay/2,cv.width/2,cv.height/2);
  }
  function farm(c,kind,x,y,facing,moving,time){
    c.save();
    const resting=kind==='kitten';
    const dir=resting?'SE':facing<0?'W':'E';
    const cv=sprite(kind,dir,resting?'sleep':moving?'walk':'idle',time*(moving?50:9));
    place(c,cv,x,y,!resting);
    c.restore();
  }
  const specs={
    starfox:[2,13.5,21],stag:[1.5,10.5,18],marmot:[2,18,28],hare:[3,16,28],otter:[2,18,28]
  };
  function cycle(kind,o,pose){
    const t=Game.time;
    const spec=specs[kind];
    if(pose==='react')return min(19,round(o.rt*19/.7));
    if(pose==='swim')return t*20/1.5+o.id*.37;
    if(spec){
      const index=pose==='run'?2:pose==='walk'?1:0;
      return t*spec[index]*20/(index?12:6)+o.id*.37;
    }
    if(pose==='dig')return (o.dig||t)*25;
    if(pose==='root')return -o.root*20*8/6;
    if(pose==='eat')return (o.eat||t)*20/1.2;
    if(pose==='maul')return (2.2-max(0,o.mc||0))*20/2.2;
    if(pose==='sleep')return t*6;
    if(pose==='ball')return t*10;
    if(pose==='idle')return t*10+(o.id||0)*.37;
    if(kind==='mouse'||kind==='hedgehog')return (o.ph||0)*10;
    if(kind==='boar')return (o.ph||0)*6;
    return (o.ph||0)*(kind==='badger'?10:9);
  }
  function style(kind,o,moving){
    if(kind==='otter'&&o.sw)return 'swim';
    if(o.st==='react')return 'react';
    if(kind==='cat'&&o.state==='sleep')return 'sleep';
    if(kind==='badger'&&o.state==='dig')return 'dig';
    if(kind==='boar'&&o.root>0)return 'root';
    if(kind==='hedgehog'&&o.ball>0)return 'ball';
    if(kind==='bear'){
      if(o.state==='eat')return 'eat';
      if(o.state==='maul'&&!moving)return 'maul';
    }
    if(!moving)return 'idle';
    return o.st==='flee'||o.state==='flee'||o.state==='hunt'?'run':'walk';
  }
  function show(c,kind,o,offset){
    if(o.state==='away')return;
    const moving=o.mv||o.moving,pose=style(kind,o,moving);
    const dir=heading(o,moving,pose==='maul'?o.tgt:null);
    const f=cycle(kind,o,pose);
    const v=kind==='cat'?o.v||0:kind==='hare'&&o.win?1:0;
    const cv=sprite(kind,dir,pose,f,v),{w,h}=cv.copse;
    const x=o.x*TILE,y=o.y*TILE+offset;
    c.save();
    if(specs[kind]){
      const alpha=o.fade?max(0,1-o.fade/1.2):clamp((WL_SPEC[kind].life[1]-o.life)/1.5+.2);
      c.globalAlpha*=alpha;
    }
    if(kind==='starfox'||kind==='stag'){
      const strength=(kind==='starfox'? .19:.115)*(.8+.2*sin(Game.time*3+o.id));
      glow(c,x,y-h*.23,max(w,h)*.395,kind==='starfox'?'164,177,255':'196,243,125',strength);
    }
    place(c,cv,x,y);
    if(kind==='starfox'&&moving){
      const opacity=c.globalAlpha;
      c.fillStyle='#ffec98';
      for(let j=1;j<=3;j++){
        const a=dirs.indexOf(dir)*PI/4,r=w*.215+3*j;
        c.globalAlpha=opacity*(.79-.19*j);
        c.fillRect(round(x-r*sin(a)),round(y-h*.23-r*cos(a)*.35+sin(Game.time*6+j)),1,1);
      }
    }
    if(pose==='swim'){
      c.strokeStyle='rgba(220,247,247,.58)';c.lineWidth=.5;
      c.beginPath();c.ellipse(x,y,w*.27+.6*sin(Game.time*3),1.6,0,0,turn);c.stroke();
    }
    if(kind==='badger'&&o.carry){
      // A tied flour pouch follows the muzzle instead of floating over the back.
      const a=dirs.indexOf(dir)*PI/4;
      const sx=round(x+sin(a)*(w*.26)),sy=round(y-h*.23+cos(a)*1.5);
      if(cos(a)>-.98){
        c.fillStyle='#492c20';c.fillRect(sx-2.5,sy,5,4);
        c.fillStyle='#c69253';c.fillRect(sx-2,sy+.5,4,3);
        c.fillStyle='#ffe0a2';c.fillRect(sx-1.5,sy+.5,2,2);
        c.fillStyle='#6b4625';c.fillRect(sx-1.5,sy-.5,3,1);
      }
    }
    if(pose==='eat')for(let j=0;j<4;j++){
      const a=Game.time*9+j*1.6,xx=round(x+o.face*10+cos(a)*9),yy=round(y-14+sin(a*1.3)*5);
      c.fillStyle='#301b14';c.fillRect(xx,yy,3,1.5);
      c.fillStyle='#f7b637';c.fillRect(xx+.5,yy,.5,1.5);c.fillRect(xx+1.5,yy,.5,1.5);
      c.fillStyle='#fff2bf';c.fillRect(xx+.5,yy-(sin(2*a)>0?1:.5),1,1);c.fillRect(xx+2,yy-.5,.5,.5);
    }
    c.restore();
  }
  const previousWild=wlDraw;
  wlDraw=function(c,o){
    if(!Object.hasOwn(specs,o.k))return previousWild.apply(this,arguments);
    show(c,o.k,o,3);
  };
  beDrawBoar=(c,o)=>show(c,'boar',o,4);
  beDrawBear=(c,o)=>show(c,'bear',o,5);
  beDrawCat=(c,o)=>show(c,'cat',o,3);
  drawBadger=(c,o)=>show(c,'badger',o,4);
  drawMouse=(c,o)=>show(c,'mouse',o,3);
  drawHedgehog=(c,o)=>show(c,'hedgehog',o,3);
  return {sprite,show,farm,heading};
})();
