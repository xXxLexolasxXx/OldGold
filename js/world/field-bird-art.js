'use strict';
const FieldBirdArt = (() => {
  const count = 20, rows = 5;
  const images = new Map(), directions = new WeakMap(), errors = [];
  const script = typeof URL === 'function' && typeof document === 'object' && document.currentScript?.src;
  const base = script && new URL('../../assets/fantasy-birds/', script);
  const ready = base && typeof fetch === 'function' ? fetch(new URL('field-birds.json', base)).then(async response => {
    if (!response.ok) throw Error('Field bird manifest unavailable');
    await Promise.all(Object.entries(await response.json()).map(async ([kind, spec]) => {
      try {
        const image = new Image();
        image.src = new URL(kind + '-field.png', base).href;
        await image.decode();
        if (image.naturalWidth !== spec.w * count || image.naturalHeight !== spec.h * rows * spec.states.length) {
          throw Error('Unexpected atlas dimensions');
        }
        images.set(kind, { image, spec });
      } catch (error) {
        errors.push(kind + ': ' + error.message);
      }
    }));
  }).catch(error => errors.push(error.message)) : Promise.resolve();

  function heading(actor) {
    const previous = directions.get(actor);
    const dx = previous ? actor.x-previous.x : 0, dy = previous ? actor.y-previous.y : 0;
    const view = Math.hypot(dx,dy) > .0001
      ? Math.round((Math.PI/2+Math.atan2(-dy,Math.abs(dx)))/(Math.PI/4)) : previous?.view ?? 2;
    if (!previous || dx || dy) directions.set(actor,{x:actor.x,y:actor.y,view});
    return view;
  }
  function drawFood(c, food, x, y) {
    c.fillStyle = food === 'bread' ? '#754b32' : '#587589';
    c.fillRect(x-1,y,3,1.5);
    c.fillStyle = food === 'bread' ? '#d9a963' : '#ccd9dc';
    c.fillRect(x-.5,y,2,.5);
  }
  function draw(c, kind, state, actor, x, y, phase, food, inheritedFacing=false) {
    const art = images.get(kind);
    if (!art) return false;
    const { image, spec } = art, {w,h,ax,ay} = spec;
    const slot = spec.states.indexOf(state);
    if (slot < 0) return false;
    const view = heading(actor);
    const frame = Math.min(count-1, Math.max(0,Math.floor(phase*count)));
    const contact = food && spec.bills[view]?.[frame];
    c.save();
    c.translate(Math.round(x),Math.round(y));
    if (!inheritedFacing && actor.face < 0) c.scale(-1,1);
    c.imageSmoothingEnabled = false;
    c.drawImage(image,frame*w,(slot*rows+view)*h,w,h,-ax/2,-ay/2,w/2,h/2);
    if (contact) drawFood(c,food,(contact[0]-ax)/2,(contact[1]-ay)/2);
    c.restore();
    return true;
  }
  const cycle = (time, period) => ((time % period) + period) % period / period;
  return {ready,errors,draw,cycle};
})();
