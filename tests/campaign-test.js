'use strict';
// Кампания (js/campaign.js, КАМПАНИЯ.md): акт 1 «Праздник Первого Камня» проходится ботом от заставки до итога.
// Бот делает то, что сделал бы игрок: ведёт героя в зоны целей, ставит стройплощадку башни у штрека, помогает
// добить гоблинов (задержавшихся дольше 25 с), остальное — сама игра (пивоварня, пекарня, строители, башни, ночь).
// Проверяется: шаги идут по порядку, взрыв и крен горы, сохранение посреди акта → загрузка → тот же шаг,
// итог «победа», прогресс и наследие в localStorage, акт 2 открыт; поражение при гибели жителей.
// Строки «✗ …» — провалы, «⚠ …» — замечания (формат tests/run.js).
const { createHost } = require('../server/simhost');

const fails = [], warns = [];
const fail = m => { fails.push(m); console.log('✗ ' + m); };
const warn = m => { warns.push(m); console.log('⚠ ' + m); };

function host(seed) {
  const errors = [];
  const h = createHost(m => errors.push(m));
  h.ctx.__seed = seed;
  h.run('Math.random = (() => { let s = __seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; })()');
  return { h, errors };
}

// Сохраниться можно и между выбором и «Дальше», и посреди нападения.
// Прогоны изолированы от бота, который сам убирает противников через 25 с.
{
  const { h, errors } = host(1912);
  const probe = (title, body, expected) => {
    const result = JSON.parse(h.run('JSON.stringify((() => { ' + body + ' })())'));
    if (JSON.stringify(result) !== JSON.stringify(expected)) fail(title + ' — ' + JSON.stringify(result) + ', ожидалось ' + JSON.stringify(expected));
    else console.log('Проверка: ' + title + ' — ' + JSON.stringify(result));
  };
  h.run(`
    function reloadCamp(old = false) {
      if (!saveGame('camp')) throw Error('Кампания не сохранилась');
      if (old) {
        const s = JSON.parse(localStorage.getItem(SAVE_KEY + 'camp'));
        for (const k of ['kremIds', 'zb', 'foes', 'got', 'waitT']) delete s.camp.flags[k];
        localStorage.setItem(SAVE_KEY + 'camp', JSON.stringify(s));
      }
      if (!loadGame('camp')) throw Error('Кампания не загрузилась');
    }
    function findStep(pred) {
      const i = campAct().steps.findIndex(pred);
      if (i < 0) throw Error('Шаг не найден');
      campEnter(Game.camp, i);
    }
  `);
  probe('Кремнёвка до первой стройки, старый сейв', `
    campStart(3); findStep(s => s.objs && s.objs[0].id === 'house');
    const ids = () => Game.buildings.filter(b => b.foreign).map(b => b.id).join(',');
    const before = ids();
    reloadCamp(true); step(.05);
    const houses = Game.buildings.filter(b => b.foreign);
    return [houses.length, ids() === before, Game.camp.flags.resp, Game.camp.objs[0].cur,
      houses.every(b => b.paused && (!b.def.worker || b.worker && b.worker.foreign && b.worker.home === b))];
  `, [12, true, 0, 0, true]);
  probe('Снос дома и своя постройка на том же месте', `
    campStart(3);
    const b = Game.buildings.find(b => b.foreign && b.type === 'house');
    removeBuilding(b);
    const ours = placeBuilding('house', b.x, b.y, true, 0);
    ours.paused = true;
    const out = [];
    for (let i = 0; i < 2; i++) {
      reloadCamp(); step(.05);
      out.push([Game.camp.flags.kremN, Game.camp.flags.resp, camp3Built('house'), !!Game.buildings.find(x => x.id === ours.id).foreign]);
    }
    return out;
  `, [[11,-2,1,false],[11,-2,1,false]]);
  probe('Старое сохранение, своя постройка на месте последней чужой', `
    const out = [];
    for (const all of [false, true]) {
      campStart(3);
      const homes = Game.buildings.filter(b => b.foreign);
      const last = homes.pop();
      if (all) for (const b of homes) removeBuilding(b);
      removeBuilding(last);
      const ours = placeBuilding(last.type, last.x, last.y, true, 0);
      ours.paused = true;
      step(.05);
      reloadCamp(true); step(.05); reloadCamp(); step(.05);
      const own = Game.buildings.find(b => b.id === ours.id);
      out.push([Game.camp.flags.kremN, !!own.foreign, own.paused, camp3Built(own.type)]);
    }
    return out;
  `, [[11,false,true,1],[0,false,true,1]]);
  probe('Плата за гребень один раз, даже при повторном входе в итог выбора', `
    campStart(3); findStep(s => s.id === 'comb');
    const gold = campStock('gold');
    campChoose(Game.camp, 1);
    const out = [];
    for (let i = 0; i < 2; i++) {
      reloadCamp(i === 0);
      const C = Game.camp;
      campEnter(C, C.i); campChoose(C, 1);
      out.push([C.st.pick, C.flags.resp, gold - campStock('gold')]);
    }
    step(.05);
    return [out, Game.camp.flags.choices.comb, campStepNow(Game.camp).k];
  `, [[[1,1,5],[1,1,5]],1,'wait']);
  probe('Жабьен, хлеб и переход в четвёртый акт', `
    campStart(3); Game.camp.flags.zbMet = 1; findStep(s => s.id === 'zhab');
    const bread = campStock('bread');
    campChoose(Game.camp, 0); reloadCamp(true); step(.05);
    const out = [Game.camp.flags.choices.zhab, bread - campStock('bread'), !!Game.camp.zb];
    campFinish(Game.camp, 'win', ''); campStart(4);
    if (Game.camp.zb) Object.assign(Game.camp.zb, { x: 112.25, y: 32.5, cd: .7 });
    reloadCamp(); reloadCamp();
    const z = Game.camp.zb;
    return out.concat([z && z.x, z && z.y, z && z.cd]);
  `, [0,2,true,112.25,32.5,.7]);
  probe('Отказ Жабьену сохраняется', `
    campStart(3); Game.camp.flags.zbMet = 1; findStep(s => s.id === 'zhab');
    campChoose(Game.camp, 2); reloadCamp(); step(.05);
    return [Game.camp.flags.choices.zhab, !!Game.camp.zb, campStepNow(Game.camp).k];
  `, [2,false,'wait']);
  probe('Кремень не проигрывает при выходе из дуэли', `
    campStart(3); Game.camp.flags.duel = 1; findStep(s => s.label === 'Дуэль');
    const N = campFoes('duel')[0]; N.hp = 73; N.tg = campHero().id;
    reloadCamp();
    const D = campFoes('duel')[0], same = D && D.hp === 73 && D.tg === campHero().id;
    step(.05);
    return [!!same, !!Game.camp.flags.duelWon, Game.camp.flags.resp, campFoes('duel').length];
  `, [true,false,0,1]);
  probe('Набег, возвращение посреди боя и после победы', `
    campStart(3);
    const raid = campAct().steps.findIndex(s => s.label === 'Набег на Кремнёвку');
    campEnter(Game.camp, raid - 1); campEnter(Game.camp, raid + 1);
    const [a,b,c] = campFoes('kraid');
    a.st = 'die'; b.hp = 9; c.hp = 16;
    const team = () => campFoes('kraid').map(n => [n.id, n.k, n.x, n.y, n.hp, n.t, n.st, n.hunt]).sort((a,b) => a[0]-b[0]);
    const before = JSON.stringify(team());
    reloadCamp(); reloadCamp();
    const same = JSON.stringify(team()) === before;
    step(.05);
    const out = [same, campFoes('kraid').length, Game.camp.flags.resp];
    for (const n of campFoes('kraid')) n.st = 'die';
    reloadCamp(); step(.05); reloadCamp(); step(.05);
    return out.concat([campFoes('kraid').length, Game.camp.flags.resp]);
  `, [true,6,0,0,2]);
  probe('Номера бойцов после повторной загрузки и нового нападения', `
    campStart(1); camp1Wave(Game.camp, 4, true, 1);
    const ids = () => campFoes('w').map(n => n.id);
    const original = JSON.stringify(ids());
    reloadCamp(); reloadCamp();
    const same = JSON.stringify(ids()) === original;
    camp1Wave(Game.camp, 2, false);
    const all = ids();
    return [same, all.length, new Set(all).size, all.every(id => id < Game.nextId && !Game.unitMap.has(id))];
  `, [true,7,7,true]);
  probe('Удар на границе контакта не теряется и не проходит дважды', `
    campStart(1); camp1Wave(Game.camp, 1, false);
    const N = campFoes('w')[0], H = campHero();
    Object.assign(N, {st:'atk',x:H.x+1.1,y:H.y,tg:H.id,hit:0,atkT:.21,cdA:1.75});
    let hits = 0;
    const advance = () => {
      reloadCamp();
      const n = campFoes('w')[0];
      foeAttackCycle(n, foeUnit(n.tg), .05, () => { hits++; });
      return [hits, n.hit, n.cdA];
    };
    return [advance(), advance()];
  `, [[1,1,1.75],[1,1,1.75]]);
  probe('Сдвиг цели при исключении неизвестной профессии', `
    campStart(1); camp1Wave(Game.camp, 2, false);
    const [a,b] = campFoes('w');
    a.tg = campHero().id; b.tg = Game.units.find(u => !u.hero && !u.dead).id;
    const s = JSON.parse(JSON.stringify(serializeGame()));
    s.units.unshift({type: 'unknown', x: 24, y: 30});
    s.camp.flags.foes[0].target++; s.camp.flags.foes[1].target = 0;
    if (loadSaveText(JSON.stringify(s))) throw Error('Ошибка загрузки');
    const [x,y] = campFoes('w');
    return [x.tg === campHero().id, !y.tg];
  `, [true,true]);
  probe('Отсутствующая цель и обработка повторного id', `
    campStart(1); camp1Wave(Game.camp, 2, false);
    const s = JSON.parse(JSON.stringify(serializeGame()));
    const [a,b] = s.camp.flags.foes;
    a.target = s.units.length + 1; b.id = a.id;
    if (loadSaveText(JSON.stringify(s))) throw Error('Ошибка загрузки');
    const [x,y] = campFoes('w');
    return [!x.tg, x.id !== y.id, x.id < Game.nextId && y.id < Game.nextId];
  `, [true,true,true]);
  probe('Глыбы перед спасением Васьки, раненые и побеждённые', `
    campStart(2); reloadCamp(true);
    const out = [campFoes('rock').length];
    if (campFoes('rock').length === 3) {
      const [a,b,c] = campFoes('rock'); a.hp = 11; b.hp = 17; c.st = 'die';
      reloadCamp(); reloadCamp();
      out.push(campFoes('rock').map(n => [n.hp, n.hold]));
      for (const n of campFoes('rock')) n.st = 'die';
      reloadCamp(); out.push(campFoes('rock').length);
    }
    return out;
  `, [3,[[11,1],[17,1]],0]);
  probe('Дорога разведана, герой уже ушёл', `
    campStart(4); findStep(s => s.objs && s.objs.some(o => o.id === 'scout'));
    const H = campHero();
    [H.x,H.y] = CAMP4.scouts[0]; H.inside = null; campTick(.05);
    [H.x,H.y] = CAMP4.start;
    reloadCamp(); step(.05);
    return Game.camp.objs.map(o => o.cur);
  `, [0,1]);
  probe('Три находки, одна награда за лагерь', `
    campStart(4);
    const gold = campStock('gold'), out = [];
    for (const [j, s] of campAct().steps.entries()) if (s.k === 'say' && s.fx) {
      campEnter(Game.camp, j);
      reloadCamp(true); step(.05); reloadCamp(); step(.05);
      out.push([Game.camp.flags.found, campStock('gold') - gold]);
    }
    return out;
  `, [[1,0],[2,10],[3,10]]);
  probe('На 39-й секунде праздника осталась одна секунда до нападения', `
    campStart(1); Game.time = NIGHT_START + 2;
    const wait = campAct().steps.findIndex(s => s.k === 'wait' && s.sec === 40);
    campEnter(Game.camp, wait - 1); Game.camp.st.done = true;
    const advance = n => { for (let i=0; i<n; i++) { Game.time += .05; campTick(.05); } };
    advance(781);
    const elapsed = Game.camp.st.t;
    const arrival = () => {
      let n = 0;
      while (Game.camp.i === wait && n < 23) { advance(1); n++; }
      return [n, Game.camp.label, campFoes('w').length];
    };
    const saved = JSON.stringify(serializeGame());
    const reference = arrival();
    if (loadSaveText(saved)) throw Error('Ошибка загрузки праздника');
    reloadCamp(); reloadCamp(); campTick(0);
    const same = elapsed === Game.camp.st.t, result = arrival();
    reloadCamp(); advance(1);
    const count = campFoes('w').length;
    if (loadSaveText(saved)) throw Error('Ошибка загрузки праздника');
    reloadCamp(true); advance(1);
    return [same, reference[0] <= 21, reference[0] === result[0], result.slice(1), count, Game.camp.st.t];
  `, [true,true,true,['Нападение',4],4,.05]);
  if (errors.length) fail('Возврат в кампанию, ошибки в логе: ' + errors.slice(0, 3).join(' | '));
  if (process.argv.includes('--resume')) process.exit(fails.length ? 1 : 0);
}

