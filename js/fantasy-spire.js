'use strict';
// A single footprint and doorway for the stronghold, its ruins and the act IV apparition.
(() => {
  if (!globalThis.FantasySpireBank || typeof atob !== 'function' || typeof foeTowerSprite !== 'function') return;
  const bank = window.FantasySpireBank, palette = atob(bank.palette);
  const versions = [];
  const centers = [[64,89,0,0],[51,88,0,0],[76,88,0,0],[64,126,0,0],
                   [64,168,0,0],[64,210,0,0],[38,142,0,0]];
  // Cut the gem at two pixels per world pixel. Integer facets keep the
  // intersections sharp at the tip and let individual glints survive 1x.
  const cuts = [];
  function amethyst(i) {
    if (cuts[i]) return cuts[i];
    const cv = mkCanvas(36,52), g = cv.getContext('2d');
    const a = i * Math.PI / 10, yaw = Math.round(3*Math.sin(a));
    const top=[17,0], base=[17,51], l=[1,17], r=[34,16], ll=[3,32], rr=[32,32];
    const p=[11+yaw,12], q=[24+yaw,13], u=[11+yaw,34], v=[24+yaw,33];
    const mid=[17+yaw,26], eye=[17+yaw,20];
    // Fill a convex facet with horizontal runs, no antialiased seams.
    function face(col,...points) {
      g.fillStyle=col;
      const ys=points.map(pt=>pt[1]);
      for(let y=Math.min(...ys),end=Math.max(...ys);y<=end;y++){
        let x0=36,x1=-1,last=points[points.length-1];
        for(const pt of points){
          const [x2,y2]=pt,[x3,y3]=last;
          if(y>=Math.min(y2,y3)&&y<=Math.max(y2,y3)&&y3!==y2){
            const x=Math.round(x2+(y-y2)*(x3-x2)/(y3-y2));
            x0=Math.min(x,x0);x1=Math.max(x,x1);
          }
          last=pt;
        }
        if(x1>=x0)g.fillRect(x0,y,x1-x0+1,1);
      }
    }
    function edge(col,from,to){
      const dx=to[0]-from[0],dy=to[1]-from[1],steps=Math.max(Math.abs(dx),Math.abs(dy));
      g.fillStyle=col;
      for(let j=0;j<=steps;j++)g.fillRect(from[0]+Math.round(dx*j/steps),from[1]+Math.round(dy*j/steps),1,1);
    }
    const bright=Math.cos(a)>.3;
    face('#f4d6ff',top,l,p); face('#ce8cff',top,p,q); face('#8244dd',top,q,r);
    face('#9f54ff',l,p,u); face('#6235ce',l,u,ll);
    face('#45197d',r,q,v); face('#6622af',r,v,rr);
    face(bright?'#a371ff':'#8c4ff7',p,q,eye); face('#ce9cff',p,eye,mid,u);
    face('#6a2ddd',q,eye,mid,v); face('#fcceff',eye,[mid[0]-4,24],mid);
    face('#ffc2ff',u,mid,v); face('#ec6eff',ll,u,base);
    face('#9535db',u,v,base); face('#4c1b96',v,rr,base);
    face('#4732a7',ll,[u[0],39],base); face('#77e0f9',ll,[6,31],[10,39]);
    face('#ca7bff',r,[29,21],rr); face('#ffa3ef',v,[30,33],base);
    edge('#fff7ec',top,p);edge('#f6cbff',p,q);edge('#ede8ff',p,l);
    edge('#fffaff',p,[u[0],bright?29:19]);edge('#aa81ff',q,v);
    edge('#eb8afd',u,base);edge('#ffeebf',l,[2,23]);edge('#a08aeb',rr,base);
    const rim=[top,l,ll,base,rr,r,top];
    for(let n=1;n<rim.length;n++)edge('#24133d',rim[n-1],rim[n]);
    const glint=bright?p:eye;
    g.fillStyle='#fffded';
    g.fillRect(glint[0]-3,glint[1]-1,7,2);g.fillRect(glint[0]-1,glint[1]-4,2,9);
    return cuts[i]=cv;
  }
  function jewel(c,ox,oy,t,beam) {
    const x=ox+this.cx,y=oy+this.tip-16+Math.round(3*Math.sin(2.2*t))*.5;
    c.save();c.imageSmoothingEnabled=false;c.globalCompositeOperation='lighter';
    if(beam>0){
      const light=c.createLinearGradient(0,y,0,y-360);
      light.addColorStop(0,'rgba(136,255,96,'+beam+')');light.addColorStop(1,'rgba(120,255,80,0)');
      c.fillStyle=light;c.fillRect(x-2,y-360,4,360);
    }
    const haze=c.createRadialGradient(x,y,3,x,y,27);
    haze.addColorStop(0,'rgba(184,75,254,'+(.48+.09*Math.sin(t*1.7))+')');
    haze.addColorStop(1,'rgba(119,52,232,0)');
    c.fillStyle=haze;c.fillRect(x-27,y-27,54,54);
    c.globalCompositeOperation='source-over';
    // Shards orbit on a tilted ellipse. Draw the far half before the gem.
    for(let pass=0;pass<2;pass++){
      for(let j=0;j<3;j++){
        const a=t*1.3+j*Math.PI*2/3,depth=Math.sin(a);
        if((depth>=0)!==!!pass)continue;
        const sx=x+Math.round(40*Math.cos(a))*.5,sy=y+Math.round(12*depth-6*Math.cos(a))*.5;
        c.fillStyle='#281842';c.fillRect(sx-2,sy-1.5,4,3);c.fillRect(sx-1,sy-3,2,6);
        c.fillStyle=j===1?'#48be86':'#995de9';c.fillRect(sx-1.5,sy-1,3,2);c.fillRect(sx-.5,sy-2.5,1,5);
        c.fillStyle=j===1?'#deff96':'#ffcefc';c.fillRect(sx-1,sy-1.5,1.5,2);
      }
      if(!pass)c.drawImage(amethyst(Math.floor(t*10)%20),x-9,y-13,18,26);
    }
    c.restore();
  }
  function decode(ruin) {
    const bytes=atob(ruin ? bank.ruin : bank.spire);
    const cv=mkCanvas(256,584), ctx=cv.getContext('2d');
    const stone=ctx.createImageData(256,584), lamp=ctx.createImageData(256,584);
    let at=0;
    for(let y=0;y<584;y++){
      const left=bytes.charCodeAt(at++), end=left+bytes.charCodeAt(at++);
      for(let x=left;x<end;x++){
        const idx=bytes.charCodeAt(at++)*3;
        if(!idx)continue;
        const r=palette.charCodeAt(idx),g=palette.charCodeAt(idx+1),b=palette.charCodeAt(idx+2);
        const j=(y*256+x)*4;
        // Only the green panes illuminate. Mullions, ivy and gold tracery keep their own colours.
        if(y<445 && y>145 && g>r*1.35 && g>b*1.12 && g>17){
          const k=Math.min(1,g/110);
          stone.data.set([6+12*k,12+28*k,20+22*k,255],j);
          lamp.data.set([30+170*k,124+128*k,63+74*k,255],j);
        }else stone.data.set([r,g,b,255],j);
      }
    }
    ctx.putImageData(stone,0,0);
    const mask=mkCanvas(256,584);
    mask.getContext('2d').putImageData(lamp,0,0);
    return {cv,W:128,H:292,cx:64,base:289,tip:8,wins:ruin?[]:centers,yD:ruin?99:67,
      jewel:ruin?null:jewel,
      panes(c,x,y,strength){
        if(!strength||ruin)return;
        c.save();c.imageSmoothingEnabled=false;c.globalAlpha*=Math.min(1,strength);
        c.drawImage(mask,70,146,90,300,x+35,y+73,45,150);c.restore();
      }
    };
  }
  foeTowerSprite = function(ruin) {
    const i=ruin?1:0;
    return versions[i] || (versions[i]=decode(i));
  };
})();
