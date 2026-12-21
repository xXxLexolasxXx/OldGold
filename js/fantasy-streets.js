'use strict';
// Road presentation only. Native road cells, routing, anchors and decor stay native.
(() => {
 const native={shape:roadShape,mask:roadMaskCanvas,tile:drawRoadTile},cache=new Map(),RADIUS=7,EDGE=1,S=TILE+ROAD_M*2;
 const names=['Ровная мостовая','Мягкий скол','Мох в швах','Старая трещинка','Тёплый камень','Резная метка','Земляной шов','Лист у обочины'];
 const api=window.FantasyRoadArt={version:4,rasterScale:2,paintedWidth:16,coreWidth:14,variantNames:names,cache,native,ready:Promise.resolve(),errors:[],variantAt:(x,y)=>variant(x*TILE+16,y*TILE+16)};
 const hash2=(x,y,s=0)=>{let n=Math.imul(x|0,73856093)^Math.imul(y|0,19349663)^(Game.seed|0)^s;n=Math.imul(n^(n>>>16),0x45d9f3b);return(n^(n>>>16))>>>0;};
 const variant=(x,y)=>hash2(Math.floor(x/64),Math.floor(y/64),871)&7;
 const materials={
  flags:['Каменные плиты',[85,82,58],[104,99,76],[136,127,100],[167,153,117],[83,99,59]],
  earth:['Утоптанная тропа',[91,70,43],[118,90,54],[140,110,67],[169,137,86],[92,104,58]],
  sandstone:['Песчаник эльфов',[104,80,49],[129,99,62],[157,125,80],[182,151,103],[95,102,56]],
  slate:['Мшистый сланец',[56,65,58],[73,83,71],[89,103,91],[117,129,109],[91,106,58]],
 };
 const requested=typeof URLSearchParams==='function'&&typeof location!=='undefined'
  ?new URLSearchParams(location.search).get('roadArt'):null;
 const material=Object.hasOwn(materials,requested)?requested:window.FantasyTrail?'trail':'flags';
 const trail=material==='trail'?window.FantasyTrail:null;
 if(trail){
  api.inkRadius=trail.extent;
  api.variantNames=['Серый валун','Олива','Светлый скол','Трещинка','Охра','Сухая грань','Мшистый камень','Тёплый сланец'];
 }
 api.material=material;
 api.materials=Object.fromEntries(Object.entries(materials).map(([key,[label]])=>[key,label]));
 if(trail)api.materials.trail='Лесная тропа';
 function roadMaterial(wx,wy,dist,forced,stoneAt){
  const face=paving(wx,wy,dist,forced,stoneAt);
  if(dist<5.4||material!=='flags'&&material!=='sandstone')return face;
  return wornEdge(wx,wy,dist,face);
 }
 function paving(wx,wy,dist,forced,stoneAt){
  if(!material||material==='flags')return texture(wx,wy,dist,forced,stoneAt);
  const [_,seam,shade,base,light,moss]=materials[material];
  const noise=hash2(Math.floor(wx*2),Math.floor(wy*2),918),speckle=(noise%5)-2;
  const v=forced??variant(wx,wy);
  if(material==='earth'){
   const xx=Math.floor(wx/4),yy=Math.floor(wy/3),h=hash2(xx,yy,600);
   const dx=wx-xx*4-(.8+(h&3)*.6),dy=wy-yy*3-(.5+((h>>>2)&3)*.5);
   const stone=dx*dx/1.8+dy*dy<.85 && h%8 < (dist>4.4?5:2);
   if(stone)return shift(dy<-.15?light:shade,speckle);
   return shift(dist>6?shade:base,(h%5)-2+speckle+(v&1));
  }
  if(material==='sandstone'){
   // Uneven cut slabs laid into warm grit, with a lit top and a darker cut face.
   const yy=wy+Math.sin(wx/16)*1.3, row=Math.floor(yy/8), vY=yy-row*8;
   const xx=wx+(row&1)*6.5, cell=Math.floor(xx/13);
   const joint=i=>i*13+((hash2(i,row,415)%17)-8)*.35;
   const col=xx<joint(cell)?cell-1:xx>=joint(cell+1)?cell+1:cell;
   const h=hash2(col,row,451), left=joint(col), right=joint(col+1);
   const u=(xx-left)/(right-left), nick=(h%4)*.28;
   const skew=((h>>>6)%5-2)*.15;
   const dL=(xx-left)+(vY-4)*skew, dR=(right-xx)-(vY-4)*skew;
   const wave=((h>>>12)%5-2)*.48;
   const dT=vY-.28-u*wave, dB=8-vY+u*wave*.8;
   const margin=Math.min(dL,dR,dT,dB,(dL+dT)/1.5-nick,(dR+dB)/1.6-nick);
   const grit=(hash2(Math.floor(wx/2),Math.floor(wy/1.5),214)%5)-2;
   const cut=margin-((v===1||h%7===0)&&u<.28&&dB<1.9 ? .48 : 0);
   const tone=(h%13)-6+grit;
   if(cut<.44){
    if((v===2||h%13===1)&&u>.55&&vY>2)return shift(moss,grit);
    return shift(v===6?[127,94,58]:dL>1&&dR>1?[115,85,54]:seam,grit);
   }
   if(dB<1.45||dR<.94||cut<.62)return shift(shade,tone-8);
   if(dT<1.22||dL<.94)return shift(light,tone+(u<.6?14:4));
   // Sedimentary bands follow each block. Chisel marks stop before its bevel.
   const band=(vY-u*(skew*6+.65)+(h>>>8)%4);
   const grain=band%3<.68&&u<.75?7:band%3>2.42&&u>.26?-6:0;
   const plane=vY+u*2<3.4?12:vY-u*1.4>4.9?-10:0;
   return stoneFace(base,tone+plane+grain,v,h,(u-.5)*12,vY-4,cut);
  }
  const rowHeight=4.5, stoneWidth=15;
  const ry=wy;
  const row=Math.floor(ry/rowHeight);
  const offset=(row&1)*stoneWidth/2;
  const column=Math.floor((wx-offset)/stoneWidth),h=hash2(column,row,415);
  const x=wx-offset-column*stoneWidth,y=ry-row*rowHeight;
  const value=(h%5)-2+speckle;
  if(x<.45||y<.5)return shift((h+v)%5===0?moss:seam,value);
  if(y<1.15||x<1.05)return shift(light,value);
  if(y>rowHeight-.85||x>stoneWidth-.8)return shift(shade,value);
  return shift(base,value+(noise%29===0?5:0));
 }
 const shift=(rgb,amount)=>[rgb[0]+amount,rgb[1]+amount,rgb[2]+amount];
 // Local relief is locked to the same stone on a road and its doorstep.
 // The eight finishes share a value range, so no tile reads as a patch.
 function stoneFace(base,tone,v,h,x,y,edge){
  if(v===1&&edge<1.95&&x>0)tone-=9;
  if(v===2&&edge<1.88&&y>0)return shift([112,115,72],tone>>1);
  if(v===3&&h%3!==0&&x>-3.6&&x<1.9){
   const line=y+x*.52+(x<-.65 ? .48 : x<.52 ? -.42 : 0);
   if(Math.abs(line)<.38)tone-=28;
   else if(line>.38&&line<.92)tone+=9;
  }
  if(v===4)return [base[0]+tone+11,base[1]+tone+3,base[2]+tone-6];
  if(v===5){
   if((h&3)===0&&Math.abs(Math.abs(x)+Math.abs(y)*1.32-1.6)<.42)tone+=y<0?-22:15;
   else if(x<-.95&&x>-3.6&&y>-.5&&y<.35)tone-=10;
  }
  if(v===6&&edge<1.87&&y>-.3)tone-=8;
  if(v===7&&h%5===1&&Math.abs(x*1.2+y)<1.9&&Math.abs(x-y)<1.7)
   return y+x*.55<0?[171,146,69]:[131,116,54];
  return shift(base,tone);
 }
 // Broken edges, gravel and tufts are colour only, within the original mask.
 // Use world-space clusters, including on diagonals and across cache seams.
 function wornEdge(wx,wy,dist,face){
  const col=Math.floor(wx/4),row=Math.floor(wy/4),h=hash2(col,row,715);
  const x=wx-col*4,y=wy-row*4;
  const stone=material==='flags';
  const cut=5.5+(h%9)*.18+(x+y-4)*.105;
  if(dist<cut)return face;
  const green=(h>>>5)%7<3;
  if(green&&dist>6.35){
   // A grass blade catching the light next to a darker stem.
   if(x<1.6&&y<2.1||x>2&&x<3.35&&y>1&&y<2.7)return [117,127,61];
   return y<3?[80,96,46]:[69,80,40];
  }
  const dx=x-1.6-((h>>>10)&3)*.33,dy=y-1.5-((h>>>12)&3)*.34;
  const r=Math.abs(dx)+Math.abs(dy)*1.3;
  if(r<1.85&&(h&3)!==0){
   if(r>1.36)return stone?[80,72,48]:[98,74,45];
   if(dy+.35*dx<-.18)return stone?[152,141,100]:[170,132,81];
   return stone?[119,109,75]:[139,104,61];
  }
  if(dist<cut+.5&&dist<=RADIUS)return shift(face,-15);
  const soil=(h>>>9)%11-5;
  return shift(green?[89,91,47]:stone?[92,80,54]:[107,80,48],soil);
 }
 function verge(wx,wy) {
  const h=hash2(Math.floor(wx/5),Math.floor(wy/5),61);
  if(!material)return h%5===0?[82,94,59]:[89,84,63];
  const [,seam,,, ,moss]=materials[material];
  if(material==='sandstone'||material==='flags')return wornEdge(wx,wy,RADIUS+EDGE,seam);
  return shift(h%5<2?moss:seam,(h>>>5)%5-2);
 }
 api.entranceStamp=(tx,ty)=>{
  if(!material)return '';
  let stamp=0;
  const radius=trail?2:1;
  for(let y=ty-radius;y<=ty+radius;y++)for(let x=tx-radius;x<=tx+radius;x++)
   stamp=(stamp<<1)|Number(Boolean(isRoadAt(x,y)));
  return stamp;
 };
 const directions = [[1,0],[0,1],[-1,0],[0,-1]];
 const turnTrim = 12;
 function roadTurn(x,y) {
  const neighbors = directions.filter(([dx,dy])=>isRoadAt(x+dx,y+dy));
  if (neighbors.length !== 2) return null;
  const [[ax,ay],[bx,by]] = neighbors;
  if (ax*bx+ay*by !== 0 || isRoadAt(x+ax+bx,y+ay+by)) return null;
  return neighbors;
 }
 function graph(x,y) {
  const segments=[],fills=[];
  const add=(x,y,dx,dy,radius=RADIUS)=>segments.push([x,y,dx,dy,dx*dx+dy*dy,radius]);
  const turns=new Map();
  const turn=(a,b)=>{
   const key=a+':'+b;
   if(!turns.has(key))turns.set(key,roadTurn(a,b));
   return turns.get(key);
  };
  for(let yy=y-1;yy<=y+1;yy++)for(let xx=x-1;xx<=x+1;xx++){
   if(!isRoadAt(xx,yy))continue;
   const px=(xx+.5)*TILE,py=(yy+.5)*TILE;
   if(isRoadAt(xx+1,yy)&&isRoadAt(xx,yy+1)&&isRoadAt(xx+1,yy+1))fills.push([px,py]);
   const corner=turn(xx,yy);
   if(corner){
    const [[ax,ay],[bx,by]]=corner;
    let lastX=px+ax*turnTrim,lastY=py+ay*turnTrim;
    for(let i=1;i<=6;i++){
     const t=i/6,u=1-t;
     const X=px+(u*u*ax+t*t*bx)*turnTrim,Y=py+(u*u*ay+t*t*by)*turnTrim;
     add(lastX,lastY,X-lastX,Y-lastY);
     lastX=X;lastY=Y;
    }
   }else add(px,py,0,0);
   for(const [dx,dy] of [[1,0],[0,1],[1,1],[1,-1]]){
    if(!isRoadAt(xx+dx,yy+dy))continue;
    if(dx&&dy){
     const a=Boolean(isRoadAt(xx+dx,yy)), b=Boolean(isRoadAt(xx,yy+dy));
     if(a||b)continue;
     add(px,py,dx*TILE,dy*TILE);
    }else{
     const start=corner?turnTrim:0,end=turn(xx+dx,yy+dy)?turnTrim:0;
     add(px+dx*start,py+dy*start,dx*(TILE-start-end),dy*(TILE-start-end));
    }
   }
  }
  return {segments,fills};
 }
 function distance2(px,py,{segments,fills}){
  for(const [x,y] of fills)if(px>=x&&px<=x+TILE&&py>=y&&py<=y+TILE)return 0;
  let best=Infinity;
  for(const [x,y,dx,dy,length] of segments){
   const t=length?Math.max(0,Math.min(1,((px-x)*dx+(py-y)*dy)/length)):0;
   const X=px-x-t*dx,Y=py-y-t*dy;
   best=Math.min(best,X*X+Y*Y);
  }
  return best;
 }
 roadShape=function(c,x,y,px,py,grow){
  const {segments,fills}=graph(x,y),ox=px-x*TILE,oy=py-y*TILE;
  c.beginPath();
  for(const [ax,ay] of fills)c.rect(ax+ox,ay+oy,TILE,TILE);
  for(const [ax,ay,dx,dy,length,radius] of segments){
   const r=Math.max(.5,radius+(grow||0)*.5),X=ax+ox,Y=ay+oy;
   c.moveTo(X+r,Y);c.arc(X,Y,r,0,Math.PI*2);
   if(!length)continue;
   const len=Math.sqrt(length),nx=-dy/len*r,ny=dx/len*r;
   pathPolyCW(c,[[X+nx,Y+ny],[X+dx+nx,Y+dy+ny],[X+dx-nx,Y+dy-ny],[X-nx,Y-ny]]);
   c.moveTo(X+dx+r,Y+dy);c.arc(X+dx,Y+dy,r,0,Math.PI*2);
  }
 };
 const stoneSeeds=new Map();let stoneSeedTag=null;
 function stone(col,row){if(stoneSeedTag!==Game.seed){stoneSeedTag=Game.seed;stoneSeeds.clear();}const key=col+':'+row;if(stoneSeeds.has(key))return stoneSeeds.get(key);const h=hash2(col,row,493),p={x:col*12+(row&1)*6+6+((h&255)/255-.5)*3,y:row*10+5+(((h>>>8)&255)/255-.5)*2.5,h};stoneSeeds.set(key,p);if(stoneSeeds.size>4096)stoneSeeds.delete(stoneSeeds.keys().next().value);return p;}
 function texture(wx,wy,dist,forced,stoneAt=stone){
  const row=Math.floor(wy/10);
  let first=Infinity,second=Infinity,A=null,B=null;
  for(let r=row-1;r<=row+1;r++){
   const col=Math.floor((wx-(r&1)*6)/12);
   for(let k=col-1;k<=col+1;k++){
    const p=stoneAt(k,r),dx=wx-p.x,dy=wy-p.y,d=dx*dx+dy*dy;
    if(d<first){second=first;B=A;first=d;A=p;}
    else if(d<second){second=d;B=p;}
   }
  }
  const nx=B.x-A.x,ny=B.y-A.y;
  const edge=(second-first)/(2*Math.hypot(nx,ny));
  const dx=wx-A.x,dy=wy-A.y,h=A.h,v=forced??variant(A.x,A.y);
  const warm=h%5===0, delta=(h%13)-6;
  const moss=v===2||h%11===0;
  const grit=hash2(Math.floor(wx/1.5),Math.floor(wy/1.5),350);
  const cut=edge-((v===1||h%7===2)&&(grit&3)===1 ? .54 : 0);
  if(cut<.42)return moss&&dy>0?[74,82,47]:v===6?[106,84,55]:[79,70,53];
  const lit=nx+ny*1.55<0;
  if(cut<(lit?1.18:1.52)){
   if(moss&&dy>0&&dx>-.5)return shift([99,109,61],delta);
   if(lit)return shift(warm?[190,161,116]:[178,169,132],delta);
   return shift(warm?[111,85,57]:[94,87,68],delta);
  }
  const pitch=((h>>>12)%7-3)*.14;
  const facet=dy+dx*pitch+((grit>>>4)%3-1)*.4;
  const face=facet<-1.65?12:facet<-.4?6:facet>1.65?-10:0;
  const chisel=(grit%7)-3+((grit>>>8)%11===0&&dy<0?8:0);
  return stoneFace(warm?[151,132,94]:[137,130,101],delta+face+chisel,v,h,dx,dy,cut);
 }
 // A walker cuts across the inside of a turn. Add worn soil underneath
 // the transparent verge, leaving the stone path and its width untouched.
 function trailShoulder(pair,x,y){
  const turns=roadChamfers(x,y);
  if(!turns.length)return;
  const tile=mkCanvas(2*TILE,2*TILE),g=tile.getContext('2d');
  const img=g.createImageData(tile.width,tile.height),data=img.data;
  for(const [cx,cy,sx,sy] of turns){
   const vx=(cx+(sx>0?1:0))*TILE,vy=(cy+(sy>0?1:0))*TILE;
   const left=x*TILE===vx?0:TILE,top=y*TILE===vy?0:TILE;
   const seed=hash2(vx,vy,275),offset=(seed%13)-6;
   for(let j=top;j<top+TILE;j++)for(let i=left;i<left+TILE;i++){
    const wx=x*TILE+(i+.5)/2,wy=y*TILE+(j+.5)/2;
    const u=(wx-vx)*sx,v=(wy-vy)*sy;
    const chip=hash2(Math.floor(wx/2.5),Math.floor(wy/1.35),534);
    const r=Math.hypot(u,v);
    const edge=hash2(Math.floor(wx/3.5),Math.floor(wy/3),215);
    const d=Math.max(r-5,(u+v)*.63+Math.min(3,r*.26));
    // Feet sit up to six pixels below a route point. Leave room for
    // the final pixel snap, especially when zoomed out to half size.
    const tread=Math.min(15.5-r,11-u-v)+(chip%7-3)*.15;
    const fringe=8.8+(chip%7-3)*.39+(edge%5-2)*.49-d;
    const a=Math.min(.93,Math.max(fringe*.28,tread*.20));
    if(a<=0)continue;
    const grain=hash2(Math.floor(wx),Math.floor(wy),214);
    const t=(grain%5-2)+(chip%7-3)*2-8*(1-a);
    const p=(j*tile.width+i)*4;
    data[p]=111+t;data[p+1]=84+t;data[p+2]=48+t;data[p+3]=255*a;
    if(seed%4){
     const px=u-offset,py=(v+offset-1)*sy;
     const cut=Math.abs(px)+Math.abs(py)*1.3+(grain%3)*.19;
     if(cut<2.1){
      const tone=cut>1.65?-27:py<-.15?23:0;
      data[p]=118+tone;data[p+1]=105+tone;data[p+2]=79+tone;
     }
    }
   }
  }
  g.putImageData(img,0,0);
  for(const target of [pair.detail,pair[0]]){
   const c=target.getContext('2d');
   c.save();c.imageSmoothingEnabled=false;c.globalCompositeOperation='destination-over';
   if(target===pair.detail)c.drawImage(tile,0,0);
   else{
    c.drawImage(tile,ROAD_M,ROAD_M,TILE,TILE);
    c.globalCompositeOperation='destination-out';c.drawImage(pair[1],0,0);
   }
   c.restore();
  }
 }
 function pair(x,y,forced){
  const blocked=trail&&!isRoadAt(x,y)&&(!inb(x,y)||World.bmap[idx(x,y)]||World.terrain[idx(x,y)]!==T_GRASS);
  const key=[Game.seed,x,y,api.entranceStamp(x,y),!!blocked,forced??'world'].join(':');
  if(cache.has(key))return cache.get(key);
  const geometry=graph(x,y),ox=x*TILE-ROAD_M,oy=y*TILE-ROAD_M;
  if(trail){
   const output=trail.tile(ox,oy,S,geometry,forced);
   if(!blocked)trailShoulder(output,x,y);
   cache.set(key,output);
   if(cache.size>384)cache.delete(cache.keys().next().value);
   return output;
  }
  const fine=[mkCanvas(S*2,S*2),mkCanvas(S*2,S*2)];
  const contexts=fine.map(cv=>cv.getContext('2d')),images=contexts.map(c=>c.createImageData(S*2,S*2));
  for(let py=0;py<S*2;py++)for(let px=0;px<S*2;px++){const wx=ox+(px+.5)/2,wy=oy+(py+.5)/2,d2=distance2(wx,wy,geometry);if(d2>(RADIUS+EDGE)**2)continue;const o=(py*S*2+px)*4;
   const d=Math.sqrt(d2);let rgb;if(d2<=RADIUS*RADIUS){rgb=roadMaterial(wx,wy,d,forced);for(let k=0;k<3;k++)images[1].data[o+k]=rgb[k];images[1].data[o+3]=255;}else{rgb=verge(wx,wy);for(let k=0;k<3;k++)images[0].data[o+k]=rgb[k];images[0].data[o+3]=255;}}
  const output=fine.map((cv,i)=>{contexts[i].putImageData(images[i],0,0);const out=mkCanvas(S,S),c=out.getContext('2d');c.imageSmoothingEnabled=false;c.drawImage(cv,0,0,S,S);return out;});cache.set(key,output);if(cache.size>384)cache.delete(cache.keys().next().value);return output;
 }
 roadMaskCanvas=function(x,y,grow,cobbles){return pair(x,y)[cobbles?1:0];};
 // The native renderer still owns road invalidation and canvas allocation.
 function paintRoadTile(c,x,y,px,py){
  c.save();
  try{
   c.beginPath();c.rect(px,py,TILE,TILE);c.clip();c.clearRect(px,py,TILE,TILE);
   const p=pair(x,y);
   if(p.detail){
    const band=TERR.rb[Math.floor(y/TBAND)];
    (band.trail??=new Map()).set(idx(x,y),p.detail);
   }
   c.imageSmoothingEnabled=false;
   c.drawImage(p[0],px-ROAD_M,py-ROAD_M);c.drawImage(p[1],px-ROAD_M,py-ROAD_M);
  }finally{c.restore();}
  return true;
 }
 drawRoadTile=function(x,y){
  if(native.tile.length>=3)return native.tile(x,y,(c,px,py)=>paintRoadTile(c,x,y,px,py));
  // A previously cached terrain.js does not accept a replacement painter.
  const result=native.tile(x,y);
  if(!TERR.ready||(!World.road[idx(x,y)]&&!diagBands(x,y).length&&!roadChamfers(x,y).length))return result;
  const band=TERR.rb[Math.floor(y/TBAND)];
  if(!band)return result;
  return paintRoadTile(band.cv.getContext('2d'),x,y,x*TILE,y*TILE-band.y0);
 };
 api.sample=(x,y,v)=>pair(x,y,v);api.clear=()=>cache.clear();
 // Pixel grid, seed material and edge colors are shared with the main road.
 function* paintApproachRows(points, obstacles) {
  const widthRadius = RADIUS + EDGE;
  const [gateX,gateY]=points[0];
  const tx=Math.floor(gateX/TILE),ty=Math.floor(gateY/TILE);
  const adjoiningRoad=material&&isRoadAt(tx,ty)?graph(tx,ty):null;
  const padding=trail?trail.extent:widthRadius;
  const x = Math.floor(Math.min(...points.map(point => point[0])) - padding);
  const y = Math.floor(Math.min(...points.map(point => point[1])) - padding);
  const width = Math.ceil(Math.max(...points.map(point => point[0])) + padding) - x;
  const height = Math.ceil(Math.max(...points.map(point => point[1])) + padding) - y;
  const bezier = (a, b, c, t) => (1-t)**2 * a + 2*(1-t)*t*b + t*t*c;
  const around = ([wx, wy], radius) => obstacles.some(([left, top, right, bottom]) => {
   const dx = Math.max(left - wx, 0, wx - right);
   const dy = Math.max(top - wy, 0, wy - bottom);
   return dx*dx + dy*dy < radius*radius;
  });
  const route = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
   const prev = points[i - 1], corner = points[i], next = points[i + 1];
   const inLength = Math.hypot(prev[0]-corner[0], prev[1]-corner[1]);
   const outLength = Math.hypot(next[0]-corner[0], next[1]-corner[1]);
   if (!inLength || !outLength) continue;
   const trim = Math.min(9, inLength * .43, outLength * .43);
   const a = corner.map((value, j) => value + (prev[j] - value) * trim / inLength);
   const c = corner.map((value, j) => value + (next[j] - value) * trim / outLength);
   const samples = Math.ceil(trim * 4);
   const curve = Array.from({length:samples+1}, (_, s) => corner.map((value,j) => bezier(a[j],value,c[j],s/samples)));
   if (curve.some(point => around(point, widthRadius+.5))) route.push(corner);
   else route.push(...curve);
  }
  route.push(points.at(-1));
  if(trail){
   const segments=[];
   for(let i=1;i<route.length;i++){
    const [ax,ay]=route[i-1],dx=route[i][0]-ax,dy=route[i][1]-ay;
    segments.push([ax,ay,dx,dy,dx*dx+dy*dy]);
   }
   const art=yield* trail.raster(x,y,width,height,{segments,fills:[]},undefined,adjoiningRoad,obstacles);
   return {canvas:art.canvas,x,y,width,height};
  }
  const canvas = mkCanvas(width * 2, height * 2);
  const context = canvas.getContext('2d');
  const image = context.createImageData(canvas.width, canvas.height);
  // A segment can colour only the pixels inside its expanded bounds. Retain
  // squared distances in double precision so stone and edge pixels match.
  const distances = new Float64Array(canvas.width * canvas.height);
  distances.fill(Infinity);
  for (let i = 1; i < route.length; i++) {
   const [ax, ay] = route[i-1], [bx, by] = route[i];
   const dx = bx-ax, dy = by-ay, length = dx*dx + dy*dy;
   const left = Math.max(0, Math.floor((Math.min(ax,bx) - widthRadius - x)*2));
   const top = Math.max(0, Math.floor((Math.min(ay,by) - widthRadius - y)*2));
   const right = Math.min(canvas.width, Math.ceil((Math.max(ax,bx) + widthRadius - x)*2));
   const bottom = Math.min(canvas.height, Math.ceil((Math.max(ay,by) + widthRadius - y)*2));
   for (let row = top; row < bottom; row++) {
    const py = y + (row + .5)/2 - ay, offset = row*canvas.width;
    for (let col = left; col < right; col++) {
     const px = x + (col + .5)/2 - ax;
     const t = length ? Math.max(0, Math.min(1, (px*dx + py*dy)/length)) : 0;
     const qx = px-t*dx, qy = py-t*dy, at = offset+col;
     const distance = qx*qx + qy*qy;
     if (distance < distances[at]) distances[at] = distance;
    }
    if ((row & 3) === 3) yield;
   }
  }
  // Adjacent half-pixels repeatedly sample the same nine Voronoi sites.
  const firstCol = Math.floor((x-6)/12)-1, lastCol = Math.floor((x+width)/12)+1;
  const firstRow = Math.floor(y/10)-1, lastRow = Math.floor((y+height)/10)+1;
  const stride = lastCol-firstCol+1, sites = [];
  for (let row = firstRow; row <= lastRow; row++) {
   for (let col = firstCol; col <= lastCol; col++) sites.push(stone(col,row));
  }
  const stoneAt = (col,row) => sites[(row-firstRow)*stride+col-firstCol];
  const pixels = image.data;
  for (let row = 0; row < canvas.height; row++) {
   for (let col = 0; col < canvas.width; col++) {
    const distance = distances[row*canvas.width+col];
    if (distance > widthRadius**2) continue;
    const wx = x + (col + .5)/2, wy = y + (row + .5)/2;
    // An overlapping outline must not draw a dark cap across the public road.
    if(adjoiningRoad&&distance>RADIUS**2&&Math.abs(wx-gateX)<TILE&&Math.abs(wy-gateY)<TILE&&
       distance2(wx,wy,adjoiningRoad)<=RADIUS**2)continue;
    // At a junction the base road already under the verge is interior stone.
    // Shade the combined surface without touching either path or alpha mask.
    let depth=Math.sqrt(distance);
    if((material==='flags'||material==='sandstone')&&depth>=5.4&&depth<=RADIUS&&
       adjoiningRoad&&Math.abs(wx-gateX)<TILE&&Math.abs(wy-gateY)<TILE)
     depth=Math.min(depth,Math.sqrt(distance2(wx,wy,adjoiningRoad)));
    const color = distance <= RADIUS**2 ? roadMaterial(wx,wy,depth,undefined,stoneAt) : verge(wx,wy);
    const at = (row * canvas.width + col) * 4;
    pixels[at] = color[0]; pixels[at+1] = color[1]; pixels[at+2] = color[2]; pixels[at+3] = 255;
   }
   if ((row & 3) === 3) yield;
  }
  context.putImageData(image, 0, 0);
  return { canvas, x, y, width, height };
 }
 api.paintApproachRows = paintApproachRows;
 api.paintApproach = (points, obstacles) => {
  const job = paintApproachRows(points, obstacles);
  let result;
  do { result = job.next(); } while (!result.done);
  return result.value;
 };

})();

