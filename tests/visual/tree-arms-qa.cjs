'use strict';
// node tests/visual/tree-arms-qa.cjs
// Measure rendered alpha, not distances between invisible joint coordinates.
// The hands reviewer still checks pose, foreshortening and grip in the game.
const inForestBrowser = require('./forest-resources-qa.cjs');

async function examineArms() {
  const art = LandElementalArt;
  if (!await art.prepare()) throw Error(art.errors.join('\n'));
  const check = (v, msg) => { if (!v) throw Error(msg); };
  const names = (k, n) => Array.from({length:n}, (_, i) => k + i);
  const frames = ['idle','f0','f1', ...names('w',8), ...names('g',9), ...names('cw',8)];
  const width = ENT_SW * 2, height = ENT_SH * 2;
  const ctx = mkCanvas(width*7,height).getContext('2d',{willReadFrequently:true});
  ctx.imageSmoothingEnabled = false;
  const proto = CanvasRenderingContext2D.prototype, draw = proto.drawImage;
  const joints = {'36x49':'upper','24x49':'lower','28x32':'palm','26x34':'palm'};
  let tag, layers, order, trunk, count = 0, controls = 0, contacts = 0;
  let leastWrist = Infinity, leastElbow = Infinity, leastShoulder = Infinity;
  function collect(image, ...args) {
    // Snapshot everything behind the near arm, including legs and hips.
    if (tag.endsWith('/f1') && tag.includes('/SE/') && args[2]===36 &&
        args[3]===49 && order.includes('body') && this.canvas.fine===2) {
      trunk=this.getImageData(0,0,width,height).data;
    }
    draw.call(this,image,...args);
    if (args.length !== 8 || this.canvas.width !== width || this.canvas.height !== height) return;
    const type = joints[args[2]+'x'+args[3]] || (args[6]>40 && args[7]>60 ? 'body' : null);
    if (!type) return;
    // Batch the seven layers to avoid seven canvas readbacks per pose.
    ctx.save();
    ctx.resetTransform();
    ctx.beginPath();
    ctx.rect(width*order.length,0,width,height);
    ctx.clip();
    const m = this.getTransform();
    m.e += width*order.length;
    ctx.setTransform(m);
    draw.call(ctx,image,...args);
    ctx.restore();
    order.push(type);
  }
  function masks() {
    check(order.length===7,tag+' expected one body and two complete arms');
    const pixels = ctx.getImageData(0,0,width*7,height).data;
    const slices=order.map(type=>{
      const mask=[];
      layers[type].push(mask);
      return mask;
    });
    let pos=3;
    for(let y=0;y<height;y++) for(const mask of slices) {
      for(let x=0;x<width;x++,pos+=4) if (pixels[pos]>127) mask.push(y*width+x);
    }
  }
  function overlap(a,b) {
    let i=0, j=0, n=0;
    while (i<a.length && j<b.length) {
      if (a[i]===b[j]) { n++; i++; j++; }
      else if (a[i]<b[j]) i++;
      else j++;
    }
    return n;
  }
  function inspect(view,name,flip) {
    const {upper,lower,palm,body} = layers;
    check(body.length===1 && [upper,lower,palm].every(a=>a.length===2),tag+' missing layer');
    // Far upper arm may be drawn before the body, but the forearm is
    // always followed by its own hand. Both elbows must match uniquely.
    const match = reverse => Math.min(...upper.map((a,i)=>overlap(a,lower[reverse ? 1-i : i])));
    const elbow = Math.max(match(false),match(true));
    check(elbow>=8,tag+' disconnected elbow '+elbow);
    leastElbow = Math.min(leastElbow,elbow);
    for(let i=0;i<2;i++){
      const shoulder = overlap(body[0],upper[i]), wrist = overlap(lower[i],palm[i]);
      check(shoulder>=8,tag+' empty socket '+shoulder);
      check(wrist>=8,tag+' detached palm '+wrist);
      leastShoulder = Math.min(leastShoulder,shoulder);
      leastWrist = Math.min(leastWrist,wrist);
      check(palm[i].every(p=>p%width>0 && p%width<width-1 && p<width*(height-1)),tag+' clipped fingertip');
    }
    if(view==='N' && name==='f1') check(order.lastIndexOf('palm')<order.indexOf('body'),tag+' striking own back');
    if(view==='SE' && name==='f1') {
      check(trunk && palm[1].every(p=>trunk[4*p+3]<=100),tag+' striking hand on hip');
    }
    if (view==='E' && (name==='idle'||name.startsWith('w')||(!flip && name.startsWith('cw')))) {
      // The leading, free arm must clear the hip through the entire stride.
      const free = palm[name.startsWith('cw') ? 0 : 1];
      check(overlap(free,body[0])<free.length*.4,tag+' hand hidden by thigh');
    }
  }
  function sample(view,name,flip,kind,grip) {
    layers = {body:[],upper:[],lower:[],palm:[]};
    order = [];
    trunk = null;
    ctx.resetTransform();
    ctx.clearRect(0,0,width*7,height);
    art.frame(view,name,flip,0,kind,grip);
    masks();
    inspect(view,name,flip);
  }
  try {
    art.cache.clear();
    proto.drawImage = collect;
    for(const kind of ['oak','birch','pine','fir']) for(const view of art.views)
      for(const flip of [false,true]) for(const name of frames) {
        tag = [kind,view,flip?'flip':'base',name].join('/');
        sample(view,name,flip,kind);
        if (kind==='birch' && view==='NE') {
          // The north crown used to bleed through the NE atlas cut.
          // Test only the trunk layer so a reaching hand can cross the gap.
          check(layers.body[0].every(p => {
            const x = flip ? width-1-p%width : p%width, y = Math.floor(p/width);
            return x<152 || y<33 || y>44;
          }),tag+' detached leaves at the crown edge');
        }
        count++;
        if (view==='SE' && name==='w3') {
          // A palm displaced by 32 world pixels must fail even when the
          // rest of that arm still touches the trunk.
          layers.palm[1] = layers.palm[1].map(p=>p-64*width);
          let caught=false;
          try { inspect(view,name,flip); } catch (e) { caught=e.message.includes('detached palm'); }
          check(caught,tag+' insensitive to slipped hand');
          controls++;
        }
      }
    // At the last approach step the captive can be closer than the pose
    // table assumes. Verify both vertical extremes at every shoulder socket.
    for (const kind of ['oak','birch','pine','fir']) for (const view of art.views)
      for (const face of [-1,1]) for (const dx of [17,30]) for (const dy of [-1,-19]) {
        const bx=480, by=640;
        const e={face,state:'drag',vx0:(bx+face*dx)/TILE,vy0:(by+dy)/TILE};
        for(const t of [.85,.9,1.1]){
          e.t=t;
          const name='g'+grabIdx(t), grip=art.gripAt(e,bx,by);
          tag=[kind,view,face,'contact',dx,dy,name].join('/');
          if (t===.9) {
            check(bx+face*(grip[0]-ENT_CX+2)===e.vx0*TILE,tag+' horizontal belt jump');
            check(by+grip[1]-ENT_BASE+1===e.vy0*TILE-8,tag+' vertical belt jump');
            let prev=grip[1];
            for(let step=1;step<8;step++){
              const next=art.gripAt({...e,t:t+step*SIM_DT},bx,by)[1];
              check(next<=prev,tag+' dipped during lift');
              prev=next;
            }
          }
          sample(view,name,face<0,kind,grip);
          contacts++;
        }
      }
  } finally { proto.drawImage=draw; art.cache.clear(); }
  check(count===1120 && controls===8 && contacts===480,'Coverage changed');
  return {count,contacts,controls,leastShoulder,leastElbow,leastWrist};
}

inForestBrowser(examineArms).catch(e=>{ console.error(e); process.exitCode=1; });
