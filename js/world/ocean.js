'use strict';
// Живая вода (МОРЕ.md). Земля (terrain.js) запекает воду рампой тонов своего водоёма: море, озеро, река, пруд, болото —
// глубина по расстоянию до берега, оттенки дна и цветовые пятна привязаны к миру. Поверх каждый кадр:
//  • море — широкие гребни на шельфе, в других водоёмах атлас 8 кадров на вид × слой (мель / глубь) × 4 варианта, соседние кадры смешиваются по альфе;
//  • прибой — плитка на каждое сочетание 3×3 соседей (вода/суша): накат пены, мокрый песок, галька, рябь к берегу;
//  • днём блики солнца, в шторм барашки, в дождь круги от капель; ночью (поверх темноты) лунная дорожка и планктон;
//  • зимой волны гаснут под льдом snow.js (Game.sea.ice).
// Плитки строятся по требованию и кэшируются; на слабом устройстве и в эко-режиме — 4 кадра без смешения,
// без планктона и кругов. В сейв ничего не идёт: всё выводится из клеток карты.

const OC_KIND = ['', 'sea', 'lake', 'river', 'pond', 'swamp'];
const OC_SEA = 1, OC_LAKE = 2, OC_RIVER = 3, OC_POND = 4, OC_SWAMP = 5;
// рампы тона (от кромки к глубине), пена, блик
const OC_PAL = {
  sea:   { ramp: ['#c5ddae', '#78d4b8', '#41bab3', '#2197a8', '#197d9b', '#156387', '#174e77', '#193c67', '#14315a', '#10294e'], foam: '#edf7df', foam2: '#b5ebd6', hi: '#d7fff1', crest: '#70c8c0', trough: '#1b5b79', wet: 'rgba(63,52,30,0.25)' },
  lake:  { ramp: ['#acb798', '#779e8a', '#4c7c7c', '#315966'], foam: '#dfe0bd', foam2: '#a9c4aa', hi: '#ccdbc1', crest: '#83ab9e', trough: '#426c70', wet: 'rgba(67,53,29,0.23)' },
  river: { ramp: ['#b9ba95', '#81a792', '#4c8281'], foam: '#e3e1bd', foam2: '#bfd0b3', hi: '#d4dec2', crest: '#94b8a6', trough: '#517b78', wet: 'rgba(67,53,29,0.22)' },
  pond:  { ramp: ['#adb48c', '#80977c', '#526f68'], foam: '#d8d8b4', foam2: '#b2c3a4', hi: '#c3d2b1', crest: '#90a78c', trough: '#536e65', wet: 'rgba(55,48,27,0.22)' },
  swamp: { ramp: ['#a4a579', '#818b65', '#5a6c53', '#3f5142'], foam: '#c9c9a0', foam2: '#abb18b', hi: '#bfc5a2', crest: '#929c77', trough: '#475d4c', wet: 'rgba(46,41,26,0.23)' },
};
const OC_RGB = {};
for (const k in OC_PAL) OC_RGB[k] = OC_PAL[k].ramp.map(h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]);
// Intermediate pigments make adjacent depth contours close in value. The
// eight steps per pair are computed once and shared by every terrain band.
const OC_DEPTH_COLORS = OC_KIND.map(kind => {
  if (!kind) return [];
  const base = OC_RGB[kind], colors = [];
  for (let i = 0; i < base.length - 1; i++) {
    for (let j = 0; j < 8; j++) {
      colors.push(base[i].map((value, ch) => Math.round(value + (base[i+1][ch] - value) * j / 8)));
    }
  }
  return [...colors, base[base.length-1]];
});
const OC_FR = 8;                     // кадров волны и прибоя
const OC_FPS = 5;                    // кадров в секунду: петля 1,6 с

const OCN = { key: '', kind: null, dep: null, cdep: null, near: null, m9: null, waterN: 0, chk: 0, waves: new Map(), shore: new Map(), rings: [], ringT: 0, on: false };

const ocH = (a, b) => { const n = Math.sin(a * 127.1 + b * 311.7 + 74.7) * 43758.5453; return n - Math.floor(n); };
const ocEco = () => (typeof Fps !== 'undefined' && Fps.eco) || (typeof perfWeakDevice === 'function' && perfWeakDevice());

// Сумма водных клеток: меняется — карта перестроилась (новая игра, редактор, загрузка)
function ocTerrKey() {
  const T = World.terrain;
  let h = 0;
  for (let i = 0; i < T.length; i++) if (T[i] === T_WATER) h = (Math.imul(h, 31) + i) | 0;
  return MAP_W + 'x' + MAP_H + ':' + (MapOpt.biome || '-') + ':' + h;
}

