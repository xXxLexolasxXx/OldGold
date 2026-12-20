'use strict';
// A low-poly ice shell turns around the axis perpendicular to travel. Facets are
// projected, depth-sorted and quantised to half a world pixel once per phase.
(() => {
 if(typeof document==='undefined'||typeof neuDraw!=='function')return;
 const native=neuDraw,cache=new Map(),turn=2*Math.PI;
 function orb(n){
  if(cache.has(n))return cache.get(n);
  const a=document.createElement('canvas');a.width=a.height=108;
  const c=a.getContext('2d',{willReadFrequently:true}),phi=n*turn/20;
  const co=Math.cos(phi),si=Math.sin(phi),rings=[],facets=[];
  function point(lat,lon,r){
   const x=r*Math.cos(lat)*Math.cos(lon),y=r*Math.sin(lat),z=r*Math.cos(lat)*Math.sin(lon);
   return [co*x+si*z,y,co*z-si*x];
  }
  for(let i=0;i<=7;i++){
   const band=[];
   for(let j=0;j<12;j++)band.push(point((i/7-.5)*Math.PI,(j+i%2*.5)*turn/12,42));
   rings.push(band);
  }
  function add(p,q,r,tip=0){
   const xyz=[0,1,2].map(k=>(p[k]+q[k]+r[k])/3);
   const brightness=(xyz[2]*.49-xyz[0]*.39-xyz[1]*.83)/42;
   facets.push({points:[p,q,r],depth:xyz[2],brightness,tip});
  }
  for(let i=0;i<7;i++)for(let j=0;j<12;j++){
   const k=(j+1)%12,p=rings[i][j],q=rings[i][k],r=rings[i+1][j],s=rings[i+1][k];
   if((i%2===1&&j%3===0)||(i===2&&j%3===2)){
    const tip=point(((i+.5)/7-.5)*Math.PI,(j+.75)*turn/12,51);
    add(p,q,tip,1);add(q,s,tip,2);add(s,r,tip,-1);add(p,r,tip,0);
   }else if(i%2){add(p,q,s);add(p,r,s,1);}
   else{add(p,q,r,1);add(q,r,s);}
  }
  const ramp=['#071933','#0d2548','#1b3d64','#214f82','#326ca3','#448cc1','#7fb5df','#a0e0fc','#d6f7ff','#f4ffff'];
  facets.sort((p,q)=>p.depth-q.depth);
  c.translate(54,54);c.lineJoin='round';
  for(const {points,brightness,tip} of facets){
   const value=Math.min(9,Math.max(1,Math.floor(2.4+brightness*5.2+tip)));
   c.beginPath();for(const [x,y] of points)c.lineTo(Math.round(x),Math.round(y));c.closePath();
   c.strokeStyle=ramp[Math.max(0,value-3)];c.lineWidth=2;c.stroke();c.fillStyle=ramp[value];c.fill();
   c.beginPath();for(const [x,y] of points.slice(0,2))c.lineTo(Math.round(x),Math.round(y));
   c.strokeStyle=ramp[Math.min(9,value+2)];c.lineWidth=1;c.stroke();
  }
  const image=c.getImageData(0,0,108,108);
  for(let j=3;j<image.data.length;j+=4)image.data[j]=image.data[j]>95?255:0;
  c.putImageData(image,0,0);cache.set(n,a);return a;
 }
 neuDraw=function(c,N){
  const r=N.frostRoll;
  if(!r||N.k!=='frost'||N.st==='die')return native(c,N);
  const {wind,seek,speed}=FROST_GUARD,t=r.age-wind,x=Math.round(N.x*TILE),y=Math.round(N.y*TILE+6);
  if(!r.hero||t<0)native(c,N);
  c.save();c.translate(x,y);c.imageSmoothingEnabled=false;
  if(!r.hero||t<0){
   const u=Math.min(1,r.age/wind);
   c.beginPath();c.ellipse(0,-32,23+u*7,35+u*3,0,0,turn);
   c.fillStyle='rgba(117,220,255,.25)';c.fill();
   c.strokeStyle='#c9faff';c.lineWidth=1.5;c.stroke();
   for(let i=0;i<8;i++){
    const a=turn*i/8+u*1.6;
    c.fillStyle='#edffff';c.fillRect(Math.round(Math.cos(a)*(23+u*7))-1,Math.round(-32+Math.sin(a)*(35+u*3))-1,3,3);
   }
  }else{
   const locked=t>=seek;
   c.fillStyle='#071a353f';c.beginPath();c.ellipse(0,-1,22,6,0,0,turn);c.fill();
   for(let j=1;j<=9;j++){
    const d=((j*.12+Game.time*2)%1)*36;
    c.fillStyle=locked?'#d9fbff':'#8fccea';c.fillRect(Math.round(-r.dx*d+Math.sin(j)*10),Math.round(-r.dy*d-6+Math.cos(j)*4),2,3);
   }
   c.save();c.translate(0,-21);c.rotate(Math.atan2(r.dy,r.dx));
   const phase=Math.floor((t*speed*TILE/(turn*21)%1)*20);
   c.drawImage(orb(phase),-27,-27,54,54);c.restore();
   if(locked){
    c.strokeStyle='#edffff';c.lineWidth=1.5;
    c.beginPath();c.moveTo(20*r.dx,20*r.dy);c.lineTo(39*r.dx,39*r.dy);c.stroke();
    if(t-seek<.2){c.beginPath();c.arc(0,-21,23+(t-seek)*40,0,turn);c.stroke();}
   }
  }
  c.restore();
  if(t>=0&&r.hero&&fsBarOn(N))fsBar(c,x,y-50,N.hp/N.mhp);
 };
 window.frostUnitFx=function(c,u,x,y){
  const frozen=u.frostFreezeUntil>Game.time,slow=u.frostSlowUntil>Game.time;
  if(frozen||slow){
   c.save();c.translate(x,y);
   for(let j=-2;j<=2;j++){
    const h=(frozen?11:4)+Math.cos(j*2.35)*(frozen?5:1.6),a=j*4;
    c.fillStyle='#427daedb';c.beginPath();c.moveTo(a-3,0);c.lineTo(a+j,-h);c.lineTo(a+3,0);c.fill();
    c.fillStyle='#bbf5ff';c.beginPath();c.moveTo(a-2,-1);c.lineTo(a+j,-h);c.lineTo(a,-2);c.fill();
   }
   c.restore();
  }
  if(u.frostDisarmUntil>Game.time){
   c.save();c.translate(x,y-38);c.fillStyle='#11233b';c.fillRect(-10,-2,20,4);
   c.fillStyle='#95eaff';c.fillRect(-9,-1,Math.ceil(18*(u.frostDisarmUntil-Game.time)/5),2);c.restore();
  }
 };
})();
