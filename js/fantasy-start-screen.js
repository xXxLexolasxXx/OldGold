'use strict';
// The title scene is independent of the simulation and its sprite bank.
(() => {
  const screen = document.getElementById('loading');
  const picture = document.getElementById('fantasy-menu-art');
  const backdrop = document.getElementById('fantasy-load-cv');
  const dancers = document.getElementById('fantasy-dance-cv');
  if (!screen || screen.classList.contains('hidden')) return;
  const poster = picture?.querySelector('img');
  const portrait = matchMedia('(orientation: portrait) and (max-width: 700px)');
  const tallSource = picture?.querySelector('source[media]');
  const tallMedia = tallSource?.media;
  const isMain = () => !screen.dataset.menuPanel || screen.dataset.menuPanel === 'main';
  // Submenus reserve a short landscape illustration above the controls on phones.
  function syncPoster() {
    if (tallSource) tallSource.media = isMain() ? tallMedia : 'not all';
  }
  syncPoster();
  const panelObserver = new MutationObserver(() => {
    if (screen.classList.contains('hidden')) panelObserver.disconnect();
    else syncPoster();
  });
  panelObserver.observe(screen, {attributes:true, attributeFilter:['data-menu-panel','class']});
  if (poster) {
    const showPoster = () => { screen.dataset.conceptArt = 'true'; };
    const retryPoster = () => {
      const sources = picture.querySelectorAll('source');
      for (const source of sources) source.remove();
    };
    poster.addEventListener('load', showPoster);
    poster.addEventListener('error', retryPoster, { once: true });
    if (poster.complete) {
      if (poster.naturalWidth) showPoster();
      else retryPoster();
    }
  }
  if (!backdrop || !dancers) return;
  const output = backdrop.getContext('2d');
  const stage = dancers.getContext('2d');
  if (!output || !stage) return;

  const state = window.FantasySplash = { failures: [], frames: 0, people: 0 };
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const layouts = {
    wide: { patch: [268,302,530,264], hearth: [474,300,120,246] },
    tall: { patch: [18,322,273,187], hearth: [132,322,56,177] },
  };
  let running = true, pending = null, sceneKey = '', frameKey = '';
  let resizeNeeded = true, width = 0, height = 0, originX = 0, originY = 0;
  let clip = null, motion = null;

  function removeStrip() {
    motion?.cancel();
    clip?.remove();
    motion = clip = null;
  }

  function animateStrip(layout, scale, left, top) {
    if (!Element.prototype.animate || !window.CSS?.supports('transform', 'translate3d(0,0,0)')) return;
    const [x,y,w,h] = layout.patch, image = layout.strip;
    try {
      clip = document.createElement('div');
      clip.className = 'fantasy-dance-clip';
      clip.setAttribute('aria-hidden', 'true');
      Object.assign(clip.style, {
        position:'absolute', left:'0', top:'0', width:w+'px', height:h+'px', overflow:'hidden',
        pointerEvents:'none', contain:'strict', transformOrigin:'0 0',
        transform:'translate3d('+(originX+left+x*scale)+'px,'+(originY+top+y*scale)+'px,0) scale('+scale+')'
      });
      Object.assign(image.style, {
        display:'block', position:'absolute', left:'0', top:'0', maxWidth:'none',
        width:image.naturalWidth+'px', height:image.naturalHeight+'px', imageRendering:'pixelated', willChange:'transform'
      });
      clip.append(image);
      dancers.after(clip);
      const poses = Array.from({length:45}, (_, i) => {
        const phase = i % 44;
        return {offset:i/44, easing:'steps(1,end)', transform:'translate3d('+(-(phase%11)*w)+'px,'+(-Math.floor(phase/11)*h)+'px,0)'};
      });
      motion = image.animate(poses, {duration:1460, iterations:Infinity});
      motion.startTime = 0;
    } catch {
      removeStrip();
    }
  }

  function asset(layout, name, key, suffix) {
    if (layout[key]) return layout[key];
    const image = new Image();
    image.onload = () => {
      if (key !== 'strip' || !image.decode) {
        layout[key + 'Ready'] = true;
        queueFrame();
        return;
      }
      image.decode().then(() => {
        layout.stripReady = true;
        queueFrame();
      }, () => state.failures.push(name + suffix));
    };
    image.onerror = () => state.failures.push(name + suffix);
    layout[key] = image;
    image.src = 'assets/fantasy/menu-concept-' + name + suffix + '.webp';
    return image;
  }

  function drawBackdrop(still, plate, patch, width, height, scale, left, top) {
    backdrop.width = dancers.width = width;
    backdrop.height = dancers.height = height;
    const matte = output.createLinearGradient(0, 0, 0, height);
    matte.addColorStop(0, '#151714');
    matte.addColorStop(.63, '#24201b');
    matte.addColorStop(1, '#161b15');
    output.fillStyle = matte;
    output.fillRect(0, 0, width, height);
    for (const context of [output, stage]) {
      context.setTransform(scale, 0, 0, scale, left, top);
      context.imageSmoothingEnabled = false;
    }
    output.drawImage(still, 0, 0);
    if (plate) output.drawImage(plate, ...patch);
  }

  function frame(now) {
    pending = null;
    if (!running || document.hidden) return;
    const name = portrait.matches && isMain() ? 'tall' : 'wide', layout = layouts[name];
    const still = asset(layout, name, 'still', '');
    if (!still.naturalWidth) {
      removeStrip();
      screen.removeAttribute('data-concept-motion');
      sceneKey = frameKey = '';
      return;
    }

    let plate = null;
    if (!reduced.matches) {
      asset(layout, name, 'strip', '-dance');
      const clean = asset(layout, name, 'plate', '-plate');
      if (layout.stripReady && layout.plateReady) plate = clean;
    }

    if (resizeNeeded) {
      width = backdrop.clientWidth;
      height = backdrop.clientHeight;
      originX = backdrop.offsetLeft;
      originY = backdrop.offsetTop;
      resizeNeeded = false;
    }
    if (!width || !height) return;
    const moving = !!plate;
    const key = [name, width, height, originX, originY, moving].join(':');
    if (motion && key === sceneKey) return;
    const step = moving ? Math.floor(now * 44 / 1460) : 0;
    const nextFrame = key + ':' + step;
    if (nextFrame === frameKey) { if (moving && !motion) queueFrame(); return; }
    frameKey = nextFrame;

    if (sceneKey !== key) {
      sceneKey = key;
      const scale = Math.min(width / still.naturalWidth, height / still.naturalHeight);
      const left = Math.round((width - still.naturalWidth * scale) / 2);
      const top = Math.round((height - still.naturalHeight * scale) / 2);
      removeStrip();
      drawBackdrop(still, plate, layout.patch, width, height, scale, left, top);
      if (moving) animateStrip(layout, scale, left, top);
      const [x,y,w,h] = layout.hearth;
      state.hearth = { x: (left + x * scale) / width, y: (top + y * scale) / height,
        w: w * scale / width, h: h * scale / height };
      screen.dataset.conceptArt = 'true';
      screen.toggleAttribute('data-concept-motion', moving);
    }

    const phase = step % 44;
    const sway = moving ? Math.sin(phase * Math.PI * 2 / 44) : 0;
    if (moving && !motion) {
      queueFrame();
      const [x,y,w,h] = layout.patch;
      stage.clearRect(x, y, w, h);
      stage.drawImage(layout.strip, phase % 11 * w, Math.floor(phase / 11) * h, w, h, x, y, w, h);
    }
    state.people = 5;
    state.frames++;
    state.concept = { layout: name, moving, sway, frame: state.frames, renderer: motion ? 'compositor' : 'canvas' };
  }

  function queueFrame() {
    if (running && !document.hidden && pending === null) pending = requestAnimationFrame(now => {
      try {
        frame(now);
      } catch (error) {
        state.failures.push(error.name);
        stop();
      }
    });
  }

  function cancelFrame() {
    if (pending === null) return;
    cancelAnimationFrame(pending);
    pending = null;
  }

  function onVisibilityChange() {
    if (document.hidden) { cancelFrame(); motion?.pause(); }
    else { if (motion) { motion.play(); motion.startTime = 0; } queueFrame(); }
  }

  function layoutChanged() {
    resizeNeeded = true;
    queueFrame();
  }
  const observer = new MutationObserver(() => {
    if (screen.classList.contains('hidden')) stop();
    else layoutChanged();
  });
  const resize = typeof ResizeObserver === 'function' ? new ResizeObserver(layoutChanged) : null;

  function stop() {
    running = false;
    removeStrip();
    screen.removeAttribute('data-concept-motion');
    cancelFrame();
    observer.disconnect();
    resize?.disconnect();
    window.removeEventListener('resize', layoutChanged);
    document.removeEventListener('visibilitychange', onVisibilityChange);
    if (reduced.removeEventListener) reduced.removeEventListener('change', queueFrame);
    else reduced.removeListener(queueFrame);
    for (const name of Object.keys(layouts)) delete layouts[name];
    backdrop.width = backdrop.height = dancers.width = dancers.height = 0;
  }

  window.loadingStop = stop;
  backdrop.addEventListener('contextlost', stop, { once: true });
  dancers.addEventListener('contextlost', stop, { once: true });
  observer.observe(screen, { attributes: true, attributeFilter: ['class','data-menu-panel'] });
  if (resize) resize.observe(backdrop);
  else window.addEventListener('resize', layoutChanged);
  document.addEventListener('visibilitychange', onVisibilityChange);
  if (reduced.addEventListener) reduced.addEventListener('change', queueFrame);
  else reduced.addListener(queueFrame);
  queueFrame();
})();