// Виды водоёмов, глубина (Чебышёв до суши, 1 — у берега), прибрежные маски. force — пересчитать сейчас (при запекании земли)
function oceanPrep(force) {
  if (typeof World === 'undefined' || !World.terrain) return null;
  if (!force && OCN.kind && ++OCN.chk % 150) return OCN.on ? OCN : null;
  const key = ocTerrKey();
  if (OCN.kind && key === OCN.key) return OCN.on ? OCN : null;
  ocCacheFree();
  OCN.key = key;
  const W = MAP_W, H = MAP_H, N = W * H, T = World.terrain;
  const isW = i => T[i] === T_WATER;
  const kind = new Uint8Array(N), dep = new Uint8Array(N), near = new Uint8Array(N), m9 = new Uint16Array(N);
  // глубина: волна от берега; за краем карты — вода (море уходит за горизонт)
  let q = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    if (!isW(i)) continue;
    let land = false;
    for (let dy = -1; dy <= 1 && !land; dy++) for (let dx = -1; dx <= 1; dx++) {
      const xx = x + dx, yy = y + dy;
      if (xx >= 0 && yy >= 0 && xx < W && yy < H && !isW(yy * W + xx)) { land = true; break; }
    }
    if (land) { dep[i] = 1; q.push(i); }
  }
  for (let d = 2; d <= 7 && q.length; d++) {
    const nq = [];
    for (const i of q) {
      const x = i % W, y = (i / W) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const xx = x + dx, yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
        const j = yy * W + xx;
        if (isW(j) && !dep[j]) { dep[j] = d; nq.push(j); }
      }
    }
    q = nq;
  }
  for (let i = 0; i < N; i++) if (isW(i) && !dep[i]) dep[i] = 7;
  // связные водоёмы → вид
  const coast = MapOpt.biome === 'coast', swamp = MapOpt.biome === 'swamp';
  const seen = new Uint8Array(N);
  let waterN = 0, hasSea = false;
  for (let s = 0; s < N; s++) {
    if (!isW(s) || seen[s]) continue;
    const comp = [s]; seen[s] = 1;
    let edge = false, narrow = 0;
    for (let k = 0; k < comp.length; k++) {
      const i = comp[k], x = i % W, y = (i / W) | 0;
      if (x === 0 || y === 0 || x === W - 1 || y === H - 1) edge = true;
      if (dep[i] <= 2) narrow++;
      if (x > 0 && isW(i - 1) && !seen[i - 1]) { seen[i - 1] = 1; comp.push(i - 1); }
      if (x < W - 1 && isW(i + 1) && !seen[i + 1]) { seen[i + 1] = 1; comp.push(i + 1); }
      if (y > 0 && isW(i - W) && !seen[i - W]) { seen[i - W] = 1; comp.push(i - W); }
      if (y < H - 1 && isW(i + W) && !seen[i + W]) { seen[i + W] = 1; comp.push(i + W); }
    }
    const n = comp.length;
    waterN += n;
    const k = edge && n >= (coast ? 150 : 1200) ? OC_SEA : swamp ? OC_SWAMP : n >= 25 ? (narrow / n > 0.86 ? OC_RIVER : OC_LAKE) : OC_POND;
    if (k === OC_SEA) hasSea = true;
    for (const i of comp) kind[i] = k;
  }
  // суша у воды: вид ближнего водоёма; маска 3×3 (бит — вода; за краем — как ближняя клетка, так же, как запекает земля)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    let m = 0, any = false, all = true, nk = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const xx = Math.min(W - 1, Math.max(0, x + dx)), yy = Math.min(H - 1, Math.max(0, y + dy)), j = yy * W + xx;
      if (isW(j)) { m |= 1 << ((dy + 1) * 3 + dx + 1); any = true; if (!nk || kind[j] === OC_SEA) nk = kind[j]; } else all = false;
    }
    if (!isW(i)) near[i] = nk;
    if (any && !all) m9[i] = m | 512 | (T[i] === T_SAND ? 1024 : 0);
  }
  // глубина в углах клеток (для запекания рампы)
  const CW = W + 1, cdep = new Float32Array(CW * (H + 1));
  for (let y = 0; y <= H; y++) for (let x = 0; x <= W; x++) {
    let s = 0;
    for (let dy = -1; dy <= 0; dy++) for (let dx = -1; dx <= 0; dx++) {
      const xx = Math.min(W - 1, Math.max(0, x + dx)), yy = Math.min(H - 1, Math.max(0, y + dy));
      s += dep[yy * W + xx];
    }
    cdep[y * CW + x] = s / 4;
  }
  if (OCN.seaIdle != null && typeof cancelIdleCallback === 'function') cancelIdleCallback(OCN.seaIdle);
  Object.assign(OCN, {hasSea, seaBed: null, seaRows: null, seaIdle: null, seaNext: 0});
  Object.assign(OCN, { kind, dep, near, m9, cdep, waterN, on: waterN > 0, ver: (OCN.ver || 0) + 1 });
  return OCN.on ? OCN : null;
}

// ---------- Запекание рампы в землю ----------
// На плоском шельфе расстояние до берега обрывается на 7 клетках.
// Мелкие банки и глубокие ложбины продолжают рельеф за этой отметкой.
// Считаем один раз на углах, физическая глубина OCN.dep не меняется.
function ocSeaBed(depth, stride) {
  const bed = new Float32Array(depth.length);
  for (let i = 0; i < bed.length; i++) {
    const d = depth[i];
    if (!d) { bed[i] = -.504; continue; }
    const x = i % stride, y = Math.floor(i / stride);
    const shelf = Math.sin(.79 * x + .42 * y) * .52 + Math.sin(.31 * x - .96 * y) * .38
      + Math.cos(.55 * x - .34 * y) * .64 + Math.sin(1.31 * x + 1.77 * y) * .23;
    bed[i] = (d - .45) * 1.12 + shelf * Math.min(1, d * .155);
  }
  return bed;
}

// A world-space bed texture breaks up contours gently and fades into deeper water.
function oceanBakeColor(tx, ty, fx, fy, wx, wy, out, bed = .5, silt = .5) {
  const O = OCN;
  if (!O.on) return false;
  const i = ty * MAP_W + tx;
  const k = O.kind[i] || O.near[i] || OC_LAKE;
  const CW = MAP_W + 1, c00 = ty * CW + tx;
  const C = k === OC_SEA ? (O.seaBed || (O.seaBed = ocSeaBed(O.cdep, CW))) : O.cdep;
  const top = C[c00] + (C[c00 + 1] - C[c00]) * fx, bot = C[c00 + CW] + (C[c00 + CW + 1] - C[c00 + CW]) * fx;
  const d = top + (bot - top) * fy;
  const colors = OC_DEPTH_COLORS[k];
  const shallow = Math.max(0, 1 - d / 3);
  const grain = (bed - .5) * (.16 + shallow * .7) + (silt - .5) * shallow * .33;
  const pos = k === OC_SEA ? d + (bed - .5) * 1.54 + (silt - .5) * .63
    : (d - .43) * (k === OC_LAKE ? 1.1 : 1.4) + grain;
  const c = colors[Math.max(0, Math.min(colors.length-1, Math.round(pos*8)))];
  out[0] = c[0]; out[1] = c[1]; out[2] = c[2];
  return true;
}

// Occasional submerged gravel and waterweed, painted once in the interior
// of shallow wet cells. Absolute world positions survive band rebuilds.
function oceanBedDetails(c, seed, firstRow, lastRow) {
  c.save();
  for (let y = firstRow; y < lastRow; y++) for (let x = 0; x < MAP_W; x++) {
    const i = y * MAP_W + x, kind = OCN.kind[i];
    if (!kind || OCN.dep[i] !== 1) continue;
    const h = hash(i ^ seed ^ 0x75ac) >>> 0;
    if (h % 5) continue;
    const px = x * TILE + 11 + ((h >>> 8) % 10);
    const py = y * TILE + 11 + ((h >>> 13) % 10);
    if (kind !== OC_SEA && (h & 32)) {
      c.fillStyle = 'rgba(51,75,52,.29)';
      c.fillRect(px,py,5,1);c.fillRect(px+1,py-2,1,2);c.fillRect(px,py-4,1,2);
      c.fillRect(px+3,py-3,1,3);c.fillRect(px+4,py-5,1,2);
      c.fillStyle = 'rgba(160,167,114,.45)';
      c.fillRect(px-1,py-4,1,2);c.fillRect(px+3,py-4,1,2);
    } else {
      c.fillStyle = 'rgba(63,77,67,.38)';
      c.fillRect(px,py,6,2);c.fillRect(px+1,py-1,4,1);c.fillRect(px+8,py+2,3,1);
      c.fillStyle = 'rgba(183,179,142,.52)';
      c.fillRect(px+1,py-1,3,1);c.fillRect(px,py,2,1);c.fillRect(px+8,py+1,2,1);
    }
  }
  c.restore();
}