function faPropRect(c,x,y,w,h,color) {
  c.fillStyle=color;
  c.fillRect(Math.round(x*2)/2,Math.round(y*2)/2,Math.round(w*2)/2,Math.round(h*2)/2);
}

function faStoneFoot(c, x, y, w = 8) {
  const l=x-w/2,r=x+w/2;
  poly(c, [[l-1,y-1],[l,y-3],[r-1,y-4],[r+1,y],[r-1,y+1],[x-1,y+2],[l-1,y+1]], '#3d4239');
  poly(c, [[l,y-2],[l+1,y-3],[r-1,y-4],[r-.5,y-2],[x,y-.5],[l,y]], '#6e7060');
  faPropRect(c,l+1,y-2.5,Math.max(1,w-3),.5,'#a09d82');
  faPropRect(c,l+.5,y,Math.min(3,w/2),.5,'#7f8b53');
  faPropRect(c,x+.5,y+.5,Math.max(1,w/2-1.5),.5,'#55564a');
}

function faTimber(c,x,y,w,h,style=0) {
  const warm=['#90613e','#816046','#a57546','#755741','#875638'][style];
  poly(c,[[x,y+.5],[x+.5,y],[x+w-.5,y],[x+w,y+.5],[x+w,y+h-.5],[x+w-.5,y+h],[x+.5,y+h],[x,y+h-.5]],'#3c2b20');
  faPropRect(c,x+.5,y+.5,w-1,h-1,warm);
  faPropRect(c,x+1,y+.5,w-2,.5,'#cc9b61');
  faPropRect(c,x+1,y+h-1,w-2,.5,'#694632');
  for(let i=2;i<w-2;i+=5){
    faPropRect(c,x+i,y+1.5,Math.min(2,w-i-1),.5,'#a97c52');
    if(h>3)faPropRect(c,x+i+.5,y+2.5,.5,.5,'#5e3d2b');
  }
}

