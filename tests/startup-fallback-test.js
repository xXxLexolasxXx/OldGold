'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

function load(file, globals) {
  const context = vm.createContext(globals);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), context, { filename: file });
  return context;
}

test('only a mounted legacy title requests its animation, and all pages retain the shared canvas helpers', () => {
  for (const [scene, canvas, expected] of [['fantasy', true, 0], ['fantasy', false, 0], ['legacy', true, 1], ['legacy', false, 0]]) {
    const scripts = [];
    const document = {
      currentScript: {src: 'https://example.test/OldGold/js/loading.js'},
      getElementById: id => id === 'loading' ? {dataset: {scene}} : canvas,
      createElement: () => ({}),
      head: {appendChild: script => scripts.push(script.src)},
    };
    const context = load('js/loading.js', {document, URL});
    assert.equal(typeof context.blurDraw, 'function');
    assert.equal(scripts.length, expected);
    if (expected) assert.equal(scripts[0], 'https://example.test/OldGold/js/legacy-loading-scene.js');
  }
});

test('dwarf starting projections preserve the DMB1 native tiles and regenerate deterministically', () => {
  const file = path.join(__dirname, '../assets/fantasy/dwarf-mask-bank-v1.bin.gz');
  const compressed = fs.readFileSync(file);
  const bytes = require('node:zlib').gunzipSync(compressed);
  assert.equal(bytes.toString('ascii', 0, 4), 'DMB1');
  const offset = 8 + bytes.readUInt32LE(4);
  const manifest = JSON.parse(bytes.toString('utf8', 8, offset));
  const tileSize = manifest.w * manifest.h * 4;
  assert.equal(bytes.length - offset, manifest.count * tileSize);
  const fingerprints = new Set();
  for (const [key, index] of manifest.entries) {
    let hash = 0x811c9dc5;
    for (const pixel of bytes.subarray(offset + index * tileSize, offset + (index + 1) * tileSize))
      hash = Math.imul(hash ^ pixel, 16777619) >>> 0;
    fingerprints.add(key.split('|')[0] + '|' + hash);
  }
  const directions = Object.keys(manifest.assets).flatMap(atlas => ['S', 'E', 'N'].map(view => atlas + '|' + view));
  assert.deepEqual(manifest.starts.map(s => s.key).sort(), directions.sort());
  for (const entry of manifest.starts) {
    assert.ok(fingerprints.has(entry.key.split('|')[0] + '|' + entry.pixelHash), entry.key);
  }
  const extend = require('../tools/art/bake-dwarf-world-starts.cjs');
  assert.deepEqual(extend(compressed, manifest.starts.slice().reverse()), compressed);
});

function testMenu() {
  const actions = [];
  let keydown, panel = 'main';
  const menu = {
    dataset: {},
    insertAdjacentHTML() {},
    addEventListener() {},
    querySelector(selector) {
      if (selector === '[data-sm="connect"]') return { click: () => actions.push('connect') };
      return selector === '[data-panel="main"]:not(.hidden)' && panel === 'main' ? {} : null;
    },
  };
  const context = load('js/startmenu.js', {
    window: { addEventListener: (type, handler) => { if (type === 'keydown') keydown = handler; } },
    document: { getElementById: id => id === 'start-menu' ? menu : null, querySelector: () => null, addEventListener() {} },
    BIOME_ORDER: [], MAP_SIZE_ORDER: [], DIFF_ORDER: [],
    buildingIconURL() {}, startGame() {}, render() {}, drawMinimap() {}, updateMinimapBase() {},
    recordAction: action => actions.push(action),
  });
  vm.runInContext("StartMenu.open = true; smBestSave = () => ({}); smAction = recordAction; initStartMenu();", context);
  const enter = (target, extra = {}) => keydown({ key: 'Enter', target, ...extra });
  const body = { tagName: 'BODY', closest: () => null };
  const button = { tagName: 'BUTTON', closest: selector => selector.startsWith('button') ? button : null };
  const input = {
    tagName: 'INPUT',
    closest: selector => selector.startsWith('input') || (selector.startsWith('[data-panel="mp"]') && panel === 'mp') ? input : null,
  };
  enter(button);
  enter(body, { defaultPrevented: true });
  assert.deepEqual(actions, [], 'Focused buttons handle Enter through their native click');
  enter(body);
  vm.runInContext('smBestSave = () => null', context);
  enter(body);
  panel = 'mp';
  enter(input);
  panel = 'help';
  enter(body);
  assert.deepEqual(actions, ['continue', 'new', 'connect']);
}