// Квантование полосы земли под палитру игры, кроме пикселей чистой воды (метка — альфа 254): у воды своя рампа
function ocQuantize(d, w, h, dither, oy) {
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const o = (y * w + x) * 4, al = d[o + 3];
    if (al === 0) continue;
    if (al === 254) { d[o + 3] = 255; continue; }
    const t = dither ? BAYER4[((y + oy) & 3) * 4 + (x & 3)] * dither : 0;
    const p = PAL[palIndex(d[o] + t, d[o + 1] + t, d[o + 2] + t)];
    d[o] = p[0]; d[o + 1] = p[1]; d[o + 2] = p[2];
  }
}

// На море контур волны пересекает границы клеток. Якоря принадлежат миру,
// а не кадру или окну камеры. До берега оставляем запас под весь силуэт.
const OC_SWELL_WIDTH = [104, 89, 76, 97, 82, 70, 91, 62, 52, 48, 41, 46, 37, 31, 44, 28];
function ocSeaRows(kind, dep) {
  const rows = Array.from({length: MAP_H}, () => []);
  const add = (x, y, v, f, alpha) => {
    const tx = Math.floor(x / TILE), ty = Math.floor(y / TILE), i = ty * MAP_W + tx;
    if (tx < 0 || tx >= MAP_W || ty < 0 || ty >= MAP_H || kind[i] !== OC_SEA || dep[i] < 2) return;
    const group = .56 * Math.sin(x * .022 + y * .012) + .44 * Math.cos(y * .031 - x * .014);
    // Ветровые полосы: за группой барашков тише, на мели тень легче.
    if (group < -.24) {
      if (v >= 8) return;
      v = 4 + (v & 3);
      alpha *= .66;
    } else if (group > .45 && v < 8) alpha = Math.min(1, alpha * 1.16);
    if (dep[i] === 2) v |= 8;
    const w = OC_SWELL_WIDTH[v];
    rows[ty].push({x: x - (w >> 1), y: y - 14, w, v, f, alpha: alpha * (dep[i] === 2 ? .34 : dep[i] === 3 ? .59 : 1)});
  };
  let n = 0;
  for (let row = 0, y = 2; y < MAP_H * TILE + 12; row++, y += 17 + Math.floor(ocH(row, 20) * 13)) {
    for (let x = -24; x < MAP_W * TILE + 40; n++) {
      const px = x + Math.floor(ocH(n, 2) * 22);
      const py = y + Math.round(6 * Math.sin(x / 63 + row * .54) + 10 * ocH(n, 6) - 5);
      const phase = Math.floor(8 * ocH(n, 9));
      const v = Math.floor(ocH(n, 14) * 8);
      add(px, py, v, phase, .6 + .4 * ocH(n, 13));
      if (ocH(n, 11) < .82) {
        const dx = Math.floor((ocH(n, 7) - .5) * 84);
        add(px + dx, py + 8 + Math.floor(ocH(n, 4) * 8), 8 + Math.floor(8 * ocH(n, 32)), (phase + 2) & 7, .54 + .4 * ocH(n, 17));
      }
      x += Math.round(OC_SWELL_WIDTH[v] * (.72 + .52 * ocH(n, 5)));
    }
  }
  return rows;
}

// Профиль гребня. Сверху светится вода, за перегибом полоса тени от
// нависающей кромки, на пологом склоне остаются расходящиеся отблески.
function ocSeaStrip(v) {
  const key = -1 - v;
  let cv = OCN.waves.get(key);
  if (cv) return cv;
  const w = OC_SWELL_WIDTH[v], h = 28;
  cv = mkCanvas(w * OC_FR, h);
  const c = cv.getContext('2d'), img = c.createImageData(cv.width, h), D = img.data;
  const ink = (x, y, len, rgb, a) => {
    const end = Math.min(h, y + len);
    for (let j = Math.max(0, y); j < end; j++) {
      const i = (j * cv.width + x) * 4;
      D[i] = rgb >> 16; D[i + 1] = (rgb >> 8) & 255; D[i + 2] = rgb & 255; D[i + 3] = a;
    }
  };
  const small = v >= 8, breaking = v === 0 || v === 2 || v === 5 || v === 10;
  const bend = ocH(v, 21) * 6.28, skew = v === 0 ? -7 : v === 2 ? 8 : v === 5 ? 2 : (ocH(v, 13) - .51) * (small ? 6 : 11);
  const crown = .26 + ocH(v, 24) * .46;
  for (let f = 0; f < OC_FR; f++) {
    const a = f * (Math.PI * 2 / OC_FR), lift = Math.sin(a), drift = Math.cos(a);
    for (let j = 0; j < w; j++) {
      const t = (j + .5) / w, x = f * w + j, u = t - .5;
      const phase = a - t * 3.8, curl = Math.sin(phase), edge = Math.sin(t * Math.PI);
      const arc = Math.sin(t * 7.4 + bend + .44 * curl) + .4 * Math.sin(t * 18 + bend * 2) + .13 * Math.sin(t * 34 + a);
      const peak = Math.max(0, 1 - Math.abs(t - crown - .095 * lift) * (breaking ? 3.2 : 2.5));
      const power = edge * (.6 + .27 * curl + .16 * arc) + peak * (.3 + .32 * Math.cos(phase));
      const y = Math.round(13 + skew * u + (small ? 1 : 2) * arc - (small ? 1 : 3.4) * peak + curl * 1.9);
      const thickness = (small ? 3 : 6) * power, height = Math.round(thickness);
      if (height <= 0) continue;
      const rear = Math.ceil(height * .85), shade = Math.ceil(height * .44);
      const strength = Math.min(1, .32 + .75 * power);
      ink(x, y - rear, rear, 0x2e99b1, 79 * strength);
      if (rear > 1) ink(x, y - Math.ceil(rear * .5), Math.ceil(rear * .5), 0x43c1c6, 108 * strength);
      ink(x, y, height, 0x0b254e, 96 * strength);
      ink(x, y, shade, 0x081d44, 160 * strength);
      if (height > 2 && arc + curl > -.38) ink(x, y + shade, 1, 0x134977, 125);
      if (power > .27) ink(x, y - 1, 1, 0x6ad4d1, 148 * strength);
      if (power > .46 && Math.sin(t * 24 + bend + curl) > -.34) ink(x, y + height, 1, 0x24779e, 122);
      const foam = Math.sin(t * 36 + bend - curl) + .62 * Math.sin(j * .31 + a) + .24 * Math.sin(j * 2.1 + v);
      if (power > .66 && foam > -.5) ink(x, y - 1, 1, 0x9be2d7, (breaking ? 195 : 122) * strength);
      const split = Math.cos(t * 58 + v * 3 + drift) + Math.sin(t * 23 + bend - a);
      if (breaking && peak > .1 && power + foam * .21 > .88 && split > -.84) {
        ink(x, y - 2, 1, 0xabeadf, 201);
        ink(x, y - 1, 1 + (foam > .5 ? 1 : 0), 0xf0f6da, 245);
        if (foam > 1) ink(x, y - 4, 1, 0xd7f9e9, 203);
        if (split > .9 && height > 4) ink(x, y + 2, 1, 0x4ab4c4, 160);
      }
    }
  }
  c.putImageData(img, 0, 0);
  OCN.waves.set(key, cv);
  return cv;
}
// В свободное время после входа — максимум одна полоса за игровой кадр.
// Если камера пришла раньше, ocSeaPaint берёт точно тот же рисунок сразу.
function ocSeaPrepare(O) {
  if (typeof StartMenu !== 'undefined' && StartMenu.open) return;
  if (!O.seaRows) O.seaRows = ocSeaRows(O.kind, O.dep);
  if (O.seaIdle != null || O.seaNext >= OC_SWELL_WIDTH.length || typeof requestIdleCallback !== 'function') return;
  while (O.waves.has(-1 - O.seaNext)) O.seaNext++;
  if (O.seaNext >= OC_SWELL_WIDTH.length) return;
  const ver = O.ver;
  O.seaIdle = requestIdleCallback(deadline => {
    if (O.ver !== ver) return;
    O.seaIdle = null;
    if (deadline.timeRemaining() < 3 || (typeof StartMenu !== 'undefined' && StartMenu.open)) return;
    if (typeof R !== 'undefined' && R.zoomPending > performance.now()) return;
    ocSeaStrip(O.seaNext++);
  });
}
function ocSeaPaint(c, O, f, x0, y0, x1, y1, ox, oy, base) {
  if (!O.seaRows) return;
  const left = x0 * TILE, right = (x1 + 1) * TILE;
  const first = Math.max(0, y0 - 1), last = Math.min(MAP_H - 1, y1 + 1);
  for (let row = first; row <= last; row++) {
    for (const w of O.seaRows[row]) {
      if (w.x + w.w <= left || w.x >= right) continue;
      c.globalAlpha = base * w.alpha;
      c.drawImage(ocSeaStrip(w.v), ((f + w.f) & 7) * w.w, 0, w.w, 28, w.x - ox, w.y - oy, w.w, 28);
    }
  }
  c.globalAlpha = base;
}