const BOT = `(function () {
  const C = Game.camp; if (!C || C.over) return;
  const hero = campHero();
  // герой — в зону невыполненной цели (как клик игрока по карте: идёт сам, если путь есть; застрял — переносим)
  const z = C.objs && C.objs.find(o => o.z && o.cur < o.need);
  if (hero && z) {
    Game.__botZ = Game.__botZ || { key: '', t: 0 };
    const key = z.z.join(',');
    if (Game.__botZ.key !== key) { Game.__botZ = { key, t: Game.time }; const c = resolveCmd([z.z[0], z.z[1]]); if (c) issueCmd(hero, c); }
    if (Game.time - Game.__botZ.t > 40) { hero.x = z.z[0] + 0.5; hero.y = z.z[1] + 0.5; hero.path = null; }
  }
  // башня у штрека: стройплощадка (строители достроят сами)
  const tw = C.objs && C.objs.find(o => o.t.includes('башню') && o.cur < o.need);
  if (tw && !Game.__botTower) {
    for (let r = 4; r < 12 && !Game.__botTower; r++) for (let a = 0; a < 16 && !Game.__botTower; a++) {
      const x = Math.round(CAMP1.mine[0] + Math.cos(a * 0.39) * r), y = Math.round(CAMP1.mine[1] + 6 + Math.abs(Math.sin(a * 0.39)) * r * 0.6);
      if (inb(x, y) && !checkPlacement('watchtower', x, y, 0)) { Game.__botTower = placeBuilding('watchtower', x, y, false, 0); }
    }
  }
  // завал у школы (акт 2): игрок разбивает валуны героем — бот убирает по валуну раз в 4 с
  const rb = C.objs && C.objs.find(o => o.t.includes('завал') && o.cur < o.need);
  if (rb && C.flags.school && Game.time - (Game.__botRb || 0) > 4) {
    Game.__botRb = Game.time;
    const [sx, sy] = C.flags.school;
    for (let y = sy - 5; y <= sy + 5; y++) for (let x = sx - 5; x <= sx + 5; x++) { const o = inb(x, y) && World.obj[idx(x, y)]; if (o && o.t === 'stone' && Math.hypot(x - sx, y - sy) <= 4.5) { World.obj[idx(x, y)] = null; y = 1e9; break; } }
  }
  // стройка по сценарию (акт 3): площадка нужного здания у лагеря, дорогу к складу бот кладёт сразу
  const BT = { 'Поставить дома': 'house', 'Дом лесоруба': 'woodcutter', 'Ферма': 'farm', 'Пекарня': 'bakery', 'Свой колодец': 'well' };
  for (const o of (C.act === 3 && C.objs) || []) {
    const t = BT[o.t];
    if (!t || o.cur >= o.need) continue;
    const have = Game.buildings.filter(b => b.type === t && !b.removed && !b.foreign).length;
    if (have >= o.need) continue;
    const k = Game.__botK = (Game.__botK || 0) + 1;
    camp1Place(t, CAMP3.start[0] + Math.round(Math.cos(k) * 8), CAMP3.start[1] + Math.round(Math.sin(k) * 7), camp1Net(), false);
  }
  // гоблины: дерущихся дольше 25 с бот «добивает» героем (иначе прогон слишком зависит от случайных стычек)
  for (const N of Game.raiders) {
    if (N.st === 'die' || N.st === 'vanish' || !N.ctag) continue;
    N.__seen = N.__seen || Game.time;
    if (Game.time - N.__seen > 25) foeKill(N, hero);
  }
})()`;

