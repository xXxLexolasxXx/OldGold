'use strict';
// Телефон: шторка вместо левой колонки и сенсорное управление картой.
// Один палец — тянуть карту (или вести дорогу / сносить), два — щипок для масштаба,
// касание — выбрать здание; со зданием в руке первое касание показывает место,
// второе (или ✓) — ставит.

const Mobile = { on: false, touchTool: null };

function detectMobile() {
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  const small = Math.min(window.innerWidth, window.innerHeight) < 560;
  return small || (coarse && window.innerWidth < 1100);
}

function applyMobile() {
  const on = detectMobile();
  if (on === Mobile.on) return;
  Mobile.on = on;
  document.body.classList.toggle('mobile', on);
  if (!on) document.body.classList.remove('sheet-tab', 'sheet-info', 'show-mm');
  mobileTool(Game.tool);
}

// Шторка: 'tab' — содержимое вкладки, 'info' — окно здания, null — свернуть.
function mobileSheet(kind) {
  if (!Mobile.on) return;
  const cl = document.body.classList;
  cl.toggle('sheet-tab', kind === 'tab');
  cl.toggle('sheet-info', kind === 'info');
  document.querySelectorAll('#tabs .tab-btn').forEach(b => b.classList.toggle('active', kind === 'tab' && b.dataset.tab === UI.tab));
  if (kind) cl.remove('show-mm');
  // размер карты не меняется — шторка лежит поверх
}

function mobileTab(name) {
  if (document.body.classList.contains('sheet-tab') && UI.tab === name) { mobileSheet(null); return; }
  openTab(name);
  mobileSheet('tab');
}

// Подсказка внизу, пока в руке инструмент
function mobileTool(tool) {
  const bar = document.getElementById('mtool');
  if (!bar) return;
  if (!Mobile.on || !tool) { bar.classList.add('hidden'); return; }
  mobileSheet(null);
  const text = document.getElementById('mtool-text');
  const build = tool.kind === 'build';
  if (build) {
    text.textContent = `${BUILDINGS[tool.type].name}: коснитесь места или тяните здание`;
    mobileEntrance(tool);
    let seen = false;
    try { seen = !!localStorage.getItem('og_rotHint'); if (!seen && !BUILDINGS[tool.type].noRotate) localStorage.setItem('og_rotHint', '1'); } catch (e) { seen = true; }
    if (!seen && !BUILDINGS[tool.type].noRotate) toast('Вход здания меняется кнопкой «↻ Вход» — стрелка показывает, куда он смотрит');
  }
  else if (tool.kind === 'road') text.textContent = 'Дорога: ведите пальцем, касание по дороге — убрать';
  else if (tool.kind === 'field') text.textContent = `${FIELD_NAMES[tool.crop]}: касайтесь клеток (повторное касание — убрать)`;
  else if (tool.kind === 'decor') text.textContent = tool.d === 'undecor' ? 'Убрать своё украшение: коснитесь его' : `${(VD_CAT[tool.d] || {}).n || 'Декор'}: коснитесь свободной травы`;
  else text.textContent = 'Снос: коснитесь';
  document.getElementById('mtool-ok').style.display = build ? '' : 'none';
  document.getElementById('mtool-rot').style.display = build && !BUILDINGS[tool.type].noRotate ? '' : 'none';
  bar.classList.remove('hidden');
  if (build) R.hover = null;
}

// кнопка поворота: подпись и стрелка — куда сейчас смотрит вход
const ENTRANCE_ARROW = ['↓', '→', '←'];
function mobileEntrance(tool) {
  const b = document.getElementById('mtool-rot');
  if (!b || !tool || tool.kind !== 'build') return;
  b.textContent = `↻ Вход ${tool.rot === 3 ? '↑' : ENTRANCE_ARROW[tool.rot || 0]}`;
}

function initMobile() {
  applyMobile();
  window.addEventListener('resize', applyMobile);
  document.getElementById('sheet-close').onclick = () => mobileSheet(null);
  document.getElementById('mm-btn').onclick = () => {
    document.body.classList.toggle('show-mm');
    if (document.body.classList.contains('show-mm')) mobileSheet(null);
  };
  document.getElementById('mtool-x').onclick = () => setTool(null);
  document.getElementById('mtool-rot').onclick = () => { rotateTool(); mobileEntrance(Game.tool); };
  document.getElementById('mtool-ok').onclick = () => {
    if (R.hover) onLeftClickTile(R.hover);
    else toast('Сначала коснитесь места на карте');
  };
  initTouch();
  // первый запуск — вместо справки пошаговое обучение (tutorial.js)
}

// ---------- Касания ----------

