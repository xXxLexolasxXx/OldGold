'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const core = process.env.OG_PLAYWRIGHT || path.join(__dirname, 'browsers/node_modules/playwright-core');
const {PNG} = require(path.join(path.resolve(core), 'lib/utilsBundle.js'));
const dir = path.join(__dirname, '../assets/fantasy/grave-undead');
const output = path.join(dir,'first-poses.png');
// Append oblique rest poses without moving any of the original sources.
const atlas = new PNG({width:1296, height:1420});
atlas.data.fill(0);
const sources = new Map();
function copy(key,frame,x,y,w,h) {
  if (!sources.has(key)) sources.set(key,PNG.sync.read(fs.readFileSync(path.join(dir,key+'.png'))));
  const row=sources.get(key);
  assert.equal(row.width,20*w);
  assert.equal(row.height,h);
  PNG.bitblt(row,atlas,frame*w,0,w,h,x,y);
}
for (let look=0;look<4;look++) {
  for (let rag=0;rag<2;rag++) copy('reaper-R2-h'+look+'-T'+(rag+1)+'-idle',0,(look*2+rag)*162,0,162,206);
  for (let rag=0;rag<2;rag++) copy('reaper-R2-h'+look+'-T'+(rag+1)+'-die',12,(look*2+rag)*162,1102,162,206);
  copy('skel'+look+'-E-die',12,(8+look)*104,990,104,112);
  for (const [view,name] of ['S','E','N'].entries()) copy('skel'+look+'-'+name+'-idle',0,(look*3+view)*104,206,104,112);
  for (const [view,name] of ['SE','NE'].entries()) copy('skel'+look+'-'+name+'-idle',0,(look*2+view)*104,1308,104,112);
  for (let frame=0;frame<20;frame++) {
    const cell=20*look+frame;
    copy('skel'+look+'-E-grab',frame,cell%12*104,318+Math.floor(cell/12)*112,104,112);
  }
}
const data=PNG.sync.write(atlas);
if (process.argv.includes('--check')) assert(fs.readFileSync(output).equals(data),'Rebuild first-poses.png');
else fs.writeFileSync(output,data);
console.log(data.length,createHash('sha256').update(data).digest('hex'));
