'use strict';
// node tests/visual/village-ghosts-qa.cjs
// Test ordinary village ghosts through the world's sprite selectors.
// No screenshots or saves are written.
const path = require('node:path');
const fs = require('node:fs');
const { chromium, devices } = require(process.env.PW_CORE || path.resolve(__dirname, '../../tools/browsers/node_modules/playwright-core'));
const root = path.resolve(__dirname, '../..');

// Load from the full game, so missing scripts, mirrored controls, and a return
// to the legacy sprite renderer are all observable, even on a cold browser.
function exercise(){
  const rig=window.FantasyGhostRig, keys=Object.keys(GPX_N);
  const check=(v,why)=>{if(!v)throw Error(why)};
  const seen=new Set(),problems=[];
  let frames=0,rows=0;
  check(keys.length===9&&rig.views.length===5&&GHOST_PX.length===2,'roster');
  for(const [view,i] of rig.views.map((v,i)=>[v,i])){
    for(const look of GHOST_PX){
      for(const face of [-1,1]){
        const g={look,face,x:40,y:40,tx:40+face*Math.sin(i*Math.PI/4),ty:40+Math.cos(i*Math.PI/4)};
        const before=JSON.stringify(g);
        check(rig.facing(g,'idle')===view,'wrong facing '+view);
        const sprite=ghostPxFrame(g,look,'idle',0,'');
        check(sprite===rig.frame(look,'idle',0,'',view),'bypassed rig');
        check(JSON.stringify(g)===before,'actor changed');
        const grab=ghostPxFrame(g,look,'grab',3,'');
        check(grab===rig.frame(look,'grab',3,'','SE'),'grab basis');
        g.vsnap={};
        check(ghostPxFrame(g,look,'grab',3,'')!==grab,'duplicate palm');
      }
      for(const rag of ['','T1','T2'])for(const action of keys){
        if((action==='grab'||action==='carry')&&view!=='SE')continue;
        rows++;
        const masks=new Set();
        for(let i=0;i<20;i++){
          const cv=rig.frame(look,action,i,rag,view);
          check(cv===rig.frame(look,action,i,rag,view),'cache miss');
          const w=cv.width,h=cv.height;
          check(w===2*GHOST_W&&h===2*GHOST_H,'native scale');
          const data=cv.getContext('2d').getImageData(0,0,w,h).data;
          let n=0,mask=0,color=0;
          for(let j=3;j<data.length;j+=4){
            if(!data[j])continue;
            const x=(j>>2)%w,y=Math.floor((j>>2)/w);
            if(!x||!y||x===w-1||y===h-1||data[j]!==255){
              problems.push([view,look,action,i,'border/alpha',x,y,data[j]]);break;
            }
            n++;mask=Math.imul(mask^j,16777619);
            color=Math.imul(color^j^data[j-3]^data[j-2]<<8^data[j-1]<<16,16777619);
          }
          if(!n)problems.push([view,look,action,i,'empty']);
          if(!i&&!rag&&action==='idle')seen.add(color);
          masks.add(mask);frames++;
        }
        if(masks.size!==20)problems.push([view,look,rag,action,'masks',masks.size]);
      }
    }
  }
  check(!problems.length,JSON.stringify(problems.slice(0,18)));
  check(seen.size===10,'duplicate view');
  check(rig.size<=200,'unbounded cache');
  return {frames,rows,views:seen.size,cache:rig.size};
}

async function main() {
  const executablePath = process.env.VT_CHROME || (process.platform === 'win32' ?
    'C:/Program Files/Google/Chrome/Application/chrome.exe' : undefined);
  const browser = await chromium.launch({executablePath});
  try {
    for (const mobile of [false,true]) {
      const ctx = await browser.newContext({...(mobile ? devices['Pixel 7'] : {}), serviceWorkers:'block'});
      try {
        await ctx.route('**/*', route => {
          const u = new URL(route.request().url());
          const f = path.resolve(root, '.' + decodeURIComponent(u.pathname));
          if (u.origin !== 'https://oldgold.invalid' || !f.startsWith(root + path.sep) ||
              !fs.existsSync(f) || !fs.statSync(f).isFile()) return route.abort();
          return route.fulfill({path:f});
        });
        const page = await ctx.newPage(), errors = [];
        page.on('pageerror', e => errors.push(e.message));
        await page.goto('https://oldgold.invalid/index.html', {waitUntil:'domcontentloaded'});
        await page.waitForFunction(() => typeof Game !== 'undefined' && Game.hero &&
          Game.buildings.length && document.querySelector('#start-menu')?.dataset.ready);
        const stats = await page.evaluate(exercise);
        if (errors.length) throw Error(errors.join('\n'));
        console.log(mobile ? 'Mobile' : 'Desktop', stats);
      } finally { await ctx.close(); }
    }
  } finally { await browser.close(); }
}

main().catch(e => { console.error(e); process.exitCode = 1; });