// ---------- 1. Акт 1 целиком ----------
{
  const { h, errors } = host(4242);
  const t0 = Date.now();
  h.run('campStart(1); Game.heroAsk = false;');
  const info = JSON.parse(h.run('JSON.stringify({ b: Game.buildings.length, town: Game.camp.flags.town, p: campPeople(), foe: !!(Game.foe && Game.foe.camp), w: MAP_W, h: MAP_H, custom: !!MapOpt.custom })'));
  console.log(`Проверка: город ${info.b} зданий (по сценарию ${info.town}), жителей ${info.p}, карта ${info.w}×${info.h}`);
  if (info.town < 28) fail(`город построен не полностью: ${info.town} зданий по сценарию из 36`);
  if (info.p < 30) fail(`жителей в Подгорье мало: ${info.p}`);
  if (!info.foe) fail('Малгор в кампании должен быть заглушкой (Game.foe.camp)');
  if (!info.custom) fail('мир акта строится не по карте (MapOpt.custom)');
  const seen = [];
  const festSeen = { n: 0, on: 0, max: 0, night: false, inside: 0, mus: '' };
  let saved = null, lastI = -1, boomSeen = false, tiltMax = 0, minPeople = 999;
  for (let sec = 0; sec < 75 * 60; sec++) {
    try { h.run('for (let k = 0; k < 20; k++) step(0.05);'); h.run(BOT); } catch (e) { fail('исключение на ' + sec + ' с: ' + String(e.stack || e).split('\n').slice(0, 3).join(' | ')); break; }
    if (sec % 2) continue;
    const s = JSON.parse(h.run('JSON.stringify({ i: Game.camp.i, k: (campStepNow(Game.camp) || {}).k, over: Game.camp.over, tilt: Game.camp.tilt, boom: !!Game.camp.flags.boom, p: campPeople(), lbl: Game.camp.label, fest: festOn(), feast: Game.units.filter(u => !u.dead && u.brk && u.brk.kind === "feast").length, inside: Game.units.filter(u => !u.dead && isPerson(u) && u.inside).length, night: camp1Night(), mus: (function () { try { return typeof computeMood === "function" ? computeMood() : ""; } catch (e) { return "err"; } })() })'));
    if (s.i !== lastI) { seen.push(`${s.i}:${s.k}@${sec}`); lastI = s.i; }
    if (s.boom) boomSeen = true;
    if (s.lbl === 'Праздник Первого Камня') { festSeen.n++; if (s.fest) festSeen.on++; festSeen.max = Math.max(festSeen.max, s.feast); festSeen.night = festSeen.night || s.night; festSeen.inside = Math.max(festSeen.inside, s.inside); if (s.fest) festSeen.mus = s.mus; }
    tiltMax = Math.max(tiltMax, s.tilt);
    minPeople = Math.min(minPeople, s.p);
    // сохранение посреди акта (после первой контрольной точки, до ночи) → загрузка: тот же шаг и флаги
    if (!saved && s.i >= 6 && s.k === 'goal') {
      saved = h.run('JSON.stringify(serializeGame())');
      const back = JSON.parse(h.run(`(function () { const a = Game.camp.i, f = JSON.stringify(Game.camp.flags.hall); applySave(JSON.parse(${JSON.stringify(saved)})); return JSON.stringify({ a, b: Game.camp && Game.camp.i, same: JSON.stringify(Game.camp && Game.camp.flags.hall) === f, foe: !!(Game.foe && Game.foe.camp), raiders: Game.raiders.filter(N => N.k === 'malgor').length, custom: !!MapOpt.custom }); })()`));
      if (back.a !== back.b || !back.same) fail(`сохранение кампании: после загрузки шаг ${back.b} вместо ${back.a}`);
      if (!back.foe || back.raiders) fail('после загрузки в кампании ожил Малгор');
      if (!back.custom) fail('после загрузки потерялась карта акта');
    }
    if (s.over) {
      console.log(`Проверка: итог «${s.over.res}» на ${Math.round(sec / 60)} мин игрового времени (${s.over.why || 'без причины'}), звёзд ${s.over.stars}, жителей ${s.over.stats.alive}`);
      if (s.over.res !== 'win') fail('акт 1 не пройден: ' + s.over.why);
      break;
    }
  }
  if (process.env.CAMP_DEBUG) console.log(h.run(`JSON.stringify({ objs: Game.camp.objs, prod: Game.produced, st: Game.buildings.find(b => b.type === 'storehouse').stock, brew: Game.buildings.filter(b => b.type === 'brewery' || b.type === 'bakery' || b.type === 'mill').map(b => [b.type, b.worker && b.worker.type, JSON.stringify(b.stock), b.paused, b.dmg]), sc: campFoes('scout').map(N => [N.st, N.x.toFixed(1), N.y.toFixed(1), N.hold]) })`));
  const end = JSON.parse(h.run('JSON.stringify({ over: Game.camp.over, i: Game.camp.i, n: CAMP_ACTS[1].steps.length, prog: campProg(), open2: campIsOpen(2), stones: World.obj.filter(o => o && o.t === "stone").length })'));
  console.log('Проверка: шаги ' + seen.join(' '));
  if (!end.over) fail(`акт 1 не закончился за 75 минут: застрял на шаге ${end.i} из ${end.n} (${seen.slice(-3).join(' ')})`);
  if (!boomSeen) fail('взрыва не было (flags.boom)');
  console.log(`Проверка: праздник акта 1 — ${JSON.stringify(festSeen)}`);
  if (process.env.CAMP_ONLY1) process.exit(0);
  if (!festSeen.n || festSeen.on < festSeen.n * 0.8) fail('сценарный праздник акта 1 не начался или быстро погас: ' + JSON.stringify(festSeen));
  if (festSeen.max < 12) fail(`на праздник у костра вышло мало гномов (${festSeen.max})`);
  if (tiltMax < 0.05) fail('гора не накренилась (tilt ' + tiltMax + ')');
  if (end.over && end.over.res === 'win') {
    if (!end.prog.done[1]) fail('прогресс кампании не записан (done[1])');
    if (!end.prog.legacy || !end.prog.legacy.a1) fail('наследие акта 1 не записано');
    if (!end.open2) fail('после акта 1 не открылся акт 2');
  }
  if (!saved) fail('сохранение посреди акта не проверено (до шага 6 не дошли)');
  if (minPeople < 20) warn(`в нападении погибло много гномов: осталось ${minPeople}`);
  const errs = errors.filter(e => !/предупрежд/i.test(e));
  if (errs.length) fail('ошибки в логе: ' + errs.slice(0, 3).join(' | '));
  console.log(`Проверка: прогон акта 1 — ${((Date.now() - t0) / 1000).toFixed(0)} с`);
}

