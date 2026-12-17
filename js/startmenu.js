'use strict';
// Стартовый экран: после загрузки мира заставка с костром остаётся, под названием —
// кнопки «Продолжить», «Новая игра», «Мультиплеер», «Как играть». Игра на паузе,
// пока не нажата кнопка. Раздел «Мультиплеер» — заготовка: ник и адрес сервера
// сохраняются, подключение подключит сетевая часть через StartMenu.onConnect.
// Грузится после hero.js: он при StartMenu.on не спрашивает имя сам.

const StartMenu = {
  on: true,            // меню собирается показать себя
  open: false,
  onConnect: null,     // function({ nick, server }) -> Promise|void — подставит сетевая часть
};
const MP_KEY = 'feod.mp';
// Этот признак выставляет ранний обработчик кнопок в index.html, до загрузки мира.
const smPublicTitle = document.querySelector('#loading[data-menu-panel]');
let smCancelLogin = null;

function mpConfig() {
  let c = {};
  try { c = JSON.parse(localStorage.getItem(MP_KEY)) || {}; } catch (e) { c = {}; }
  return { nick: c.nick || '', server: c.server || 'ws://localhost:8787' };
}
function mpSave(c) { try { localStorage.setItem(MP_KEY, JSON.stringify(c)); } catch (e) { /* нет доступа к хранилищу */ } }

function smBestSave() {
  const a = saveAvailableMeta('auto'), m = saveAvailableMeta('manual');
  if (!a && !m) return null;
  if (a && (!m || a.at >= m.at)) return { slot: 'auto', meta: a, name: 'Автосохранение' };
  return { slot: 'manual', meta: m, name: 'Сохранение' };
}

function smShow(panel) {
  if (panel !== 'mp' && smCancelLogin) smCancelLogin();
  window.OldGoldMenuShell.show(panel);
}

function smClose(then) {
  const box = document.getElementById('loading');
  if (smCancelLogin) smCancelLogin();
  StartMenu.open = false;
  box.classList.remove('with-menu');
  box.classList.add('leaving');
  setTimeout(() => { box.classList.add('hidden'); box.classList.remove('leaving'); }, 650);
  Game.paused = false;
  if (then) then();
}

// Загрузка сохранения из меню. Меню ещё открыто (карта под ним не рисуется), а всё тяжёлое для первого кадра —
// спрайты зданий из сохранения и земля в кадре — готовится по кусочку за кадр, и заставка не замирает.
// Раньше это делалось в первом кадре игры: деревня из 30 видов зданий давала застывший кадр 1.8 с на ПК и ~14 с на слабом телефоне.
function smLoadPrepared(slot, label, onLoaded, onFail) {
  if (StartMenu.busy) return;
  StartMenu.busy = true;
  let ok = false;
  try { ok = loadGame(slot); } catch (e) { console.error(e); }
  if (!ok) { StartMenu.busy = false; if (onFail) onFail(); return; }
  const keys = [...new Set(Game.buildings.map(b => b.type + '|' + (b.rot || 0) + '|' + (b.level || 1)))];
  let i = 0;
  const BH = TBAND * TILE;
  const visLeft = () => {   // полосы земли в кадре, которые ещё не построены
    if (typeof TERR === 'undefined' || !TERR.job) return 0;
    const [, vh] = viewSize();
    let n = 0;
    for (let b = Math.max(0, Math.floor(R.cam.y / BH)); b <= Math.min(TERR.job.done.length - 1, Math.floor((R.cam.y + vh) / BH)); b++) if (!TERR.job.done[b]) n++;
    return n;
  };
  const vis0 = Math.max(1, visLeft());
  (function tick() {
    const t0 = performance.now();
    while (i < keys.length && performance.now() - t0 < 8) {
      const [t, r, l] = keys[i++].split('|');
      if (BUILDINGS[t]) { try { buildingSprite(t, +r, +l); } catch (e) { console.error(e); } }
    }
    let left = 0;
    if (i >= keys.length) { left = visLeft(); if (left) terrStep(8); left = visLeft(); }
    const p = (i + (vis0 - Math.min(vis0, left))) / (keys.length + vis0);
    if (label) label.textContent = 'Загружаем деревню… ' + Math.round(p * 100) + '%';
    if (i < keys.length || left) { requestAnimationFrame(tick); return; }
    StartMenu.busy = false;
    if (StartMenu.iconsLater) { StartMenu.iconsLater = false; UI.shown = null; renderBuildMenu(); }   // значки — из уже готовых спрайтов
    smClose(() => { updateMinimapBase(); updateUI(true); toast('Игра загружена'); if (onLoaded) onLoaded(); });
  })();
}
// Пока сохранение готовится под меню, значки кнопок строительства не рисуем (их не видно, а каждый — это спрайт
// здания и toDataURL: в загрузке это было 3/4 времени); перед закрытием меню список перерисовывается.
{
  const BLANK = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
  const _icon = buildingIconURL;
  buildingIconURL = function (type, vr) {
    if (StartMenu.busy && !(UI.bicons && UI.bicons[vr ? type + '~' + vr : type])) { StartMenu.iconsLater = true; return BLANK; }
    return _icon(type, vr);
  };
}

function smRender() {
  const root = document.getElementById('start-menu');
  const sv = smBestSave();
  const cont = root.querySelector('[data-sm="continue"]');
  cont.disabled = !sv;
  cont.querySelector('small').textContent = sv ? `${sv.name} · ${Math.floor(sv.meta.time / 60)} мин · ${sv.meta.people} жит.${sv.meta.df && sv.meta.df !== 'normal' ? ' · ' + DIFFS[diffKey(sv.meta.df)].short : ''}` : 'сохранений пока нет';
  const c = mpConfig();
  root.querySelector('#sm-nick').value = c.nick;
  root.querySelector('#sm-server').value = c.server;
}

// Выбор карты в «Новой игре»: по умолчанию — луга, большая карта, случайный сид
StartMenu.map = { bio: 'meadow', size: 'large' };
function smMapSync() {
  const root = document.getElementById('start-menu');
  for (const b of root.querySelectorAll('[data-bio]')) b.classList.toggle('sm-sel', b.dataset.bio === StartMenu.map.bio);
  for (const b of root.querySelectorAll('[data-size]')) b.classList.toggle('sm-sel', b.dataset.size === StartMenu.map.size);
  root.querySelector('#sm-map-msg').textContent = BIOMES[StartMenu.map.bio].desc;
}
// Строит выбранный мир под меню и переходит к сложности. Если выбор совпал с уже готовым миром и сид не задан — берём готовый.
function smMapGo(root) {
  if (StartMenu.busy) return;
  const txt = root.querySelector('#sm-seed').value, sz = MAP_SIZES[StartMenu.map.size];
  const same = !txt.trim() && !MapOpt.custom && !StartMenu.dirty && MapOpt.biome === StartMenu.map.bio && MAP_W === sz.w && MAP_H === sz.h;
  track('map-' + StartMenu.map.bio, 'Карта: ' + BIOMES[StartMenu.map.bio].name + ', ' + sz.name);
  if (same) { smShow('diff'); return; }
  const msg = root.querySelector('#sm-map-msg');
  StartMenu.busy = true;
  StartMenu.dirty = false;
  msg.textContent = 'Создаём карту…';
  setTimeout(() => {
    try {
      const seed = mapSeedFrom(txt);
      setupStart(seed, { biome: StartMenu.map.bio, size: StartMenu.map.size });
      buildTerrain(seed);
      updateMinimapBase();
      msg.textContent = BIOMES[StartMenu.map.bio].desc;
      smShow('diff');
    } catch (e) { console.error(e); msg.textContent = 'Не вышло создать карту — попробуйте другой сид'; }
    StartMenu.busy = false;
  }, 30);
}