function musicDefaults({ mode, coarse = true, fullscreenElement = null, saved = {} }) {
  const context = load('js/sound/music.js', {
    window: { matchMedia: true, addEventListener() {} },
    document: { fullscreenElement, addEventListener() {} },
    matchMedia: query => ({ matches: query === '(pointer: coarse)' ? coarse : query === `(display-mode: ${mode})` }),
    location: { hostname: 'oldgold.example', search: '' },
    localStorage: { getItem: key => saved[key] ?? null },
    URLSearchParams,
  });
  return [vm.runInContext('Music.on', context), vm.runInContext('Music.menuOn', context)];
}

test('Start menu Enter respects focused controls and the active panel', testMenu);
test('Touch PWA defaults to silent and respects saved music preferences', () => {
  for (const mode of ['fullscreen', 'standalone']) assert.deepEqual(musicDefaults({ mode }), [false, false]);
  assert.deepEqual(musicDefaults({ mode: 'fullscreen', coarse: false }), [true, true]);
  assert.deepEqual(musicDefaults({ mode: 'fullscreen', fullscreenElement: {} }), [true, true]);
  assert.deepEqual(musicDefaults({ mode: 'browser' }), [true, true]);
  assert.deepEqual(musicDefaults({ mode: 'fullscreen', saved: { 'feod.music': '1', 'feod.menuMusic': '0' } }), [true, false]);
});

const origin = 'https://oldgold.example';
function fetchThroughWorker({ status, entries = {}, pathname = '/index.html', mode = 'navigate', method = 'GET', cacheUnavailable = false, headers }) {
  const writes = [], reads = [];
  let fetchHandler, result;
  load('sw.js', {
    self: { addEventListener: (type, handler) => { if (type === 'fetch') fetchHandler = handler; } },
    location: { origin }, URL, Response, AbortController, setTimeout, clearTimeout,
    fetch: async () => {
      if (status === undefined) throw new TypeError('Offline');
      return new Response('network', { status, headers });
    },
    caches: { open: async () => cacheUnavailable ? Promise.reject(new Error('storage unavailable')) : ({
      put: async (request, response) => writes.push(response.status),
      match: async request => {
        const key = typeof request === 'string' ? request : new URL(request.url).pathname;
        reads.push(key);
        return entries[key];
      },
    }) },
  });
  fetchHandler({
    request: { url: origin + pathname, method, mode },
    waitUntil() {},
    respondWith: response => { result = response; },
  });
  return { result, writes, reads };
}

test('Service worker recovers cached content on 503 and failed fetch', async () => {
  const cached = new Response('cached');
  for (const status of [503, undefined]) {
    const warm = fetchThroughWorker({ status, entries: { '/index.html': cached } });
    assert.equal(await warm.result, cached);
    assert.deepEqual(warm.writes, []);
  }
  const navigation = fetchThroughWorker({ status: 503, pathname: '/subpage', entries: { 'index.html': cached } });
  assert.equal(await navigation.result, cached);
  const cold = fetchThroughWorker({ status: 503, pathname: '/js/test.js', mode: 'same-origin', entries: { 'index.html': cached } });
  assert.equal((await cold.result).status, 503);
  assert.deepEqual(cold.reads, ['/js/test.js']);
  const offline = fetchThroughWorker({ pathname: '/js/test.js', mode: 'same-origin' });
  assert.equal((await offline.result).type, 'error');
});