// ---------- 1б. Акт 2 «Гора ложится» целиком (наследие акта 1: 36 гномов) ----------
{
  const { h, errors } = host(777);
  const t0 = Date.now();
  h.run(`localStorage.setItem('oldgold.campaign', JSON.stringify({ v: 1, done: { 1: { t: 1, stars: 2, alive: 36 } }, legacy: { a1: { alive: 36, key: 1, caches: 1 } }, last: 1 }))`);
  h.run('campStart(2); Game.heroAsk = false;');
  const info = JSON.parse(h.run('JSON.stringify({ p: campPeople(), rubble: Game.camp.flags.rubble0, rocks: campFoes("rock").length, open: campIsOpen(2), b: Game.buildings.length })'));
  console.log(`Проверка: акт 2 — жителей ${info.p}, зданий ${info.b}, валунов у школы ${info.rubble}, глыб ${info.rocks}`);
  if (info.p > 38 || info.p < 30) fail(`в акт 2 пришло не столько гномов, сколько спаслось в акте 1 (36): ${info.p}`);
  if (!info.rubble || info.rocks !== 3) fail('нет завала у школы или глыб у кузнеца');
  const seen = [];
  let lastI = -1, waveMax = 0, over = null;
  for (let sec = 0; sec < 40 * 60; sec++) {
    try { h.run('for (let k = 0; k < 20; k++) step(0.05);'); h.run(BOT); } catch (e) { fail('акт 2, исключение на ' + sec + ' с: ' + String(e.stack || e).split('\n').slice(0, 3).join(' | ')); break; }
    if (sec % 2) continue;
    const s = JSON.parse(h.run('JSON.stringify({ i: Game.camp.i, k: (campStepNow(Game.camp) || {}).k, over: Game.camp.over, wave: Game.camp.flags.wave ? Game.camp.flags.wave.y : 0 })'));
    if (s.i !== lastI) { seen.push(`${s.i}:${s.k}@${sec}`); lastI = s.i; }
    waveMax = Math.max(waveMax, s.wave);
    if (s.over) { over = s.over; break; }
  }
  const end = JSON.parse(h.run('JSON.stringify({ i: Game.camp.i, n: CAMP_ACTS[2].steps.length, f: { vaska: Game.camp.flags.vaska, saved: Game.camp.flags.saved, buried: Game.camp.flags.buried || 0, missed: Game.camp.flags.missed || [] }, prog: campProg(), open3: campIsOpen(3), objs: Game.camp.objs })'));
  console.log('Проверка: акт 2, шаги ' + seen.join(' '));
  if (!over) fail(`акт 2 не закончился за 40 минут: шаг ${end.i} из ${end.n}; цели ${JSON.stringify(end.objs)}`);
  else {
    console.log(`Проверка: акт 2 — итог «${over.res}» на ${Math.round(over.stats.t / 60)} мин, дошли ${end.f.saved}, засыпало ${end.f.buried}, Васька ${end.f.vaska ? 'спасён' : 'нет'}, не успели: ${end.f.missed.join(', ') || '—'}`);
    if (over.res !== 'win') fail('акт 2 не пройден: ' + over.why);
    else {
      if (!end.prog.legacy.a2) fail('наследие акта 2 не записано');
      if (!end.open3) fail('после акта 2 не открылся акт 3');
    }
  }
  if (waveMax < 80) {
    const msg = 'волна обвала не прошла город (y ' + waveMax.toFixed(0) + ')';
    if (over && over.res === 'win' && !end.f.buried && end.f.saved >= over.stats.alive && waveMax > h.run('CAMP2.waveY0')) {
      console.log('Проверка: все жители ушли раньше волны обвала, фронт на y ' + waveMax.toFixed(0));
    } else fail(msg);
  }
  if (!end.f.vaska) warn('кузнеца Ваську не откопали');
  const errs = errors.filter(e => !/предупрежд/i.test(e));
  if (errs.length) fail('акт 2, ошибки в логе: ' + errs.slice(0, 3).join(' | '));
  console.log(`Проверка: прогон акта 2 — ${((Date.now() - t0) / 1000).toFixed(0)} с`);
}

