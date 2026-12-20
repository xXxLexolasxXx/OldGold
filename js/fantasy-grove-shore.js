// Shoreline wildlife. Positions and projections use half-world pixels.
// The frames are inked once, lazily, into small 5 × 4 sheets.
(function () {
  'use strict';
  if (globalThis.FantasyGroveShore) return;

  const TAU = Math.PI * 2, sin = Math.sin, cos = Math.cos, round = Math.round;
  const sheets = new Map(), turns = new WeakMap();
  const cycle = n => (Math.floor(n * 20) % 20 + 20) % 20;
  const once = n => Math.max(0, Math.min(19, Math.floor(n * 20)));
  const dir = (x, y) => (round(Math.atan2(x, y) * 8 / TAU) + 8) % 8;
  const size = {crab:[48,36,24,28], turtle:[48,32,24,24], hatch:[24,20,12,14],
    butterfly:[20,20,10,10], moth:[20,20,10,10]};

  // Native walk destinations are stale during a pinch. Only face is set by the
  // simulation there. A resting animal remembers the last heading on screen.
  function heading(o) {
    const dx = o.tx - o.x, dy = o.ty - o.y;
    let d = turns.get(o);
    if (o.k === 'crab' && o.st === 'atk') d = o.face < 0 ? 6 : 2;
    else if (o.st === 'swim' && Number.isFinite(o.a)) d = dir(cos(o.a), sin(o.a));
    else if ((o.st === 'walk' || o.st === 'back' || o.k === 'hatch' || d == null)
        && Math.abs(dx) + Math.abs(dy) > .001) d = dir(dx, dy);
    if (d == null) d = o.k === 'crab' ? 0 : o.face < 0 ? 6 : 2;
    turns.set(o, d);
    return d;
  }

  function paint(g, w, h, ax, ay, palette) {
    const tile = g.createImageData(w, h), data = tile.data;
    let floor = h - ay;
    function dot(x, y, colour) {
      x = round(x); y = round(y);
      if (y >= floor) return;
      const i = ((y + ay) * w + x + ax) * 4;
      const rgb = palette[typeof colour==='string' ? parseInt(colour,16) : colour];
      data[i] = rgb >> 16; data[i+1] = (rgb >> 8)&255; data[i+2] = rgb&255; data[i+3] = 255;
    }
    function line(x, y, u, v, colour) {
      const n = Math.ceil(Math.max(Math.abs(u-x), Math.abs(v-y))) || 1;
      for (let j = 0; j <= n; j++) dot(x+(u-x)*j/n, y+(v-y)*j/n, colour);
    }
    function stamp(x, y, rows, facing = 1) {
      for (let j = 0; j < rows.length; j++) {
        const row = rows[j];
        for (let i = 0; i < row.length; i++) if (row[i] !== '.') dot(x+facing*i,y+j,row[i]);
      }
    }
    return {dot,line,stamp,tile,clip(y) {floor = y;}};
  }

  function blit(c, k, state, d, f, px, py, model, palette) {
    const view = Math.min(d,8-d), [w,h,ax,ay] = size[k];
    const key = k + ':' + state + ':' + view;
    let sheet = sheets.get(key);
    if (!sheet) {
      const cv = mkCanvas(w*5,h*4);
      cv.fine = 2;
      sheet = {cv, g:cv.getContext('2d'), mask:0};
      sheets.set(key,sheet);
    }
    const x = f%5*w, y = Math.floor(f/5)*h;
    if (!(sheet.mask & (1<<f))) {
      const pen = paint(sheet.g,w,h,ax,ay,palette);
      model(pen,view,state,f);
      sheet.g.putImageData(pen.tile,x,y);
      sheet.mask |= 1<<f;
    }
    c.save();
    c.imageSmoothingEnabled = false;
    c.translate(px,py);
    // At a distant camera the gaps between two sample centres can span
    // the entire insect. Preserve its wing markings around the flight point.
    if (k === 'moth' || k === 'butterfly') {
      const z = typeof R !== 'undefined' && R.cam ? R.cam.z : 1;
      if (z > 0 && z < .8) {
        const scale = Math.min(1.7, .8 / z);
        c.scale(scale, scale);
      }
    }
    if (d > 4) c.scale(-1,1);
    c.drawImage(sheet.cv,x,y,w,h,-ax/2,-ay/2,w/2,h/2);
    c.restore();
  }

  // Wet red carapace, enamel ridges, amber eyes and the pale ventral plates.
  const coral = [0x24121b,0x48131a,0x721d1c,0x9d251b,0xc3331b,0xe6461e,
                 0xfa6926,0xff983d,0xffcf70,0xfff1c1,0x924531,0xc67c54,0xf5c38b];
  const shells = [
    ['.....1111111.....','...13788767631...','..1689676655761..','11677655665556411',
     '17545565445554341','.343444343443232.','.231224333421123.','..1232577753221..',
     '...12485355841...','....123565321....','......01110......'],
    ['....111111.....','..1378766631...','.1689966556531.','167766555555461',
     '1545556434455431','1343335544343421','.12332334423311.','..1221232188721.',
     '...11232367841..','.....11234311...','.......0110.....'],
    ['....11111....','..137886531..','.16897666531.','1767655554761',
     '1435656454541','1354344554331','.123332233531','.141222314621',
     '..1221233831.','...11232311..','.....0000....'],
    ['....111111.....','..1368776631...','.1679866555631.','177665556546541',
     '156756655454431','165454456535631','134564443444341','.1243223343231.',
     '..13354443211..','...11232211....','.....0000......'],
    ['.....1111111.....','...13678776631...','..1678965655651..','11677665655555411',
     '17556545564654341','14575565545445431','.333454454544332.','.123223333322321.',
     '..1323433334321..','....112333211....','......00000......']
  ];
  const belly = ['...1111111...','..1cc888cc1..','.1cbbbbbbbc1.','13b8ccccc8b31',
    '13abbbabbba31','12bccc8cccb21','.1aaabbbbaa1.','..13baaab31..','....11111....'];
  // Root, palm, handedness and depth of the two claws in each projection.
  const claws = [
    [[-6,1,-12,-3,-1,1],[6,1,12,-3,1,1]],
    [[-2,2,-7,0,-1,1],[6,0,12,-4,1,0]],
    [[4,-2,9,-6,1,0],[4,2,11,0,1,1]],
    [[-1,-3,-3,-7,-1,0],[6,1,11,-3,1,1]],
    [[-6,-1,-11,-5,-1,0],[6,-1,11,-5,1,0]]
  ];
  const eyes = [[[-4,-5],[4,-5]],[[0,-5],[6,-4]],[[5,-4]],[],[]];

  function crab(p,v,a,f) {
    const {dot,line,stamp} = p, q = f*TAU/20, t = f/19;
    const run = a === 'walk', bury = a === 'hide', dead = a === 'die';
    const snap = a === 'atk' ? Math.min(1,t*3.3,(1-t)*2.5) : 0;
    const sink = bury ? round(t*14) : 0, flip = dead && f >= 7;
    const bob = run ? round(.6*sin(2*q)) : a === 'idle' ? round(.65*sin(q)) : 0;
    const y = -7 + sink + bob - (dead ? round(4*sin(Math.min(1,t*1.7)*Math.PI)) : 0);
    const angle = v*Math.PI/4, side = cos(angle), forward = sin(angle);
    const leg = (s,i) => {
      const u = q + i*2.35 + (s<0 ? Math.PI : 0), step = run ? cos(u)*1.6 : cos(u)*.6;
      const lift = run ? Math.max(0,sin(u))*2.5 : 0;
      const b = (i-1.5)*3, spread = 12+(i===1 || i===2 ? 2 : 0);
      const root = round(s*side*5+b*forward*.74);
      const knee = round(s*side*(spread-2) + forward*b + step*.42);
      const toe = round(s*side*spread + forward*b*1.55 + step);
      const h = round(y + 1 + .21*(b*side-s*forward*7) - lift*.46);
      const ground = flip ? y-8+round(sin(q+i)*2) :
        round(.22*(b*side-s*forward*7)-lift) - 1 + sink;
      line(root,y+2,knee,h,0); line(root,y+3,knee,h+1,1);
      line(root,y+1,knee,h-1,4); line(knee,h,toe,ground,0);
      line(knee+s,h,toe+s,ground,0); line(knee,h-1,toe,ground-1,3);
      dot(knee,h-1,7); dot(knee+s,h,5);
    };
    const arm = (joint,j) => {
      const [rx,ry,cx,cy,s,near] = joint;
      const wave = q+j*2.3, reach = snap * (near ? 5 : 2);
      const x = cx + round(reach*forward + (run ? sin(wave)*.85 : 0));
      const h = y + cy + round(sin(wave)*.85 - snap*(near?6:3));
      const elbow = round((rx+x)*.5), jointY = y+ry+2-round(snap*2+cos(wave+.85)*.65);
      const gap = a === 'atk' ? (f>=6 && f<=13 ? (f===9 || f===10 ? 0 : 3) : 1)
        : round(1+cos(wave));
      for (let i = 2; i >= -1; i--) {
        const ink = [6,4,2,0][i+1];
        line(rx,y+ry+i,elbow,jointY+i,ink); line(elbow,jointY+i,x,h+i,ink);
      }
      // Vertical forearms need width across the stroke too.
      if (Math.abs(h-jointY)>Math.abs(x-elbow)) {
        for (let i=-1;i<=1;i++) line(elbow+i,jointY,x+i,h,[2,6,1][i+1]);
      }
      stamp(elbow-1,jointY-1,['764','542','210']);
      // The fixed finger and the curved movable finger share a knuckle.
      stamp(x-3*s,h-2,['..1111.','.178651','1696541','1554431','.13321.','..111..'],s);
      dot(x+round(1.35*sin(wave+.65)),h-1,cos(wave+.3)>.15 ? 9 : 8);
      stamp(x+s,h-6,['.11','1661','1791','1661','1431'],s);
      line(x-s,h-2,x-(1+gap)*s,h-4,1);
      line(x,h-2,x-gap*s,h-4,6);
      stamp(x-(1+gap)*s,h-5,['11','871','541'],s);
      if (!gap) {dot(x,h-5,7);dot(x,h-4,5);}
    };
    if (bury) p.clip(0);
    for (const s of [1,-1]) for (let i=0;i<4;i++) leg(s,i);
    if (!flip) claws[v].forEach((a,i)=>{if (!a[5]) arm(a,i);});
    if (flip) stamp(-6,y-4,belly);
    else {
      stamp(-[8,8,6,7,8][v],y-5,shells[v]);
      dot(-1+round(3*sin(q+.15)),y-3,cos(q)>.1 ? 8 : 7);
      for (const [ex,ey] of eyes[v]) {
        const h = y+ey-round(.65*cos(q+ex))-round(2*snap);
        line(ex,y-2,ex,h,1);line(ex+1,y-2,ex+1,h,5);
        stamp(ex-1,h-2,f===15 && a==='idle' ? ['....','.11.','1771','.11.'] :
          ['.11.','1901','1801','.21.']);
      }
      claws[v].forEach((a,i)=>{if (a[5]) arm(a,i);});
    }
    if (bury) {
      const r = round(2+t*10);
      line(-r,-1,r,-1,10);
      for (let i=-r+1;i<r;i+=3) {dot(i,-2,11);dot(i+1,-2,12);}
      dot(round((r-1)*cos(q)),-1,11);
    }
  }

  // Carved amber scutes over a moss-green collar. The flippers pass beneath
  // the marginal plates. In the rear views even the neck passes behind them.
  const reed = [0x1e1a16,0x3c2416,0x673516,0x93511e,0xb36a24,0xd78c33,0xf5bd51,
                0xffe691,0x192a20,0x31451e,0x526622,0x869638,0xb9c756,0xfcf1b3,
                0x7bbec5,0xc1ebde];
  const domes = [
    ['......11111......','....125676521....','...15765345651...','..1465245423551..',
     '.146426775423341.','.132515653315421.','12664222222345421','14543767565233421',
     '12342654434322221','.134122222123421.','..1266545655421..','....112222111....'],
    ['.......111111.....','.....1256776511...','...1157654356651..','..145653556325641.',
     '.1463236776531321.','135626454542255421','144235543322355321','122454214654212331',
     '134543234543312221','.1222232342213351.','..12551222145521..','....11365554311...',
     '......1111111.....'],
    ['.......111111.......','.....1256776511.....','...1157664256651....','..1466534555356511..',
     '.145524677654225541.','14532655654211545421','13346653322465334431','12465321235554321221',
     '12454324554333233521','.122223222222125421.','..1256545565543211..','....112333333211....'],
    ['......111111......','....1256776521....','...1567542565411..','..156532552365541.',
     '.1465136775213431.','145324556542234421','135455322224553321','124553135653223421',
     '144321355421244321','.1234123421245331.','..13541121244321..','....12565543111...',
     '......111111......'],
    ['......11111......','....115676511....','...15765345651...','..1465246423551..',
     '.146426775423451.','.133215653313421.','14556422222465321','14443256545233431',
     '12331354334322221','.132213333123431.','..1246655564321..','....112222111....']
  ];
  const heads = [
    ['..88888..','.8bcccb8.','8bcbbabb8','8d0bcb0d8','800ccc008','.8ccacc8.','..8ddd8..','...999...'],
    ['..8888..','.8cccb8.','8ccbbba8','8bd0bc08','8a00cbc8','.8bbacc8','..8ddd8.','...998..'],
    ['..8888..','.8ccbb8.','8cbd0bc8','8ab00bc8','8abbccc8','.89add8.','..8898..'],
    ['..8888..','.8cccb8.','8bccbbb8','8bbacba8','89baaab8','.899a98.','..8888..'],
    ['..8888..','.8ccbb8.','8bccabb8','8bbbcba8','8ababaa8','.89aa98.','..8888..']
  ];
  const necks = [[0,4],[9,3],[15,0],[9,-4],[0,-6]];
  // Two rows per view. Each pair is the rear then front attachment on a flank.
  const paddles = [
    [[-5,-2,-9,-2], [5,-2,9,-2], [-5,2,-10,7], [5,2,10,7]],
    [[2,-3,4,-7], [6,0,11,-1], [-5,0,-10,5], [1,3,-2,7]],
    [[-5,-2,-9,-5], [5,-2,9,-6], [-5,2,-9,7], [5,2,10,7]],
    [[-5,0,-10,-3], [1,-3,1,-7], [0,2,1,7], [6,0,11,5]],
    [[-5,-3,-9,-6], [5,-3,9,-6], [-5,2,-9,7], [5,2,9,7]]
  ];
  function turtle(p,v,a,f) {
    const {dot,line,stamp}=p, q=f*TAU/20, swim=a==='swim', lay=a==='lay';
    const y=-8+round(.7*sin(lay || swim ? q : 2*q));
    const retreat=lay ? Math.max(0, -cos(q))*7 : 0;
    const [nx,ny]=necks[v];
    const hx=round(nx*(1-retreat/15)), hy=y+ny-round(.85*sin(q-.8)+retreat*ny/8);
    const head=()=>{
      if (retreat>6.2) return;
      const bx=round(nx*.57),by=y+round(ny*.48);
      for(let j=-2;j<=2;j++)line(bx,by+j,hx,hy+j,[8,11,10,9,8][j+2]);
      stamp(hx-4,hy-3,heads[v]);
    };
    for (let i=0;i<4;i++) {
      const [rx,ry,tx,ty]=paddles[v][i];
      const ph=q+((i===0 || i===3)?0:Math.PI)+i*.24, swing=cos(ph), up=Math.max(0,sin(ph));
      const x=tx+round(swing*(swim?3:lay?.7:1.55));
      const h=(ty===7?0:swim?y+ty:Math.max(-8,ty-3))+round(swim?2*sin(ph):-(lay?1:2.6)*up);
      const hand=round((rx+x)*.5+swing),elbow=round((y+ry+h)*.5+.6*sin(ph));
      const side=x<0?-1:1;
      for(let j=2;j>=-2;j--) {
        const col=[8,11,10,9,8][j+2];
        line(rx+j,y+ry,hand+j,elbow,col);
        line(hand+j,elbow,x+round(j*.5),h,col);
      }
      line(x-side,h-1,x+side,h-1,10);
      line(hand,elbow,x-side,h-1,11);
      dot(x-side,h,9);dot(x+side,h-1,10);
      dot(x-side,h-1,11);dot(x,h-2,11);
      dot(hand-1,elbow,12); dot(x,h-1,11); dot(x+side,h,8);
      line(hand+1,elbow,x+1,h-1,10);
      line(hand-1,elbow+1,x-1,h-1,11);
      dot(x,h,lay || swim ? 9 : 12);dot(hand,elbow+1,9);
    }
    if (v>2 || retreat>2) head();
    const tail=round(-nx*.7);
    line(0,y,tail,y+round(-ny*.9+sin(q)*.6),9);
    stamp(-[8,9,10,9,8][v],y-6,domes[v]);
    // Warm glint moves across the crown as the shell rocks on the stride.
    dot(-1+round(2.7*sin(q)),y-4,cos(q+.05)>.1 ? 7 : 6);
    if (v<3 && retreat<=2) head();
    if (swim) {
      // Broken reflections that follow the stroke rather than a straight cut.
      const offset=round(2*cos(q));
      line(-11+offset,-2,-5+offset,-2,14);
      line(-9+offset,-2,-7+offset,-2,15);
      line(4-offset,-1,9-offset,-1,14);
      dot(10-offset,-2,15);dot(5-offset,-1,15);dot(-11+offset,-3,15);
    }
  }

  const smallShell = [
    ['..11111..','.1576541.','146524541','135253431','.1245421.','..11111..'],
    ['...1111..','.1157651.','156536541','132453431','.1245221.','..11111..'],
    ['..11111..','.1567541.','146526531','133453321','.1255421.','..11111..'],
    ['..11111..','.1576551.','165246431','134532341','.1245431.','..11111..'],
    ['..11111..','.1567651.','145252541','132454231','.1255521.','..11111..']
  ];
  function hatch(p,v,a,f) {
    const {dot,line,stamp}=p, q=f*TAU/20, y=-3+round(.54*sin(q*2));
    const [nx,ny]=necks[v];
    const x=round(nx*.41), h=y+round(ny*.48+sin(q-.6)*.75);
    const head=()=>stamp(x-1,h-1,v>2?['8cb8','ab98','8998']:v===0?['8cc8','0cb0','8dd8']:['8cc8','ab08','8bd8']);
    for(let i=0;i<4;i++) {
      const [rx,ry,tx,ty]=paddles[v][i],ph=q+((i===0||i===3)?0:Math.PI)+.28*i;
      const ux=round(tx*.46+cos(ph)),uy=ty===7?round(.5-Math.max(0,sin(ph))*1.6):y+round(ty*.45+sin(ph));
      line(rx*.4,y+ry*.35,ux,uy,8);dot(ux,uy-1,cos(ph+.4)>.1?12:11);dot(ux-Math.sign(ux),uy,9);
    }
    if(v>2)head();
    stamp(-4,y-3,smallShell[v]);
    dot(round(1.9*sin(q+.05)),y-2,cos(q+.25)>.1 ? 7 : 6);
    dot(-2,y-1,5+round(1.55*cos(q+.25)));
    dot(2,y-1,4+round(1.55*sin(q-.18)));
    if(v<=2)head();
  }

  // Five natural butterfly colours and one nocturnal ivory-and-umber moth.
  // Each pair of wings is attached to the thorax in body coordinates.
  const flies = [
    [0x361b12,0x84400d,0xc9790e,0xf0d040,0xfff58e,0xfffce0],
    [0x272036,0x615687,0xa295c5,0xf4f4f6,0xffffee,0xffffff],
    [0x401527,0x7d1c38,0xc33c57,0xe86a8a,0xffc59f,0xfff5bb],
    [0x121832,0x263967,0x3e76c4,0x8ab4f0,0x98edfe,0xfff9d1],
    [0x301516,0x792318,0xbd431b,0xf09040,0xffdb72,0xfff6d2],
    [0x362517,0x80552a,0xc69b56,0xefe6cc,0xffefb7,0xfffff1]
  ];
  const butterflyColours=['#f0d040','#f4f4f6','#e86a8a','#8ab4f0','#f09040'];
  function wings(p,v,state,f) {
    const night=state==='5', angle=v*Math.PI/4, dx=sin(angle),dy=cos(angle);
    const q=f*TAU/20, open=.5-.5*cos(q);
    const height=round((night?1.8:2.4)*(1-open)+.8*sin(q));
    const {dot,line}=p;
    const project=(x,y,h)=>[x*dy+y*dx, .76*(y*dy-x*dx)-h];
    function wing(s) {
      // The hindwing leads the return stroke. A darker root separates both
      // lobes, leaving an eye spot on the broader leading edge.
      const reach=(night?1.7:2)+(night?3.5:4.2)*open;
      const sweep=sin(q)*1.1;
      for (let i=1;i<=Math.ceil(reach);i++) {
        const u=Math.min(i/reach,1), side=i*s;
        const tip=(night?2.7:3.6)*u+sweep*u+.8*sin(Math.PI*u);
        const [x,y]=project(side,tip,height*u);
        const [bx,by]=project(side,-(night?3:2.6)*sin(Math.PI*u*.89),height*u*.55);
        const [rx,ry]=project(side,0,height*u*.82);
        line(x,y,bx,by,u===1?1:3);
        if(u<1) {
          line(x,y,rx,ry,u<.34?2:night?4:3);
          dot(x,y,u<.6?4:5);dot(bx,by,u<.7?2:1);
          if(i>2)dot(rx,ry,2);
        }
      }
      const [x,y]=project(s*(reach-.85),1.75+sweep*.7,height*.84);
      if (open>.38) dot(x,y,night?2:1);
      const [u,w]=project(s*reach*.66,-1.05,height*.45);
      dot(u,w,night ? 4+Math.sign(round(2*sin(q))) : 4);
      const [lx,ly]=project(s*reach*.66,1.1+sweep*.7,height*.7);
      dot(lx,ly,cos(q+s*.48)>.2?3:5);
    }
    const [hx,hy]=project(0,2,0),[tx,ty]=project(0,-2.5,0);
    wing(1);
    line(hx,hy,tx,ty,0);
    wing(-1);
    line(hx,hy,tx,ty,night?2:0);
    dot(0,0,night?5:1);
    dot(hx,hy,0);dot(tx,ty,night?4:1);
    if(v<3)for(const s of [-1,1]){
      const [x,y]=project(s*1.25,3,0);
      line(hx,hy,x,y,night?3:1);
      dot(hx,hy,0);
    }
  }

  function butterfly(c,b) {
    const x=b.x*TILE, y=b.y*TILE, ph=b.ph || 0;
    const colour=Math.max(0,butterflyColours.indexOf(b.col));
    const dx=b.tx-b.x,dy=b.ty-b.y;
    const d=Math.abs(dx)+Math.abs(dy)>.001 ? dir(dx,dy) : 0;
    c.save();
    c.fillStyle='rgba(10,8,4,.18)';c.fillRect(round(x)-1,round(y)+2,3,1);
    blit(c,'butterfly',String(colour),d,cycle(ph/Math.PI),round(x*2)/2,
      round((y-10-sin(ph*.5)*2)*2)/2,wings,flies[colour]);
    c.restore();
  }

  function moths(c,o) {
    const alpha=o.fade ? Math.max(0,1-o.fade/1.2) : Math.min(1,(WL_SPEC.moth.life[1]-o.life)/1.5+.2);
    c.save();c.globalAlpha *= alpha*.9;
    for(let j=0;j<o.n;j++) {
      const a=Game.time*(1.3+j*.27)+j*2.1+o.id, r=3+j*1.6;
      const x=(o.lx || o.x)*TILE+cos(a)*r,y=(o.ly || o.y)*TILE-12+sin(a*1.4)*r*.6;
      const d=dir(-sin(a),.84*cos(a*1.4));
      blit(c,'moth','5',d,cycle((Game.time*18+j)/4),round(x*2)/2,round(y*2)/2,wings,flies[5]);
    }
    c.restore();
  }

  if (typeof drawButterfly === 'function') drawButterfly=butterfly;
  if (typeof wlDraw === 'function') {
    const native=wlDraw;
    wlDraw=function(c,o) {
      if(o.k==='moth') return moths(c,o);
      return native.apply(this,arguments);
    };
  }

  function coast(c,o) {
    const k=o.k, d=heading(o), ph=o.ph || 0;
    const x=round(o.x*TILE), y=round(o.y*TILE)+(k==='hatch'?1:2);
    if (k === 'crab') {
      const a = ['walk','atk','die','hide'].includes(o.st) ? o.st : 'idle';
      const f = a==='idle' ? cycle(ph*5/6) : a==='walk' ? cycle(ph*14/8) : once(a==='atk'?ph*12/9:ph);
      c.save();
      c.fillStyle='rgba(30,20,10,.23)';
      c.fillRect(x-5,y-1,10,1);c.fillRect(x-4,y,8,1);
      if (a==='die') c.globalAlpha *= 1-Math.max(0,f-11)*.1;
      blit(c,k,a,d,f,x,y,crab,coral);
      c.restore();
      return;
    }
    if (k === 'hatch') return blit(c,k,'walk',d,cycle(ph*12/6),x,y,hatch,reed);
    const a=o.st==='swim'?'swim':o.st==='lay'?'lay':'walk';
    const f=cycle(ph*(a==='swim'?6/8:a==='walk'?7/8:3/6));
    blit(c,k,a,d,f,x,y,turtle,reed);
  }

  if (typeof slDraw === 'function') {
    const native = slDraw;
    slDraw = function (c,o) {
      if (o.k === 'crab' || o.k === 'turtle' || o.k === 'hatch') return coast(c,o);
      return native.apply(this,arguments);
    };
  }
  globalThis.FantasyGroveShore = Object.freeze({ready:Promise.resolve(),errors:[]});
})();