drawGothicLamp = function (c, x, y, v, lit, ph, glowStep) {
  c.save(); c.imageSmoothingEnabled = false;
  shadowAt(c, x+2, y, 6.5);
  faStoneFoot(c,x,y,12);faStoneFoot(c,x,y-2.5,7.5);
  const side = v % 2 ? -1 : 1, lx = x+side*7, ly = y-28;
  // A carved and tapered pillar with an iron scroll rising from the upper collar.
  poly(c,[[x-3.5,y-3],[x-3.5,y-7],[x-2.5,y-11],[x-2,y-25],[x-3.5,y-28],
    [x-3.5,y-31],[x+3.5,y-31],[x+3.5,y-28],[x+2,y-25],[x+2.5,y-11],[x+3.5,y-7],[x+3.5,y-3]],'#35271f');
  poly(c,[[x-3,y-5],[x-2,y-10],[x-1.5,y-25],[x-3,y-29],[x-1,y-29],
    [x,y-25],[x,y-10],[x-1,y-5]],'#997249');
  faPropRect(c,x-1.5,y-22,1,10,'#62472e');faPropRect(c,x-1,y-21.5,.5,9,'#bd9057');
  faTimber(c,x-4,y-9,8,3);
  faTimber(c,x-4,y-30,8,2.5);
  const hook=[[0,-27],[2,-29],[2,-33],[4,-36],[7,-37],[10,-36],[11,-34],
    [10,-32],[8.5,-31.5],[7,-32.5],[7,-34.5],[8.5,-34.5],[8.5,-33.5],[9.5,-34.5],
    [9,-35.5],[7,-35.5],[4.5,-34.5],[3.5,-29.5],[.5,-26.5]];
  poly(c,hook.map(([dx,dy])=>[x+dx*side,y+dy]),'#252a25');
  faPropRect(c,x+side*4,y-35,2,.5,'#9b8b67');faPropRect(c,x-.5,y-29,1,1,'#bd995d');
  if (lit) glow(c, lx, ly+3, 15, '255,191,92', 0.16+(glowStep??Math.sin(Game.time*5+ph)*5)*0.005);
  // A full copper lantern with two faces and a hanging lower finial.
  poly(c,[[lx-6,ly+.5],[lx-3,ly-2],[lx,ly-6],[lx+2,ly-3],[lx+6,ly-.5],
    [lx+5.5,ly+1],[lx+5.5,ly+8],[lx+3.5,ly+10],[lx+1,ly+10.5],[lx,ly+12],
    [lx-1.5,ly+10.5],[lx-4.5,ly+10],[lx-5.5,ly+8],[lx-5.5,ly+1.5]],'#392821');
  poly(c,[[lx-5,ly],[lx,ly-5.5],[lx+5,ly-.5],[lx+2,ly],[lx-.5,ly-1]],'#ab6e45');
  poly(c,[[lx-5,ly],[lx,ly-5.5],[lx-1,ly-1]],'#d79a5d');
  faPropRect(c,lx-5,ly+.5,10.5,1,'#c0874f');
  poly(c,[[lx-4.5,ly+2],[lx-.5,ly+1.5],[lx-.5,ly+9],[lx-3.5,ly+8.5]],lit?'#edaf51':'#8fa49d');
  poly(c,[[lx+.5,ly+1.5],[lx+4.5,ly+2],[lx+4,ly+8],[lx+.5,ly+9]],lit?'#b76b39':'#516d69');
  faPropRect(c,lx-.5,ly+1,1,8.5,'#654128');faPropRect(c,lx-4,ly+9,8,.5,'#b7804d');
  if(lit) faPropRect(c,lx-2.5,ly+3,1.5,4,Math.sin(Game.time*6+ph)>0?'#ffedb6':'#f3c978');
  else faPropRect(c,lx-3.5,ly+2.5,1,4.5,'#bbc6b0');
  c.restore();
};