// Если колонна не эвакуировалась, фронт обрушивает город до конца, а акт засчитывает поражение.
{
  const { h } = host(777);
  const collapse = JSON.parse(h.run(`JSON.stringify((() => {
    campStart(2);
    const C = Game.camp, A = CAMP_ACTS[2];
    campEnter(C, A.steps.findIndex(s => s.label === 'Гора ложится'));
    const city = Game.buildings.filter(b => !b.removed && b.y + b.h < CAMP2.waveEnd);
    for (let k = 0; k < 5000 && C.flags.wave.y < CAMP2.waveEnd; k++) { Game.time += .05; camp2WaveTick(C, .05); }
    return { full: C.flags.wave.y === CAMP2.waveEnd, lost: !!A.fail(C), buried: C.flags.buried || 0,
      destroyed: city.length > 0 && city.every(b => b.removed) };
  })())`));
  if (!collapse.full || !collapse.lost || !collapse.buried || !collapse.destroyed) fail('акт 2 без эвакуации: ' + JSON.stringify(collapse));
}

// ---------- 1г. Устойчивость заданий (отзыв тестера 23.10): вожак волны акта 1, кузнец и завал акта 2 ----------
// (башня у ниши штрека — в main, tests/camp-tower-test.js)
{
  const { h, errors } = host(515);
  h.run('campStart(1); Game.heroAsk = false; for (let k = 0; k < 20; k++) step(0.05);');
  const a1 = JSON.parse(h.run(`(function () {
    const C = Game.camp, r = {};
    // волна с чемпионом: щит слабее, ◎ цели указывает на вожака
    camp1Wave(C, 2, true, 1);
    const ch = campFoes('w').find(N => N.k === 'goblinChamp');
    r.parry = ch && ch.parry;
    const S = CAMP_ACTS[1].steps.find(s => s.objs && s.objs[0].id === 'w2');
    const at = S.objs[0].at(C);
    r.at = !!(ch && at && Math.abs(at[0] - ch.x) <= 1 && Math.abs(at[1] - ch.y) <= 1);
    // вожак ранится: 30 ударов по 6 снимают заметно больше половины здоровья
    const hp0 = ch.hp; for (let k = 0; k < 30 && foeLive(ch); k++) foeHit(ch, campHero(), 6); r.dmg = hp0 - Math.max(0, ch.hp);
    // отставшие: отряд вдали от всех дольше срока — удирает
    const g = campFoe('goblin', 1.5, 1.5, 'zz', { hunt: true }); g.st = 'idle';
    campStragglers('zz', Game.time - 300, 240); r.strag = g.st;
    return JSON.stringify(r);
  })()`));
  if (a1.parry !== 0.1) fail('акт 1: щит чемпиона волны не ослаблен: ' + a1.parry);
  if (!a1.at) fail('акт 1: ◎ цели «отбить волну» не показывает на вожака');
  if (!(a1.dmg > 65)) fail('акт 1: по вожаку почти не проходит урон: ' + a1.dmg);
  if (a1.strag !== 'vanish') fail('отставший гоблин вдали от всех не удрал: ' + a1.strag);

  h.run(`localStorage.setItem('oldgold.campaign', JSON.stringify({ v: 1, done: { 1: { t: 1, stars: 2, alive: 36 } }, legacy: { a1: { alive: 36, key: 1, caches: 1 } }, last: 1 }))`);
  h.run('campStart(2); Game.heroAsk = false; for (let k = 0; k < 20; k++) step(0.05);');
  const a2 = JSON.parse(h.run(`(function () {
    const C = Game.camp, A = CAMP_ACTS[2], [vx, vy] = CAMP2.vaska, r = {}, hero = campHero();
    // случайных валунов у кузнеца нет (только «клетка» вокруг него)
    r.stray = 0;
    for (let y = vy - 5; y <= vy + 5; y++) for (let x = vx - 5; x <= vx + 5; x++) { const o = inb(x, y) && World.obj[idx(x, y)];
      if (o && o.t === 'stone' && Math.max(Math.abs(x - vx), Math.abs(y - vy)) > 2 && Math.hypot(x - vx, y - vy) < 6) r.stray++; }
    // глыбы разбиты, герой стоит у «клетки» снаружи (раньше нужно было встать ровно в проход)
    for (const N of campFoes('rock')) N.st = 'die';
    hero.inside = null; hero.x = vx + 0.5; hero.y = vy + 5; hero.path = null;
    A.tick(C, 0.05); r.vaska = !!C.flags.vaska;
    // завал у школы: разбили все валуны, кроме одного — засчитано
    const rub = C.flags.rubbleI || [];
    r.rub0 = rub.length; rub.slice(1).forEach(i => { World.obj[i] = null; });
    const S = A.steps.find(s => s.objs && s.objs.some(o => o.id === 'rubble')), o = S.objs.find(o => o.id === 'rubble');
    r.rubble = o.cur(C); r.rubAt = !!o.at(C);
    return JSON.stringify(r);
  })()`));
  if (a2.stray) fail(`акт 2: случайные валуны у кузнеца (${a2.stray}) — могут закрыть проход`);
  if (!a2.vaska) fail('акт 2: глыбы разбиты, герой у завала — а кузнец не вышел');
  if (a2.rub0 < 3) fail('акт 2: завал у школы не запомнил свои валуны: ' + a2.rub0);
  if (a2.rubble !== 1) fail('акт 2: завал с одним оставшимся валуном не засчитан');
  if (!a2.rubAt) fail('акт 2: у цели «завал у школы» нет метки ◎');
  const errs = errors.filter(e => !/предупрежд/i.test(e));
  if (errs.length) fail('устойчивость заданий, ошибки в логе: ' + errs.slice(0, 3).join(' | '));
  console.log(`Проверка: устойчивость заданий — урон по вожаку ${Math.round(a1.dmg)}, Васька ${a2.vaska ? 'вышел' : 'нет'}, завал ${a2.rub0} валунов`);
}