async function smLogin(root, mode) {
  if (smCancelLogin) return;
  const nick = root.querySelector('#sm-nick').value.trim().slice(0, 16);
  const server = root.querySelector('#sm-server').value.trim();
  const msg = root.querySelector('#sm-mp-msg');
  if (!nick) { msg.textContent = 'Введите ник — так вас увидят другие игроки'; return; }
  mpSave({ nick, server });
  if (!StartMenu.onConnect) { msg.textContent = 'Сетевая игра ещё готовится: ник и адрес сохранены, подключение появится в следующем обновлении.'; return; }
  const controller = new AbortController();
  const buttons = root.querySelectorAll('[data-sm="connect"]:enabled, [data-sm="register"]:enabled');
  const unlock = () => { smCancelLogin = null; for (const button of buttons) button.disabled = false; };
  smCancelLogin = () => { unlock(); msg.textContent = ''; controller.abort(); };
  for (const button of buttons) button.disabled = true;
  msg.textContent = 'Подключаемся…';
  try {
    const ok = await StartMenu.onConnect({ nick, server, mode, signal:controller.signal });
    if (controller.signal.aborted) return;
    unlock();
    if (ok !== false) smClose();
    else msg.textContent = 'Не удалось подключиться';
  } catch (e) {
    if (controller.signal.aborted) return;
    unlock();
    msg.textContent = 'Ошибка: ' + (e && e.message || e);
  }
}

function smAction(a) {
  const root = document.getElementById('start-menu');
  if (['continue', 'new', 'mp', 'help'].includes(a)) track('menu-' + a, { continue: 'Нажал «Продолжить»', new: 'Нажал «Новая игра»', mp: 'Открыл «Мультиплеер»', help: 'Открыл «Как играть» в стартовом меню' }[a]);
  if (a === 'continue') {
    const sv = smBestSave();
    if (!sv) return;
    const label = root.querySelector('[data-sm="continue"] small');
    const other = sv.slot === 'auto' ? 'manual' : 'auto';
    smLoadPrepared(sv.slot, label, null, () => {
      if (saveAvailableMeta(other)) smLoadPrepared(other, label);
    });
  } else if (a === 'more') {
    // главное меню — три кнопки и «Ещё»; второстепенное (вызов дня, редактор, ачивки, справка, язык) — по нажатию
    smSubToggle(false);
    window.OldGoldMenuShell.toggleMore();
    smShow('main');
  } else if (a === 'new') {
    smShow('mode');
  } else if (a === 'mode-scenario' || a === 'mode-free') {
    track('mode-' + a.slice(5), a === 'mode-scenario' ? 'Новая игра: сценарий' : 'Новая игра: свободная');
    StartMenu.goalMode = a === 'mode-scenario' ? 'scenario' : 'free';
    smMapSync();
    smShow('map');   // потом карта, потом сложность
  } else if (a.startsWith('bio:') || a.startsWith('size:')) {
    const [k, v] = a.split(':');
    StartMenu.map[k] = v;
    smMapSync();
  } else if (a === 'dice') {
    root.querySelector('#sm-seed').value = String((Math.random() * 1e6) | 0);
  } else if (a === 'map-go') {
    smMapGo(root);
  } else if (a.startsWith('diff:')) {
    const k = diffKey(a.slice(5));
    track('diff-' + k, 'Выбрал сложность: ' + DIFFS[k].name);
    Game.pendDiff = k; diffApplyStart(k); if (typeof goalNew === 'function') goalNew(StartMenu.goalMode || 'free'); updateUI(true);
    smClose(() => { if (Game.heroAsk) { Game.heroAsk = false; askHeroName(); } });
  } else if (a === 'mp') {
    smRender(); smShow('mp');
  } else if (a === 'help') {
    smShow('help');
  } else if (a === 'arena') {
    if (typeof arenaOpen === 'function') arenaOpen('menu');
  } else if (a === 'mode-back') {
    smShow('mode');
  } else if (a === 'lang') {
    I18N.toggle();
  } else if (a === 'back') {
    smShow('main');
  } else if (a === 'connect' || a === 'register') {
    smLogin(root, a === 'register' ? 'register' : 'login');
  }
}

function smSyncMusicBtn() {
  const mb = document.getElementById('sm-music');
  if (!mb) return;
  const on = typeof Music !== 'undefined' && Music.menuOn;
  mb.classList.toggle('off', !on);
  mb.title = mb.ariaLabel = on ? 'Музыка меню: вкл' : 'Музыка меню: выкл';
  mb.setAttribute('aria-pressed', on ? 'true' : 'false');
}

// Музыка меню — ОДИН выключатель в углу заставки, вне панелей с кнопками (в игре — «♪» в верхней полосе, на заставке
// её нет: весь игровой интерфейс скрыт, см. js/uilayers.js). Создаётся сразу при загрузке файла, а не после постройки мира,
// поэтому не выскакивает поверх готового экрана; выключено — запоминается (feod.menuMusic, music.js).
function smMusicBtnInit() {
  const box = document.getElementById('loading');
  if (!box || document.getElementById('sm-music')) return;
  const mb = document.createElement('button');
  mb.id = 'sm-music'; mb.type = 'button';
  mb.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M9 18V6l10-2v12" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><ellipse cx="6.5" cy="18" rx="3" ry="2.4" fill="currentColor"/><ellipse cx="16.5" cy="16" rx="3" ry="2.4" fill="currentColor"/><path class="sm-music-x" d="M3 3l18 18" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>';
  box.appendChild(mb);
  mb.addEventListener('click', e => { e.stopPropagation(); setMenuMusic(!Music.menuOn); });
  smSyncMusicBtn();
}
if (typeof document !== 'undefined' && document.getElementById && typeof Music !== 'undefined') try { smMusicBtnInit(); } catch (e) { /* без интерфейса */ }

