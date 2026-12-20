'use strict';
// Ледяной элементаль: зимний нейтрал (season.js рождает его логова с первым снегом и растапливает весной).
// Кадры — тот же набор, что у других нейтралов (neutralart.js): покой 6, ходьба 8, БОЙ 9, смерть 6, торжество 4.
// Ледяной воин из кристаллов: ножки-столбики, тело-призма, плечи-шипы, рука с ледяным клинком, голова-алмаз
// с голубыми глазами. Смерть: трещины, он рассыпается в груду осколков (последние кадры — растворение пикселями).
// Логово — «Ледяной шпиль»: три кристалла на снежной проплешине (живое — с мерцающим сердцем; разбитое — тёмные осколки).

const ICE = { hi: '#eefcff', lt: '#c4ecfb', md: '#86c8ea', dk: '#4c92c4', dp: '#2c5f96', glow: '#7af0ff' };

function drawFrost(c, P) {
  naShadow(c, 9);
  const k = col => naK(P, col);
  if (P.dead) {   // груда осколков
    const f = 1 - P.fade * 0.5;
    for (const [x, y, w, h, col] of [[-8, -1, 5, 4, ICE.dk], [-2, -2, 6, 6, ICE.md], [5, -1, 5, 4, ICE.lt], [-4, -5, 4, 6, ICE.lt], [2, -4, 4, 5, ICE.dk], [9, 0, 3, 2, ICE.md], [-11, 0, 3, 2, ICE.lt]])
      poly(c, [[x - w / 2, y], [x - w * 0.2, y - h * f], [x + w * 0.5, y - h * 0.4 * f], [x + w / 2, y]], col);
    c.fillStyle = 'rgba(255,255,255,0.9)'; for (const [x, y] of [[-3, -7], [3, -6], [0, -9]]) c.fillRect(x, y, 1, 1);
    return;
  }
  c.save();
  c.translate(P.x, P.y);
  c.rotate(P.rot);
  c.scale(1 / Math.sqrt(P.sq), P.sq);
  const sw = P.leg;
  // ноги: ледяные столбики-призмы с лапами-осколками
  for (const [sx, col, col2] of [[-1, ICE.dk, ICE.dp], [1, ICE.md, ICE.dk]]) {
    const fx = sx * (3.4 + Math.abs(sw) * 0.2) + sx * sw * 2.6;
    poly(c, [[sx * 2.4 - 2.4, -9], [sx * 2.4 + 2.4, -9], [fx + 2.6, -1], [fx - 2.6, -1]], k(col));
    poly(c, [[sx * 2.4 - 2.4, -9], [sx * 2.4 - 0.4, -9], [fx - 0.2, -1], [fx - 2.6, -1]], k(col2));
    poly(c, [[fx - 3.4, -1], [fx - 2, -3], [fx + 3.8, -1.4], [fx + 4.4, 0.4], [fx - 3.4, 0.4]], k(ICE.lt));
  }
  // дальняя рука
  naArm(c, -6.4, -21, 4.2, 4, P.up > 0.5 ? -2.8 : 0.1, 0.3, 2.4, k(ICE.dk));
  // тело: призма с гранями
  const body = [[-7.4, -9.5], [7.4, -9.5], [9.2, -18], [5, -27], [-5, -27], [-9.2, -18]];
  poly(c, body, k(ICE.md));
  poly(c, [[-7.4, -9.5], [-1.4, -9.5], [-1.6, -27], [-5, -27], [-9.2, -18]], k(ICE.lt));
  poly(c, [[1.6, -9.5], [7.4, -9.5], [9.2, -18], [5, -27], [2.4, -27]], k(ICE.dk));
  c.strokeStyle = k(ICE.hi); c.lineWidth = 0.7;
  c.beginPath(); c.moveTo(-6, -12); c.lineTo(-6.6, -22); c.moveTo(-1.4, -10); c.lineTo(-1.6, -26); c.stroke();
  // сердце-кристалл в груди: светится
  const gl = 0.7 + 0.3 * Math.sin(P.x * 0.5 + P.y);
  poly(c, [[0, -21.5], [2.4, -17.5], [0, -13.5], [-2.4, -17.5]], k('#e8ffff'));
  poly(c, [[0, -20], [1.4, -17.5], [0, -15], [-1.4, -17.5]], k(ICE.glow));
  c.fillStyle = `rgba(150,240,255,${0.35 * gl})`; c.beginPath(); c.arc(0, -17.5, 4.2, 0, 7); c.fill();
  // трещины после ударов
  if (P.hurt > 0.3 || P.eye === 3) { c.strokeStyle = 'rgba(255,255,255,0.95)'; c.lineWidth = 0.6; c.beginPath(); c.moveTo(-4, -26); c.lineTo(-1, -19); c.lineTo(-5, -13); c.moveTo(3, -24); c.lineTo(5, -18); c.stroke(); }
  // плечевые шипы
  poly(c, [[-9.4, -21], [-8, -27], [-11.6, -31], [-6.4, -25]], k(ICE.lt));
  poly(c, [[9.4, -21], [8.2, -27], [11.8, -31], [6.6, -25]], k(ICE.md));
  // голова: алмаз с шипами-короной
  const hx = P.a > 0.5 ? 1.4 : 0, hy = -29 + (P.hurt > 0.5 ? 1 : 0);
  poly(c, [[hx - 4.4, hy - 1], [hx - 2.4, hy - 5.6], [hx + 2.4, hy - 5.6], [hx + 4.4, hy - 1], [hx, hy + 3]], k(ICE.lt));
  poly(c, [[hx + 0.4, hy - 5.6], [hx + 2.4, hy - 5.6], [hx + 4.4, hy - 1], [hx, hy + 3]], k(ICE.md));
  for (const [dx, h] of [[-3.2, 5.5], [0, 7.4], [3.2, 5.5]]) poly(c, [[hx + dx - 1.1, hy - 5.4], [hx + dx, hy - 5.4 - h], [hx + dx + 1.1, hy - 5.4]], k(ICE.hi));
  if (P.eye === 2) { c.strokeStyle = '#1c4a78'; c.lineWidth = 0.55; for (const ex of [-1.8, 2]) { c.beginPath(); c.moveTo(hx + ex - 1, hy - 1); c.lineTo(hx + ex + 1, hy - 0.8); c.stroke(); } }
  else if (P.eye === 3) { c.strokeStyle = '#1c4a78'; c.lineWidth = 0.55; for (const ex of [-1.8, 2]) { c.beginPath(); c.moveTo(hx + ex - 0.9, hy - 1.8); c.lineTo(hx + ex + 0.9, hy - 0.2); c.moveTo(hx + ex + 0.9, hy - 1.8); c.lineTo(hx + ex - 0.9, hy - 0.2); c.stroke(); } }
  else for (const ex of [-1.8, 2]) { ellipse(c, hx + ex, hy - 1, 1.15, P.eye === 1 ? 0.7 : 1.1, ICE.glow); c.fillStyle = '#ffffff'; c.fillRect(hx + ex - 0.3, hy - 1.4, 0.7, 0.7); }
  if (P.mouth > 0.4) ellipse(c, hx + 0.2, hy + 1.2, 1.1, 0.9 * P.mouth, '#1c3a5e');
  // ближняя рука с ледяным клинком
  const th = P.up > 0.5 ? -2.9 : P.a > 0 ? 0.8 + P.a * 0.8 : 0.4 + P.a * 1.3;
  const [hx2, hy2, ang] = naArm(c, 6.4, -21, 4.4, 4.2, th, -0.35, 2.6, k(ICE.md));
  ellipse(c, hx2, hy2, 1.8, 1.8, k(ICE.lt));
  // клинок: растёт из кулака; на замахе — длинный
  const [bx, by] = naDir(ang + 0.15), L = P.b > 0.5 ? 6 : 11 + (P.a > 0.5 ? 2 : 0);
  poly(c, [[hx2 - by * 1.6, hy2 + bx * 1.6], [hx2 + bx * L, hy2 + by * L], [hx2 + by * 1.6, hy2 - bx * 1.6]], k(ICE.hi));
  poly(c, [[hx2, hy2], [hx2 + bx * L, hy2 + by * L], [hx2 + by * 1.6, hy2 - bx * 1.6]], k(ICE.lt));
  if (P.b > 0.5) {   // парирование: ледяной щит из льдинок перед собой
    poly(c, [[9, -26], [14, -22], [14, -10], [9, -7], [6, -16]], k(ICE.hi)); poly(c, [[9, -26], [14, -22], [14, -10], [9, -7]], k(ICE.lt));
  }
  // холод: колючие снежинки вокруг при ударе, рыке, колдовстве и торжестве
  const cold = (P.a > 0.5 ? 1 : 0) + (P.mouth > 0.7 ? 1 : 0) + (P.up > 0.5 ? 1 : 0);
  if (cold) for (const [dx, dy] of [[13, -14], [16, -19], [11, -9], [15, -8], [-12, -17]]) { c.fillStyle = 'rgba(235,252,255,0.95)'; c.fillRect(dx - 0.8, dy - 0.8, 1.6, 1.6); c.fillRect(dx - 0.3, dy - 1.8, 0.7, 3.6); c.fillRect(dx - 1.8, dy - 0.3, 3.6, 0.7); }
  c.restore();
}