// ---------- Плитки волн: 8 кадров в ряд (256×32) ----------
function ocWaveStrip(k, layer, v) {
  const key = k * 100 + layer * 10 + v;
  let cv = OCN.waves.get(key);
  if (cv) return cv;
  cv = mkCanvas(TILE * OC_FR, TILE);
  const g = cv.getContext('2d', {willReadFrequently: true}), P = OC_PAL[OC_KIND[k]], ramp = P.ramp;
  const image = g.createImageData(cv.width, cv.height), pixels = image.data;
  const rgb = hex => [parseInt(hex.slice(1, 3), 16),parseInt(hex.slice(3, 5), 16),parseInt(hex.slice(5, 7), 16)];
  function stripe(x, y, w, color) {
    if (y < 0 || y >= TILE) return;
    const end=Math.min(cv.width, x + w);
    for (let px = Math.max(0, x); px < end; px++) {
      const i=(y * cv.width + px) * 4;
      pixels.set(color, i); pixels[i + 3] = 255;
    }
  }
  const n = layer === 2 ? 2 + (v & 1) : 1 + (v >> 1);
  const crest = rgb(layer === 2 ? P.crest : ramp[0]), trough = rgb(layer === 2 ? P.trough : ramp[Math.min(ramp.length - 1, 2)]), high = rgb(P.hi);
  for (let f = 0; f < OC_FR; f++) {
    const a = f / OC_FR * Math.PI * 2;
    for (let j = 0; j < n; j++) {
      const L = 6 + Math.floor(ocH(v + j * 5, 9) * 6), ph = ocH(j * 3 + v, 2) * 6.28;
      const bx = 3 + Math.floor(ocH(v * 7 + j, k + layer) * (TILE - L - 8)), by = 3 + Math.floor((j + ocH(j, v * 3 + layer)) / n * 25);
      const x = bx + Math.round(Math.sin(a + ph) * 2), len = L + Math.round(Math.cos(a + ph) * 2);
      if (len < 2) continue;
      const bend = Math.max(2, Math.floor(len * .55));
      stripe(f * TILE + x, by + 1, bend, crest);
      stripe(f * TILE + x + bend - 1, by, len - bend + 1, crest);
      stripe(f * TILE + x + 1, by + 2, Math.max(1, bend - 2), trough);
      if (len >= 6 && j === 0) stripe(f * TILE + x + 2, by, 2, high);
    }
  }
  g.putImageData(image, 0, 0);
  OCN.waves.set(key, cv);
  return cv;
}