drawBench = function(c, px, py, o) {
  const seats=benchSeats(o),w=[12,20,29][seats-1],x=px+16-w/2,y=py+24,style=(o.v||0)%5;
  c.save(); shadowAt(c, px+17, y, w/2);
  // The gap in the carved back is transparent, like the openings in the arms.
  const mid=x+w*.5, arch=w*.28;
  const crest=[[x-.5,y-10.5],[x-.5,y-15.5],[x+2,y-18],[mid-arch,y-17.5],
    [mid-1.5,y-15.5],[mid+1.5,y-15.5],[mid+arch,y-17.5],[x+w-2,y-18],
    [x+w+.5,y-15.5],[x+w+.5,y-10.5],[x+w-1,y-8.5],[x+1,y-8.5]];
  const opening=[[mid-arch,y-12],[mid-arch+1.5,y-13.5],[mid+arch-1.5,y-13.5],
    [mid+arch,y-12],[mid+arch-1,y-10.5],[mid-arch+1,y-10.5]];
  c.beginPath();
  for(const outline of [crest,opening]){
    c.moveTo(...outline[0]);
    for(const point of outline.slice(1))c.lineTo(...point);
    c.closePath();
  }
  c.fillStyle=['#936643','#896044','#a7754a','#825940','#956044'][style];
  c.fill('evenodd');
  for(let i=0;i<crest.length;i++){
    const a=crest[i],b=crest[(i+1)%crest.length];
    pline(c,...a,...b,i>1&&i<8?'#d6ad70':'#4f372a',.75);
  }
  faPropRect(c,mid-arch+1,y-10,arch*2-2,.5,'#bf9159');
  poly(c,[[x-.5,y-6.5],[x+w-.5,y-6.5],[x+w+1.5,y-4.5],[x+w+1.5,y-2.5],
    [x+w,y-2],[x-1.5,y-2],[x-1.5,y-5]],'#483023');
  faPropRect(c,x-1,y-5.5,w+1.5,1,'#d4a265');
  faPropRect(c,x-1,y-4.5,w+2,1.5,'#a37143');
  faPropRect(c,x,y-3,w,.5,'#714a32');
  for(const side of [-1,1]){
    const end=side<0?x:x+w;
    const curl=[[-1,0],[-1.5,-1],[-.5,-2.5],[1,-3.5],[2,-5.5],[1.5,-6.5],[-.5,-7],
      [-1.5,-8.5],[-1,-10.5],[.5,-11.5],[3,-11.5],[4,-10],[4,-8],[2.5,-8],
      [2.5,-10],[.5,-10],[0,-8.5],[2.5,-7.5],[3.5,-6],[2.5,-3],[.5,-1.5],[1,0]];
    poly(c,curl.map(([dx,dy])=>[end+dx*side,y+dy]),'#374846');
    const light=[[.5,-10.5],[2.5,-10.5],[3.25,-9.5],[3.25,-8.5],[2,-6.5],[2.5,-5.5],[1.5,-3.5],[0,-2]];
    for(let i=1;i<light.length;i++){
      const a=light[i-1],b=light[i];
      pline(c,end+a[0]*side,y+a[1],end+b[0]*side,y+b[1],'#afad8b',.75);
    }
    faPropRect(c,end-1,y-.5,2,.5,'#777961');
  }
  for(let k=0;k<seats;k++){
    const xx=x+(k+.5)*w/seats;
    faPropRect(c,xx-.5,y-4,1,.5,'#715338');
  }
  c.restore();
};

