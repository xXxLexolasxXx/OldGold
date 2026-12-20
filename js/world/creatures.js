'use strict';
// Звери и упряжки: олень, кролик, коза (дикая и вьючная), волк, телега извозчика.
// Рисуются боком, мордой вправо (влево — отражением). Кэшируются по кадрам.

const CR_CACHE = afLru(16e6);   // кадры с грузом и телеги множатся — давние вытесняются (animalart.js)
const CR_SIZE = { henbuff: [22, 30, 11, 28], deer: [34, 37, 17, 34], rabbit: [18, 14, 9, 12], goat: [28, 26, 14, 23], packgoat: [28, 28, 14, 25], wolf: [32, 24, 16, 21], cart: [56, 38, 28, 33], horse: [36, 30, 18, 25], chicken: [16, 15, 8, 13], goose: [26, 24, 12, 21], elk: [46, 46, 23, 42], fox: [28, 20, 14, 17], duck: [22, 20, 11, 17] };

// Курица: белая, красный гребешок, семенит; noLegs — тело без ног (для куриной мести на накачанных ногах)
function drawChicken(c, f, peck, noLegs) {
  const step = f === null ? 0 : Math.sin(f / CR_N * Math.PI * 2);
  if (!noLegs) { line(c, -1, 9, -1 + step * 1.2, 13, '#e0a030', 0.6); line(c, 1, 9, 1 - step * 1.2, 13, '#e0a030', 0.6); }
  c.fillStyle = '#f0ece0'; c.beginPath(); c.moveTo(-5.4, 4); c.lineTo(-3.6, 7); c.lineTo(-6, 7.4); c.closePath(); c.fill();   // хвост
  ellipse(c, -0.4, 7, 4.2, 3, '#f4f0e6'); ellipse(c, -0.8, 7.6, 2.6, 1.6, '#d8d0c0');
  c.save(); if (peck) c.translate(1.8, 3.4);   // клюёт: голова вниз и вперёд
  ellipse(c, 2.8, 3.4, 1.8, 1.8, '#f4f0e6');
  ellipse(c, 2.6, 1.4, 1.1, 0.7, '#d83a24'); ellipse(c, 3.6, 4.8, 0.5, 0.7, '#d83a24');   // гребешок, бородка
  poly(c, [[4.4, 3.2], [5.8, 3.6], [4.4, 4.2]], '#e8a028');
  c.fillStyle = '#1a1210'; c.fillRect(3.1, 2.8, 0.5, 0.5);
  c.restore();
}

// Месть кур: у курицы вырастают комично накачанные человеческие ноги, и она пинает гнома.
// load: 'g0..g3' — ноги растут, 'k0..k5' — пинок (угол бедра a и сгиб колена b), 's' — стоит. Длина ног L игровых px
const HEN_KICK = [[-0.5, 0.9], [0.4, 1.0], [1.2, 0.4], [1.55, 0], [0.8, 0.8], [0.1, 0.3]];
function henBuffPose(load) {
  const t = load || 's', L = t[0] === 'g' ? [0.3, 0.55, 0.8, 1][+t[1] || 0] * 9 : 9, k = t[0] === 'k' ? HEN_KICK[+t[1] || 0] : [0.06, 0.16];
  return { L, a: k[0], b: k[1], ka2: t[0] === 'k' ? -0.12 : -0.06, kb2: 0.12, kick: t[0] === 'k' };
}
function drawHenBuff(c, load) {
  const P = henBuffPose(load), L = P.L, hipY = 28 - 3.4 - L, th = L * 0.5, sk = '#e8b088', skd = '#c88c68', w = Math.max(1.2, L / 9 * 3.2);
  const leg = (hx, a, b, col) => {
    const kx = hx + Math.sin(a) * th, ky = hipY + Math.cos(a) * th, ax = kx + Math.sin(a - b) * th, ay = ky + Math.cos(a - b) * th;
    line(c, hx, hipY, kx, ky, col, w); ellipse(c, hx + (kx - hx) * 0.45, hipY + (ky - hipY) * 0.45, w * 0.75, w * 0.95, col);
    line(c, kx, ky, ax, ay, col, w * 0.65); ellipse(c, kx + (ax - kx) * 0.32, ky + (ay - ky) * 0.32, w * 0.6, w * 0.75, col);
    ellipse(c, ax + Math.cos(a - b) * 0.9, ay, w * 0.75, w * 0.32, col);
  };
  leg(-1.3, P.ka2, P.kb2, skd);
  ellipse(c, 0, hipY - 0.3, 2.4, 1.4, '#e4ddd0');
  c.save(); c.translate(0, hipY - 9.4 - Math.sin(Math.max(0, P.a)) * 0.6); drawChicken(c, null, false, true); c.restore();
  leg(1.3, P.a, P.b, sk);
}

// Ручной питомец (кролик, утка): красный бантик на шее и посылка на спине.
// load — флаги через запятую: T (ручной), swim (плывёт), c:<товар> (несёт посылку)
function petFlags(load) {
  const fl = typeof load === 'string' ? load.split(',') : [];
  const cg = fl.find(x => x.startsWith('c:'));
  return { tame: fl.includes('T'), swim: fl.includes('swim'), cargo: cg ? cg.slice(2) : null };
}
function petGear(c, load, nx, ny, bx, by) {
  const fl = petFlags(load);
  if (fl.tame) {
    poly(c, [[nx, ny], [nx + 1.9, ny - 1.1], [nx + 1.9, ny + 1.3]], '#d83a3a');
    poly(c, [[nx, ny], [nx - 1.9, ny - 1.1], [nx - 1.9, ny + 1.3]], '#b02828');
    ellipse(c, nx, ny, 0.55, 0.55, '#f0d060');
  }
  if (fl.cargo && GOODS[fl.cargo]) {
    // холщовый узелок с товаром на спине
    ellipse(c, bx, by - 0.2, 2.5, 1.7, '#cdbb92');
    c.strokeStyle = 'rgba(60,40,20,0.7)'; c.lineWidth = 0.35; c.beginPath(); c.ellipse(bx, by - 0.2, 2.5, 1.7, 0, 0, 7); c.stroke();
    c.save(); c.translate(bx, by - 2.6); c.scale(0.34, 0.34); drawLoad(c, fl.cargo); c.restore();
  }
}

// Утка: крякающая кряква. На суше семенит, на воде сидит в круге ряби
function drawDuck(c, f, load) {
  const fl = petFlags(load);
  const step = f === null ? 0 : Math.sin(f / CR_N * Math.PI * 2);
  const dy = fl.swim ? 2.4 : 0;
  if (fl.swim) {
    c.strokeStyle = 'rgba(235,245,255,0.55)'; c.lineWidth = 0.5;
    c.beginPath(); c.ellipse(0, 12.6, 8 + step * 0.6, 2.3, 0, 0, 7); c.stroke();
    c.beginPath(); c.ellipse(0, 12.6, 5.6, 1.5, 0, 0, 7); c.stroke();
  } else {
    line(c, -1, 10.4, -1.4 + step * 1.3, 13, '#e08a24', 0.7); line(c, 1.2, 10.4, 1.6 - step * 1.3, 13, '#e08a24', 0.7);
    line(c, -2.4 + step * 1.3, 13, -0.4 + step * 1.3, 13, '#e08a24', 0.6); line(c, 0.2 - step * 1.3, 13, 2.4 - step * 1.3, 13, '#e08a24', 0.6);
  }
  c.save(); c.translate(0, dy);
  poly(c, [[-4.4, 7.2], [-7.6, 4.6], [-6.4, 9]], '#5a4630');                                   // хвост
  ellipse(c, -0.6, 8, 5.4, 3.5, '#8a6a46');                                                      // тело
  ellipse(c, 0.4, 9.2, 4.2, 1.9, '#cdbb98');                                                     // светлое брюшко
  ellipse(c, -1.4, 7.6, 2.6, 1.5, '#6e5436'); poly(c, [[-2.8, 8.4], [0.2, 8.5], [-1, 9.1]], '#3a5aa0');   // крыло с «зеркальцем»
  ellipse(c, 3.2, 4.8, 1.9, 1.2, '#f2eee6');                                                     // белое кольцо на шее
  ellipse(c, 4.4, 2.6, 2.1, 1.9, '#2f7040');                                                     // зелёная голова
  poly(c, [[6.2, 2.4], [9, 3.3], [6.2, 4.2]], '#e8b830');                                        // клюв
  c.fillStyle = '#10100c'; c.fillRect(4.8, 1.7, 0.6, 0.6);
  petGear(c, load, 3.2, 5.4, -1, 5.2);
  c.restore();
}

// Гусь: длинная шея, оранжевый клюв; в атаке шея вытянута вперёд, крылья растопырены
function drawGoose(c, f, attack, swim) {
  const step = f === null ? 0 : Math.sin(f / CR_N * Math.PI * 2);
  if (swim) {
    // плывёт: лап не видно, тело сидит в воде, вокруг расходятся круги
    c.save(); c.translate(0, 5.5);
    c.fillStyle = '#ece8e0'; c.beginPath(); c.moveTo(-8.4, 9); c.lineTo(-5, 11.6); c.lineTo(-8, 12.4); c.closePath(); c.fill();
    ellipse(c, 0, 12, 7, 4.2, '#f2eee6'); ellipse(c, -1, 12, 5, 2, '#d6d0c4');
    c.strokeStyle = '#f2eee6'; c.lineWidth = 2.4; c.lineCap = 'round';
    c.beginPath(); c.moveTo(5, 10); c.quadraticCurveTo(7.4, 6, 6.6, 2.6); c.stroke(); c.lineCap = 'butt';
    ellipse(c, 7, 2.2, 1.8, 1.5, '#f2eee6');
    poly(c, [[8.4, 1.8], [11, 2.6], [8.4, 3.2]], '#f08a20');
    c.fillStyle = '#1a1210'; c.fillRect(7.3, 1.6, 0.6, 0.6);
    // вода по «ватерлинии» и круги
    c.fillStyle = 'rgba(44,92,134,0.85)'; c.fillRect(-10, 13.4, 20, 4);
    c.strokeStyle = 'rgba(214,238,246,0.75)'; c.lineWidth = 0.6;
    c.beginPath(); c.ellipse(0, 13.6, 8.6 + step, 1.6, 0, 0, Math.PI * 2); c.stroke();
    c.strokeStyle = 'rgba(214,238,246,0.35)';
    c.beginPath(); c.ellipse(-2, 14, 11.5 + step * 1.4, 2.2, 0, 0, Math.PI * 2); c.stroke();
    c.restore();
    return;
  }
  line(c, -1.4, 15, -1.4 + step * 1.6, 20.4, '#e08a20', 0.9); line(c, 1.4, 15, 1.4 - step * 1.6, 20.4, '#e08a20', 0.9);
  ellipse(c, -1.4 + step * 1.6, 20.6, 1.4, 0.5, '#e08a20'); ellipse(c, 1.4 - step * 1.6, 20.6, 1.4, 0.5, '#e08a20');
  c.fillStyle = '#ece8e0'; c.beginPath(); c.moveTo(-8.4, 9); c.lineTo(-5, 11.6); c.lineTo(-8, 12.4); c.closePath(); c.fill();
  ellipse(c, 0, 12, 7, 4.2, '#f2eee6');
  ellipse(c, -1, 13, 5, 2.4, '#d6d0c4');
  if (attack) {
    // крылья вверх, шея вперёд-вниз, клюв раскрыт
    poly(c, [[-3, 9], [-6, 2], [1, 8]], '#e2ddd2', '#b6ada0', 0.3);
    poly(c, [[0, 9], [2, 1.6], [4, 8.6]], '#ece8e0', '#b6ada0', 0.3);
    c.strokeStyle = '#f2eee6'; c.lineWidth = 2.6; c.lineCap = 'round';
    c.beginPath(); c.moveTo(5, 10); c.quadraticCurveTo(8.6, 8, 10.6, 9.6); c.stroke(); c.lineCap = 'butt';
    ellipse(c, 11, 9.4, 1.9, 1.6, '#f2eee6');
    poly(c, [[12.4, 8.6], [15, 8.4], [12.6, 9.4]], '#f08a20'); poly(c, [[12.4, 9.8], [14.6, 10.8], [12.4, 10.4]], '#d87010');
    c.fillStyle = '#1a1210'; c.fillRect(11.2, 8.6, 0.6, 0.6);
    line(c, 10.2, 8.2, 11.8, 8.4, '#3a2a20', 0.4);   // злая бровь
  } else {
    c.strokeStyle = '#f2eee6'; c.lineWidth = 2.4; c.lineCap = 'round';
    c.beginPath(); c.moveTo(5, 10); c.quadraticCurveTo(7.4, 6, 6.6, 2.6); c.stroke(); c.lineCap = 'butt';
    ellipse(c, 7, 2.2, 1.8, 1.5, '#f2eee6');
    poly(c, [[8.4, 1.8], [11, 2.6], [8.4, 3.2]], '#f08a20');
    c.fillStyle = '#1a1210'; c.fillRect(7.3, 1.6, 0.6, 0.6);
  }
}