NA_SPEC.frost = { name: 'Ледяной элементаль', w: 100, h: 96, ax: 56, ay: 82, sc: 1.4 };
NA_DRAW.frost = drawFrost;
NA_LAIR.frost = { name: 'Ледяной шпиль', w: 92, h: 92, ax: 46, ay: 70, fine: 2 };

{
  const _lair = naLairDraw;
  naLairDraw = function (c, kind, v) {
    if (kind !== 'frost') return _lair(c, kind, v);
    const dead = v === 'd', f = v === '1' ? 1 : 0;
    poly(c, [[-34,2],[-26,-3],[-10,-7],[10,-6],[25,-4],[34,1],[29,8],[12,11],[-12,10],[-28,7]], '#657f8e');
    poly(c, [[-31,2],[-23,-3],[-6,-6],[16,-4],[28,0],[24,4],[12,5],[6,3],[-10,7],[-24,5]], '#8daab5');
    poly(c, [[-26,0],[-20,-3],[-8,-5],[4,-4],[2,-2],[-8,-1],[-15,2]], '#c5d7da');
    poly(c, [[-5,0],[4,-4],[16,-4],[26,0],[20,2],[12,1],[8,4],[-1,4]], '#547183');
    const col = dead ? ['#8aa0a3', '#657b88', '#4b6274'] : ['#9dbbc2','#6693a1','#486779'];
    const spike = (x, w, h, lean, shade0) => {
      const tipx = x + lean, tipy = -h;
      poly(c, [[x - w, 0], [x - w * 0.8, -h * 0.55], [tipx, tipy], [x + w * 0.8, -h * 0.5], [x + w, 0]], col[shade0]);
      poly(c, [[x - w, 0], [x - w * 0.8, -h * 0.55], [tipx, tipy], [x - w * 0.1, -h * 0.4], [x - w * 0.2, 0]], shade(col[shade0], 0.22));
      poly(c, [[x + w * 0.35, 0], [x + w * 0.2, -h * 0.4], [tipx, tipy], [x + w * 0.8, -h * 0.5], [x + w, 0]], shade(col[shade0], -0.24));
      poly(c, [[x-w*.6,-3],[x-w*.66,-h*.35],[x-w*.57,-h*.44],[x-w*.57,-h*.51],[tipx,tipy],[x-w*.42,-h*.48],[x-w*.42,-h*.37],[x-w*.32,-h*.29],[x-w*.36,-4]], '#bad1d4');
      poly(c, [[x+w*.25,-h*.26],[x+w*.55,-h*.46],[x+w*.66,-h*.39],[x+w*.45,-h*.23],[x+w*.61,-h*.16],[x+w*.61,-h*.11]], '#537789');
      poly(c, [[x-w*.33,-h*.21],[x+w*.05,-h*.28],[x+w*.32,-h*.42],[x+w*.08,-h*.25]], '#405e6b');
    };
    if (dead) {
      spike(-16, 5, 14, -3, 1); spike(10, 6, 12, 5, 2);
      for (const [x, y] of [[-6, 1], [3, 2], [20, 1], [-22, 2]]) poly(c, [[x - 3, y], [x, y - 4], [x + 3, y]], col[1]);
      return;
    }
    spike(-18, 5.5, 26, -4, 1); spike(16, 6, 30, 5, 2); spike(-6, 7, 40, -2, 0); spike(6, 5, 22, 4, 1);
    // сердце шпиля
    poly(c, [[-6,-27],[-2,-18],[-6,-10],[-10,-18]], '#395b67');
    poly(c, [[-6,-24],[-3,-18],[-6,-12],[-8,-18]], f ? '#d8ffed' : '#91c5bd');
    c.fillStyle = '#eef5d8'; c.fillRect(-6,-20,1,3);
    // инеевые искры
    for (const [x, y, p] of [[-20, -30, 0], [0, -46, 1], [18, -36, 2], [-12, -8, 3], [24, -14, 4]]) { c.fillStyle = (f + p) % 2 ? '#ffffff' : '#bfefff'; c.fillRect(x - 0.8, y - 0.8, 1.6, 1.6); }
  };
}

