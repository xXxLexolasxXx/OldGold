'use strict';
// node tests/marine-bank-test.js (OG_PLAYWRIGHT can point to the project's playwright-core).
const path=require('node:path'),fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {PNG}=require(path.join(process.env.OG_PLAYWRIGHT||path.join(__dirname,'../tools/browsers/node_modules/playwright-core'),'lib/utilsBundle.js'));
const root=path.join(__dirname,'..'), loaded=new Map();
class Image {
  async decode(){
    const file=new URL(this.src).pathname.split('/').pop();
    const png=PNG.sync.read(fs.readFileSync(path.join(root,'assets/fantasy-waterlife',file)));
    this.naturalWidth=png.width;this.naturalHeight=png.height;
    loaded.set(this,png);
  }
}
const code=fs.readFileSync(path.join(root,'js/world/seaart.js'),'utf8');
const fauna=fs.readFileSync(path.join(root,'js/world/seafauna.js'),'utf8');
const run=Image=>vm.runInNewContext(code+'\n'+fauna+'\n;({marineBanks,marineRows,seaBlitBank,SEA_ART,SEA_ONCE,marineBankCount,slDraw})',
  {Image,URL,CYCLE:600,TILE:32,document:{currentScript:{src:'https://test.invalid/js/world/seaart.js'}}});
const {marineRows,seaBlitBank,SEA_ART,SEA_ONCE,marineBankCount,slDraw}=run(Image);
const changed=new Set(['jellyBeach','hatch','sprat','star','urchin']);
// Minimal, exact 1:1 raster for the tiny palette runs. No PNG or browser at draw time.
function mkCanvas(width,height){
  const data=Buffer.alloc(width*height*4);
  return {data,getContext(){return {
    fillRect(x,y,w,h){
      assert.equal(h,1);
      assert(x>=0&&x+w<=width&&y>=0&&y<height);
      const rgba=parseInt(this.fillStyle.slice(1)+'ff',16);
      for(let i=0;i<w;i++)data.writeUInt32BE(rgba,4*(y*width+x+i));
    }
  }}};
}
const fallback=vm.runInNewContext(code+'\n;({seaSprite,SA_CACHE})',
  {mkCanvas,atob:s=>Buffer.from(s,'base64').toString('latin1')});