function initStartMenu() {
  const root = document.getElementById('start-menu');
  if (!root || root.dataset.ready) return;
  root.insertAdjacentHTML('beforeend', `
    <div class="sm-panel hidden" data-panel="map">
      <div class="sm-title">Карта</div>
      <div class="sm-grid">${BIOME_ORDER.map(k => `<button class="sm-btn sm-chip" data-sm="bio:${k}" data-bio="${k}"><b>${BIOMES[k].icon} ${BIOMES[k].name}</b></button>`).join('')}</div>
      <div class="sm-grid sm-sizes">${MAP_SIZE_ORDER.map(k => `<button class="sm-btn sm-chip" data-sm="size:${k}" data-size="${k}"><b>${MAP_SIZES[k].name}</b><small>${MAP_SIZES[k].desc}</small></button>`).join('')}</div>
      <label>Сид карты (пусто — случайный)<span class="sm-seedrow"><input id="sm-seed" maxlength="12" autocomplete="off" inputmode="numeric" placeholder="например, 4242"><button class="sm-btn ghost sm-dice" data-sm="dice" title="Случайный сид">🎲</button></span></label>
      <div id="sm-map-msg" class="sm-msg"></div>
      <div class="sm-grid"><button class="sm-btn ghost" data-sm="mode-back"><b>Назад</b></button><button class="sm-btn primary" data-sm="map-go"><b>Дальше</b></button></div>
    </div>
    <div class="sm-panel hidden" data-panel="diff">
      <div class="sm-title">Сложность новой игры</div>
      ${DIFF_ORDER.map(k => `<button class="sm-btn${k === 'normal' ? ' primary' : ''}" data-sm="diff:${k}" data-diff="${k}"><b>${DIFFS[k].name}</b><small>${DIFFS[k].desc}</small></button>`).join('')}
      <button class="sm-btn ghost" data-sm="back"><b>Назад</b></button>
    </div>
    <div class="sm-panel hidden" data-panel="mp">
      <label>Ваш ник<input id="sm-nick" maxlength="16" autocomplete="off" placeholder="Например, Торин"></label>
      <label>Адрес сервера<input id="sm-server" autocomplete="off" spellcheck="false"></label>
      <div id="sm-mp-msg" class="sm-msg"></div>
      <button class="sm-btn primary" data-sm="connect"><b>Подключиться</b></button>
      <button class="sm-btn ghost" data-sm="back"><b>Назад</b></button>
    </div>`);
  smMusicBtnInit();
  root.addEventListener('click', e => { const b = e.target.closest('[data-sm]'); if (b && !b.disabled && (!smPublicTitle || (StartMenu.open && !StartMenu.busy))) smAction(b.dataset.sm); });
  if (smPublicTitle) root.addEventListener('keydown', e => {
    // У пробела на кнопке есть штатный click на keyup. Игровая пауза перехватывает keydown в окне.
    if (StartMenu.open && e.code === 'Space') e.stopPropagation();
  });
  window.addEventListener('keydown', e => {
    if (!StartMenu.open || e.defaultPrevented || e.isComposing) return;
    if (smPublicTitle && StartMenu.busy) return;
    if (smPublicTitle && e.key === 'Escape' && (root.contains(e.target) || e.target === document.body)) {
      if (smPublicTitle.dataset.menuPanel === 'mp-list') {
        smSubToggle(false);
        root.querySelector('[data-sm="mp"]').focus({preventScroll:true});
      } else if (smPublicTitle.dataset.menuPanel === 'more') smAction('more');
      else smShow('main');
      return;
    }
    if (e.target?.closest?.('input, textarea, select, [contenteditable]:not([contenteditable="false"])')) {
      if (e.key === 'Enter' && e.target.tagName === 'INPUT' && e.target.closest('[data-panel="mp"]:not(.hidden)')) {
        root.querySelector('[data-sm="connect"]').click();
      }
      return;
    }
    if (e.key === 'Enter' && (!smPublicTitle || smPublicTitle.dataset.menuPanel === 'main') && !e.target?.closest?.('button, a[href]') && root.querySelector('[data-panel="main"]:not(.hidden)')) {
      const sv = smBestSave();
      smAction(sv ? 'continue' : 'new');
    }
    if (e.key === 'Escape') smShow('main');
  });
}

// После того как игра построена, не прячем заставку, а показываем меню
{
  const _start = startGame;
  startGame = function () {
    StartMenu.open = true;
    _start();
    document.getElementById('loading').classList.remove('hidden');
    initStartMenu();
    Game.paused = true;
    smRender();
    const menu = document.getElementById('start-menu');
    menu.dataset.ready = 'true';
    if (smPublicTitle) queueMicrotask(() => window.OldGoldMenuShell.orderBack());
    menu.querySelector('.sm-boot-status').textContent = '';
    if (menu.dataset.pending) setTimeout(() => {
      const action = menu.dataset.pending;
      delete menu.dataset.pending;
      if (StartMenu.open && action) smAction(action);
    }, 0);
  };
}

// ---------- Лозы вокруг кнопок: хмель, виноград, пшеница ----------