// ---------- 1в. Акт 3 «Гости и рыба» (наследие акта 2: 22 гнома, Васька; дуэль принята) ----------
{
  const { h, errors } = host(303);
  const t0 = Date.now();
  h.run(`localStorage.setItem('oldgold.campaign', JSON.stringify({ v: 1, done: { 1: { stars: 2 }, 2: { stars: 2 } }, legacy: { a1: { alive: 36 }, a2: { saved: 22, bread: 30, vaska: true } }, last: 2 }))`);
  // панель строительства перерисована уже с открытым меню (иначе на ней одна вкладка «Ресурсы» — домов не поставить)
  h.run('Game.__menuOk = 0; const __rbm = renderBuildMenu; renderBuildMenu = function () { Game.__menuOk = !!(Game.unlocked.home && Game.unlocked.def); return __rbm.apply(this, arguments); };');
  h.run('Game.__campPick = { duel: 0, comb: 0, songs: 0 }; campStart(3); Game.heroAsk = false;');
  if (h.run('Game.__menuOk') !== true) fail('акт 3: после старта акта панель строительства не перерисована с открытым меню — нет вкладки «Основа»');
  const info = JSON.parse(h.run('JSON.stringify({ p: campPeople(), krem: Game.buildings.filter(b => b.foreign).length, ours: Game.buildings.filter(b => !b.foreign).length, vaska: Game.units.some(u => u.cname === "Васька") })'));
  console.log(`Проверка: акт 3 — беглецов ${info.p}, домов Кремнёвки ${info.krem}, наших зданий ${info.ours}, Васька ${info.vaska ? 'с нами' : 'нет'}`);
  if (info.p < 21 || info.p > 25) fail(`в акт 3 пришло не столько гномов, сколько дошло в акте 2 (22+Васька): ${info.p}`);
  if (info.krem < 9) fail('Кремнёвка построена не полностью: ' + info.krem);
  if (!info.vaska) fail('кузнец Васька из наследия акта 2 не пришёл');
  const seen = [];
  let lastI = -1, over = null, workAbroad = 0;
  for (let sec = 0; sec < 60 * 60; sec++) {
    try { h.run('for (let k = 0; k < 20; k++) step(0.05);'); h.run(BOT); } catch (e) { fail('акт 3, исключение на ' + sec + ' с: ' + String(e.stack || e).split('\n').slice(0, 3).join(' | ')); break; }
    if (sec % 2) continue;
    const s = JSON.parse(h.run('JSON.stringify({ i: Game.camp.i, k: (campStepNow(Game.camp) || {}).k, over: Game.camp.over, abroad: Game.units.filter(u => !u.dead && u.home && u.home.foreign).length })'));
    if (s.i !== lastI) { seen.push(`${s.i}:${s.k}@${sec}`); lastI = s.i; }
    workAbroad = Math.max(workAbroad, s.abroad);
    if (s.over) { over = s.over; break; }
  }
  const end = JSON.parse(h.run('JSON.stringify({ i: Game.camp.i, n: CAMP_ACTS[3].steps.length, f: { resp: Game.camp.flags.resp, duelWon: Game.camp.flags.duelWon, choices: Game.camp.flags.choices }, prog: campProg(), objs: Game.camp.objs })'));
  console.log('Проверка: акт 3, шаги ' + seen.join(' '));
  if (!over) fail(`акт 3 не закончился за 60 минут: шаг ${end.i} из ${end.n}; цели ${JSON.stringify(end.objs)}`);
  else {
    console.log(`Проверка: акт 3 — итог «${over.res}» на ${Math.round(over.stats.t / 60)} мин, уважение ${end.f.resp}, дуэль ${end.f.duelWon ? 'выиграна' : 'нет'}, выборы ${JSON.stringify(end.f.choices)}`);
    if (over.res !== 'win') fail('акт 3 не пройден: ' + over.why);
    else if (!end.prog.legacy.a3) fail('наследие акта 3 не записано');
  }
  if (workAbroad) fail(`наши работники ушли работать в Кремнёвку: ${workAbroad}`);
  if (!end.f.duelWon) fail('дуэль с Кремнем не состоялась');
  const bribe = JSON.parse(h.run(`JSON.stringify((() => {
    const C = { act: 3, i: CAMP_ACTS[3].steps.findIndex(s => s.id === 'comb'), st: { pick: -1 }, flags: { resp: 0 } };
    const store = Game.buildings.find(b => b.isStore() && !b.foreign);
    store.stock.gold = 6; store.reserved.gold = 2;
    campChoose(C, 1);
    const refused = C.st.pick === -1 && C.flags.resp === 0 && store.stock.gold === 6;
    store.reserved.gold = 1; campChoose(C, 1); campChoose(C, 1);
    return { refused, pick: C.st.pick, rep: C.flags.resp, gold: store.stock.gold };
  })())`));
  if (!bribe.refused || bribe.pick !== 1 || bribe.rep !== 1 || bribe.gold !== 1) fail('акт 3: плата за гребень — ' + JSON.stringify(bribe));
  const errs = errors.filter(e => !/предупрежд/i.test(e));
  if (errs.length) fail('акт 3, ошибки в логе: ' + errs.slice(0, 3).join(' | '));
  console.log(`Проверка: прогон акта 3 — ${((Date.now() - t0) / 1000).toFixed(0)} с`);
}