// Вьюга духа льда. Точка остаётся там, где цель была в начале замаха.
function frostBlizzardTick(N, tg, dt) {
  if (N.k !== 'frost' || neuFrostLook(N) !== 'B' || !neuAlive(N) || N.hp <= 0 ||
      N.winT > 0 || !N.tg || neuUnitOut(tg)) {
    if (N.frostStorm) N.frostStorm = null;
    return false;
  }
  const now = Game.time;
  let storm = N.frostStorm;
  if (!storm) {
    if (now < N.stormNext || (N.st === 'atk' && N.atkT < NA_ATK_T) ||
        Math.hypot(tg.x - N.x, tg.y - N.y) > 5 || !waterVortexClear(tg, N)) return false;
    storm = N.frostStorm = {x:tg.x, y:tg.y, radius:1.8, start:now, hitAt:now + 1.9, end:now + 2.35, hit:false};
    N.stormNext = storm.end + 9;
    N.face = storm.x >= N.x ? 1 : -1;
    N.vf = storm.y - N.y > Math.abs(storm.x - N.x) * 1.2 ? 1 : 0;
    sfxAt('chime', storm.x * TILE, storm.y * TILE, 0.45);
  }
  if (now >= storm.end) {
    N.frostStorm = null;
    N.atkT = NA_ATK_T;
    return false;
  }
  // Поза берётся из обычного замаха. В состояние atk не входим — в combat.js
  // оно запускает отдельный удар по цели. Пока идёт заклинание, дух не шагает.
  N.st = 'chase';
  N.hit = now >= storm.hitAt ? 1 : 0;
  N.atkT = N.hit ? 0.24 + (NA_ATK_T - 0.24) * (now - storm.hitAt) / (storm.end - storm.hitAt)
    : 0.24 * (now - storm.start) / (storm.hitAt - storm.start);
  N.fr = naAtkFr(N.atkT);
  if (!storm.hit && now >= storm.hitAt) {
    storm.hit = true;
    N.cdA = Math.max(N.cdA, NSPEC.frost.cd);
    // Проверяем весь путь в момент удара, включая углы зданий. Преграда,
    // возникшая во время замаха, также перекрывает заклинание.
    if (waterVortexClear(storm, N)) frostBlizzardHit(N, storm);
  }
  return true;
}

