'use strict';
// Rebuild in Node with OG_PLAYWRIGHT pointing to playwright-core. No runtime rig cost.
const fs=require('node:fs'),path=require('node:path');
const {PNG}=require(path.join(process.env.OG_PLAYWRIGHT||path.join(__dirname,'browsers/node_modules/playwright-core'),'lib/utilsBundle.js'));
const dir=path.join(__dirname,'../assets/fantasy/grave-undead');
const file=key=>path.join(dir,key+'.png'), read=key=>PNG.sync.read(fs.readFileSync(file(key)));
const flags=new Set(process.argv.slice(2)), sample=flags.has('--sample');
const namesFile=path.join(dir,'rows.json'),names=JSON.parse(fs.readFileSync(namesFile));
const {sin,cos,hypot,round,PI}=Math;
const plus=([x,y],dx,dy)=>[x+dx,y+dy];
const along=([x,y],[a,b],u)=>[x+(a-x)*u,y+(b-y)*u];
let out,cell,W,rows=0;
function start(w,h){W=w;out=new PNG({width:w*20,height:h});}
function save(key){
  // Count distinct alpha silhouettes *after* removing their translation.
  // A bob or a hue change by itself cannot supply another animation phase.
  const frames=new Set();
  for(let f=0;f<20;f++){
    let l=W,r=-1,t=out.height,b=-1;
    const mask=Buffer.alloc(W*out.height);
    for(let y=0;y<out.height;y++){
      const i=4*(y*out.width+f*W);
      for(let x=0;x<W;x++)if(out.data[i+x*4+3]){
        mask[y*W+x]=1;
        l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);
      }
    }
    if(b<0||l===0||t===0||r===W-1||b===out.height-1)throw Error(key+' empty or clipped '+f);
    const parts=[];
    for(let y=t;y<=b;y++)parts.push(mask.subarray(y*W+l,y*W+r+1));
    frames.add((r-l+1)+'/'+Buffer.concat(parts).toString('base64'));
  }
  if(frames.size!==20)throw Error(key+' has '+frames.size+' frames');
  if(flags.has('--check')){
    if(!names.includes(key)||!read(key).data.equals(out.data))throw Error(key+' stale');
  }else{
    fs.writeFileSync(file(key),PNG.sync.write(out));
    if(!names.includes(key))names.push(key);
  }
  rows++;
}
const ink=0x140e13, bone=[0x674338,0xbc8e67,0xefd1a0,0xffefd0], far=[0x462e29,0x896249,0xc39e78,0xe9c999];
const hide=[0x311a1b,0x593123,0x895236,0xc08b56], iron=[0x34282c,0x594446,0x97817b,0xe5ccab];
function px(x,y,c,a=255){
  x=round(x);y=round(y);
  if(x<=0||x>=W-1||y<=0||y>=out.height-1)throw Error([cell,x,y]+' clipped');
  const i=4*(y*out.width+cell*W+x);
  out.data[i]=c>>16;out.data[i+1]=c>>8;out.data[i+2]=c;out.data[i+3]=a;
}
function oval([x,y],rx,ry,c){
  for(let j=Math.ceil(y-ry);j<=y+ry;j++)for(let i=Math.ceil(x-rx);i<=x+rx;i++)
    if(((i-x)/rx)**2+((j-y)/ry)**2<=1)px(i,j,c);
}
function line(a,b,r,c){
  const n=Math.max(1,Math.ceil(hypot(a[0]-b[0],a[1]-b[1])*2));
  for(let i=0;i<=n;i++)oval(along(a,b,i/n),r,r,c);
}
function relief(a,b,r,p){
  line(a,b,r+1.1,ink);line(a,b,r,p[0]);
  line(plus(a,-.3,-.4),plus(b,-.3,-.4),r*.76,p[1]);
  line(plus(a,-.6,-.65),plus(b,-.6,-.65),Math.max(.66,r*.45),p[2]);
  line(plus(a,-.8,-1),plus(along(a,b,.47),-.8,-1),.63,p[3]);
}
function joint(a,p,r=2){relief(a,a,r,p);}
function link(a,b,len,bend){
  const dx=b[0]-a[0],dy=b[1]-a[1],d=hypot(dx,dy);
  if(d>2*len+.001)throw Error('reach '+[cell,d,len]);
  const m=bend*Math.sqrt(Math.max(0,len*len-d*d/4))/Math.max(.1,d);
  return plus(along(a,b,.5),dy*m,-dx*m);
}
function sword(hand,angle,p){
  const pt=(d,v=0)=>plus(hand,d*cos(angle)-v*sin(angle),d*sin(angle)+v*cos(angle));
  relief(pt(-5),pt(6),1.45,hide);joint(pt(-5),iron,1.8);
  const blade=[0x4a241d,0x80422b,0xb36a40,0xffd392];
  relief(pt(6),pt(22),2.65,blade);
  for(let d=21;d<=27;d++)oval(pt(d),.7+(27-d)*.49,.7+(27-d)*.49,ink);
  for(let d=21;d<=26;d++)oval(pt(d),.6+(26-d)*.44,.6+(26-d)*.44,blade[2]);
  line(pt(6,-1.7),pt(22,-1.7),.71,0xffdda0);line(pt(21,-1.7),pt(26),.8,0xffedc4);
  line(pt(7,.5),pt(23,.5),.69,blade[0]);line(pt(14,-1),pt(16,-1),.6,blade[1]);
  relief(pt(5,-4),pt(5,4),1.65,iron);joint(pt(5),hide,1.7);
  oval(hand,4.2,4,ink);oval(hand,3.3,3,p[0]);
  for(let i=-1;i<=1;i++)relief(pt(i*2,-1),pt(i*2,1.6),.89,p);
  relief(pt(2,-2.4),pt(.3,-1.5),1,p);
}
function shield(a,rx){
  const [x,y]=a;
  oval(a,rx+1.4,13.3,ink);oval(a,rx,12,iron[0]);oval(plus(a,-.4,-1),rx-.5,11,iron[2]);
  oval(a,rx-1.6,10.6,ink);oval(a,rx-2.5,9.3,hide[0]);
  for(let i=0;i<5;i++){
    const u=(i-2)*.37,j=8*Math.sqrt(1-u*u);
    line([x+u*(rx-2),y-j],[x+u*(rx-2),y+j],.9,hide[i%2+1]);
  }
  for(let i=0;i<8;i++){const t=PI*i/4;oval([x+(rx-1)*cos(t),y+11*sin(t)],.91,.91,i>4?iron[3]:iron[1]);}
  joint(a,iron,3.3);
}
// Locked head cutouts from the original E/S/N idle cells. Keeping these
// separate makes regeneration independent of previously baked output rows.
const heads=PNG.sync.read(fs.readFileSync(path.join(__dirname,'grave-heads.png')));
const grabPose=require('node:vm').runInNewContext(fs.readFileSync(path.join(__dirname,'../js/world/grab.js'),'utf8')+'\nskPoseAt;');
function skeleton(look,view,pose){
  const attack=pose==='atk', walk=pose==='walk', rest=pose==='idle', grab=pose==='grab', dying=pose==='die';
  const armored=look>=2, diag=view.length===2, side=view==='E',back=view[0]==='N';
  const base=side?'E':back?'N':'S', source=heads;
  const [ox,oy]=({E:armored?[39,56]:[39,55],S:armored?[44,57]:[40,56],N:armored?[43,54]:[48,54]})[base];
  const yaw=side?1:diag?.72:0,depth=back?-1:1,span=side?0:diag?.72:1;
  start(104,112);
  for(cell=0;cell<20;cell++){
    const t=cell*PI/10,swing=walk?sin(t):0,lift=walk?cos(t):0;
    const ease=(a,b)=>.5-.5*cos(PI*Math.max(0,Math.min(1,(cell-a)/(b-a))));
    const wind=attack?ease(0,6)-ease(6,10):0,strike=attack?ease(6,10)-ease(11,19):0;
    const breath=rest?sin(t):0,rock=rest?cos(t-.28):0;
    const recoil=pose==='hit'?ease(-1,4)-ease(4,14)-.19*(ease(10,14)-ease(14,19)):0;
    const brace=pose==='hit'?ease(0,7)-ease(7,19):0;
    const fall=dying?ease(4,15):0, collapse=dying?ease(0,13):0;
    const bounce=dying?ease(14,16)-ease(16,19):0;
    const tilt=1.38*fall-.16*bounce;
    const gi=grab?round(cell*12/19):-1;
    const carry=gi>=9, stride=carry?sin((cell-14)*PI/3):0;
    const hip=[(side?39:base==='S'&&!armored?40:44)-3*brace-5*collapse,
      76+1.8*swing*swing+wind+3*strike+1.3*breath+4*brace+16*collapse-1.6*bounce];
    let neck=plus(hip,1.3*yaw+5*strike-3*wind+1.3*lift+1.4*rock-8*recoil+18*sin(tilt),-19*cos(tilt)+strike+1.4*recoil);
    // The hand is locked to the live actor. Advance the hips and shoulder
    // before contact, then brace below the load on the return step.
    if(grab){
      const [x,y,hx,hy]=[[28,55,35,76],[37,55,38,76],[49,57,43,76],
        [51,61,44,79],[51,62,44,80],[51,55,43,75],[47,50,42,73],[37,46,40,73],
        [28,54,38,76]][Math.min(gi,8)];
      hip[0]=hx;hip[1]=hy+(carry?1.6*stride*stride:0);
      neck=[x+(carry?.9*stride:.75*sin(cell*1.6)),y+(carry?1.6*stride*stride:0)];
    }
    const local=(x,y)=>plus(neck,x*cos(tilt)-y*sin(tilt),x*sin(tilt)+y*cos(tilt));
    function leg(sign){
      // Half a cycle at 8 × 1.4 rad/tile advances 17.95 source pixels.
      const u=(cell+(sign===1?5:15))%20;
      const s=sign*depth, step=walk?(u<10?-9*cos(PI*u/10):9-1.8*(u-10)):
        carry?8*stride*sign:sign*(4+strike*5);
      const footX=grab&&!carry?39:hip[0]+3*brace;
      const ankle=[footX+s*(span*6+1)+step*yaw-11*collapse,
        96+depth*span*step*.32-6*Math.max(0,sign*(carry?cos((cell-14)*PI/3):lift))];
      if(grab&&!carry)ankle[0]=hip[0]+s*(gi<2?7:5);
      // The toes stay planted during the lift. The heel rises to accommodate it.
      if(gi===6||gi===7)ankle[1]=95;
      const p=sign<0?far:bone,root=plus(hip,s*(span*4+1),1);
      const bent=link(root,ankle,12,side||diag?1:s);
      // Project knee flexion into depth on front and back views.
      const knee=along(along(root,ankle,.5),bent,side?1:diag?.69:.29);
      if(dying)knee[1]=Math.min(knee[1],96);
      relief(root,knee,2.1,p);relief(knee,ankle,2,p);
      joint(knee,p,2.7);relief(plus(knee,-2,1),plus(knee,2,.4),1.4,hide);
      const toes=plus(ankle,8*yaw+s*span*2,2+((gi===6||gi===7)?1:0));
      relief(plus(ankle,-1,1.8),toes,2,p);
      for(let j=0;j<3;j++)joint(plus(toes,(j-1)*2,.4),p,1.3);
    }
    leg(-1);leg(1);
    const handSide=back&&armored?1:depth;
    const shoulder=sign=>local(sign*(span*9*handSide+2*yaw-2*swing*yaw),3-sign*yaw);
    function arm(sign){
      const a=shoulder(sign),weapon=sign>0;
      const p=weapon&&side?far:bone;
      if(grab){
        if(!weapon){
          const h=grabPose(gi).h;
          const wrist=[44+2*h[0]-3,100+2*h[1]];
          const root=plus(neck,gi===0||gi===7||gi===6?8:5,gi===7?-4:gi===6||gi===0?0:2);
          const elbow=link(root,wrist,11,-1);
          relief(plus(neck,0,3),root,2.1,far);
          relief(root,elbow,2,bone);relief(elbow,wrist,1.85,bone);joint(elbow,bone,2.6);
          relief(plus(elbow,-2,0),plus(elbow,2,0),1.12,hide);
          joint(root,armored?iron:bone,2.55);
          // Fan the metacarpals into the three live finger roots at ±4.6 × .9.
          if(gi>=8)line(plus(wrist,0,-8),plus(wrist,0,8),3.3,ink);
          for(const j of [-1,0,1])relief(wrist,plus(wrist,.3,8.28*j),1.13,bone);
          joint(wrist,bone,2.2);
        }else{
          const hand=plus(hip,(gi===0?-3:-5)-2*stride,-2+sin(t));
          const root=plus(neck,-3,gi===7?6:4);
          const elbow=link(root,hand,12,-1);
          relief(root,elbow,2,far);relief(elbow,hand,1.85,far);joint(elbow,far,2.5);
          sword(hand,PI-.25-.11*sin(cell*.92),far);
          if(armored)shield(plus(elbow,2,1),6.2);
        }
        return;
      }
      let b=weapon?plus(a,span*6*handSide+yaw*handSide*(9+3*swing+11*strike+9*wind),13-17*wind-9*strike-2*swing)
        :plus(a,-span*6*handSide+yaw*(-4-5*swing-3*strike+5*wind),17-4*wind-3*strike-(armored?5:0));
      if(rest)b=plus(b,weapon?1.12*breath:-1.05*rock,weapon?rock-1.7*breath:.66*breath);
      if(pose==='hit')b=plus(b,weapon?5*recoil:4*brace,weapon?-4*brace:-9*recoil);
      if(dying)b=along(b,weapon?[64,97]:armored?[35,86]:[47,97],fall);
      const elbow=link(a,b,11,weapon?(side||diag?-1:handSide):side?-1:-handSide);
      if(!side)elbow[0]=along(along(a,b,.5),elbow,diag?.76:.51)[0];
      relief(a,elbow,1.95,p);relief(elbow,b,1.9,p);joint(elbow,p,2.4);
      relief(plus(elbow,-2,0),plus(elbow,2,.3),1.1,hide);
      relief(plus(a,-2.8,1),plus(a,1,-1),armored?3.5:2,hide);
      if(weapon)sword(b,.16*breath+.11*rock+.52*recoil+.23*brace+.97*fall-.23*bounce+(handSide<0?-2.13:-.95)+.13*lift-.58*wind+1.18*strike+(attack?.27*ease(9,12)-.21*ease(13,19):0),bone);
      else if(armored)shield(b,side?6.7:diag?8.2:9.2);
      else{
        joint(b,p,2.9);
        for(let j=-1;j<=1;j++)relief(plus(b,j*2,1),plus(b,j*2+.6,4-Math.abs(j)),.99,p);
      }
    }
    if(side||diag)arm(1);
    relief(hip,neck,3.1,far);
    const radius=side?5.4:diag?6.5:7.8;
    for(let j=3;j>=0;j--){
      const c=local(-yaw*.3,3+j*3.4),r=radius-.43*j;
      const l=plus(c,-r*cos(tilt),-1.6-r*sin(tilt)),m=plus(c,yaw*3,1),right=plus(c,r*cos(tilt),-1.7+r*sin(tilt));
      line(l,m,2.3,ink);line(m,right,2.3,ink);line(l,m,1.35,far[2]);line(m,right,1.35,bone[2]);
      line(plus(m,0,-.8),plus(right,0,-.8),.64,bone[3]);
    }
    relief(local(3*yaw,2),local(2*yaw,12),1.25,bone);
    for(let i=1;i<4;i++)joint(local(2*yaw,i*3.3),bone,1.08);
    if(armored)for(let k=-1;k<=1;k++)relief(plus(hip,k*5,0),plus(hip,k*6-1.8*swing,10-3*Math.abs(k)),2.3,hide);
    relief(plus(hip,-radius+1,-1),plus(hip,radius-1,-1),2.35,hide);
    joint(plus(hip,3*yaw,-1),armored?iron:far,2);
    if(!side&&!diag)arm(1);
    if(!grab)arm(-1);
    // Keep the original cap, jaw, teeth and palette, anchored to the neck.
    const theta=tilt*.92+recoil*-.17+.04*breath-(gi===0?.09:gi===7?.2:gi>=8?.12:0);
    const ct=cos(theta),st=sin(theta),head=[];
    for(let v=-45;v<=26;v++)for(let u=-32;u<=46;u++){
      const x=ox+round(ct*u+st*v),y=oy+round(ct*v-st*u);
      if(y<20||y>oy||x<19||x>62)continue;
      const i=((58*look+y)*source.width+104*['E','S','N'].indexOf(base)+x)*4,d=source.data;
      if(d[i+3]<90||y>48&&(side?x>56:back?x<28||x>61:x<27||x>59))continue;
      const turn=diag?Math.max(0,(y-31)/24):0;
      const dx=u+(diag?round(turn*4):0),dy=v;
      head.push([round(neck[0])+dx,round(neck[1])-1+dy+round((.08*strike-.075*wind+.03*swing)*dx),d[i]*65536+d[i+1]*256+d[i+2]]);
    }
    // At 1× the victim can sit directly behind the jaw. Reserve one
    // world pixel of dark silhouette so beard and teeth stay separate.
    if(gi>=8)for(const [x,y] of head)oval([x,y],2.25,2.25,ink);
    for(const [x,y,c] of head)px(x,y,c);
    if(grab)arm(-1);
  }
  save('skel'+look+'-'+view+'-'+pose);
}
if(!flags.has('--reapers')){
  for(let look=0;look<(sample?1:4);look++){
    for(const view of ['E','S','N','SE','NE'])for(const pose of ['walk','idle'])skeleton(look,view,pose);
    for(const action of ['atk','hit','die','grab'])skeleton(look,'E',action);
  }
}

