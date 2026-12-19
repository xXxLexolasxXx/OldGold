'use strict';
const fs=require('node:fs'),path=require('node:path');
const {chromium}=require(process.env.OG_PLAYWRIGHT||path.join(__dirname,'browsers/node_modules/playwright-core'));
const source=fs.readFileSync(path.join(__dirname,'waterlife-geometry.js'),'utf8');
const seaPath=path.join(__dirname,'../js/world/seaart.js');
const sea=fs.readFileSync(seaPath,'utf8');
// Export only the tiny creatures. The runtime can expand one frame without a
// second request, a whole scene rebuild, or decoding the rest of the atlas.
function packMini(g, meta, count) {
  const result={};
  for(const kind of ['hatch','sprat','star','urchin']){
    const [top,w,h]=meta[kind],palette=[null],frames=[];
    for(let i=0;i<count;i++){
      const rgba=g.getImageData(i%10*w,top+Math.floor(i/10)*h,w,h).data;
      const runs=[];
      let prev=-1,length=0;
      for(let j=0;j<rgba.length;j+=4){
        const [r,green,b,a]=rgba.subarray(j,j+4);
        if(a!==0&&a!==255)throw Error('Non-opaque mini '+kind);
        const color=a?'#'+((r<<16)|(green<<8)|b).toString(16).padStart(6,'0'):null;
        if(!palette.includes(color))palette.push(color);
        const ink=palette.indexOf(color);
        if(ink>7)throw Error('Too many colors for '+kind);
        if(ink!==prev||length===32){
          if(length)runs.push(((length-1)<<3)|prev);
          length=0;prev=ink;
        }
        length++;
      }
      runs.push(((length-1)<<3)|prev);
      frames.push(btoa(String.fromCharCode(...runs)));
    }
    result[kind]={palette,frames};
  }
  return result;
}
function writeMini(mini) {
  const eol=sea.includes('\r\n')?'\r\n':'\n';
  const block='const marineMini = '+JSON.stringify(mini,null,2).replaceAll('\n',eol)+';';
  const start=sea.indexOf('const marineMini = '),end=sea.indexOf('// End marineMini',start);
  if(start<0||end<0)throw Error('Missing marineMini markers');
  if(process.argv.includes('--check')){
    if(sea.slice(start,end).trimEnd()!==block)throw Error('Stale marineMini fallback');
  }else if(process.argv[2])fs.writeFileSync(path.join(process.argv[2],'marineMini.js'),block);
  else if(sea.slice(start,end).trimEnd()!==block)fs.writeFileSync(seaPath,sea.slice(0,start)+block+eol+sea.slice(end));
}
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.VT_CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe'});
 try{
  const page=await browser.newPage();
  await page.addScriptTag({content:'const PX_FINE=3;function mkCanvas(w,h){const cv=document.createElement("canvas");cv.width=w;cv.height=h;return cv;}\n'+sea+'\n'+source+'\n'+packMini.toString()});
  const fairy=fs.readFileSync(path.join(__dirname,'../js/world/fairy2.js'),'utf8');
  const beasts=fs.readFileSync(path.join(__dirname,'../js/world/pxbeasts.js'),'utf8');
  const kit=fairy.slice(fairy.indexOf('function fzPxKit('),fairy.indexOf('const FZ_LAST'));
  const boss=beasts.slice(0,beasts.indexOf('\n}',beasts.indexOf('Object.assign(SEA_ART.serpent'))+2);
  page.on('pageerror',err=>{throw err;});
  await page.addScriptTag({content:'const FZ_NOOUT=false,NA_PX={},NA_SPEC={},NA_DRAW={};\n'+fairy.match(/const FZ_B4 =[^\n]+/)[0]+'\n'+kit+'\n'+boss});
  for(const group of ['coast','kraken','serpent','jelly-beach']){
  const result=await page.evaluate(group=>{
    const beach=group==='jelly-beach',bosses=!beach&&group!=='coast';
    const atlas=document.createElement('canvas'),list=[],meta={};
    let width=0,height=0;
    for(const k of beach?['jellyBeach']:group==='kraken'?['tent','kraeye']:bosses?['serpent']:['jelly','crab','turtle','octo','salmon','dolphin','whale','hatch','sprat','star','urchin','shell','pearl']){
      const rows=[],art=SEA_ART[k];
      let l=0,r=0,t=0,b=0;
      for(const [a,n] of Object.entries(art.anims)){
        const cells=[];
        const count=marineBankCount(k,n);
        for(let i=0;i<count;i++){
          let frame;
          if(beach) frame=seaSprite(k,a,(i+.5)*n/count);
          else if(bosses){
            const ax=art.pax+16,ay=art.pay+16;
            const K=fzPxKit((art.pw+64)*2,(art.ph+32)*2,ax*2,ay*2);
            art.px(pbScaled(K,2),a,SEA_ONCE.has(a)?i*(n-1)/19:i*n/20,n);
            frame={cv:K.done(),ax,ay};
          }else{
            // Sample the centre of each short stride / tail beat to avoid repeated
            // silhouettes when the tiny flippers and fins land on the pixel grid.
            const midpoint=(k==='hatch'||k==='sprat') ? .5 : 0;
            const phase=SEA_ONCE.has(a)?i/(count-1):(i+midpoint)/count;
            frame=build(k,a,phase,k==='crab'?2:0,art);
          }
          const {cv,ax,ay}=frame;
          const data=cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data;
          let visible=0;
          for(let y=0;y<cv.height;y++)for(let x=0;x<cv.width;x++)if(data[(y*cv.width+x)*4+3]){
            if(x===0||x===cv.width-1||y===0||y===cv.height-1)throw Error([k,a,i,x,y,'master clipped']);
            l=Math.max(l,2*ax-x);r=Math.max(r,x-2*ax);
            t=Math.max(t,2*ay-y);b=Math.max(b,y-2*ay);visible++;
          }
          if(!visible)throw Error([k,a,i,'blank']);
          cells.push({cv,x:ax*2,y:ay*2});
        }
        rows.push(cells.slice(0,10));
        if(count>10)rows.push(cells.slice(10));
      }
      const even=x=>2*Math.ceil((x+2)/2);
      const ax=beach?art.ax*2:even(l),ay=beach?art.ay*2:even(t);
      const w=beach?art.w*2:ax+even(r),h=beach?art.h*2:ay+even(b);
      meta[k]=[height,w,h,ax,ay,Object.keys(art.anims)];
      list.push({rows,w,h,ax,ay,top:height});height+=rows.length*h;width=Math.max(width,w*10);
    }
    atlas.width=width;atlas.height=height;
    const g=atlas.getContext('2d');
    for(const {rows,w,h,ax,ay,top} of list)rows.forEach((row,j)=>row.forEach(({cv,x,y},i)=>g.drawImage(cv,i*w+ax-x,top+j*h+ay-y)));
    const bank=marineBanks[group];
    if(bank.w!==width||bank.h!==height||Object.keys(meta).some(k=>JSON.stringify(marineRows[k])!==JSON.stringify(meta[k])))
      throw Error('Update the matching marineRows and marineBanks in seaart.js: '+JSON.stringify({width,height,meta}));
    if(group==='coast')window.coastMini=()=>packMini(g,meta,SEA_PHASES);
    return {width,height,meta,data:atlas.toDataURL().split(',')[1]};
  },group);
  const name=group+'.png';
  const {data,...info}=result;
  console.log(JSON.stringify(info));
  const png=Buffer.from(data,'base64');
  if(process.argv.includes('--check')){
    if(!fs.readFileSync(path.join(__dirname,'../assets/fantasy-waterlife',name)).equals(png))throw Error('Atlas out of date');
  }else{
    const file=path.join(process.argv[2]||path.join(__dirname,'../assets/fantasy-waterlife'),name);
    if(!fs.existsSync(file)||!fs.readFileSync(file).equals(png))fs.writeFileSync(file,png);
  }
  }
  writeMini(await page.evaluate(()=>window.coastMini()));
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