function frostBlizzardHit(N, storm) {
  const damage = 7 * (1 + ((N.lv || 1) - 1) * 0.5) * dif().neuDmg;
  sfxAt('chime', storm.x * TILE, storm.y * TILE, 0.85);
  for (const u of Game.units) {
    if (neuUnitOut(u) || !isPerson(u) || u.type === 'carter' || u._bog || u.glide || u.dzLift ||
        u.downUntil > Game.time || u.hero?.downT > Game.time || u.hero?.rollT > Game.time || u.anim === 'knocked' ||
        Math.hypot(u.x - storm.x, u.y - storm.y) > storm.radius ||
        !waterVortexClear(u, storm) || !waterVortexClear(u, N)) continue;
    if (u.hero && Math.random() < 0.1 + heroStats(u.hero).agi * 0.004) {
      floater(u.x, u.y - 1.8, 'Увернулся!', '#cfe8ff');
      continue;
    }
    if (u.hero) u.frostSlowUntil = Math.max(u.frostSlowUntil || 0, Game.time + 2.5);
    else u.frostFreezeUntil = Math.max(u.frostFreezeUntil || 0, Game.time + 1.75);
    if (u.hero || u.rec) {
      const def = u.hero ? heroDef(u) : u.rec.armor ? 0.3 : 0;
      neuHurtUnit(u, damage * (1 - Math.min(0.6, def)));
      if (u.hero && u.hero.hp <= 0) neuHeroDown(N, u);
    } else injure(u, 'leg');
    u.ouchUntil = Game.time + 0.5;
    fxBurst(u.x * TILE, u.y * TILE - 12, 9, [ICE.hi, ICE.lt, ICE.md], 50, 38, 0.45, 1.5, 120, true);
  }
}

