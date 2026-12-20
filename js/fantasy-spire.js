'use strict';
// A single footprint and doorway for the stronghold, its ruins and the act IV apparition.
(() => {
  if (!globalThis.FantasySpireBank || typeof atob !== 'function' || typeof foeTowerSprite !== 'function') return;
  const bank = window.FantasySpireBank, palette = atob(bank.palette);
  const versions = [];
  const centers = [[64,89,0,0],[51,88,0,0],[76,88,0,0],[64,126,0,0],
                   [64,168,0,0],[64,210,0,0],[38,142,0,0]];
  function decode(ruin) {
    const bytes=atob(ruin ? bank.ruin : bank.spire);
    const cv=mkCanvas(256,584), ctx=cv.getContext('2d');
    const stone=ctx.createImageData(256,584), lamp=ctx.createImageData(256,584);
    let at=0;
    for(let y=0;y<584;y++){
      const left=bytes.charCodeAt(at++), end=left+bytes.charCodeAt(at++);
      for(let x=left;x<end;x++){
        const idx=bytes.charCodeAt(at++)*3;
        if(!idx)continue;
        const r=palette.charCodeAt(idx),g=palette.charCodeAt(idx+1),b=palette.charCodeAt(idx+2);
        const j=(y*256+x)*4;
        // Only the green panes illuminate. Mullions, ivy and gold tracery keep their own colours.
        if(y<445 && y>145 && g>r*1.35 && g>b*1.12 && g>17){
          const k=Math.min(1,g/110);
          stone.data.set([6+12*k,12+28*k,20+22*k,255],j);
          lamp.data.set([30+170*k,124+128*k,63+74*k,255],j);
        }else stone.data.set([r,g,b,255],j);
      }
    }
    ctx.putImageData(stone,0,0);
    const mask=mkCanvas(256,584);
    mask.getContext('2d').putImageData(lamp,0,0);
    return {cv,W:128,H:292,cx:64,base:289,tip:8,wins:ruin?[]:centers,yD:ruin?99:67,
      panes(c,x,y,strength){
        if(!strength||ruin)return;
        c.save();c.imageSmoothingEnabled=false;c.globalAlpha*=Math.min(1,strength);
        c.drawImage(mask,70,146,90,300,x+35,y+73,45,150);c.restore();
      }
    };
  }
  foeTowerSprite = function(ruin) {
    const i=ruin?1:0;
    return versions[i] || (versions[i]=decode(i));
  };
})();