drawBin = function(c, px, py, o) {
  const x=px+16,y=py+24;
  shadowAt(c,x+1,y,8);faStoneFoot(c,x,y,10);
  poly(c,[[x-6,y-13],[x+6,y-13],[x+8,y-10],[x+8.5,y-6],[x+7,y-3.5],
    [x+4,y-1],[x-4,y-1],[x-7.5,y-4],[x-8.5,y-7],[x-8,y-11]],'#493125');
  poly(c,[[x-6,y-12],[x+4.5,y-12],[x+6.5,y-9],[x+6.5,y-5.5],
    [x+4,y-2],[x-4,y-2],[x-7,y-5],[x-7,y-9]],'#98613f');
  poly(c,[[x-5,y-11],[x-1,y-12],[x,y-8],[x-1.5,y-2.5],[x-5,y-4],[x-6.5,y-7]],'#c58c59');
  poly(c,[[x-8,y-9],[x-4,y-8],[x+4,y-8],[x+8,y-9],[x+8,y-7.5],
    [x+4,y-6.5],[x-4,y-6.5],[x-8,y-7.5]],'#48524a');
  faPropRect(c,x-4,y-8,7,.5,'#9c9f7a');
  ellipse(c,x,y-13,8.5,3.5,'#4a5248');
  ellipse(c,x-.5,y-13.5,7.5,2.5,'#899483');
  ellipse(c,x,y-13.5,5.5,1.5,'#2d2b25');
  faPropRect(c,x-5,y-12,9,.5,'#c0a578');
  if(o.g>.65){
    poly(c,[[x-4,y-13],[x-3,y-16],[x-1,y-15],[x+1,y-16.5],[x+2.5,y-14.5],[x+4,y-13]],'#ac9269');
    faPropRect(c,x+1,y-15,2,1,'#7c8a54');
  }
};