function smRand(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

const VINE_KINDS = ['hops', 'grape', 'wheat'];
const VINE_DARK = '#16220c';
const VS = 0.72;   // общий масштаб листьев, шишек и колосьев — лоза не должна мешать и выпирать

function vLeaf(x, y, rot, s, kind, col) {
  const d = kind === 'grape'
    ? 'M0 0 L-3 -4 L-8 -4 L-5 -8 L-8 -12 L-3 -11 L0 -17 L3 -11 L8 -12 L5 -8 L8 -4 L3 -4 Z'
    : kind === 'hops'
      ? 'M0 0 L-3 1 L-6 -1 L-5 -4 L-9 -4 L-7 -7 L-11 -8 L-7 -11 L-8 -14 L-4 -13 L-3 -17 L-1 -15 L0 -20 L1 -15 L3 -17 L4 -13 L8 -14 L7 -11 L11 -8 L7 -7 L9 -4 L5 -4 L6 -1 L3 1 Z'
      : 'M0 0 C-6 -3 -9 -11 0 -17 C9 -11 6 -3 0 0 Z';
  return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${rot.toFixed(0)}) scale(${(s * VS).toFixed(2)})"><path d="${d}" fill="${col}" stroke="${VINE_DARK}" stroke-width="1"/><path d="M0 -1 L0 -14 M0 -6 L-6 -9 M0 -6 L6 -9" stroke="${VINE_DARK}" stroke-width=".7" opacity=".55" fill="none"/></g>`;
}
const SM_VAR = { hop: 0, grape: 0, wheat: 0 };   // подряд идущие плоды всегда разные: три варианта по кругу
function vGrapes(x, y, s, rot = 0, st = 6, bend = 2, vf) {
  const v = (vf ?? SM_VAR.grape++) % 3;
  let h = `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${rot.toFixed(0)}) scale(${(s * VS).toFixed(2)}) translate(0 ${st})"><path d="M0 ${-st} Q${bend} ${-st / 2} 0 0" stroke="${VINE_DARK}" stroke-width="1.4" fill="none"/>`;
  // 0 — тёмно-фиолетовая круглая гроздь; 1 — зелёная длинная; 2 — розово-красная широкая с плечами
  const V = [
    { rows: [[-6, 0, 6], [-3, 3], [-4, 4], [0]], r: 4.2, dy: 6.6, c: '#5a2a7a', hi: '#c8a0e8' },
    { rows: [[-3.5, 3.5], [-3.5, 0, 3.5], [-3.5, 3.5], [0, -0.01], [0]], r: 3.6, dy: 5.6, c: '#9acb4c', hi: '#e6f6a8' },
    { rows: [[-8, -2.7, 2.7, 8], [-5.4, 0, 5.4], [-2.7, 2.7], [0]], r: 3.9, dy: 6.2, c: '#b8344c', hi: '#f6a0b0' },
  ][v];
  let yy = 4;
  for (const r of V.rows) { for (const dx of r) h += `<circle cx="${dx}" cy="${yy}" r="${V.r}" fill="${V.c}" stroke="${VINE_DARK}" stroke-width="1"/><circle cx="${dx - 1.2}" cy="${yy - 1.4}" r="1.2" fill="${V.hi}" opacity=".8"/>`; yy += V.dy; }
  return h + '</g>';
}
function vWheat(x, y, len, rot, vf) {
  const v = (vf ?? SM_VAR.wheat++) % 3;
  let h = `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${rot.toFixed(0)}) scale(${VS})"><path d="M0 0 Q${v === 1 ? 5 : 2} ${-len * 0.5} 0 ${-len}" stroke="${v === 2 ? '#7a9a3a' : '#9a8a3a'}" stroke-width="1.8" fill="none"/>`;
  if (v === 0) {   // пшеница: крупные золотые зёрна парами, усики
    for (let i = 0; i < 6; i++) {
      const yy = -len + 3 + i * 5;
      for (const sx of [-1, 1]) h += `<ellipse cx="${sx * 3.2}" cy="${yy}" rx="2.1" ry="4" transform="rotate(${sx * 24} ${sx * 3.2} ${yy})" fill="#e8c850" stroke="#8a6a1a" stroke-width=".8"/>`;
    }
    h += `<ellipse cx="0" cy="${-len - 3}" rx="2" ry="4.4" fill="#f0d664" stroke="#8a6a1a" stroke-width=".8"/>`;
    for (const sx of [-1, 0, 1]) h += `<path d="M${sx * 2} ${-len - 6} L${sx * 5} ${-len - 17}" stroke="#d8b84a" stroke-width=".7"/>`;
  } else if (v === 1) {   // ячмень: плотный колос, длинные остья в стороны
    for (let i = 0; i < 8; i++) {
      const yy = -len + 2 + i * 3.6;
      for (const sx of [-1, 1]) h += `<ellipse cx="${sx * 2.2}" cy="${yy}" rx="1.7" ry="3" transform="rotate(${sx * 14} ${sx * 2.2} ${yy})" fill="#d8a838" stroke="#7a5a18" stroke-width=".8"/><path d="M${sx * 3} ${yy - 1} L${sx * 11} ${yy - 8}" stroke="#c8a040" stroke-width=".6"/>`;
    }
  } else {   // зелёный овёс: метёлка с висящими колосками
    for (let i = 0; i < 5; i++) {
      const yy = -len + 2 + i * 5, sx = i % 2 ? 1 : -1;
      h += `<path d="M0 ${yy} Q${sx * 6} ${yy - 2} ${sx * 7} ${yy + 4}" stroke="#7a9a3a" stroke-width=".8" fill="none"/><ellipse cx="${sx * 7}" cy="${yy + 7}" rx="1.9" ry="3.6" fill="#c8d870" stroke="#5a6a1a" stroke-width=".8"/>`;
    }
    h += `<ellipse cx="0" cy="${-len - 2}" rx="1.8" ry="3.8" fill="#d8e080" stroke="#5a6a1a" stroke-width=".8"/>`;
  }
  return h + '</g>';
}
function vHop(x, y, s, rot = 0, st = 7, bend = 2, vf) {
  // шишка: ряды перекрывающихся чешуек, сужается книзу; варианты — обычная, длинная тёмная, короткая жёлто-зелёная
  const n = (vf ?? SM_VAR.hop++) % 6, v = n % 3;
  const V = [
    { rows: [[-4.2, 0, 4.2], [-5.2, -1.7, 1.7, 5.2], [-4.6, -1.5, 1.5, 4.6], [-3.4, 0, 3.4], [-1.9, 1.9], [0]], dy: 3.7, cols: ['#b8dc5a', '#9cc848', '#86b83a'] },
    { rows: [[-2.4, 2.4], [-3.4, 0, 3.4], [-3.6, -1.2, 1.2, 3.6], [-3.2, 0, 3.2], [-2.6, 0, 2.6], [-1.6, 1.6], [0]], dy: 3.6, cols: ['#78a838', '#5e9230', '#82b440'] },
    { rows: [[-5.6, -1.9, 1.9, 5.6], [-5.6, 0, 5.6], [-3.2, 3.2], [0]], dy: 4.2, cols: ['#d4e46a', '#c0d452', '#e6ee8a'] },
  ][v];
  // шесть расцветок: зелёная, тёмно-зелёная, салатовая, жёлтая, тёмная (почти чёрно-зелёная), розовая; формы чередуются
  if (n >= 3) V.cols = [['#f2d84a', '#e0c030', '#f8e676'], ['#3a5028', '#2a3c1c', '#4a6234'], ['#f0a0c0', '#e07ca4', '#f8c0d6']][n - 3];
  let h = `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${rot.toFixed(0)}) scale(${(s * VS).toFixed(2)}) translate(0 ${st})"><path d="M0 ${-st} Q${bend} ${-st / 2} 0 0" stroke="${VINE_DARK}" stroke-width="1.3" fill="none"/>`;
  for (let r = V.rows.length - 1; r >= 0; r--) {
    const yy = 2 + r * V.dy, sz = 3.6 - r * (v === 1 ? 0.2 : 0.28);
    V.rows[r].forEach((dx, k) => {
      h += `<path d="M${dx - sz} ${yy - 2.2} Q${dx - sz * 0.9} ${yy + sz * 0.7} ${dx} ${yy + sz * 1.45} Q${dx + sz * 0.9} ${yy + sz * 0.7} ${dx + sz} ${yy - 2.2} Q${dx} ${yy - 3.4} ${dx - sz} ${yy - 2.2} Z" fill="${V.cols[(r + k) % 3]}" stroke="${VINE_DARK}" stroke-width=".9"/><path d="M${dx} ${yy - 1.4} L${dx} ${yy + sz * 0.9}" stroke="#4a7a22" stroke-width=".6" opacity=".7"/>`;
    });
  }
  return h + '</g>';
}

// плод на изогнутой ножке: качается в обе стороны, иногда торчит вбок, ножка то короткая, то длинная
function smFruit(kind, x, y, sc, side, rnd) {
  const rot = (rnd() - 0.5) * 80 + side * 12, st = 3 + rnd() * 11, bend = (rnd() - 0.5) * 10;
  return kind === 'hops' ? vHop(x, y, sc, rot, st, bend) : vGrapes(x, y, sc, rot, st, bend);
}

function vineSVG(w, h, kind, seed) {
  const rnd = smRand(seed * 977 + 13), P = 16;
  const W = w + P * 2, H = h + P * 2;
  // путь стебля: обвивает кнопку по всему периметру (чуть больше круга), то снаружи кромки, то поверх неё
  const pts = [];
  const laps = 1.12, per = 2 * (w + h), n = Math.max(8, Math.round(per * laps / 10)), s0 = rnd(), ph = rnd() * 6.28, fr = 5 + rnd() * 2;   // раньше читалась необъявленная o → ReferenceError
  for (let i = 0; i <= n; i++) {
    const f = i / n, [x, y, nx, ny] = smPerim(s0 + f * laps, w, h);
    const o = Math.sin(f * laps * Math.PI * 2 * fr + ph) * 3.4 + 0.5;
    pts.push([P + x + nx * o, P + y + ny * o]);
  }
  let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 1; i < pts.length - 1; i++) { const mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2; d += ` Q${pts[i][0].toFixed(1)} ${pts[i][1].toFixed(1)} ${mx.toFixed(1)} ${my.toFixed(1)}`; }
  const lastP = pts[pts.length - 1]; d += ` L${lastP[0].toFixed(1)} ${lastP[1].toFixed(1)}`;
  let svg = `<svg class="sm-vine" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" style="left:${-P}px;top:${-P}px" aria-hidden="true">`;
  svg += `<path d="${d}" fill="none" stroke="${VINE_DARK}" stroke-width="3.4" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${kind === 'wheat' ? '#9a8a3a' : '#4a7a22'}" stroke-width="1.8" stroke-linecap="round"/>`;
  const greens = ['#5a9a2a', '#6aaa34', '#4a8a24', '#78b83e'];
  let items = '';
  for (let i = 1; i < pts.length - 1; i++) {
    const [x, y] = pts[i], nx = pts[i + 1][0] - pts[i - 1][0], ny = pts[i + 1][1] - pts[i - 1][1];
    const ang = Math.atan2(ny, nx) * 180 / Math.PI;        // направление стебля
    const side = i % 2 ? 1 : -1;
    if (kind === 'wheat') {
      if (rnd() < 0.55) items += vWheat(x, y, 18 + rnd() * 20, ang + 90 * side + (rnd() - 0.5) * 50);
      else items += vLeaf(x, y, ang + 90 * side * 0.9, 0.9, 'plain', '#8aa83a');
    } else {
      items += vLeaf(x, y, ang + 90 * side + (rnd() - 0.5) * 30, 0.9 + rnd() * 0.5, kind, greens[(i * 7) % 4]);
      if (i % 2 === 0) items += smFruit(kind, x + ((i >> 1) % 2 ? 2 : -2), y + 2, 0.8 + rnd() * 0.35, (i >> 1) % 2 ? 1 : -1, rnd);   // по плоду через звено, по очереди с сторон — не толпятся
    }
  }
  // усики-завитки
  for (let k = 0; k < 3; k++) { const [x, y] = pts[1 + ((rnd() * (pts.length - 2)) | 0)]; const r = 4 + rnd() * 3; items += `<path d="M${x.toFixed(1)} ${y.toFixed(1)} q${r} ${-r} ${r * 1.6} 0 q${-r * 0.4} ${r} ${-r * 0.8} ${r * 0.2}" fill="none" stroke="#6aaa34" stroke-width="1.1"/>`; }
  return svg + items + '</svg>';
}

