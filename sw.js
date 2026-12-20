'use strict';
// Офлайн-кэш OldGold. Сеть в приоритете (чтобы не залипали старые js после обновления), при обрыве — кэш.
// Предзагрузка: index.html + все его скрипты/стили + шрифты + иконки. Кооп (/coop, /e, ws) и чужие домены не кэшируются.
const CACHE = 'oldgold-0.12.41';
const EXTRA = ['assets/ui/parchment-toast.png', 'assets/fantasy/spore-native-frames-v1.png', 'assets/fantasy/serf-duck-ink-v1.bin.gz', 'assets/fantasy-waterlife/jelly-beach.png', 'assets/fantasy-smallfauna/rain-frog.png', 'favicon.svg', 'manifest.webmanifest', 'privacy.html', 'fonts/Kurale-Regular.ttf', 'fonts/RuslanDisplay-Regular.ttf',
  'fonts/PTSerif-Regular.ttf', 'fonts/PTSerif-Bold.ttf', 'assets/fantasy/ui-rough-wood-v3.png',
  'assets/fantasy/dragon-20-adult.png', 'assets/fantasy/dragon-20-young.png',
  ...['house','well','tradepost','infirmary','pier','fisherhut','library','herohall','watchtower','armory',
    'bakery','bonfire-flames','bonfire-hearth','brewery','butchery','crystalmine','farm','gnome-child','gnome-walk',
    'gnome-woman-walk','goatpen','goldmine','graveyard','guild_archer','guild_mage','guild_rogue','guild_warrior',
    'hopfarm','inn','ironmine','magicworkshop','metallurgist','mill','quarry','sawmill','school','smeltery',
    'squadtavern','stable','storehouse','swine','tannery','weaponsmith','woodcutter'].map(kind => 'assets/fantasy/' + kind + '-v1.png'),
  ...['court-bodies-v4-pixel','court-arms-v4-pixel','haunt-bodies-v3','haunt-busts-v2','pixie-treehouse','wolf-atlas',
    ...['S','E','NE','N'].map(view => 'court-bodies-v5-' + view),
    ...['SE','E','NE','N'].map(view => 'haunt-bodies-v4-' + view),
    ...['pixie-rig-source-v2','fairy-rig-source-v2','leshy-pixel','leprechaun-pixel','enderman-pixel','gargoyles-pixel']
      .map(name => 'forest-neutrals-v4/' + name)].map(name => 'assets/fantasy/' + name + '.png'),
  ...['newt','snail','moth'].flatMap(kind=>['webp','json'].map(ext=>'assets/approved-marsh/'+kind+'-directions.'+ext)),
  'icons/icon-192.png', 'icons/icon-512.png', 'assets/fantasy/frog-village-v2.png',
  'assets/fantasy/goblin-family-frame-bank.json',
  'assets/fantasy/goblin-family-goblin.png', 'assets/fantasy/goblin-family-goblinB.png', 'assets/fantasy/goblin-family-goblinKing.png',
  'assets/fantasy/roster-v4/artwork-index.json', 'assets/fantasy/roster-v4/phase-plan.json',
  ...['goblin', 'goblinB', 'goblinKing', 'shnyrKing'].map(kind => 'assets/fantasy/roster-v4/native-keys/' + kind + '-v10.png'),
  ...[4, 6, 8].flatMap(size => ['0', '1', 'd'].map(state => 'assets/fantasy/goblin-camps-v9/goblin-camp-' + size + '-' + state + '.png')),
  'assets/fantasy/school-inn-bank.json', 'assets/fantasy/school-inn-bank.png', 'assets/fantasy/fairy-ring.png', 'assets/fantasy/leshy-stump.png',
  'assets/fantasy/lunar-street-props.png',
  'assets/fantasy/leshy-elf-review/art-runtime.js', 'assets/fantasy/leshy-elf-review/gargoyle-atlas.png',
  'assets/fantasy/leshy-elf-review/mound-atlas.png', 'assets/fantasy/leshy-elf-review/prince-atlas.png',
  'assets/fantasy/menu-concept-wide.webp', 'assets/fantasy/menu-concept-wide-dance.webp',
  'assets/fantasy/menu-concept-wide-plate.webp',
  'assets/fantasy/menu-concept-tall.webp', 'assets/fantasy/menu-concept-tall-dance.webp',
  'assets/fantasy/menu-concept-tall-plate.webp',
  'assets/fantasy/menu-concept-fallback.jpg',
  'assets/fantasy/frogfolk-redraw/atlas.png', 'assets/fantasy/frogfolk-redraw/frames.json',
  ...['gbuilder','gfarmer','gsmelter','gstonemason','gwoodcutter'].map(role=>'assets/fantasy/fallen-echoes/'+role+'.png'),
  'js/gnomtaurs/camp-atlas.png', 'js/gnomtaurs/spear-atlas.png', 'js/gnomtaurs/archer-atlas.png',
  'assets/fantasy/forest-troll-combat/forest-troll.png', 'assets/fantasy/forest-troll-combat/frames.json',
  'assets/fantasy/magicbeasts/salamander-frames.png',
  'assets/fantasy-birds/gold-goose-runtime-v1.png',
  ...['heron-fly','heron-idle','heron-strike','stork-basket','stork-chick','stork-fly','stork-idle','stork-nest'].map(name=>'assets/fantasy-birds/'+name+'.png'),
  ...['field-birds.json','gull-field.png','corm-field.png','raven-field.png'].map(name=>'assets/fantasy-birds/'+name),
  'assets/fantasy/bog-troll-combat/idle.webp',
  'assets/fantasy/bog-troll-combat/atlas.png', 'assets/fantasy/bog-troll-combat/frames.json',
  'js/elemental-land-art/land-parts.json', 'js/elemental-land-art/land-parts.png',
  'js/elemental-land-art/arm-parts.png',
  'js/elemental-rock-art/rock-parts.json', 'js/elemental-rock-art/rock-parts.png',
  'assets/fantasy/forest-neutrals-v4/brownie-peek-v1.png', 'assets/fantasy/forest-neutrals-v4/fairy-motion-v1.webp',
  'assets/fantasy/forest-neutrals-v4/pixie-idle-v1.bin.gz',
  'assets/fantasy/haunt-layers-v1.bin.gz',
  'assets/fantasy/grave-undead/first-poses.png',
  ...['coast','kraken','serpent'].map(name=>'assets/fantasy-waterlife/'+name+'.png'),
  ...['normal','focus','off'].flatMap(state => ['left','right'].map(side =>
    'assets/fantasy/pim-button-' + state + '-' + side + '.png')),
  'assets/fantasy/golem-first-idle.png', 'assets/fantasy/dwarf-mask-bank-v1.bin.gz', 'js/fantasy-pixel-read-worker.js',
  ...['S','SE','E','NE','N'].map(view=>'assets/fantasy/boar-guard/boar-guard-'+view+'-i0-2x.png'),
  ...['0','1','d'].map(phase=>'assets/fantasy/boar-guard/boar-bed-v7-'+phase+'-transparent-2x.png')];

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    const shell = await fetch('index.html', { cache: 'reload' });
    if (!shell.ok) throw new Error('index.html: ' + shell.status);
    const html = await shell.clone().text();
    const required = new Set();
    for (const match of html.matchAll(/<(?:script|link)\b[^>]*?\s(?:src|href)="((?:js|css|assets|icons|fonts)\/[^"]+)"/gi)) {
      required.add(match[1]);
    }
    // Keep the installed version active if the replacement cannot start offline.
    await c.addAll([...required].map(url => new Request(url, { cache: 'reload' })));
    await Promise.all([c.put('index.html', shell.clone()), c.put('./', shell)]);
    const urls = new Set(EXTRA.filter(url => !required.has(url)));
    const graveManifest='assets/fantasy/grave-undead/rows.json';
    urls.add(graveManifest);
    try {
      const response=await fetch(graveManifest, {cache:'reload'});
      if(response.ok)for(const key of await response.json()){
        if(/^(skel[0-3]-(?:S|SE|E|NE|N)-[a-z]+|reaper-R2-h[0-3]-T[12]-(?:[a-z]+|atk2))$/.test(key))urls.add('assets/fantasy/grave-undead/'+key+'.png');
      }
    } catch {}
    // Bound concurrent art downloads on phones. Revalidate images already fetched by the first page.
    const remaining = urls.values();
    async function cacheArt() {
      for (const url of remaining) {
        try { await c.add(new Request(url, { cache: 'no-cache' })); } catch (e) { /* optional artwork */ }
      }
    }
    await Promise.all(Array.from({ length: 4 }, cacheArt));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('oldgold-') && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin) return;
  if (/\/(e|coop-info|coop|stats|runs\/board)$/.test(u.pathname)) return;
  e.respondWith((async () => {
    const cache = caches.open(CACHE).catch(() => null);
    const ac = new AbortController(), t = setTimeout(() => ac.abort(), 6000);
    let res;
    try {
      res = await fetch(r, { signal: ac.signal });
    } catch (err) {
      // При недоступной сети ищем тот же ресурс или оболочку игры.
    } finally {
      clearTimeout(t);
    }
    const c = await cache;
    if (c && res?.ok && !/\bno-store\b/i.test(res.headers.get('cache-control') || '')) {
      const write = c.put(r, res.clone()).catch(() => {});
      e.waitUntil(write);
    }
    if (res && res.status < 500) return res;
    const cached = await c?.match(r, { ignoreSearch: true }).catch(() => undefined);
    const shell = !cached && r.mode === 'navigate' ? await c?.match('index.html').catch(() => undefined) : undefined;
    return cached || shell || res || Response.error();
  })());
});