// Кромка совпадает с кругом попадания на карте. Снежная дуга внутри
// сжимается до удара, а после него осколки летят от центра к кромке.
function frostBlizzardDraw(c, N) {
  const s = N.frostStorm, now = Game.time;
  if (!s || now < s.start || now >= s.end || N.st === 'die' || N.winT > 0) return;
  const r = s.radius * TILE, t = now - s.start, turn = 2 * Math.PI;
  const p = Math.min(1, t / (s.hitAt - s.start)), burst = Math.max(0, (now - s.hitAt) / (s.end - s.hitAt));
  const snap = n => Math.round(n * 2) / 2;
  function pixel(x, y, w, h, color) {
    c.fillStyle = color;
    c.fillRect(snap(x - w / 2), snap(y - h / 2), w, h);
  }
  c.save();
  c.translate(snap(s.x * TILE), snap(s.y * TILE));
  c.globalAlpha *= 1 - burst * burst;
  // Тёмная окантовка остаётся видимой и на снегу.
  for (let i = 0; i < 96; i++) {
    const a = i * turn / 96, x = r * Math.cos(a), y = r * Math.sin(a);
    pixel(x, y, 5, 5, '#18375a');
    pixel(x, y - 0.5, 3.5, 3.5, i / 96 <= p ? ICE.hi : ICE.md);
    if (i % 12 === 0) {
      pixel(x, y, 6, 11, ICE.dp);
      pixel(x, y, 4, 9, ICE.glow);
      pixel(x, y - 1, 2, 6, ICE.hi);
      pixel(x, y - 1, 8, 1.5, ICE.hi);
    }
  }
  for (let i = 0; i < 72; i++) {
    const f = (i % 12) / 12, a = turn * (Math.floor(i / 12) + 0.75 * f) / 6 + t * 3.6;
    const d = (r - 5) * (burst ? burst : 1 - p) * (0.74 + 0.26 * f);
    const x = Math.cos(a) * d, y = Math.sin(a) * d;
    pixel(x, y + 1.5, 3, 3, ICE.dk);
    pixel(x, y, 3, 2, f < 0.5 ? ICE.md : ICE.hi);
  }
  for (let i = 0; i < 36; i++) {
    const a = i * 2.4 + t * 2.2, d = (r - 7) * (0.22 + 0.78 * ((i * 13) % 35) / 35);
    const x = d * Math.cos(a), y = d * Math.sin(a) - 9 * ((i * 0.28 + t * 1.5) % 1);
    pixel(x + 1, y + 1, 3, 2, ICE.dk);
    pixel(x, y, 2, 2, ICE.hi);
    if (i % 5 === 0) {
      pixel(x, y, 6, 1, ICE.hi);
      pixel(x, y, 1, 6, ICE.hi);
    }
  }
  c.restore();
}

// ---------- Параметры и подключение к нейтралам (neutrals.js грузится раньше) ----------

if (typeof NSPEC !== 'undefined') {
NSPEC.frost = { name: 'Ледяной элементаль', mhp: 72, dmg: [5, 8], cd: 1.6, rng: 1.8, spd: 1.8, parry: 0.12, xp: 80, roam: 3, sz: 11,
  drop: [['mana', 2, 0.7], ['magicstone', 1, 0.6], ['gold', 2, 0.5]], msg: ['Хруст-хруст!', 'Зима не любит гостей!', 'Заморожу!', 'Холодно? Будет холоднее!'] };
NLAIR.frost = ['frost'];
NEU_LAIR_NAME.frost = 'Ледяной шпиль';

{
  const _strike = neuStrike;
  neuStrike = function (N, tg) {
    _strike(N, tg);
    if (N.k !== 'frost') return;
    fxBurst(tg.x * TILE, tg.y * TILE - 12, 9, ['#ffffff', '#c4ecfb', '#86c8ea'], 55, 40, 0.6, 1.5, 120);
    if (Math.random() < 0.4) floater(tg.x, tg.y - 2.1, 'Брр!', '#bfefff');
    sfxAt('chime', tg.x * TILE, tg.y * TILE, 0.4);
  };
  const _hit = neuHit;
  neuHit = function (N, u, dmg) {
    const was = N.hp;
    _hit(N, u, dmg);
    if (N.k === 'frost' && N.hp < was) fxBurst(N.x * TILE, N.y * TILE - 14, 8, ['#ffffff', '#c4ecfb', '#86c8ea'], 60, 40, 0.5, 1.6, 200);
  };
}
}