// Пиксель-арт: рисуем векторную лозу в крошечный холст (клетка SM_PX экранных пикселей),
// убираем сглаживание (жёсткий альфа-порог) и ужимаем палитру, потом растягиваем без сглаживания
const SM_PX = 2;
function smPixelCanvas(svg, W, H, cls, left, top) {
  const cv = document.createElement('canvas');
  cv.className = cls;
  cv.width = Math.max(1, Math.ceil(W / SM_PX)); cv.height = Math.max(1, Math.ceil(H / SM_PX));
  cv.style.cssText = `left:${left}px;top:${top}px;width:${W}px;height:${H}px;image-rendering:pixelated`;
  const img = new Image();
  img.onload = () => {
    const c = cv.getContext('2d', { willReadFrequently: true });
    c.imageSmoothingQuality = 'high';
    c.drawImage(img, 0, 0, cv.width, cv.height);
    const d = c.getImageData(0, 0, cv.width, cv.height), a = d.data;
    for (let i = 0; i < a.length; i += 4) {
      if (a[i + 3] < 90) { a[i + 3] = 0; continue; }
      a[i + 3] = 255;
      for (let k = 0; k < 3; k++) a[i + k] = Math.min(255, (a[i + k] >> 5) * 36 + 12);   // 8 уровней на канал
    }
    // тёмная обводка в один пиксель вокруг всего рисунка, как у спрайтов игры
    const w = cv.width, h = cv.height, src = new Uint8ClampedArray(a);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (src[i + 3]) continue;
      if ((x > 0 && src[i - 1]) || (x < w - 1 && src[i + 7]) || (y > 0 && src[i - w * 4 + 3]) || (y < h - 1 && src[i + w * 4 + 3])) { a[i] = 22; a[i + 1] = 28; a[i + 2] = 12; a[i + 3] = 255; }
    }
    c.putImageData(d, 0, 0);
  };
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  return cv;
}
function smPixelVine(svgStr) {
  const m = /width="(\d+)" height="(\d+)" viewBox[^>]*style="left:(-?\d+)px;top:(-?\d+)px"/.exec(svgStr);
  const svg = svgStr.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ').replace(/ class="sm-vine"/, '');
  return smPixelCanvas(svg, +m[1], +m[2], 'sm-vine', +m[3], +m[4]);
}

function smHint(btn) {
  const w = btn.offsetWidth, h = btn.offsetHeight;
  if (!w || !h || btn.classList.contains('sm-grown')) return;
  const old = btn.querySelector('.sm-hint');
  if (old && old.dataset.size === w + 'x' + h) return;
  if (old) old.remove();
  const per = 2 * (w + h), corners = [0, w / per, (w + h) / per, (2 * w + h) / per];
  const seed = (Math.random() * 9999) | 0, corner = corners[seed % 4];
  const cv = smVineCanvas(w, h, VINE_KINDS[seed % 3], seed, false, 0, 1, { s0: corner - 0.02 + 1, span: 0.05 + (seed % 3) * 0.015 });
  cv.classList.add('sm-hint'); cv.dataset.size = w + 'x' + h;
  btn.appendChild(cv);
}

function decorateVines() {
  const btns = document.querySelectorAll('#start-menu .sm-panel:not(.hidden) .sm-btn');
  // нечётная последняя кнопка (скрытые не считаем) занимает весь ряд
  const vis = [...btns].filter(b => b.offsetWidth && !b.closest('.sm-sub'));
  vis.forEach(b => b.classList.remove('sm-wide'));
  if (vis.length % 2) vis[vis.length - 1].classList.add('sm-wide');
  btns.forEach((b, i) => {
    const old = b.querySelector('canvas.sm-vine:not(.sm-hint)'); if (old && !b.classList.contains('sm-grown')) old.remove();
    const w = b.offsetWidth, h = b.offsetHeight;
    if (!w || !h) return;
    smHint(b);
    if (smSlide) {   // кнопка выплывает вбок со своей стороны, лоза прорастает следом
      const r = b.getBoundingClientRect(), fromRight = r.left + r.width / 2 > window.innerWidth / 2 + 4 || (Math.abs(r.left + r.width / 2 - window.innerWidth / 2) <= 4 && i % 2);
      const d = (i * 0.09).toFixed(2);
      b.classList.remove('sm-in-l', 'sm-in-r'); void b.offsetWidth;
      b.style.setProperty('--d', d + 's');
      b.classList.add(fromRight ? 'sm-in-r' : 'sm-in-l');
    }
  });
}
let smVineShift = 0, smSlide = false;

if (!smPublicTitle) {
  const _show = smShow;
  smShow = function (p) {
    const panel = [...document.querySelectorAll('#start-menu .sm-panel')].find(el => el.dataset.panel === p);
    const animate = !!panel?.classList.contains('hidden');
    _show(p);
    requestAnimationFrame(() => { smSlide = animate; decorateVines(); smSlide = false; });
  };
  const _render = smRender;
  smRender = function () { _render(); requestAnimationFrame(decorateVines); };
  let rt = 0;
  window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(decorateVines, 150); });
}

// ---------- Телефон: ресурсы спрятаны, пока не нажмёшь кнопку ----------
function initResToggle() {
  const mm = document.getElementById('mm-btn');
  if (!mm || document.getElementById('res-btn')) return;
  let hidden = true;
  try { hidden = localStorage.getItem('feod.res') !== '1'; } catch (e) { hidden = true; }
  document.body.classList.toggle('res-hidden', hidden);
  const b = document.createElement('button');
  b.id = 'res-btn'; b.title = 'Ресурсы: показать / скрыть';
  b.innerHTML = `<img src="${iconURL('good', 'gold', 2)}" alt="">`;
  b.onclick = () => {
    const h = document.body.classList.toggle('res-hidden');
    try { localStorage.setItem('feod.res', h ? '0' : '1'); } catch (e) { /* нет доступа к хранилищу */ }
  };
  mm.insertAdjacentElement('afterend', b);
}
{
  const _s = startGame;
  startGame = function () { _s(); initResToggle(); };
}