// ---------- 1г. Акт 4 «Игра не стоит свеч» и переход в сценарий (акт 5) с наследием ----------
{
  const { h, errors } = host(404);
  const t0 = Date.now();
  h.run(`localStorage.setItem('oldgold.campaign', JSON.stringify({ v: 1, done: { 1: { stars: 2 }, 2: { stars: 2 }, 3: { stars: 2 } }, legacy: { a1: { alive: 36 }, a2: { saved: 24, bread: 30, vaska: true }, a3: { resp: 4, gift: { bread: 20, stone: 20, trade: 1 } } }, last: 3 }))`);
  h.run('campStart(4); Game.heroAsk = false;');
  const info = JSON.parse(h.run('JSON.stringify({ p: campPeople(), bread: campStock("bread"), vaska: Game.units.some(u => u.cname === "Васька"), w: MAP_W })'));
  console.log(`Проверка: акт 4 — в колонне ${info.p}, хлеба ${info.bread}, Васька ${info.vaska ? 'с нами' : 'нет'}, карта ${info.w} в ширину`);
  if (info.p < 23 || info.p > 27) fail(`в акт 4 пришло не столько гномов, сколько в наследии (24+Васька): ${info.p}`);
  if (info.bread < 40) fail('дар Кремнёвки (хлеб) не попал в обоз');
  const seen = [];
  let lastI = -1, over = null, minX = 999, king = false, haltedAtBorder = 0;
  let firstMarchAt = null, campTiles = null;
  for (let sec = 0; sec < 60 * 60; sec++) {
    try { h.run('for (let k = 0; k < 20; k++) step(0.05);'); h.run(BOT); } catch (e) { fail('акт 4, исключение на ' + sec + ' с: ' + String(e.stack || e).split('\n').slice(0, 3).join(' | ')); break; }
    if (sec % 2) continue;
    const s = JSON.parse(h.run('JSON.stringify({ i: Game.camp.i, k: (campStepNow(Game.camp) || {}).k, over: Game.camp.over, x: Math.min(...camp4Ppl().map(u => u.x)), king: campFoes("chase").some(N => N.k === "shnyr"), halt: campFoes("chase").filter(N => N.halt).length })'));
    if (campTiles === null && h.run('Game.camp.flags.goal && Game.camp.flags.goal[0] === CAMP4.camps[0][0]')) {
      if (firstMarchAt === null) firstMarchAt = sec;
      if (sec - firstMarchAt >= 60) campTiles = h.run(`new Set(camp4Ppl()
        .filter(u => !u.inside && Math.hypot(u.x - CAMP4.camps[0][0], u.y - CAMP4.camps[0][1]) < 7)
        .map(u => [Math.floor(u.x), Math.floor(u.y)].join(','))).size`);
    }
    if (s.i !== lastI) { seen.push(`${s.i}:${s.k}@${sec}`); lastI = s.i; }
    minX = Math.min(minX, s.x); king = king || s.king; haltedAtBorder = Math.max(haltedAtBorder, s.halt);
    if (s.over) { over = s.over; break; }
  }
  const end = JSON.parse(h.run('JSON.stringify({ i: Game.camp.i, n: CAMP_ACTS[4].steps.length, f: { fires: Game.camp.flags.fires, found: Game.camp.flags.found, fled: Game.camp.flags.kingFled, traps: Game.camp.flags.traps || {}, duel: Game.camp.flags.duelDone }, prog: campProg(), open5: campIsOpen(5), objs: Game.camp.objs })'));
  console.log('Проверка: акт 4, шаги ' + seen.join(' '));
  if (!over) fail(`акт 4 не закончился за 60 минут: шаг ${end.i} из ${end.n}; цели ${JSON.stringify(end.objs)}`);
  else {
    console.log(`Проверка: акт 4 — итог «${over.res}» на ${Math.round(over.stats.t / 60)} мин, дошли ${over.stats.alive}, костров ${(end.f.fires || []).length}, находок ${end.f.found}, король ${king ? 'приходил' : 'не приходил'}, у черты встали ${haltedAtBorder}`);
    if (over.res !== 'win') fail('акт 4 не пройден: ' + over.why);
    else if (!end.prog.legacy.a4 || !end.open5) fail('наследие акта 4 не записано или сценарий не открылся');
  }
  if (campTiles === null || campTiles < 5) fail('на первой стоянке колонна не рассредоточилась за минуту: клеток ' + campTiles);
  if (minX > h.run('CAMP4.border')) fail('колонна не дошла до межевого камня');
  if (!king) fail('король Шнырь так и не вышел на бой');
  if (Object.keys(end.f.traps).length < 4) fail('ловушки тролля на дороге не все сняты или сработали: ' + JSON.stringify(end.f.traps));
  if (!end.f.duel) fail('поединок с Чемпионом второй ночью не состоялся');
  else console.log('Проверка: акт 4 — ловушки ' + JSON.stringify(end.f.traps) + ', поединок состоялся');
  if (!haltedAtBorder) fail('погоня не остановилась у межевого камня');
  // ловушки, которые никто не снял: яма (хлеб, травма), сеть (тролль из засады), обвал (камни на дороге)
  const th = JSON.parse(h.run(`JSON.stringify((() => {
    const C = Game.camp, s = Game.buildings.find(b => b.type === 'storehouse' && !b.removed), b0 = s.stock.bread || 0;
    const ppl = camp4Ppl().slice(0, 3);
    for (const u of ppl) { u.injury = null; u.march = 1; }
    C.flags.traps = {};
    for (let i = 0; i < CAMP4_TRAPS.length; i++) camp4TrapHit(C, camp4Trap(i), ppl);
    let stones = 0; const t = camp4Trap(2);
    for (let y = t.y - 3; y <= t.y + 3; y++) for (let x = t.x - 3; x <= t.x + 3; x++) { const o = World.obj[idx(x, y)]; if (o && o.t === 'stone') stones++; }
    return { bread: b0 - (s.stock.bread || 0), hurt: ppl.filter(u => u.injury).length, troll: campFoes('trap').filter(N => N.k === 'campTroll').length, stones };
  })())`));
  if (th.bread < 6 || !th.hurt || !th.troll || !th.stones) fail('ловушки тролля срабатывают не так: ' + JSON.stringify(th));
  else console.log('Проверка: акт 4 — сработавшие ловушки: ' + JSON.stringify(th));
  // акт 5: сценарий на новой карте, наследие кампании
  h.run('campStart(5); Game.heroAsk = false;');
  const sc = JSON.parse(h.run('JSON.stringify({ camp: !!Game.camp, mode: Game.goal && Game.goal.mode, foe: !!(Game.foe && !Game.foe.camp), leg: Game.campLeg, vaska: Game.units.some(u => u.cname === "Васька"), iron: Game.buildings.find(b => b.type === "storehouse").stock.iron, custom: !!MapOpt.custom })'));
  console.log(`Проверка: акт 5 — сценарий «${sc.mode}», Малгор ${sc.foe ? 'настоящий' : 'нет'}, наследие ${JSON.stringify(sc.leg)}`);
  if (sc.camp || sc.custom) fail('сценарий запустился как акт кампании');
  if (sc.mode !== 'scenario') fail('акт 5 — не сценарий «Тишина дороже золота»');
  if (!sc.foe) fail('в сценарии нет настоящего Малгора');
  if (!sc.leg || !sc.vaska || !(sc.iron >= 6)) fail('наследие кампании не перешло в сценарий (Васька, железо)');
  // голем с наследием: руны собраны — просыпается (реплики идут окном кампании, без интерфейса — молча) и идёт ломать
  try {
    const gw = h.run('glEnsure(); for (const r of Game.glq.runes) r.got = 1; Game.golem ? String(glWake()) : "нет голема"');
    if (gw === 'false') fail('голем с тремя рунами не проснулся');
    console.log('Проверка: акт 5 — голем проснулся: ' + gw + ', реплик ' + h.run('Object.values(CAMP_ACTS[5].talk).flat().length'));
  } catch (e) { fail('акт 5, голем: ' + String(e).split('\n')[0]); }
  h.run('for (let k = 0; k < 400; k++) step(0.05);');
  const errs = errors.filter(e => !/предупрежд/i.test(e));
  if (errs.length) fail('акты 4–5, ошибки в логе: ' + errs.slice(0, 3).join(' | '));
  console.log(`Проверка: прогон акта 4 — ${((Date.now() - t0) / 1000).toFixed(0)} с`);
}

// ---------- 2. Поражение: жители гибнут ----------
{
  const { h } = host(7);
  h.run('campStart(1); Game.heroAsk = false;');
  h.run('for (let k = 0; k < 40; k++) step(0.05);');
  h.run('for (const u of Game.units.filter(u => isPerson(u) && u.type !== "hero").slice(0, campPeople() - 6)) removeUnit(u);');
  h.run('for (let k = 0; k < 60; k++) step(0.05);');
  const o = JSON.parse(h.run('JSON.stringify(Game.camp.over)'));
  if (!o || o.res !== 'lose') fail('поражение не сработало, когда жителей осталось 6');
  else console.log('Проверка: поражение — «' + o.why + '»');
}