drawBed = function(c, px, py, o) {
  const x=px+16,y=py+23;
  shadowAt(c,x+1,y,13,3.5);
  for(const dx of [-9,8])faStoneFoot(c,x+dx,y,5);
  poly(c,[[x-13,y-3],[x-9,y-8],[x+9,y-8],[x+13,y-5],[x+12,y+1],
    [x+8,y+3],[x-10,y+3],[x-13,y]],'#48463e');
  poly(c,[[x-13,y-3],[x-9,y-8],[x+9,y-8],[x+13,y-5],[x+9,y-2],[x-10,y-1]],'#b3a88a');
  poly(c,[[x-10,y-3.5],[x-8,y-6.5],[x+8,y-6.5],[x+10,y-5],[x+7,y-3],[x-8,y-2.5]],'#4f4630');
  poly(c,[[x-10,y-.5],[x+9,y-1.5],[x+12,y-3.5],[x+11,y+.5],[x+8,y+2],[x-10,y+2]],'#837a67');
  for(const [dx,dy] of [[-9,0],[-5,1],[1,0],[5,1],[8,-1]]){
    faPropRect(c,x+dx,y+dy,2,.5,'#c5b79c');faPropRect(c,x+dx+1,y+dy+.5,1,.5,'#666a4a');
  }
  for(let k=0;k<7;k++) {
    const xx=x-9+k*3, yy=y-7-(k*7+(o.v||0))%5;
    faPropRect(c,xx,yy,1,y-yy-4,'#567747'); faPropRect(c,xx-1,yy+2,3,1,'#7c9754');
    const col=['#d4b36f','#bb839d','#9da9c3'][((o.v||0)+k)%3];
    poly(c,[[xx-1.5,yy],[xx-1,yy-1.5],[xx,yy-2],[xx+1,yy-1.5],[xx+1.5,yy],[xx,yy+1]],col);
    faPropRect(c,xx-.5,yy-1,1,.5,'#f0dca3');
  }
};

