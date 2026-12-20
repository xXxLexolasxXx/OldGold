/* 0.11.99 echoes of fallen dwarves/heroes: every native outfit and tool. */
'use strict';
(() => {
 if(window.FantasyEchoPolish)return;
 const frames=20;
 const cache = new Map();
 const poseBank = window.FantasyEchoPoseBank || {};
 const poses = new Map();
 const approvedReady = Promise.resolve(Object.keys(poseBank));

 // Variants retain the pose, pivot and movement of a specific master.
 // Their own key is never reported as an approved pose.
 const outfits = {
  gminer:'gstonemason', ghopgrower:'gfarmer', garmorer:'gsmelter', gtanner:'gbuilder',
  gserf:'gbuilder', gcarpenter:'gbuilder', gmiller:'gbuilder', gbaker:'gbuilder',
  gbreeder:'gbuilder', gherder:'gbuilder', gstableman:'gsmelter', gbutcher:'gsmelter',
  genchanter:'gsmelter', gbrewer:'gbuilder', gcarter:'gbuilder', glamplighter:'gsmelter',
 };
 // Guild apparitions and villagers reuse the same articulated pose, but keep
 // a costume and a tool specific to the profession recorded at death.
 const extras={
  fisher:['rod'],healer:['phial'],scribe:['quill'],kid:['kite','#bf612f','#607f75'],
  warrior:['sword','#77879c','#7b3d33'],archer:['bow','#517344','#855235'],
  rogue:['dagger','#493754','#585067'],mage:['orb','#5661a6','#40365d'],
  barbarian:['axe','#ba522e','#90502b'],paladin:['sunblade','#cec090','#577997'],
  monk:['beads','#c7752f','#9a4f2e'],druid:['branch','#47673a','#7f683d'],
  bard:['lute','#a73f64','#705078'],priest:['mace','#d3c7ac','#88644a'],
 };
 for(const role of Object.keys(extras))outfits['g'+role]=['mage','rogue','monk','priest','healer'].includes(role)?'gsmelter':'gbuilder';
 for(const role of ['warrior','archer','mage','rogue'])outfits['ggm_'+role]=outfits['g'+role];
 const plain=role=>role.replace(/^gm_/,'');
 const toolFor=role=>extras[plain(role)]?.[0]||EC_TOOL[role];
 function residentKey(key) {
  if(typeof key==='string'&&/^[rh]/.test(key)&&Object.hasOwn(extras,key.slice(1)))key='g'+key.slice(1);
  if (Object.prototype.hasOwnProperty.call(poseBank, key)) return key;
  if (Object.prototype.hasOwnProperty.call(outfits,key) && poseBank[outfits[key]]) return key;
  return poseBank.gbuilder ? 'gbuilder' : null;
 }

 // Breeder and herder share today's workwear. The older breeder cap from
 // people.js keeps those two professions distinct in historical saves.
 const fabric = {serf:'#4e8a2a',baker:'#dcd6c1',enchanter:'#765990',breeder:'#b7687d'};
 const rgb=hex=>hex.slice(1).match(/../g).map(s=>parseInt(s,16));
 function dress(pixels,role,source) {
  const {data:d,width:w}=pixels;
  const colors=DWARF_WORKWEAR[role]||extras[plain(role)]?.slice(1);
  const cap=rgb(fabric[role]||colors[0]);
  const coat=rgb(colors?.[1]||'#467a36');
  const tint=(i,col,v)=>{
   for(let j=0;j<3;j++)d[i+j]=col[j]*Math.min(1.2,v)+Math.max(0,v-1.2)*90;
  };
  // Keep the deep folds, highlights and pixel edge, including the low brim.
  for(let y=0;y<44;y++)for(let x=0;x<w;x++){
   if(source==='gstonemason' && y>=13 && x>=Math.max(27,y+11))continue;
   const i=(y*w+x)*4;
   const light=d[i]*.3+d[i+1]*.6+d[i+2]*.1;
   if(!d[i+3]||light<29)continue;
   if(y<20){
    if(x>=30&&source!=='gfarmer'||Math.abs(d[i]-d[i+2])<7)continue;
    tint(i,cap,light/(source==='gsmelter'?73:source==='gfarmer'?115:96));
   }else if((y>=24&&x<15&&y<35||x<9&&y>=35||x>=16&&x<=21&&y>=35)&&light<154){
    tint(i,coat,light/76);
   }
  }
  // Profession-specific details from the workwear, in the master's pixel grid.
  function trim(x,y,rows){
   const palette={w:'#d9d2ac',s:'#a78e6b',h:'#ffe697',a:'#e08a37',b:'#967344',d:'#433120',
     m:'#abb6be',n:'#5a6572',v:'#728241',l:'#a5b958',g:'#3b4726'};
   rows.forEach((row,j)=>[...row].forEach((ch,i)=>{
    if(palette[ch])d.set([...rgb(palette[ch]),255],((y+j)*w+x+i)*4);
   }));
  }
  if(role==='miner'){
   trim(1,0,['....h...','...hh...','...ha...','..ahha..','..awha..','...aa...',
    '..wwws..','..wwss..','..wwss..','..wwss..','..wwss..','.bbbbbb.','.ddbbdd.']);
  }else if(role==='armorer'){
   trim(7,13,['......mmmmmm.......','..mmmmnnnnnnmmmm...','mmnnnnnnwhnnnnnnmm.','hhnnddddssddddnnhh.','ssdd..........ddss.']);
  }else if(role==='tanner'){
   trim(5,22,['..bbssb','.bsbbbd','bssbbd.','bsbbd..','bbbd...','bbd....']);
  }else if(role==='hopgrower'){
   trim(5,9,['.glv..g','gllv.gvg','.gvgglv','..glvvg','..vlvg.','..gvv..','...g...']);
  }else if(role==='enchanter'){
   trim(10,9,['..h......','..w....h.','hhhhh..a.','..w......','..h......']);
  }
  const badge=plain(role);
  if(badge==='fisher'){
   trim(8,10,['m..m','mm.m','.mmm','..m.','..m.','.mm.']);
  }else if(badge==='scribe'||badge==='bard'||badge==='archer'){
   trim(3,3,['ww......','sww.....','ssww....','.sww....','..sww...','..sww...','...ssw..','....ss..','.....b..','.....b..','.....b..']);
  }else if(badge==='healer'){
   trim(10,9,['..vg..','..vg..','llvlvv','vvgvgg','..vg..','..vg..']);
  }else if(badge==='warrior'||badge==='paladin'){
   trim(7,11,['.......mmnn.......','......nwwmn.......','...nnnnmmmnmmm....','.nmmmmmwhwmmmnnnn.','mwmmnnnshsnmmmmmmm','nnnddddmwmnnnnnddd','.......nmn........']);
  }else if(badge==='mage'){
   trim(8,8,['...h.....','..whw....','hhhhh..s.','..wsw....','...s.....','......h..']);
  }else if(badge==='rogue'){
   trim(10,12,['...m..','..mwm.','.mmwmn','..mmn.','...n..']);
   trim(17,21,['nnnnmmnnn','.nnnnnmn.','..dnnnn..','....dn...']);
  }else if(badge==='kid'){
   trim(12,1,['.ha.','hhha','hhaa','.aa.']);
  }else if(badge==='monk'){
   trim(6,13,['....ssbbbbbbbb......','.sbbahhhahhhahbbbb..','baaabbbbbbbbbbaaaabb','bbdd..........ddbbbb']);
  }else if(badge==='barbarian'){
   trim(3,7,['w.......................w','ws.....................ws','sws...................sws','swss..................wss','.swss................wss.','..swbb.............bbws..','...bbb.............bbb...']);
  }else if(badge==='priest'){
   trim(11,7,['..h..','..h..','..h..','hhwhh','..h..','..a..','..a..']);
  }else if(badge==='druid'){
   trim(5,7,['glg..l..','vllgglvg','.gllvvvg','..glglg.','...gvvg.','..bg....']);
  }
  if(role.startsWith('gm_')){
   trim(8,11,['h...h...h..','ah.hh..ha..','ahhhahhha..','.abbbbaa...','.ahwhwha...','..bbbbb....']);
   trim(5,26,['..aaahhaaa..','.ahwhahwhha.','ahhbaaaabaaa','bbbd....dbbb']);
  }
  return fitTool(pixels,role,source);
 }

 // Use the native EC_TOOL artwork and the same grip coordinates for the pose
 // and its moving arm. Only the tool is replaced. Fingers stay in front.
 function fitTool({data:d,width:w,height:h},role,source){
  const tool=toolFor(role);
  if(['hammer','scythe','pick'].includes(tool))return null;
  // Both raised-hammer poses are 40 texels wide. Cut up to the knuckles.
  for(let y=16;y<=30;y++){
   const x=y<20||y===30?30:28;
   d.fill(0,4*(y*w+x),4*(y+1)*w);
  }
  if(tool==='fist')return null;
  const [gx,gy]=grips[source];
  const layer=new Uint8Array(w*h);
  const wood=['#37241e','#65402b','#905837','#bf8d54','#e1b273'];
  const steel=['#242434','#444451','#717986','#a4b1b8','#d6e1d9'];
  const linen=['#41312a','#7f6041','#a7895e','#d1b988','#f1e7c7'];
  const glow=['#8a4923','#c27225','#e3ad52','#ffd877','#fff3b7'];
  const jewel=['#322449','#58427a','#916bc1','#bfa7e5','#ede4ff'];
  const jade=['#16392e','#285442','#398961','#71b97b','#bfe6a0'];
  const materials=[wood,steel,linen,glow,jewel,jade].map(r=>r.map(rgb));
  const stroke=(x,y,n)=>{
   if(x>=0&&x<w&&y>=0&&y<h)layer[y*w+x]=n;
  };
  // Shorten the long farm shafts to match the reach of the master's pick.
  const size=tool==='staff'||tool==='pitch'?1.15:tool==='whip'?1.55:2;
  const dx=tool==='mug'||tool==='sack'?5:tool==='lamp'?4:0;
  const artist={
   fillRect(x,y,b,t){
    const color=this.fillStyle;
    const material=color==='#e8f8ff'||color==='#8a8a9a'?2:
     color==='#e8e0c8'||color==='#e8d8b8'||color==='#ffffff'?3:
     color==='#fff0a0'?4:color==='#795ea4'?5:1;
    const wide=tool==='pitch'?4:2;
    for(let j=Math.round(size*y);j<Math.round(size*(y+t));j++){
     const shift=dx+Math.round(Math.max(0,-j)*(tool==='whip'?.05:tool==='sack'||tool==='mug'?0:.22));
     const span=tool==='pitch'&&b===1?2:wide*b;
     for(let i=wide*x;i<wide*x+span;i++)stroke(gx+shift+i,gy+j,material);
    }
   },
  };
  // Pixel coordinates are relative to the raised fist. The centre of the
  // handle passes behind the knuckles on both right- and left-facing frames.
  function equipment(){
   const mark=(x,y,n)=>stroke(gx+x,gy+y,n);
   const line=(x,y,X,Y,k,width=1)=>{
    const m=Math.max(Math.abs(X-x),Math.abs(Y-y),1);
    for(let i=0;i<=m;i++)for(let j=0;j<width;j++)mark(Math.round(x+(X-x)*i/m)+j,Math.round(y+(Y-y)*i/m),k);
   };
   const tip=(x,y,rows)=>finial(gx+x,gy+y,rows);
   switch(tool){
    case 'rod':
     line(0,3,4,-21,1,2);line(4,-21,7,-24,1);line(7,-24,10,-24,1);
     line(10,-24,12,-21,3);line(12,-21,12,-8,3);
     tip(10,-13,['00400','04440','04440','00300','00300','20200','22200']);break;
    case 'quill':
     line(0,2,9,-18,4);
     tip(2,-21,['0000000033','0000000333','0000003333','0000033333','0000333233',
       '0003332330','0033323300','0033233330','0332333300','0332330000','0323330000','0323300000','0233000000','0200000000']);break;
    case 'phial':
     line(0,1,4,0,1,2);
     tip(2,-11,['0001111000','0004444000','0002332000','0002332000','0023333200','0233366620',
      '2336666662','2366666662','2366336662','2663333662','2666336662','0266666620','0022222200']);break;
    case 'kite':
     line(0,2,5,-12,1,2);tip(1,-16,['000440000','000444005','550044055','555044555','055535550','555440555','550440055','500444000','000044000']);break;
    case 'sword':case 'sunblade':case 'dagger':{
     const len=tool==='dagger'?13:23;
     line(-1,4,2,-5,1,2);
     line(2,-5,6,-len+2,2,tool==='dagger'?2:4);
     line(7,-len+1,8,-len,2);
     if(tool!=='dagger')line(3,-6,7,-len+2,tool==='sunblade'?4:3);
     line(-2,-6,7,-4,4,2);tip(1,-6,['444','454','444']);break;
    }
    case 'bow':
     line(0,0,1,-6,1,2);line(1,-6,4,-12,1,2);line(4,-12,8,-16,1,2);line(8,-16,8,-18,4);
     line(0,0,1,6,1,2);line(1,6,4,11,1,2);line(4,11,8,15,1,2);line(8,15,8,17,4);
     line(8,-17,8,16,3);line(1,0,13,0,1);tip(11,-2,['2000','2220','2222','2220','2000']);break;
    case 'axe':
     tip(1,-21,['00200000002','02222222222','22224422222','22221122222','02221122222','00200022222','00000000222','00000000002']);
     line(-1,3,4,-18,1,3);line(4,-17,5,-17,4,2);break;
    case 'orb':case 'branch':case 'mace':
     line(-1,4,4,-16,1,2);
     if(tool==='orb')tip(0,-24,['000055000','000535500','005553550','405555554','445555544','044555440','004444400','000440000','000440000','000110000']);
     if(tool==='mace')tip(0,-22,['000040000','004444400','042232240','422333224','422232224','042444240','004444400','000440000']);
     if(tool==='branch'){
      line(4,-15,0,-20,1,2);line(4,-15,10,-21,1,2);
      tip(0,-24,['00000660000066','60006660000666','66006600000660','66606100001100','01101100661100','01101106611000','00111101110000','00011111100000','00004140000000']);
     }
     break;
    case 'lute':
     line(0,1,9,-18,1,2);line(1,1,10,-18,3);
     tip(8,-21,['00110','44114','01110','44114','01100']);tip(0,-8,['000011110000','000111111000','001133331100','011333333110','013331133310','113311113311','113311113311','113331133311','013333333310','011344443110','001133331100','000111111000']);break;
    case 'beads':
     for(let i=0;i<15;i++){
      const a=i/15*Math.PI*2;
      tip(Math.round(5-5*Math.cos(a)),Math.round(3+7*Math.sin(a)),i%3?['11','11']:['44','44']);
     }
     tip(4,11,['040','444','040','333','333']);break;
    default:ecWeapon(artist,tool,role==='enchanter'?'#795ea4':'#c8b090');
   }
  }
  equipment();
  // The legacy rectangles define the silhouettes. Restore the gaps between
  // the tines, the loop on the tankard and the narrow neck on the flour sack.
  function finial(x,y,rows){
   rows.forEach((row,j)=>[...row].forEach((color,i)=>stroke(x+i,y+j,Number(color))));
  }
  if(role==='herder'){
   // A bent shepherd's crook, with an open centre above the grip.
   finial(31,9,['000111100','001111110','011100111','011000011','011000011',
                '111000011','110000111','110000110','110000000']);
  }else if(role==='breeder'){
   // The brass livestock bell uses the stepped crown and lip of propBell.
   finial(29,8,['0000220000','0000220000','0004444000','0044444400','0044444400',
                '0044444400','0444444440','4444444444','0000110000','0001100000']);
  }else if(tool==='pitch'){
   for(let x=27;x<=42;x++)for(let y=8;y<17;y++)stroke(x,y,0);
   for(let x=29;x<=38;x++)stroke(x,16,2);
   for(const x of [29,33,37])for(let y=10;y<=16;y++){
    const bend=Math.round((16-y)/4);stroke(x+bend,y,2);if(y!==10)stroke(x+bend+1,y,2);
   }
  }else if(tool==='whip'){
   for(const [x,y] of [[30,24],[31,23],[32,22],[37,23],[40,24],[41,25],[42,26],[42,27],[42,28],[42,29],[41,30],[40,31],[39,32],[38,32]])stroke(x,y,1);
  }else if(tool==='mug'){
   for(let y=27;y<=32;y++){
    stroke(40,y,0);stroke(41,y,0);stroke(43,y,1);
    if(y===27||y===32)for(let x=40;x<=43;x++)stroke(x,y,1);
   }
   for(let x=30;x<=39;x++){stroke(x,26,2);stroke(x,32,2);if(x%4<2)stroke(x,22,3)}
  }else if(tool==='sack'){
   for(let y=23;y<=36;y++)for(let x=28;x<=39;x++){
    const k=y<28?28-y:y>=35?y-34:0;
    if(x<28+k||x>39-k)stroke(x,y,0);
   }
   for(let x=31;x<=36;x++){stroke(x,23,1);stroke(x,20,3)}
  }else if(tool==='cleaver'){
   for(const [x,y] of [[36,19],[37,19],[36,20],[37,20],[38,28],[37,28]])stroke(x,y,0);
  }
  if(tool==='lamp'||tool==='sack'||tool==='mug'){
   for(let x=gx;x<=gx+dx;x++)stroke(x,gy,1);
  }
  const moving=new Uint8Array(w*h);
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
   const p=j*w+i,n=layer[p],left=i&&layer[p-1],right=i<w-1&&layer[p+1];
   const top=layer[p-w],bottom=layer[p+w],m=n||left||right||top||bottom;
   if(!m)continue;
   if(j>=30&&j<=35&&i<32&&d[p*4+3])continue;
   let tone=!n?0:top!==n?4:left!==n?3:right!==n||bottom!==n?1:2;
   if(tone===2){
    if(tool==='saw'||tool==='cleaver')tone=(i+j)%13<3?3:(i+j)%13>9?1:2;
    if(tool==='pin'||tool==='sack'||tool==='mug')tone=i<=34?3:i>36?1:2;
    if(n===4)tone=i===34||j<44?4:3;
   }
   d.set(materials[m-1][tone],p*4);d[p*4+3]=255;moving[p]=1;
  }
  return moving;
 }

 // The decoded texels come from the approved PNGs. Reading a pose is synchronous,
 // so the first visible frame uses the same art as later frames.
 function residentPose(id) {
  if (!id) return null;
  if (poses.has(id)) return poses.get(id);
  const key=outfits[id]||id;
  const [sourceWidth, height, pivot, rgba] = poseBank[key];
  // Leave room beyond the old hammer for profiles with wider tools.
  const width=id===key?sourceWidth:48;
  const pose = mkCanvas(width, height), context = pose.getContext('2d');
  const pixels = context.createImageData(width, height);
  const raw=Uint8ClampedArray.from(atob(rgba), ch => ch.charCodeAt(0));
  if(width===sourceWidth)pixels.data.set(raw);
  else for(let j=0;j<height;j++)pixels.data.set(raw.subarray(j*sourceWidth*4,(j+1)*sourceWidth*4),j*width*4);
  // The pick and the smelter hammer have a baked-in white gap. Remove
  // that bit of background before moving the tool away from the face.
  if(key==='gstonemason'||key==='gsmelter'){
   const low=key==='gstonemason'?17:24, high=key==='gstonemason'?25:28;
   for(let j=low;j<=high;j++)for(let i=27;i<31;i++){
    const p=(j*width+i)*4;
    if(pixels.data[p]>120&&Math.abs(pixels.data[p]-pixels.data[p+2])<=12)pixels.data.fill(0,p,p+4);
   }
  }
  const tool=id!==key?dress(pixels,id.slice(1),key):null;
  context.putImageData(pixels, 0, 0);
  // Long blades and staff tips require a shallower wrist angle to stay
  // inside the original frame. The elbow, timing and contact do not change.
  const wrist={saw:.095,staff:.095,pitch:.1,cleaver:.31,rod:.04,quill:.16,phial:.26,kite:.23,
   axe:.08,sword:.12,dagger:.28,sunblade:.12,orb:.12,bow:.15,mace:.12,lute:.18,beads:.3,branch:.06};
  const art = {pose, pivot, tool, small:id==='gkid',
   wide:!!tool && ['axe','branch','quill','lute'].includes(toolFor(id.slice(1))),
   wrist:tool?wrist[toolFor(id.slice(1))]:undefined};
  poses.set(id, art);
  return art;
 }

 // Texture coordinates of the grip, the elbow and the top of the free sleeve.
 // The palm moves with the wood. The handle never rotates inside the fist.
 const grips = {
  gbuilder: [29,33,25,37,8,35,46],
  gstonemason: [29,33,25,37,8,35,46],
  gsmelter: [29,33,25,37,8,34,46],
  gfarmer: [26,38,23,37,8,35,46],
  gwoodcutter: [26,37,23,36,8,35,46],
 };
 function separate(art,key) {
  const {pose}=art, w=pose.width,h=pose.height, [x,y,ex,ey,l,sy,hem]=grips[key];
  const base=pose.getContext('2d').getImageData(0,0,w,h);
  function layer(mask){
   const cv=mkCanvas(w,h), ctx=cv.getContext('2d'), pixels=ctx.createImageData(w,h);
   for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const p=(j*w+i)*4;
    if(base.data[p+3]&&mask(i,j)){
     pixels.data.set(base.data.subarray(p,p+4),p);
     base.data.fill(0,p,p+4);
    }
   }
   ctx.putImageData(pixels,0,0);return cv;
  }
  const arm=layer((i,j)=>{
   if(art.tool?.[j*w+i])return true;
   if(key==='gwoodcutter')return false;
   if(key==='gfarmer')return (i>=26&&j>=35&&j<=49)||(i>=23&&j>=33&&j<=41);
   if(key==='gstonemason'&&j<30){
    if(j<13)return false;
    if(j<21)return i>=Math.max(27,j+11);
    return i>=(j<23?30:j<26?29:28);
   }
   if(j<28)return i>=30&&j>=16;
   if(j<=34)return i>=27;
   return i>=26&&i+j>=60&&j<=ey+1;
  });
  const robe=layer((i,j)=>j>=hem);
  const hand=layer((i,j)=>j>=sy&&j<45&&i>=l+(j>38?1:0)&&i<=l+(j<39?5:7));
  // Continue the shaded cloth under the forearm, sampling this costume only.
  for(let j=sy;j<45;j++)for(let i=l;i<=l+7;i++){
   const p=(j*w+i)*4, q=(j*w+(i<l+3?l-1:l+8))*4;
   if(!base.data[p+3]&&base.data[q+3])base.data.set(base.data.subarray(q,q+4),p);
  }
  const torso=mkCanvas(w,h);torso.getContext('2d').putImageData(base,0,0);
  return {x,y,ex,ey,l,sy,hem,arm,hand,robe,torso};
 }
 function paintApproved(c, art, an, f, key) {
  const phase = f / frames * Math.PI * 2, progress = f / (frames - 1);
  const swing = an === 'atk' ? ecA([0,-.4,-1,-1,.6,1,.8,.3,0], f, frames) : 0;
  const recoil = an === 'hurt' ? ecA([1,.9,.65,.4,.15,0],f,frames) : 0;
  const hover = an === 'hov' ? Math.sin(phase) * 1.25 : 0;
  const {pose,pivot}=art;
  c.save();
  if (an === 'in') {
   c.beginPath(); c.rect(-EC_OX,-EC_OY,EC_W,EC_OY+1); c.clip();
   c.translate(0, Math.round((1-progress)*(art.small?22:29)*2)/2);
  }
  // Keep the full wrist arc. Limit only the body's forward lunge for long poles.
  c.translate(Math.round((swing*(art.wide && swing>0 ? .5 : 2.5)-recoil*1.5)*2)/2,
   -2.5 + Math.round((hover - recoil - (an === 'out' ? progress*3 : 0))*2)/2);
  if(art.small)c.scale(.77,.77);
  c.rotate(swing*.09-recoil*.055);
  // The resting pose uses the unsplit source on first draw and every loop.
  if(an==='hov'&&f===0){
   c.drawImage(pose,-pivot/2,-pose.height/2,pose.width/2,pose.height/2);
   c.restore();return;
  }
  const {x,y,ex,ey,l,sy,hem,arm,hand,robe,torso}=art.parts||(art.parts=separate(art,key));
  c.scale(.5,.5);c.translate(-pivot,-pose.height);
  // The smoke stream curls out of the hem in successive overlapping tufts.
  for(let j=hem;j<pose.height;j++){
   const k=(j-hem)/(pose.height-hem), lag=k*2.6;
   const d=k*(3.7*Math.sin(phase-lag)+3.7*Math.sin(lag)+swing*2);
   c.drawImage(robe,0,j,pose.width,1,Math.round(d),j,pose.width,1);
  }
  c.drawImage(torso,0,0);
  function pivotDraw(layer,px,py,a){
   c.save();c.translate(px,py);c.rotate(a);c.drawImage(layer,-px,-py);c.restore();
  }
  // Wrist and tool share a pivot, elbow rotation precedes the grip turn.
  const wind=swing<0?swing*.22:swing;
  c.save();c.translate(ex,ey);c.rotate(.17*wind+.08*Math.sin(phase)-.075*recoil);c.translate(-ex,-ey);
  pivotDraw(arm,x,y,(art.wrist??(key==='gfarmer'?-.49:.48))*wind+.055*Math.sin(phase));c.restore();
  pivotDraw(hand,l+2,sy,.24*Math.sin(phase)-(key==='gwoodcutter' ? .78 : .32)*swing+.12*recoil);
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
  const artKey = V.wisp ? null : residentKey(V.key);
  const art = residentPose(artKey);
  const key=[art?'pim:'+artKey:V.wisp?'wisp':'unavailable',an,f].join('|');if(cache.has(key))return cache.get(key);
  const cv=mkCanvas(EC_W*2,EC_H*2),c=cv.getContext('2d');c.scale(2,2);c.lineJoin='round';c.lineCap='round';c.imageSmoothingEnabled=false;c.translate(EC_OX,EC_OY);
  if(art){
   paintApproved(c,art,an,f,outfits[artKey]||artKey);
   if(outfits[artKey])cv.echoVariant=artKey;
   else cv.approvedEcho=artKey;
  }else if(V.wisp)paintWisp(c,an,f);
  if(an==='out'&&art)dissolveApproved(c,f);
  else if(an==='out'&&V.wisp){
   const image=c.getImageData(0,0,cv.width,cv.height),p=f/(frames-1);
   for(let y=0;y<cv.height;y++)for(let x=0;x<cv.width;x++){const i=(y*cv.width+x)*4;if(image.data[i+3]&&naHash(x>>1,y>>1)<p*.9)image.data[i+3]=0;}c.putImageData(image,0,0);
  }
  if(an==='hurt'){c.save();c.setTransform(1,0,0,1,0,0);c.globalCompositeOperation='source-atop';c.fillStyle='rgba(248,239,210,'+ecA([.5,.4,.3,.2,.12,.04],f,frames)+')';c.fillRect(0,0,cv.width,cv.height);c.restore();}
  cv.fine=2;cache.set(key,cv);if(cache.size>EC_CACHE_MAX)cache.delete(cache.keys().next().value);return cv;
 };
 function residentArtKey(profession) {
  return residentKey('g'+profession);
 }
 function residentSprite(profession, an, f) {
  const key=residentArtKey(profession);
  return key?ecSprite({key},an,f):null;
 }
 window.FantasyEchoPolish={ratio:2,frames,cache,approvedReady,residentArtKey,residentSprite};
})();