function crLegs(c, xs, top, len, f, col, w = 1.3) {
  xs.forEach((x, k) => {
    const sw = f === null ? 0 : Math.sin(f / CR_N * Math.PI * 2 + (k % 2 ? Math.PI : 0)) * 1.4;
    smoothLimb(c, [x, top], [x + sw * 0.4, top + len * 0.5], [x + sw, top + len], w, k < 2 ? shade(col, -0.3) : col);
  });
}

function drawGoatBody(c, f, col, pack, load) {
  const y0 = pack ? 2 : 0;
  crLegs(c, [-5, 4, -3.6, 5.4], 15 + y0, 7, f, shade(col, -0.1), 1.2);
  c.fillStyle = lingrad(c, 0, 9 + y0, 0, 17 + y0, [[0, shade(col, 0.15)], [1, shade(col, -0.25)]]);
  c.beginPath(); c.ellipse(0, 13 + y0, 8, 4.4, 0, 0, Math.PI * 2); c.fill();
  c.strokeStyle = 'rgba(40,30,20,0.5)'; c.lineWidth = 0.3; c.stroke();
  // шея, голова, рога, бородка
  c.fillStyle = col; c.beginPath(); c.moveTo(5, 11 + y0); c.quadraticCurveTo(8, 6 + y0, 9.6, 6 + y0); c.lineTo(10.6, 9 + y0); c.quadraticCurveTo(8, 11 + y0, 7, 14 + y0); c.fill();
  c.beginPath(); c.ellipse(10.6, 6.6 + y0, 2.6, 1.8, 0.3, 0, Math.PI * 2); c.fill();
  ellipse(c, 12.6, 7.4 + y0, 1, 0.8, shade(col, -0.25));
  c.fillStyle = '#1a1210'; c.fillRect(10.4, 5.6 + y0, 0.6, 0.6);
  c.strokeStyle = '#8a7a60'; c.lineWidth = 0.9; c.lineCap = 'round';
  c.beginPath(); c.moveTo(9.6, 5 + y0); c.quadraticCurveTo(8, 1.4 + y0, 6.2, 2.6 + y0); c.stroke();
  c.lineCap = 'butt';
  ellipse(c, 8.6, 6.4 + y0, 1.4, 0.6, shade(col, -0.2));
  c.fillStyle = shade(col, -0.15); c.beginPath(); c.moveTo(11, 8 + y0); c.lineTo(10.6, 11 + y0); c.lineTo(12, 8.4 + y0); c.fill();
  c.fillStyle = shade(col, -0.1); c.beginPath(); c.moveTo(-7.6, 11 + y0); c.lineTo(-9.4, 9.6 + y0); c.lineTo(-8, 12.6 + y0); c.fill();
  if (pack) {
    // вьючные сумки
    c.fillStyle = lingrad(c, 0, 10, 0, 18, [[0, '#9a6a3a'], [1, '#5a3a1a']]);
    rrect(c, -4.6, 10 + y0, 8, 6.4, 1.6); c.fill();
    c.strokeStyle = '#3a2410'; c.lineWidth = 0.4; c.stroke();
    c.fillStyle = '#c89226'; c.fillRect(-1, 12 + y0, 1, 1);
    line(c, -4, 9 + y0, 3, 9 + y0, '#5a3a1e', 0.8);
    if (load) { c.save(); c.translate(-0.6, 6.4 + y0); c.scale(0.7, 0.7); drawLoad(c, load); c.restore(); }
  }
}

