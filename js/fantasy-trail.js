'use strict';
// A forest floor and a worn trail share the same world-space pigment.
// Ground is baked at native resolution in existing terrain bands. The path
// and its contact with doors are sampled on the same half-pixel lattice.
(() => {
  const {min,max,abs,floor,ceil,round,imul,sqrt,hypot}=Math;
  const clamp=x=>max(0,min(1,x));
  const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
  const shade=(a,d)=>[a[0]+d,a[1]+d,a[2]+d];
  const grass=[[29,65,48],[42,85,56],[57,104,59],[94,127,63]];
  const soil=[69,61,40],earth=[132,92,55],sill=[62,52,45];
  const stones=[[130,131,117],[127,125,106],[146,143,122],[128,128,115],
                [139,138,113],[148,143,116],[137,137,123],[147,140,119]];
  const buds=[[178,159,230],[235,216,254],[247,196,86]];
  function hash(x,y,k){
    let a=imul(x|0,73856093)^imul(y|0,19349663)^(Game.seed|0)^k;
    a=imul(a^(a>>>16),0x45d9f3b);
    a=imul(a^(a>>>16),0x85ebca6b);
    return(a^(a>>>16))>>>0;
  }
  function noise(x,y,k){
    const u=floor(x),v=floor(y);
    let a=x-u,b=y-v;
    a=a*a*(3-2*a);b=b*b*(3-2*b);
    return ((hash(u,v,k)*(1-a)+hash(u+1,v,k)*a)*(1-b)+
      (hash(u,v+1,k)*(1-a)+hash(u+1,v+1,k)*a)*b)/4294967296;
  }

  // Precompute horizontal weights and two rows of lattice values, not a
  // second full terrain texture. Bands may be visited in either direction.
  function field(width,dx,dy,salt){
    const weight=new Float32Array(width),index=new Uint16Array(width);
    const a=new Float32Array(ceil(width/dx)+2),b=new Float32Array(a.length);
    for(let x=0;x<width;x++){
      const u=(x+.5)/dx,i=floor(u),f=u-i;
      weight[x]=f*f*(3-2*f);index[x]=i;
    }
    let row=-1;
    return (out,wy)=>{
      const v=(wy+.5)/dy,j=floor(v),f=v-j,blend=f*f*(3-2*f);
      if(j!==row){
        for(let i=0;i<a.length;i++){
          a[i]=hash(i,j,salt)/4294967296;b[i]=hash(i,j+1,salt)/4294967296;
        }
        row=j;
      }
      for(let x=0;x<width;x++){
        const i=index[x],t=weight[x];
        out[x]=(a[i]+t*(a[i+1]-a[i]))*(1-blend)+(b[i]+t*(b[i+1]-b[i]))*blend;
      }
    };
  }
  const ramps={
    meadow:grass,
    forest:[[23,53,43],[34,71,49],[49,92,54],[77,112,56]],
    coast:[[40,79,61],[54,95,67],[74,115,74],[113,138,76]],
    swamp:[[32,52,43],[47,73,53],[62,84,53],[87,105,58]],
    steppe:[[87,85,44],[112,104,54],[142,126,64],[160,145,78]],
    mountain:[[52,66,54],[68,83,63],[85,100,72],[110,119,76]],
    cavern:[[51,48,46],[67,65,56],[81,76,66],[95,92,74]]
  };
  // Preserve the irregular sand, water and rock boundary. A diagonal shore
  // also needs a soft corner when the two cardinal neighbours are grass.
  const feather=Array.from({length:32},(_,p)=>smoothstep(1,13,p));
  function maskFor(tx,ty){
    const different=(x,y)=>inb(x,y)&&World.terrain[idx(x,y)]!==T_GRASS;
    let mask=0;
    for(let j=-1,k=1;j<=1;j++)for(let i=-1;i<=1;i++,k<<=1)
      if((i||j)&&different(tx+i,ty+j))mask|=k;
    return mask;
  }
  function featherAt(mask,x,y){
    let a=1;
    if(mask&2)a=min(a,feather[y]);
    if(mask&8)a=min(a,feather[x]);
    if(mask&32)a=min(a,feather[31-x]);
    if(mask&128)a=min(a,feather[31-y]);
    if(mask&1)a=min(a,feather[min(31,x+y)]);
    if(mask&4)a=min(a,feather[min(31,31-x+y)]);
    if(mask&64)a=min(a,feather[min(31,31-y+x)]);
    if(mask&256)a=min(a,feather[min(31,62-x-y)]);
    return a;
  }
  function* carpet(b,kind){
    const ctx=b.cv.getContext('2d',{willReadFrequently:true}),w=b.cv.width,h=b.cv.height;
    const im=ctx.getImageData(0,0,w,h),d=im.data;
    const ramp=ramps[kind]||grass,colors=[];
    for(let i=0;i<9;i++)colors.push(mix(ramp[floor(i/3)],ramp[floor(i/3)+1],i%3/3));
    const big=field(w,75,55,115),mid=field(w,19,12,37),fine=field(w,5,3,58);
    const broad=new Float32Array(w),patch=new Float32Array(w),mottle=new Float32Array(w);
    const first=b.y0>>5,edges=new Uint16Array(((b.y0+h+31>>5)-first)*MAP_W);
    for(let y=0;y<h;y++){
      const wy=y+b.y0,ty=wy>>5;
      if(!y||!(wy&31))for(let tx=0;tx<MAP_W;tx++)edges[(ty-first)*MAP_W+tx]=maskFor(tx,ty);
      big(broad,wy);mid(patch,wy);fine(mottle,wy);
      for(let tx=0;tx<MAP_W;tx++){
        if(World.terrain[idx(tx,ty)]!==T_GRASS)continue;
        const mask=edges[(ty-first)*MAP_W+tx],end=(tx+1)*32;
        for(let x=tx*32;x<end;x++){
          const a=mask?featherAt(mask,x&31,wy&31):1;
          if(!a)continue;
          const u=broad[x],v=patch[x],m=mottle[x];
          const rgb=colors[floor(clamp(.5+(u*.51+v*.30+m*.19-.48)*1.6)*8.999)];
          const chip=hash(floor((x+.5)/2.5),floor((wy+.5)/1.35),534);
          let dl=(hash(x,wy,214)%5-2)+(chip%7-3)*.84;
          if(chip%9===1&&v>.32)dl+=4;if(chip%7===1&&u<.56)dl-=4;
          if(v>.69&&m>.63)dl+=4;if(m<.13&&v<.34)dl-=4;
          const stain=max(0,(.29-m-v*.65)*2.7),o=(y*w+x)*4;
          for(let q=0;q<3;q++){
            const t=rgb[q]+stain*(earth[q]-rgb[q])+dl;
            d[o+q]+=a*(t-d[o+q]);
          }
        }
      }
      if(!(y&3))yield;
    }
    // Plants belong to world cells, including those just outside the band.
    // Always visit the same neighbours in the same order, clipping only ink.
    const temperate=kind==='meadow'||kind==='forest'||kind==='coast'||kind==='swamp';
    const base=shade(ramp[1],5);
    for(let ty=max(0,(b.y0>>5)-1);ty<=min(MAP_H-1,(b.y0+h)>>5);ty++){
      for(let tx=0;tx<MAP_W;tx++){
        if(!(tx&31))yield;
        if(World.terrain[idx(tx,ty)]!==T_GRASS)continue;
        const salt=hash(tx,ty,5783),count=temperate?12:14;
        for(let j=0;j<count;j++){
          const r=hash(salt,j,591),x=tx*32+(r&31),wy=ty*32+(r>>>6&31),y=wy-b.y0;
          if(y<0||y>=h||x===0||x+1>=w)continue;
          const i=(y*w+x)*4,delta=((r>>>14)&7)-3;
          if(maskForPixel(x,wy)<.9||maskForPixel(x+(r&1024?-1:1),wy)<.9)continue;
          for(let k=0;k<3;k++){
            d[i+k]-=8-delta;
            d[i+(r&1024?-4:4)+k]+=7+delta;
          }
        }
        for(let j=0;j<2;j++){
          const r=hash(salt,j,184),x=tx*32+(r&31),wy=ty*32+(r>>>6&31);
          const which=(r>>>13)%11;
          if(!temperate&&which<6)continue;
          const spec=which<2?fern:which<4?clover:which<9?stray:blades[j%4];
          const side=(r&2048)?1:-1,lit=(r>>>17)%16;
          const pal=[shade(base,-21),shade(base,-12),base,shade(base,10),shade(base,24),
            shade(ramp[3],8+lit),shade(ramp[3],27+lit),buds[(r>>>18)%3],[255,207,75]];
          stamp(x,wy,spec,pal,side);
        }
      }
    }
    function maskForPixel(x,wy){
      const tx=x>>5,ty=wy>>5;
      if(!inb(tx,ty)||World.terrain[idx(tx,ty)]!==T_GRASS)return 0;
      const mask=edges[(ty-first)*MAP_W+tx];
      return mask?featherAt(mask,x&31,wy&31):1;
    }
    function stamp(x,y,rows,pal,dir){
      for(let v=0;v<rows.length;v++)for(let u=0;u<rows[v].length;u++){
        const slot=rows[v].charCodeAt(u)-48;
        if(slot<0)continue;
        const xx=x+dir*floor((u-(rows[0].length>>1))*.58),wy=y+floor((v-rows.length+1)*.62);
        if(wy<b.y0||wy>=b.y0+h||xx<0||xx>=w||maskForPixel(xx,wy)<.94)continue;
        const p=((wy-b.y0)*w+xx)*4;
        for(let q=0;q<3;q++)d[p+q]=pal[slot][q];
      }
    }
    ctx.putImageData(im,0,0);
    if(temperate){
      if(atlasSeed!==Game.seed){atlasSeed=Game.seed;tufts.length=0}
      for(let i=0;i<64;i++)if(!tufts[i]){cluster(i);if(!(i&7))yield}
    }
  }
  const blades=[
    ['....4....','.3..4..3.','..3.3.4..','..2.323..','...212...','...00....'],
    ['.......4','..4...3.','...3..3.','4..324..','.3.22..3','..21123.','...010..'],
    ['..3....','...3.4.','.4.32..','..2213.','...00..'],
    ['.....4...','.33.4..4.','.4322.33.','..22132..','3..112.3.','.32012.2.','..10112..','...000...']
  ];
  const fern=['......6.........','.....54...6.....','..65.43..64.....','...343..54..56..','....33454.543...','65...424.343...6','.345.32324..453.','...331232.443...','.....212323.....','..00211111000...','.....0000.......'];
  const clover=['..54...65....','.5432.643..5.','..332.32.6545','....322..433.','.54..21.32...','533332132.65.','.33222123443.','...01111223..','...000000....'];
  const daisy=['....7....','..77877..','...878...','..77877..','....7....','..5.3....','..433.65.','...3243..','....22...','..00100..'];
  const stray=['......4.','..4..53.','..34.3..','.5.323.6','..32323.','...212..','...110..','..0000..'];


  // Fine fern fronds and little flowers are shared between cells. Never
  // allocate a 2x copy of the full map or change the plant pattern on pan.
  const tufts=[];
  let atlasSeed;
  function cluster(id){
    if(tufts[id])return tufts[id];
    const cv=mkCanvas(84,84),ctx=cv.getContext('2d'),im=ctx.createImageData(84,84);
    function paint(cx,cy,rows,pal,mirror){
      const offset=rows[0].length>>1;
      for(let v=0;v<rows.length;v++)for(let u=0;u<rows[v].length;u++){
        const k=rows[v].charCodeAt(u)-48;
        if(k<0)continue;
        const x=10+cx+(u-offset)*mirror,y=10+cy+v-rows.length+1;
        const p=(y*84+x)*4;
        for(let q=0;q<3;q++)im.data[p+q]=pal[k][q];
        im.data[p+3]=k>=7?255:k===0?143:206;
      }
    }
    const leaves=['....4.','...34.','2.3.2.','.223.1','..100.'];
    for(let i=0;i<24;i++){
      const r=hash(id,i,1995),x=r&63,y=(r>>>8)&63;
      const which=r>>>16,side=which&1?1:-1;
      const big=i<3,leaf=which%15;
      const shape=big?(leaf<6?fern:leaf<10?clover:leaf===10?daisy:stray):
        leaf<7?blades[leaf%4]:leaf===7?leaves:null;
      const tone=(which>>>6)%20,mid=[44+tone,82+tone,50];
      const pal=[[22,50,37],shade(mid,-17),mid,shade(mid,14),shade(mid,31),
        [109,147,69],[147,165,76],buds[which%3],[255,205,64]];
      if(shape)paint(x,y,shape,pal,side);
      else if(leaf===11)paint(x,y,['..3','.2.','0..'],[[56,48,29],null,[150,105,46],[185,142,65]],side);
      else paint(x,y,['.4.','232','.0.'],pal,side);
    }
    ctx.putImageData(im,0,0);
    return tufts[id]=cv;
  }
  function drawCarpet(c,band,cam,vw,vh){
    if(biomePal().snow||!['meadow','forest','coast','swamp'].includes(MapOpt.biome||'meadow'))return;
    if(atlasSeed!==Game.seed){atlasSeed=Game.seed;tufts.length=0}
    const left=max(0,floor((cam.x-5)/TILE)),right=min(MAP_W,ceil((cam.x+vw+5)/TILE));
    const top=max(0,floor((max(band.y0,cam.y)-5)/TILE));
    const bottom=min(MAP_H,ceil((min(band.y0+band.cv.height,cam.y+vh)+5)/TILE));
    c.save();c.imageSmoothingEnabled=false;
    c.beginPath();c.rect(0,band.y0,band.cv.width,band.cv.height);c.clip();
    for(let ty=top;ty<bottom;ty++)for(let tx=left;tx<right;tx++){
      if(World.terrain[idx(tx,ty)]!==T_GRASS||maskFor(tx,ty))continue;
      c.drawImage(cluster(hash(tx,ty,43)&63),tx*TILE-5,ty*TILE-5,42,42);
    }
    c.restore();
  }
  // Clip each segment to a half-pixel distance field, with a gutter for
  // sampling stone centres. A site outside this field never wraps to a new row.
  const extent=14,core=7;
  function distances(x,y,w,h,geometry){
    const d=new Float32Array(w*h).fill(1e6);
    const left=px=>max(0,floor((px-x)*2)),right=px=>min(w,ceil((px-x)*2));
    const top=py=>max(0,floor((py-y)*2)),bottom=py=>min(h,ceil((py-y)*2));
    for(const [a,b] of geometry.fills){
      const x0=left(a),x1=right(a+TILE),last=bottom(b+TILE);
      if(x0>=x1)continue;
      for(let j=top(b);j<last;j++)d.fill(0,j*w+x0,j*w+x1);
    }
    for(const [ax,ay,dx,dy,len] of geometry.segments){
      const x0=left(min(ax,ax+dx)-extent),x1=right(max(ax,ax+dx)+extent);
      const y0=top(min(ay,ay+dy)-extent),y1=bottom(max(ay,ay+dy)+extent);
      for(let j=y0;j<y1;j++){
        const py=y+(j+.5)/2-ay;
        for(let i=x0;i<x1;i++){
          const px=x+(i+.5)/2-ax,t=len?clamp((px*dx+py*dy)/len):0;
          const u=px-t*dx,v=py-t*dy,k=j*w+i;
          d[k]=min(d[k],u*u+v*v);
        }
      }
    }
    return d;
  }
  function sites(x,y,w,h,d){
    const col0=floor(x/9.4-.5)-1,col1=floor((x+w/2)/9.4)+1;
    const row0=floor(y/7.2)-1,row1=floor((y+h/2)/7.2)+1;
    const table=[],stride=col1-col0+1;
    for(let row=row0;row<=row1;row++)for(let col=col0;col<=col1;col++){
      const id=hash(col,row,285);
      const sx=(col+.5+(row&1)*.5)*9.4+((id%101)/100-.5)*5.7;
      const sy=(row+.5)*7.2+(((id>>>9)%100)/100-.5)*3.2;
      const i=floor((sx-x)*2),j=floor((sy-y)*2);
      const offset=i>=0&&i<w&&j>=0&&j<h?sqrt(d[j*w+i]):20;
      // Use the stone centre for its variant, so the colour cannot jump
      // part-way across one face when it straddles a region boundary.
      const v=hash(floor(sx/48),floor(sy/48),871)&7;
      table.push({x:sx,y:sy,id,offset,v});
    }
    return (col,row)=>table[(row-row0)*stride+col-col0];
  }
  function stone(x,y,d,c,at,forced,grain,dust){
    const row=floor(y/7.2),lump=(dust%7-3)*.07+(grain%5-2)*.07;
    let a,b,one=1e6,two=1e6;
    for(let r=row-1;r<=row+1;r++){
      const col=floor(x/9.4-.5*(r&1));
      for(let k=col-1;k<=col+1;k++){
        const z=at(k,r),dx=x-z.x,dy=y-z.y,ds=dx*dx+dy*dy;
        if(ds<one){two=one;b=a;one=ds;a=z}
        else if(ds<two){two=ds;b=z}
      }
    }
    const dx=x-a.x,dy=y-a.y,seed=a.id,v=forced??a.v;
    const tilt=(b.x-a.x)+(b.y-a.y)*1.5<0;
    const radial=sqrt(dx*dx*.64+dy*dy),gap=(two-one)*.5/hypot(b.x-a.x,b.y-a.y);
    const span=min(3.92+(seed%17)*.085,7.56-a.offset);
    const cut=min(gap+lump*.63-.26,span-radial+lump*.7);
    const tone=stones[(seed^v)&7],t=((seed>>>11)%13)-6;
    if(cut<-.24||span<1.28||seed%7===1){
      if(seed%7===1&&d<5&&radial<1.65+lump*.73)return mix(c,tone,radial<1.05 ? .66 : dy>0 ? .05 : .39);
      if(cut>-.75&&dy>0&&span>=1.28&&seed%7!==1)return shade(c,-21);
      return d+lump<6.67&&grain%17===2?shade(c,22):c;
    }
    const moss=(seed%5===0||v===2||d+lump>4.35)&&dust%7<3;
    if(cut<.31)return moss?shade(grass[1],grain%7-10):mix(sill,c,.36);
    if(cut<.87+(tilt?0:.35)){
      if(moss&&grain%4!==1)return shade(grass[2],grain%15-12);
      return shade(tone,tilt?38+t+grain%7:t-48+grain%9);
    }
    const plane=dy+.42*dx+(dust%5-2)*.28;
    let da=plane<-2.1?15:plane<-.38?8:plane<1.6?0:-11;
    if((v===3||seed%7===2)&&abs(dy*.56+dx-(grain%3)*.3)<.32&&dy<1.1)da-=23;
    if(moss&&cut<1.65&&grain%9===1)return shade(grass[3],11);
    return shade(tone,t+da+grain%7-3+(dust%5-2)*2);
  }

  // A soft edge is paint, not a wider route. At a gate compose only the
  // remaining opacity over the street. Otherwise two fringes make a dark bar.
  function* raster(x,y,width,height,geometry,forced,road,boxes=[]){
    const w=width*2,h=height*2,cv=mkCanvas(w,h),ctx=cv.getContext('2d');
    const im=ctx.createImageData(w,h),pixels=im.data;
    const d=distances(x,y,w,h,geometry);
    let approach,base;
    if(road){
      approach=d.slice();base=distances(x,y,w,h,road);
      for(let p=0;p<d.length;p++)d[p]=min(d[p],base[p]);
    }
    const at=sites(x,y,w,h,d);
    for(let j=0;j<h;j++){
      if((j&7)===7)yield;
      const wy=y+(j+.5)/2;
      for(let i=0;i<w;i++){
        const p=j*w+i;
        if((approach||d)[p]>=extent*extent)continue;
        const wx=x+(i+.5)/2;
        if(wx<0||wy<0||wx>=MAP_W*TILE||wy>=MAP_H*TILE)continue;
        const depth=sqrt(d[p]);
        if(base&&base[p]<=approach[p]&&approach[p]>core*core)continue;
        const chip=hash(floor(wx/2.5),floor(wy/1.35),534);
        const m=noise(wx/5,wy/3,58);
        const fringe=9.55+noise(wx/4.5,wy/3.5,70)*2.5+chip%5*.23+m;
        let opacity=clamp((fringe-depth)*.45);
        if(!opacity)continue;
        if(base&&depth>core){
          const below=clamp((fringe-sqrt(base[p]))*.45);
          opacity=below>=1?0:(opacity-below)/(1-below);
        }
        // No bleed into the working yard. Routing still uses the original
        // eight-pixel safety radius, even with a wider feathered edge.
        if(boxes.length){
          let clearance=100;
          for(const [l,t,r,b] of boxes){
            const u=max(l-wx,wx-r,0),v=max(t-wy,wy-b,0);
            clearance=min(clearance,u*u+v*v);
          }
          opacity*=clamp(clearance/1.6);
        }
        if(opacity<=0)continue;
        const patch=noise(wx/19,wy/12,37),grain=hash(floor(wx*1.17),floor(wy*1.3),67);
        const dust=hash(floor(wx*.58),floor(wy*.63),37);
        let dl=(hash(floor(wx),floor(wy),214)%5-2)+(chip%7-3)*.84;
        if(depth<4.4){dl+=8;if(abs(depth-3)<.66)dl-=10}
        dl-=clamp(1-abs(depth-7.5)/2.8)*17;
        if((chip%13===1||chip%13===3)&&depth>6.6)dl+=m>.6?17:-9;
        let c=shade(mix(soil,earth,clamp(.48+patch*.29+m*.43)),dl);
        if(depth<7.5)c=stone(wx,wy,depth,c,at,forced,grain,dust);
        else if(depth>8.6&&chip%19===2)c=mix(c,grass[2],.52);
        const k=p*4;
        pixels[k]=c[0];pixels[k+1]=c[1];pixels[k+2]=c[2];pixels[k+3]=255*opacity;
      }
    }
    ctx.putImageData(im,0,0);
    return {canvas:cv,x,y,width,height,d};
  }
  function tile(x,y,size,g,forced){
    const job=raster(x,y,size,size,g,forced);
    let result;do{result=job.next()}while(!result.done);
    const {canvas,d}=result.value;
    // Keep the original API of two native masks for snow and road tools.
    const pair=[mkCanvas(size,size),mkCanvas(size,size)];
    const ctx=pair.map(cv=>cv.getContext('2d'));
    ctx[1].imageSmoothingEnabled=false;
    ctx[1].drawImage(canvas,0,0,size,size);
    const face=ctx[1].getImageData(0,0,size,size),edge=ctx[0].createImageData(size,size);
    for(let j=0;j<size;j++)for(let i=0;i<size;i++){
      if(d[j*4*size+i*2]<=core*core)continue;
      const k=(j*size+i)*4;
      for(let q=0;q<4;q++){edge.data[k+q]=face.data[k+q];face.data[k+q]=0}
    }
    ctx[1].putImageData(face,0,0);ctx[0].putImageData(edge,0,0);
    pair.detail=mkCanvas(2*TILE,2*TILE);
    pair.detail.getContext('2d').drawImage(canvas,-ROAD_M*2,-ROAD_M*2);
    return pair;
  }
  function drawDetail(c,band,cam,vw,vh){
    const start=max(0,floor(cam.x/TILE)),end=min(MAP_W,ceil((cam.x+vw)/TILE));
    const top=max(band.y0/TILE,floor(cam.y/TILE)),bottom=min((band.y0+band.cv.height)/TILE,ceil((cam.y+vh)/TILE));
    c.save();c.imageSmoothingEnabled=false;
    for(let y=top;y<bottom;y++)for(let x=start;x<end;x++){
      const art=band.trail.get(idx(x,y));
      if(art)c.drawImage(art,x*TILE,y*TILE,TILE,TILE);
    }
    c.restore();
  }
  window.FantasyTrail={extent,carpet,raster,tile,drawDetail,drawCarpet};
})();
