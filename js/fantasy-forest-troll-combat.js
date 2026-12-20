(() => {
  'use strict';
  if (typeof document === 'undefined' || !document.currentScript?.src || typeof Image !== 'function' || typeof URL !== 'function') return;

  const assets = new URL('../assets/fantasy/forest-troll-combat/', document.currentScript.src);
  const directions = ['S', 'SE', 'E', 'NE', 'N', 'NW', 'W', 'SW'];
  const opposite = { NW: 'NE', W: 'E', SW: 'SE' };
  const motion = new WeakMap();
  const contacts = new WeakMap();
  const frames = new Map();
  const errors = [];
  const maxFrames = 48;
  let pack, atlas, active;

  const guards = phase => phase === 'parry' || /^p\d+$/.test(phase);

  function heading(actor) {
    const previous = motion.get(actor);
    if (actor.st === 'die' && previous) return previous.direction;
    let dx = previous ? actor.x - previous.x : 0;
    let dy = previous ? actor.y - previous.y : 0;
    const target = actor.tg && neuUnit(actor.tg);
    if ((actor.st === 'atk' || guards(actor.fr)) && target) {
      dx = target.x - actor.x;
      dy = target.y - actor.y;
    } else if (Math.hypot(dx, dy) < .001) {
      if (actor.st === 'home') {
        dx = actor.hx - actor.x;
        dy = actor.hy - actor.y;
      } else if (actor.st === 'roam') {
        dx = actor.wx - actor.x;
        dy = actor.wy - actor.y;
      } else if (!previous && target) {
        dx = target.x - actor.x;
        dy = target.y - actor.y;
      }
    }
    const direction = Math.hypot(dx, dy) >= .001
      ? directions[(Math.round(Math.atan2(dx, dy) / (Math.PI / 4)) + 8) % 8]
      : previous?.direction || (actor.vf ? 'S' : actor.face < 0 ? 'W' : 'E');
    motion.set(actor, { x: actor.x, y: actor.y, direction });
    return direction;
  }

  function requestedFrame(actor, requested) {
    if (actor.st !== 'atk') return requested;
    const frame = /^r\d+$/.test(requested) && Number.isFinite(actor.atkT) ? naAtkFr(actor.atkT) : requested;
    // Damage is attempted inside a5, before the native index advances to a6.
    return frame === 'a5' && actor.hit ? 'strike' : frame;
  }

  function drawContactClub(context, rig, aim) {
    const [x, y] = rig.grip;
    const dx = aim[0] - x, dy = aim[1] - y;
    const length = Math.hypot(dx, dy), angle = Math.atan2(dy, dx);
    const [sx, sy, width, height] = pack.clubHead;
    context.save();
    context.translate(x, y);
    context.rotate(angle);
    TrollMotion.shaft(context, 'forest', length);
    context.translate(length, 0);
    context.rotate(-.63);
    context.drawImage(atlas, sx, sy, width, height, -width / 2, -height / 2, width, height);
    context.restore();
  }

  // The atlas's SE attack, block and first prone pose came from the green,
  // long-tusked walk set. Use the same ochre troll as the surrounding frames.
  // Coordinates below are in the 2x frame, before mirroring for SW.
  let quarter;
  function quarterLayers() {
    // Scanline masks keep a hard pixel edge around the joints. Each row gives
    // y and the left/right outline. The adjacent pieces overlap at the joints.
    function piece(phase, rows) {
      const { source: [sx, sy], offset: [ox, oy] } = pack.keys[pack.views.SE[phase]];
      const x = Math.min(...rows.map(p => p[1])), y = rows[0][0];
      const cv = mkCanvas(Math.max(...rows.map(p => p[2])) - x, rows.at(-1)[0] - y);
      const c = cv.getContext('2d');
      for (let i = 1; i < rows.length; i++) {
        const [top, l, r] = rows[i-1], [bottom, left, right] = rows[i];
        for (let j = top; j < bottom; j++) {
          const mix = (j - top) / (bottom - top);
          const a = Math.round(l + mix * (left - l)), b = Math.round(r + mix * (right - r));
          if (b > a) c.drawImage(atlas, sx + a - ox, sy + j - oy, b-a, 1, a-x, j-y, b-a, 1);
        }
      }
      return {cv, x, y};
    }
    return {
      legs: piece('v4', [[205,145,235],[221,138,238],[269,138,254]]),
      chest: piece('v4', [[155,193,221],[178,192,238],[184,171,234],[191,161,234],[202,155,234],[216,151,234],[224,154,225],[233,158,218],[246,203,218]]),
      far: piece('v4', [[177,258,263],[185,247,270],[190,229,270],[207,229,257],[218,240,244]]),
      hood: piece('a0', [[128,149,260],[182,149,260],[194,149,222],[198,149,204]]),
      upper: piece('a0', [[162,182,189],[169,173,196],[182,168,198],[199,163,195],[207,170,188],[212,178,180]]),
      arm: piece('a0', [[189,173,179],[196,165,191],[204,166,196],[211,172,198],[220,182,205],[227,188,212],[237,189,212],[243,195,206]]),
    };
  }

  function quarterSwing(c, motion, rig, aim, reach, release) {
    const layers = quarter || (quarter = quarterLayers());
    const f = motion.frame;
    const block = motion.mode === 'p';
    // Anticipation, downswing and follow-through. The native hit alone places
    // the club on a target. Without it the troll swings through empty air.
    const keys = block ? [
      [0,0,199,230,.46],[4,-.08,222,207,-.57],[8,-.13,218,191,-.86],
      [11,-.16,216,195,-.78],[15,-.06,218,210,-.32],[19,0,199,231,.47],
    ] : [
      [0,0,199,230,.46],[2,-.08,151,209,-.12],[3,-.13,138,180,-.6],
      [4,-.17,150,148,-.69],[5,-.17,179,133,-.43],[6,-.07,211,145,-.01],
      [7,.09,231,162,.46],[8,.19,243,187,.89],[9,.26,248,204,1.08],
      [11,.38,248,204,.98],[13,.27,248,204,.93],[14,.23,245,206,.91],
      [15,.17,236,215,.79],[17,.05,214,224,.55],[19,0,199,231,.47],
    ];
    let k = 1;
    while (keys[k][0] < f) k++;
    const lo = keys[k-1], hi = keys[k], t = (f-lo[0])/(hi[0]-lo[0]);
    const [, tilt, x, y, angle] = lo.map((v, i) => v + (hi[i]-v)*t);
    const locked = rig && !release;
    const grip = locked ? rig.grip : [x,y];
    const lean = locked ? Math.max(.245,tilt) : tilt;
    function draw(part, px=0, py=0, radians=0, tx=px, ty=py) {
      c.save();
      c.translate(tx,ty);
      c.rotate(radians);
      c.drawImage(part.cv,part.x-px,part.y-py);
      c.restore();
    }
    // Let the shoulders follow through and rise again around the planted
    // feet. The elbow compensates while the contact point remains stationary.
    const dip = block ? 0 : [0,2,5,8,6,3,1][f-8] || 0;
    draw(layers.legs);
    c.save();
    c.translate(200 + dip*.5,225 + dip);
    c.rotate(lean);
    c.translate(-200,-225);
    const response = Math.sin(Math.PI * f/19);
    draw(layers.far,233,193,block ? .76 + .56*response : .81 - 1.64*response,
      233 + response*4,193 - response*3);
    draw(layers.chest);
    draw(layers.hood);
    c.restore();
    // Solve the elbow from the shoulder and the required grip, keeping both
    // segment lengths fixed. The same hand holds the club throughout.
    const sx = 200 + dip*.5 - 16*Math.cos(lean) + 48*Math.sin(lean);
    const sy = 225 + dip - 16*Math.sin(lean) - 48*Math.cos(lean);
    const dx = grip[0]-sx, dy = grip[1]-sy, d = Math.hypot(dx,dy);
    const upper = Math.hypot(-6,23), lower = Math.hypot(21,31);
    const bend = Math.acos(Math.max(-1, Math.min(1, (d*d+upper*upper-lower*lower)/(2*d*upper))));
    const a = Math.atan2(dy,dx)+bend;
    const ex = sx + upper*Math.cos(a), ey = sy + upper*Math.sin(a);
    const b = Math.atan2(grip[1]-ey,grip[0]-ex);
    draw(layers.upper,184,177,a-Math.atan2(23,-6),sx,sy);
    const extension = block ? 0 : Math.min(1,f/8,(19-f)/7);
    const length = 51 + (reach-51)*extension;
    const tip = rig ? aim : [x + length*Math.cos(angle), y + length*Math.sin(angle)];
    drawContactClub(c, {grip}, tip);
    draw(layers.arm,178,200,b-Math.atan2(31,21),ex,ey);
  }

  function frame(direction, phase, nativeFlip = false, aim = null, reach = 51) {
    if (!pack || !atlas) return null;
    const view = opposite[direction] || direction;
    const mirrored = Boolean(opposite[direction]) !== nativeFlip;
    const index = pack.views[view]?.[phase];
    if (index === undefined) return null;
    const rig = aim && (phase === 'strike' || phase === 'a6' || phase === 'a7' || phase === 'a8') ? pack.contactBodies?.[view] : null;
    const pose = naPose(phase);
    const fade = /^d\d+$/.test(phase) ? pose.fade : 0;
    const flash = /^h\d+$/.test(phase) ? pose.hurt : 0;
    let motion = active && typeof TrollMotion !== 'undefined' && TrollMotion.sample(active.actor,phase,active.campaign);
    // A mirrored co-op actor can carry only a native frame, without clocks.
    // Keep its SE model consistent without synthesising any simulation time.
    if (!motion && view === 'SE') {
      if (/^a\d+$/.test(phase)) motion = {mode:'a', frame:Math.round(+phase.slice(1)*19/(NA_N-1))};
      else if (/^p\d+$/.test(phase)) motion = {mode:'p', frame:Math.round(+phase.slice(1)*19/(NA_HURT_N-1))};
      else if (phase === 'parry') motion = {mode:'p', frame:8};
      else if (phase === 'strike' || phase === 'windup' || phase === 'recover') {
        motion = {mode:'a', frame:{windup:5,strike:10,recover:16}[phase]};
      }
    }
    const key = `${index}:${mirrored}:${fade}:${flash}${rig ? ':' + phase + ':' + aim.join(',') : ''}` +
      (motion ? ':' + motion.mode + motion.frame + ':' + reach : '');
    if (frames.has(key)) {
      const hit = frames.get(key);
      frames.delete(key);
      frames.set(key, hit);
      return hit;
    }
    const { w, h, ax, ay } = pack.geometry;
    const canvas = document.createElement('canvas');
    canvas.width = w * 2;
    canvas.height = rig || (view === 'SE' && motion?.mode === 'a' && reach > 51) ? 408 : h * 2;
    canvas.fine = 2;
    const c = canvas.getContext('2d');
    c.imageSmoothingEnabled = false;
    c.globalAlpha = 1 - fade;
    if (mirrored) {
      c.translate(canvas.width, 0);
      c.scale(-1, 1);
    }
    if (view === 'SE' && (motion?.mode === 'a' || motion?.mode === 'p')) {
      quarterSwing(c, motion, rig, aim, reach, phase === 'a8');
    } else {
      const prone = view === 'SE' && /^d[45]$/.test(phase);
      const entry = pack.keys[prone ? pack.views.SE.d6 : rig ? rig.index : index];
      if (rig) drawContactClub(c, rig, aim);
      if (motion) TrollMotion.paint(c,atlas,pack,'forest',view,entry,motion,rig);
      else c.drawImage(atlas, ...entry.source, ...entry.offset, entry.source[2], entry.source[3]);
    }
    if (flash > 0) {
      c.globalCompositeOperation = 'source-atop';
      c.globalAlpha = Math.min(.4, flash * .3);
      c.fillStyle = '#ffe8d8';
      c.fillRect(0, 0, canvas.width, canvas.height);
    }
    canvas.forestTrollPhase = phase;
    if(motion) canvas.trollMotion = motion;
    canvas.forestTrollContact = rig ? aim : null;
    const result = { cv: canvas, w, h: canvas.height / 2, ax: mirrored ? w - ax : ax, ay, hi: true };
    frames.set(key, result);
    if (frames.size > maxFrames) frames.delete(frames.keys().next().value);
    return result;
  }

  const nativeDraw = neuDraw;
  const nativeFrame = naFrame;
  naFrame = function (kind, phase = 'i0') {
    if (active && (kind === 'troll' || kind === 'trollF')) {
      const { actor, direction } = active;
      const action = requestedFrame(actor, phase);
      const view = opposite[direction] || direction;
      const rig = pack.contactBodies?.[view];
      let contact = contacts.get(actor);
      if (!contact && rig && actor.st === 'atk' && actor.tg && (actor.hit || view === 'SE')) {
        const target = neuUnit(actor.tg);
        if (target) {
          const scale = active.campaign ? 1 : n2Sz(actor), facing = opposite[direction] ? -1 : 1;
          const x = target.x * TILE - Math.round(actor.x * TILE);
          const y = target.y * TILE - 18 - Math.round(actor.y * TILE + 6);
          contact = { direction, aim: [
            Math.round(pack.geometry.ax * 2 + x * 2 / (scale * facing)),
            Math.round(pack.geometry.ay * 2 + y * 2 / scale),
          ] };
          if (actor.hit) contacts.set(actor, contact);
        }
      }
      // Anticipate only the projected club length. An actual impact still
      // requires the simulation's hit flag and its frozen target coordinates.
      const reach = view === 'SE' && contact ?
        Math.min(124, Math.round(Math.hypot(contact.aim[0]-rig.grip[0], contact.aim[1]-rig.grip[1]))) : 51;
      let aim = actor.hit ? contact?.aim : null;
      if (aim && rig && action === 'a8') {
        aim = aim.map((value, i) => Math.round(value * .63 + (rig.grip[i] + (i ? 24 : 28)) * .37));
      }
      const sprite = frame(direction, action, actor.face < 0, aim, reach);
      if (sprite) return sprite;
    }
    return nativeFrame(kind, phase);
  };
  neuDraw = function (context, actor) {
    if (actor.k !== 'troll' || !pack) return nativeDraw(context, actor);
    if (actor.st !== 'atk' || !actor.hit) contacts.delete(actor);
    const previous = active;
    const contact = contacts.get(actor);
    const direction = contact && !guards(actor.fr) ? contact.direction : heading(actor);
    active = { actor, direction };
    try {
      return nativeDraw(context, actor);
    } finally {
      active = previous;
    }
  };

  // Campaign raiders have already been translated and mirrored by foeDrawRaider.
  // Use the same directional body and contact rig as the forest encounter.
  if (typeof FSPEC !== 'undefined' && FSPEC.campTroll) {
    const nativeCampaign = FSPEC.campTroll.draw;
    FSPEC.campTroll.draw = function (context, actor) {
      if (!pack) return nativeCampaign(context, actor);
      if (actor.st !== 'atk' || !actor.hit) contacts.delete(actor);
      const direction = contacts.get(actor)?.direction || heading(actor);
      const previous = active;
      active = { actor, direction, campaign: true };
      context.save();
      try {
        let phase;
        if (actor.st === 'die') {
          context.translate(0, -Math.min(6, actor.dt * 12));
          context.rotate(-Math.min(1.45, actor.dt * 4));
          phase = naDieFr(actor.dt);
        } else if (Game.time - (actor.hurtT ?? -9) < .3) phase = naHurtFr(Game.time - actor.hurtT);
        else if (actor.st === 'atk') phase = naAtkFr(actor.atkT);
        else if (actor.st === 'chase') phase = naWalkFr((actor.ph || 0) * 1.2);
        else phase = naIdleFr(Game.time, actor.id);
        const sprite = naFrame('troll', phase);
        blitFine(context, sprite.cv, -sprite.ax, -sprite.ay);
      } finally {
        context.restore();
        active = previous;
      }
    };
  }

  const ready = Promise.all([
    fetch(new URL('frames.json', assets)).then(response => {
      if (!response.ok) throw Error('Forest troll frame map could not be loaded');
      return response.json();
    }),
    (async () => {
      const image = new Image();
      image.src = new URL('forest-troll.png', assets).href;
      await image.decode();
      return image;
    })(),
  ]).then(([data, image]) => {
    if (!data.keys.length || !directions.slice(0, 5).every(view => data.views[view])) throw Error('Incomplete forest troll frame map');
    pack = data;
    atlas = image;
    return true;
  }).catch(error => {
    errors.push(error.message);
    return false;
  });

  globalThis.ForestTrollCombat = { ready, errors, frame, cacheSize: () => frames.size, maxFrames };
})();