function drawCreature(c, kind, f, load) {
  if (kind === 'chicken') { drawChicken(c, f, load === 'peck'); return; }
  if (kind === 'henbuff') { drawHenBuff(c, load); return; }
  if (kind === 'goose') { drawGoose(c, f, load === 'attack', load === 'swim'); return; }
  if (kind === 'duck') { drawDuck(c, f, load); return; }
  if (kind === 'goat') { drawGoatBody(c, f, '#d8d0c0', false); return; }
  if (kind === 'packgoat') { drawGoatBody(c, f, '#e4ddd0', true, load); return; }
  if (kind === 'deer') {
    const col = '#9a6a3c';
    crLegs(c, [-6, 5, -4.4, 6.6], 17, 12, f, col, 1.3);
    c.fillStyle = lingrad(c, 0, 10, 0, 20, [[0, shade(col, 0.15)], [0.7, col], [1, '#e8dcc8']]);
    c.beginPath(); c.ellipse(0, 15, 9, 4.6, 0, 0, Math.PI * 2); c.fill();
    for (let k = 0; k < 5; k++) ellipse(c, -4 + k * 2.2, 13 - (k % 2), 0.5, 0.4, '#f0e6d0');
    c.fillStyle = col; c.beginPath(); c.moveTo(6, 13); c.quadraticCurveTo(9, 6, 10.6, 5); c.lineTo(12, 7); c.quadraticCurveTo(9.6, 10, 8.6, 15); c.fill();
    c.beginPath(); c.ellipse(12, 5.4, 2.8, 1.8, 0.4, 0, Math.PI * 2); c.fill();
    ellipse(c, 14.4, 6.4, 0.7, 0.6, '#1a1210');
    c.fillStyle = '#1a1210'; c.fillRect(11.8, 4.4, 0.6, 0.6);
    c.strokeStyle = '#d8c8a8'; c.lineWidth = 0.7; c.lineCap = 'round';
    c.beginPath(); c.moveTo(11, 3.6); c.lineTo(9.6, -1); c.moveTo(10.2, 1); c.lineTo(8, 0); c.moveTo(9.8, -0.2); c.lineTo(11, -2.4);
    c.moveTo(12, 3.4); c.lineTo(13, -1); c.moveTo(12.6, 0.8); c.lineTo(14.6, 0); c.stroke();
    c.lineCap = 'butt';
    ellipse(c, -9, 13, 1.2, 1.6, '#f0e6d0');
    return;
  }
  if (kind === 'rabbit') {
    const hop = f === null ? 0 : Math.abs(Math.sin(f / CR_N * Math.PI * 2)) * 2.4;
    c.save(); c.translate(0, -hop);
    ellipse(c, 0, 8, 4.4, 3, '#9a8a74'); ellipse(c, 0.4, 9, 3, 1.8, '#c8bca8');
    ellipse(c, 3.8, 6, 2, 1.8, '#9a8a74');
    c.fillStyle = '#9a8a74'; c.beginPath(); c.ellipse(3, 2.4, 0.8, 2.6, -0.3, 0, Math.PI * 2); c.fill(); c.beginPath(); c.ellipse(4.2, 2.6, 0.8, 2.6, 0.1, 0, Math.PI * 2); c.fill();
    ellipse(c, 3.1, 2.6, 0.35, 1.8, '#e0b0a8');
    c.fillStyle = '#1a1210'; c.fillRect(4.6, 5.4, 0.5, 0.5);
    ellipse(c, -4.2, 7.4, 1.2, 1.2, '#f4f0e8');
    petGear(c, load, 3.2, 4.8, 0, 5.2);
    c.restore();
    return;
  }
  if (kind === 'elk') {
    // лось: тёмно-бурый, горбатый, на длинных светлых ногах, огромные плоские рога
    const col = '#5a3a22', sock = '#b0a088';
    crLegs(c, [-7, 6.4, -5, 8], 15, 14, f, sock, 1.5);
    c.fillStyle = lingrad(c, 0, 6, 0, 20, [[0, shade(col, 0.12)], [0.7, col], [1, '#3a2616']]);
    c.beginPath(); c.ellipse(0, 12, 11, 5.6, 0, 0, Math.PI * 2); c.fill();                    // туловище
    c.beginPath(); c.ellipse(5.6, 8, 6, 5, 0, 0, Math.PI * 2); c.fill();                      // горб на холке
    c.fillStyle = shade(col, -0.2); c.beginPath(); c.ellipse(-2, 15, 8, 2.2, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = col; c.beginPath(); c.moveTo(9, 7); c.quadraticCurveTo(13, 2, 15, 3); c.lineTo(17, 7); c.quadraticCurveTo(14, 10, 12, 14); c.fill();   // шея
    ellipse(c, 17.6, 5.8, 3.8, 2.4, col);                                                    // голова
    c.fillStyle = shade(col, 0.1); c.beginPath(); c.moveTo(18, 7); c.quadraticCurveTo(22, 9, 21, 11.6); c.quadraticCurveTo(18, 10.6, 16, 8); c.fill();   // нависающая морда
    ellipse(c, 21, 10.4, 1.2, 0.9, '#2a1a10');
    c.fillStyle = '#1a1210'; c.fillRect(17, 4.6, 0.7, 0.7);
    c.fillStyle = shade(col, -0.25); c.beginPath(); c.moveTo(15.6, 8); c.lineTo(15.2, 12.6); c.lineTo(17, 8.6); c.fill();                      // «серёжка» под горлом
    c.fillStyle = '#6a4a30'; c.beginPath(); c.moveTo(14.6, 3.4); c.lineTo(13.8, 0.6); c.lineTo(16, 3); c.fill();                                // ухо
    // рога: два плоских пятипалых «лопаты»
    const horn = (dx, flip) => {
      c.save(); c.translate(15.4 + dx, 3.2); c.scale(flip * 1.3, 1.3);
      c.fillStyle = '#c8b088'; c.strokeStyle = '#7a6444'; c.lineWidth = 0.5;
      c.beginPath(); c.moveTo(0, 0); c.lineTo(-1.2, -3.6); c.lineTo(-5, -5); c.lineTo(-3.2, -6.4); c.lineTo(-6.8, -8.6); c.lineTo(-3, -9); c.lineTo(-4, -11.6); c.lineTo(0, -9.4); c.lineTo(3, -11.2); c.lineTo(2.6, -7.6); c.lineTo(6, -7.4); c.lineTo(3.6, -4.6); c.lineTo(5, -2.2); c.lineTo(1.2, -2.8); c.closePath(); c.fill(); c.stroke();
      c.restore();
    };
    horn(-0.6, 1); horn(2, -1);
    c.fillStyle = shade(col, -0.1); c.beginPath(); c.moveTo(-10, 9); c.lineTo(-13, 11); c.lineTo(-10, 12.4); c.fill();                           // хвостик
    if (load) { c.save(); c.translate(20, 12); c.scale(0.45, 0.45); drawLoad(c, load); c.restore(); }
    return;
  }
  if (kind === 'fox') {
    // лиса: рыжая, чёрные «носочки», белая грудка, пушистый хвост с белым кончиком
    const col = '#d8782a';
    crLegs(c, [-4, 4, -2.6, 5.4], 9, 5, f, '#2a1c14', 1.1);
    c.fillStyle = lingrad(c, 0, 4, 0, 12, [[0, shade(col, 0.15)], [1, shade(col, -0.2)]]);
    c.beginPath(); c.ellipse(0, 8, 7, 3.2, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = col; c.beginPath(); c.moveTo(-6, 6); c.quadraticCurveTo(-13, 2, -13.4, 9); c.quadraticCurveTo(-9, 11, -6, 9); c.fill();         // хвост
    c.fillStyle = '#f6f0e4'; c.beginPath(); c.moveTo(-11.6, 4.4); c.quadraticCurveTo(-14.6, 6, -13.4, 9.4); c.lineTo(-11, 8); c.fill();            // белый кончик
    c.fillStyle = col; c.beginPath(); c.moveTo(4.6, 6.4); c.quadraticCurveTo(7, 2.6, 9, 3.4); c.lineTo(12.6, 5.4); c.lineTo(8.4, 7.8); c.quadraticCurveTo(7, 9.4, 5, 10.2); c.fill();   // голова
    c.fillStyle = '#f6f0e4'; c.beginPath(); c.moveTo(7, 8.4); c.lineTo(11.6, 6.2); c.lineTo(8.4, 9.6); c.fill();
    c.fillStyle = '#2a1c14'; c.beginPath(); c.moveTo(7.4, 3.6); c.lineTo(7.6, 0.4); c.lineTo(9.4, 3); c.fill();
    c.fillStyle = '#1a1210'; c.fillRect(12.2, 5.2, 0.8, 0.8); c.fillRect(9.6, 4.6, 0.6, 0.6);
    c.fillStyle = '#f6f0e4'; c.beginPath(); c.moveTo(6, 7.4); c.lineTo(8.4, 6.6); c.lineTo(7.6, 10.4); c.fill();
    if (load) { c.save(); c.translate(13, 8); c.scale(0.4, 0.4); drawLoad(c, load); c.restore(); }
    return;
  }
  if (kind === 'wolf') {
    const col = '#7a7470';
    crLegs(c, [-6, 5, -4.4, 6.6], 13, 8, f, col, 1.5);
    c.fillStyle = lingrad(c, 0, 6, 0, 16, [[0, shade(col, 0.1)], [1, '#4a4440']]);
    c.beginPath(); c.ellipse(0, 11, 9, 4.2, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = shade(col, -0.1); c.beginPath(); c.moveTo(-8, 9); c.quadraticCurveTo(-14, 8, -14, 13); c.quadraticCurveTo(-11, 11, -8, 12); c.fill();
    c.fillStyle = col; c.beginPath(); c.moveTo(6, 9); c.quadraticCurveTo(9, 5, 11.4, 6); c.lineTo(15.4, 8.4); c.lineTo(11.4, 10.4); c.quadraticCurveTo(9, 12, 7, 13); c.fill();
    c.fillStyle = shade(col, -0.25); c.beginPath(); c.moveTo(9.2, 6); c.lineTo(9.8, 2.6); c.lineTo(11, 5.6); c.fill();
    c.fillStyle = '#ffd060'; c.fillRect(11.6, 6.8, 0.7, 0.6);
    c.fillStyle = '#1a1210'; c.fillRect(15, 8, 0.8, 0.8);
    c.fillStyle = '#d8d0c8'; c.beginPath(); c.moveTo(7, 12); c.lineTo(9.6, 10); c.lineTo(9, 13); c.fill();
    if (load) { c.save(); c.translate(15.6, 10.6); c.scale(0.45, 0.45); drawLoad(c, load); c.restore(); }
    return;
  }
}

// The courier and the stable use the same authored bay horse. Coordinates
// are measured from the feet, on a half-world-pixel grid. Only render state
// is stored here. Neither the route nor the simulation clock is changed.
const CR_FRAMES = {horse:20, cart:20, deer:20, elk:20, fox:20, rabbit:20, goat:20, packgoat:20};
let CR_N = 12;
const crFrames = kind => CR_FRAMES[kind] || 12;

const HorseCartArt = (() => {
 const K=2;
 const C={ink:'#281822',
   iron:'#303039',steel:'#918478',metalHi:'#ffdd93',brass:'#ad693c',rope:'#c59864'};
 const half=n=>Math.round(n*2)/2;
 function rect(c,x,y,w,h,color){c.fillStyle=color;c.fillRect(half(x),half(y),Math.max(.5,half(w)),Math.max(.5,half(h)));}
 function poly(c,points,color){
   c.fillStyle=color;
   const top=Math.floor(Math.min(...points.map(p=>p[1]))*2)/2,bottom=Math.max(...points.map(p=>p[1]));
   for(let y=top;y<bottom;y+=.5){
     const edges=[],yy=y+.25;
     for(let i=0;i<points.length;i++){
       const a=points[i],b=points[(i+1)%points.length];
       if((a[1]<=yy&&b[1]>yy)||(b[1]<=yy&&a[1]>yy))edges.push(a[0]+(yy-a[1])*(b[0]-a[0])/(b[1]-a[1]));
     }
     edges.sort((a,b)=>a-b);
     for(let i=0;i+1<edges.length;i+=2){const x=Math.ceil(edges[i]*2)/2,end=Math.ceil(edges[i+1]*2)/2;if(end>x)c.fillRect(x,y,end-x,.5);}
   }
 }
 function band(c,a,b,width,color){
   const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy)||1,nx=dy/len*width/2,ny=-dx/len*width/2;
   poly(c,[[a[0]+nx,a[1]+ny],[b[0]+nx,b[1]+ny],[b[0]-nx,b[1]-ny],[a[0]-nx,a[1]-ny]],color);
 }
 function dot(c,x,y,color){rect(c,x,y,.5,.5,color);}
 function bolt(c,x,y){rect(c,x-.5,y-.5,1.5,1.5,C.iron);rect(c,x-.5,y-.5,1,1,C.brass);dot(c,x-.5,y-.5,C.metalHi);}
 // Bay horse, five projections in half-world pixels.
 const coats = {
   "palette": "AAAALRceQSEjVCokcTcqjEUuqFkywW882oxO9rVw/9uUHhIgKBQaIhkjMCEqQS4yWz45fVNBo3dS1JdXQTA5YEVIiWFXsoNo0p126MKj/+a8//nfEA0X///t55c5fDkZ",
   "S": [
     24,
     2,
     23,
     30,
     "AAAAAAAAAwAAAAAAAAAAAAAAAwAAAAAAAAAAAAAHBQAAAAAAAAAAAAUHAAAAAAAAAAAAAAgJBgAAAA4OAAAGCQYAAAAAAAAAAAAABwgDAg0QEREPAgIIAwAAAAAAAAAAAAAEBwMPDhIREA4PAwcEAAAAAAAAAAAADw4CEQ8RDw4NDg0NAg4AAAAAAAAAAAANDxEQDQYHGhkGEA0ODg0AAAAAAA8RERERERAHCBobGxkIBwUQDw4AAAAAABERDg8QHBwcGRsbGhwcHAURDwAAAAAAEA8QEAQcHRwHGxsHHB0cAw0OAAAAERISDxIOBB4cBQYaGwYFHB4DDw4AABAOEhISEA0GBwYFBhobBgQHBgUNDgAADg8OEBAODQQGBAQGGRsHBAMFBA0PAAAAEBAODxENAwUDBAUaGwYEAwUDDQ4AAA4PDxERDQ0CBAMEGBcZGRcEAwMNDw0ADg0REQ0CAQIDAwIWGRkYFhUDAg0NAAAADg4NDgECBAIVFRwcFhYWHBwVAgMAAA4ODQ4NAgUFAhYWHBwUFRccHBUDAwUADg0ODg0FBQYCFBQREBAVDxUUDwYEBAMADQ4ODgcIBgYDAgwQDw8PEAwHBwUFBAAAAwIFAgcIBwUCARYWFhACBwYIBAUDAAAFBAgIAggJBgMEBAQEBQYHCAkEBAUABAUEBgcCBgcFBQMFBAcIBQYJBAYEBQAFBQUFBgcCBgQEAwgGBQcFBggEBQQFAAQEBAUFBQYCAgUDBQUGBwUFBAUFBAQAAwQDBQQEBAQFAgIDBggGBAQEBAUDBAAABAMEBAMEAwUGBQMFBgYEBAQEBAMDAAACAwIFBgMDBAUEAgQFBAMEBQQCAgAAAAACAgYIBgMCAwMCAwMDAwYIBgIAAAAAAAICBQYHBQMCAgICAgMFBwYEAgAA"
   ],
   "SE": [
     13,
     2,
     43,
     43,
     "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABgAAAAAAAAAAAAMAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgEAAAAAAAAAAcGAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAHCQYAAAAAAAYIBgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADwAABAkDAg4NDwIEAwIAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADwAAExMNDQQFDhAREQ8PDg0CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABATEw8ODhENDxESDg8NDg0DBQQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADw8OAhIODw4NBggJChkaBwUFAAAAAAAAAAAAAAAAAAAAAAAAAAAADwAAEA8OEhIOEQ0GBwcHDAMaGxoGBAAAAAAAAAAAAAAAAAAAAAAAAAAAAA8RERASEhECDQ0EBgYcHBwFGhsbAhwAAAAAAAAAAAAAAAAAAAAAAAAAABAPDg8PEQMDDQ0DBQYHHB0cAwYbGxYDAAAAAAAAAAAAAAAAAAAAAAAAABISDw4OEQESDQIQBAUFBhweHwQEGhsYBAAAAAAAAAAAAAAAAAAAAAAAEBEPDg4NDRESEQ8NDgQGBwYFBQUDAwcbGgUAAAAAAAAAAAAAAAAAAAAAAA8ADg8QERESEQ0PDgQDBAgHBgUFAwQGGxsHAAAAAAAAAAAAAAAAAAAAAAAAABAREQICEQ0CDgMHBQQGBgUEBAQDBRobGAAAAAAAAAAAAAAAAAcICQkIDw8PDg0REQIQEAQJBwMEAwQEAwMEAwYZGxkXAAAAAAAAAAAABwgJCggJDw8ODQ0DAg0CEAIICQUGBAMEAwECFBUWGBoXFQAAAAAAAAAACAgHEwcGExEPDg4CAg0CEAQFCQcFBgQCBAMCFRQcHBYXHBQAAAAAAAAACAYGBgYEBgcGAwICAw0CAgQECAUHBQYEAwMCAhUWFBQQFBUQAAAAAAAEBQcGBQUEBgcHBwMCAhENDRAPBQgHBQQEBAMDAgACFRUPDhUUDAAAAAARDxMFBQQEBAgGBAcIAwMODQ4QBwgGBgcFBAQEAgMDAAwVEBAQDAAAAAARDg4RBAQEBAYGCAQHCAUEDg4PCAkJCAYGBAUEAwQDBAUGBAAAAAAAAAARDg4PDwQEBQQFBgQGCAYFBQQFBwYIBwYJCAYFBQQEAwUFCAYAAAAAAAAQDg8OEQ8EBQYEBAYEBQUGBQUEBgYGBwgGCAgGBQQFBAUFBQYGAAAAAAAAABAPEhEPBQUGBQMGBAUFBQUEAwYIBwUGBQYGBgQEBgQGBAQGBQIAAAAAAAASDxIRDwUGBwYDBQQEBQUFBAMGBgYFBAQFBQQEBQYEBgYEBQQCAAAAAAASDxIRDRAEBQYGBAMEBAQEBAQDBQUFBQQEBAQEBAcGBAYHBAQDAAAAAAARDg4OERAPBAQFBQQCAwQEBAQDAgQEBAQEBAMEAwUGBQMFBgQDAgAAAAAADw4QEQ0QDQQEBAQFAwICBAQDAwICAwMFCAcEAwMEBAMDBAQCAgAAAAAAAA4AEw8RDQ0DBAQFBAMCAQICBAMDAgMEBQcIBgMCAwMCAwMDBQUAAAAAAAAOABEOEQ8NBAUGBQQDAgICAgICAgIDBAQGBgYDAgICAgIDBQYDAAAAAAAAAA8QEQ4PDQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQEA4PDw0AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQEA4SDw8NAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADhASDw0PDQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAPDw0PDQ0AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADw4PDg0NAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA4ODw4NDQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAANAA8NDg0AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA8PDg0NAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEA4NDg0NDQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAANDg0ODg0AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAODg0AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA0AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=="
   ],
   "E": [
     7,
     2,
     63,
     45,
     "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAYAAAAABQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADAgEAAAFBwQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABgkGAwAGBAMAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA8REg8AAA4MBwcGAwIEBAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADw4QERITExERDg4PBAMNDxARDQ4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAODxESExAQDg0ODxARDwUGBgcHBQ8FAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABESExARDg0PERESEA0GBggICQgEGQQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAPEBAPDhMTDRARERAPDQUHBQYEBRwcHBkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAPDg4TExETEhIPDQ0NBgYHBAYFBBwdHBsaAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADwAREQ4QERIQDQ8NDwIEBgYGBQUGAxweHxobAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADg8ODxESEBINDw8ODgMFBgcHBAYGBgQEBQcbGQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAPEQ8QEA8SEg8PEREPAwUGBgQGCAcGBQQCAwcaGxcAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAPDQ8OEhIPDw8TEA4DBAYIBQMBBgYFBgQDAwUYGxoAAAAAAAAAAAAAAAAAAAAAAAAAAAUGBgYFAAAAAAAAAA4NEA4ODQ4PEhEQDgIECQgFBAMCAwUEBAMDAhcZGRUAAAAAAAAAAAAAAAAAAAAAAAYICQkJCggIBwYFBQAAAA4PDg4NDQ4SEBANDgsJCAUHAwMCBAMCAgECFRUWHAwVAAAAAAAAAAAAAAAAAAAFCQcICAkKCgkHBgUFBAUFDw4ODg0SEhIPEA0OCwQIBwcDAwMCAAEBAgIVFRUUHAwQAAAAAAAAAAAAAAAEAwUHCAkJCAgJCAcGAwQGBgUEEA8ODg0QEBAQDQ0LBAgHBAQCAwIBAAAADAIUFRUPEg4OAAAAAAAAAAATEQQCBAkJCAkHBgcGBQUEAwQFBgYGEREPDg4ODw0NDQsFBQUHBgUEAAEBAAAAAAAMFA8WEAAAAAAAAAAAERAPEwICCQkHBwcGBgUHBQQEAwQGBwgGExIREA8NDg0LCwYFBgcGBgYEAwEAAAAAAAAAAhYVDgAAAAAAAAAQDxMTEAIFBwgGBQUFBAYGBAQDBAUGBwYHCAcGEhEPDwUFBgcGCQYIBwYGAwEDAAAAAAAAAAAAAAAAAAAAAAAAExAQDQIGBgUFBgYEBAcGBQQDAwQFCAYHCQgIBgYGBgYFBQYJBgkGCAkDAQQDAAAAAAAAAAAAAAAAAAAAAAATERAODQIGBQQGBAcHBwcGBQQDAwQEBwYIBgcGBgYGBgUDBQYGBgkIBggHBQQEAwAAAAAAAAAAAAAAAAAAExAREhAODQIFBQYEBwgGBwYGBgQEAwQGBAUFBwYGBgYGBQUDBAYHBQYHBQYGBgQFBAAAAAAAAAAAAAAAAAAQEBAPEg4NDQIFBQUEBQcHBgYHBgUDAwQDBAQFBQUFBQUFBQQDBAYFBAcFBAUGBQQFAwAAAAAAAAAAAAAAAAAQDxASEA8NDQEFBQUEBAUGBggIBgQDBAQDBAQEBQUFBQUFBQQDBAUGBwYGBAQFBAQFAwAAAAAAAAAAAAAAAAAOEhIQDw0OEQEDBAUEBAUFBgYHBAQDAwQEAwMEBAQEBQQEBQQDAwQFBgUEBAQEAwUEAwAAAAAAAAAAAAAAAAAADhANDQ8RDQEBBQQFBAQEBQUFBAIBAgIEBAQDAwQCBAQDBAMCAgQEBAQDBQQDBAQDAAAAAAAAAAAAAAAAAAAQDQ0TDxIRDQEBAwQEBAQEBAUFAgECAgICAwICAQICAwIBAgICAwMDAwQGCQYCAwICAAAAAAAAAAAAAAAAAAATExMOEhEODQIBAwQEBAUFBQUCAgICAgAAAgIDAwQEBAMDAwMDAgMEBAUGBwYCAgIAAAAAAAAAAAAAAAAAABAPDw4SEQ4PDQEBBQUFBgcFBAICAgICAAAAAAAAAgICAgICAgICAgIFBgUGBgUCAgAAAAAAAAAAAAAAAAAAEA4PDRENDg4PDQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA4OEQ4NDxAPDQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA4RDw4NDxAPDQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA8QDw0NEA8PDgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEQ0RDw0REA8NDgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADw0QEBEQDQ8NAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADgAOEBAODw0NAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA0NDxEPDg0NAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAODw8ODQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAODg8NDgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQDw8NDQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAODQ0ODQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABANDQ4NDQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAODg0AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"
   ],
   "NE": [
     11,
     2,
     47,
     48,
     "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAwAAAAAAAACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAwIAAAAAAwQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEBIAAAACBwIAAAcGAwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAERAREA4NAAMGAwMEBgYEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA4QERMTEA8OEQQODQQDAwIAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAERITEBENDREQEA4PDg0OAgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAPAA8SDxAPDg0NEA8ODQMFBQQDAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA4PDw4ODg0RDQ8SDg0EBQYGBQMAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQEA4OEBAQEQ0PDg0NAgQFBwcFBAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAAEBAPERMSERENDg4NDgIEBQYJBwYFAgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADg8PDhAOERENDQ0SEQ4NAwUFBwgGBgUCAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAREBAODQ4NDQ0OEhEODQMEBgYHBgYFBQIAAAAAAAAAAAAAAAAAAAAAAAAAAAAADw8QDw4ODg0NDg4RDw0NBAUGBgYFBAMEAhcAAAAAAAAAAAAAAAAAAAAAAAAAAAAODw4NDg4NDQ4REQ0PDQMFBgQEBAMDAgQGFgAAAAAAAAAAAAAAAAASExIPEQgICAkJBw8ODQ0ODQ4PDwIHBAgGBQMDAgACAxUWAAAAAAAAAAAAAAAGCQgFBQcJCAkKCQgHBgUDAgIPDwIHBwQGCAUEAwIAAAwBFBAAAAAAAAAAAAAECQgGBAUICAkICAkGBwYFBAUEAwICAgcEBAgHBAMCAAAAABUVFQAAAAAAAAAABQcGBQQDBQcJCAgHCAYIBwUEBAUEBQQHAwMFBwQDAgAAAAAAAAwAAAAAAAAAAAQGBQYEAgIFBwgHBgYHBgYGAwQDBAcGBgUEBAgHBQYFAAAAAAAAAAAAAAAAAAAAEBAREA4ODQYJCAcGBgUFBQUDBAMECAcIBgUFBwUGBQYEAAAAAAAAAAAAAAAAAA4PEg8ODg0NBgYGBQUFBAUFBQQDAwUIBQcIBgYFBQYGBgYAAAAAAAAAAAAAAAAAExMPDQ4OEQ4FBgYFBAQEBQUGBQMDBQYFBgcGBgUFBQcGBgUAAAAAAAAAAAAAABMQDg0SDg4NDQUFBgUEBAUFBgYFAwQEBQUGBwYGBQQFBgcFBQAAAAAAAAAAAAARDg4ODxIOEQ0NBAUGBgQEBQUGBwYDBAQEBQYHBQUFBAQGBwUFAAAAAAAAAAAAEQ4PDhASDw4RDQ0EBQUGBgQEBQYHBwMFAwQFBQUFBQQDBAYGBQQAAAAAAAAAAAAODw4SEhEPEQ0ODQIFBAUGBQQEBQYGBQUDBQQEBQQEBAMEBQUEAwAAAAAAAAAAAAAAEBERERENDQ0OAQQFBAUGBAQEBAQFAgIDBAQEBAQDAgQEBAMAAAAAAAAAAAAAABATEREODQ0NDQ0CAgQFBAQEBAQEBQMCAgMDAwMDAwICAgQGAgAAAAAAAAAAAAATEhAODQ0ODg0NDQICAgUFBAUFBQQDAgICAgMDAwMCAgMEBgcDAAAAAAAAAAAAEQ8QDQ0ODQ4OEA0NAgICBgYFBggGAwICAgMDAwMCAgICBAUFBQAAAAAAAAAAABAPEA4NDg0NDw4QDQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEA0QDQ8NDQ4NEBENAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAOAA8ODg0OEBARDw0AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADw4ODRAPDREODgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAARDhAQDw4RDQ0OAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEQ4OEhEREQ0NAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAODxMSDw4NDg0AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQABASEQ4NDQ4ODQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA4QDhEODw0ODQ0NAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA8OEA4NDQ4NDQ4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADw0PDw4NDQ0AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAOAA8ODQ4NAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADg4NDw4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADg0AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAANAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"
   ],
   "N": [
     25,
     2,
     22,
     45,
     "AAAAAAAAAwAAAAAAAAAAAAMAAAAAAAAAAAAAAAcFAAAAAAAAAAUHAAAAAAAAAAAAAAAHCAIAAAAAAAIIBgAAAAAAAAAAAAAABgYEAwIODwIEBQYAAAAAAAAAAAAAAAMFBA0QEREPAwUEAAAAAAAAAAAAAAANDg0OEhEODw8ODQAAAAAAAAAAAAAADQ4PERANDhAPDw4NAAAAAAAAAAAAAA0PDw8NDg4REA8PDgAAAAAAAAAAAA4ODg4PDg0OEBEQERANAAAAAAAAAAAODQ0NEA0ODg0PDw0ODg8AAAAAAAAAAA4NDQ4ODQ0QEBENDQ4ODgAAAAAAAA4NDQ4ODQ4NDg4PDg0NDgAAAAAAAAACAgICAgIEAgICAgQEAwMAAAAAAAAAAgICAgIDBAMCAQECBAQCAwAAAAAAAgICBAUFBQUFBgQCAgICAwICAAAAAAQGBwgJCQcDBgYGBgYCAgICAAAAAAYJCAkKCQgGAwQICAcGCAMCAgAAAAUICAkIBgYGBgMEBwcIBwYHAgICAAAHBggGCQYDAwUGBgUGBwkGBQUCAwAEBgYHBwYGAwIFBQUGBQYICAUGAgIABQUGBgYFDwEPDxENBA8FBgYGBQMAAAYFBQUFBAENEBEQDg8NBAUFBQUDAAMHBQUEBAMODxEQDg4QDgMEBAQFBQAFBgUEBAQDDhAQDw4NDxAOBAQEBQYABQUEBAQDAw8RDg4QDw4PAgQEBAQGAAQFBAUFBAMODg0PEQ4NDgIEBQQEBQADBAQGBgQCDg0PEhENDg8CBAYFBAMAAAQEBQUEAg4QEhEODQ0PAwQGBQMAAAACBAQEAwMPEQ8ODg8NDgIDBAQDAAAAAwUEBAMEDw8ODQ8REA0CBAUFBAAAAAAAAAAAAA4PDg8OEQ4NAAAAAAAAAAAAAAAAAAAODQ4PDw4ODwAAAAAAAAAAAAAAAAAAAA0NDhAODg0AAAAAAAAAAAAAAAAAAAAODw8QDQ4PAAAAAAAAAAAAAAAAAAAADhAQDQ4NDwAAAAAAAAAAAAAAAAAADQ8RDg0OEA0AAAAAAAAAAAAAAAAAAA4QDw4NDhANAAAAAAAAAAAAAAAAAAAODw0ODxEODQAAAAAAAAAAAAAAAAAADQ0NDxAODQ0AAAAAAAAAAAAAAAAAAAAOEBAODQ0AAAAAAAAAAAAAAAAAAAAADg8QDg0NAAAAAAAAAAAAAAAAAAAAAAANDg4NDgAAAAAAAAAAAAAAAAAAAAAAAA4ODQ4AAAAAAAAAAAAAAAAAAAAAAAANDQANAAAAAAAAAAAAAAAAAAAAAAAAAA0AAAAAAAAAAAAA"
   ]
 };
 // In this table each joint is in texels, with the ground at y=50.
 // The back pair of legs paints first. Each tuple gives the shoulder or
 // haunch, resting foot, setback on the ground, and slot in the four-beat gait.
 const joints={
   E: [[28,27,2,3],[53,55,2,2],[23,18,0,1],[50,48,0,0]],
   SE:[[31,30,3,3],[46,46,2,2],[22,22,1,1],[37,37,0,0]],
   NE:[[22,20,2,3],[38,39,4,2],[46,46,2,0],[31,29,0,1]],
   S: [[30,29,4,3],[42,43,4,1],[31,33,0,2],[42,40,0,0]],
   N: [[32,33,4,0],[40,39,4,2],[30,30,0,1],[42,42,0,3]]
 };
 const masters=new Map(),painted=afLru(480000);
 function coat(view){
   if(masters.has(view))return masters.get(view);
   const [x0,y0,w,h,encoded]=coats[view],idx=atob(encoded),rgb=atob(coats.palette);
   const pixels=new Uint32Array(72*60);
   for(let j=0;j<w*h;j++){
     const n=idx.charCodeAt(j)*3;
     if(!n)continue;
     pixels[(y0+Math.floor(j/w))*72+x0+j%w]=rgb.charCodeAt(n)<<16|rgb.charCodeAt(n+1)<<8|rgb.charCodeAt(n+2);
   }
   masters.set(view,pixels);
   return pixels;
 }
 function gait(f){
   const t=f===null?0:f/crFrames('horse')*2*Math.PI;
   return {t,bob:Math.round(-.56+.64*Math.cos(2*t)),nod:Math.round(.88*Math.sin(2*t))};
 }
 const upperLeg=[0x25121b,0x391b21,0x592823,0x823c2a,0xa15431,0xc37747,0xf5b76d],
       lowerLeg=[0x22131d,0x33212b,0x432d32,0x5c3a36,0x845447,0xa87352,0xc38d66],
       feather=[0x2d1b25,0x61362b,0x8c5340,0xbc8261,0xe3b486,0xffdb9e,0xfff0cc];
 function leg(dst,view,i,f,bob){
   const [hip,rest,z,beat]=joints[view][i],far=i<2,hind=beat%2===1;
   const side=view==='E'?1:view.length===2 ? .73 : 0;
   const depth=view==='S'?1:view==='N'?-1:view==='SE' ? .68 : view==='NE'?-.68:0;
   const u=(f/crFrames('horse')+beat/4)%1,q=Math.max(0,(u-.6)/.4);
   const stride=f===null?0:(u<=.6?1-u/.3:-Math.cos(q*Math.PI))*5.4;
   const lift=f===null?0:Math.sin(q*Math.PI);
   const x3=Math.round(rest+side*stride+(1-side)*Math.sign(rest-36)*lift);
   const y3=50-z+Math.round(.46*depth*stride-lift*(hind?4.9:6.2));
   const y0=27+bob,y1=Math.round(y0+(y3-y0)*.46),y2=y3-5;
   // The fore knee folds forward. The hock of the hind leg points back.
   const x1=hip+.4*(x3-hip)+side*(hind?-1.4-lift:1+2.35*lift)
     +(1-side)*Math.sign(rest-36)*lift*1.65;
   const x2=x3-side*(hind?1.5:lift*1.65);
   // Follow the shoulder muscle into the carpus. The cannon is narrowest
   // just below the joint, then flares at the fetlock and feathered pastern.
   const ground=y3-2,tilt=Math.min(1.05,Math.abs((x2-x1)/Math.max(1,y2-y1))*.46);
   for(let y=y0;y<ground;y++){
     const upper=y<y1,ankle=y>=y2,knee=Math.abs(y-y1);
     const a=upper?(y-y0)/(y1-y0):ankle?(y-y2)/3:(y-y1)/(y2-y1);
     const x=upper?hip+(x1-hip)*a:ankle?x2+(x3-x2)*a:x1+(x2-x1)*a;
     const radius=(upper?2.16+(hind?2.82:2.34)*(1-a)**1.4:
       ankle?2.26+a*.65:1.88+tilt+.23*a)+(knee<=1 ? .62 : 0)-(far ? .24 : 0);
     const l=Math.round(x-radius),r=Math.round(x+radius);
     for(let j=l;j<=r;j++){
       const nearEdge=j-l,farEdge=r-j;
       const wool=y>=Math.max(y1+2,y3-8+((j+i)%3===1?1:0));
       const light=nearEdge===1||nearEdge===2&&y%4<2;
       const base=light?(wool||knee===1?6:5):farEdge===1?2:4;
       const shade=!nearEdge||!farEdge?0:Math.max(1,base-(far?2:0)-(y===y1+1?1:0));
       const ramp=wool?feather:y<y1-1?upperLeg:lowerLeg;
       dst[y*72+j]=ramp[shade];
     }
   }
   const toe=Math.round(1.6*side),heel=x3-3,tip=x3+2+toe;
   for(let dy=-2;dy<=0;dy++){
     const end=dy===-2?tip-1:tip,start=heel+(dy===-2?1:0);
     for(let x=start;x<=end;x++){
       let k=0x21121c;
       if(dy&&x!==start&&x!==end){
         const lit=x===heel+2;
         k=far?(lit?0x79564a:0x402934):lit?(dy===-2?0xdfb07e:0xa17963):x===end-1?0x49303a:0x694841;
       }
       dst[(y3+dy)*72+x]=k;
     }
   }
 }
 function horse(view,f){
   const key=view+'|'+f,previous=painted.get(key);
   if(previous)return previous;
   const src=coat(view),dst=new Uint32Array(72*60),{t,bob,nod}=gait(f);
   for(let i=0;i<4;i++)leg(dst,view,i,f,bob);
   const tailSway=f===null?0:Math.sin(t+.62)*(view==='N'?2.9:1.8);
   const isBack=view==='N',side=view==='E';
   // Project each row from the poll to the withers. The bit uses the same
   // nod. Tail locks swing later than the hips and pass over the rear legs.
   for(let y=2;y<48;y++){
     const row=y-Math.round(nod*Math.min(1,(y-2)/4,Math.max(0,(24-y)/8)));
     const fall=Math.max(0,y-25)/20;
     const sway=f===null?0:Math.round(tailSway*fall+Math.sin(2*t-fall)*fall*.56);
     for(let x=1;x<71;x++){
       const head=y<=15||y<24&&(view==='S'||x>(side?54:45));
       const col=src[72*(head?row:y)+x];
       if(!col)continue;
       const tail=y>=32||y>26&&(isBack?x>=33&&x<=38:x<(side?18:22));
       dst[(y+bob)*72+x+(tail?sway:0)]=col;
     }
   }
   const cv=mkCanvas(72,60),c=cv.getContext('2d'),im=c.createImageData(72,60);
   for(let i=72;i<dst.length-72;i++){
     let k=dst[i];
     if(!k&&i<72*(32+bob)&&i>=144&&(dst[i+1]||dst[i-1]||dst[i-72]||dst[i+72]))k=0x29121a;
     if(!k)continue;
     const j=i*4;
     im.data[j]=k>>16;im.data[j+1]=(k>>8)&255;im.data[j+2]=k&255;im.data[j+3]=255;
   }
   c.putImageData(im,0,0);
   return painted.set(key,cv);
 }
 // Separate profiles for the cart body, plus the wheel with its open spokes.
 // Source SHA-256 be549527b385cbc650a515f3d695ced476cb33fda09b845104058327b6806ff7
 const wagonArt = {
   palette:"AAAAHhMbKBUZMhwgQSAbSSceWiwgYzkgdDgjeUckkVApqFsqu2YsxnY414hC56JV/9iB//C3STMpVkk2ZVM7hWc8roJG2aJPJSgbNDogRUwhVlstcHQ3JiMpRTdAZ1BKkHBdtZFyXUU1",
   E:[50,23,"AAAACCAFAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQICwUAAAAABAoNDgsIAgAAAAAAAgICAgQAAAAAAAAAAAAABAQEBAQAAAACAgICAgIECw0OCgcAAAAECQsLCgcGCwsKCw0ODw8PDgwLDAwNDQ0MDA0PDw8PDg0LDQ8ODg4ODggJFQsJBgIAAAIECQoEAgYJCQgICAkKCgoKCQkKCgsKCgkJCAkJCQoKCAkJCQkICAgIBAQECQgCAAAAAAcODAQEAgICAgICBAQDBAQEBAQCAgQDAgICAgICAgICBAICAgQEAgIBBQQODQYAAAADCAsGAgICBAUEBAYGBgQGBgYGBAYGBgYGAgYGBgUEBgYGBQQGBgUFBAIEAgkLBgAAAAgODwgIAgQEBAQFBgYGBQcGBgYFCAYGBgYEBgYGBQYGBgYFBgYGBAQEAgMIDA8KCAMIDw8PDw0EAgICBAQEBAUDBQQEBAIFBAQEBAIEBAQEBAQEBAQEBAQEBAQCBQ4PDw4MBQUKCwsKBwYMDA0MCQkKCQwMDQ0NDQ4ODg4NDQ0NDAwNDQ0NDAsJCQoLDAsHCgoKCQcEAgQEBAQCCgwNDQ0NDQ0NDQ0NDg4XDg4ODg4ODg4ODg4ODg4NCw4NDQ0MDAoEBAQEAwIAByIJIgMHCAoKCgsLCwsKCgoKCwwMDAwMDAsLCwsLCwsMCwoJCwsKCgkICAUJCgcEAAAHCQoJAgQGBgQFBgQFBQYGBgcHBwYHBwcHBwcIBwcGBgYGBQQGBQUFBgUEBBUKBwQAAAUHEgcCBAYECgsNDgcKCAcHCAgHBwgICAgJCAgHBwcJCAgLCA8MCggEBgQCBxIGAwAAAgQEBgIGCAQKBgQLCgsEGRkZGhoaGRkZFAsJDQkJGRoZBQ0LDAUECAQIBgIGBAQBAAACCgoJAgkLBwQIDAsLChgaGxsbGxoaDwkXDg8PDwcaGxoZCQsLCggECAoKBAoIBgEAAAILCwoECQoGCA4MBgIYGhoaGhoJDwkODw8PDg4NBxoaGhoYGAQKDAgHCwgECwoIAQAAAwsLCgIGCAYLCwIZGRobGxsbGxIPDw8KDQ4LBgUZHBsbGhoZGRgKCQUJCQQLCggBAAACCwkJAggKBggKGAUODBkaGhoPDwoHCwsEBwkFGhoaGhoZDQ4HGAoIBgoIBAoIBgAAAAQIBwgCBwgEBQoIBgoKBBgZGQQCGBgCAhgYGRkZGRkZGBgKCgYKCwYGCAYECAYFAgAAEhUVFQQFCAYGBQgKCAQKCgsMDAwLDAwMDAwMDAwMDAwLCgUGCQgGBQYGBgcVFQkDAAAGCQsiAwgKCwsKCgoKCgoKCgoKCggICgsKCgsLCgoKCgkKCgoJCQoLCwoIBwkKBwIAABIiBgcDBQYHCAgICAgICQkJCAgICAgICAkJCAgJCggICAgICAgGBwgGBgUFBwYGAgAAAgQEBQIBAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAQIEBAMBAA=="],
   SE:[48,32,"AAAAAAAAAAAAAAAAAAAAAAACBQoLBgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAIHCw8PDAkCAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQGCAgIBQcGBQQCAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAGCQQAAAAEBggKDA4ODg0LBAYECwsIBAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAYLDwoHCAsNDg8OCwoIBgYGBAYDBgoNDgsGAAAAAAAAAAAAAAAAAAAAAAAAAAAABAoPEA4MCAwLCAcGBgYGBgUEAgUCBAYGCQwODAkFAAAAAAAAAAAAAAAAAAAAAAAAAgUJBwYFBAUGBgYHBgUEAgQEAgUCAgQFBgYHCw4OCwkCAAAAAAAAAAAAAAAAAAAAAQMEBQsMCQQFBAICBAQEBQYFAgQCBAQEAgQGBgcKDQ8NCQQAAAAAAAAAAAAAAAAAAQgHBAgNDg4MBwQEBgYGBgQEAgQCBAUFBQICBAYGBwgMDg0KBgAAAAAAAAAAAAAAAQUiBAgICQsXDw4KBQQEBAQDAgICBAQFBgQFBAQCBQYGBwoNDw0IBAAAAAAAAAAAAAIDAQQGCAgJCw4PDwwGAgICAQIBAgQEBQQGBgUFBAIEBgYGCQ0PDQkEBAgVBAAAAAIFAgYIBQUICQoKDg8PDgoDAgICAgIDBAIEBAYGBgQEAgQFBgYICwsICAsPCggAAAMGBAYFDQYHBQgICAoNDw8PCwYEBAICAgIDBAQFBQQGBQQCAgUGBQQKDA4QDw4GAAIHBAQGCwoECAkGBwgJCgsPDw8OCAQEAwECAwMDBAQEBQUFBAICBAQFBgsOCgkEAAMHBAgLCAsYGBgGCggFCAoKCg0PDw8LBQQDBQwgAgIEBAQEBwoMDg8PCgUIBAICAAIGBAgEAhgZGRkZGAUICQYGCAoKDA8PDgcICA0PDAoFCw0ODxAPDw4MCgQJCgUAAAIFAggCGBkaGgkNDAkYBAgKBwYICgoKCQoMDQ8QEA8KDw8PDw4NDAwLCQcJCgUAAAMSBAgGCgoZGgYNDg4JGxkYBgkGBQgIBgUICg8ODAsGCw0MDAwMDAsIBBIUIgQAAAMJBQYKCQoZGhgJDA0MDhkaGQIJCAoEBgQDAwkIBQQHCwwMDAkGBAQGAgIFBQIAAAIGBAYGBgYHGRkFDAwMDQ0HGhgLDAgKBQIHCRQJFgkICQYFBggJCggHBAYKCAAAAAACBAQGCAYICgkFGBgJDAwYGhkHCgYFBgMSBhUJCRQEBggKCgoKCgsLBggLCgAAAAAAAQECBAYHBggLCgYEBAkJGhoYBAsKBAQCBAkJEgIGCAoLDA0NDAsKBQgLCQAAAAAAAAAAAAECBQcGBgkLBxgGBRkZGAUMBAQEBQUICgYKDA0NDQwMCwoIBQgKCAAAAAAAAAAAAAAAAQIFBgcGCAsKBAQNCgEKCAQFBgsMDAYLDAwMDAwLCgkIBAYIBwUAAAAAAAAAAAAAAAAAAgUGCAYICggKBgQJBQQFBwsNDQYJCwwLCwoKCQgGBBMVIAUAAAAAAAAAAAAAAAAAAAACBAYICAYGCgoGAgQFBgsMDQYICgoKCAcICgwMCBoKFQQAAAAAAAAAAAAAAAAAAAAAAAIEBgYIBwYEBAMDBgsKCwUIBwcKDQ0MCggIBhIHBwMAAAAAAAAAAAAAAAAAAAAAAAAAAgIFBgcKCgMTBwkJFRUJDAwLCwoKCggFAgUFAwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgQGBgMSIhUgFRQGCQoKCAYEAwIAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAgIGCBQJCxQGBwYEAgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEDEgkHEhICAgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQQCAQAAAAAAAAAAAAAAAAAAAAAA"],
   NE:[50,32,"AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAgWCAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAUMDg8OCgcCAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgQGCQYEBAUEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABQgLCwUHBAoNDgwKCAMAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAECAwODAkGAgYEBggIDQ4PDQoGAgQMDQUAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQJCw4NCwcFBQQCBgQFBggICAkLDQoLCw4MCAgEAAAAAAAAAAAAAAAAAAAAAAAAAAcKDg4NCAYGBgQCAgIGBAIEBggHCAYGBQkMFw8LBwIAAAAAAAAAAAAAAAAAAAAABQkMDg0KBwYGBgQCBAQEAgUEBAUEAgQFBgYEAgQGCQQCAgAAAAAAAAAAAAAAAAACBgoODgwIBwYGBAQDBAMGBAQCBAIEBQYEBQQCBgoNDQkEBQUAAAAABggAAAAAAAAGCQ0ODAgGBgYEBAIEBgYFBAUEBAIEAgIEBAMGCg0ODQoIBgcHBAAABggPDQgGBAcKDA0MCgYGBgQCAgQFBgUFBQQCBAICAQICAggMDg8OCwoICAcEBAQCAAQODw8ODAoGDQ0LCAYGBgQCBAQGBgYFBAQEBAIEAgIBBQoODw8OCggICAYEBgQCBAIAAwkKIQsGBAIFBQYGBAIEBAYFBAUEBQQEBAICAQIECg4PDw0LCQkIBgYHBgwIBgUGAgAAAwUHBAsNDQsIBAICBAUEBQQEBAQEAgICAgQJDQ8PDgsKCQgGBggIBggKCQQEBgYDAAAFDCIECg0PDw8PDQkEBAQEBAQgCAICAgcNDw8PDAoJCggGBwoIBBgYBgwLCwYFBgMAAAUHFAQKCgsLDg8QDw8NCgYLDBALCAgKDw8NCwoKCAYICgkEBBgJGRoZAwIGCAUGAgAAAgQHAgQICwsLCwsNDw8LDg8PEA4MCwYJCgoIBgcJCQYYBwcPDQwZGhoZGAQIBAUCAAACCAgCBgUCBAcLCwsLCwYHCgwXCgYFBAgHBQkKBhgYGhkPDRcODBkaGQwKBwYFIgUAAAIKCwIKCgIEBAQFCAoLCgQGBgcEAwIEBgYHBxgaGhoVBQ4NDAsFGRkECwgKBRIIBAAAAgkLAgsMAwkKCgYGAgQHBBULFQcJBAgJDQoJGRobCQ8MDQwNCRkZBAkGBQYGBAYCAAACCQsECgsCCgsLDAoIBgYDFQkVBRIECAUKCgUaGhoEDQwLBBgYBwsKCAgIBgQEAwIAAAIICgIKCwQICgsMCwoHCgUFByIDAgIEDAoDGBobGgsJBAUFCgsJBwcIBgQCAQEAAAAABxUKAwgKBAoLCgoKCAkLBwoKCAQFBAsKGBgZGhkHBAUJCwoIBwgGBQMBAAAAAAAAAAASCRUECAcCBgkKCwsJCAsHCwwLBgUECwQZDQoYGQkLCggHCAgGBAIAAAAAAAAAAAAAAAULCQQKCgsJBwgKCQgHCgYMDAwGBQQKBQMKCggLCggIBwYFAwEAAAAAAAAAAAAAAAAABAcJAwgICgsNDQkGBAYIBgsLCwYEBAYKCgoECAgICAYEAgAAAAAAAAAAAAAAAAAAAAAAAgQBBAcJCgkJCgwLCQYFCQoKBQUCBAYGBggIBgUCAgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgIECAkKCgkKCwcWFRUiIgQKCQYGBgQCAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgUICAkHEhUVFQkHAgYGBAIAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACBQYSCgcUBgUCAwEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQQiCQkFBAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEDBAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=="],
   S:[36,25,"AAAAAAAGIAoEAAAAAAAAAAAAAAAAAAAAAAAABAkgBgMAAAAAAAAABAsODw4MCQcKCgoKCgsLCwsLCwoKCgkGDQ4PDQsEAAAAAAAAAgcICQkHAggLDAoLDAwNDQ4NDAsNCwoFBwgJCQcCAAAAAAAAAgQLDQwCAgUGBgcICAgJCAgICAYIBgYCBAkNDAQCAAAAAAAAAAQODgoCAgICAgICBAQCAgQCAgICAgICBAYPDgoAAAAAAAAAAAkODgYCAgQEBQYEBgYHBAYGBgIGBQQCAgUNDgwEAAAAAAAABA4PDQUCAgQFBQYFBgYHBAcGBgMGBQUCBAULDw4HAAAAAAAACg4PCQQDAgIEBAUEBQUGBAUEBAIFBAQCBAQIDw4LAAAAAAACCgsKBQICAgIDAwQCBAQEAgQEBAIEBAMCAgIGCgsKAgAAAAYKDw8ICAQCAQICAgICAgICAgICAgECAgIBAgMJCxANCAYABQ4PEA8ODQoBAgIEBAQFBQUFBQUFBAQEBAQDAgoPDw8ODQsFBAkLCwoKCQUJDQ0NDg4ODw8PDw8ODg4NDg0NCwULCwsKCgcDAgUGBgUFBAQLDQ0LCw0NDg4ODg4NDA0MDQ0NCwYFBQUFBAQCAAIUCRUbEgUICgsLCwsLCwsLCwsLCgoKCgoKCgYEFBUJIgMAAAQLCggJBgQGBwgICAgIBwgICQgICAgJCAkIBgQSCgkHCQMAAAIiBwcSBAIEBQUGBgYGBgYGBgYGBgYGBgQEBAIEBwUFBQIAAAAFBgYIBAQGBwgICQoKCgoKCgkICAgICAgIBgQECAYGBAEAAAAICgoKBAQGCAgJCAkJCQoKCgoKCQkICAgICAUFCwkKBgEAAAAICwoLBAUICQoLCwsLDAwMCwsLCwoKCgoKCAYFDAoKBgEAAAAICgoKBAQHCAgICAoLCwsMDAsLCwsLCwoICAYFDAkKBgEAAAIHCQgIBAQGBgYICAgKCgoKCAgICAgICAgIBgQECggIBgIAAAMWFQkVFAIGCAgICAkKCgoKCgoJCAkJCAgICAQVFRQJFQQAAAIVCQsTEgMICQkKCgoKCwsLCgoKCgoKCgkICAQUCQsJIgIAAAIJCQcHEgIGBggICAkICAgICAgICAkJCAgGBgIHCQcHBwIAAAADBAQEAwECAgICAgICAgICAgICAgICAgICAgEDAwMDAgIA"],
   N:[36,25,"AAAAAAAGCwoFAAAAAAAAAAAAAAAAAAAAAAAABgkWBgQAAAAAAAAAAwoNDw4MCQYKCgoKCgsLCwsLCwsKCgkGDQ4PDQsFAAAAAAAAAgYHCQkHBAgLDAoLCw0NDQ0NDAoMDAsFBwgJCQcEAAAAAAAAAAILDQ0CAgUGBgYICAgICAgICAcHBgYCBAgODAYCAAAAAAAAAAYODgsCAgICAgICAgICAgQCAgICAgICBAUODgsAAAAAAAAAAAoODwgCAgIEBAYEBQYGBAUGBgQEBQQCAgQNDg0EAAAAAAAABA4PDQYCAgMEBQYFBgYGBgYGBgQFBQUCBAQJDw4IAAAAAAAACg8PCQQCAgIEBAQEBQUFBAQEBAQEBAQCBAIIDg4LAgAAAAAECgsKBgQCAgICAwQCBAQEBAQEBAIDAwICAgIGCRYKBAAAAAgLDw4KCAUCAQECAgICAgICAgICAgICAgIBAgQLDA8LCAgABQ4PEA8ODgoCAgMEBAUGBgYGBgYGBQUEBQQEAgsPEA8ODQsEAwkKCwsKBwULDw8PDw8PEBAQEBAPDw8PDw8PDAYKCgoKCQcCAgUGBQUFBAUKCwsLCwsLCwwMDAwMCwsMDAwLCgYFBAUGBQMCAAQVFRUiBwUICQsLCwsLCwoLCwsKCgoKCgoICAUiCRUJBwMAAAQVCQkVIgIFBgUFBgUFBAQGBgUEBQUFBgYFBAIHCgkHCQUAAAISBQUFBw4XDAQGBwgICAgJCAkJCAgHBgQVFw4HBAUFBQIAAAAFCAgHBwsKCQIICAgICQkICAgICAgIBgQKCgkIBggIBQEAAAAHCgoJCQ0LCwIICQoKCgsLCwsKCgoICAYLDAwJCAkKBgEAAAAICwsKCQ0LCwQICgoLCwsLCwsLCwsKCQYLDAwJCAoKCAEAAAAHCgoKBwoLCgQHCAoKCgsLCwoKCgoICAYKCwoHCAoKBgEAAAQJCAgGBQoJCQIFBgYICAgICAgIBggIBgQHCQkHBwYIBwMAAAMWFRUVFAIFBwoKCwsLDA0NDQwLCwoKCgoIBQIiCxUVFQMAAAMVCQsJBwIICAgJCQkKCQgKCgoKCAgICAgIBgQiCQoIIgIAAAMKCQcHEgIGCAgICAgICAgGCAgICAgICAcGBQIHFAcaBwIAAAADAwMDAgEAAAAAAAAAAAAAAAAAAAAAAAAAAAEDAwMDAgAA"],
   rim:[40,40,"AAAAAAAAAAAAAAAAAAADAgQGBgYGBiISAwMCAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAIECSAgDxcXISEhISAVCAQCAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgUKIRcWFgsVIAwiFBUVFiEWIgMAAAAAAAAAAAAAAAAAAAAAAAAABBQhIQsKChUKCQoMBwoKCgoKFRYVEgMAAAAAAAAAAAAAAAAAAAACBSAhFgoKCgoKCgoHEgoKCgoJFRQUFRUiAwAAAAAAAAAAAAAAAAADEiEWFAoKCwoHBAICAwICAgMFIhQKCRQUFSIDAAAAAAAAAAAAAAACEhYVCgoKCQUCAgICBgcHBAICAQECBgoVCQcUIgIAAAAAAAAAAAAABCAWDQkJBQICAAAAAgkLCwcCAAAAAAICCAkWDRQiAgAAAAAAAAAAAyAVCQoHBAEAAAAAAAAJDQwIAgAAAAAAAQIHCQgGFQUAAAAAAAAAAhQgFQkHAgQFAgAAAAAACQ4MCAAAAAAAAwgIBBISCQkUAgAAAAAAAAUWCgkVAwQGCQgEAAAAAAkODQcAAAAABAoMCQYCIhQJFRICAAAAAAIVFQoKBQIFCAsNCQQAAAAIDgwHAgAABAoODAoHAgMUCQoVAwAAAAAEFgsKBwECAgYLDA4JBAAACAwLBwIAAAgPDQsIBAQCEhUUChIBAAACFRULCgMAAAAECAwMDAkEAAYLCgYCBAgODQsIBAAAAAIJCQkUAgAAAxYVCgkBAAAAAAQIDAwMCAIEBgYEAgcNDAsIBAAAAAACBgoJCgQAACIWCgoEAgAAAAAABAkLCggJFw8PDgkHCQoIBAAAAAAAAAQVCQoSAQAVCgkJAgAAAAAAAAAECAgLDw4WCwsMCgQGBAAAAAAAAAACFAkJIgECFQkJCQIAAAAAAAAAAAQHDgwVCwoJCQoJAgAAAAAAAAAAAgkJCRQCAiAKCiIEBggIBgYEBAQECwwKDhAPDAcJCgQEBAQFBQcKCQUHCRQUAgIVFQkHBAoNDg4ODg0LBQsKCw8RDw0KBgkFCAwODg4ODgwIBgkVFAIDFQ4KBgQJCwsMDAwLCAQLCQkMDw0KCAQJBQYKCwwMDAsKBwcLDQcCAhUGBgcECAoLCgoKCAgECgkFCAoJBgYFBwQEBwgICgoKCQYHCQYHAgIVIgkiAgQEBAICAgICAgcJBQcGBgYEBQcCAgICAgIEBAQCCQkiCQICCQoJCQICAAAAAAAAAAQDBwcEBAQEBQcDAgAAAAAAAAAAAgkUFCIBASIKChUDAAAAAAAAAAUKBgQJCQYFBgcEAgYFAAAAAAAAAAQVFAkSAQAEChQKBwIAAAAAAAYNCwgEAgMFBgQCAgYICwYEAAAAAAIiFQkUAwEAAgkJChUCAAAAAAgODAsHBAICBAQCAQIGCgsMBwIAAAACFRQJIgIAAAISCQkKEgIAAggODQsIBAAABgoIBAAABAcLDAwIBAADByAUCRIBAAAAAhUJCRUDAggNDQwKBAAAAAYLCgYAAAAECAwMDAgCBCAUCQkDAAAAAAESFAkUFAQLCwsJBAAAAAAHDAsGAAAAAAQJCwsKBRUVCRQSAgAAAAAAAhQUFBUHBgoJBgQAAAAACA0MBgAAAAAABAkKCAkVCQkiAgAAAAAAAAEDFBQiFQcFBAIAAAAAAAkMDAgAAAAAAAQEBQkWCQkJAwEAAAAAAAAAAQUiDQ0JIgICAAAAAAILDAsIAwAAAAADAwkVDQwHBQEAAAAAAAAAAAACEgcGBwoVIgMDAAACCwsKCAIAAAMDBxYVIgYGBQIAAAAAAAAAAAAAAAIEIgkiFAsWCQYDAggICAcCAwUJFhYUCSIiBQIAAAAAAAAAAAAAAAAAAgQJCRQUFBULFhUKByIJFRYWIBQJFBQiBAIAAAAAAAAAAAAAAAAAAAACAgcJFAkJCQkJChULCQkJCQkiCQkSAwIAAAAAAAAAAAAAAAAAAAAAAAABAxIJCQkUCQkLCwcJCQkJIhIDAgAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAgMSBwgJBgUiCSISBAICAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAQICAgICAgICAQEAAAAAAAAAAAAAAAAAAA=="]
 };
 const woodParts=new Map(),rollingRims=new Map();
 function body(view){
   const ready=woodParts.get(view);
   if(ready)return ready;
   const [w,h,src]=wagonArt[view],pal=atob(wagonArt.palette),idx=atob(src);
   const cv=mkCanvas(w,h),c=cv.getContext('2d'),im=c.createImageData(w,h);
   for(let p=0;p<w*h;p++){
     const n=idx.charCodeAt(p)*3;if(!n)continue;
     const j=p*4;
     im.data[j]=pal.charCodeAt(n);im.data[j+1]=pal.charCodeAt(n+1);im.data[j+2]=pal.charCodeAt(n+2);im.data[j+3]=255;
   }
   c.putImageData(im,0,0);
   woodParts.set(view,cv);return cv;
 }
 // Rotate the internal spokes about the axle. Keep the outside contact,
 // iron rim lighting and highlights stationary as the wheel turns.
 function rim(f,aspect,far){
   const key=(f??0)+'|'+aspect+'|'+far;
   const cached=rollingRims.get(key);
   if(cached)return cached;
   const [w,h,src]=wagonArt.rim,palette=atob(wagonArt.palette),idx=atob(src);
   const angle=(f??0)/crFrames('cart')*Math.PI,sc=Math.sin(angle),cc=Math.cos(angle);
   const H=far?19:22,W=Math.round(H*aspect);
   const cv=mkCanvas(W,H),q=cv.getContext('2d'),im=q.createImageData(W,H);
   for(let j=0;j<H;j++)for(let i=0;i<W;i++){
     let u=(i+.5)*2/W-1,v=(j+.5)*2/H-1;
     const r=Math.hypot(u,v);
     if(r>1)continue;
     const top=u*.6+v<0,outer=r>.69;
     let mul=far ? .59:1;
     if(!outer&&r>.245){
       const x=cc*u+sc*v;
       v=cc*v-sc*u;u=x;
     }
     const x=Math.floor((u+1)*w/2),y=Math.floor((v+1)*h/2);
     let id=idx.charCodeAt(y*w+x);
     if(outer){
       if(r>.92)id=1;
       else if(r>.845)id=top?32:30;
       else if(!id)id=6;
     }
     if(!id)continue;
     const p=(j*W+i)*4;
     im.data[p]=palette.charCodeAt(id*3)*mul;im.data[p+1]=palette.charCodeAt(id*3+1)*mul;
     im.data[p+2]=palette.charCodeAt(id*3+2)*mul;im.data[p+3]=255;
   }
   q.putImageData(im,0,0);
   rollingRims.set(key,cv);
   return cv;
 }
 function wheel(c,x,y,f,aspect=1,far=false){
   const cv=rim(f,aspect,far),w=cv.width/2,h=cv.height/2;
   const xx=half(x-w/2),yy=half(y-h/2);
   if(aspect<1){
     const dir=aspect<.5&&x<0?1:-1;
     c.drawImage(cv,xx+dir,yy,w,h);
     rect(c,x-1,y-.5,2,1.5,'#342128');
   }
   c.drawImage(cv,xx,yy,w,h);
   // Copper pins are a half-turn apart and follow the spokes.
   const t=(f??0)*Math.PI/crFrames('cart');
   if(!far&&aspect>.45)for(let s of [-1,1]){
     const a=x+s*Math.cos(t)*w*.39,b=y+s*Math.sin(t)*h*.39;
     dot(c,a,b,'#b57634');dot(c,a,b-.5,'#f1bd72');
   }
   if(!far){dot(c,x-.5,y-.5,'#ffde8e');dot(c,x,y,'#b8773b')}
 }
 function cargo(c,load,n,view){
   if(!load)return;
   const count=Math.min(5,Math.max(0,n??1));
   for(let i=0;i<count;i++){
     let x,y;
     if(view==='E'){x=-20+(i%3)*6.5;y=-17-Math.floor(i/3)*4.4;}
     else if(view==='S'){x=(i%2?1:-1)*6;y=-21-Math.floor(i/2)*3.9;}
     else if(view==='N'){x=-5.4+(i%3)*5.4;y=-11-Math.floor(i/3)*4.2;}
     else if(view==='SE'){x=-20+(i%3)*5;y=-21+(i%3)*2-Math.floor(i/3)*4.2;}
     else{x=-21+(i%3)*6;y=-16+(i%3)*2-Math.floor(i/3)*4.2;}
     c.save();c.translate(x,y);c.scale(.62,.62);drawLoad(c,load);c.restore();
   }
 }
 // Each view keeps its own rim line and deck height. The separate load
 // still uses the trading-post handoff positions in cargo().
 function box(c,view,x,y,load,n){
   const cv=body(view);
   c.drawImage(cv,x,y,cv.width/2,cv.height/2);
   cargo(c,load,n,view);
   if(!load||!n)return;
   // Show the near board in front of the bottom of the goods.
   if(view==='E'||view==='S'||view==='N'){
     const row=view==='E'?8:12;
     c.drawImage(cv,0,row,cv.width,cv.height-row,x,y+row/2,cv.width/2,(cv.height-row)/2);
   }
 }
 function profileWagon(c,f,load,n){
   wheel(c,-16,-7,f,.84,true);
   rect(c,-24,-8,20,2.5,'#21161b');rect(c,-24,-7,19,.5,'#60351f');
   rect(c,-17,-7,6,2,'#43241d');
   box(c,'E',-27,-19,load,n);
   band(c,[-6.5,-15.5],[-2.5,-15.5],2,'#372022');
   band(c,[-6.5,-16.5],[-2.5,-16.5],.5,'#c88044');
   if(typeof fpaDrawCartDriver==='function')fpaDrawCartDriver(c,-4,-16,'E',true);
   wheel(c,-14,-5.5,f);
 }
 function frontWagon(c,f,load,n,view){
   const back=view==='N';
   band(c,[-10,-5.5],[10,-5.5],2,C.ink);
   band(c,[-10,-6],[10,-6],.55,C.steel);
   if(!back)for(const sign of [-1,1]){
     const x=sign*7;
     band(c,[x,-13],[x,-5.5],2.55,C.ink);
     band(c,[x,-12],[x,-6],1.45,'#6d391e');
     band(c,[x-.5,-12],[x-.5,-6],.5,'#c27838');
     band(c,[x,-10],[sign*4,-6],1.25,'#4e231b');
     bolt(c,x,-6);
   }
   for(const x of [-10,10])wheel(c,x,-5.5,f,.32);
   if(back&&typeof fpaDrawCartDriver==='function')fpaDrawCartDriver(c,-3.5,-10,'N',true);
   box(c,view,-9,back?-14:-23.5,load,n);
   if(!back&&typeof fpaDrawCartDriver==='function')fpaDrawCartDriver(c,0,-21,'S',true);
 }
 function quarterWagon(c,f,load,n,view){
   const back=view==='NE';
   wheel(c,-22,back?-8:-10,f,.62,true);
   band(c,[-24,-6],[-4,-8],1.6,C.ink);
   band(c,[-24,-7],[-4,-9],.6,C.steel);
   box(c,view,-26,back?-19:-21.5,load,n);
   if(typeof fpaDrawCartDriver==='function')fpaDrawCartDriver(c,back?-2:-5,back?-13.5:-16,back?'N':'E',true);
   wheel(c,back?-14:-15,-5.5,f,.82);
 }
 // Fittings in horse-local half pixels. The pad follows the withers, the
 // bridle follows the head, and the shaft runs from the wagon to its tug.
 const tack={
   E: {origin:[11.5,0,.9],pad:[-1,-16.5],collar:[[4,-17],[7,-12],[8.5,-11]],
     brow:[11,-21],bit:[14.5,-17],shaft:[-3,-9.5],wrist:[-2.908,-17.036]},
   SE:{origin:[10,0,.9],pad:[-3,-16.5],collar:[[-.5,-17],[2,-12],[5,-11]],
     brow:[4,-21],bit:[8,-16.5],shaft:[-4,-11.5],wrist:[-3.908,-17.036]},
   NE:{origin:[10,-3,.9],pad:[1,-17],collar:[[3.5,-17],[5,-12],[6.5,-11]],
     brow:[7,-21],bit:[9.5,-17],shaft:[-4,-10.5],wrist:[-3.68,-14.41]},
   S: {origin:[0,1,.86],bit:[2.5,-16.5],ring:[5,-12],wrist:[1.68,-21.91]},
   N: {origin:[1.5,-10.5,.82],bit:[4,-16.5],ring:[5,-12],wrist:[1.68,-10.91]}
 };
 function clasp(c,x,y){
   rect(c,x-1,y-.5,2,1.5,'#2a171c');rect(c,x-.5,y-1,1,2.5,'#321c23');
   rect(c,x-.5,y-.5,1.5,1.5,'#985227');rect(c,x-.5,y-.5,1,1,'#dda24c');
   dot(c,x-.5,y-.5,'#ffe39e');dot(c,x,y,'#754024');
 }
 function leather(c,a,b,width=1.5){
   band(c,a,b,width,'#271520');
   band(c,[a[0]-.15,a[1]-.25],[b[0]-.15,b[1]-.25],width*.45,'#965738');
 }
 function shaft(c,a,b){
   band(c,a,b,1.8,'#25161d');
   band(c,[a[0],a[1]-.15],[b[0],b[1]-.15],.95,'#844725');
   band(c,[a[0],a[1]-.5],[b[0],b[1]-.5],.5,'#dca25f');
   for(const t of [.18,.27,.68,.78]){
     const x=a[0]+(b[0]-a[0])*t,y=a[1]+(b[1]-a[1])*t;
     band(c,[x-.35,y-.77],[x+.25,y+.75],.75,'#40251d');
     dot(c,x-.5,y-.5,'#c2864a');
   }
   clasp(c,...a);clasp(c,...b);
 }
 function saddle(c,x,y){
   c.save();c.translate(x,y);
   // Padded green cloth, raised leather cantle and a brass-bound belly strap.
   poly(c,[[-4,-.5],[-3,-1.5],[1,-.5],[3,-1],[3,4],[1.5,6],[-2.5,5.5],[-4,4]],'#27121c');
   poly(c,[[-3.5,.5],[2.5,.5],[2.5,4],[1,5.5],[-2,5],[-3.5,4]],'#b17131');
   poly(c,[[-3,1],[2,1],[2,3.5],[.5,5],[-2,4.5],[-3,3.5]],'#164543');
   band(c,[-2.5,2.5],[-1.5,4],.5,'#70a46e');
   band(c,[-3,1.5],[-3,3.25],.55,'#39725c');
   dot(c,-2,4,'#d79841');dot(c,1,3.5,'#d1a153');
   dot(c,-1.5,2.5,'#f4cb69');dot(c,-2,3,'#d08431');
   poly(c,[[-3.5,-1],[-2.5,-1],[0,0],[2.5,-1],[2,1.5],[-2,1.5],[-3.5,.5]],'#74311f');
   band(c,[-3,-.5],[-1,.5],.6,'#ef9847');band(c,[-1,.5],[2,0],.5,'#bf6128');
   leather(c,[.5,1],[.5,7.5]);clasp(c,.5,2);
   c.restore();
 }
 function reins(c,a,b){
   // A narrow strip of oxhide, with just enough sag to clear the neck.
   const middle=[(a[0]+b[0])/2,(a[1]+b[1])/2+Math.min(1.05,Math.abs(a[0]-b[0])*.055)];
   band(c,a,middle,.92,'#321c1b');
   band(c,middle,b,.92,'#321c1b');
   band(c,a,middle,.5,C.rope);band(c,middle,b,.5,C.rope);
 }
 function cart(c,view,f,load,n){
   const spec=tack[view],{origin:[ox,oy,scale],wrist}=spec;
   const {bob,nod}=gait(f);
   // Use exactly the same snapped bounds to project the fittings and the coat.
   const x0=half(ox-18*scale),y0=half(oy-25*scale),w=half(36*scale),h=half(30*scale);
   const fit=([x,y],head=false)=>[half(x0+(18+x)*w/36),half(y0+(25+y+(bob+(head?nod:0))/2)*h/30)];
   const drawHorse=()=>c.drawImage(horse(view,f),x0,y0,w,h);
   if(view==='S'||view==='N'){
     const back=view==='N';
     if(!back)frontWagon(c,f,load,n,view);
     drawHorse();
     for(const sign of [-1,1]){
       const fitSide=([x,y],head)=>fit([sign*x,y],head);
       const ring=fitSide(spec.ring),bit=fitSide(spec.bit,true);
       shaft(c,[sign*(back?6.5:6),back?-9:-17],ring);
       leather(c,fitSide([5.5,-15]),ring,1.5);
       if(back){
         leather(c,fitSide([5,-15]),fitSide([2,-16]));
       }else{
         leather(c,ring,fitSide([0,-10]));
         leather(c,fitSide([3.5,-21],true),bit,1);
       }
       clasp(c,...ring);clasp(c,...bit);
     }
     if(back)frontWagon(c,f,load,n,view);
     else{
       leather(c,fit([-2.5,-16.5],true),fit([2.5,-16.5],true),1);
       clasp(c,...fit([0,-10]));
     }
     for(const sign of [-1,1]){
       const bit=fit([spec.bit[0]*sign,spec.bit[1]],true);
       const hand=[(back?-3.5:0)+wrist[0]*sign,wrist[1]];
       reins(c,hand,bit);
     }
     return;
   }
   const side=view==='E';
   if(side)profileWagon(c,f,load,n);
   else quarterWagon(c,f,load,n,view);
   const [top,ring,breast]=spec.collar.map(a=>fit(a)),bit=fit(spec.bit,true),brow=fit(spec.brow,true);
   const pad=fit(spec.pad),tug=fit([spec.pad[0]+.5,-12]);
   band(c,[-3,-12],[ring[0],ring[1]-1.5],1.3,'#392127');
   drawHorse();
   saddle(c,...pad);
   leather(c,top,ring,2.5);leather(c,ring,breast,2.1);
   const inner=[top[0]-.75,top[1]+.5];
   band(c,inner,[ring[0]-.65,ring[1]],.65,'#d39450');
   dot(c,top[0],top[1],'#efd38a');
   const cheek=[brow[0]+.5,bit[1]-1];
   leather(c,brow,cheek,1.15);leather(c,cheek,bit,1);
   leather(c,bit,[bit[0]+1.5,bit[1]-1.5],1);
   clasp(c,...bit);
   // Both the tug and its collar trace meet the same end of the wooden shaft.
   shaft(c,spec.shaft,tug);
   leather(c,tug,ring,1.25);
   clasp(c,...tug);clasp(c,...ring);
   reins(c,wrist,bit);
 }
 const mirrored={SW:'SE',W:'E',NW:'NE'};
 const headings=new WeakMap(),octants=['E','SE','S','SW','W','NW','N','NE'];
 function heading(actor,moving,pen=false){
   const last=headings.get(actor);
   let view=last?.view||(actor.vdir==='N'||actor.vdir==='S'?actor.vdir:actor.face<0?'W':'E');
   if(moving){
     const path=actor.action?.path,point=path?.[actor.action.i||0];
     let dx=pen?actor.tx-actor.x:point?point[0]+.5-actor.x:0;
     let dy=pen?actor.ty-actor.y:point?point[1]+.5-actor.y:0;
     if(Math.abs(dx)+Math.abs(dy)<.025&&last){dx=actor.x-last.x;dy=actor.y-last.y;}
     if(Math.hypot(dx,dy)>.025)view=octants[(Math.round(Math.atan2(dy,dx)*4/Math.PI)+8)%8];
   }
   if(!last||last.x!==actor.x||last.y!==actor.y||last.view!==view)
     headings.set(actor,{x:actor.x,y:actor.y,view});
   return view;
 }
 function sprite(kind,f,load,n,view){
   const [w,h,ax,ay]=CR_SIZE[kind],v=mirrored[view]||view;
   const cv=mkCanvas(w*K,h*K),c=cv.getContext('2d');
   c.imageSmoothingEnabled=false;c.setTransform(K,0,0,K,ax*K,ay*K);
   if(mirrored[view])c.scale(-1,1);
   if(kind==='horse')c.drawImage(horse(v,f),-18,-25,36,30);else cart(c,v,f,load,n);
   cv.fine=K;
   return cv;
 }
 return {sprite,heading};
})();

function creatureKey(kind, f, load, n = 1, view = 'E') {
  return kind + '|' + f + '|' + (load || '') + '|' + n + '|' + view;
}
function creatureSprite(kind, f, load, n = 1, view = 'E') {
  if (typeof WoodlandArt !== 'undefined' && WoodlandArt.has(kind)) return WoodlandArt.sprite(kind, view, f == null ? 'idle' : 'walk', f ?? 0, load, n);
  const key = creatureKey(kind, f, load, n, view);
  let cv = CR_CACHE.get(key);
  if (cv) return cv;
  const [w, h, ax, ay] = CR_SIZE[kind];
  if (kind === 'horse' || kind === 'cart') return CR_CACHE.set(key,HorseCartArt.sprite(kind,f,load,n,view));
  CR_N = crFrames(kind);
  // перенос так, чтобы копыта/колёса стояли в точке (ax, ay)
  const oy = ay - { henbuff: 28, packgoat: 24, goat: 22, deer: 29, wolf: 21, rabbit: 11, chicken: 13, goose: 20.6, elk: 29, fox: 14, duck: 13 }[kind];
  const paint = c => drawCreature(c, kind, f, load);
  if (afFine()) cv = AK_CR[kind] && view === 'E' ? AK_CR[kind](f, load, n) : afVec(w, h, ax, oy, paint);   // мелкий пиксель ×3: ручной пиксель-арт (animalpx.js) или вектор, сведённый втрое детальнее
  else { const [c2, c] = mkSprite(w, h, 3); c.translate(ax, oy); paint(c); cv = c2; }
  CR_CACHE.set(key, cv);
  return cv;
}

// Нарисовать зверя/упряжку ступнями в точке (px, py)
function drawCreatureAt(c, kind, px, py, face, moving, phase, load, n, view = 'E', actor = null) {
  if (typeof WoodlandArt !== 'undefined' && WoodlandArt.has(kind)) return WoodlandArt.draw(c, kind, px, py, face, moving, phase, load, n, view, actor);
  if (kind === 'chicken' && load && load[0] === 'B') { kind = 'henbuff'; load = load.slice(1); moving = false; }   // месть кур: на накачанных ногах
  const f = moving ? Math.floor(phase * crFrames(kind) / 4) % crFrames(kind) : null;   // период шага прежний (4), кадров больше
  // Волк выбирает кадр и очередь в creatureSprite. В CR_CACHE лежит и старая поза для замера силуэта.
  const key = kind === 'wolf' ? null : creatureKey(kind, f, load, n, view);
  let spr = key && CR_CACHE.get(key);
  const rig = kind === 'horse' || kind === 'cart';
  if (!rig && kind !== 'wolf' && !spr && R.inFrame && R.cam.z <= 1 && spriteDefer('creature:' + key, () => creatureSprite(kind, f, load, n, view))) {
    for (let phase = 0; phase < crFrames(kind) && !spr && f !== null; phase++) {
      spr = CR_CACHE.get(creatureKey(kind, phase, load, n, view));
    }
    if (!spr) return;
  }
  spr ||= creatureSprite(kind, f, load, n, view);
  const [w, h, ax, ay] = CR_SIZE[kind];
  c.fillStyle = 'rgba(10,8,4,0.3)';
  c.beginPath(); c.ellipse(px + 1, py, w * 0.32, 2.2, 0, 0, 7); c.fill();
  if (rig) {
    c.save(); c.imageSmoothingEnabled = false;
    c.translate(Math.round(px), Math.round(py));
    if (face < 0) c.scale(-1,1);
    c.drawImage(spr,-ax,-ay,w,h);
    c.restore();
    return;
  }
  c.imageSmoothingEnabled = !spr.fine;
  if (face < 0) { c.save(); c.translate(px, py); c.scale(-1, 1); afBlit(c, spr, -ax, -ay, w, h); c.restore(); }
  else afBlit(c, spr, px - ax, py - ay, w, h);
  c.imageSmoothingEnabled = R.smooth;
}