test('Service worker keeps network success, client errors and co-op requests on their normal paths', async () => {
  const entries = { '/index.html': new Response('cached') };
  for (const status of [200, 404]) {
    const { result, writes, reads } = fetchThroughWorker({ status, entries });
    assert.equal((await result).status, status);
    assert.deepEqual(writes, status === 200 ? [200] : []);
    assert.deepEqual(reads, []);
  }
  for (const pathname of ['/e', '/coop-info', '/coop', '/stats', '/runs/board']) assert.equal(fetchThroughWorker({ pathname }).result, undefined);
  assert.equal(fetchThroughWorker({ method: 'POST' }).result, undefined);
});

test('network startup survives unavailable cache storage and respects no-store', async () => {
  const online = fetchThroughWorker({status: 200, cacheUnavailable: true});
  assert.equal(await (await online.result).text(), 'network');
  const privateData = fetchThroughWorker({status: 200, headers: {'cache-control':'no-store'}});
  assert.equal(await (await privateData.result).text(), 'network');
  assert.deepEqual(privateData.writes, []);
});

test('install includes all local entry scripts and activates only after the shell succeeds', async () => {
  const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
  for (const missing of [null, 'js/main.js']) {
    const manifest = 'assets/fantasy/grave-undead/rows.json';
    const rows = JSON.parse(fs.readFileSync(path.join(__dirname,'..',manifest),'utf8'));
    let install, pending, activated = false;
    const core = new Set(), extras = new Set();
    const cache = {
      addAll: async requests => {
        for (const r of requests) core.add(r.url);
        if (core.has(missing)) throw Error('missing script');
      },
      put: async key => core.add(key),
      add: async r => extras.add(r.url),
    };
    load('sw.js', {
      self: { addEventListener(type, cb) { if (type === 'install') install = cb; }, skipWaiting() { activated = true; } },
      caches: {open: async () => cache},
      fetch: async url => new Response(url === 'index.html' ? html :
        url === manifest ? JSON.stringify([...rows, '../other', 'skel0-E-../../invalid']) : '[]'),
      Request: class { constructor(url) { this.url = url; } },
    });
    install({waitUntil(p) { pending = p; }});
    if (missing) await assert.rejects(pending);
    else await pending;
    assert.equal(activated, !missing);
    assert.ok(core.has('assets/fantasy/roster-v4/frog-troll-artwork.js'));
    if (!missing) {
      assert.ok(core.has('index.html') && core.has('./'));
      assert.ok(extras.has(manifest));
      const trollIdle='assets/fantasy/bog-troll-combat/idle.webp';
      assert.ok(extras.has(trollIdle));
      assert.ok(fs.statSync(path.join(__dirname,'..',trollIdle)).size>0);
      for (const key of rows) assert.ok(extras.has('assets/fantasy/grave-undead/'+key+'.png'),key);
      assert.ok(![...extras].some(url=>url.includes('../')));
      for (const name of ['jelly-beach','coast','kraken','serpent']) {
        const url='assets/fantasy-waterlife/'+name+'.png';
        assert.ok(extras.has(url),url);
        assert.ok(fs.statSync(path.join(__dirname,'..',url)).size>0,url);
      }
      assert.ok(extras.has('assets/fantasy/roster-v4/native-keys/goblin-v10.png'));
      assert.ok(extras.has('assets/fantasy/dwarf-mask-bank-v1.bin.gz'));
      assert.ok(extras.has('assets/fantasy/forest-neutrals-v4/fairy-motion-v1.webp'));
      assert.ok(core.has('js/startmenu-bootstrap.js'));
      assert.ok(!core.has('js/legacy-loading-scene.js') && !extras.has('js/legacy-loading-scene.js'));
      for (const file of [
        'grave-undead/first-poses.png', 'haunt-layers-v1.bin.gz', 'forest-neutrals-v4/pixie-idle-v1.bin.gz',
        ...['normal','focus','off'].flatMap(state => ['left','right'].map(side => 'pim-button-'+state+'-'+side+'.png')),
      ]) {
        assert.ok(extras.has('assets/fantasy/'+file), file);
        assert.ok(fs.statSync(path.join(__dirname, '../assets/fantasy', file)).size > 0, file);
      }
    }
  }
});