// ---------- Плитки прибоя: 8 кадров в ряд ----------
// w — доля воды в точке (билинейно по углам из маски 3×3, как запекает земля): 0.5 — линия берега
const ocFoamFront = new Float64Array(OC_FR), ocWetEdge = new Float64Array(OC_FR);
for (let frame = 0; frame < OC_FR; frame++) {
  const phase = 0.5 + 0.5 * Math.sin(frame / OC_FR * Math.PI * 2);
  ocFoamFront[frame] = 0.48 - 0.08 * phase;
  ocWetEdge[frame] = ocFoamFront[frame] - 0.05 - 0.06 * (1 - phase);
}
// Одинаковые значения на стыках масок. Движение фронта рассчитано один раз.
let ocSurf, ocBackwash;
function ocSeaFoamInit() {
  ocSurf = new Float32Array(TILE * TILE);
  ocBackwash = new Float32Array(OC_FR * TILE);
  for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
    ocSurf[y * TILE + x] = .68 * Math.sin((x + y) * Math.PI / 16) + .32 * Math.cos((x - y) * Math.PI / 8);
  }
  for (let f = 0; f < OC_FR; f++) for (let x = 0; x < TILE; x++) {
    ocBackwash[f * TILE + x] = .18 * Math.sin(x * Math.PI / 8 - f * Math.PI / 4);
  }
}
let ocShoreScratch = null;
function ocShoreStrip(k, m) {
  const key = k * 4096 + m;
  let cv = OCN.shore.get(key);
  if (cv) return cv;
  cv = mkCanvas(TILE * OC_FR, TILE);
  const g = cv.getContext('2d');
  // putImageData copies the completed strip. Each cached canvas owns its pixels.
  if (ocShoreScratch) ocShoreScratch.data.fill(0);
  else ocShoreScratch = g.createImageData(TILE * OC_FR, TILE);
  const img = ocShoreScratch, D = img.data;
  const P = OC_PAL[OC_KIND[k]], sand = !!(m & 1024), sea = k === OC_SEA;
  const rgb = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const FOAM = rgb(P.foam), FOAM2 = rgb(P.foam2), HI = rgb(P.hi), RIM = OC_RGB[OC_KIND[k]][0];
  if (sea && !ocSurf) ocSeaFoamInit();
  const shade = [16,104,121];
  const PEB = [[138, 132, 120], [176, 168, 152], [104, 98, 90]];
  const wet = P.wet.match(/[\d.]+/g).map(Number);
  const b = (dx, dy) => (m >> ((dy + 1) * 3 + dx + 1)) & 1;
  const c0 = (b(-1, -1) + b(0, -1) + b(-1, 0) + b(0, 0)) / 4, c1 = (b(0, -1) + b(1, -1) + b(0, 0) + b(1, 0)) / 4;
  const c2 = (b(-1, 0) + b(0, 0) + b(-1, 1) + b(0, 1)) / 4, c3 = (b(0, 0) + b(1, 0) + b(0, 1) + b(1, 1)) / 4;
  const put = (o, c, a = 255) => { D[o] = c[0]; D[o + 1] = c[1]; D[o + 2] = c[2]; D[o + 3] = a; };
  const wetAlpha = Math.round(wet[3] * 255);
  for (let py = 0; py < TILE; py++) for (let px = 0; px < TILE; px++) {
    const fx = (px + 0.5) / TILE, fy = (py + 0.5) / TILE;
    const surf = sea ? ocSurf[py * TILE + px] : 0;
    const w = (c0 + (c1 - c0) * fx) * (1 - fy) + (c2 + (c3 - c2) * fx) * fy + (ocH(px * 3 + (m & 511), py) - 0.5) * (sea ? .018 : .05) + surf * .014;
    const hh = ocH(px + m * 0.37, py * 1.7);
    const peb = sand && w > 0.27 && w < 0.43 && hh < 0.05;      // галька на сухом песке — во всех кадрах
    for (let f = 0; f < OC_FR; f++) {
      const o = (py * TILE * OC_FR + f * TILE + px) * 4;
      const front = ocFoamFront[f], wetEdge = ocWetEdge[f];
      if (sea) {
        const packet = surf + ocBackwash[f * TILE + ((px + py) % TILE)];
        const run = w - Math.max(.415, front + packet * .016);
        if (run >= 0 && run < .054) { put(o, FOAM, 221 + hh * 34); continue; }
        if (run >= .054 && run < .115 + packet * .021) {
          put(o, FOAM2, hh + packet * .15 > .28 ? 180 : 91);
          continue;
        }
        if (run >= .095 && run < .159 && packet > .22) { put(o, HI, 141); continue; }
        if (w >= .57 && w < .98) {
          const reef = (w * 3.6 + f / OC_FR + .12 * surf) % 1;
          if (reef < .106 && hh + packet * .22 > .14) put(o, HI, 118 + 70 * hh);
          else if (reef < .22) put(o, FOAM2, 42 + 32 * hh);
          else if (reef < .31) put(o, shade, 29);
          continue;
        }
        if (w < front && w > wetEdge && sand) put(o, wet, wetAlpha);
        else if (peb) put(o, PEB[Math.floor(hh * 60) % 3]);
        continue;
      }
      if (w >= front && w < front + 0.045) { put(o, FOAM); continue; }
      if (w >= front + 0.045 && w < front + 0.09) { if (hh < 0.55) put(o, FOAM2); continue; }
      if (w >= 0.56 && w < 0.95) {                                 // рябь бежит к берегу: светлые штрихи
        const r = (w * 7 + f / OC_FR) % 1;
        if (r < 0.1 && hh > 0.25) put(o, w < 0.68 ? HI : RIM);
        continue;
      }
      if (w < front && w > wetEdge && sand) { put(o, wet, wetAlpha); continue; }   // мокрый песок за отступившей волной
      if (peb) put(o, PEB[Math.floor(hh * 60) % 3]);
    }
  }
  g.putImageData(img, 0, 0);
  if (sand) {   // блик сверху у камешков
    for (let py = 1; py < TILE; py++) for (let px = 0; px < TILE; px++) {
      const o = (py * TILE * OC_FR + px) * 4;
      if (D[o + 3] === 255 && D[o] === PEB[0][0] && D[o + 1] === PEB[0][1] && ocH(px, py) < 0.5) { g.fillStyle = '#d4ccbc'; for (let f = 0; f < OC_FR; f++) g.fillRect(f * TILE + px, py - 1, 1, 1); }
    }
  }
  OCN.shore.set(key, cv);
  return cv;
}

