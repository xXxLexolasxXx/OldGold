'use strict';
// Old Gold. Mountain silhouettes and seasonal mineral faces share the same 2x grid.

(() => {
  // Left edge, sunlit crest and right edge of a buttress at each elevation.
  // Broad steps leave room for the snow shelves and the overhanging lips.
  const spurs = [
    [[0,-3,0,3],[6,-8,2,7],[20,-13,1,16],[22,-18,-2,18],[34,-21,0,20],[40,-29,-5,24],[49,-30,-7,31],[60,-37,-11,32],[63,-37,-12,37],[82,-46,-6,42],[100,-50,-12,50]],
    [[0,-3,1,5],[5,-10,-1,8],[9,-14,-4,12],[21,-16,-7,14],[25,-18,-6,18],[28,-27,-8,20],[40,-29,-6,32],[47,-35,-5,36],[62,-39,-9,34],[66,-39,-12,40],[82,-44,-14,44],[100,-50,-18,50]],
    [[0,-8,4,9],[7,-14,1,18],[17,-16,3,19],[27,-19,0,22],[31,-27,-7,29],[43,-32,-5,30],[48,-35,-7,34],[57,-37,-8,36],[64,-36,-12,35],[74,-42,-14,44],[93,-46,-9,47],[100,-50,-11,50]],
    [[0,-3,0,5],[9,-10,2,8],[19,-22,-1,11],[22,-23,-5,15],[33,-28,-8,19],[37,-29,-12,26],[46,-34,-10,27],[56,-34,-13,31],[61,-41,-13,32],[78,-43,-15,43],[85,-47,-10,45],[100,-50,-18,50]]
  ];
  // x centre, top, width, foot, profile. Pairs of far and near ridges.
  const ranges = [
    [[69,27,51,90,3],[33,37,55,91,2],[46,3,76,94,0],[73,49,49,95,1],[26,61,46,96,3]],
    [[29,24,48,90,2],[66,19,58,87,0],[54,8,79,95,1],[22,52,39,94,2],[72,56,48,96,3]],
    [[30,17,46,91,0],[72,34,46,92,3],[57,4,64,94,2],[35,43,65,96,1],[81,67,33,96,0]],
    [[59,14,55,91,2],[28,32,49,94,1],[42,6,69,96,3],[73,37,48,93,0],[61,64,57,96,2]],
    [[64,18,57,92,0],[32,24,52,92,2],[45,5,75,95,3],[74,42,45,94,2],[40,51,63,97,1]],
    [[27,29,45,92,1],[54,8,74,90,3],[65,14,59,94,0],[35,43,61,97,0],[71,66,47,95,2]],
    [[28,18,46,87,0],[57,26,69,94,1],[63,6,57,95,3],[25,52,44,96,2],[53,44,64,95,1]],
    [[73,32,44,93,2],[47,18,75,92,3],[32,10,50,94,0],[65,43,64,94,2],[32,61,58,96,3]]
  ];
  // Mineral fissures are broken at the lips of the rock, with small
  // branching pockets. They are decorative; the crystal tiles are separate.
  const seams = {
    1:[[41,33],[36,41],[36,45],[29,48],[38,54],[41,59],[35,65],[33,71],[28,74]],
    3:[[52,39],[50,46],[55,52],[53,54],[45,56],[43,61],[37,65],[40,72],[35,79]],
    5:[[58,28],[54,32],[56,41],[61,47],[58,52],[58,61],[63,66],[55,71],[57,76]],
    7:[[37,28],[34,36],[40,42],[41,48],[45,51],[36,56],[32,64],[29,66],[32,71]]
  };
  const palette = [
    '000000','23232b','343540','454755','575b65','6f717b','838489','96958d','aeaa9a','c8c0aa','ded3b6','f7e6bf',
    '606f83','8194a7','a9bbcc','d3dfe4','eff4ef','fff9e6',
    '283327','414b2a','626c32','85943d','adba51',
    '59352a','8a4823','c97d29','efab32','ffdb56','fff2ae',
    '4b2d2c','803929','ad4d27','d0723e','f2984a','ffc682'
  ];
  const cache = new Map(), maxEntries = 48;
  let built = 0, bytes = 0;
  function paint(size,v,lv,land) {
    const S = MT_SIZES[size], W = S.w*2, H = S.h*2, base = H-18;
    const cv = document.createElement('canvas');
    cv.width=W; cv.height=H;
    const g=cv.getContext('2d'), out=g.createImageData(W,H);
    const data=new Uint8Array(W*H), rgba=new Uint8ClampedArray(palette.length*4);
    const ink=new Uint32Array(rgba.buffer), frame=new Uint32Array(out.data.buffer);
    for(let i=1;i<palette.length;i++){
      const n=parseInt(palette[i],16);
      rgba.set([n>>16,n>>8&255,n&255,255],i*4);
    }
    const rng=mulberry32(2323+v*971+S.k*37);
    const rand=(a,b)=>a+Math.floor(rng()*(b-a+1));
    const {round,min,max,abs}=Math;
    const snow=land==='cavern'?0:land==='winter'?0.59:MT_CAP_LEVELS[lv];
    const green=!['cavern','desert','winter'].includes(land);
    const ledges=[];
    function run(y,a,b,k){
      if(y>1 && y<H-2 && a<=b) data.fill(k,y*W+max(3,a),y*W+min(W-3,b+1));
    }
    function chip(x,y,r,h,light,grass,ore=0) {
      x=round(x); y=round(y); r=round(r); h=round(h);
      const pivot=rand(-r>>1,round(r*.42)), brow=max(1,round(h*.33));
      const skew=rand(-4,4)*.1, angle=rand(-4,4)*.1;
      for(let j=0;j<=h;j++){
        const d=j/h;
        const l=round(r*(j<brow?.28+.66*j/brow:1-.37*d)), t=round(r*(j<brow?.31+.59*j/brow:1-.39*d));
        const cx=x+round(j*skew),left=cx-l,right=cx+t;
        const cut=max(left,min(right,cx+pivot+round(angle*j)));
        const face=j<brow?3:j<h*.64?1:-1;
        const lit=ore?ore+face+2:min(11,light+face+1);
        run(y+j,left-1,right+1,ore||2);
        run(y+j,left,cut,lit);
        run(y+j,cut+1,right,ore?ore+face+1:max(2,light+face-1));
        if(j>=brow) run(y+j,round((cut+right)*.5),right,ore?ore+1:max(2,light-2));
        if(!ore&&r>4){
          if(j<.65*h)run(y+j,left,min(cut,left+1),min(10,lit+1));
          if(j>brow&&j<h*.75)run(y+j,cut-1,cut,max(2,light-2));
          if(j>brow&&j<h*.5)run(y+j,left,round(left*.65+cut*.35),max(3,light));
          if(j>brow&&j%3===0)run(y+j,left+1,min(cut,left+3),max(3,light-1));
        }
        if(j===0) run(y,left,cut,ore?ore+5:min(11,light+5));
      }
      if(grass){
        for(let i=-r+1;i<r*.57;i+=2){
          const yy=y+round(brow*abs(i/r))+rand(-1,1);
          const height=rand(1,i<-r*.5?6:3);
          for(let t=0;t<=height;t++)run(yy+t,x+i,x+i+2,green?(t===0?rand(20,22):t===height?18:19):t===0?16:14);
        }
      }
    }
    function ridge(spec,order) {
      const [cx,top,width,foot,shape]=spec;
      const X=round(cx*W/100), Y=round(top*base/100), w=width*W/100, h=round((foot-top)*base/100);
      const knots=spurs[shape].map(([z,l,c,r])=>[round(z*h/100),l,c,r]);
      // Stagger the skyline, even on the wide granite shoulders.
      knots[0]=[0,-1,0,1];
      knots.splice(1,0,[max(1,round(h*.025)),-4,-1,3]);
      const variation=rand(0,40);
      let band=0, wobble=0;
      const shelves=[];
      const rows=[];
      for(let j=0;j<=h;j++){
        while(j>=knots[band+1][0] && j<h)band++;
        const a=knots[band], b=knots[band+1], t=(j-a[0])/(b[0]-a[0]);
        const at=i=>round(X+(a[i]+t*(b[i]-a[i]))*w/100);
        wobble=max(-2,min(2,wobble+rand(-1,1)));
        const y=Y+j, l=at(1)+wobble, r=at(3)+round(wobble*.5), mid=at(2)+wobble;
        const L=mid-l,R=r-mid;
        const dim=(order<2?1:0)+(y>base*.75?1:0)+(y>base*.88?1:0);
        rows.push({l,mid,r,dim});
        run(y,l-2,r+2,1);
        run(y,l,r,max(2,4-dim));
        run(y,l,mid,max(3,7-dim));
        run(y,l,l+1,9-dim);
        run(y,r-1,r,5-dim);
        if(j>12 && L>8 && band && j===a[0] && (band+shape)%2===0){
          shelves.push([l+round(L*.32),y,round(L*.32),rand(4,8),6-dim,green&&y>base*.56]);
        }
        if(j>14 && R>22 && j===a[0] && band%3===0){
          shelves.push([mid+round(R*.64),y,round(R*.24),rand(5,9),4-dim,green&&y>base*.55]);
        }
      }
      // Fractured strata. Each slab has an inclined ledge, a broad facet
      // towards the light and a split face tucked under the previous slab.
      for(let side=0;side<2;side++) {
        const dir=side?1:-1;
        const amount=round(h*w/440);
        for(let i=0;i<amount;i++) {
          const j=rand(3,h-2), {mid,l,r,dim}=rows[j];
          const wide=side?r-mid:mid-l;
          if(wide<3)continue;
          const delta=rand(0,wide-2), x=mid+dir*delta;
          const len=rand(8,min(44,round(h*.44))), breadth=rand(3,min(23,round(wide*.65)+2));
          const light=rand(0,3)+(side?3:6)-dim;
          const lean=dir*rand(1,round(len*.48)),split=rand(20,65)/100;
          const splitX=rand(-4,6);
          for(let f=0;f<len&&j+f<=h;f++){
            const row=rows[j+f];
            const d=f/len, X=x+round(lean*d), b=round(breadth*(d<.16?.42+d*3.4:1.04-d*.65));
            const l=max(X-b,side?row.mid+1:row.l),r=min(X+b,side?row.r:row.mid);
            if(l>r)continue;
            const cut=min(r,max(l,round(X-b+2*b*(split+.2*d)+splitX)));
            const k=d<.09?2:d<.22?1:d>.88?-1:0;
            const yy=Y+j+f;
            run(yy,l,r,max(2,light+k));
            run(yy,cut,r,max(2,light+k-2));
            if(d<.58)run(yy,l,min(r,l+1),min(11,light+k+1));
            if(d<.09)run(yy,l,r,min(11,light+3));
          }
        }
      }
      // Broken rims and thin splits descending from the shelves.
      for(let j=0;j<=h;j++){
        const {mid,l,r,dim}=rows[j];
        const y=Y+j;
        if(j%17<=10)run(y,mid-1,mid,max(4,9-dim));
        for(let i=0;i<3;i++){
          const x=rand(l+1,r-2),idx=y*W+x;
          if(data[idx]>=4) run(y,x,x+rand(0,2),max(2,data[idx]-2));
        }
        if(snow && y<base*snow*1.5){
          for(let x=l;x<=r;x++){
            const z=x-X;
            const drop=.87+.23*Math.cos(z*.13+variation)+.14*Math.sin(z*.29)+.1*Math.sin(z*.06);
            if(y>=base*snow*drop+abs(z)*.16+4) continue;
            const k=data[y*W+x];
            data[y*W+x]=min(17,12+round((k-2)*.75));
          }
        }
      }
      for(const row of shelves){
        chip(...row);
        ledges.push(row);
      }
    }
    ranges[v].forEach(ridge);
    // Interlocking talus apron. Seek the actual foot under each column
    // so the distant spurs have no straight cut or floating lower edge.
    const toe=x=>base+round(7-13*abs(x/W-.5)+3*Math.sin(x*.19+v));
    for(let x=3;x<W-3;x++){
      let y=base;
      while(y>base*.74 && !data[y*W+x])y--;
      if(!data[y*W+x])continue;
      const end=toe(x)+rand(-2,2);
      for(;y<end;y++)data[y*W+x]=y>end-6?(green?18:2):3;
    }
    for(let row=0;row<3;row++){
      for(let x=round(W*.06);x<W*.95;){
        const r=min(x-3,W-x-4,rand(4,round(W*.047)));
        const y=toe(x)-round(base*(2-row)*.038)+rand(-6,1);
        const h=rand(round(r*.62),round(r*1.25));
        chip(x,y-h,r,h,rand(3,5),green&&rng()<.66);
        x+=round(1.08*r);
      }
    }
    if(seams[v]) {
      const k=v%4===1?23:29;
      const path=seams[v].map(([x,y])=>[round(x*W/100),round(y*base/100)]);
      for(let i=1;i<path.length;i++){
        const [a,b]=path[i-1],[u,z]=path[i];
        const direction=i%2?1:-1;
        let shift=0;
        for(let y=b;y<z;y++){
          shift=min(2,max(-2,shift+rand(-1,1)));
          const x=a+round((u-a)*(y-b)/(z-b))+shift;
          if((i%3===1&&y<b+4)||ledges.some(([l,t,r,h])=>abs(l-x)<r && y>=t-1 && y<=t+h+1))continue;
          const w=rand(2,2+S.k)+(i%3===0?1:0);
          run(y,x-w-2,x+w+2,k);
          run(y,x-w,x+w,k+1);
          run(y,x-w,x+1,k+3);
          if(y%13>3)run(y,x-1,x+1,k+4);
          if(y%8===5)chip(x+rand(-3,4),y,rand(2,6),rand(3,6),5,false,k);
          if(i%2===0&&y===b+1){
            for(let j=2;j<W*.048;j++)run(y+round(j*.53),x+j*direction,x+j*direction+1,k+rand(0,3));
          }
        }
      }
    }
    for(let i=0;i<W/5;i++) {
      const x=rand(9,W-9), y=base+round((1-abs(x/W-.5)*2)*7)+rand(-5,5);
      chip(x,y,rand(2,5),rand(2,4),rand(3,6),false);
    }
    for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){
      const p=y*W+x;
      if(data[p])frame[p]=ink[data[p]];
      else if(data[p-1]||data[p+1]||data[p-W]||data[p+W])frame[p]=ink[1];
    }
    g.putImageData(out,0,0);
    cv.rockArt = {size,v,lv,land};
    return cv;
  }

  function get(size,v,lv){
    const land=MapOpt.biome;
    const key=land+':'+lv+':'+size+v;
    let cv=cache.get(key);
    if(!cv){
      cv=paint(size,v,lv,land);
      built++;
      bytes+=cv.width*cv.height*4;
      if(cache.size>=maxEntries){
        const k=cache.keys().next().value, old=cache.get(k);
        bytes-=old.width*old.height*4;
        cache.delete(k);
      }
      cache.set(key,cv);
    }
    return cv;
  }
  function profile(m) {
    const salt=Math.imul(Math.floor(m.x),73)^Math.imul(Math.floor(m.y),313);
    return m.v+((salt>>>3)&1)*4;
  }
  // The world builder already warms the four source ids. Prepare both
  // silhouettes here, before the first pan to a previously unseen ridge.
  mtSprite=function(size,v){
    const level=mtCapLevel();
    if(v<4)get(size,v+4,level);
    return get(size,v,level);
  };
  mtCapSprite=get;
  // A crystal on a neighbouring row can be covered by the foot of a
  // nearer spur. Restore only the covered pixels in that spur, without
  // moving the deposit in front of trees, miners or buildings.
  const faces=new Map(), maxFaces=30;
  let faceWorld=null, faceBytes=0;
  function face(m,x,y,S) {
    const rock=get(m.size,profile(m),mtCapLevel());
    if(faceWorld!==MOUNTS){
      faces.clear();faceWorld=MOUNTS;faceBytes=0;
    }
    if(!World.crystal||!World.terrain)return rock;
    const depth=m.y/TILE+.12;
    let crystals='';
    const x0=Math.max(0,Math.floor((x-2)/TILE)),x1=Math.min(MAP_W-1,Math.floor((x+S.w+2)/TILE));
    const y0=Math.max(0,Math.floor(y/TILE)),y1=Math.min(MAP_H-1,Math.ceil(depth-1.3)-1);
    let list=null;
    for(let ty=y0;ty<=y1;ty++)for(let tx=x0;tx<=x1;tx++){
      const i=idx(tx,ty);
      if(World.crystal[i]&&World.terrain[i]===T_ROCK){
        if(!list)list=[];
        list.push([tx,ty,i]);crystals+=i+',';
      }
    }
    if(!list)return rock;
    const cached=faces.get(m);
    if(cached&&cached.rock===rock&&cached.crystals===crystals)return cached.cv;
    const cv=document.createElement('canvas');
    cv.width=rock.width;cv.height=rock.height;
    const c=cv.getContext('2d');
    c.drawImage(rock,0,0);
    c.globalCompositeOperation='source-atop';
    c.setTransform(2,0,0,2,-2*x,-2*y);
    for(const args of list)drawCrystalTile(c,...args);
    cv.rockArt=rock.rockArt;
    if(cached){
      faceBytes-=cached.cv.width*cached.cv.height*4;
      faces.delete(m);
    }
    faces.set(m,{rock,cv,crystals});
    faceBytes+=cv.width*cv.height*4;
    while(faces.size>maxFaces||faceBytes>6*1024*1024){
      const old=faces.keys().next().value;
      const {cv:prior}=faces.get(old);
      faceBytes-=prior.width*prior.height*4;
      faces.delete(old);
    }
    return cv;
  }
  drawMountain=function(c,m){
    const S=MT_SIZES[m.size],x=Math.round(m.x-S.w/2),y=Math.round(m.y-S.h+9);
    const cv=face(m,x,y,S);
    const smooth=c.imageSmoothingEnabled;
    c.imageSmoothingEnabled=false;
    c.drawImage(cv,x,y,S.w,S.h);
    c.imageSmoothingEnabled=smooth;
  };
  window.FantasyPublishedEnvironment.compose=function(members){
    const slices=new WeakMap();
    for(const m of members){
      const {w,h}=MT_SIZES[m.size];
      const b={x:Math.round(m.x-w/2),y:Math.round(m.y-h+9),w,h};
      slices.set(m,{b,cv:face(m,b.x,b.y,b)});
    }
    return {slices,members:members.length};
  };
  window.FantasyMountains={
    ready:Promise.resolve(), errors:[],
    stats(){return {built,entries:cache.size,bytes,maxEntries,faces:faces.size,faceBytes}}
  };
})();