function initTouch() {
  const cv = R.canvas;
  const T = { mode: null, sx: 0, sy: 0, cx: 0, cy: 0, moved: false, tile: null, pinch: null };
  const local = t => { const r = cv.getBoundingClientRect(); return [t.clientX - r.left, t.clientY - r.top]; };
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

  const clearToolDrag = () => {
    R.roadDrag = null; Input.roadStart = null;
    R.fortDrag = null; Input.fortStart = null;
    Input.lastEraseTile = null;
  };
  const startPinch = e => {
    const a = local(e.touches[0]), b = local(e.touches[1]);
    const m = mid(a, b);
    T.mode = 'pinch';
    T.pinch = { d: dist(a, b), z: R.cam.z, w: screenToWorld(m[0], m[1]) };
    // Reserve the first gesture frame before the browser delivers touchmove.
    const now = performance.now();
    R.zoomPending = now + 250;
    // Let the first touchmove through before preparing offscreen rows.
    // A stationary two-finger hold must not starve the cache.
    R.overviewResume = now + 70;
    clearToolDrag();
  };

  cv.addEventListener('touchstart', e => {
    if (e.touches.length >= 2) { startPinch(e); return; }
    const tut = document.getElementById('tut');   // касание карты сворачивает обучение, чтобы не закрывало вид
    if (tut && !tut.classList.contains('hidden')) tut.classList.add('min');
    const p = local(e.touches[0]);
    const t = screenToTile(p[0], p[1]);
    Object.assign(T, { sx: p[0], sy: p[1], cx: R.cam.x, cy: R.cam.y, moved: false, tile: t, mode: 'one' });
    const tool = Game.tool;
    // здание в руке: палец рядом с призраком — тянем призрак (со смещением, без прыжка), иначе тянем карту
    if (tool && tool.kind === 'build' && R.hover) {
      const d = bDims(tool.type, tool.rot || 0);
      const bx = R.hover[0] - Math.floor(d.w / 2), by = R.hover[1] - d.h + 1;
      if (t[0] >= bx - 1 && t[0] <= bx + d.w && t[1] >= by - 1 && t[1] <= by + d.h) { T.mode = 'ghost'; T.gh = [R.hover[0] - t[0], R.hover[1] - t[1]]; }
    }
    if (T.mode === 'ghost') { /* режим выбран выше */ }
    else if (tool && tool.kind === 'road') { T.mode = 'road'; Input.roadStart = t; R.roadDrag = [t]; R.hover = t; }
    else if (tool && tool.kind === 'erase') { T.mode = 'erase'; Input.lastEraseTile = t.join(); }
    else if (tool && tool.kind === 'fort' && typeof defToolDown === 'function' && defToolDown(t)) { T.mode = 'fort'; R.hover = t; }
  }, { passive: true });

  cv.addEventListener('touchmove', e => {
    if (T.mode === 'pinch' && e.touches.length >= 2) {
      R.overviewResume = 0;
      const a = local(e.touches[0]), b = local(e.touches[1]);
      const m = mid(a, b);
      // масштаб ступенями: ближайший из ZOOMS к начальному × растяжение пальцев
      const want = T.pinch.z * dist(a, b) / T.pinch.d;
      let best = ZOOMS[0];
      for (const z of ZOOMS) if (Math.abs(Math.log(z / want)) < Math.abs(Math.log(best / want))) best = z;
      setZoom(best, m[0], m[1], T.pinch.w);
      return;
    }
    if (!T.mode || T.mode === 'pinch') return;
    const p = local(e.touches[0]);
    const dx = p[0] - T.sx, dy = p[1] - T.sy;
    if (Math.abs(dx) + Math.abs(dy) > 10) T.moved = true;
    const t = screenToTile(p[0], p[1]);
    if (T.mode === 'ghost') { if (T.moved) R.hover = [t[0] + T.gh[0], t[1] + T.gh[1]]; return; }
    if (T.mode === 'road') { R.roadDrag = lineCells(Input.roadStart, t); R.hover = t; return; }
    if (T.mode === 'fort') { defToolMove(t); R.hover = t; return; }
    if (T.mode === 'erase') {
      if (T.moved && t.join() !== Input.lastEraseTile) {
        Input.lastEraseTile = t.join();
        if (inb(t[0], t[1]) && !World.bmap[idx(t[0], t[1])]) eraseAt(t);
      }
      return;
    }
    if (T.moved) {
      const s = camScale();
      R.cam.x = T.cx - dx / s;
      R.cam.y = T.cy - dy / s;
      clampCam();
    }
  }, { passive: true }); // #game uses touch-action: none; touchend suppresses compatibility mouse events.

  const end = e => {
    R.overviewResume = 0;
    if (e.cancelable) e.preventDefault();
    if (e.type === 'touchcancel') {
      T.mode = null;
      T.pinch = null;
      clearToolDrag();
    }
    if (e.touches.length >= 2) { startPinch(e); return; }
    if (e.touches.length === 1) {
      // после щипка остался один палец — продолжаем просто тянуть карту
      const p = local(e.touches[0]);
      Object.assign(T, { sx: p[0], sy: p[1], cx: R.cam.x, cy: R.cam.y, moved: true, mode: 'one' });
      return;
    }
    const mode = T.mode;
    T.mode = null;
    if (mode === 'road' && R.roadDrag) {
      const only = R.roadDrag.length === 1 ? R.roadDrag[0] : null;
      if (only && inb(only[0], only[1]) && (World.road[idx(only[0], only[1])] || Game.roadSites.has(idx(only[0], only[1])))) { eraseAt(only); R.roadDrag = null; Input.roadStart = null; return; }
      placeRoadDrag(R.roadDrag);
      R.roadDrag = null; Input.roadStart = null;
      return;
    }
    if (mode === 'fort') { defToolUp(); return; }
    // палец чуть дрогнул, но не ушёл с клетки — это всё равно касание (иначе снос здания «не срабатывал»)
    if (mode === 'erase' && (!T.moved || Input.lastEraseTile === T.tile.join())) { eraseAt(T.tile); return; }
    if ((mode === 'one' || mode === 'ghost') && !T.moved) tapTile(T.tile);
  };
  cv.addEventListener('touchend', end, { passive: false });
  cv.addEventListener('touchcancel', end, { passive: false });
}

function tapTile(t) {
  const tool = Game.tool;
  if (tool && tool.kind === 'build') {
    // первое касание — примерка, второе в то же место — постройка
    if (R.hover && R.hover[0] === t[0] && R.hover[1] === t[1]) onLeftClickTile(t);
    else R.hover = t;
    return;
  }
  R.hover = null;
  onLeftClickTile(t);
}
