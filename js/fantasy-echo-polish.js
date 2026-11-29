/* 0.11.99 echoes of fallen dwarves/heroes: every native outfit and tool. */
'use strict';
(() => {
 if(window.FantasyEchoPolish)return;
 const frames=20;
 const cache = new Map();
 const poseBank = window.FantasyEchoPoseBank || {};
 const approvedPoses = new Map();
 const approvedReady = Promise.resolve(Object.keys(poseBank));

 function approvedArtKey(key) {
  if (Object.prototype.hasOwnProperty.call(poseBank, key)) return key;
  return poseBank.gbuilder ? 'gbuilder' : null;
 }

 // The decoded texels come from the approved PNGs. Reading a pose is synchronous,
 // so the first visible frame uses the same art as later frames.
 function approvedPose(key) {
  if (!key) return null;
  if (approvedPoses.has(key)) return approvedPoses.get(key);
  const [width, height, pivot, rgba] = poseBank[key];
  const pose = mkCanvas(width, height), context = pose.getContext('2d');
  const pixels = context.createImageData(width, height);
  pixels.data.set(Uint8ClampedArray.from(atob(rgba), ch => ch.charCodeAt(0)));
  context.putImageData(pixels, 0, 0);
  const art = {pose, pivot};
  approvedPoses.set(key, art);
  return art;
 }

 function paintApproved(c, art, an, f) {
  const phase = f / frames * Math.PI * 2, progress = f / (frames - 1);
  const swing = an === 'atk' ? ecA([0,-.4,-1,-1,.6,1,.8,.3,0], f, frames) : 0;
  const recoil = an === 'hurt' ? ecA([1,.9,.65,.4,.15,0],f,frames) : 0;
  const hover = an === 'hov' ? Math.sin(phase) * 1.25 : 0;
  c.save();
  if (an === 'in') {
   c.beginPath(); c.rect(-EC_OX,-EC_OY,EC_W,EC_OY+1); c.clip();
   c.translate(0, Math.round((1-progress)*29*2)/2);
  }
  c.translate(Math.round((swing*2.5-recoil*1.5)*2)/2,
   -2.5 + Math.round((hover - recoil - (an === 'out' ? progress*3 : 0))*2)/2);
  c.rotate(swing*.09-recoil*.055);
  c.drawImage(art.pose,-art.pivot/2,-art.pose.height/2,art.pose.width/2,art.pose.height/2);
  c.restore();
 }

 // One world pixel represents four texels. All five poses share this dissolve pattern.
 const dissolveMasks = [];
 function dissolveApproved(c, f) {
  if (!f) return;
  let mask = dissolveMasks[f];
  if (!mask) {
   mask = dissolveMasks[f] = mkCanvas(EC_W,EC_H);
   const g = mask.getContext('2d'), pixels = g.createImageData(EC_W,EC_H);
   const threshold = f / (frames - 1) * .9;
   for (let y=0;y<EC_H;y++) for (let x=0;x<EC_W;x++)
    if (naHash(x,y) < threshold) pixels.data[(y*EC_W+x)*4+3] = 255;
   g.putImageData(pixels,0,0);
  }
  c.save(); c.setTransform(1,0,0,1,0,0); c.globalCompositeOperation='destination-out';
  c.drawImage(mask,0,0,c.canvas.width,c.canvas.height); c.restore();
 }
 function materialKit(c){
  const ramps=new Map();
  function ramp(col){if(ramps.has(col))return ramps.get(col);const cv=mkCanvas(1,1),g=cv.getContext('2d');g.fillStyle=col;g.fillRect(0,0,1,1);const rgb=[...g.getImageData(0,0,1,1).data].slice(0,3);const r=[-.42,-.22,0,.17,.3].map(v=>'rgb('+rgb.map(a=>Math.round(v<0?a*(1+v):a+(255-a)*v)).join(',')+')');ramps.set(col,r);return r;}
  function surf(bounds,test,cols,light){const M=c.getTransform(),I=M.inverse(),pts=[[bounds[0],bounds[1]],[bounds[2],bounds[1]],[bounds[2],bounds[3]],[bounds[0],bounds[3]]].map(([x,y])=>[M.a*x+M.c*y+M.e,M.b*x+M.d*y+M.f]);const x0=Math.max(0,Math.floor(Math.min(...pts.map(p=>p[0])))),x1=Math.min(c.canvas.width,Math.ceil(Math.max(...pts.map(p=>p[0])))),y0=Math.max(0,Math.floor(Math.min(...pts.map(p=>p[1])))),y1=Math.min(c.canvas.height,Math.ceil(Math.max(...pts.map(p=>p[1]))));c.save();c.setTransform(1,0,0,1,0,0);let prev='';for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const xx=I.a*(x+.5)+I.c*(y+.5)+I.e,yy=I.b*(x+.5)+I.d*(y+.5)+I.f;if(!test(xx,yy))continue;const col=cols[Math.max(0,Math.min(cols.length-1,Math.round(light(xx,yy)*(cols.length-1))))];if(prev!==col){c.fillStyle=col;prev=col;}c.fillRect(x,y,1,1);}c.restore();}
  function ell(x,y,rx,ry,col){surf([x-rx,y-ry,x+rx,y+ry],(xx,yy)=>((xx-x)/rx)**2+((yy-y)/ry)**2<=1,ramp(col),(xx,yy)=>{const nx=(xx-x)/rx,ny=(yy-y)/ry;return .29-.28*nx-.31*ny+.31*Math.sqrt(Math.max(0,1-nx*nx-ny*ny));});}
  function polygon(p,col){const xs=p.map(v=>v[0]),ys=p.map(v=>v[1]),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);surf([x0,y0,x1,y1],(x,y)=>{let ins=false;for(let i=0,j=p.length-1;i<p.length;j=i++)if((p[i][1]>y)!==(p[j][1]>y)&&x<(p[j][0]-p[i][0])*(y-p[i][1])/(p[j][1]-p[i][1])+p[i][0])ins=!ins;return ins;},ramp(col),(x,y)=>.91-.56*(x-x0)/(x1-x0||1)-.26*(y-y0)/(y1-y0||1));}
  return {ell,polygon};
 }

 function paintWisp(c, an, f) {
  const kit = materialKit(c);
  const phase = f / frames * Math.PI * 2, progress = f / (frames - 1);
  const pulse = an === 'atk' ? Math.sin(progress * Math.PI) * 2 : Math.sin(phase);
  c.save();
  if (an === 'in') {
   c.beginPath(); c.rect(-EC_OX, -EC_OY, EC_W, EC_OY + 1); c.clip();
  }
  c.translate(Math.cos(phase) * .6, an === 'in' ? (1 - (f + 1) / frames) * 20 : an === 'out' ? -progress * 4 : 0);
  kit.polygon([[-3,-9],[-5,-15],[-2,-21],[-1,-27-pulse],[2,-22],[5,-17],[3,-10],[0,-6]], '#7e748a');
  kit.polygon([[-2,-12],[-3,-17],[0,-25-pulse],[3,-18],[2,-12],[0,-9]], '#d9d5aa');
  kit.ell(-.8,-17,2.2,3.8,'#f0dfaf');
  c.fillStyle = '#4c4651'; c.fillRect(-2,-17,1,1); c.fillRect(1,-17,1,1);
  c.restore();
 }

 ecSprite=function(V,an,f){
  f=Math.min(frames-1,Math.max(0,Math.floor(f)||0));
  const artKey = V.wisp ? null : approvedArtKey(V.key);
  const art = approvedPose(artKey);
  const key=[art?'pim:'+artKey:V.wisp?'wisp':'unavailable',an,f].join('|');if(cache.has(key))return cache.get(key);
  const cv=mkCanvas(EC_W*2,EC_H*2),c=cv.getContext('2d');c.scale(2,2);c.lineJoin='round';c.lineCap='round';c.imageSmoothingEnabled=false;c.translate(EC_OX,EC_OY);
  if(art){paintApproved(c,art,an,f);cv.approvedEcho=artKey;}else if(V.wisp)paintWisp(c,an,f);
  if(an==='out'&&art)dissolveApproved(c,f);
  else if(an==='out'&&V.wisp){
   const image=c.getImageData(0,0,cv.width,cv.height),p=f/(frames-1);
   for(let y=0;y<cv.height;y++)for(let x=0;x<cv.width;x++){const i=(y*cv.width+x)*4;if(image.data[i+3]&&naHash(x>>1,y>>1)<p*.9)image.data[i+3]=0;}c.putImageData(image,0,0);
  }
  if(an==='hurt'){c.save();c.setTransform(1,0,0,1,0,0);c.globalCompositeOperation='source-atop';c.fillStyle='rgba(248,239,210,'+ecA([.5,.4,.3,.2,.12,.04],f,frames)+')';c.fillRect(0,0,cv.width,cv.height);c.restore();}
  cv.fine=2;cache.set(key,cv);if(cache.size>EC_CACHE_MAX)cache.delete(cache.keys().next().value);return cv;
 };
 function residentArtKey(profession) {
  return approvedArtKey('g'+profession);
 }
 function residentSprite(profession, an, f) {
  const key=residentArtKey(profession);
  return key?ecSprite({key},an,f):null;
 }
 window.FantasyEchoPolish={ratio:2,frames,cache,approvedReady,residentArtKey,residentSprite};
})();