// Маска клетки по линии берега (та же доля воды w, что у прибоя): inv — суша
function ocMask(m, inv) {
  const key = (m & 511) * 2 + (inv ? 1 : 0);
  const M = OCN.masks || (OCN.masks = new Map());
  let cv = M.get(key);
  if (cv) return cv;
  cv = mkCanvas(TILE, TILE);
  const g = cv.getContext('2d'), img = g.createImageData(TILE, TILE), D = img.data;
  const b = (dx, dy) => (m >> ((dy + 1) * 3 + dx + 1)) & 1;
  const c0 = (b(-1, -1) + b(0, -1) + b(-1, 0) + b(0, 0)) / 4, c1 = (b(0, -1) + b(1, -1) + b(0, 0) + b(1, 0)) / 4;
  const c2 = (b(-1, 0) + b(0, 0) + b(-1, 1) + b(0, 1)) / 4, c3 = (b(0, 0) + b(1, 0) + b(0, 1) + b(1, 1)) / 4;
  for (let py = 0; py < TILE; py++) for (let px = 0; px < TILE; px++) {
    const fx = (px + 0.5) / TILE, fy = (py + 0.5) / TILE;
    const w = (c0 + (c1 - c0) * fx) * (1 - fy) + (c2 + (c3 - c2) * fx) * fy + (ocH(px * 3 + (m & 511), py) - 0.5) * 0.05;
    if ((w >= 0.5) !== !!inv) D[(py * TILE + px) * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  M.set(key, cv);
  return cv;
}
// Зимой у берега: лёд и снег по скруглённой линии берега, а не квадратами клеток (snow.js).
// own — плитка этой клетки (лёд для воды, снег для суши) по её части линии, other — плитка другой части (или null)
function oceanIceTile(own, other, m, water, key) {
  const C = OCN.iceT || (OCN.iceT = new Map());
  let cv = C.get(key);
  if (cv) return cv;
  cv = mkCanvas(TILE, TILE);
  const g = cv.getContext('2d');
  g.drawImage(own, 0, 0);
  g.globalCompositeOperation = 'destination-in';
  g.drawImage(ocMask(m, !water), 0, 0);
  if (other) {
    const t2 = mkCanvas(TILE, TILE), g2 = t2.getContext('2d');
    g2.drawImage(other, 0, 0); g2.globalCompositeOperation = 'destination-in'; g2.drawImage(ocMask(m, water), 0, 0);
    g.globalCompositeOperation = 'destination-over'; g.drawImage(t2, 0, 0);
  }
  C.set(key, cv);
  return cv;
}

function ocMemMB() {
  let px = OCN.shore.size * TILE * TILE * OC_FR;
  for (const cv of OCN.waves.values()) px += cv.width * cv.height;
  return px * 4 / 1048576;
}

// Ветер: сильный дождь — шторм над морем (волны быстрее и выше, барашки)
const oceanStorm = () => (typeof WX !== 'undefined' ? Math.max(0, (WX.k - 0.55) / 0.45) : 0);

// ---------- Слой воды за кадр (до льда и снега) ----------
// Волны и прибой меняют кадр 5 раз в секунду, поэтому они рисуются не каждый кадр, а в два холста-кэша (кадр f0 и f1)
// на окно клеток вокруг камеры; каждый кадр — два больших блита со смешением по альфе. Окно перерисовывается при
// смене кадра (один холст) или когда камера ушла за его край (оба). Совсем отдалённая камера (огромное окно) — по клеткам.
const OC_WIN_STEP = 4, OC_WIN_MAXPX = 2600000;
const OC_RETAIN_MAXPX = 6400000;
const OC_SHORE_MAX_WAIT = 150;
const OC_SHORE_PENDING = new Set();
let ocShoreScheduled = false, ocShoreDue = 0;
function ocShoreReady(k, m) {
  const key = k * 4096 + m;
  const tile = OCN.shore.get(key);
  if (tile) return tile;
  OC_SHORE_PENDING.add(key);
  if (!ocShoreScheduled) {
    ocShoreScheduled = true;
    ocShoreDue = performance.now() + OC_SHORE_MAX_WAIT;
    scheduleOcWarmShore();
  }
  return null;
}
function scheduleOcWarmShore() {
  const now = performance.now();
  if (typeof R !== 'undefined' && R.zoomPending > now) {
    setTimeout(scheduleOcWarmShore, Math.ceil(R.zoomPending - now));
    return;
  }
  if (ocEco() && typeof requestIdleCallback === 'function') {
    requestIdleCallback(ocWarmShore, {timeout: Math.max(1, Math.ceil(ocShoreDue - now))});
  } else {
    setTimeout(ocWarmShore, 16);
  }
}
function ocWarmShore(deadline) {
  const now = performance.now();
  if (typeof R !== 'undefined' && R.zoomPending > now) {
    scheduleOcWarmShore();
    return;
  }
  // Keep the original deadline across short idle callbacks. A forced pass bakes one mask.
  const forced = now >= ocShoreDue || deadline?.didTimeout;
  if (deadline && !forced && deadline.timeRemaining() < 4) {
    scheduleOcWarmShore();
    return;
  }
  const end = performance.now() + 4;
  for (const key of OC_SHORE_PENDING) {
    OC_SHORE_PENDING.delete(key);
    ocShoreStrip(Math.floor(key / 4096), key % 4096);
    if (forced || performance.now() >= end) break;
  }
  OCN.cache?.f.fill(-1);
  OCN.overviewCache?.f.fill(-1);
  if (OC_SHORE_PENDING.size) {
    ocShoreDue = performance.now() + OC_SHORE_MAX_WAIT;
    scheduleOcWarmShore();
  } else ocShoreScheduled = false;
}
function ocPaintTiles(c, O, f, wx0, wy0, wx1, wy1, eco, ox, oy) {
  const W = MAP_W, kind = O.kind, dep = O.dep, m9 = O.m9;
  ocSeaPaint(c, O, f, wx0, wy0, wx1, wy1, ox, oy, 1);
  for (let y = wy0; y <= wy1; y++) for (let x = wx0; x <= wx1; x++) {
    const i = y * W + x, k = kind[i], m = m9[i];
    if (k && k !== OC_SEA && dep[i] >= 2) {
      const layer = dep[i] >= 4 && k !== OC_RIVER && k !== OC_POND ? 2 : 1;
      c.globalAlpha = k === OC_SWAMP ? 0.6 : 0.9;
      c.drawImage(ocWaveStrip(k, layer, (x * 7 + y * 13) & 3), f * TILE, 0, TILE, TILE, x * TILE - ox, y * TILE - oy, TILE, TILE);
    }
    if (m && !(eco && ((x + y) & 1) && !k && O.near[i] !== OC_SEA)) { c.globalAlpha = 1; const shore = ocShoreReady(k || O.near[i] || OC_LAKE, m); if (shore) c.drawImage(shore, f * TILE, 0, TILE, TILE, x * TILE - ox, y * TILE - oy, TILE, TILE); }
  }
  c.globalAlpha = 1;
}
function ocPaintTilesDirect(c, O, f, x0, y0, x1, y1, eco) {
  const base = c.globalAlpha;
  const W = MAP_W, kind = O.kind, dep = O.dep, m9 = O.m9;
  ocSeaPaint(c, O, f, x0, y0, x1, y1, 0, 0, base);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const i = y * W + x, k = kind[i], m = m9[i];
    if (k && k !== OC_SEA && dep[i] >= 2) { c.globalAlpha = base * (k === OC_SWAMP ? 0.6 : 0.9); c.drawImage(ocWaveStrip(k, dep[i] >= 4 && k !== OC_RIVER && k !== OC_POND ? 2 : 1, (x * 7 + y * 13) & 3), f * TILE, 0, TILE, TILE, x * TILE, y * TILE, TILE, TILE); }
    if (m && !(eco && ((x + y) & 1) && !k && O.near[i] !== OC_SEA)) { c.globalAlpha = base; const shore = ocShoreReady(k || O.near[i] || OC_LAKE, m); if (shore) c.drawImage(shore, f * TILE, 0, TILE, TILE, x * TILE, y * TILE, TILE, TILE); }
  }
  c.globalAlpha = base;
}
function ocCacheCv(C, other, n, w, h) {
  let cv = C.cv[n];
  if (!cv || cv.width !== w || cv.height !== h) {
    if (cv) {
      C.pixels -= cv.width * cv.height;
      cv.width = cv.height = 0;
    }
    const pixels = w * h;
    // Drop the inactive window before allocating a backing store over the shared budget.
    if (OCN[other] && C.pixels + pixels + OCN[other].pixels > OC_RETAIN_MAXPX) ocReleaseWindow(other);
    cv = C.cv[n] = mkCanvas(w, h);
    C.pixels += pixels;
    C.f[n] = -1;
  }
  return cv;
}
function ocReleaseWindow(slot) {
  const C = OCN[slot];
  if (!C) return;
  for (const cv of C.cv) if (cv) cv.width = cv.height = 0;
  OCN[slot] = null;
}
function ocCacheFree() {
  ocReleaseWindow('cache');
  ocReleaseWindow('overviewCache');
}

function oceanDraw(c, x0, y0, x1, y1) {
  // An off-map camera has no water window to cache or blit.
  if (x0 > x1 || y0 > y1 || x1 < 0 || y1 < 0 || x0 >= MAP_W || y0 >= MAP_H) return;
  const O = oceanPrep();
  if (!O) return;
  const ice = typeof SEA === 'function' ? Math.min(1, SEA().ice || 0) : 0;
  const vis = 1 - ice;
  if (vis < 0.03) { ocCacheFree(); return; }
  if (O.hasSea) ocSeaPrepare(O);
  const eco = ocEco(), storm = oceanStorm();
  // окно кэша: клетки камеры с запасом, выровнено по OC_WIN_STEP — при прокрутке перерисовка редкая
  const S = OC_WIN_STEP;
  const wx0 = Math.max(0, Math.floor((x0 - 2) / S) * S), wy0 = Math.max(0, Math.floor((y0 - 2) / S) * S);
  const wx1 = Math.min(MAP_W - 1, Math.ceil((x1 + 3) / S) * S), wy1 = Math.min(MAP_H - 1, Math.ceil((y1 + 3) / S) * S);
  const pw = (wx1 - wx0 + 1) * TILE, ph = (wy1 - wy0 + 1) * TILE;
  // Отдалённая камера: окно в полный размер не влезает — кэш в разрешении экрана (k физических пикселей
  // на пиксель мира, картинка та же). Раньше здесь рисовали по клеткам: ~2000 мелких блитов за кадр, 5 к/с при отдалении.
  // Окно огромное, поэтому 4 кадра волны (как в эко) держим все и дорисовываем не больше одного за кадр.
  const dev = typeof devScale === 'function' ? devScale() : 1;
  const k = pw * ph > OC_WIN_MAXPX && dev < 1 && !(typeof R !== 'undefined' && R.noFarCache) ? dev : 1, far = k < 1;
  const ft = Game.time * OC_FPS * (1 + storm * 0.9);
  const nF = eco || far ? 4 : OC_FR, step = OC_FR / nF;
  const fi = Math.floor(ft / step), a = eco ? 0 : ft / step - fi;
  const f0 = (fi % nF) * step, f1 = ((fi + 1) % nF) * step;
  const night = typeof nightAmt === 'function' ? nightAmt() : 0;
  const ga = c.globalAlpha;
  if (pw * ph * k * k > OC_WIN_MAXPX) {   // камера очень высоко — рисуем по клеткам, без кэша
    ocCacheFree();
    c.globalAlpha = ga * vis * (1 - a); ocPaintTilesDirect(c, O, f0, x0, y0, x1, y1, eco);
    if (a > 0.02) { c.globalAlpha = ga * vis * a; ocPaintTilesDirect(c, O, f1, x0, y0, x1, y1, eco); }
  } else {
    const nS = far ? 4 : 2;
    const retainOverview = eco && !R.noFarCache;
    if (!retainOverview) ocReleaseWindow('overviewCache');
    // The camera is zoomed out even at DPR 2, where devScale() can still be 1.
    const overview = retainOverview && R.cam?.z < 1;
    const cache = overview ? 'overviewCache' : 'cache';
    const other = overview ? 'cache' : 'overviewCache';
    if (OCN[cache] && OCN[cache].cv.length !== nS) ocReleaseWindow(cache);
    const C = OCN[cache] || (OCN[cache] = { cv: Array(nS).fill(null), key: '', f: Array(nS).fill(-1), pixels: 0 });
    const key = wx0 + ',' + wy0 + ',' + wx1 + ',' + wy1 + ',' + (eco ? 1 : 0) + ',' + O.ver + ',' + k;
    if (C.key !== key) { C.key = key; C.f.fill(-1); }
    const ox = wx0 * TILE, oy = wy0 * TILE;
    const need = eco ? [f0] : [f0, f1];
    let painted = 0;
    for (const f of need) {
      if (C.f.includes(f)) continue;
      if (painted) continue;   // второй новый кадр — в следующий раз, пока смешиваем с тем, что есть
      let slot = C.f.indexOf(-1);
      if (slot < 0) slot = C.f.findIndex(v => v !== f0 && v !== f1);   // занимаем холст с ненужным кадром
      const cv = ocCacheCv(C, other, slot, Math.round(pw * k), Math.round(ph * k)), g = cv.getContext('2d');
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height);
      g.setTransform(k, 0, 0, k, 0, 0); g.imageSmoothingEnabled = far;
      ocPaintTiles(g, O, f, wx0, wy0, wx1, wy1, eco, ox, oy);
      g.setTransform(1, 0, 0, 1, 0, 0);
      C.f[slot] = f; painted++;
    }
    const has = f => C.f.indexOf(f) >= 0, cvOf = f => C.cv[C.f.indexOf(f)];
    let A = f0, aa = a;
    if (!has(A)) { A = has(f1) ? f1 : C.f.find(v => v >= 0); aa = 0; }
    if (!has(f1)) aa = 0;
    c.imageSmoothingEnabled = false;
    if (eco || aa < 0.04) { c.globalAlpha = ga * vis; c.drawImage(cvOf(A), ox, oy, pw, ph); }
    else if (aa > 0.96) { c.globalAlpha = ga * vis; c.drawImage(cvOf(f1), ox, oy, pw, ph); }
    else { c.globalAlpha = ga * vis * (1 - aa); c.drawImage(cvOf(A), ox, oy, pw, ph); c.globalAlpha = ga * vis * aa; c.drawImage(cvOf(f1), ox, oy, pw, ph); }
    c.imageSmoothingEnabled = R.smooth;
  }
  c.globalAlpha = ga;
  const t = Game.time, day = 1 - night, W = MAP_W, kind = O.kind, dep = O.dep;
  // блики солнца (днём), барашки (в шторм)
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const i = y * W + x;
    if (!kind[i] || dep[i] < 2 || kind[i] === OC_SWAMP) continue;
    const h = hash(i + 991);
    if (day > 0.3 && (kind[i] !== OC_SEA || (h & 3) === 0)) {
      const s = Math.sin(t * (0.9 + (h % 7) / 9) + (h % 628) / 100);
      if (s > 0.86) {
        const sx = x * TILE + 4 + (h % 22), sy = y * TILE + 4 + ((h >>> 6) % 22);
        c.fillStyle = s > 0.96 ? '#ffffff' : '#e8f6f2';
        c.fillRect(sx - 1, sy, 3, 1);
        if (s > 0.96) { c.fillRect(sx, sy - 1, 1, 3); }
      }
    }
    if (storm > 0.1 && dep[i] >= 3 && vis > 0.5) {
      const s = Math.sin(t * 2.4 + (h % 628) / 100);
      if (s > 1 - storm * 0.35) {
        const sx = x * TILE + 3 + ((h >>> 3) % 20), sy = y * TILE + 6 + ((h >>> 9) % 20);
        c.fillStyle = '#f4faf8'; c.fillRect(sx, sy, 5, 1); c.fillRect(sx + 1, sy - 1, 3, 1);
        c.fillStyle = '#bcd8dc'; c.fillRect(sx + 1, sy + 1, 4, 1);
      }
    }
  }
  // круги от капель
  if (!eco && typeof WX !== 'undefined' && WX.k > 0.15 && vis > 0.3) {
    const now = performance.now(), dt = Math.min(0.1, (now - (OCN.lastT || now)) / 1000); OCN.lastT = now;
    OCN.ringT += dt * WX.k * 26 * (Game.paused ? 0 : 1);
    for (let n = 0; n < 6 && OCN.ringT >= 1; n++) {
      OCN.ringT -= 1;
      const x = x0 + ((Math.random() * (x1 - x0 + 1)) | 0), y = y0 + ((Math.random() * (y1 - y0 + 1)) | 0);
      if (kind[y * W + x] && OCN.rings.length < 60) OCN.rings.push({ x: x * TILE + 3 + Math.random() * 26, y: y * TILE + 3 + Math.random() * 26, t0: Game.time });
    }
  } else OCN.ringT = 0;
  for (let j = OCN.rings.length - 1; j >= 0; j--) {
    const r = OCN.rings[j], k = (Game.time - r.t0) / 0.7;
    if (k >= 1 || k < 0) { OCN.rings.splice(j, 1); continue; }
    const rad = 1 + Math.floor(k * 4), rx = Math.round(r.x), ry = Math.round(r.y);
    c.fillStyle = k < 0.5 ? '#d6eef0' : '#8cc0cc';
    c.fillRect(rx - rad, ry, 1, 1); c.fillRect(rx + rad, ry, 1, 1);
    c.fillRect(rx - rad + 1, ry - 1, rad * 2 - 1, 1); c.fillRect(rx - rad + 1, ry + 1, rad * 2 - 1, 1);
    if (k < 0.2) c.fillRect(rx, ry - 2, 1, 1);
  }
}