// Compare silhouettes after removing any translation. Reject disconnected pixels
// and sudden jumps of more than half a world pixel on the changed rows.
function shape(bytes,w,h,id){
  let l=w,t=h,cx=0,cy=0;
  const mask=new Set();
  for(let i=0;i<w*h;i++)if(bytes[i*4+3]){
    const x=i%w,y=Math.floor(i/w);
    l=Math.min(l,x);t=Math.min(t,y);cx+=x;cy+=y;mask.add(i);
  }
  const key=Array.from(mask,i=>i-l-t*w).join(',');
  const n=mask.size,queue=[mask.values().next().value];
  mask.delete(queue[0]);
  for(const i of queue)for(const d of [1,-1,w,-w,w+1,w-1,-w+1,-w-1]){
    if(mask.delete(i+d))queue.push(i+d);
  }
  assert.equal(mask.size,0,id+' detached');
  return {key,x:cx/n,y:cy/n,t};
}
function motion(a,b,id){
  assert(Math.hypot(a.x-b.x,a.y-b.y)<=1,id+' abrupt displacement');
}
(async()=>{
  let last,total=0,glint=0;
  const c={save(){},restore(){this.globalAlpha=1},translate(){},scale(){},globalAlpha:1,
    drawImage(...args){last=args},fillRect(){glint++}};
  for(const k of ['jelly','jellyBeach','tent','serpent'])assert.equal(seaBlitBank(c,k,'idle',0,0,0,1,1),false);
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(loaded.size,4);
  const seen=new Set(),repeated=[],shore={};
  for(const [k,row] of Object.entries(marineRows))for(const a of row[5]){
    const n=SEA_ART[k].anims[a],count=marineBankCount(k,n);
    assert.equal(count,k==='shell'||k==='pearl'?n:20);
    const poses=new Set(),shapes=[];
    function draw(i){
      assert(seaBlitBank(c,k,a,(i+.01)*n/count,0,0,1,1));
      return last;
    }
    for(let i=0;i<count;i++){
      const [image,x,y,w,h,dx,dy,dw,dh]=draw(i);
      const {width,height,data}=loaded.get(image);
      const id=k+' '+a+' '+i;
      assert(x>=0&&y>=0&&x+w<=width&&y+h<=height,id);
      assert.deepEqual([dx,dy,dw,dh],[-row[3]/2,-row[4]/2,w/2,h/2]);
      const cell=[image.src,x,y].join('/');
      assert(!seen.has(cell),id);seen.add(cell);
      const parts=[];let visible=0;
      for(let j=0;j<h;j++){
        const s=((y+j)*width+x)*4;
        parts.push(data.subarray(s,s+w*4));
        for(let u=0;u<w;u++)if(data[s+u*4+3]){
          assert(u>0&&u<w-1&&j>0&&j<h-1,id+' clipped');visible++;
        }
      }
      assert(visible>0,id+' blank');
      const bytes=Buffer.concat(parts);
      if(changed.has(k))shapes.push(shape(bytes,w,h,id));
      if(changed.has(k)&&k!=='jellyBeach'){
        const cache=fallback.SA_CACHE.size;
        const get=()=>fallback.seaSprite(k,a,(i+.5)*n/count);
        const frame=get();
        assert.equal(fallback.SA_CACHE.size,cache+1,id+' should decode only the requested pose');
        assert.strictEqual(frame,get(),id+' reused');
        assert.deepEqual([frame.ax,frame.ay,frame.cv.fine],[row[3]/2,row[4]/2,2],id+' fallback pivot');
        assert(frame.cv.data.equals(bytes),id+' fallback pixels');
      }
      poses.add(bytes.toString('base64'));total++;
    }
    if(shapes.length){
      assert.equal(new Set(shapes.map(s=>s.key)).size,20,k+' '+a+' repeated silhouette');
      for(let i=1;i<count;i++)motion(shapes[i-1],shapes[i],k+' '+a+' '+i);
      if(!SEA_ONCE.has(a))motion(shapes.at(-1),shapes[0],k+' '+a+' wrap');
      if(k==='jellyBeach')shore[a]=shapes;
    }
    if(poses.size<count)repeated.push(k+'-'+a+' '+poses.size+'/'+count);
    assert.deepEqual(draw(count),draw(SEA_ONCE.has(a)?count-1:0));
  }
  assert.deepEqual(repeated,[],'Repeated artwork: '+repeated.join(', '));
  // Go through the game's selectors as well. Rounding o.ph before seaBlit
  // used to hide most of the available poses in these exact four short loops.
  const playback=[
    ['hatch','walk',.5],['sprat','swim',.5],['star','idle',4],['urchin','idle',4],
    ['jellyBeach','beach',2],['jellyBeach','atk',.75],['jellyBeach','die',.8]
  ];
  for(const [kind,state,seconds] of playback){
    const [top,w,h,,,actions]=marineRows[kind];
    const k=kind==='sprat'?'shoal':kind==='jellyBeach'?'jelly':kind;
    for(let i=0;i<20;i++){
      const ph=(i+.5)*seconds/20;
      last=null;glint=0;
      slDraw(c,Object.freeze({k,st:state,face:1,x:0,y:0,n:1,scat:0,seed:1,dry:1,ph}));
      const row=2*actions.indexOf(state)+Math.floor(i/10);
      assert.deepEqual(last?.slice(1,5),[i%10*w,top+row*h,w,h],kind+' '+state+' '+i);
      if(k==='shoal')assert.equal(glint,+(Math.floor(ph*8)%23===0));
    }
  }
  assert.deepEqual(shore.atk.at(-1),shore.beach[7],'return after 0.75 s');
  for(const start of shore.beach)for(const event of ['atk','die']){
    motion(start,shore[event][0],'shore '+event);
    assert(Math.abs(start.t-shore[event][0].t)<=1,'crown shifted');
  }
  const probe=shore.atk[0];
  assert.throws(()=>motion(probe,{...probe,x:probe.x+2},'control'),/abrupt displacement/);
  // Stale assets from the 12-frame build must never reach drawImage.
  const stale=run(class {async decode(){this.naturalWidth=576;this.naturalHeight=64}});
  const drawOld=()=>stale.seaBlitBank(c,'jellyBeach','beach',0,0,0,1,1);
  assert(!drawOld());await new Promise(resolve=>setImmediate(resolve));
  assert(!drawOld());assert.match(stale.marineBanks['jelly-beach'].error,/size/);
  const legacy=run(class {set src(value){this.naturalWidth=480;this.naturalHeight=384;this.onload()}});
  assert(legacy.seaBlitBank(c,'jellyBeach','beach',0,0,0,1,1),'load without decode()');
  assert.equal(total,728);
  assert.equal(fallback.SA_CACHE.size,80);
  console.log(total+' marine cells, distinct within each action, 140 changed silhouettes, 80 exact mini fallbacks, borders and playback OK.');
})().catch(err=>{console.error(err);process.exitCode=1;});