drawCrateObj = function(c,px,py,o) {
  const x=px+9,y=py+12; shadowAt(c,px+17,py+25,9);
  poly(c,[[x,y+3],[x+11,y],[x+18,y+4],[x+18,y+12],[x+7,y+15],[x,y+11]],'#3f2e24');
  poly(c,[[x+.5,y+3],[x+11,y+.5],[x+17.5,y+4],[x+7,y+6.5]],'#b68f58');
  poly(c,[[x+.5,y+4],[x+6.5,y+7],[x+6.5,y+14],[x+.5,y+10.5]],'#715037');
  poly(c,[[x+7.5,y+7],[x+17.5,y+4.5],[x+17.5,y+11.5],[x+7.5,y+14.5]],'#9b724a');
  for(const h of [0,2.5,5]){
    pline(c,x+8,y+8+h,x+17,y+5.5+h,'#72513a',.5);
    pline(c,x+1,y+5+h,x+6,y+7.5+h,'#593d2b',.5);
  }
  poly(c,[[x+7.5,y+12],[x+16.5,y+5],[x+17.5,y+6],[x+8.5,y+13.5]],'#513a2e');
  poly(c,[[x+7.5,y+7.5],[x+8.5,y+6.5],[x+17.5,y+10],[x+16.5,y+11.5]],'#c09b60');
  pline(c,x+2,y+5,x+6,y+12,'#ad8454',1);
  faPropRect(c,x+6.5,y+6,1.5,8.5,'#514b39');
  faPropRect(c,x+16.5,y+5,1,7,'#514b39');
  for(const dx of [8,16])faPropRect(c,x+dx,y+8,.5,.5,'#c9b37e');
};

const faOldMagicObj = drawMagicObj;
drawMagicObj = function(c,px,py,o) {
  c.save(); c.translate(px+16,py+24); c.scale(.85,.85); c.translate(-px-16,-py-24);
  faOldMagicObj(c,px,py,o); c.restore();
};

// A section of carved oak rail, on the same half-pixel lattice as the houses.
// Joined sections share their pier. The next tile paints it over both rails.
drawFenceObj = function(c,px,py,{v,vert,prev,next}) {
  c.save();
  c.translate(px,py);
  c.scale(.5,.5);
  const ink='#321e19', dark='#553023', oak='#8d4928', light='#c67736', gold='#f5b858';
  const cap=['#596e31','#a34a24','#436255','#875027','#6d3951'][v];
  const glint=['#a7ac47','#ee8435','#8caf78','#d88934','#c17668'][v];
  function rect(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h);}
  function diamond(x,y,r,color){
    for(let i=-r;i<=r;i++){
      const n=r-Math.abs(i);
      rect(x-n,y+i,n*2+1,1,color);
    }
  }
  function foot(x,y){
    rect(x-8,y-1,19,4,'#221b1380');
    rect(x-6,y+3,16,2,'#24190d45');
    rect(x-6,y-5,13,7,'#2d2723');rect(x-7,y-3,15,4,'#2d2723');
    rect(x-6,y-3,12,3,'#55453a');rect(x-5,y-5,10,3,'#866b50');
    rect(x-5,y-4,6,2,'#c7a375');rect(x-6,y-2,4,2,'#a1825e');
    rect(x+1,y-2,2,2,'#785741');rect(x+4,y-4,2,3,dark);
    rect(x-8,y-1,2,2,'#344222');rect(x-7,y-3,1,3,'#99a446');
    rect(x-5,y-1,3,2,'#5d7823');rect(x-4,y-2,2,2,'#bcaa40');
  }
  function pier(x,y) {
    foot(x,y);
    rect(x-5,y-28,11,24,ink);
    rect(x-4,y-27,9,22,dark);rect(x-4,y-26,6,20,oak);
    rect(x-4,y-26,2,18,light);rect(x-4,y-25,1,11,'#e69645');
    rect(x-1,y-23,1,3,'#a75d2e');rect(x+2,y-14,1,7,light);
    rect(x-2,y-13,1,5,dark);rect(x+3,y-20,1,6,'#673321');
    for(const dy of [-26,-9]){
      rect(x-6,y+dy,13,4,ink);rect(x-5,y+dy+1,11,2,'#764127');
      rect(x-5,y+dy+1,7,1,gold);rect(x-4,y+dy+2,8,1,light);
      rect(x+4,y+dy+1,1,1,'#c68546');
    }
    diamond(x,y-17,5,ink);diamond(x,y-17,4,light);diamond(x,y-17,3,'#704022');
    diamond(x,y-17,2,glint);rect(x-1,y-18,2,1,'#ffde83');
    // Tapered, shingled cap with a copper finial and turned lip.
    for(let i=0;i<9;i++){
      const n=Math.min(8,i+1),top=y-36+i;
      rect(x-n,top,n*2+1,1,ink);
      if(i){
        rect(x-n+1,top,n*2-1,1,cap);
        rect(x-n+1,top,Math.min(n,3),1,glint);
        if(i>2)rect(x+2,top,n-2,1,'#40281e');
        if(i===5||i===8)rect(x-n+1,top,n*2-1,1,dark);
      }
    }
    rect(x-8,y-28,17,2,ink);rect(x-7,y-28,13,1,light);rect(x-6,y-28,6,1,gold);
    diamond(x,y-36,3,ink);diamond(x,y-36,2,light);rect(x-1,y-37,2,2,gold);
  }
  const a=prev?0:vert?20:7,b=next?64:vert?54:57;
  if(!vert){
    rect(a,46,b-a,5,'#29170e45');
    rect(a+3,51,b-a-3,2,'#29170e29');
    // Back braces sit beneath the carved face of the upper and lower rails.
    for(let x=a;x<b;x++){
      const t=(x-a)/(b-a);
      const plank=(y,w)=>{
        rect(x,y,w,6,ink);rect(x,y+1,w,3,oak);
        rect(x,y+1,w,1,light);rect(x,y+4,w,1,dark);
      };
      if(v===0||v===2)plank(23+Math.round(t*14),1);
      if(v===1||v===2)plank(37-Math.round(t*14),1);
      if(v===3||v===4){
        const tooth=Math.abs((t*4)%2-1);
        plank(23+Math.round(tooth*13),1);
      }
      const top=18+Math.round(Math.abs(.5-t)*8);
      for(const y of [top,36]){
        rect(x,y,1,8,ink);rect(x,y+1,1,5,oak);
        rect(x,y+1,1,1,gold);rect(x,y+2,1,1,light);
        if((x+v+y)%15<7)rect(x,y+4,1,1,y===36?dark:light);
        rect(x,y+6,1,1,dark);
      }
    }
    const mid=Math.round((a+b)/2);
    if(v===2||v===4){diamond(mid,32,5,ink);diamond(mid,32,4,light);diamond(mid,32,3,cap);diamond(mid,32,1,gold);}
    for(const x of [a+9,b-9])for(const y of [25,39]){
      diamond(x,y,2,ink);diamond(x,y,1,'#ca7831');rect(x-1,y-1,2,1,'#f8c46a');
    }
    pier(a,46);if(!next)pier(b,46);
  }else{
    // Depth view: a narrow projected top face, lighter near edge and
    // individual tenons. Do not rotate a front view flat onto the ground.
    rect(28,a,14,b-a,'#29170e56');
    rect(39,a+2,5,b-a-2,'#29170e2b');
    pier(32,a);
    rect(29,a-8,8,b-a,ink);rect(30,a-7,5,b-a-3,oak);
    rect(31,a-6,2,b-a-4,light);
    for(let y=a;y<b;y++){
      const off=Math.round(2*Math.sin((y-a)*Math.PI/(b-a)));
      rect(27-off,y-22,11,1,ink);rect(28-off,y-22,8,1,oak);
      rect(28-off,y-22,2,1,gold);rect(30-off,y-22,3,1,light);
      if((y+v*5)%21<10)rect(32-off,y-22,1,1,oak);
      if((y-a)%16<4){
        rect(27-off,y-22,11,1,ink);
        if((y-a)%16===1)rect(28-off,y-22,8,1,gold);
        if((y-a)%16===2)rect(28-off,y-22,7,1,cap);
      }
    }
    if(!next)pier(32,b);
  }
  c.restore();
};