// Субботник — в боковое меню (вкладка «Меню»), а не в верхнюю панель
{
  const _s2 = startGame;
  startGame = function () {
    _s2();
    const b = document.getElementById('sub-btn'), list = document.querySelector('#tab-menu .menu-list');
    if (b && list && b.parentElement !== list) { const wrap = b.parentElement; list.prepend(b); if (wrap && wrap.classList.contains('speed') && !wrap.children.length) wrap.remove(); }
    // «Навались!» — рядом с «Субботником» (rush.js)
    const r = document.getElementById('rush-btn');
    if (r && b && list && r.parentElement !== list) { const wrap = r.parentElement; b.after(r); if (wrap && wrap.classList.contains('speed') && !wrap.children.length) wrap.remove(); }
  };
}

// ---------- Выбор кнопки: стебель прорастает, обвивает её, летят искры ----------

const SM_DELAY = 760;   // сколько показываем рост, прежде чем выполнить действие
let smPicking = false;

function smPerim(s, w, h, r) {   // точка на скруглённом периметре кнопки: s ∈ [0,1) от левого верха по часовой
  const L = 2 * (w + h);
  let d = ((s % 1) + 1) % 1 * L, x, y, nx, ny;
  if (d < w) { x = d; y = 0; nx = 0; ny = -1; }
  else if ((d -= w) < h) { x = w; y = d; nx = 1; ny = 0; }
  else if ((d -= h) < w) { x = w - d; y = h; nx = 0; ny = 1; }
  else { d -= w; x = 0; y = h - d; nx = -1; ny = 0; }
  return [x, y, nx, ny];
}

function smGrow(btn) {
  const og = btn.querySelector('.sm-grow'); if (og) og.remove();
  const w = btn.offsetWidth, h = btn.offsetHeight, P = 22;
  if (!w || !h) return;
  const rnd = smRand(Date.now() & 0xffff);
  let sparks = '';
  for (let i = 0; i < 14; i++) {
    const [x, y, nx, ny] = smPerim(rnd(), w, h);
    const a = Math.atan2(ny, nx) + (rnd() - 0.5) * 1.6, dist = 14 + rnd() * 26;
    sparks += `<i class="sm-spark" style="left:${(x + P).toFixed(0)}px;top:${(y + P).toFixed(0)}px;--dx:${(Math.cos(a) * dist).toFixed(0)}px;--dy:${(Math.sin(a) * dist - 10).toFixed(0)}px;animation-delay:${(0.05 + rnd() * 0.4).toFixed(2)}s"></i>`;
  }
  btn.insertAdjacentHTML('beforeend', `<span class="sm-grow" style="left:${-P}px;top:${-P}px;width:${w + P * 2}px;height:${h + P * 2}px">${sparks}</span>`);
  const old = btn.querySelector('canvas.sm-vine:not(.sm-hint)'); if (old) old.remove();
  const hint = btn.querySelector('.sm-hint'); if (hint) hint.remove();
  const vc = smVineCanvas(w, h, VINE_KINDS[(smVineShift++) % 3], (Date.now() & 0xffff) + smVineShift, true, 0, 1.8);   // рост в 1,8 раза быстрее
  btn.appendChild(vc);
  btn.classList.add('sm-grown');
  clearTimeout(btn._vineT);
  // кнопка остаётся на экране (список, «назад») — лоза постепенно отцветает и убирается
  btn._vineT = setTimeout(() => { vc.classList.add('sm-fade'); btn._vineT = setTimeout(() => { vc.remove(); btn.classList.remove('sm-grown'); const g = btn.querySelector('.sm-grow'); if (g) g.remove(); smHint(btn); }, 600); }, 2200);
}

// выбор — наведение пальца/мыши и нажатие; действие откладываем на время роста
if (!smPublicTitle) {
  document.addEventListener('pointerdown', e => {
    const b = e.target.closest && e.target.closest('#start-menu .sm-btn');
    if (b && !b.disabled && !smPicking && !/^(bio:|size:|dice$)/.test(b.dataset.sm || '')) smGrow(b, VINE_KINDS[(Math.random() * 3) | 0]);
  }, true);
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('#start-menu [data-sm]');
    if (!b || b.disabled) return;
    if (smPicking) { e.stopImmediatePropagation(); return; }
    if (!b.querySelector('.sm-grow')) smGrow(b, VINE_KINDS[(Math.random() * 3) | 0]);
    if (b.dataset.sm === 'back' || b.dataset.sm === 'mp' || b.dataset.sm === 'new') return;
    if (/^(bio:|size:|dice$)/.test(b.dataset.sm)) return;   // выбор параметров карты — сразу, без лозы
    // действие после роста: перехватываем клик и пускаем заново
    e.stopImmediatePropagation();
    smPicking = true;
    b.classList.add('sm-picked');
    setTimeout(() => { smPicking = false; b.classList.remove('sm-picked'); const g = b.querySelector('.sm-grow'); if (g) g.remove(); smAction(b.dataset.sm); }, SM_DELAY);
  }, true);
}
// касание без выбора (палец уехал) — стебель убираем сам
{
  const _grow = smGrow;
  smGrow = function (btn, kind) {
    _grow(btn, kind);
    const g = btn.querySelector('.sm-grow');
    if (g) setTimeout(() => { if (!btn.classList.contains('sm-picked') && g.parentNode) g.remove(); }, 1500);
  };
}

// ---------- «Мультиплеер» — выпадающий список: общая деревня, копия общего мира, свой сервер ----------
// Кнопка раскрывает плашку над собой; остальные кнопки меню остаются короткими.

function smSub() {
  const main = document.querySelector('#start-menu [data-panel="main"]');
  if (!main) return null;
  let sub = main.querySelector('.sm-sub');
  if (!sub) {
    sub = document.createElement('div');
    sub.className = 'sm-sub hidden';
    sub.innerHTML = '<button class="sm-btn ghost" data-sm="mpown"><b>Свой сервер</b><small>ник и адрес друга</small></button>';
    if (smPublicTitle) main.querySelector('[data-sm="mp"]').after(sub);
    else main.appendChild(sub);
  }
  return sub;
}
// кнопки кооператива (общая деревня, копия мира) складываются в список; первой — главная
function smSubAdd(btn, first) {
  const sub = smSub();
  if (!sub) return;
  btn.classList.remove('primary');
  if (first) sub.prepend(btn); else sub.insertBefore(btn, sub.querySelector('[data-sm="mpown"]'));
  const mp = document.querySelector('#start-menu [data-sm="mp"] small');
  if (mp && !mp.dataset.sub) { mp.dataset.sub = '1'; mp.textContent = 'общая деревня, друзья ▾'; }
}
function smSubToggle(open) {
  const sub = smSub(), mp = document.querySelector('#start-menu [data-sm="mp"]');
  if (!sub || !mp) return;
  const show = open === undefined ? sub.classList.contains('hidden') : open;
  if (!show && smPublicTitle && sub.contains(document.activeElement)) mp.focus({preventScroll:true});
  sub.classList.toggle('hidden', !show);
  mp.setAttribute('aria-expanded', String(show));
  if (smPublicTitle && (smPublicTitle.dataset.menuPanel === 'main' || smPublicTitle.dataset.menuPanel === 'mp-list')) {
    smPublicTitle.dataset.menuPanel = show ? 'mp-list' : 'main';
  }
}
{
  const _act = smAction;
  smAction = function (a) {
    if (a === 'mp') {
      const sub = smSub();
      // в списке только «Свой сервер» — раскрывать нечего, сразу открываем
      if (sub && sub.children.length > 1) { smSubToggle(); return; }
      _act('mp'); return;
    }
    if (a === 'mpown') { smSubToggle(false); _act('mp'); return; }
    smSubToggle(false);
    _act(a);
  };
  // нажатие в списке (кроме «Свой сервер») закрывает его; тап мимо — тоже
  document.addEventListener('click', e => {
    const sub = document.querySelector('#start-menu .sm-sub');
    if (!sub || sub.classList.contains('hidden')) return;
    if (e.target.closest('.sm-sub')) { if (!e.target.closest('[data-sm="mpown"]')) setTimeout(() => smSubToggle(false), 0); return; }
    if (!e.target.closest('[data-sm="mp"]')) smSubToggle(false);
  });
  const _init = initStartMenu;
  initStartMenu = function () { _init(); smSub(); const mp = document.querySelector('#start-menu [data-sm="mp"] small'); if (mp) mp.textContent = 'играть с друзьями'; };
}