// ---------- 2б. Облик героя переходит между актами и в сценарий (campProg().hero, Game.campLeg.hero, сейв cleg) ----------
{
  const { h, errors } = host(13);
  h.run('campStart(1); Game.heroAsk = false;');
  h.run('const H = campHero().hero; H.name = "Борин"; H.app = [2, 3, 4, 1, 0, 1, 0, 5, 0, 6, 0, -1]; H.clsKey = "warrior"; H.mastery = 2;');
  h.run('campFinish(Game.camp, "win", "")');
  h.run('campStart(2); Game.heroAsk = true;');   // heroAsk снова поднимет сам запуск акта — проверяем, что он не нужен
  const a2 = JSON.parse(h.run('JSON.stringify({ H: campHero().hero, ask: Game.heroAsk })'));
  if (a2.H.name !== 'Борин' || !a2.H.app || a2.H.app[1] !== 3 || a2.H.app[9] !== 6 || a2.H.clsKey !== 'warrior' || a2.H.mastery !== 2) fail('облик героя не перешёл в акт 2: ' + JSON.stringify(a2.H));
  h.run('campFinish(Game.camp, "win", "")');
  h.run('campStart(5); Game.heroAsk = false;');
  const a5 = JSON.parse(h.run('JSON.stringify({ H: campHero().hero, leg: Game.campLeg, ser: serializeGame().cleg })'));
  if (a5.H.name !== 'Борин' || !a5.H.app || a5.H.app[7] !== 5 || a5.H.clsKey !== 'warrior') fail('облик героя не перешёл в сценарий: ' + JSON.stringify(a5.H));
  if (!a5.leg || !a5.leg.hero || a5.leg.hero.clsKey !== 'warrior' || !a5.ser || !a5.ser.hero) fail('облик героя не попал в Game.campLeg / cleg');
  // сейв старой версии: cleg без hero и вовсе без cleg грузится
  h.run('const old = serializeGame(); delete old.cleg.hero; applySave(JSON.parse(JSON.stringify(old))); const o2 = serializeGame(); delete o2.cleg; applySave(JSON.parse(JSON.stringify(o2)));');
  if (h.run('Game.campLeg') !== null && h.run('!!Game.campLeg')) fail('сейв без cleg оставил наследие');
  const errs = errors.filter(e => !/предупрежд/i.test(e));
  if (errs.length) fail('перенос облика, ошибки в логе: ' + errs.slice(0, 3).join(' | '));
  else console.log('Проверка: облик героя (имя, цвета, класс) — акт 1 → 2 → сценарий, сейв cleg');
}

// ---------- 3. Вне кампании ничего не меняется ----------
{
  const { h } = host(11);
  h.run('setupStart(11); for (let k = 0; k < 100; k++) step(0.05);');
  const r = JSON.parse(h.run('JSON.stringify({ camp: Game.camp, foe: !!(Game.foe && !Game.foe.camp), s: !!serializeGame().camp })'));
  if (r.camp || r.s) fail('обычная игра получила состояние кампании');
  if (!r.foe) fail('в обычной игре пропал настоящий Малгор');
}

// ---------- 4. Перевод: все реплики, цели и подсказки акта 1 есть в js/i18n/en-campaign.js ----------
{
  const { h } = host(3);
  const dict = {};
  h.ctx.__en = dict;
  require('vm').runInContext(require('fs').readFileSync(require('path').join(__dirname, '../js/i18n/en-campaign.js'), 'utf8').replace("I18N.add('en',", '__enAdd('), Object.assign(h.ctx, { __enAdd: o => Object.assign(dict, o) }));
  const texts = JSON.parse(h.run(`JSON.stringify((function () {
    const out = new Set();
    for (const A of Object.values(CAMP_ACTS)) {
    out.add(A.name); out.add(A.outro);
    for (const L of Object.values(A.talk || {})) for (const l of L) out.add(l[1]);
    for (const S of A.steps) {
      for (const l of S.lines || []) out.add(l[1]);
      for (const o of S.objs || []) out.add(o.t);
      if (S.hint) out.add(S.hint); if (S.label) out.add(S.label);
      if (S.k === 'choice') { out.add(S.t); out.add(S.text); for (const o of S.opts) { out.add(o.t); if (o.out) out.add(o.out); } }
    }
    }
    for (const k in CAMP_WHO) if (CAMP_WHO[k].name) out.add(CAMP_WHO[k].name);
    return [...out];
  })())`));
  // строки, которые код собирает на лету (итоги, тосты, подписи): ключи-шаблоны с {0}
  const dyn = ['Тайник Тана ({0} из 3): старый кошель с монетами и записка «на чёрный день».', 'Ключ Тана у героя; с вами уходят {0} гномов.',
    'Праздник Первого Камня! Все бросили дела: песни, пляски и пиво у костра', 'Васька', 'до перевала дошли {0} гномов; хлеба в дорогу — {1}.',
    'до перевала дошли {0} гномов, с ними кузнец Васька; хлеба в дорогу — {1}.', 'до Долины дошли {0} гномов — их и припасы обоза ждёт сценарий «Тишина дороже золота».',
    '{0} уважения', 'Подгорье', 'Наследие: {0}', 'Акт {0}: {1} ▸', 'Продолжить кампанию', 'Кампания'];
  texts.push(...dyn);
  const miss = texts.filter(t => t && !dict[t] && !['Грум Ворчун', 'Бабушка Ягла', 'Пим Чернилкин', 'Малгор', 'Герой'].includes(t));
  // реальный переводчик (js/i18n.js + все словари): итоги со числами и дополнение Грума в дилемме шпиона
  for (const f of require('fs').readdirSync(require('path').join(__dirname, '../js/i18n'))) if (/^en.*\.js$/.test(f)) require('vm').runInContext(require('fs').readFileSync(require('path').join(__dirname, '../js/i18n', f), 'utf8'), h.ctx);
  const live = JSON.parse(h.run(`(function () {
    const p = campProg(); p.done[1] = { t: 1, stars: 1 }; campProgSave(p);
    const e = DIL_BY_ID.malgor_spy, d0 = e.d;
    dilOpen(e); const d1 = e.d; e.d = d0; if (Game.dil) Game.dil.cur = null;
    const C = { flags: { saved: 32, breadOut: 30, vaska: true, resp: 3, found: [1, 2] } };
    return JSON.stringify([d1, CAMP_ACTS[2].legacyText(C), CAMP_ACTS[3].legacyText(C), CAMP_ACTS[1].legacyText(C), CAMP_ACTS[4].legacyText(C), 'Тайник Тана (2 из 3): старый кошель с монетами и записка «на чёрный день».', '+2 уважения'].map(s => [s, I18N.tr(s)]));
  })()`));
  if (!/Подгорье/.test(live[0][0])) fail('в дилемме шпиона нет реплики Грума о Подгорье');
  for (const [ru, en] of live) if (/[А-Яа-яЁё]/.test(en)) miss.push(ru.slice(0, 60) + ' → ' + en.slice(0, 60));
  if (miss.length) fail(`нет английского перевода (${miss.length}): ` + miss.slice(0, 4).join(' | '));
  else console.log(`Проверка: перевод актов — ${texts.length} строк`);
}

console.log(`Сводка: ${fails.length ? 'провалов ' + fails.length : 'OK'}${warns.length ? ', замечаний ' + warns.length : ''}`);
process.exit(fails.length ? 1 : 0);
