'use strict';
// node tools/art/bake-pixie-idle.cjs [output.bin.gz]
const fs = require('node:fs');
const path = require('node:path');
const {gzipSync} = require('node:zlib');
const {createHash} = require('node:crypto');
const root = path.resolve(__dirname, '../..');
const {chromium} = require(process.env.PW_CORE || path.join(root,'tools/browsers/node_modules/playwright-core'));
const asset = 'assets/fantasy/forest-neutrals-v4/pixie-idle-v1.bin.gz';

async function bake(){
  const browser = await chromium.launch({executablePath:process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe'});
  try{
    const page = await browser.newPage({serviceWorkers:'block'});
    await page.route('**/*',async route=>{
      const url = new URL(route.request().url());
      const file = path.resolve(root,'.'+decodeURIComponent(url.pathname));
      if(url.origin!=='http://127.0.0.1' || url.pathname==='/'+asset || !file.startsWith(root+path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()){
        return route.fulfill({status:404,body:''});
      }
      return route.fulfill({path:file});
    });
    await page.goto('http://127.0.0.1/index.html',{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>window.FantasyForestNeutralsV4?.ready,null,{timeout:90000});
    const frames = await page.evaluate(()=>{
      Game.paused=true;
      const api=FantasyForestNeutralsV4, phases=NA_FRAMES.idle;
      if(phases.join()!==Array.from({length:12},(_,i)=>'i'+i).join())throw Error('Unexpected pixie idle phases');
      api.clear();
      const records=[];
      for(const heading of api.headings)for(const phase of phases){
        const frame=api.frame(phase,heading), {cv}=frame;
        if(cv.width!==400||cv.height!==400||frame.ax!==110||frame.ay!==130)throw Error('Unexpected pixie anchors');
        const c=cv.getContext('2d'), {data}=c.getImageData(0,0,cv.width,cv.height);
        let left=cv.width,right=-1,top=cv.height,bottom=-1;
        for(let y=0;y<cv.height;y++)for(let x=0;x<cv.width;x++){
          if(!data[(y*cv.width+x)*4+3])continue;
          left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=y;
        }
        if(left>right)throw Error('Empty frame '+heading+'/'+phase);
        const w=right-left+1,h=bottom-top+1,cut=c.getImageData(left,top,w,h).data;
        records.push({left,top,w,h,pixels:btoa(String.fromCharCode(...cut))});
      }
      return records;
    });
    if(frames.length!==96)throw Error('Expected 96 pixie poses');
    const header=Buffer.alloc(16);header.write('PIXI');
    [1,96,400,400,110,130].forEach((value,i)=>header.writeUInt16LE(value,4+2*i));
    const parts=[header];
    for(const frame of frames){
      const rect=Buffer.alloc(8);
      [frame.left,frame.top,frame.w,frame.h].forEach((value,i)=>rect.writeUInt16LE(value,i*2));
      parts.push(rect,Buffer.from(frame.pixels,'base64'));
    }
    const raw=Buffer.concat(parts), compressed=gzipSync(raw,{level:9});
    const output=process.argv[2] ? path.resolve(process.argv[2]) : path.join(root,asset);
    fs.writeFileSync(output,compressed);
    console.log(JSON.stringify({output,frames:frames.length,raw:raw.length,bytes:compressed.length,sha256:createHash('sha256').update(compressed).digest('hex')}));
  }finally{await browser.close();}
}
bake().catch(error=>{console.error(error);process.exitCode=1;});