// The compact sheet is the approved rest key. Its first row is ordered by hood and rag.
// Blade, hands, keys and lanterns follow the same rigid bob as the edge of atk2.
function reapers(){
  const master=read('first-poses');
  const bx=[0,0,-1,-1,-2,-3,-4,-5,-6,-6,-6,-6,-5,-4,-3,-2,-1,-1,0,0];
  const by=[0,1,2,3,4,4,4,3,2,1,-1,-2,-3,-4,-4,-4,-3,-2,-1,0];
  for(let id=0;id<(sample?1:8);id++){
    start(162,206);
    const key='reaper-R2-h'+Math.floor(id/2)+'-T'+(id%2+1)+'-idle';
    for(cell=0;cell<20;cell++){
      const t=cell*PI/10;
      for(let y=0;y<206;y++)for(let x=0;x<162;x++){
        // Two travelling waves. Loose outer strips start above the inner trailing ends.
        const outer=Math.min(1,Math.max(0,(49-x)/15));
        const free=Math.min(1,Math.max(0,(y-166)/17));
        const hem=Math.max(free,outer*Math.max(0,Math.min(1,(y-100)/48)));
        const lag=(y-153)*.094+x*.036+id*.47;
        const drift=sin(t-lag)+sin(lag);
        const fold=sin(2*t+x*.23)-sin(x*.23);
        const u=x-round(hem*(3.25*drift+.76*fold));
        const v=y-round(hem*(1.9*fold+.7*drift));
        if(u<0||u>=162||v<0||v>=206)continue;
        const j=(v*master.width+id*162+u)*4,d=master.data;
        if(!d[j+3])continue;
        const glow=round(hem*(1-cos(t))*Math.max(0,sin(lag+t))*13);
        const i=((y+by[cell])*out.width+cell*162+x+bx[cell])*4;
        if(x+bx[cell]<1||x+bx[cell]>=161||y+by[cell]<1||y+by[cell]>=205)throw Error(key+' clipped');
        out.data[i]=d[j];out.data[i+1]=Math.min(255,d[j+1]+glow);
        out.data[i+2]=Math.min(255,d[j+2]+glow);out.data[i+3]=d[j+3];
      }
    }
    save(key);
  }
}
if(!flags.has('--skeletons')&&(!sample||flags.has('--reapers')))reapers();

