/* Anchors are in world pixels. Atlas cells have two art pixels per world pixel. */
const WadingBirdArt = (() => {
  const base = typeof document === 'object' && document.currentScript?.src;
  const textures = new Map();
  const headings = new WeakMap();
  const flightCount = 20;
  const flightKeys = Array.from({length:12},(_,i)=>Math.round(i*flightCount/12));
  const poses = {
    'stork-idle': [48, 45, 12, 20.5],
    'stork-nest': [40, 35, 10, 16],
    'stork-chick': [14, 13, 3.5, 5.5],
    'stork-basket': [44, 20, 11, 8],
    'stork-fly': [67, 30, 17, 11],
    'heron-idle': [48, 45, 12, 20.5],
    'heron-strike': [46, 36, 8.5, 15.5],
    'heron-fly': [67, 30, 17, 11]
  };
  // Contact points on the near face of the bill in each native flight phase.
  const storkBill = [
    [[33,17],[34,19],[35,17],[34,16],[35,15],[35,10],[36,13],[35,15],[36,16],[36,17],[36,18],[34,13]],
    [[50,18],[51,14],[52,15],[51,13],[54,13],[52,11],[54,12],[55,13],[51,14],[56,15],[52,17],[50,18]],
    [[58,19],[61,17],[61,16],[58,14],[57,11],[51,8],[55,10],[59,14],[56,13],[59,16],[56,17],[62,20]]
  ];
  const heronBill = [[24,10],[33,8],[39,7],[35,5],[24,6]];

  function viewFor(bird) {
    const previous = headings.get(bird);
    const dx = previous ? bird.x - previous.x : 0;
    const dy = previous ? bird.y - previous.y : 0;
    let view = previous?.view ?? 2;
    if (Math.abs(dx) + Math.abs(dy) > 0.0001) {
      view = Math.round((Math.atan2(-dy, Math.abs(dx)) + Math.PI / 2) / (Math.PI / 4));
    }
    if (!previous || dx || dy) headings.set(bird, {x: bird.x, y: bird.y, view});
    return view;
  }

  function texture(key) {
    if (!base || typeof Image !== 'function' || typeof URL !== 'function') return null;
    if (!textures.has(key)) {
      const image = new Image();
      if (key.endsWith('-fly')) image.fetchPriority = 'low';
      textures.set(key, null);
      image.src = new URL('../../assets/fantasy-birds/' + key + '.png', base).href;
      image.decode().then(() => {
        const [width, height] = poses[key];
        const cols = key.endsWith('-fly') ? flightCount : 1;
        const rows = key === 'stork-basket' ? 1 : 5;
        if (image.naturalWidth === width * cols && image.naturalHeight === height * rows) {
          textures.set(key, image);
        }
      }).catch(() => { /* The native sprite remains available if the atlas failed. */ });
    }
    return textures.get(key);
  }

  function fish(c, x, y) {
    c.fillStyle = '#4b6976'; c.fillRect(x-2, y, 4, 1.5);
    c.fillStyle = '#c8dce8'; c.fillRect(x-1.5, y, 3, .5);
    c.fillStyle = '#8eacb6'; c.fillRect(x-2.5, y-.5, 1, 1.5);
  }

  function draw(c, key, bird, x, y, frame = 0, carry = false) {
    const basket = key === 'stork-basket';
    const view = basket ? 0 : viewFor(bird);
    const image = texture(key);
    if (!image) return false;
    const [width, height, anchorX, anchorY] = poses[key];
    c.save();
    c.translate(Math.round(x), Math.round(y));
    if (!basket && bird.face < 0) c.scale(-1, 1);
    c.imageSmoothingEnabled = false;
    // Both rear flight sheets hide the stork's bill behind its breast and far wing.
    const bill = carry && (key === 'stork-fly' ? storkBill[view]?.[flightKeys.findLastIndex(key=>key<=frame)] : heronBill[view]);
    if (bill && view >= 3) fish(c, bill[0] / 2 - anchorX, bill[1] / 2 - anchorY);
    c.drawImage(image, width * frame, height * view, width, height,
      -anchorX, -anchorY, width / 2, height / 2);
    if (bill && view < 3) fish(c, bill[0] / 2 - anchorX, bill[1] / 2 - anchorY);
    c.restore();
    return true;
  }

  // Start loading flight sheets before either bird enters the field of view.
  texture('stork-fly');
  texture('heron-fly');

  const flightFrame = time => Math.floor(time * flightCount / .8) % flightCount;
  return {draw,flightFrame};
})();
