'use strict';
// Isolated elemental rigs. Native rendering owns rise, sway, effects and victim layering.
(() => {
  if (!globalThis.FantasyPublishedElementals || typeof document === 'undefined' ||
      !document.currentScript?.src || typeof URL !== 'function' || typeof Image !== 'function') return;
  const previous = entSprite;
  const nativeDraw = drawEnt;
  const eyeLights = new WeakMap();
  const treeKinds=['oak','birch','pine','fir'];
  const headings = new WeakMap();
  const cache = new Map();
  const directions = ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE'];
  const views = ['S','SE','E','NE','N'];
  // Pupil centers on the assembled body in world pixels, before mirroring.
  const treePupils = {
    oak: {S:[[36.5,34],[46,34]], SE:[[49,34.5],[57,34.5]], E:[[55,35]]},
    birch: {S:[[36.5,27],[45,27]], SE:[[48,27.5],[56,27.5]], E:[[47.5,27.5]]},
    pine: {S:[[37,29],[45.5,29.5]], SE:[[43,30],[50,30]], E:[[45,31.5]]},
    fir: {S:[[37,35.5],[46,35.5]], SE:[[49,36],[55,36]], E:[[59,36]]},
  };
  // Centers of the two shoulder sockets in the assembled atlas views.
  // Each triple is [left X, right X, Y] before mirroring.
  const shoulders = {
    oak:   [[12,68,53], [20,67,53], [35,59,53], [16,61.5,53], [12,68,53]],
    birch: [[10,70,49], [19,66,50], [37,58,50], [12,58.5,50], [10,70,49]],
    pine:  [[10,70,52], [14,65,52], [28,54,53], [12,58,52], [10,70,52]],
    fir:   [[10,70,61], [15,67,62], [32,56,63], [14,65,62], [10,70,61]],
  };
  const snap = x => Math.round(x * 2) / 2;
  const errors=[];
  const artURL=new URL('.',document.currentScript.src);
  const bodies={},oakPlates={};
  const limbsByKind={}, shadeByKind={};
  let eyeShade,loading,loaded=false;
  function prepare(){
    if(loading)return loading;
    const atlas=new Image(),arms=new Image();
    arms.src=new URL('arm-parts.png',artURL).href;
    atlas.src=new URL('land-parts.png',artURL).href;
    const layout=fetch(new URL('land-parts.json',artURL)).then(response=>{
      if(!response.ok)throw Error('Missing elemental asset map');
      return response.json();
    });
    loading=Promise.all([layout,atlas.decode(),arms.decode()]).then(([map])=>{
      const valid=part=>part.x>=0&&part.y>=0&&part.w>0&&part.h>0&&
        part.x+part.w<=atlas.width&&part.y+part.h<=atlas.height&&part.baseW>0&&part.baseH>0;
      for(const row of Object.values(map)){
        if(!Array.isArray(row)||row.length!==5||!row.every(valid))throw Error('Malformed elemental atlas');
      }
      if([...treeKinds,'limbs'].some(key=>!map[key]))throw Error('Incomplete elemental atlas');
      cutArms(arms);
      const cells=key=>(map[key]||[]).map(part=>({...part,image:atlas}));
      const limbCells=cells('limbs').slice(3);
      for(const kind of treeKinds){
        bodies[kind]=cells(kind);
        limbsByKind[kind]=limbCells.map(part=>tintPart(part,treeFilters[kind]));
        shadeByKind[kind]=limbCells.map(part=>tintPart(part,treeFilters[kind]+' brightness(.76)'));
      }
      // Disconnected slivers from the neighboring sprite in the right
      // margin of these atlas cells. Keep the original bounds and pivot.
      for(const [kind,view,w,h,top,cols,rows] of [
        ['birch','NE',114,179,32,2,12],
        ['pine','NE',108,177,93,2,14], ['pine','E',108,176,52,1,1], ['oak','NE',123,170,61,1,2]
      ]) {
        const i=views.indexOf(view),cell=bodies[kind][i];
        if(cell.w!==w||cell.h!==h)continue;
        const cleaned=tintPart(cell,'none');
        cleaned.image.getContext('2d').clearRect(w-cols,top,cols,rows);
        bodies[kind][i]=cleaned;
      }
      for(const view of ['S','N'])oakPlates[view]=rootPlates(bodies.oak[views.indexOf(view)]);
      eyeShade=makeEyeShade();
      loaded=true;
      return true;
    }).catch(error=>{errors.push(error.message);return false;});
    return loading;
  }

  function part(c,p,x,y,w,h){
    c.drawImage(p.image,p.x,p.y,p.w,p.h,snap(x),snap(y),snap(w),snap(h));
  }
  const treeFilters={
    oak:'saturate(.84) brightness(.96)',
    birch:'grayscale(.86) sepia(.24) contrast(.86) brightness(1.68)',
    pine:'saturate(1.1) hue-rotate(-9deg) brightness(1.08)',
    fir:'grayscale(.73) sepia(.22) hue-rotate(9deg) brightness(.94)',
  };
  function tintPart(p,filter){
    const image=document.createElement('canvas');
    image.width=p.w;image.height=p.h;
    const ctx=image.getContext('2d');
    ctx.imageSmoothingEnabled=false;
    ctx.filter=filter;
    ctx.drawImage(p.image,p.x,p.y,p.w,p.h,0,0,p.w,p.h);
    return {...p,image,x:0,y:0};
  }
  function makeEyeShade(){
    const mask=document.createElement('canvas');
    mask.width=11;mask.height=7;
    const ctx=mask.getContext('2d'), pixels=ctx.createImageData(11,7);
    for(let row=0;row<7;row++)for(let col=0;col<11;col++){
      const radius=Math.hypot((col-5)/5.5,(row-3)/3.5);
      pixels.data[(row*11+col)*4+3]=255*.8*Math.max(0,1-radius*radius);
    }
    ctx.putImageData(pixels,0,0);
    return mask;
  }
  // Arm sheet rows follow treeKinds. The first two cells pivot at the
  // shoulder and elbow. The other cells are open and enclosing hands.
  const armParts = {};
  function cutArms(sheet) {
    if (sheet.width !== 128 || sheet.height !== 208) throw Error('Wrong tree arm sheet');
    const slots = [[0,36,49],[38,24,49],[64,28,32],[94,26,34]];
    treeKinds.forEach((kind,row) => {
      const strip = value => slots.map(([x,w,h]) =>
        tintPart({image:sheet,x,y:52*row,w,h}, 'brightness(' + value + ')'));
      armParts[kind] = [strip([.85,.94,.88,.84][row]), strip([.65,.72,.69,.66][row])];
    });
  }
  // The thumb and palm sit behind the dwarf. Only the curling fingers
  // cross the waist in the second pass, using the same joint as drawVictim.
  function treeGrip(c,x,y,face,closed,kind,foreground) {
    const hand = armParts[kind][0][closed ? 3 : 2];
    c.save();
    c.translate(x,y);
    c.scale(face,1);
    c.imageSmoothingEnabled=false;
    if (!closed) {
      c.rotate(-1.10);
      part(c,hand,-5.5,-4,14,17);
    } else {
      const span=closed<1 ? 17 : 15;
      if(foreground){
        c.beginPath();c.rect(-6,-1.5,span,8);c.clip();
      }
      part(c,hand,-6,-8,span,14.5);
    }
    c.restore();
  }

  // Two short, uneven plates continue the grain across the flat center
  // of the oak's trunk. They never reach the knees or change the ground line.
  function rootPlates(p) {
    const sizes=[4,5,6,6,7,8,9,9,8,6,5,5,6,7,9,10,11,10,9,8,6,5,5,4];
    const cv=document.createElement('canvas');
    cv.width=sizes.length;cv.height=11;
    const c=cv.getContext('2d');
    c.imageSmoothingEnabled=false;c.fillStyle='#27180f';
    sizes.forEach((h,x)=>{
      const sx=p.x+50+Math.floor(x*.75);
      c.drawImage(p.image,sx,p.y+157,1,10,x,0,1,h-1);
      c.fillRect(x,h-1,1,1);
    });
    return cv;
  }
  // The atlas has a continuous root from thigh to ankle. Split on the knee
  // row and shear each half to the joint, leaving no extra cap at the join.
  function rootStrip(c,p,from,until,width,a,b,sign) {
    const height=b[1]-a[1];
    c.save();
    c.transform(sign,0,(b[0]-a[0])/height,1,a[0],a[1]);
    c.drawImage(p.image,0,from,p.w,until-from,-width/2,0,width,height);
    c.restore();
  }
  // Articulated pieces. Locate both joints in the wood, not the corners
  // of the rectangle. The thicker part at the elbow covers the joint.
  function bone(c,p,a,b,sign,upper) {
    const dx=b[0]-a[0],dy=b[1]-a[1];
    const len=Math.hypot(dx,dy), width=upper?17:11.5;
    const inset=upper?7:4.5;
    const offset=upper?1.5:.5;
    const height=len+inset+(upper?3.5:2.5);
    c.save();
    c.translate(snap(a[0]),snap(a[1]));
    c.rotate(Math.atan2(-dx,dy)+Math.atan2(sign*offset,len));
    c.scale(-sign,1);
    part(c,p,-width/2,-inset,width,height);
    c.restore();
  }
  const between=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
  // Simulation changes facing at the start of the turn. Project the captive
  // across the chest until the first walking step, including after a reload.
  function carryTurn(e) {
    if(e.state!=='drag'||e.t<GRAB_LIFT||e.t>=GRAB_TURN||!e.dragDir||
        !Number.isFinite(e.vx0)||!Number.isFinite(e.vy0))return;
    const [dx,dy]=e.dragDir, fromX=e.vx0-e.x, fromY=e.vy0-e.y;
    const dest=dx<0?-1:1, start=Math.sign(fromX)||-dest;
    const u=(e.t-GRAB_LIFT)/(GRAB_TURN-GRAB_LIFT);
    const p=.68*u+.32*smooth01(u);
    const from=Math.atan2(fromX,fromY), to=Math.atan2(dx,dy);
    const heading=from+(to-from)*p;
    return {p,face:p<.5?start:dest,across:start+(dest-start)*p,heading};
  }
  // The last step towards a captive can end short on a diagonal. Fit the
  // closing palm to the stationary belt, then ease back into the lift.
  // Both the sprite and the foreground fingers use this same local point.
  function gripAt(e,bx,by) {
    if(!loaded||e.state!=='drag'||e.rock||e.water||!Number.isFinite(e.vx0)||!Number.isFinite(e.vy0))return;
    const i=grabIdx(e.t);
    const turn=i===8&&carryTurn(e);
    if(turn){
      // The native renderer offsets the belt two pixels from the fist.
      // Feed both the sprite and the public hand query the same belt.
      const {kind}=entBase(e),from=ENT_GRAB_HAND[7],to=ENT_LOOK[kind].sh-6;
      const belt=Math.round((from[0]+2)*turn.across);
      return [ENT_CX+belt*(e.face<0?-1:1)-2,
        Math.round(from[1]+(to-from[1])*turn.p+5*Math.sin(Math.PI*turn.p))];
    }
    if(i<3||i>5)return;
    const face=e.face<0?-1:1;
    const [closedX,closedY]=ENT_GRAB_HAND[4];
    const dx=between((e.vx0*TILE-bx)*face-2-closedX,-12,1);
    const dy=between(e.vy0*TILE-8-by-1+ENT_BASE-closedY,-11,7);
    const reaching=e.t<GRAB_REACH;
    const blend=reaching
      ? smooth01((e.t-GRAB_T[2])/(GRAB_REACH-GRAB_T[2]))
      : 1-smooth01((e.t-GRAB_REACH)/(GRAB_T[5]-GRAB_REACH));
    // Interpolate the actual palm, not just its correction. Otherwise
    // reaching up to a higher belt can make the captive dip on the lift.
    const [x,y]=ENT_GRAB_HAND[reaching ? 3 : 6];
    return [ENT_CX+Math.round(x+(closedX+dx-x)*blend),
      Math.round(y+(closedY+dy-y)*blend)];
  }
  function frame(view,name,mirror=false,yaw=0,kind='oak',grip) {
    const key = [kind,view,name,mirror,yaw,grip].join('|');
    const found=cache.get(key);
    if(found){cache.delete(key);cache.set(key,found);return found;}
    const pose=entPose(name,ENT_LOOK[kind]), limbs=limbsByKind[kind],cv=document.createElement('canvas');
    // Let the knees take the downward reach. Keep the feet planted and
    // the same shoulder-to-wrist distance as the unadjusted pose.
    const dip=grip ? Math.max(0,grip[1]-ENT_GRAB_HAND[4][1]) : 0;
    if(grip)pose.arms[1][2]=[grip[0],grip[1]-dip];
    cv.width=ENT_SW*2;cv.height=ENT_SH*2;cv.fine=2;
    const c=cv.getContext('2d');
    c.scale(2,2);c.imageSmoothingEnabled=false;
    const holdingPose=/^g[2-8]$/.test(name)||name.startsWith('cw');
    const order = view==='E'||view==='SE' ? (mirror?[0,1]:[1,0]) : (mirror?[1,0]:[0,1]);

    const front=view==='S',back=view==='N',sideView=view==='E';
    const heading=front||back ? 0 : (mirror?-1:1)*(sideView?1:.7);
    const walking=name[0]==='w'||name.startsWith('cw');
    const sockets=shoulders[kind][views.indexOf(view)];
    // The winding arm passes behind the head. After reaching out, the
    // grasping forearm returns to the front to meet the native victim.
    const behind=side=>!back&&!front&&side===order[0];
    function leg(side){
      const sign=side?1:-1,far=heading!==0&&side===order[0];
      const [root,foot]=far?shadeByKind[kind]:limbs;
      const [,,step]=pose.legs[side];
      const stride=step[0]-ENT_CX-sign*13,lift=ENT_BASE-2-step[1];
      const ground=ENT_BASE-lift-(far?1.5:0);
      // In profile the roots pass under the same hip on their lifted phase.
      // Keeping the front-facing spread there makes planted feet coincide.
      const hx=ENT_CX+sign*(sideView ? 3 : heading ? 8.5 : 10.5);
      const spread=sideView ? (walking?0:7.5) : heading ? 11.5 : 13;
      const x=snap(ENT_CX+sign*spread+stride*(sideView ? 1.5 : heading ? .7 : .09));
      const hip=[hx,80+dip],ankle=[x,snap(ground-4)];
      const knee=[snap((hx+x)/2+sign*.5+heading*(1.25+lift*.28)+dip*heading*.48),snap(95-lift*.58-(far ? .75 : 0)+dip*.4)];
      const dir=Math.sign(heading)||sign;
      c.save();c.translate(x,snap(ground));c.scale(dir,1);
      part(c,foot,heading&&dir!==sign?-7:-6,-12.5,18.5,12.5);
      c.restore();
      rootStrip(c,root,0,30,21,hip,knee,sign);
      rootStrip(c,root,30,root.h,22,knee,ankle,sign);
    }
    function arm(side,far,stage) {
      const sign=side?1:-1, hand=pose.arms[side][2];
      const [upper,lower,open,curl]=armParts[kind][far ? 1 : 0];
      const sx=between(mirror ? 2*ENT_CX-sockets[1-side] : sockets[side],11,69), sy=sockets[2];
      const socket=[sx,sy];
      const carry=name.startsWith('cw');
      const swing=carry ? sign*4.9*Math.sin(+name.slice(2)*Math.PI/4) :
        walking ? hand[0]-ENT_CX-sign*17 : 0;
      const brace=side===0 && (name[0]==='g'||carry);
      const pull=brace ? (carry ? .5 : [.7,.85,1,.95,.8,.64,.5,.38,.5][+name[1]]) : 0;
      const leading=side===order[1], profile=sideView&&leading;
      const grasp=side===1 && holdingPose;
      const wind=side===1 && (name==='g0'||name==='g1');
      const support=side===0 && name==='g8' && grip
        ? between(1-(Math.abs(grip[0]-ENT_CX+2)-3)/26,0,1) : 0;
      const up=name==='f0', hit=name==='f1';
      let elbow,wrist,angle=0;
      if(grasp){
        // Keep the game contact in world space even during the carrying sway.
        const x=hand[0]-ENT_CX,y=hand[1]-ENT_BASE;
        const cos=Math.cos(yaw),sin=Math.sin(yaw);
        const hx=ENT_CX+x*cos+y*sin,hy=ENT_BASE+y*cos-x*sin;
        wrist=[hx-4,hy+.5];
        const dy=wrist[1]-sy, down=between((dy-10)/26,0,1);
        // Reach from the outer edge of the chest. Let the elbow tuck
        // in when the forearm rises, and open out on the downward reach.
        const reach=name==='g2';
        const folded=carry||name==='g8'||name==='g7';
        const aim=folded ? (sx+wrist[0])*.5+(wrist[0]<sx-8?3:-4) : behind(side) ? (reach ? 53 : 55) : Math.min(sx+5,53);
        const ex=aim+((sx+wrist[0])*.5-aim)*down;
        const ey=folded ? sy+16+Math.min(4,dy*.36) : reach ? Math.min(sy+10,hy+2) :
          sy+Math.max(11+down*5,dy*.5);
        elbow=[snap(ex),snap(ey)];
      } else if (up || wind) {
        if (wind) {
          const raised=name==='g0';
          const ex=far ? between(sx+9,30,68) : sx>55 ? sx-10 : sx+12;
          elbow=[ex,sy+(raised ? 3 : 9)];
          wrist=[sideView && far ? 70 : between(sx+15,40,68),sy-(raised ? 10 : 1)];
          angle=raised ? 3.27 : 3.69;
        } else {
          const ex=between(sx+sign*5,10,70);
          elbow=[ex,sy-12];
          wrist=[between(ex-sign*2,12,68),sy-25];
          angle=Math.PI+sign*.15;
        }
      } else if(hit) {
        if (profile) {
          elbow=[sx+heading*16,sy+8];
          wrist=[between(elbow[0]+Math.sign(heading)*15,17,63),sy+10];
          angle=-Math.sign(heading)*1.22;
        } else if (view==='SE' && leading) {
          elbow=[ENT_CX+sign*24,sy+10];
          wrist=[ENT_CX+sign*30,sy+15];
          angle=-sign*.05;
        } else if (view==='NE' && leading) {
          elbow=[sx-sign*6,sy+12];
          wrist=[ENT_CX+sign*28,sy+17];
          angle=-sign*.46;
        } else if (!heading) {
          elbow=[ENT_CX+sign*(back ? 29 : 23),sy+10];
          wrist=[ENT_CX+sign*(back ? 21 : 29),sy+(back ? 16 : 12)];
          angle=sign*(back ? .95 : .12);
        } else {
          elbow=[between(sx+sign*5,10,70),sy+13];
          wrist=[elbow[0]-sign*2,sy+25];
          angle=sign*.22;
        }
      } else {
        if(profile){
          // The near arm hangs aft of the hip, counterbalancing the reach.
          const stride=swing*heading;
          const local=heading*(sx-ENT_CX)+ENT_CX;
          const spread=(local-28)/9;
          const wx=between(14+spread*2.5+stride*.52-pull*3,11.5,19);
          const ex=(local+wx)*.5-2+stride*.56-pull*1.6;
          const lift=Math.max(-stride,0)*1.25+3*pull;
          const ey=sy+13.5-spread*2-lift;
          elbow=[ENT_CX+heading*(ex-ENT_CX),ey];
          wrist=[ENT_CX+heading*(wx-ENT_CX),ey+14.5-lift*.28];
          angle=heading*between((ex-wx)*.04+lift*.016,.01,.24);
        } else {
          const out=sign*(sx-ENT_CX), lateral=heading ? .41 : .3;
          const ex=ENT_CX+sign*Math.min(29.5,out+(heading ? 8:2));
          elbow=[between(ex+swing*.24+sign*2*pull,10.5,69.5),sy+15-2*pull];
          const wx=ENT_CX+sign*30.25;
          wrist=[between(wx+swing*lateral+sign*pull,9.5,70.5),
            sy+29-Math.abs(swing)*.3-swing*.53-(far?2:0)-5*pull];
          angle=between((elbow[0]-wrist[0])*.045,-.18,.18);
        }
      }
      if(support){
        // Bring the other hand underneath the captive before changing sides.
        // Both forearms meet at the waist, then the trailing hand drops away.
        const toward=(a,b)=>a+(b-a)*support;
        const wx=toward(wrist[0],ENT_CX-1.5);
        elbow=[snap((sx+wx)*.5-3),snap(toward(elbow[1],sy+17))];
        wrist=[snap(wx),snap(toward(wrist[1],grip[1]+4))];
        angle=toward(angle,-1.7);
      }
      if(stage!=='fore')bone(c,upper,socket,elbow,sign,true);
      if(stage==='upper')return;
      c.save();
      if((profile || grasp || hit || wind || up) && !far){
        c.shadowColor='rgba(16,7,3,.84)';
        c.shadowOffsetY=2;
      }
      bone(c,lower,elbow,wrist,sign,false);
      if(grasp){
        treeGrip(c,snap(wrist[0]+4),snap(wrist[1]-.5),1,name==='g2' ? 0 : name==='g3' ? .5 : 1,kind,false);
        c.restore();
        return;
      }
      c.translate(snap(wrist[0]),snap(wrist[1]));
      c.rotate(angle);
      c.scale(-sign,1);
      const fist=up||wind||name==='drag'||name==='hold'||support>.5;
      if(fist)part(c,curl,-5.5,-2.5,13,15);
      else if(hit && (front || view==='SE') && !far)part(c,open,-8,-3.5,17.5,19);
      else part(c,open,-6,-2.5,13.5,15);
      c.restore();
    }
    const farHold=holdingPose&&behind(1);
    // When striking away from the viewer, only the upper arms pass
    // over the back. The lower arms swing forward, beyond the trunk.
    const forwardStrike=back&&name==='f1';
    for(const side of order)leg(side);
    if(dip)c.translate(0,dip);
    if(forwardStrike)for(const side of order)arm(side,true,'fore');
    for(const side of order)if(behind(side))arm(side,true,farHold&&side===1?'upper':'all');
    const art=bodies[kind],body=art[views.indexOf(view)];
    const ceiling={oak:85,birch:90,pine:90,fir:90}[kind];
    const h=ceiling*body.baseH/Math.max(...art.map(p=>p.baseH));
    // The profile crown gains its old breadth while keeping its narrower torso.
    const nativeProfileWidth={oak:78,birch:64,pine:65,fir:66}[kind];
    const w=Math.min(view==='E'?nativeProfileWidth:78,h*body.baseW/body.baseH*(view==='E'?1.60:1.30));
    c.save();
    if(mirror){c.translate(ENT_CX*2,0);c.scale(-1,1);}
    part(c,body,ENT_CX-w/2,90-h,w,h);
    if(kind==='oak'&&oakPlates[view])c.drawImage(oakPlates[view],ENT_CX-6,88,12,5.5);
    c.restore();
    const pupils = (treePupils[kind][view] || []).map(([x,y]) => [mirror ? ENT_CX*2-x : x,y]);
    // Apply the original pupil shade as a tiny prebuilt mask. No synchronous
    // pixel readback is needed from newly posed canvases during world render.
    c.save();c.globalCompositeOperation='source-atop';
    for(const [x,y] of pupils)c.drawImage(eyeShade,x-2.5,y-1.5,5.5,3.5);
    c.restore();
    for(const side of order)if(!behind(side))arm(side,false,forwardStrike?'upper':'all');
    if(farHold)arm(1,false,'fore');
    const eyes = pupils.map(([x,y]) => [x-1,y-1+dip]);
    const value={cv,eyes,hand:grip||pose.arms[1][2]};
    cache.set(key,value);
    while(cache.size>64)cache.delete(cache.keys().next().value);
    return value;
  }
  function direction(e) {
    const last = headings.get(e);
    let dx = e.moving && last ? e.x-last.x : 0;
    let dy = e.moving && last ? e.y-last.y : 0;
    if (Math.hypot(dx,dy) < .002) {
      if (e.state === 'drag') {
        const turn=carryTurn(e);
        if (turn) {dx=Math.sin(turn.heading);dy=Math.cos(turn.heading);}
        else if (e.t >= GRAB_LIFT && e.dragDir) [dx,dy] = e.dragDir;
        else if (Number.isFinite(e.vx0) && Number.isFinite(e.vy0)) {
          [dx,dy] = [e.vx0-e.x,e.vy0-e.y];
        }
      } else if (e.state === 'smash' && e.target) {
        const {x,y,w,h} = e.target;
        [dx,dy] = [x+w/2-e.x,y+h/2-e.y];
      } else if(e.state==='fight'&&e.foe) [dx,dy]=[e.foe.x-e.x,e.foe.y-e.y];
      else if(e.goal) [dx,dy]=[e.goal[0]-e.x,e.goal[1]-e.y];
    }
    const dir = Math.hypot(dx,dy) > .02 ? directions[(Math.round(Math.atan2(dy,dx)/(Math.PI/4))+8)%8] : last?.dir || (e.face < 0?'W':'E');
    headings.set(e,{x:e.x,y:e.y,dir});
    return dir;
  }
  // The fog pass follows drawEnt, after the temporary sprite binding has
  // been restored. Reuse the pupils of the frame that reached the world.
  // undefined keeps the native light. null hides unseen and rear-facing eyes.
  function lightPos(e) {
    if(e.rock||e.water||!loaded||e.k<.3||e.state==='sleep')return undefined;
    const light=eyeLights.get(e);
    return light?.time===Game.time ? light.point : null;
  }
  function rememberLight(c,e,eyes,fromScreen) {
    let point=null;
    if(eyes.length) {
      // Include the native sway, emergence, facing and recoil in one transform.
      const m=fromScreen.multiply(c.getTransform());
      const look=Math.sin(Game.time*.7+e.i)>.3 ? 1 : 0;
      const first=eyes[0],last=eyes[eyes.length-1];
      const x=(first[0]+last[0])/2+1+look-ENT_CX;
      const y=(first[1]+last[1])/2+1-ENT_BASE;
      point={x:m.a*x+m.c*y+m.e,y:m.b*x+m.d*y+m.f};
    }
    eyeLights.set(e,{time:Game.time,point});
  }
  function draw(c,e,forced) {
    if(e.rock||e.water)return nativeDraw(c,e);
    if(e.k>.02&&!loading)prepare();
    if(!loaded)return nativeDraw(c,e);
    const {kind:species,bx,by}=entBase(e);
    if(!bodies[species]?.length)return nativeDraw(c,e);
    const dir = forced || direction(e);
    const actor=e, turn=carryTurn(e);
    if(turn&&turn.face!==e.face)e={...e,face:turn.face};
    const grip=gripAt(e,bx,by);
    const view = ({W:'E',NW:'NE',SW:'SE'})[dir] || dir;
    const mirror = ['W','NW','SW'].includes(dir) !== (e.face < 0) && dir !== 'N' && dir !== 'S';
    const yaw=e.state==='drag'&&e.moving?Math.round(Math.sin(e.phase*.85)*.03*(e.face<0?-1:1)*512)/512:0;
    const old = entSprite,originalImage=c.drawImage,hadOwnImage=Object.hasOwn(c,'drawImage');
    const fromScreen=c===R.ctx&&e.k>=.4&&nightAmt()>.001 ? c.getTransform().inverse() : null;
    let ownFrame;
    entSprite = (kind,name) => {
      if(kind!==species)return previous(kind,name);
      const data=frame(view,name,mirror,yaw,species,grip);
      ownFrame=data;
      return data;
    };
    c.drawImage=function(image,...args){
      if(image!==ownFrame?.cv)return originalImage.call(this,image,...args);
      if(fromScreen)rememberLight(this,actor,ownFrame.eyes,fromScreen);
      const smooth=this.imageSmoothingEnabled;
      this.imageSmoothingEnabled=false;
      try{return originalImage.call(this,image,...args);}
      finally{this.imageSmoothingEnabled=smooth;}
    };
    const previousGrip=drawGrip;
    if(e.state==='drag') {
      drawGrip=(ctx,x,y,face,closed)=>{
        if(closed===1)treeGrip(ctx,x,y,face,closed,species,true);
      };
    }
    try {
      // The native renderer can write transient victim fields. The preview draws
      // a copy with the real unit's appearance and preserves the live unit.
      return nativeDraw(c,e.victim || e.vsnap ? {...e,victim:null,vsnap:{...(e.victim || e.vsnap)}} : e);
    } finally {
      entSprite = old;
      drawGrip = previousGrip;
      if(hadOwnImage)c.drawImage=originalImage;else delete c.drawImage;
    }
  }
  drawEnt = draw;
  globalThis.LandElementalArt = {cache,views,draw,frame,direction,prepare,errors,lightPos,gripAt};
})();
