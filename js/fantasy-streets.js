'use strict';
// Road presentation only. Native road cells, routing, anchors and decor stay native.
(() => {
 const native={shape:roadShape,mask:roadMaskCanvas,tile:drawRoadTile},cache=new Map(),RADIUS=7,EDGE=1,S=TILE+ROAD_M*2;
 const names=['Ровная мостовая','Мягкий скол','Мох в швах','Старая трещинка','Тёплый камень','Резная метка','Земляной шов','Лист у обочины'];
 const api=window.FantasyRoadArt={version:3,rasterScale:2,paintedWidth:16,coreWidth:14,variantNames:names,cache,native,ready:Promise.resolve(),errors:[],variantAt:(x,y)=>variant(x*TILE+16,y*TILE+16)};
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
 const material=Object.hasOwn(materials,requested)?requested:'flags';
 api.material=material;
 api.materials=Object.fromEntries(Object.entries(materials).map(([key,[label]])=>[key,label]));
 function roadMaterial(wx,wy,dist,forced,stoneAt){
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
   if(h%11===3 && (dist>3.5 || margin<1.3)){
    const clump=(hash2(Math.floor(wx/3),Math.floor(wy/2),615)%5)-2;
    return shift(margin>1&&vY<4?[157,126,77]:[130,103,62],clump*3+grit);
   }
   if(margin<.48 || (h%7===0&&margin<.8)){
    const damp=((h>>>7)+v)%9===0 && u>.47 && vY>3;
    const seamIsPacked=(h%5!==0 && dL>1 && dR>1);
    return shift(damp?moss:seamIsPacked?[136,107,69]:seam,grit);
   }
   const tone=(h%11)-5;
   if(dB<1.45||dR<.9)return shift(shade,tone+grit+((h>>>8)%7));
   if(dT<1.05||dL<.75)return shift(light,tone+(u<.6?5:-4));
   if(h%6===2 && u>.38 && u<.73 && Math.abs(vY-3.8+u)<.28)return shift(shade,12);
   const plane=vY+u*2<3.4?12:vY-u*1.4>4.9?-9:0;
   return shift(base,tone+plane+grit);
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
 function verge(wx,wy) {
  const h=hash2(Math.floor(wx/5),Math.floor(wy/5),61);
  if(!material)return h%5===0?[82,94,59]:[89,84,63];
  const [,seam,,, ,moss]=materials[material];
  if(material==='sandstone'||material==='flags'){
   const xx=Math.floor(wx/3),yy=Math.floor(wy/3),rim=hash2(xx,yy,715);
   const mossCluster=h%5===1||h%5===2&&rim%4<2;
   return shift(mossCluster?moss:seam,(rim%9)-4);
  }
  return shift(h%5<2?moss:seam,(h>>>5)%5-2);
 }
 api.entranceStamp=(tx,ty)=>{
  if(!material)return '';
  let stamp=0;
  for(let y=ty-1;y<=ty+1;y++)for(let x=tx-1;x<=tx+1;x++)stamp=(stamp<<1)|Number(Boolean(isRoadAt(x,y)));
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
  const warm=h%5===0, delta=(h%9)-4;
  const moss=v===2||h%9===0;
  if(edge<.42)return moss&&dy>0?[78,84,48]:[90,80,57];
  const lit=nx+ny*1.55<0;
  if(edge<1.3){
   if(moss&&dy>0&&dx>-.5)return shift([109,116,65],delta);
   if(lit)return shift(warm?[180,152,109]:[165,157,117],delta);
   return shift([100,93,68],delta);
  }
  if(v===3 && dx>-2.2 && dx<1.6 && Math.abs(dy+dx*.58-.55)<.28)return [109,103,76];
  if(v===5 && h%4===0 && Math.abs(dx)+Math.abs(dy*1.4)<1.1)return [144,128,83];
  const face=dy+dx*.44<-.8?8:dy+dx*.28>1.7?-9:0;
  const band=moss&&edge<2.05&&dy>1?[-17,-9,-16]:[0,0,0];
  const rgb=warm?[151,133,94]:[136,130,99];
  const grit=(hash2(Math.floor(wx/1.5),Math.floor(wy/1.5),350)%5)-2;
  return rgb.map((value,i)=>value+band[i]+face+delta+grit);
 }
 function pair(x,y,forced){let neighbors='';for(let yy=y-2;yy<=y+2;yy++)for(let xx=x-2;xx<=x+2;xx++)neighbors+=isRoadAt(xx,yy)?'1':'0';const key=[Game.seed,x,y,neighbors,forced??'world'].join(':');if(cache.has(key))return cache.get(key);const geometry=graph(x,y),fine=[mkCanvas(S*2,S*2),mkCanvas(S*2,S*2)],ox=x*TILE-ROAD_M,oy=y*TILE-ROAD_M;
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
  const x = Math.floor(Math.min(...points.map(point => point[0])) - widthRadius);
  const y = Math.floor(Math.min(...points.map(point => point[1])) - widthRadius);
  const width = Math.ceil(Math.max(...points.map(point => point[0])) + widthRadius) - x;
  const height = Math.ceil(Math.max(...points.map(point => point[1])) + widthRadius) - y;
  const canvas = mkCanvas(width * 2, height * 2);
  const context = canvas.getContext('2d');
  const image = context.createImageData(canvas.width, canvas.height);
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
    const color = distance <= RADIUS**2 ? roadMaterial(wx,wy,Math.sqrt(distance),undefined,stoneAt) : verge(wx,wy);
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

drawFenceObj = function(c,px,py,o) {
  const y=py+23;
  for(const x of [px+4,px+27]) {
    faStoneFoot(c,x,y,6);
    faPropRect(c,x-2.5,y-14,5,13,'#49362a');faPropRect(c,x-2,y-13.5,3.5,12,'#876042');
    faPropRect(c,x-2,y-13.5,1,11,'#c7985c');
    poly(c,[[x-4,y-13],[x,y-18],[x+4,y-13],[x+3,y-12],[x-3,y-12]],'#3c5146');
    poly(c,[[x-3,y-13],[x,y-17],[x+.5,y-13]],'#819772');
    faPropRect(c,x-2,y-4,4,.5,'#a58757');
  }
  faTimber(c,px+5,y-12,21,2.5);
  faTimber(c,px+5,y-5.5,21,2.5);
  for(const [from,to] of [[6,25],[25,6]]){
    poly(c,[[px+from,y-10],[px+from,y-11.5],[px+to,y-5],[px+to,y-3.5]],'#795538');
    pline(c,px+from,y-11,px+to,y-4.5,'#ba8f58',.75);
  }
};

// Match the approved building layers: author in world coordinates, rasterize at
// 2x, then present through the map's existing nearest-neighbour/overview policy.
// Wrap only paint functions. Growth clipping and night morphs stay with the
// native drawStreetObj/drawDecorObj, outside this graphics-only layer.
(() => {
  const cache = new Map();
  // Bounds relative to the requested anchor. Keep a transparent gutter so
  // filtering and growth clips behave exactly as in the larger surface.
  const PROP=[-4,3,41,29], LAMP=[-2,-24,48,56], MAGIC=[-16,-40,64,80];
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
        shadowAt(g,x+16,y+24,index===3||index===7?13:index===2||index===5?10:7);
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
  drawFenceObj=(c,x,y,o)=>drawProp(c,x,y,'fence',fence,o,7);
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


