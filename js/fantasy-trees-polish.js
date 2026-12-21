'use strict';
// A single forest for resources, stolen trees and the first frame of an awakening.
// Its ground anchor and slot order are shared with ENT_KIND in world/night.js.
(() => {
  const bank = window.FantasyTreeBank;
  if (!bank) return; // A previously installed shell may lack the new atlas.
  const colors = atob(bank.palette);
  const frames = bank.frames.map(([y, height, rows]) => ({ y, height, rows: atob(rows) }));
  // Pixel colours are mapped once per species and season. Wood, white bark,
  // shelf fungi and the outline retain their original material.
  function palette(slot, biome, season) {
    const table = new Uint8ClampedArray(4 * colors.length / 3);
    for (let p = 3, n = 4; p < colors.length; p += 3, n += 4) {
      let r = colors.charCodeAt(p), g = colors.charCodeAt(p + 1), b = colors.charCodeAt(p + 2);
      if (g >= r * .865 && (b < g * .7 || (r < g && b < g))) {
        const light = (g * 3 + r) / 4;
        if (season === 'win' || biome === 'winter') {
          // Follow the lit tops of the branches, keep their cool undersides.
          const cap = Math.max(0, Math.min(1, (light - 58) / 60));
          r = light * .51 + cap * (89 + light * .36);
          g = light * .87 + cap * 86;
          b = light * .85 + cap * 105;
        } else if (slot < 4 && (season === 'au2' || season === 'au1')) {
          const late = season === 'au2';
          const a = late ? 1 : Math.max(0, Math.min(1, (light - 66 - slot * 6) / 89));
          r += ((slot === 2 ? 1.53 : 1.41) * light - r) * a;
          g += ((late ? (slot === 2 ? .59 : .81) : .98) * light - g) * a;
          b += (.22 * light - b) * a;
        } else {
          // Distinct canopies stay legible in a dense stand at half zoom.
          r *= slot === 1 ? .69 : slot === 2 ? .91 : slot === 3 ? .75 : .84;
          g *= slot === 1 ? .98 : 1.02;
          b += g * (slot === 1 || slot === 3 ? .14 : .05);
          if (biome === 'forest') { r *= .83; g *= .94; b += g * .08; }
          if (biome === 'mountain') { r *= .82; g *= .93; b += g * .27; }
          if (biome === 'steppe') { r *= 1.23; g *= .94; }
          if (biome === 'swamp') { r *= .92; g *= .83; b += g * .11; }
        }
      }
      table[n] = r; table[n + 1] = g; table[n + 2] = b; table[n + 3] = 255;
    }
    return new Uint32Array(table.buffer);
  }
  function unpack(frame, table) {
    const cv = mkCanvas(128, 184), c = cv.getContext('2d');
    const data = c.createImageData(128, 184), dst = new Uint32Array(data.data.buffer);
    const { y, height, rows } = frame;
    let pos = 0;
    for (let row = y; row < y + height; row++) {
      let i = row * 128 + rows.charCodeAt(pos++);
      const stop = i + rows.charCodeAt(pos++);
      while (i < stop) dst[i++] = table[rows.charCodeAt(pos++)];
    }
    c.putImageData(data, 0, 0);
    return cv;
  }
  // Keep only the current biome. The row cache follows the same season switch
  // as SPR.trees, while the resource slots in gameplay and saves stay intact.
  let active;
  const cache = Object.create(null);
  function sprites(mode) {
    const biome = MapOpt.biome || 'meadow';
    if (active !== biome) {
      for (const key of Object.keys(cache)) delete cache[key];
      active = biome;
    }
    if (!cache[mode]) {
      // Start decoding while the woodland is being built, before an
      // awakening can show the old procedural arms for its first frames.
      globalThis.LandElementalArt?.prepare?.();
      const coldFir = biome === 'mountain' || biome === 'winter';
      cache[mode] = ENT_KIND.map((kind, slot) =>
        unpack(frames[coldFir && kind === 'fir' ? 7 : slot], palette(slot, biome, mode)));
    }
    return cache[mode];
  }
  function sprite(slot) { return sprites(SEAV.mode)[slot]; }
  const info = window.FantasyTreesPolish = {
    version: 3, kinds: ENT_KIND.slice(), drawn: 0, cache, sprite,
    get base() { return sprites('base'); },
    get variant() { return (MapOpt.biome || 'meadow') + '/' + SEAV.mode; }
  };
  // World offsets at the exposed trunk. Birch and fir have narrower faces.
  const eyes = [[3,26,1], [-2,26,1], [2,26,1], [0,18,.5], [0,11,1], [.5,9,.75], [0,11,1]];
  info.eyes = i => eyes[hash(i) % ENT_KIND.length];
  drawTree = function(c, x, y, o, i, smooth = R.smooth) {
    const h = hash(i), spr = sprite(h % ENT_KIND.length);
    let s = o.g >= 1 ? 1 : .35 + .55 * o.g;
    const bx = x * TILE + 16 + ((h >>> 4) % 7) - 3, by = y * TILE + 28 + ((h >>> 12) % 5) - 2;
    // The distant pass in act IV has a pair of tall trees across the arch.
    // Keep their roots, hit boxes and growth; frame the steps with saplings.
    if (Game.camp?.act === 4 && typeof CAMP4 !== 'undefined') {
      const [gateX,gateY] = CAMP4.spire, dy = by - gateY*TILE;
      if (dy>0 && dy<92 && Math.abs(bx-gateX*TILE)<45) s=Math.min(s, (dy-3)/88);
    }
    c.save();
    c.imageSmoothingEnabled = smooth;
    c.fillStyle = 'rgba(12,18,6,0.35)';
    c.beginPath(); c.ellipse(bx + 6 * s, by - 1, 16 * s, 6 * s, 0, 0, 7); c.fill();
    const w = Math.round(64 * s), hh = Math.round(92 * s);
    c.drawImage(spr, Math.round(bx - w / 2), Math.round(by - hh * (88 / 92)), w, hh);
    c.restore();
    info.drawn++;
  };
})();