// ---------- Лоза, которая растёт: стебель тянется по кнопке, листья разворачиваются, плоды наливаются ----------
// Кадры рисуются в крошечный холст (клетка SM_PX), каждый кадр — альфа-порог, палитра и обводка,
// поэтому всё остаётся пиксель-артом. Готовая лоза — последний кадр; в покое холст не перерисовывается.

const SM_SPR = 96;   // сторона холста спрайта плода/листа (экранных пикселей), центр — точка прикрепления

function vineData(w, h, kind, seed, o) {
  const rnd = smRand(seed * 977 + 13), P = 16;
  const W = w + P * 2, H = h + P * 2;
  const pts = [];
  const laps = 1.12, per = 2 * (w + h), n = Math.max(8, Math.round(per * laps / 10)), s0 = rnd(), ph = rnd() * 6.28, fr = 5 + rnd() * 2;
  for (let i = 0; i <= n; i++) {
    const f = i / n, [x, y, nx, ny] = smPerim(s0 + f * laps, w, h);
    const o = Math.sin(f * laps * Math.PI * 2 * fr + ph) * 3.4 + 0.5;
    pts.push([P + x + nx * o, P + y + ny * o]);
  }
  const greens = ['#5a9a2a', '#6aaa34', '#4a8a24', '#78b83e'];
  const items = [];
  const hopV = kind === 'hops' ? 6 : 3;
  for (let i = 1; i < pts.length - 1; i++) {
    const [x, y] = pts[i], dx = pts[i + 1][0] - pts[i - 1][0], dy = pts[i + 1][1] - pts[i - 1][1];
    const ang = Math.atan2(dy, dx) * 180 / Math.PI, side = i % 2 ? 1 : -1, f = i / n;
    if (kind === 'wheat') {
      if (rnd() < 0.55) { const v = (rnd() * 3) | 0; items.push({ x, y, f, k: 'ear', key: 'E:' + v, mk: () => vWheat(0, 0, 26, 0, v), rot: ang + 90 * side + (rnd() - 0.5) * 50, sc: 0.7 + rnd() * 0.6 }); }
      else items.push({ x, y, f, k: 'leaf', key: 'L:plain:0', mk: () => vLeaf(0, 0, 0, 1, 'plain', '#8aa83a'), rot: ang + 90 * side * 0.9, sc: 0.9 });
    } else {
      const gi = (i * 7) % 4;
      items.push({ x, y, f, k: 'leaf', key: 'L:' + kind + ':' + gi, mk: () => vLeaf(0, 0, 0, 1, kind, greens[gi]), rot: ang + 90 * side + (rnd() - 0.5) * 30, sc: 0.9 + rnd() * 0.5 });
      if (i % 2 === 0) {
        const fs = (i >> 1) % 2 ? 1 : -1, v = (rnd() * hopV) | 0;
        items.push({ x: x + fs * 2, y: y + 2, f, k: 'fruit', key: 'F:' + kind + ':' + v, mk: () => kind === 'hops' ? vHop(0, 0, 1, 0, 6, 0, v) : vGrapes(0, 0, 1, 0, 6, 0, v), rot: (rnd() - 0.5) * 80 + fs * 12, sc: 0.8 + rnd() * 0.35 });
      }
    }
  }
  // усики: спираль от стебля, растёт вслед за кончиком
  const curls = [];
  for (let k = 0; k < 4; k++) {
    const i = 2 + ((rnd() * (pts.length - 4)) | 0), [x, y] = pts[i];
    const dx = pts[i + 1][0] - pts[i - 1][0], dy = pts[i + 1][1] - pts[i - 1][1], a0 = Math.atan2(dy, dx) + (rnd() < 0.5 ? 1.57 : -1.57), dir = rnd() < 0.5 ? 1 : -1, r0 = 5 + rnd() * 4;
    const cp = [];
    for (let t = 0; t <= 1.001; t += 0.1) {
      const a = a0 + dir * t * 6.2, r = r0 * (1 - t * 0.85) * (0.4 + t);
      cp.push([x + Math.cos(a0) * t * r0 * 0.9 + Math.cos(a) * r * 0.5, y + Math.sin(a0) * t * r0 * 0.9 + Math.sin(a) * r * 0.5]);
    }
    curls.push({ f: i / n, cp });
  }
  return { pts, items, curls, W, H, P, n };
}

const SM_SPR_CACHE = new Map();
function smSprite(key, mk) {
  if (SM_SPR_CACHE.has(key)) return SM_SPR_CACHE.get(key);
  const pr = smSpriteMake(mk());
  SM_SPR_CACHE.set(key, pr);
  return pr;
}
function smSpriteMake(frag) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${SM_SPR}" height="${SM_SPR}" viewBox="0 0 ${SM_SPR} ${SM_SPR}"><g transform="translate(${SM_SPR / 2} ${SM_SPR / 2})">${frag}</g></svg>`;
  return new Promise(res => {
    const im = new Image();
    im.onload = () => { const c = document.createElement('canvas'); c.width = c.height = SM_SPR / SM_PX; const g = c.getContext('2d'); g.drawImage(im, 0, 0, c.width, c.height); res(c); };
    im.onerror = () => res(null);
    im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  });
}

// пиксельная обработка кадра: жёсткий альфа-порог, 8 уровней на канал, тёмная обводка в один пиксель
function smPost(c, w, h) {
  const d = c.getImageData(0, 0, w, h), a = d.data;
  for (let i = 0; i < a.length; i += 4) {
    if (a[i + 3] < 90) { a[i + 3] = 0; continue; }
    a[i + 3] = 255;
    for (let k = 0; k < 3; k++) a[i + k] = Math.min(255, (a[i + k] >> 5) * 36 + 12);
  }
  const src = new Uint8ClampedArray(a);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    if (src[i + 3]) continue;
    if ((x > 0 && src[i - 1]) || (x < w - 1 && src[i + 7]) || (y > 0 && src[i - w * 4 + 3]) || (y < h - 1 && src[i + w * 4 + 3])) { a[i] = 22; a[i + 1] = 28; a[i + 2] = 12; a[i + 3] = 255; }
  }
  c.putImageData(d, 0, 0);
}

const smEase = {
  out: t => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 2.2),
  back: t => { t = Math.min(1, Math.max(0, t)); const c = 2.2; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); },
};