// Keys from the original shout (8) and stagger (0). The hood, hands and
// scythe are one rigid group, with trailing motion confined to free cloth.
// The alternate swing follows the same 20 contact poses as the primary.
function reaperReactions(){
  const keys=PNG.sync.read(fs.readFileSync(path.join(__dirname,'grave-reaction-keys.png')));
  const rest=read('first-poses');
  for(let id=0;id<(sample?1:8);id++){
    const key='reaper-R2-h'+(id>>1)+'-T'+(id%2+1);
    const swing=read(key+'-atk2');
    for(const action of ['boo','hurt','atk']){
      start(162,206);
      const slash=action==='atk',hurt=action==='hurt';
      for(cell=0;cell<20;cell++){
        const t=cell*PI/10;
        const ease=(a,b)=>.5-.5*cos(PI*Math.max(0,Math.min(1,(cell-a)/(b-a))));
        const force=hurt?ease(-1,4)-ease(4,17):ease(0,8)-ease(10,20);
        const recoil=hurt?ease(7,13)-ease(13,19):0;
        const accent=hurt?cell<17:cell>=3&&cell<=16;
        const src=slash?swing:accent?keys:rest;
        const ax=162*(slash?cell:id),ay=hurt&&accent?206:0;
        const dx=slash?0:round(hurt?-8*force+2.5*recoil:2.6*sin(t)-2.5*force+(accent?2:0));
        const dy=slash?0:round(hurt?-5*force+3*recoil:-8*force+(accent?5:0));
        for(let y=0;y<206;y++)for(let x=0;x<162;x++){
          const side=Math.max(0,Math.min(1,(45-x)/15))*Math.max(0,Math.min(1,(y-98)/48));
          const tail=Math.max(0,Math.min(1,(y-155)/20));
          const loose=slash?side:Math.max(side,tail);
          const phase=.11*(y-116)+x*.043+id*.43;
          const weight=slash?.47*sin(PI*cell/19):hurt?.8+force*.23:.65+.55*force;
          const ripple=sin(t-phase)+sin(phase),curl=sin(2*t+x*.15)-sin(x*.15);
          const u=x-round(loose*weight*(3.25*ripple+.85*curl));
          const v=y-round(loose*weight*(1.72*curl+.87*ripple));
          if(u<0||u>=162||v<0||v>=206)continue;
          const i=4*((ay+v)*src.width+ax+u),d=src.data;
          if(!d[i+3])continue;
          const eye=y<100&&x>62&&d[i+1]>d[i]+38&&d[i+2]>d[i]+42;
          const shine=slash?0:round(force*(eye?29:loose*13));
          const c=d[i]*65536+Math.min(255,d[i+1]+shine)*256+Math.min(255,d[i+2]+shine);
          px(x+dx,y+dy,c,d[i+3]);
        }
      }
      save(key+'-'+action);
    }
  }
}
if(!flags.has('--skeletons')&&(!sample||flags.has('--reapers')))reaperReactions();
if(!flags.has('--check')&&names.length!==JSON.parse(fs.readFileSync(namesFile)).length)fs.writeFileSync(namesFile,JSON.stringify(names));
console.log(rows+' rows × 20 cells');
