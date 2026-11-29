'use strict';
// Road presentation only. Native road cells, routing, anchors and decor stay native.
(() => {
 const native={shape:roadShape,mask:roadMaskCanvas,tile:drawRoadTile},cache=new Map(),RADIUS=7,EDGE=1,S=TILE+ROAD_M*2;
 const names=['Ровная мостовая','Мягкий скол','Мох в швах','Старая трещинка','Тёплый камень','Резная метка','Земляной шов','Лист у обочины'];
 const api=window.FantasyRoadArt={version:3,rasterScale:2,paintedWidth:16,coreWidth:14,variantNames:names,cache,native,ready:Promise.resolve(),errors:[],variantAt:(x,y)=>variant(x*TILE+16,y*TILE+16)};
 const hash2=(x,y,s=0)=>{let n=Math.imul(x|0,73856093)^Math.imul(y|0,19349663)^(Game.seed|0)^s;n=Math.imul(n^(n>>>16),0x45d9f3b);return(n^(n>>>16))>>>0;};
 const variant=(x,y)=>hash2(Math.floor(x/64),Math.floor(y/64),871)&7;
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
 function texture(wx,wy,dist,forced,stoneAt=stone){const row=Math.floor(wy/10);let first=1e9,second=1e9,A=null,B=null;for(let r=row-1;r<=row+1;r++){const col=Math.floor((wx-(r&1)*6)/12);for(let k=col-1;k<=col+1;k++){const p=stoneAt(k,r),dx=wx-p.x,dy=wy-p.y,d=dx*dx+dy*dy;if(d<first){second=first;B=A;first=d;A=p;}else if(d<second){second=d;B=p;}}}const edge=(second-first)/(2*Math.hypot(A.x-B.x,A.y-B.y)),dx=wx-A.x,dy=wy-A.y,h=A.h,v=forced==null?variant(A.x,A.y):forced;
  if(edge<.65)return v===2&&h%3===0?[83,98,61]:[99,93,72];
  const t=((h>>>2)%3-1)*2,warm=v===4&&h%4===0?4:0;let p=[129+t+warm,121+t,95+t-warm];
  if(edge<1.3)p=dx+dy<0?[151+t,141+t,111+t]:[110+t,104+t,82+t];else if(dy<-1.2&&dx<2.8)p=[141+t+warm,132+t,103+t];else if(dy>1.7)p=[123+t+warm,116+t,92+t];
  if(v===1&&h%3===0&&edge<1.65&&dx>1&&dy>1)p=[103,96,74];
  if(v===2&&h%3===0&&edge<1.4&&dy>0)p=[88,103,64];
  if(v===3&&h%3===0&&((dx>-.8&&dx<-.15&&dy>-2&&dy<1)||(dx>-.4&&dx<1.5&&dy>.5&&dy<1.2)))p=[111,104,81];
  if(v===5&&h%5===0&&Math.abs(dx)+Math.abs(dy)<1.65&&Math.abs(dx)+Math.abs(dy)>.85)p=[130,112,73];
  if(v===6&&h%3===0&&edge<1.5&&dy>1)p=[106,97,72];
  if(v===7&&h%3===0&&dist>RADIUS-1.3&&Math.abs(dx)<1.2&&Math.abs(dy)<1.2)p=[91,106,66];
  return p;
 }
 function pair(x,y,forced){let neighbors='';for(let yy=y-2;yy<=y+2;yy++)for(let xx=x-2;xx<=x+2;xx++)neighbors+=isRoadAt(xx,yy)?'1':'0';const key=[Game.seed,x,y,neighbors,forced??'world'].join(':');if(cache.has(key))return cache.get(key);const geometry=graph(x,y),fine=[mkCanvas(S*2,S*2),mkCanvas(S*2,S*2)],ox=x*TILE-ROAD_M,oy=y*TILE-ROAD_M;
  const contexts=fine.map(cv=>cv.getContext('2d')),images=contexts.map(c=>c.createImageData(S*2,S*2));
  for(let py=0;py<S*2;py++)for(let px=0;px<S*2;px++){const wx=ox+(px+.5)/2,wy=oy+(py+.5)/2,d2=distance2(wx,wy,geometry);if(d2>(RADIUS+EDGE)**2)continue;const o=(py*S*2+px)*4;
   const d=Math.sqrt(d2);let rgb;if(d2<=RADIUS*RADIUS){rgb=texture(wx,wy,d,forced);for(let k=0;k<3;k++)images[1].data[o+k]=rgb[k];images[1].data[o+3]=255;}else{const h=hash2(Math.floor(wx/5),Math.floor(wy/5),61);rgb=h%5===0?[82,94,59]:[89,84,63];for(let k=0;k<3;k++)images[0].data[o+k]=rgb[k];images[0].data[o+3]=255;}}
  const output=fine.map((cv,i)=>{contexts[i].putImageData(images[i],0,0);const out=mkCanvas(S,S),c=out.getContext('2d');c.imageSmoothingEnabled=false;c.drawImage(cv,0,0,S,S);return out;});cache.set(key,output);if(cache.size>384)cache.delete(cache.keys().next().value);return output;
 }
 roadMaskCanvas=function(x,y,grow,cobbles){return pair(x,y)[cobbles?1:0];};
 // Keep native dirty regions/rver/lazy state; replace only its dithered paint.
 drawRoadTile=function(x,y){const result=native.tile(x,y);if(!TERR.ready||(!World.road[idx(x,y)]&&!diagBands(x,y).length&&!roadChamfers(x,y).length))return result;const bi=Math.floor(y/TBAND),b=TERR.rb[bi];if(!b)return result;const c=b.cv.getContext('2d'),px=x*TILE,py=y*TILE-b.y0;c.save();c.beginPath();c.rect(px,py,TILE,TILE);c.clip();c.clearRect(px,py,TILE,TILE);const p=pair(x,y);c.imageSmoothingEnabled=false;c.drawImage(p[0],px-ROAD_M,py-ROAD_M);c.drawImage(p[1],px-ROAD_M,py-ROAD_M);c.restore();return result;};
 api.sample=(x,y,v)=>pair(x,y,v);api.clear=()=>cache.clear();
 // Pixel grid, seed material and edge colors are shared with the main road.
 api.paintApproach = function (points, obstacles) {
  const widthRadius = RADIUS + EDGE;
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
    const py = y + (row + .5)/2 - ay;
    for (let col = left; col < right; col++) {
     const px = x + (col + .5)/2 - ax;
     const t = length ? Math.max(0, Math.min(1, (px*dx + py*dy)/length)) : 0;
     const qx = px-t*dx, qy = py-t*dy, at = row*canvas.width+col;
     distances[at] = Math.min(distances[at], qx*qx + qy*qy);
    }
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
  for (let row = 0; row < canvas.height; row++) for (let col = 0; col < canvas.width; col++) {
   const distance = distances[row*canvas.width+col];
   if (distance > widthRadius**2) continue;
   const wx = x + (col + .5)/2, wy = y + (row + .5)/2;
   const color = distance <= RADIUS**2 ? texture(wx,wy,Math.sqrt(distance),undefined,stoneAt)
     : hash2(Math.floor(wx/5),Math.floor(wy/5),61)%5===0 ? [82,94,59] : [89,84,63];
   const at = (row * canvas.width + col) * 4;
   image.data.set(color, at);
   image.data[at+3] = 255;
  }
  context.putImageData(image, 0, 0);
  return { canvas, x, y, width, height };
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
  shadowAt(c, x+2, y, 5); faStoneFoot(c, x, y);
  const side = v % 2 ? -1 : 1, lx = x+side*7, ly = y-28;
  faPropRect(c,x-2,y-31,4,28,'#32261e'); faPropRect(c,x-1.5,y-30,2.5,25.5,'#79573a');
  faPropRect(c,x-1.5,y-30,.5,25.5,'#bd8c56'); faPropRect(c,x+.5,y-28,.5,22,'#543926');
  for(const height of [8,24]){
    faPropRect(c,x-2.5,y-height,5,2.5,'#333a36');
    faPropRect(c,x-2,y-height,4,.5,'#929379'); faPropRect(c,x-1.5,y-height+.5,.5,.5,'#d1b278');
  }
  poly(c, [[x-4,y-31],[x-2.5,y-32.5],[x,y-36],[x+2.5,y-33],[x+4,y-31],[x+3.5,y-30.5],[x-3.5,y-30.5]], '#253733');
  poly(c, [[x-3,y-31.5],[x,y-35.5],[x+3.5,y-31.5]], '#4c766b');
  poly(c, [[x-3,y-31.5],[x,y-35.5],[x-.5,y-32]], '#8d9d7e');
  poly(c,[[x,y-30],[x+side*3,y-31.5],[lx,y-33.5],[lx+side*.5,y-31],[x+side*4,y-30],[x,y-28.5]],'#3a3027');
  pline(c,x+side,y-30,lx,y-33,'#a48253',.5);
  if (lit) glow(c, lx, ly+3, 15, '255,191,92', 0.16+(glowStep??Math.sin(Game.time*5+ph)*5)*0.005);
  poly(c,[[lx-4.5,ly],[lx-2,ly-2],[lx,ly-5],[lx+2,ly-3],[lx+5,ly],[lx+4,ly+1],[lx-4,ly+1]],'#263631');
  poly(c,[[lx-4,ly],[lx,ly-4.5],[lx+4,ly]],'#52796e');
  pline(c,lx-3.5,ly-.5,lx,ly-4,'#b2b697',.5);
  poly(c,[[lx-4,ly+1],[lx+4,ly+1],[lx+3.5,ly+8.5],[lx+2,ly+10],[lx-2,ly+10],[lx-3.5,ly+8.5]],'#3a3028');
  faPropRect(c,lx-3,ly+2,6,6,lit?'#a45a2f':'#515d58');
  faPropRect(c,lx-2.5,ly+2.5,2,5,lit?'#efb053':'#7b8f80');
  faPropRect(c,lx+.5,ly+2.5,2,5,lit?'#cc813b':'#5f736d');
  if(lit) faPropRect(c,lx-1.5,ly+3.5,1,3,Math.sin(Game.time*6+ph)>0?'#ffecab':'#f3cb76');
  faPropRect(c,lx-.5,ly+1.5,1,7,'#6e5335'); faPropRect(c,lx-3.5,ly+8.5,7,.5,'#b4834d');
  c.restore();
};

drawBench = function(c, px, py, o) {
  const seats=benchSeats(o),w=[12,20,29][seats-1],x=px+16-w/2,y=py+24,style=(o.v||0)%5;
  c.save(); shadowAt(c, px+17, y, w/2);
  for(const dx of [2,w-4]){
    const leg=x+dx;
    faStoneFoot(c,leg+1,y,4);
    poly(c,[[leg-1,y-1],[leg,y-6],[leg-.5,y-13],[leg+2,y-13],[leg+2,y-7],[leg+2.5,y-1]],'#3d4039');
    pline(c,leg+.5,y-12,leg+.5,y-2,'#92907a',.5);
  }
  faTimber(c,x-1,y-13,w+2,4.5,style);
  poly(c,[[x-.5,y-6.5],[x+w-.5,y-6.5],[x+w+1,y-4.5],[x+w+1,y-3],[x-1,y-3],[x-1,y-5]],'#453125');
  faPropRect(c,x,y-6,w,1,'#c79960');faPropRect(c,x-.5,y-5,w+1,1,'#956540');
  faPropRect(c,x,y-3.5,w,.5,'#694b37');
  for(let k=0;k<seats;k++){
    const xx=x+(k+.5)*w/seats;
    poly(c,[[xx,y-12],[xx+1,y-11],[xx,y-10],[xx-1,y-11]],'#503d2f');
    faPropRect(c,xx-.5,y-11.5,1,.5,'#c7a56b');
  }
  c.restore();
};

drawBin = function(c, px, py, o) {
  const x=px+16,y=py+24;
  shadowAt(c,x+1,y,6); faStoneFoot(c,x,y,12);
  poly(c,[[x-5,y-12],[x+5,y-12],[x+6,y-4],[x+4,y],[x-4,y],[x-6,y-4]],'#3c2d23');
  poly(c,[[x-4.5,y-11],[x+4.5,y-11],[x+5,y-4],[x+3.5,y-1],[x-3.5,y-1],[x-5,y-4]],'#8b6643');
  for(const dx of [-3.5,-1,1.5,3.5]){
    const wood=dx<0?'#bd8e58':'#69492f';
    pline(c,x+dx,y-11,x+dx*.8,y-1.5,wood,.5);
  }
  for(const h of [9,3]){
    faPropRect(c,x-5,y-h,10,1.5,'#384440');
    faPropRect(c,x-4.5,y-h,9,.5,'#829181');
    faPropRect(c,x-4,y-h+.5,.5,.5,'#c2b183');
  }
  poly(c,[[x-7,y-12],[x-4,y-15],[x+3.5,y-15],[x+7,y-12],[x+5.5,y-11],[x-5.5,y-11]],'#384943');
  poly(c,[[x-6,y-12],[x-4,y-14.5],[x+3,y-14.5],[x+5.5,y-12]],'#7d9681');
  faPropRect(c,x-4,y-13.5,8,1.5,'#302f25');
  if(o.g>.65) { faPropRect(c,x-2,y-14,3,2,'#b5a67d'); faPropRect(c,x+2,y-14,2,1,'#6a8c55'); }
};

drawBed = function(c, px, py, o) {
  const x=px+16,y=py+23;
  shadowAt(c,x+1,y,10,3);
  poly(c,[[x-11,y-1],[x-9,y-4],[x-5,y-6],[x+5,y-6],[x+9,y-4],[x+11,y-1],[x+8,y+2],[x+3,y+3],[x-6,y+3]],'#4e5145');
  poly(c,[[x-10,y-2],[x-8,y-4],[x+5,y-5.5],[x+9,y-3.5],[x+10,y-1],[x+5,y+1],[x-5,y+1]],'#a19b7d');
  poly(c,[[x-8,y-2],[x-5,y-4],[x+4,y-4],[x+8,y-2],[x+4,y-.5],[x-5,y-.5]],'#5c4b36');
  for(const [dx,dy] of [[-7,0],[-1,1.5],[5,1],[8,-.5]]){
    faPropRect(c,x+dx,y+dy,1.5,.5,'#d1bea0');faPropRect(c,x+dx+1,y+dy+.5,1,.5,'#748251');
  }
  for(let k=0;k<7;k++) {
    const xx=x-7+k*2, yy=y-4-(k*7+(o.v||0))%5;
    faPropRect(c,xx,yy,1,y-yy-2,'#567747'); faPropRect(c,xx-1,yy+2,3,1,'#7c9754');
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
  pline(c,x+8,y+13,x+17,y+6,'#bf985b',1.25);
  pline(c,x+2.5,y+4.5,x+2.5,y+12,'#53625a',1.25);
  pline(c,x+14,y+5.5,x+14,y+12.5,'#53625a',1.25);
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
    faPropRect(c,x-2,y-13,4,12,'#453325');faPropRect(c,x-1.5,y-12.5,3,11.5,'#876042');
    faPropRect(c,x-1.5,y-12.5,.5,10,'#c7985c');
    poly(c,[[x-3.5,y-13],[x,y-17],[x+3.5,y-13],[x+2.5,y-12.5],[x-2.5,y-12.5]],'#3c5146');
    poly(c,[[x-2.5,y-13.5],[x,y-16.5],[x+.5,y-13.5]],'#819772');
  }
  faTimber(c,px+4,y-11.5,23,2.5);
  faTimber(c,px+4,y-5.5,23,2.5);
  pline(c,px+8,y-10,px+23,y-4,'#583e2c',1.5);
  pline(c,px+8,y-10.5,px+23,y-4.5,'#ad8350',.5);
};

// Match the approved building layers: author in world coordinates, rasterize at
// 2x, then present through the map's existing nearest-neighbour/overview policy.
// Wrap only paint functions. Growth clipping and night morphs stay with the
// native drawStreetObj/drawDecorObj, outside this graphics-only layer.
(() => {
  const cache = new Map();
  // Bounds relative to the requested anchor. Keep a transparent gutter so
  // filtering and growth clips behave exactly as in the larger surface.
  const PROP=[-4,4,41,28], LAMP=[-2,-18,48,50], MAGIC=[-16,-40,64,80];
  const fine=faPropRect;
  let baking, scratch;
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
  function drawProp(c,x,y,key,paint,o) {
    let cv=cache.get(key);
    if(!cv){
      paint(bakeAt(x,y),x,y,o);
      cv=cropped(PROP);
      cache.set(key,cv);
    }
    present(c,cv,x,y,PROP);
  }
  const bench=drawBench,bin=drawBin,bed=drawBed,cratePaint=drawCrateObj,fence=drawFenceObj,lamp=drawGothicLamp,magic=drawMagicObj;
  function paintBench(g,x,y,o) {
    bench(g,x,y,o);const w=[12,20,29][benchSeats(o)-1],xx=x+16-w/2,yy=y+24;
    for(const dx of [2,w-3]){fine(g,xx+dx,yy-11.5,.5,.5,'#dbc38c');fine(g,xx+dx,yy-4.5,.5,.5,'#d4b47a');}
    fine(g,xx+3,yy-12,w-6,.5,'#b18b55');fine(g,xx+4,yy-4.5,Math.max(2,w-9),.5,'#755238');
  }
  function paintBin(g,x,y,o) {
    bin(g,x,y,o);for(const yy of [y+15,y+21]){fine(g,x+12,yy,.5,1,'#b8b99a');fine(g,x+19,yy,.5,1,'#b8b99a');}
    fine(g,x+13.5,y+14,.5,6,'#c4a26b');
  }
  function paintBed(g,x,y,o) {
    bed(g,x,y,o);for(const dx of [-7,-2,4,8])fine(g,x+16+dx,y+23,1,.5,'#66775b');
  }
  function paintCrate(g,x,y,o) {
    cratePaint(g,x,y,o);for(const dx of [12,22])for(const yy of [y+18,y+24])fine(g,x+dx,yy,.5,.5,'#d1c29b');
    fine(g,x+18.5,y+20,.5,5,'#6b5238');
  }
  function paintFence(g,x,y,o) {
    fence(g,x,y,o);for(const dx of [4,27]){fine(g,x+dx,y+13,.5,1,'#d7bd83');fine(g,x+dx,y+19,.5,1,'#ccb17a');}
    fine(g,x+6,y+12.5,19,.5,'#c5a86f');
  }
  drawBench=(c,x,y,o)=>drawProp(c,x,y,'bench:'+((o.v||0)%15),paintBench,o);
  drawBin=(c,x,y,o)=>drawProp(c,x,y,(o.g||0)>.65?'bin:full':'bin:empty',paintBin,o);
  drawBed=(c,x,y,o)=>drawProp(c,x,y,'bed:'+((o.v||0)%15),paintBed,o);
  drawCrateObj=(c,x,y,o)=>drawProp(c,x,y,'crate',paintCrate,o);
  drawFenceObj=(c,x,y,o)=>drawProp(c,x,y,'fence',paintFence,o);
  drawGothicLamp=function(c,bx,by,v,lit,ph){
    const side=v%2?1:0,glowStep=lit?Math.round(Math.sin(Game.time*5+ph)*5):0;
    const glint=lit&&Math.sin(Game.time*6+ph)>0?1:0;
    // Share the two unlit sprites and the bounded set of lit phases across
    // all lamps. Repainting a shared scratch canvas forced a flush per lamp.
    const key=lit?`lamp:${side}:${glowStep}:${glint}`:`lamp:${side}:off`;
    let cv=cache.get(key);
    if(!cv){
      const g=bakeAt(bx-22,by-24);
      lamp(g,bx,by,side,lit,ph,glowStep);
      for(const dy of [-24.5,-6.5]){fine(g,bx-2,by+dy,.5,.5,'#c3bf9a');fine(g,bx+2,by+dy,.5,.5,'#c3bf9a');}
      fine(g,bx-.5,by-22,.5,10,'#886b46');
      const lx=bx+(side?-7:7),ly=by-28;
      fine(g,lx-2.5,ly+2,.5,4,lit?'#f7df9d':'#a2afa0');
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
  window.FantasyStreetArt={rasterScale:2,worldBounds:MAGIC,cache,clear:()=>cache.clear()};
})();