// ---------- Ночью, поверх темноты: лунная дорожка и светящийся планктон ----------
function oceanGlow(c, x0, y0, x1, y1) {
  const O = OCN.on ? OCN : null;
  if (!O || typeof nightAmt !== 'function') return;
  const night = nightAmt();
  if (night < 0.35) return;
  const ice = typeof SEA === 'function' ? Math.min(1, SEA().ice || 0) : 0;
  if (ice > 0.9) return;
  const k0 = (night - 0.35) / 0.65 * (1 - ice), t = Game.time, W = MAP_W;
  const z = devScale(), vw = R.canvas.width / z;
  const cyc = cycleAt(t), mp = Math.max(0, Math.min(1, (cyc.p - NIGHT_START) / Math.max(1, cyc.nl)));
  const moonX = R.cam.x + vw * (0.2 + 0.6 * mp);                  // луна идёт по небу — дорожка вслед за ней
  const eco = ocEco(), ga = c.globalAlpha;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const i = y * W + x, kd = O.kind[i];
    if (!kd || kd === OC_SWAMP) continue;
    const h = hash(i + 4441);
    // лунная дорожка: дробные блики в полосе под луной
    const cx = x * TILE + 16, band = 34 + ((h >>> 4) % 22);
    if (O.dep[i] >= 2 && Math.abs(cx - moonX) < band) {
      for (let q = 0; q < 2; q++) {
        const hq = h >>> (q * 9);
        const s = Math.sin(t * (1.3 + (hq % 5) / 6) + (hq % 628) / 100);
        if (s < 0.25) continue;
        const sx = x * TILE + (hq % 26) + 3, sy = y * TILE + ((hq >>> 5) % 26) + 3;
        c.globalAlpha = k0 * (0.45 + 0.5 * s);
        c.fillStyle = s > 0.85 ? '#f4f6ff' : '#b8c8ec';
        c.fillRect(sx - 2, sy, 5, 1);
      }
    }
    // планктон у берега — море и озеро
    if (!eco && (kd === OC_SEA || kd === OC_LAKE) && O.dep[i] <= 3 && (h & 7) < 3) {
      const s = Math.sin(t * 1.7 + (h % 628) / 100);
      if (s > 0.1) {
        const sx = x * TILE + (h % 28) + 2, sy = y * TILE + ((h >>> 7) % 28) + 2;
        c.globalAlpha = k0 * s * 0.3; c.fillStyle = '#4ae0d0'; c.fillRect(sx - 1, sy - 1, 3, 3);
        c.globalAlpha = k0 * s * 0.9; c.fillStyle = '#a8fff0'; c.fillRect(sx, sy, 1, 1);
        if ((h & 16) && s > 0.6) c.fillRect(sx + 4, sy + 2, 1, 1);
      }
    }
  }
  c.globalAlpha = ga;
  if (typeof seaLifeGlow === 'function') seaLifeGlow(c, x0, y0, x1, y1, k0);   // светящиеся медузы
}

