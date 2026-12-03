'use strict';
// Rebuild just the optional starting-pose metadata. Preserve every DMB1 tile.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),zlib=require('node:zlib'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'../..');
const bankFile=path.join(root,'assets/fantasy/dwarf-mask-bank-v1.bin.gz');
function extendBank(original,starts){
 const bytes=zlib.gunzipSync(original),end=8+bytes.readUInt32LE(4);
 if(bytes.toString('ascii',0,4)!=='DMB1')throw Error('Unsupported dwarf mask bank');
 const manifest=JSON.parse(bytes.toString('utf8',8,end)),tiles=bytes.subarray(end);
 if(tiles.length!==manifest.count*manifest.w*manifest.h*4)throw Error('Incorrect DMB1 tile payload');
 for(const {asset,sha256} of Object.values(manifest.assets)){
  const digest=crypto.createHash('sha256').update(fs.readFileSync(path.join(root,asset))).digest('hex');
  if(digest!==sha256)throw Error('Update the native mask bank first: '+asset);
 }
 if(starts.length!==9||new Set(starts.map(s=>s.key)).size!==9)throw Error('Expected nine native projections');
 manifest.starts=starts.slice().sort((a,b)=>a.key<b.key?-1:a.key>b.key?1:0);
 const json=Buffer.from(JSON.stringify(manifest)),header=Buffer.from(bytes.subarray(0,8));
 header.writeUInt32LE(json.length,4);
 return zlib.gzipSync(Buffer.concat([header,json,tiles]),{level:9});
}
function capture(){
 const encode=a=>btoa(String.fromCharCode(...new Uint8Array(a.buffer,a.byteOffset,a.byteLength)));
 // loadWorldBase and worldBases are available at the build-only probe below.
 return Array.from(worldBases.values(),base=>{
  const {key,G,info,ramps,capInk,bounds,armMasks}=base;
  const bits=info.M.face.map((v,i)=>v|(info.M.skin[i]<<1)|(info.M.hair[i]<<2)|(info.M.beard[i]<<3)|(info.M.cap[i]<<4)|(info.capCloth[i]<<5));
  let hash=0x811c9dc5;for(const value of info.raw)hash=Math.imul(hash^value,16777619)>>>0;
  return {key,bits:encode(bits),capInk:encode(capInk),bounds,arms:Object.fromEntries(Object.entries(armMasks).map(([k,a])=>[k,encode(a)])),
   ramps:ramps.map(({tone,factor,indices})=>[tone,factor,encode(indices)]),geometry:[G.dw,G.dh,G.top,G.headY,G.capY,G.child],pixelHash:hash};
 });
}
async function bake(){
 const pw=require(process.env.PW_CORE||path.join(root,'tools/browsers/node_modules/playwright-core'));
 const server=http.createServer((req,res)=>{
  const name=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
  const file=path.resolve(root,'.'+(name==='/'?'/index.html':name));
  if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return;}
  const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml','.woff2':'font/woff2'};
  res.setHeader('content-type',mime[path.extname(file)]||'application/octet-stream');
  fs.createReadStream(file).pipe(res);
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 let browser;
 try{
  browser=await pw.chromium.launch(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN}:{channel:'chrome'});
  const context=await browser.newContext({viewport:{width:390,height:780},hasTouch:true,isMobile:true,deviceScaleFactor:1,serviceWorkers:'block'});
  const page=await context.newPage();await page.route('https://**/*',r=>r.abort());
  // Always rebuild from the currently decoded PNG, even if a bank is installed.
  await page.route('**/dwarf-mask-bank-v1.bin.gz',r=>r.fulfill({status:404,body:''}));
  await page.route('**/fantasy-published-appearance.js',r=>{
   const js=fs.readFileSync(path.join(root,'js/fantasy-published-appearance.js'),'utf8'),marker=' api.prepareWorldBases=prepareWorldBases;';
   if(!js.includes(marker))throw Error('Builder probe no longer matches the renderer');
   const probe='api.captureWorldStarts=async()=>{await api.ready;for(const atlas of bodyMaskAtlasKeys)for(const view of ["S","E","N"])loadWorldBase(atlas,view);return ('+capture.toString()+')();};';
   return r.fulfill({contentType:'application/javascript',body:js.replace(marker,probe+marker)});
  });
  await page.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'domcontentloaded'});
  const entries=await page.evaluate(()=>FantasyPublishedAppearanceArt.captureWorldStarts());
  const output=extendBank(fs.readFileSync(bankFile),entries),target=path.resolve(process.argv[2]||bankFile);
  fs.writeFileSync(target,output);
  console.log(entries.length+' projections, '+output.length+' bytes, '+crypto.createHash('sha256').update(output).digest('hex'));
 }finally{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
}
if(require.main===module)bake().catch(error=>{console.error(error);process.exitCode=1;});
module.exports=extendBank;