// Match the approved building layers: author in world coordinates, rasterize at
// 2x, then present through the map's existing nearest-neighbour/overview policy.
// Wrap only paint functions. Growth clipping and night morphs stay with the
// native drawStreetObj/drawDecorObj, outside this graphics-only layer.
(() => {
  const cache = new Map();
  // Bounds relative to the requested anchor. Keep a transparent gutter so
  // filtering and growth clips behave exactly as in the larger surface.
  const PROP=[-4,3,41,29], FENCE=[-5,-21,43,59], LAMP=[-2,-24,48,56], MAGIC=[-16,-40,64,80];
  const script=typeof URL==='function'&&typeof document==='object'&&document.currentScript?.src;
  const errors=[];
  let grove=null;
  const ready=script&&typeof Image==='function'?(async()=>{
    try{
      const atlas=new Image();
      atlas.src=new URL('../assets/fantasy/lunar-street-props.png',script).href;
      await atlas.decode();
      if(atlas.naturalWidth!==792||atlas.naturalHeight!==100)throw Error('Unexpected roadside atlas dimensions');
      grove=atlas;
      cache.clear();
      return true;
    }catch(error){errors.push(error.message);return false;}
  })():Promise.resolve(false);
  let baking, scratch;
  function groveSprite(c,index,x,y,flip=false){
    c.save();c.imageSmoothingEnabled=false;
    c.translate(x,y);
    if(flip)c.scale(-1,1);
    c.drawImage(grove,index*88,0,88,100,-22,-47,44,50);
    c.restore();
  }
  function present(c,cv,x,y,bounds) {
    const [left,top,w,h]=bounds, smoothing=c.imageSmoothingEnabled;
    if(smoothing!==R.smooth)c.imageSmoothingEnabled=R.smooth;
    c.drawImage(cv,x+left,y+top,w,h);
    if(smoothing!==R.smooth)c.imageSmoothingEnabled=smoothing;
  }
  function surface(bounds) {
    return mkCanvas(bounds[2]*2,bounds[3]*2);
  }
  function painter(cv,x,y,bounds) {
    const g=cv.getContext('2d');
    g.setTransform(2,0,0,2,(-x-bounds[0])*2,(-y-bounds[1])*2);
    g.imageSmoothingEnabled=false;
    return g;
  }
  function clearFull(g,x,y) {
    const [left,top,w,h]=MAGIC;
    g.clearRect(x+left,y+top,w,h);
  }
  function bakeAt(x,y) {
    if(!baking)baking=surface(MAGIC);
    const g=painter(baking,x,y,MAGIC);
    clearFull(g,x,y);
    return g;
  }
  function cropped(bounds) {
    const cv=surface(bounds), g=cv.getContext('2d');
    g.imageSmoothingEnabled=false;
    g.drawImage(baking,(bounds[0]-MAGIC[0])*2,(bounds[1]-MAGIC[1])*2,cv.width,cv.height,0,0,cv.width,cv.height);
    return cv;
  }
  function drawProp(c,x,y,key,paint,o,index) {
    let cv=cache.get(key);
    if(!cv){
      const g=bakeAt(x,y);
      if(grove){
        shadowAt(g,x+16,y+24,index===3?13:index===2||index===5?10:7);
        groveSprite(g,index,x+16,y+24);
        if(index===4&&o.g>.65){
          poly(g,[[x+11.5,y+8],[x+12.5,y+4],[x+15,y+1],[x+17,y+3],[x+19.5,y+2.5],[x+21.5,y+5.5],[x+20,y+8]],'#4b3b28');
          faPropRect(g,x+13.5,y+3.5,3,2,'#e3c08a');
          faPropRect(g,x+16.5,y+4.5,2.5,2,'#91a459');
          faPropRect(g,x+18.5,y+3.5,1.5,1.5,'#b49a64');
        }
      }else paint(g,x,y,o);
      cv=cropped(PROP);
      cache.set(key,cv);
    }
    present(c,cv,x,y,PROP);
  }
  const bench=drawBench,bin=drawBin,bed=drawBed,cratePaint=drawCrateObj,fence=drawFenceObj,lamp=drawGothicLamp,magic=drawMagicObj;
  drawBench=(c,x,y,o)=>drawProp(c,x,y,'bench:'+((o.v||0)%15),bench,o,benchSeats(o));
  drawBin=(c,x,y,o)=>drawProp(c,x,y,(o.g||0)>.65?'bin:full':'bin:empty',bin,o,4);
  drawBed=(c,x,y,o)=>drawProp(c,x,y,'bed:'+((o.v||0)%15),bed,o,5);
  drawCrateObj=(c,x,y,o)=>drawProp(c,x,y,'crate',cratePaint,o,6);
  drawFenceObj=(c,x,y,o)=>{
    const vert=!!o.vert,v=(o.v||0)%5,tx=Math.floor(x/TILE),ty=Math.floor(y/TILE);
    const linked=step=>{
      const xx=tx+(vert?0:step),yy=ty+(vert?step:0);
      if(!inb(xx,yy))return false;
      const n=World.obj[idx(xx,yy)];
      return n?.t==='fence'&&!!n.vert===vert&&(n.born===undefined||Game.time-n.born>=GROW_T);
    };
    const prev=linked(-1),next=linked(1),key='fence:'+v+':'+(+vert+2*prev+4*next);
    let cv=cache.get(key);
    if(!cv){
      fence(bakeAt(x,y),x,y,{v,vert,prev,next});
      cv=cropped(FENCE);cache.set(key,cv);
    }
    present(c,cv,x,y,FENCE);
  };
  drawGothicLamp=function(c,bx,by,v,lit,ph){
    const side=v%2?1:0,glowStep=lit?Math.round(Math.sin(Game.time*5+ph)*5):0;
    const glint=lit&&Math.sin(Game.time*6+ph)>0?1:0;
    // Share the two unlit sprites and the bounded set of lit phases across
    // all lamps. Repainting a shared scratch canvas forced a flush per lamp.
    const key=lit?`lamp:${side}:${glowStep}:${glint}`:`lamp:${side}:off`;
    let cv=cache.get(key);
    if(!cv){
      const g=bakeAt(bx-22,by-24);
      if(grove){
        shadowAt(g,bx+2,by,6);
        if(lit)glow(g,bx+(side?-8:8),by-23,15,'255,191,92',.16+glowStep*.005);
        groveSprite(g,lit?0:8,bx,by,!side);
      }else lamp(g,bx,by,side,lit,ph,glowStep);
      cv=cropped(LAMP);
      cache.set(key,cv);
    }
    present(c,cv,bx-22,by-24,LAMP);
  };
  drawMagicObj=function(c,x,y,o){
    const cv=scratch||(scratch=surface(MAGIC));
    const g=painter(cv,x,y,MAGIC);
    clearFull(g,x,y);
    magic(g,x,y,o);
    present(c,cv,x,y,MAGIC);
  };
  window.FantasyStreetArt={rasterScale:2,worldBounds:MAGIC,cache,ready,errors,clear:()=>cache.clear()};
})();


