'use strict';
// Ordinary village ghosts. The turnaround is synchronous, including the first
// night, bestiary export and offline use. The game mirrors the final pose.
(() => {
  // Headless simulation hosts execute the script list without a browser.
  if (typeof document === 'undefined' || typeof atob !== 'function') return;
  const views = ['S', 'SE', 'E', 'NE', 'N'];
  const bank = window.FantasyGhostBank;
  const parts = new Map(), frames = new Map(), headings = new WeakMap();
  const W = 120, H = 152, OX = 60, OY = 64;
  const {sin, cos, atan2, hypot, round, PI} = Math;
  const clamp = t => Math.max(0, Math.min(1, t));
  const ease = t => { t = clamp(t); return t*t*(3-2*t); };
  const make = (w,h) => {
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    return cv;
  };

  function facing(g, mood) {
    if (!g) return 'SE';
    // GH_POSE is a lateral reach with the nearer palm on top of the victim.
    if (mood === 'grab' || mood === 'carry') return 'SE';
    if (mood === 'die' && headings.has(g)) return headings.get(g);
    const target = g.atkU || (g.tg && typeof ghTarget === 'function' && ghProv(g) && ghTarget(g));
    const dx = (target ? target.x : g.tx) - g.x;
    const dy = (target ? target.y : g.ty) - g.y;
    if (hypot(dx,dy) > .04) {
      const index = round(atan2(Math.abs(dx),dy) * 4/PI);
      headings.set(g, views[index]);
    }
    return headings.get(g) || 'SE';
  }

  // Neck seam on each of the ten turnarounds in half-pixel coordinates.
  // The head and cape pivot separately. Neighbouring layers overlap only at
  // the shoulders. The end of the smoke is generated from the last solid row.
  const neck = {
    AS:[6,8,11,12,10,7,5], ASE:[7,9,10,11,14,15,12],
    AE:[6,9,10,9,10,11,9], ANE:[9,10,10,8,5,4,0], AN:[3,6,8,9,8,5,3],
    BS:[6,8,10,11,9,7,5], BSE:[7,7,9,11,12,12,9],
    BE:[6,8,9,10,10,12,12], BNE:[1,6,9,6,5,6,6], BN:[4,7,8,9,8,6,4]
  };
  function model(key) {
    if (parts.has(key)) return parts.get(key);
    const palette=atob(bank.palette);
    const [x,y,w,h,encoded] = bank[key], pixels=atob(encoded);
    const hood=make(w,h), mantle=make(w,h), cut=neck[key];
    const head=hood.getContext('2d').createImageData(w,h);
    const body=mantle.getContext('2d').createImageData(w,h);
    const base=key[0]==='A'?58:65;
    let lo=40,hi=-40;
    function write(layer,i,p) {
      const j=4*i;
      for(let k=0;k<3;k++) layer.data[j+k]=palette.charCodeAt(3*p+k);
      layer.data[j+3]=255;
    }
    for(let i=0;i<pixels.length;i++) {
      const p=pixels.charCodeAt(i);
      if(!p) continue;
      const X=x+i%w, Y=y+Math.floor(i/w);
      if(Y>base) continue;
      if(Y===base){lo=Math.min(lo,X);hi=Math.max(hi,X);}
      const pos=clamp((X+30)/60)*6,j=Math.min(5,Math.floor(pos));
      const seam=cut[j]+(cut[j+1]-cut[j])*(pos-j);
      if(Y<=seam)write(head,i,p);
      if(Y>seam || (Y>seam-4 && Math.abs(X)<17))write(body,i,p);
    }
    hood.getContext('2d').putImageData(head,0,0);
    mantle.getContext('2d').putImageData(body,0,0);
    const result={hood,mantle,x,y,base,lo,hi};
    parts.set(key,result);
    return result;
  }

  const green=['#15141c','#27281f','#424531','#6b7235','#b4ac53','#ebcd7a'];
  const blue=['#15141c','#242131','#373753','#565e81','#97aec8','#e6dec0'];
  const bone=['#171321','#493136','#805541','#c89670','#f0ce99','#fff2c9'];
  const brass=['#221720','#482525','#915128','#cf813e','#ffca68','#fff1bb'];
  // No outline blending. Every step and all anatomy live on a half-pixel grid.
  function painter(c) {
    function stroke(x,y,u,v,r,color) {
      const n=Math.max(1,Math.ceil(Math.max(Math.abs(u-x),Math.abs(v-y))));
      c.fillStyle=color;
      for(let k=0;k<=n;k++){
        const X=round(x+(u-x)*k/n),Y=round(y+(v-y)*k/n);
        if(r<1)c.fillRect(X,Y,1,1);
        else if(r===1)c.fillRect(X-1,Y-1,3,3);
        else {
          c.fillRect(X-r+1,Y-r,2*r-1,2*r+1);
          c.fillRect(X-r,Y-r+1,2*r+1,2*r-1);
        }
      }
    }
    function solid(a,b,r,p,far) {
      const [x,y]=a,[u,v]=b;
      stroke(x,y,u,v,r,p[0]);
      stroke(x,y,u,v,r-1,p[far?1:2]);
      stroke(x-.4,y-.6,u-.4,v-.6,Math.max(0,r-2),p[far?2:3]);
      stroke(x-1,y-1,u-1,v-1,Math.max(0,r-3),p[far?3:4]);
      if(!far&&r>2)stroke(x-1,y-r+1,x+(u-x)*.48-1,y+(v-y)*.48-r+1,0,p[5]);
    }
    return {stroke,solid};
  }

  function smoke(c,art,a,trail,lean) {
    const {lo,hi,base}=art,root=(lo+hi)/2,r=(hi-lo)/2;
    const height=round(80-base+2.6*sin(a+.7));
    const ramp=['#111622','#16303e','#225062','#397580','#5fa3ab','#a0e3de'];
    let last=root;
    for(let i=0;i<=height;i++){
      const t=i/height, y=i+base;
      const x=root+sin(t*6.4-a)*t*8+sin(t*9-a*2)*t*2-t*(trail+lean*.65);
      const width=(r+.5)*(1-t)**.7;
      const l=round(Math.min(last,x)-width),h=round(Math.max(last,x)+width);
      c.fillStyle=ramp[0];c.fillRect(l,y,h-l+1,1);
      if(h-l>1){
        c.fillStyle=ramp[1];c.fillRect(l+1,y,h-l-1,1);
        for(let j=l+1;j<h;j++){
          const light=1-Math.abs((j-l)/(h-l)-.38-.12*sin(t*5+a))*1.6;
          c.fillStyle=ramp[Math.max(1,Math.min(5,round(light*5-t)))];
          c.fillRect(j,y,1,1);
        }
      }
      last=x;
    }
  }

  function paintArm(brush,pose,side,far) {
    const {stroke,solid}=brush;
    const {a,view,cloth,attack,rear,reach,grab,hurt,boo,calm,flee,lean,bob}=pose;
    const profile=view==='E',straight=view==='S'||view==='N';
    const sx=round(lean+(straight?side*17:far?13:profile?-8:-15));
    const sy=round(16+bob+(far?-2:1));
    const jitter=sin(a+side*1.1), sway=sin(2*a+.5*side);
    let hx=sx+side*(8+3*jitter),hy=sy+20+3*sway;
    if(!straight){hx+=(far?2:6);hy-=far?4:1;}
    if(grab){
      const xy=far?grab.hf:grab.hn;
      hx=xy[0]*2;hy=xy[1]*2;
    }else if(attack||reach){
      const target=straight?side*19:far?42:36;
      hx+=(side*11-6)*reach+(target-hx)*attack;
      hy-=(30+side*4)*reach+(view==='N'?29:rear?21:straight?-11:6)*attack;
    }else if(boo){
      hx=sx+side*(17+3*jitter);hy=sy-22+6*sway;
    }else if(hurt){
      hx+=hurt*(side*8-4);hy-=hurt*(15+side*6);
    }else if(calm){
      hx=side*6+(straight?0:14)+jitter;hy=sy+16+sway;
    }else if(flee){
      hx-=straight?0:19;hy+=side*3-3;
    }
    hx=Math.max(-46,Math.min(46,hx));
    const dx=hx-sx,dyHand=hy-sy,d=hypot(dx,dyHand)||1;
    // Keep the forearm short even on the first high reach. The hanging
    // spectral sleeve opens at the shoulder and leads the bend outwards.
    const reachLength=Math.min(14,d*.52);
    const bend=Math.sqrt(Math.max(0,14*14-reachLength**2));
    const swing=side*Math.max(-1,Math.min(1,dyHand/8));
    const ex=round(hx-dx/d*reachLength+swing*dyHand/d*bend+side*2+jitter);
    const ey=round(hy-dyHand/d*reachLength-swing*dx/d*bend+sway);
    const angle=atan2(hy-ey,hx-ex),u=cos(angle),v=sin(angle);
    const local=(l,z)=>[hx+u*l-v*z,hy+v*l+u*z];
    const L=hypot(hx-ex,hy-ey);
    const upper=hypot(ex-sx,ey-sy);
    if(upper>24){
      const shoulder=[sx+(ex-sx)*.36,sy+(ey-sy)*.36];
      solid([sx,sy],shoulder,7,cloth,far);
      solid(shoulder,[ex,ey],5,cloth,far);
      for(let j=0;j<3;j++){
        const k=.29+j*.14;
        const from=[sx+(ex-sx)*k,sy+(ey-sy)*k];
        const to=[from[0]+side*(9-j*1.5+jitter),from[1]+6+j];
        stroke(...from,...to,1,cloth[0]);
        stroke(...from,...to,0,cloth[3]);
      }
    }else solid([sx,sy],[ex,ey],5,cloth,far);
    const cuff=Math.min(L*.58,8);
    solid([ex,ey],local(-cuff,0),4,cloth,far);
    solid(local(-cuff,0),[hx,hy],3,bone,far);
    solid(local(-cuff,-3),local(-cuff,3),2,brass,far);
    stroke(...local(-cuff,-2),...local(-cuff,2),0,brass[far?3:5]);
    // The front fingers during abduction are drawn over the victim by ghDrawVictim.
    if(grab&&!far) return;
    const theta=grab?0:angle+(straight?side*.18:.1);
    const hand=(l,z)=>[hx+cos(theta)*l-sin(theta)*z,hy+sin(theta)*l+cos(theta)*z];
    const fold=grab?grab.k:calm?.92:boo?.12:.35+.18*jitter;
    const fan=boo?1.32:1;
    solid(hand(-1,0),hand(2,0),4,bone,far);
    for(let i=-1;i<=1;i++){
      const base=hand(1,i*2.35);
      const joint=hand(5.5-Math.abs(i),i*3.4*fan);
      const tip=hand(9-Math.abs(i)*1.5-fold*3,i*4.4*fan+side*(1+fold*2));
      stroke(...base,...joint,1,bone[0]);stroke(...joint,...tip,1,bone[0]);
    }
    for(let i=-1;i<=1;i++){
      const joint=hand(5.5-Math.abs(i),i*3.4*fan);
      const tip=hand(9-Math.abs(i)*1.5-fold*3,i*4.4*fan+side*(1+fold*2));
      stroke(...hand(1,i*2.35),...joint,0,bone[far?3:5]);
      stroke(...joint,...tip,0,bone[far?2:4]);
      stroke(...joint,...joint,0,bone[far?4:5]);
    }
    solid(hand(-1,side*2),hand(2,side*5),2,bone,far);
  }

  // Only this palm comes in front of the carried resident. Reuse the native
  // grip pivot and curl, with no second set of fingers on the body layer.
  const palms=new Map();
  function grip(c,x,y,face,k){
    const key=round(clamp(k)*19);
    if(!palms.has(key)){
      const palm=make(32,32),p=palm.getContext('2d');
      p.translate(12,16);
      const {stroke,solid}=painter(p),curl=key/19;
      solid([-3,0],[1,0],4,bone,false);
      solid([0,-2],[4,-5],2,bone,false);
      for(let i=-1;i<=1;i++){
        const knuckle=[8-Math.abs(i),i*(5-1.6*curl)];
        const tip=[13-Math.abs(i)-6*curl,knuckle[1]+2+curl*2];
        stroke(0,i*2.7,...knuckle,1,bone[0]);stroke(...knuckle,...tip,1,bone[0]);
        stroke(0,i*2.7,...knuckle,0,bone[4]);stroke(...knuckle,...tip,0,bone[3]);
        stroke(...knuckle,...knuckle,0,bone[5]);
      }
      palms.set(key,palm);
    }
    c.save();c.translate(x,y);c.scale(face,1);c.imageSmoothingEnabled=false;
    c.drawImage(palms.get(key),-6,-8,16,16);c.restore();
  }

  function frame(v,mood,f,rag='',view='SE',overVictim=false){
    v=v==='B'?'B':'A';
    if(!views.includes(view))view='SE';
    f=Math.min(19,Math.max(0,f|0));
    const key=[v,view,mood,f,rag,overVictim].join('|');
    if(frames.has(key))return frames.get(key);
    const art=model(v+view);
    const cv=make(W,H),c=cv.getContext('2d',{willReadFrequently:true});
    c.imageSmoothingEnabled=false;
    const t=f/19, a=PI*f/10, hurt=mood==='hurt'?sin(PI*t**.56):0;
    const grab=mood==='grab'?ghPoseLerp(t*GH_T[8]):mood==='carry'?ghPoseAt(8):null;
    const wind=mood==='atk'?ease(t/.33):0, thrust=ease((t-.33)/.26);
    const attack=wind*thrust*(1-ease((t-.59)/.41)), reach=wind*(1-thrust);
    const flee=mood==='flee',boo=mood==='boo',calm=mood==='calm';
    const rear=view==='N'||view==='NE',straight=view==='N'||view==='S';
    const bob=round(1.7*sin(a)+attack*(rear?-4:3)-reach*2-3*hurt);
    const lean=straight?0:round(grab?grab.lean:5*attack-3*reach-5*hurt+(flee?4:0));
    const cloth=v==='A'?green:blue;
    const brush=painter(c),pose={a,view,cloth,attack,rear,reach,grab,hurt,boo,calm,flee,lean,bob};
    c.translate(OX,OY);
    // Stagger the depths. Back views keep the far shoulder under the mantle;
    // a front view exposes both arms. The near forearm may cross the chest.
    if(!straight||rear)paintArm(brush,pose,1,true);
    if(view==='N')paintArm(brush,pose,-1,false);
    c.save();c.translate(lean,bob);
    smoke(c,art,a,flee&&!straight?10:0,lean);
    c.drawImage(art.mantle,art.x,art.y);
    // Preserve each ghost's original rag seed: brass stitches or a frayed seam.
    if(rag==='T1'){
      for(let j=0;j<3;j++){
        const x=-13+j*3,y=34+j*2;
        brush.stroke(x,y,x-2,y+3,0,brass[1]);
        brush.stroke(x,y-1,x-2,y+2,0,brass[4]);
      }
    }else if(rag==='T2'){
      for(let j=0;j<3;j++){
        const x=-9+j*5,y=42-j;
        const tip=[x-3+round(2*sin(a-j)),y+8+j*2];
        brush.stroke(x,y,...tip,1,cloth[1]);brush.stroke(x-1,y,...tip,0,cloth[3]);
      }
    }
    c.restore();
    // The cowl is rigid. Rotate about the neckline; the mantle covers the seam.
    c.save();
    c.translate(lean,10+bob);
    const nod=sin(a-.8)*.033+(straight?0:.10*attack-.073*reach-.09*hurt+(flee?.055:0)+(calm?.075:0));
    c.rotate(nod);
    c.drawImage(art.hood,art.x,art.y-10);
    c.restore();
    if(view==='S')paintArm(brush,pose,1,false);
    if(view!=='N')paintArm(brush,pose,-1,false);
    if(grab&&!overVictim){
      c.save();c.scale(2,2);
      grip(c,grab.hn[0],grab.hn[1],1,grab.k);
      c.restore();
    }
    {
      // Carve away cloth and smoke in small clusters, retaining a few cinders
      // at the last phase. Opacity in the world still belongs to the actor.
      const pixels=c.getImageData(0,0,W,H),d=pixels.data;
      const edge=OY+84-(v==='A'?134:123)*t;
      for(let y=0;y<H;y++)for(let x=0;x<W;x++){
        const j=(y*W+x)*4;
        d[j+3]=d[j+3]<128?0:255;
        if(!d[j+3])continue;
        if(hurt){
          d[j]+=round((245-d[j])*hurt*.41);
          d[j+1]+=round((196-d[j+1])*hurt*.2);
        }else if(mood==='die'){
          const noise=(((x>>1)*19+(y>>1)*37+((x>>2)*(y>>1))%17)%41)/41;
          if(y>edge+noise*11)d[j+3]=0;
          else if(y>edge-5+noise*9){d[j]=121;d[j+1]=205;d[j+2]=197;}
        }
      }
      c.putImageData(pixels,0,0);
    }
    frames.set(key,cv);
    if(frames.size>200)frames.delete(frames.keys().next().value);
    return cv;
  }
  window.FantasyGhostRig=Object.freeze({frame,facing,grip,views:Object.freeze(views),get size(){return frames.size;}});
})();