// Куда смотрит камера: сколько видно береговых клеток каждого вида (для прибоя в звуке)
function oceanShoreView() {
  const O = OCN.on ? OCN : null;
  if (!O || !R.canvas) return null;
  const z = devScale(), cam = R.cam;
  const x0 = Math.max(0, Math.floor(cam.x / TILE)), y0 = Math.max(0, Math.floor(cam.y / TILE));
  const x1 = Math.min(MAP_W - 1, Math.ceil((cam.x + R.canvas.width / z) / TILE)), y1 = Math.min(MAP_H - 1, Math.ceil((cam.y + R.canvas.height / z) / TILE));
  let sea = 0, calm = 0, water = 0, sx = 0, n = 0;
  for (let y = y0; y <= y1; y += 2) for (let x = x0; x <= x1; x += 2) {
    const i = y * MAP_W + x;
    if (O.kind[i]) water++;
    if (O.dep[i] === 1) { if (O.kind[i] === OC_SEA) sea++; else calm++; sx += x; n++; }
  }
  const tot = Math.max(1, ((x1 - x0) >> 1) * ((y1 - y0) >> 1));
  return { sea: sea / tot, calm: calm / tot, water: water / tot, cx: n ? (sx / n + 0.5) * TILE : cam.x, cy: (y0 + y1) / 2 * TILE };
}