function smVineCanvas(w, h, kind, seed, animate, delay, spd = 1, hint) {
  const D = vineData(w, h, kind, seed, hint), W = D.W, H = D.H, P = D.P, PX = SM_PX;
  const cv = document.createElement('canvas');
  cv.className = 'sm-vine';
  cv.width = Math.ceil(W / PX); cv.height = Math.ceil(H / PX);
  cv.style.cssText = `left:${-P}px;top:${-P}px;width:${W}px;height:${H}px;image-rendering:pixelated`;
  const c = cv.getContext('2d', { willReadFrequently: true });
  const T_STEM = 1.15, T_END = 2.1;   // стебель дотягивается за 1,15 с, всё готово к 2,1 с
  const pts = D.pts.map(p => [p[0] / PX, p[1] / PX]);
  const stemCol = kind === 'wheat' ? '#a89a3c' : '#4e8024', stemDark = '#16220c';
  let sprites = null;
  const frame = tt => {   // tt — секунды от начала роста
    c.clearRect(0, 0, cv.width, cv.height);
    if (tt < 0) return;
    const p = Math.min(hint ? hint.span : 1, smEase.out(tt / T_STEM)), idx = p * (pts.length - 1), k = Math.min(pts.length - 1, Math.floor(idx)), fr = idx - k;
    const path = pts.slice(0, k + 1);
    if (k < pts.length - 1) path.push([pts[k][0] + (pts[k + 1][0] - pts[k][0]) * fr, pts[k][1] + (pts[k + 1][1] - pts[k][1]) * fr]);
    const trace = () => {
      c.beginPath(); c.moveTo(path[0][0], path[0][1]);
      for (let i = 1; i < path.length - 1; i++) { const mx = (path[i][0] + path[i + 1][0]) / 2, my = (path[i][1] + path[i + 1][1]) / 2; c.quadraticCurveTo(path[i][0], path[i][1], mx, my); }
      if (path.length > 1) c.lineTo(path[path.length - 1][0], path[path.length - 1][1]);
    };
    c.lineCap = 'round'; c.lineJoin = 'round';
    // корень: утолщение в начале стебля
    const r0 = pts[0];
    c.fillStyle = stemDark; c.beginPath(); c.arc(r0[0], r0[1], 2.6, 0, 7); c.fill();
    c.fillStyle = stemCol; c.beginPath(); c.arc(r0[0], r0[1], 1.5, 0, 7); c.fill();
    if (path.length > 1) {
      trace(); c.strokeStyle = stemDark; c.lineWidth = 2.5; c.stroke();
      trace(); c.strokeStyle = stemCol; c.lineWidth = 1.2; c.stroke();
    }
    // усики
    for (const cu of D.curls) {
      const g = smEase.out((tt - cu.f * T_STEM - 0.1) / 0.6);
      if (g <= 0 || (hint && cu.f > hint.span)) continue;
      const m = Math.max(2, Math.round(g * (cu.cp.length - 1)));
      c.beginPath(); c.moveTo(cu.cp[0][0] / PX, cu.cp[0][1] / PX);
      for (let i = 1; i <= m; i++) c.lineTo(cu.cp[i][0] / PX, cu.cp[i][1] / PX);
      c.strokeStyle = '#6aaa34'; c.lineWidth = 0.9; c.stroke();
    }
    // листья, колосья и плоды: появляются, когда кончик стебля проходит мимо, и «наливаются»
    if (sprites) for (let i = 0; i < D.items.length; i++) {
      const it = D.items[i], sp = sprites[i];
      if (!sp || (hint && it.f > hint.span)) continue;
      const born = it.f * T_STEM + (it.k === 'fruit' ? 0.3 : 0.04), dur = it.k === 'fruit' ? 0.7 : 0.32;
      const g = (tt - born) / dur;
      if (g <= 0) continue;
      const sc = it.k === 'fruit' ? 0.15 + 0.85 * smEase.out(g) : smEase.back(g);
      const sway = tt > T_END ? 0 : Math.sin(tt * 5 + i) * 0.05 * (1 - Math.min(1, g));
      const unfurl = it.k === 'fruit' ? 0 : (1 - Math.min(1, g)) * 0.9 * (i % 2 ? 1 : -1);
      c.save(); c.translate(it.x / PX, it.y / PX); c.rotate(it.rot * Math.PI / 180 + sway + unfurl); c.scale(sc * it.sc, sc * it.sc);
      c.drawImage(sp, -sp.width / 2, -sp.height / 2); c.restore();
    }
    // кончик растущего стебля — яркая искорка
    if (tt < T_STEM + 0.05 || hint) {
      const e = path[path.length - 1], q = path[Math.max(0, path.length - 2)], ang = Math.atan2(e[1] - q[1], e[0] - q[0]);
      for (const sg of [-1, 1]) {   // два крошечных листика-почки на кончике
        c.save(); c.translate(e[0], e[1]); c.rotate(ang + sg * 0.75); c.fillStyle = '#8ad040';
        c.beginPath(); c.ellipse(2.2, 0, 2.2, 1, 0, 0, 7); c.fill(); c.restore();
      }
      if (!hint) { c.fillStyle = '#e8ff90'; c.fillRect(e[0] - 1, e[1] - 1, 2, 2); }
      if (!hint) { c.fillStyle = 'rgba(255,240,140,0.8)'; c.fillRect(e[0] - 2, e[1], 1, 1); c.fillRect(e[0] + 1, e[1] - 2, 1, 1); }
    }
    smPost(c, cv.width, cv.height);
  };
  let raf = 0;
  const play = dly => {
    cancelAnimationFrame(raf); frame(-1);
    const t0 = performance.now() + (dly || 0) * 1000;
    let last = 0;
    const step = now => {
      if (!cv.isConnected) return;
      const tt = (now - t0) / 1000 * spd;
      if (tt >= T_END + 0.1) { frame(T_END + 1); return; }
      if (now - last >= 30) { last = now; frame(tt); }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  };
  cv._play = play; cv._frame = frame;
  Promise.all(D.items.map(it => smSprite(it.key, it.mk))).then(list => {
    sprites = list;
    if (animate) play(delay); else frame(T_END + 1);
  });
  return cv;
}

// Пока открыто меню, экран загрузки непрозрачен и закрывает карту целиком: рисовать её под ним — лишняя
// работа каждый кадр (на телефоне заметная). При закрытии флаг снимается сразу, и карта видна уже во время растворения.
{
  const _render = render, _mini = drawMinimap, _miniBase = updateMinimapBase;
  render = function () { if (StartMenu.open) return; _render(); };
  drawMinimap = function () { if (StartMenu.open) return; _mini(); };
  updateMinimapBase = function () { if (StartMenu.open) { StartMenu.miniStale = true; return; } StartMenu.miniStale = false; _miniBase(); };
}

// спрайты листьев и плодов готовим заранее, в простое: к первому нажатию рост стартует без паузы
function smWarm() {
  const jobs = [];
  for (const kind of VINE_KINDS) for (let sd = 1; sd <= 4; sd++) jobs.push([kind, sd]);
  const next = () => {
    const j = jobs.shift(); if (!j) return;
    for (const it of vineData(180, 44, j[0], j[1] * 53).items) smSprite(it.key, it.mk);
    (window.requestIdleCallback || (f => setTimeout(f, 80)))(next);
  };
  next();
}
if (!smPublicTitle) {
  const _sg = startGame;
  startGame = function () { _sg(); setTimeout(smWarm, 1500); };
}
