// Offline coast geometry from workshop Waterlife V4, 66c1a6355366. Loaded by bake-waterlife.cjs.
const TAU=Math.PI*2;
  const physical = Object.freeze({
    sprat:{xy:1.12,z:.7,dz:.1}, salmon:{xy:1.08,z:1.03,dz:.1},
    crab:{xy:1.54,across:1.30,z:.87,dz:1.1,forward:-.9},
    star:{xy:1,z:1.15,dz:1.5,plane:.9}, urchin:{xy:1.17,z:.9,dz:1},
    jelly:{xy:.97,z:1.05,dz:-.65}, turtle:{xy:1.1,z:.91,dz:1.25,forward:1},
    hatch:{xy:1.17,z:1.4,dz:.1,forward:.4}, shell:{xy:.96,z:.9,dz:.7},
    dolphin:{xy:1.12,z:1.04,dz:0}, whale:{xy:1.1,z:.88,dz:.2,forward:-1},
    octo:{xy:1.18,z:.82,dz:1}, serpent:{xy:1.06,z:.73,dz:-.7},
  });
  const palettes={
    crab:['#312024','#754039','#ad5739','#dc8a51','#ffcb80'],
    salmon:['#162b3d','#425d70','#7e9fac','#c5d7d3','#f5e6cf'],
    sprat:['#142b3d','#29485b','#4d7489','#83acb9','#b6d8d5'],
    turtle:['#27362b','#46583a','#74864c','#aeb36c','#e0cd91'],
    jelly:['#3c284f','#76558d','#ad88ba','#dcb7d9','#f9e0ed'],
    star:['#613227','#a64a2c','#d9793f','#f2b06c','#ffe1a0'],
    urchin:['#211d32','#44304e','#6d446f','#9e6998','#d4a0ba'],
    pearl:['#344656','#68858b','#a8c7b7','#e0e4c9','#fff7e4'],
    shell:['#4b3541','#986e73','#c89b92','#edd1b4','#fff1d2'],
    dolphin:['#1a2e40','#3f596e','#6f8d9b','#a6bdc5','#dfebe0'],
    whale:['#172a3c','#2d455c','#526d82','#839ba8','#c3d6d0'],
    octo:['#482432','#853849','#bd5a63','#df9484','#f6ccb0'],
  };
  // All geometry is in anatomical (forward, right, height) coordinates. Faces carry depth,
  // so the body itself occludes far eyes/limbs in rear views; no frontal sprite squeezing.
  function model(g, ax, ay, d, C, water, transform, plane=.55, waterClip=false) {
    const ang=d*Math.PI/4, ca=Math.cos(ang),sa=Math.sin(ang), faces=[];
    function proj(v){const [u,r,z]=v,X=u*ca-r*sa,Y=u*sa+r*ca;return [ax+X,ay+Y*plane-z,Y+z*plane];}
    function face(v,color){v=v.map(p=>transform?transform(p):p);if(waterClip){const clipped=[];for(let i=0;i<v.length;i++){const A=v[i],B=v[(i+1)%v.length];if(A[2]>=0)clipped.push(A);if((A[2]>=0)!==(B[2]>=0)){const t=A[2]/(A[2]-B[2]);clipped.push(A.map((x,j)=>x+t*(B[j]-x)));}}v=clipped;if(v.length<3)return;}const pp=v.map(proj);let norm=[];const A=v[0],B=v[1],D=v[2];const U=B.map((x,i)=>x-A[i]),V=D.map((x,i)=>x-A[i]);norm=[U[1]*V[2]-U[2]*V[1],U[2]*V[0]-U[0]*V[2],U[0]*V[1]-U[1]*V[0]];const L=Math.hypot(...norm)||1;const ny=(norm[0]*sa+norm[1]*ca)/L,nz=norm[2]/L;
      if(ny*.835+nz*.55 < -.01) return;
      const nx=(norm[0]*ca-norm[1]*sa)/L;
      let c=typeof color==='string'?color:C[Math.max(1,Math.min(4,Math.round(1.65-nx*.92+ny*.15+nz*1.55+color)))];
      faces.push({p:pp,c,depth:pp.reduce((s,p)=>s+p[2],0)/pp.length});}
    function ball(u,r,z,ru,rr,rz,col=0,seg=12,rings=6) {
      const p=(i,j)=>{const a=i/seg*TAU,b=-Math.PI/2+j/rings*Math.PI;return[u+Math.cos(a)*Math.cos(b)*ru,r+Math.sin(a)*Math.cos(b)*rr,z+Math.sin(b)*rz];};
      for(let j=0;j<rings;j++)for(let i=0;i<seg;i++)face([p(i,j),p(i+1,j),p(i+1,j+1),p(i,j+1)],col);
    }
    function tube(A,B,r1,r2,col=0,seg=7){const V=B.map((x,i)=>x-A[i]),len=Math.hypot(...V)||1,N=V.map(x=>x/len),base=Math.abs(N[2])<.9?[0,0,1]:[0,1,0],X=[N[1]*base[2]-N[2]*base[1],N[2]*base[0]-N[0]*base[2],N[0]*base[1]-N[1]*base[0]],xl=Math.hypot(...X);for(let i=0;i<3;i++)X[i]/=xl;const Y=[N[1]*X[2]-N[2]*X[1],N[2]*X[0]-N[0]*X[2],N[0]*X[1]-N[1]*X[0]],pt=(T,r,i)=>T.map((v,j)=>v+r*(X[j]*Math.cos(i/seg*TAU)+Y[j]*Math.sin(i/seg*TAU)));for(let i=0;i<seg;i++)face([pt(A,r1,i),pt(A,r1,i+1),pt(B,r2,i+1),pt(B,r2,i)],col);ball(...A,r1,r1,r1,col,8,4);}
    function fin(v,col=0){face(v,col);face([...v].reverse(),col);}
    function eye(u,r,z,size=.45){if(sa<-.69)return;ball(u,r,z,size,size*.62,size,'#f3ddad',8,4);ball(u+size*.82,r+(r<0?-1:1)*size*.32,z+size*.1,size*.48,size*.7,size*.55,'#192331',8,4);}
    function finish(alpha=1){
      faces.sort((a,b)=>a.depth-b.depth);
      g.globalAlpha=alpha;
      // Scanline rasterization: no Canvas vector antialiasing. Native backing is exactly x2.
      for(const F of faces){const p=F.p.map(v=>[v[0]*2,v[1]*2]);const min=Math.floor(Math.min(...p.map(v=>v[1]))),max=Math.ceil(Math.max(...p.map(v=>v[1])));g.fillStyle=F.c;
        for(let y=min;y<max;y++){const xs=[];for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length];if((a[1]<=y+.5&&b[1]>y+.5)||(b[1]<=y+.5&&a[1]>y+.5))xs.push(a[0]+(y+.5-a[1])*(b[0]-a[0])/(b[1]-a[1]));}xs.sort((a,b)=>a-b);for(let i=0;i+1<xs.length;i+=2){const x=Math.ceil(xs[i]-.5),end=Math.ceil(xs[i+1]-.5);if(end>x)g.fillRect(x,y,end-x,1);}}
      }
      g.globalAlpha=1;
    }
    return{ball,tube,fin,eye,finish,bounds:()=>faces.length?{x0:Math.min(...faces.flatMap(f=>f.p.map(v=>v[0]))),x1:Math.max(...faces.flatMap(f=>f.p.map(v=>v[0]))),y0:Math.min(...faces.flatMap(f=>f.p.map(v=>v[1]))),y1:Math.max(...faces.flatMap(f=>f.p.map(v=>v[1])))}:{x0:ax,x1:ax,y0:ay,y1:ay}};
  }
  function outline(cv,C){const g=cv.getContext('2d'),im=g.getImageData(0,0,cv.width,cv.height),src=new Uint8ClampedArray(im.data),D=im.data,w=cv.width,h=cv.height;const color=C[0].match(/\w\w/g).map(x=>parseInt(x,16));for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4;if(src[i+3])continue;for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){if(x+dx<0||x+dx>=w||y+dy<0||y+dy>=h)continue;const q=((y+dy)*w+x+dx)*4;if(src[q+3]){D[i]=color[0];D[i+1]=color[1];D[i+2]=color[2];D[i+3]=src[q+3];break;}}}g.putImageData(im,0,0);}
  function build(k,a,p,d,meta) {
    const {w,h,ax,ay}=meta,cv=document.createElement('canvas');cv.width=w*2;cv.height=h*2;cv.fine=2;const g=cv.getContext('2d'),C=(k==='salmon'&&a==='swim')?palettes.sprat:(palettes[k]||palettes.turtle);
    const phase=(a==='atk'?.94:1)*p*TAU, reach=Math.cos(phase), s=Math.sin(phase),once=Math.sin(p*Math.PI),die=a==='die';
    const fade=die?1-p*.8:k==='corm'&&a==='dive'?Math.max(.2,1-Math.max(0,p-.6)*2):1;
    let carryPoint=null, birdSplash=false;
    let T=null;
    const water=false;
    if(die && k==='crab'){
      // Roll onto the side while lowering the silhouette toward its support.
      const tilt=p*Math.PI*.43, ca=Math.cos(tilt), sa=Math.sin(tilt);
      const pivot=3;
      T=([u,r,z])=>[u,r*ca-(z-pivot)*sa,(z-pivot)*ca+r*sa+pivot*(1-p*.7)];
    }
    if((k==='salmon'||k==='dolphin')&&a==='jump') {const lift=once*(k==='salmon'?7:13),pitch=(.5-p)*1.5,cs=Math.cos(pitch),sn=Math.sin(pitch);T=([u,r,z])=>[u*cs+z*sn+(k==='dolphin'?(p*22-11):0),r,z*cs-u*sn+lift];}
    const P=physical[k]||{xy:1,z:1,dz:0},pose=T;T=([u,r,z])=>{const v=[u*P.xy+(P.forward||0),r*(P.across||P.xy),z*P.z+(P.dz||0)];return pose?pose(v):v;};
    const M=model(g,ax,ay,d,C,water,T,P.plane||(['star','shell'].includes(k)?.75:.55),false),{ball,tube,fin,eye}=M;
    const E=(u,r,z,ru,rr,rz,col=0)=>ball(u,r,z,ru,rr,rz,col);
    if(k==='crab'){
      const sink=a==='hide'?p*6:0,z=4-sink+(a==='idle'?s*.22:0),lift=a==='atk'?once*2:0;
      // Four pairs of walking legs, two articulated chelipeds. Ventral death surface is separate.
      for(const side of [-1,1])for(let i=0;i<4;i++){const u=-2.2+i*1.4,v=side*(4.1+i*.25),step=a==='walk'?Math.sin(phase+i*1.7+side)*.8:0;const A=[u,side*2.4,z],B=[u-.9,v,die&&p>.32?z+1.5:z-.7+step],D=[u-1.7,v+side*.9,die&&p>.32?z+2.5:Math.max(.1,2.45-sink+step)];tube(A,B,.38,.27,-.3);tube(B,D,.27,.11,-.7);}
      E(0,0,z,3.3,3.5,1.45,die&&p>.32?1:0);E(-.4,0,z+.85,2.5,2.5,.65,die&&p>.32?'#e7b991':.1);
      if (!die || p < .32) {
        // Overlapping ridges follow the dome and wrap around the sides.
        for (const side of [-1, 1]) {
          for (let i = 0; i < 4; i++) {
            const u = -2.25 + i * 1.2;
            const height = z + 1.65 - Math.abs(u) * .26;
            fin([[u-.52,side*.58,height],[u+.17,side*1.1,height+.16],[u+.38,side*2.28,height-.34],[u-.27,side*1.97,height-.22]], i % 2 ? '#c97840' : '#e0a05d');
            tube([u-.52,side*.58,height],[u-.27,side*1.97,height-.22],.07,.06,'#723e37',5);
          }
        }
      }for(let i=0;i<5;i++){const u=-2+i;for(const side of [-1,1]){E(u,side*2.7,z+.6,.4,.45,.25,-.25);fin([[u-.35,side*2.7,z+.5],[u,side*3.5,z+.5],[u+.35,side*2.7,z+.5]],-.2);}}for(const side of [-1,1])tube([-1.8,side*1.2,z+1.44],[1.2,side*1.5,z+1.15],.07,.07,-.6);
      for(const side of [-1,1]){const wave=(a==='atk'||a==='idle')?Math.cos(phase+side*.64)*.58:0;
        const A=[1.8,side*2.2,z],B=[3,side*3.6,z-.25+lift+wave],D=[4.4,side*3.6,z-.8+lift+wave];tube(A,B,.5,.4,-.4);tube(B,D,.4,.5,0);E(...D,1.13,.88,.74,.36);const gape=a==='atk'?(.2+once*.9):.35+s*.1; tube([4.6,side*3.85,z-.8+lift+wave],[5.9,side*(3.8+gape),z-.8+lift+wave],.56,.14,.55);tube([4.6,side*3.3,z-.8+lift+wave],[5.8,side*(3.35-gape),z-.75+lift+wave],.46,.12,.16);if((!die||p<.32) && Math.sin(d*Math.PI/4)>-.69){tube([2.1,side*1.3,z+.8],[2.9,side*1.3,z+2],.18,.22,-.5);eye(2.95,side*1.3,z+2,.62);}}
      if(die&&p>.32)for(let i=0;i<4;i++)tube([-.8+i*.7,-2,z+1.25],[-.8+i*.7,2,z+1.25],.1,.1,'#a67c69');

    } else if(k==='hatch'){
      // Противоположные ласты по диагонали работают в паре. На переносе
      // ласт сгибается и приподнимается, в опорной фазе остаётся на песке.
      const z=1+.08*Math.cos(2*phase), nod=Math.cos(phase-.65);
      for(const side of [-1,1])for(const end of [-1,1]){
        const beat=phase+(side===end?Math.PI:0)+(end<0?.56:0);
        const lift=.58*Math.max(0,Math.sin(beat)), drift=.65*Math.cos(beat);
        const A=[end*.76,side*.57,z-.22];
        const B=[end*1.04+drift*.55,side*1.02,.52+lift*.52];
        const D=[end*1.39+drift,side*(1.48+.24*Math.cos(beat-.8)),.08+lift];
        tube(A,B,.25,.19,-.45);
        tube(B,D,.22,.13,-.25);
        fin([B,D,[D[0]-.34,D[1],D[2]],[B[0]-.23,B[1],B[2]]],-.1);
      }
      tube([-1,0,z-.2],[-1.72,s*.15,z-.41],.23,.09,-.5);
      const head=[1.92+.09*nod,.07*s,z+.1*nod];
      tube([.82,0,z-.17],head,.31,.25,-.2);
      E(...head,.45,.33,.32,.28);
      E(head[0]+.18,head[1]+.28,head[2]+.12,.21,.19,.22,'#192331');
      E(0,0,z,1.35,.93,.6,-.38);
      E(-.07,0,z+.11,1.15,.84,.59,.08);
      for(const u of [-.57,.14,.72])E(u,.23,z+.62-u*u*.2,.27,.25,.12,u<0?'#e0cd91':'#74864c');
    } else if(k==='turtle'){
      const q=1,z=(3+.23*reach)*q,b=(a==='swim'?s: a==='walk'?s*.5:s*.58)*q;
      for(const side of [-1,1])for(const end of [-1,1]){const A=[end*2.6*q,side*2*q,z-.6*q],B=[(end*3.7+b*side)*q,side*3.6*q,z-.5*q+(end===1?b:-b)*.4],D=[(end*4.9+b*side)*q,side*(3.9+.43*reach*end)*q,z-1.7*q+.65*q*side*end*reach];fin([A,[B[0]+q,B[1],B[2]],D,[B[0]-q,B[1],B[2]]],-.3);tube(A,B,.55*q,.35*q,-.4);}
      tube([-3.8*q,0,z],[-5.5*q,0,z-.3*q],.55*q,.12*q,-.5);
      const head=a==='idle'?.52+.48*reach:1;if(head>.05){tube([3*q,0,z],[(3.1+head*2.3)*q,0,z+.25*q],.8*q,.65*q,.1);E((3+head*3)*q,0,z+.4*q,1.15*q,.8*q,.8*q,.2);for(const side of [-1,1])eye((3.7+head*3)*q,side*.6*q,z+.65*q,.25*q);}
      E(0,0,z,4.1*q,2.8*q,2*q,-.3);E(-.2,0,z+.25*q,3.65*q,2.45*q,1.85*q,.2);
      // Raised scutes with visible seams, in body coordinates rather than a painted screen cross.
      for(let u=-2;u<=2;u+=2)for(const r of [-1.25,0,1.25]){const zz=z+Math.sqrt(Math.max(.05,1-(u/4)**2-(r/2.8)**2))*2*q;E(u*q,r*q,zz,.83*q,.62*q,.12*q,((u+r)%2)>.5?.4:-.4);}
    } else if(k==='star'){
      E(0,0,1,1.1,1.1,.6,.2);
      // Медленная волна от основания к кончику каждого из пяти лучей.
      for(let i=0;i<5;i++){
        const angle=i*TAU/5, wave=phase+i*TAU*2/5;
        const bend=.11*Math.sin(wave),curl=.5+.5*Math.cos(wave-.69);
        const point=(r,b,z)=>[Math.cos(angle+b)*r,Math.sin(angle+b)*r,z];
        const joint=point(2.42,bend*.58,.56+.31*curl);
        const tip=point(3.63-.15*curl,bend,.13+.75*curl);
        tube(point(.5,0,1),joint,.65,.36,.1);
        tube(joint,tip,.36,.12,-.2);
        E(...point(1.75,bend*.4,1.15+.12*curl),.22,.21,.16,1);
      }
    } else if(k==='urchin'){
      E(0,0,1.3,2.1,2,1.55,-.5);
      for(let ring=0;ring<3;ring++)for(let i=0;i<12;i++){
        const angle=i*TAU/12+ring*.4,z=.4+ring*.9,r=2.2-ring*.35;
        const sway=phase+angle*2-ring*.7,tip=angle+.18*Math.sin(sway);
        const A=[Math.cos(angle)*r,Math.sin(angle)*r,z];
        const B=[A[0]+Math.cos(tip)*1.1,A[1]+Math.sin(tip)*1.1,z+.52+ring*.21+.21*Math.cos(sway)];
        tube(A,B,.16,.05,i%3===0?.8:-.6,5);
      }
    } else if(k==='sprat'){
      // У малька голова ведёт, изгиб вдоль спины нарастает к развилке хвоста.
      const z=1.03, joint=[-1.42,.51*s,z+.27*reach];
      const wave=Math.sin(phase-1.08),tip=[-2.7+.27*s,.98*wave,z+.28*Math.cos(phase-1.08)];
      const notch=[tip[0]+.35,tip[1],tip[2]];
      for(const side of [-1,1]){
        const edge=[tip[0],tip[1]+side*.11,tip[2]+side*(.89+.19*s)];
        fin([joint,edge,notch],.35);
        tube(joint,edge,.28,.14,.15);
      }
      tube(joint,[.45,0,z],.35,.61,-.3);
      E(.56,0,z,1.62,.68,.67,.05);
      fin([[-.83,.56,z],[.34,.73,z-.29],[1.55,.47,z+.05],[.3,.66,z+.14]],.81);
      E(1.66,.35,z+.13,.23,.22,.21,'#192331');
      fin([[-.89,0,z+.41],[-.65+.25*s,0,z+1.14+.26*reach],[.33,0,z+.45]],-.34);
      const finTip=[.14+.34*reach,.94,z-.61-.27*s];
      fin([[.68,.54,z],finTip,[.25,.56,z]],-.24);
      tube([.68,.54,z],finTip,.14,.08,-.28);
    } else if(k==='pearl'){
      E(0,0,1.4,1.4,1.25,1.4,.2);
      E(-.35,-.45,2.08,.6,.48,.48,.62);
      E(.22,.42,.84,.68,.54,.24,'#ad9cb0');
    } else if(k==='shell'){
      if(p>=.5){E(0,0,1,2.5,1.8,1.1,.2);tube([-2,0,1],[2,0,1],.14,.14,-.7);E(-.4,-.6,1.8,1.2,.5,.2,.6);}else for(let i=0;i<9;i++){const an=(-.8+i/8*1.6)*Math.PI;const tip=[Math.cos(an)*2.5,Math.sin(an)*2.5,1+Math.sin(i/8*Math.PI)*.9];tube([1.7,0,.5],tip,.2,.38,i%2?.2:.7,5);}E(.9,0,.4,1,1,.4,-.3);
    } else if(k==='jelly'){
      const pulse=a==='swim'?s*.6:a==='atk'?once*.8+.17*s:a==='beach'?1.05+s*.2:-p*.6,drop=die?p*3:a==='beach'?2.7:0;
      for(let i=0;i<8;i++){const an=i*TAU/8,r=2.6;let prev=[Math.cos(an)*r,Math.sin(an)*r,6-drop];for(let j=1;j<=6;j++){const v=[Math.cos(an)*(r+Math.sin(j*.9+phase+i)*.55+(a==='atk'?once*j*.35:0)),Math.sin(an)*r,6-drop-j*.8];tube(prev,v,.16,.13,i%2?-.1:.3,5);prev=v;}}
      E(0,0,7-drop,4.2+pulse,3.8+pulse,2.5-pulse,.3);
      // Curved ribs and scallops separate the bright crown from the darker rim.
      for(let i=0;i<8;i++){
        const t=i*TAU/8,u=Math.cos(t),r=Math.sin(t);
        tube([u*1.55,r*1.44,9-drop-pulse],[u*(3.5+pulse),r*(3.14+pulse),8.15-drop-pulse*.3],.18,.1,i%2?.43:.64,5);
        E(u*(3.87+pulse),r*(3.53+pulse),6.92-drop,.52,.49,.33,-.27);
      }E(0,0,6.7-drop,3,2.7,1.7,-.2);for(let i=0;i<4;i++){const an=i*TAU/4;E(Math.cos(an)*1.35,Math.sin(an)*1.35,8.7-drop,.5,.5,.15,1);}
    } else if(k==='octo'){
      const z=5+(a==='swim'?s*.5:0);for(let i=0;i<8;i++){const an=i*TAU/8,stretch=a==='atk'?once*2+.45*s:0;let prev=[Math.cos(an)*1.5,Math.sin(an)*1.5,z-2];for(let j=1;j<=5;j++){const r=1.5+j*(1.15+stretch*.1),bend=Math.sin(phase+i+j*.7)*.45;const v=[Math.cos(an)*r+Math.sin(an)*bend,Math.sin(an)*r-Math.cos(an)*bend,Math.max(.3,z-2-j*.55)+Math.sin(j*.7+phase+i)*.5];tube(prev,v,.65-j*.09,.56-j*.09,j%2?-.3:.1);if(j<4)E(v[0],v[1],v[2]-.1,.18,.18,.18,1);prev=v;}}
      E(-.6,0,z+2,3.3,2.8,4.2,.2);E(1.5,0,z,2.1,2.4,1.7,-.1);for(const side of [-1,1])eye(2.4,side*1.7,z+1,.55);
      if(die)for(let i=0;i<5;i++)E(Math.cos(i*2.4)*p*6,Math.sin(i*2.4)*p*4,1,1+p*2,1+p,1,'#393045');
    } else {
      const isWhale=k==='whale',isDolphin=k==='dolphin',small=k==='sprat',isSalmon=k==='salmon';
      const fairy=!isWhale&&!isDolphin&&!small&&!isSalmon;
      const L=isWhale?20:isDolphin?6.5:fairy?(meta.w===34?12:9):isSalmon?5.7:2.4;
      const R=isWhale?4:isDolphin?1.7:fairy?(meta.w===34?2.6:3.7):isSalmon?1.3:.7;
      const z=isWhale?2:isDolphin?2.5:fairy?5.3:isSalmon?(a==='swim'?.8:2.2):1;
      const wag=s*(isWhale?.9:isDolphin?.8:fairy?1.1:.5);
      // Complete tapered body rings with a broad head, narrow caudal peduncle and bifurcated tail.
      let prev=[-L*.8,0,z];for(let i=1;i<=12;i++){const t=i/12,u=-L*.8+t*L*1.65,v=[u,Math.sin((1-t)*2)*wag,z],rad=R*(.35+Math.sin(t*Math.PI)*.65);tube(prev,v,Math.max(R*.25,rad*.92),rad,0,10);prev=v;}
      // Broken ribbons of color follow the flank and shade into the belly.
      for(const side of [-1,1]){
        for(let i=1;i<8;i++){
          const t=i/9,u=-L*.8+t*L*1.65;
          const r=R*(.35+Math.sin(t*Math.PI)*.65);
          const drift=Math.sin((1-t)*2)*wag;
          const length=L*(isWhale?.13:.105);
          const inset=side*r*.78+drift;
          fin([[u-length,inset,z-r*.47],[u-length*.35,inset+side*r*.14,z-r*.13],
               [u+length,inset+side*r*.12,z-r*.19],[u+length*.26,inset,z-r*.56]],
              isWhale?-.35:isDolphin?.18:i%3===0?.47:.12);
          if(!small&&i%2===0){
            const high=side*r*.64+drift;
            fin([[u-length*.58,high,z+r*.66],[u,high+side*r*.12,z+r*.62],
                 [u+length*.55,high,z+r*.78],[u-length*.12,high-side*r*.06,z+r*.79]],.72);
          }
        }
      }
      if(isDolphin)tube([L*.7,0,z],[L*1.1,0,z-.35],R*.55,R*.18,.3);
      const tail=[-L*.87,s*R*.7,z+reach*R*(small?1.1:.37)],tip=-L*(fairy?1.45:1.12);
      if(isWhale||isDolphin){for(const side of [-1,1])fin([tail,[tip,side*R*1.8,z+wag*.6+reach*R*.64],[-L*.83,side*R*1.2,z+.1]],-.2);}
      else fin([tail,[tip,tail[1]+wag,z+R*(1.5+(small?1.15:.45)*reach)],[-L*1.05,tail[1]+wag,z],[tip,tail[1]+wag,z-R*1.5]],.2);
      fin([[-L*.2,0,z+R*.6],[-L*.4,0,z+R*(isWhale?1.6:2.1)],[L*.2,0,z+R*.8]],-.4);
      for(const side of [-1,1]){fin([[L*.3,side*R*.7,z],[L*.02,side*R*1.7,z-R*(.7+.31*reach)],[-L*.25,side*R*.8,z-.2]],side<0?-.5:.2);eye(L*.65,side*R*.65,z+R*.3,small?.15:isWhale?.4:isDolphin?.3:fairy?.65:.28);}
      if(fairy||isSalmon)for(let i=0;i<6;i++)for(const side of [-1,1])E(-L*.4+i*L*.14,side*R*.93,z+(i%2?.35:-.2),.25,.08,.19,.6);
    }
    const B=M.bounds(),padX=Math.max(2,Math.ceil(Math.max(0,-B.x0,B.x1-w))+1),padY=Math.max(2,Math.ceil(Math.max(0,-B.y0,B.y1-h))+1);
    cv.width=(w+padX*2)*2;cv.height=(h+padY*2)*2;g.translate(padX*2,padY*2);
    if(k==='crab'&&a==='hide'){g.save();g.beginPath();g.rect(-padX*2,-padY*2,cv.width,(ay-2-p*3+padY)*2);g.clip();M.finish(fade);g.restore();}else M.finish(fade);outline(cv,C);
    // Burrowing sand, surface waterline and native spout/splash are outside the animal geometry.
    g.scale(2,2);
    if(k==='crab'&&a==='hide'){g.fillStyle='#ac8961';g.fillRect(ax-7,ay-2-p*3,14,1+p*3);g.fillStyle='#ddc28e';g.fillRect(ax-6,ay-2-p*3,12,.5);}
    if(k==='pearl'){g.fillStyle='#fff7e4';g.fillRect(ax-.7+.8*s,ay-2.2+.65*reach,1,.5);}
    const waterline={whale:18,dolphin:6,turtle:6,serpent:43,tent:12,kraeye:24,mermaid:6,vodyanoy:6}[k];
    if(waterline&&a!=='jump'&&a!=='walk'&&!(k==='turtle'&&a==='idle')){
      const half=Math.min(waterline,Math.floor(w*.45));
      g.fillStyle='#a9cfcb';
      g.fillRect(ax-half,ay-.5,half*2,.5);
    }
    if(k==='whale'&&a==='spout'){const height=[4,9,13,14,12,8][Math.min(5,Math.floor(p*5.99))];g.fillStyle='#d7e9df';g.fillRect(ax+7,ay-height,1,height);for(const side of [-1,1])for(let j=0;j<5;j++)g.fillRect(ax+7+side*j*(.6+p),ay-height+j*j*.18,.5,j%2?1:.5);}
    if(a==='jump'&&(p===0||p===1)){g.fillStyle='#e5eee5';for(let i=0;i<5;i++)g.fillRect(ax-5+i*2.5,ay-(i%2)*1.5,.5,1);}
    return{cv,ax:ax+padX,ay:ay+padY,padX,padY,nativeAx:ax,nativeAy:ay,nativeW:w,nativeH:h,carryPoint};
  }
