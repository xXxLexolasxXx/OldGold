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
const CR_FRAMES = {horse:20, cart:20};
let CR_N = 12;
const crFrames = kind => CR_FRAMES[kind] || 12;

const HorseCartArt = (() => {
 const K=2;
 const C={ink:'#302b24',deep:'#46392b',shade:'#654b34',coat:'#8b6541',mid:'#a97d4e',
   light:'#c69b63',shine:'#dfbc80',mane:'#342b24',maneMid:'#50402d',maneHi:'#786044',
   hoof:'#34352d',hoofHi:'#77765e',cream:'#d4c39d',woodDark:'#503b29',wood:'#89603a',
   woodMid:'#b08049',woodHi:'#d0a367',woodEdge:'#e2bd7e',iron:'#3d4c43',steel:'#748574',
   metalHi:'#b1bba0',brass:'#b1965d',rope:'#b7a77a'};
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
 function taper(c,a,b,wa,wb,color){
   const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy)||1,nx=dy/len/2,ny=-dx/len/2;
   poly(c,[[a[0]+nx*wa,a[1]+ny*wa],[b[0]+nx*wb,b[1]+ny*wb],
     [b[0]-nx*wb,b[1]-ny*wb],[a[0]-nx*wa,a[1]-ny*wa]],color);
 }
 function dot(c,x,y,color){rect(c,x,y,.5,.5,color);}
 function bolt(c,x,y){rect(c,x-.5,y-.5,1.5,1.5,C.iron);rect(c,x-.5,y-.5,1,1,C.brass);dot(c,x-.5,y-.5,C.metalHi);}
 function grain(c,x,y,length=4){
   band(c,[x,y],[x+length,y-.25],.5,C.woodDark);
   band(c,[x+.5,y-.5],[x+length-1,y-.75],.5,C.woodHi);
 }
 function leafCarving(c,x,y,mirror=1){
   poly(c,[[x-2*mirror,y],[x-1.5*mirror,y-1.5],[x+.5*mirror,y-2.5],
     [x+2.5*mirror,y-2],[x+2*mirror,y],[x+.5*mirror,y+1]],C.woodDark);
   poly(c,[[x-1.5*mirror,y-.25],[x-.75*mirror,y-1.25],[x+1.5*mirror,y-2],
     [x+1.5*mirror,y-.25],[x+.25*mirror,y+.5]],C.woodHi);
   band(c,[x-1.5*mirror,y+.5],[x+1.5*mirror,y-1.5],.5,C.woodEdge);
 }

 const SHAPES={
   E:{
     outline:[[-11,-14],[-10,-17],[-7,-18],[-3,-16.4],[.5,-16.5],[3.5,-19],[5.5,-19.5],[7.5,-21],
       [8.8,-22],[9.3,-24],[10.2,-23.5],[11.5,-24],[12.2,-23],[12,-21.5],[14,-21],
       [15.8,-19],[17,-17.8],[17.2,-16],[15.5,-15],[12,-16],[11,-18],[10,-17],
       [9,-13],[8,-10],[5,-8.3],[0,-8],[-4,-8.5],[-8,-8],[-10,-10.5]],
     base:[[-10,-14],[-9,-16.5],[-6.5,-17],[-2,-15.5],[3,-16.5],[6,-15.5],[8,-20.5],
       [10.5,-22.5],[11.5,-21],[13.8,-20.2],[15.5,-18],[16.3,-16.4],[15.2,-15.8],
       [12.5,-16.8],[10.7,-19],[9,-16],[8,-12],[6.5,-9.3],[1,-9],[-4,-9.5],[-8,-9],[-9.5,-11]],
     planes:[
       [[[-9.5,-15.5],[-7.5,-16.6],[-4,-16.4],[-2.5,-14],[-4,-11],[-7.5,-10],[-9,-12]],C.mid],
       [[[-3.5,-15],[1,-15.7],[5,-15],[6.2,-12],[4,-10.5],[-1,-10],[-3.7,-12]],C.coat],
       [[[3.4,-15.8],[6,-16],[8,-20.4],[10,-21.5],[9.2,-18],[7.8,-13],[6.7,-10.7],[5,-10.3]],C.mid],
       [[[5.7,-15.5],[7,-16.5],[8.4,-19.7],[9,-19.5],[8.1,-15],[6.7,-12.2],[5.7,-12]],C.light],
       [[[-7.9,-16.2],[-5.7,-16.4],[-4.5,-15.5],[-5.8,-14.6],[-8,-14.4]],C.light],
       [[[-8,-10.5],[-5.5,-10],[-3,-11],[-.5,-9.5],[4.5,-9.5],[6.8,-10.6],[5,-8.8],[0,-8.5],[-4,-9],[-8,-8.6]],C.shade],
       [[[11.2,-21],[12.5,-20.5],[15,-18.5],[16,-17],[14.5,-16.5],[12.2,-17.5]],C.light],
       [[[12.9,-18],[15.7,-17.8],[16.5,-16.4],[15.2,-15.7],[12.5,-16.7]],'#9b8463'],
     ],
     mane:[[8.7,-22.4],[7.3,-21],[5.9,-18.3],[4.2,-17],[5.4,-15.6],[6.7,-16.4],[7.8,-18.7],[8.2,-20.5],[9.6,-21.2]],
     hairs:[[7.7,-21,6.3,-18.4],[7.9,-20.3,6.9,-17.3],[6.9,-18.5,5.3,-16.6]],
     details:[[-7.7,-13.7,2,.5],[-6.5,-12.4,1.3,.5],[-3.2,-15.4,2,.5],[.5,-13.7,2.5,.5],
       [1.5,-12.2,1.5,.5],[3.7,-14.8,1,.5],[6.9,-14.4,.6,1.5],[8.3,-18.8,.5,1.5]],
     hips:[[-7.3,-11.3,true,true],[5.4,-12.1,false,true],[-8,-11.3,true,false],[6.1,-12.5,false,false]],
   },
   SE:{
     outline:[[-10,-13],[-9,-16],[-6.5,-17.5],[-3,-17.3],[1,-16.7],[4,-17.7],[5.2,-21.3],
       [6,-23],[5.8,-24],[7.3,-23.9],[8.5,-24],[9.3,-23],[9,-21.7],[10.2,-20.4],
       [11.8,-18],[12,-16.1],[10.2,-14.7],[7.9,-15.2],[6.8,-17.1],[6.5,-14.3],
       [7.8,-11.6],[6.1,-8.8],[3.5,-7.5],[0,-8.3],[-4,-8],[-8,-9],[-10,-11]],
     base:[[-9,-13],[-8.3,-15.5],[-6,-16.5],[-2.5,-16.1],[1,-15.7],[4.7,-16.5],[6.3,-21],
       [7.5,-22.5],[8.6,-21],[9.5,-20],[10.8,-17.6],[10.9,-16.3],[9.9,-15.5],
       [8.1,-16],[6.2,-18.2],[5.6,-14.3],[6.5,-11.5],[5.3,-9.4],[3.4,-8.6],
       [0,-9.2],[-4,-9],[-7.4,-10],[-9,-11.6]],
     planes:[
       [[[-8.2,-15],[-6,-16],[-3.5,-15.6],[-2.7,-13],[-4,-10.1],[-7,-10.3],[-8.5,-12]],C.mid],
       [[[-2.5,-14.7],[1.2,-15.1],[3.8,-14.2],[4.4,-11],[2.4,-9.1],[-1,-10],[-3,-12]],C.coat],
       [[[3.5,-15.5],[5,-17],[6.7,-21.1],[7.7,-21.2],[6.5,-17.7],[5.5,-13],[6.1,-10.9],[4.7,-10.2]],C.light],
       [[[-6.7,-15.8],[-4.6,-15.6],[-3.7,-14.4],[-5.1,-13.3],[-7.2,-13.7]],C.light],
       [[[7.6,-21],[9.1,-20],[10.8,-17.7],[10.5,-16.3],[8.2,-16.5],[7.2,-18.3]],C.light],
       [[[8,-17.4],[10.8,-17.5],[11.3,-16.2],[10,-15.3],[8,-15.9]],'#a38a66'],
       [[[-7.8,-10.2],[-4,-9.5],[-1.5,-10.7],[2.5,-9.4],[5,-9.7],[3.4,-8.1],[0,-8.8],[-4,-8.5]],C.shade],
     ],
     mane:[[6,-22.3],[5,-20.9],[3.7,-18.6],[2.7,-17],[4,-15.6],[5.2,-17.2],[6,-20.3],[7.4,-21.5]],
     hairs:[[5.6,-21.3,4,-18.1],[5.6,-19.9,4.7,-16.8],[4.6,-18.9,3.6,-17]],
     details:[[-6.7,-13.3,1.5,.5],[-5.3,-11.7,1,.5],[-2.8,-15.6,1.5,.5],[.2,-13,1.5,.5],
       [1.5,-11.4,1.5,.5],[4.8,-14,.5,1.6],[6.4,-19.9,.5,1]],
     hips:[[-6.8,-11.4,true,true],[2.8,-12.6,false,true],[-4.5,-11.1,true,false],[6.1,-12.4,false,false]],
   },
   NE:{
     outline:[[-11,-12.7],[-9.5,-16],[-6,-18],[-2,-17.6],[2,-16.5],[5.3,-18.7],[6,-21.2],
       [6,-23.2],[7.5,-23.7],[8.3,-22.6],[9.7,-23.9],[10.5,-22.7],[10.1,-21],
       [11.7,-20.6],[12,-18.8],[10.6,-17.5],[8.4,-18],[7,-16],[6.6,-12.5],
       [5,-9.8],[1.5,-8.4],[-2,-8.1],[-7.5,-8],[-10,-10]],
     base:[[-10,-12.5],[-8.8,-15.3],[-5.8,-17],[-2.4,-16.6],[2,-15.5],[5.8,-18],
       [6.8,-21.3],[8.2,-21.6],[9.7,-20.2],[11,-20],[11,-19.1],[9.6,-18.4],
       [8,-19],[6.3,-16],[5.7,-12.7],[4.4,-10.6],[1,-9.4],[-2,-9],[-7.2,-9],[-9.2,-10.7]],
     planes:[
       [[[-9,-14.6],[-6,-16.6],[-3.6,-16],[-2.2,-13.5],[-4,-10.3],[-7.6,-10],[-9.4,-12]],C.mid],
       [[[-6.7,-16.1],[-4.4,-16],[-3,-14.5],[-4.6,-13],[-7.5,-13.2]],C.light],
       [[[-2,-14.8],[1.5,-14.9],[4.6,-16.2],[5.5,-14.6],[4.5,-11.3],[.5,-10],[-2.8,-11.2]],C.coat],
       [[[4.8,-17.5],[6.8,-21.2],[7.6,-20.7],[6.4,-17.3],[5.5,-14.1],[4.8,-12.3],[4,-12.8]],C.light],
       [[[7.7,-21.3],[9.5,-20.3],[10.7,-20],[10.7,-19.2],[9.2,-18.7],[7.9,-19.4]],C.mid],
       [[[-8,-10.4],[-4.3,-10],[-2,-10.8],[.5,-9.5],[3.4,-10.2],[1.5,-8.9],[-2,-8.6],[-7.4,-8.6]],C.shade],
     ],
     mane:[[6.1,-22],[5.2,-20.5],[3.5,-18.7],[2.4,-17.2],[3.8,-15.7],[5,-17.5],[6.3,-20.4],[7.4,-21.1]],
     hairs:[[5.5,-21.1,4,-18],[5.3,-19.5,3.6,-17],[6,-20.2,4.8,-17.3]],
     details:[[-7.7,-13.4,1.5,.5],[-5,-12.3,1,.5],[-3.5,-16.3,1,.5],[.2,-13,1.5,.5],
       [2.4,-12.2,.8,.5],[5.6,-17.8,.5,1.1]],
     hips:[[-5.5,-10.8,true,true],[4.8,-15.2,false,true],[-7.4,-11.4,true,false],[2.2,-14.8,false,false]],
   },
 };
 const coatLayers=new Map();
 const bayShades=['#392d29','#50382d','#664331','#795039','#915a3b','#a66c47','#b47b50','#c78c60','#d79e70','#e4b381','#edc79b'];
 const barrel={
   E:{base:[-.8,-12.9,9.3,3.8],rump:[-7.1,-13.15,3.55,4.15],shoulder:[5.4,-13.9,3.45,4.7]},
   SE:{base:[-1.5,-12.8,8.25,4.55],rump:[-6.3,-13.1,3.65,4.15],shoulder:[4.0,-13.3,3,4.75]},
   NE:{base:[-1.7,-13.1,8.9,4.75],rump:[-6.45,-13.1,4.4,4.7],shoulder:[3.55,-14.1,2.8,4.25]},
   S:{base:[0,-13.6,5.2,5.2],rump:[-3.4,-13.9,2.05,3.95],shoulder:[1.75,-13.9,3.25,5]},
   N:{base:[-.1,-12.7,5.55,4.5],rump:[-2.1,-12.8,3.25,4.4],shoulder:[2.3,-12.8,3.0,4.25]}
 };
 function coatSection(x,y,[cx,cy,rx,ry]){
   const u=(x-cx)/rx,v=(y-cy)/ry,d=u*u+v*v;
   if(d>=1)return null;
   return {u,v,z:Math.sqrt(1-d),d};
 }
 function horseCoat(c,view){
   let layer=coatLayers.get(view);
   if(!layer){
     layer=mkCanvas(56,42);
     const ink=layer.getContext('2d'),models=barrel[view],frontal=view==='S'||view==='N';
     for(let py=0;py<layer.height;py++)for(let px=0;px<layer.width;px++){
       const x=-13+(px+.5)/2,y=-22+(py+.5)/2;
       const skin=coatSection(x,y,models.base),hip=coatSection(x,y,models.rump),chest=coatSection(x,y,models.shoulder);
       if(!skin&&!hip&&!chest)continue;
       // Rim relief rolls into the same flank. A dark lower fold separates the nearer leg.
       const part=chest&&chest.z>.37?chest:hip&&hip.z>.38?hip:skin||hip||chest;
       let light=.23+part.z*.43-part.v*.34-part.u*.13;
       if(skin&&part!==skin)light=.25*(.24+skin.z*.45-skin.v*.36)+.75*light;
       if(part.v>.48)light-=.09;
       if(!frontal&&skin&&skin.v<-.22)light+=.035;
       if(view==='N')light-=.04;
       // Short coat follows the muscle grain; contiguous strokes make a sheen across the back.
       const sweep=frontal?x*.80+y*.25:x*.47-y*.39+.08*x*x;
       const row=Math.sin(y*2.25+sweep)*.42+Math.cos(x*1.25-y*.40)*.21;
       if(row>.36&&part.v<.28&&part.z>.36)light+=.07;
       if(row<-.44&&part.v>.05)light-=.07;
       const value=coatSection(x,y,models.base);
       if(value&&value.u<-.17&&value.v<-.55&&part.z>.42)light+=.065;
       const level=Math.max(0,Math.min(10,Math.floor(light*10.6)));
       ink.fillStyle=bayShades[level];ink.fillRect(px,py,1,1);
     }
     coatLayers.set(view,layer);
   }
   c.drawImage(layer,-13,-22,layer.width/2,layer.height/2);
 }
 function hoof(c,x,y,far){
   poly(c,[[x-1,y-1.2],[x+.7,y-1.3],[x+1.5,y-.5],[x+1.5,y+.4],[x-1.2,y+.4]],C.ink);
   poly(c,[[x-.6,y-.8],[x+.7,y-.9],[x+1.1,y-.3],[x+1.1,y],[x-.8,y]],far?C.hoof:C.hoofHi);
   band(c,[x-.5,y-.7],[x+.7,y-.7],.5,far?'#6d6b52':'#afa78a');
 }
 function leg(c,hip,hind,far,phase,bob,view){
   // A walking horse plants hind, fore, opposite hind, opposite fore.
   // In the end views the two visible forelegs belong to different sides.
   const end=view==='N'||view==='S', projection=end?0:view==='E'?1:.76;
   const side=end?((hip[0]<0)===(view==='S')):far;
   const beat=phase===null?0:(phase/(2*Math.PI)+(side?.5:0)+(hind?.25:0))%1;
   const swing=Math.max(0,(beat-.6)/.4), lift=phase===null?0:Math.sin(Math.PI*swing);
   const step=phase===null?0:beat<=.6?1-beat/.3:-Math.cos(swing*Math.PI);
   const ground=far?(end?-2.4:view==='E'?-.5:-1.5):0;
   const depth=end?(view==='S'?1:-1)*1.45:view==='SE'?.95:view==='NE'?-.95:0;
   const foot=[hip[0]+step*2.7*projection+(end?Math.sign(hip[0])*.65*lift:0),
     ground+step*depth-lift*(hind?2.45:3.1)],root=[hip[0],hip[1]+bob];
   const knee=[hip[0]+(hind?1.55:0.65)*projection+step*.65*projection+lift*(hind?.7:1.55)*projection,
     hip[1]*(hind?.62:.5)+bob*.5-lift*(hind?.65:1.05)+step*depth*.45];
   const hock=[foot[0]-(hind?1.15:lift*1.25)*projection,foot[1]-2.1-.27*lift];
   const mid=far?C.shade:C.coat,lit=far?C.coat:C.light;
   taper(c,root,knee,hind?4:3.1,2.1,C.ink);taper(c,knee,hock,2.1,1.45,C.ink);
   taper(c,hock,[foot[0],foot[1]-.6],1.5,1.4,C.ink);
   taper(c,[root[0]-.2,root[1]],knee,hind?3:2.3,1.4,mid);
   taper(c,knee,hock,1.4,.8,mid);band(c,hock,[foot[0],foot[1]-.6],.8,mid);
   band(c,[root[0]-.4,root[1]+.8],[knee[0]-.3,knee[1]-.3],.7,lit);
   band(c,[knee[0]-.3,knee[1]+.3],[hock[0]-.2,hock[1]-.3],.5,far?C.mid:C.light);
   dot(c,knee[0]-.4,knee[1],far?C.mid:C.shine);
   poly(c,[[foot[0]-.8,foot[1]-1.6],[foot[0]+.6,foot[1]-1.7],
     [foot[0]+1.1,foot[1]-.9],[foot[0]-.8,foot[1]-.7]],far?C.coat:C.cream);
   if(!far){
     taper(c,[root[0]-.25,root[1]+1],knee,hind?2.85:2,1.55,'#b66f43');
     band(c,[root[0]-.85,root[1]+1.2],[knee[0]-.6,knee[1]+.3],.65,'#efb672');
     rect(c,knee[0]-.55,knee[1]-.5,1,.75,'#f3c687');
     taper(c,[hock[0]-.2,hock[1]-.55],[foot[0]-.3,foot[1]-.75],1.3,1.65,'#f1d290');
   }
   hoof(c,foot[0],foot[1],far);
   return foot;
 }
 function tail(c,view,phase,bob){
   const sway=phase===null?0:Math.sin(phase+.6)*.75;
   if(view==='N'){
     poly(c,[[-1.5,-12+bob],[1.4,-12+bob],[2+sway,-8],[1+sway,-3],
       [-.3+sway,-1.8],[-2+sway,-3],[-1+sway,-7]],C.mane);
     band(c,[-.6,-11.5+bob],[.3+sway,-5],1.2,C.maneMid);
     band(c,[.1,-10+bob],[.8+sway,-3],.5,C.maneHi);
   }else{
     const x=view==='E'?-10.2:view==='SE'?-8.8:-9.8;
     poly(c,[[x,-15+bob],[x-2,-15+bob],[x-4.2-sway,-12],[x-4.4-sway,-6],
       [x-3-sway,-3.8],[x-1.8-sway,-4.7],[x-2.5-sway,-8],[x-2.2-sway,-12],[x,-13]],C.mane);
     band(c,[x-1.5,-14+bob],[x-3.5-sway,-10],1.3,C.maneMid);
     band(c,[x-3.5-sway,-10],[x-2.8-sway,-5.7],.7,C.maneMid);
     band(c,[x-2,-13.7+bob],[x-3.2-sway,-10.4],.5,C.maneHi);
   }
 }
 function frontHorse(c,view,phase,bob,harness){
   const back=view==='N',hips=back?[[-2.2,-14,false,true],[2.2,-14,false,true],[-4.1,-10.5,true,false],[4.1,-10.5,true,false]]
     :[[-2.6,-10.5,true,true],[2.6,-10.5,true,true],[-3.9,-12,false,false],[3.9,-12,false,false]];
   for(const [x,y,hind,far]of hips)leg(c,[x,y],hind,far,phase,bob,view);
   c.save();c.translate(0,bob);
   poly(c,[[-5.5,-15],[-4,-19],[-3,-21],[-3.5,-24.2],[-1.9,-24],[-1,-22.8],
     [1,-22.8],[1.9,-24],[3.5,-24.2],[3,-21],[4,-19],[5.5,-15],[6.5,-12],
     [5.1,-8.5],[2.5,-7.4],[-2.5,-7.4],[-5.2,-9]],C.ink);
   poly(c,[[-4.7,-15],[-3.2,-18.9],[-2.2,-21],[-1.2,-22],[1.2,-22],[2.2,-21],[3.2,-18.9],
     [4.7,-15],[5.5,-12],[4.3,-9.2],[2,-8.4],[-2,-8.4],[-4.4,-9.7]],C.coat);
   poly(c,[[-4.6,-14.7],[-3.1,-17.6],[-.7,-17],[-1,-10],[-3.5,-9.4],[-4.9,-11.2]],C.mid);
   poly(c,[[.6,-16.8],[3.1,-17.5],[4.7,-14.3],[5.2,-11.8],[3.5,-9.6],[1,-10]],C.shade);
   band(c,[-3.3,-15.2],[-2.5,-11],1,C.light);
   band(c,[2.8,-13.8],[2,-10.2],.6,C.mid);
   horseCoat(c,view);
   if(back){
     poly(c,[[-1.7,-22.5],[.8,-23],[2.5,-20.6],[1.8,-17],[-1.6,-17.5],[-2.2,-20]],C.mane);
     band(c,[-.6,-22],[.3,-18],.6,C.maneHi);
     poly(c,[[-3.5,-15.5],[-1,-16.3],[1.6,-15.7],[3.1,-13.4],[1.8,-11],[-1.8,-10.8],[-3.5,-12.2]],C.mid);
     poly(c,[[-2.8,-14.9],[-.7,-15.5],[.2,-14.7],[-.8,-13.3],[-2.8,-13]],C.light);
     tail(c,'N',phase,0);
   }else{
     poly(c,[[-2.5,-21.8],[-1.4,-23],[1.3,-23],[2.7,-21.2],[2.6,-18],
       [1.5,-16.5],[-1.5,-16.5],[-2.7,-18]],C.shade);
     poly(c,[[-1.9,-21.8],[-1,-22.4],[1,-22.4],[1.8,-20.4],[1.8,-18],
       [.8,-17.3],[-1.5,-17.8],[-2,-19]],C.light);
     poly(c,[[-.6,-22.5],[.8,-22.3],[.5,-20.6],[1,-19],[.1,-18.2],[-.8,-19.1],[-.4,-20.7]],C.cream);
     poly(c,[[-2.8,-18.6],[2.7,-18.6],[3,-17.2],[1.7,-16.2],[-1.7,-16.2],[-3,-17.2]],'#9b8769');
     band(c,[-2.1,-18.1],[1.7,-18.1],.5,'#c7b18b');
     dot(c,-2.1,-20.4,C.ink);dot(c,1.7,-20.4,C.ink);
     rect(c,-2,-17.5,.8,.5,C.deep);rect(c,1.2,-17.5,.8,.5,C.deep);
     poly(c,[[-1.4,-23.2],[1.4,-23.2],[2,-22],[-.2,-21.5],[-1.1,-20.2],[-1.8,-21.2]],C.mane);
     band(c,[-.4,-22.7],[.4,-22],.5,C.maneHi);
   }
   for(const side of [-1,1]){
     band(c,[side*2.7,-23.6],[side*2,-21.6],.8,'#d2864f');
     band(c,[side*4.8,-13.4],[side*3.4,-10],.8,'#794330');
     if(!back){rect(c,side*1.9-.5,-20.8,1,1,'#24191c');dot(c,side*1.9-.5,-20.8,'#fff4bf');}
   }
   if(!back){
     // Keep the muzzle and cheek clear of the lighter breast.
     poly(c,[[-3.4,-21.5],[-2,-22.5],[1.5,-22.5],[3.3,-21],[2.65,-17.5],[3,-15.5],[2,-14],[-2,-14],[-3,-15.5],[-2.65,-17.5]],'#302024');
     poly(c,[[-2.8,-21],[-1.9,-22.2],[1.8,-22.2],[2.75,-20.3],[1.7,-16.1],[-1.8,-16.1]],'#9a532f');
     band(c,[-1.3,-21.4],[-1.3,-17],1.5,'#dc894d');
     poly(c,[[-.9,-21.2],[1,-21],[.5,-19.5],[.85,-17],[-.65,-16.8],[-1,-18.5]],'#ffe0a2');
     poly(c,[[-2.6,-16.7],[2.4,-16.7],[2.25,-15.5],[1.45,-14.5],[-1.7,-14.5],[-2.5,-15.4]],'#b08867');
     for(const side of [-1,1]){
       rect(c,side*2-.5,-20.6,1.3,1.25,'#140f19');
       dot(c,side*2-.5,-20.6,'#ffe9b8');
       rect(c,side*1.5-.5,-16,.9,.8,'#25161a');
     }
     poly(c,[[-2.4,-22.5],[-1,-23],[1.4,-22.6],[2,-21.4],[-.2,-21],[-1.1,-19.7],[-1.4,-21.5]],'#322126');
     band(c,[-1.5,-22.3],[-.15,-21.7],.65,'#ad7555');
   }
   if(harness){
     band(c,[-4.6,-13.8],[4.6,-13.8],1.8,'#2b1f25');
     band(c,[-4.7,-14.6],[4.7,-14.6],1.1,C.woodDark);band(c,[-4.3,-14.9],[4.3,-14.9],.5,C.brass);
     for(const x of [-3.6,3.6]){band(c,[x,-17],[x,-9.7],1,C.woodDark);bolt(c,x,-13.4);}
     if(!back){band(c,[-2.5,-18.7],[2.5,-18.7],.7,C.woodDark);dot(c,-2.3,-18.5,C.brass);dot(c,2.1,-18.5,C.brass);}
   }
   c.restore();
 }
 // The shoulder slopes into the breast. The dark fold under the stifle
 // stays in front of the ribs, with the cream marking on the near ankle.
 function withers(c,view,harness) {
   const side=view==='E',back=view==='NE',sx=side?0:back?-3:-2.5;
   c.save();c.translate(sx,0);
   poly(c,[[1,-16],[3.5,-18.5],[5,-19],[7,-20.5],[9,-19.5],[9.1,-15],[8.2,-11],[6,-8.1],[4,-9],[3.9,-12]],'#72412d');
   poly(c,[[1,-16.3],[4,-18.4],[6,-18.7],[8.5,-19.7],[8.3,-16.1],[7.6,-12.1],[6,-10],[4.5,-10.7],[4,-13.6]],'#ae683e');
   poly(c,[[2,-16.4],[4.5,-18.5],[6,-18.8],[5.3,-16.3],[4.4,-14.5],[4.1,-12.2],[3.4,-14.5]],'#d89658');
   poly(c,[[4.5,-14.3],[7.1,-18.5],[8.4,-19.1],[7.3,-15.1],[6.3,-12.9],[5,-11.9]],'#d38851');
   band(c,[4,-16.7],[5.8,-18.7],.65,'#ffd397');
   band(c,[5,-13.3],[7.1,-16.5],.65,'#ecb773');
   band(c,[7.8,-14],[6.9,-11.6],.75,'#8e4f35');
   band(c,[3.5,-10.1],[4.8,-8.4],.9,'#522f27');
   c.restore();
   const x=side?-7:back?-6:-5.5;
   band(c,[x+2.6,-14.3],[x+2.1,-12.1],.7,'#8b4e38');
   band(c,[x+2.1,-12.1],[x-.2,-9.6],.8,'#703f33');
   poly(c,[[x-2.1,-13],[x,-12],[x+1.6,-12.3],[x-.4,-9.8],[x-1.6,-10.2]],'#ad633e');
   band(c,[x-2.2,-15],[x-.6,-16.5],.8,'#efba80');
   band(c,[x-.6,-16.5],[x+1,-16.5],.65,'#ffe7a9');
   const head=side?10:7;
   // Pointed ears, split forelock and alternating warm and cool locks.
   poly(c,[[head-2,-21.5],[head-1.6,-24],[head-.5,-23.9],[head+.1,-21.8]],'#281d22');
   poly(c,[[head,-21.6],[head+1.9,-24],[head+2.4,-24],[head+1.7,-21.2]],'#3c2520');
   band(c,[head+.6,-22],[head+1.8,-23.5],.8,'#db9862');
   const root=side?4.6:back?2.3:2;
   for(let j=0;j<4;j++){
     const x=head-j*.94-.5,y=-22+j*.95;
     taper(c,[x,y],[root+2.2-j*.96,y+3.1+(j%2)*.7],2.65,.45,'#281e20');
     taper(c,[x-.2,y+.3],[root+2.25-j*.96,y+2.6],1.2,.3,j===2?'#97654b':'#6d4937');
     dot(c,x-.5,y+.5,'#c38b55');
   }
   if(!back){
     poly(c,[[head-1.4,-22],[head+.3,-23],[head+2.1,-22.3],[head+3.2,-21],[head+1.5,-21.4],[head+.5,-20.3]],'#372528');
     band(c,[head-.1,-22.4],[head+1.4,-21.9],.6,'#a67147');
     const eye=side?11.8:8.5;
     rect(c,eye-.5,-20.5,1.65,1.35,'#20151b');dot(c,eye-.5,-20.5,'#fff0c1');
     rect(c,eye,-19.5,.9,.5,'#ca8342');
     band(c,[eye-.4,-20.8],[eye+1,-21],.6,'#ffde96');
     rect(c,side?15:10,-17,1,.75,'#302126');
     band(c,side?[13.7,-16.2]:[9,-16.4],side?[15.9,-15.9]:[10.9,-16.1],.55,'#eed2a0');
   }
   if(harness){
     const x=side?6:back?3.5:4.7;
     band(c,[x-.5,-17.2],[x+1,-10.5],2.7,'#2c2024');
     band(c,[x-.8,-17.3],[x+.6,-10.9],1.25,'#794633');
     band(c,[x-1.5,-17.3],[x-.2,-11.5],.65,'#d58c43');
     bolt(c,x+.2,-13);dot(c,x,-13.4,'#ffe7a0');
     rect(c,x+.7,-11,1,1,'#df9f43');
   }
 }
 // Keep the horse on its own two-pixel grid before fitting it behind the shafts.
 const harnessed=afLru(480000);
 function hitch(c,view,f,x,y,scale){
   const key=view+'|'+f;
   let cv=harnessed.get(key);
   if(!cv){
     cv=mkCanvas(72,60);
     const g=cv.getContext('2d');g.imageSmoothingEnabled=false;
     g.setTransform(2,0,0,2,36,50);
     horse(g,view,f,true);harnessed.set(key,cv);
   }
   c.drawImage(cv,half(x-18*scale),half(y-25*scale),half(36*scale),half(30*scale));
 }
 function gaitBob(phase){return phase===null?0:half(-.28+.32*Math.cos(phase*2));}
 function horse(c,view,f,harness=false){
   const phase=f===null?null:(f%crFrames('horse'))/crFrames('horse')*Math.PI*2;
   const bob=gaitBob(phase);
   if(view==='S'||view==='N'){frontHorse(c,view,phase,bob,harness);return;}
   const spec=SHAPES[view]||SHAPES.E;
   tail(c,view,phase,bob);
   for(const [x,y,hind,far]of spec.hips)leg(c,[x,y],hind,far,phase,bob,view);
   c.save();c.translate(0,bob);
   poly(c,spec.outline,C.ink);poly(c,spec.base,C.coat);
   for(const [p,col]of spec.planes)poly(c,p,col);
   horseCoat(c,view);
   poly(c,spec.mane,C.mane);
   for(const [x,y,X,Y]of spec.hairs){band(c,[x,y],[X,Y],.9,C.maneMid);band(c,[x-.2,y],[X-.2,Y+.3],.5,C.maneHi);}
   for(const [i,[x,y,w,h]]of spec.details.entries()){
     if(y<-17.5)rect(c,x,y,w,h,i%3===0?C.light:i%3===1?C.mid:C.shade);
   }
   if(view!=='NE'){
     const x=view==='E'?12:8.4,y=view==='E'?-20.2:-20.3;
     band(c,[x-.8,y-.7],[x+.4,y-.7],.6,C.deep);rect(c,x,y,.8,.65,C.ink);dot(c,x,y,'#e0ce9b');
     if(view==='SE')dot(c,6.6,-20.8,C.ink);
     const nx=view==='E'?15.3:10.4,ny=view==='E'?-16.6:-16.5;
     band(c,[nx-.2,ny],[nx+.5,ny-.2],.6,C.deep);
     if(view==='E')poly(c,[[11.5,-21],[12.1,-20.7],[13.4,-19.2],[13,-18.5],[12.2,-19.1]],C.cream);
     else poly(c,[[7.5,-21.3],[8.1,-21.1],[9.3,-18.5],[8.7,-17.7],[8.1,-19]],C.cream);
   }
   if(harness){
     const neck=view==='E'?[9.4,-15.7]:view==='SE'?[6.1,-15.6]:[6.3,-17];
     band(c,[-8,-13.3],[5,-12.7],1,C.woodDark);band(c,[-7.7,-13.7],[4.7,-13.1],.5,C.brass);
     band(c,[3.3,-16.1],[3.8,-9.2],1.1,C.woodDark);band(c,[3.1,-15.8],[3.6,-9.5],.5,C.brass);
     band(c,neck,[6.3,-10.1],1.8,C.woodDark);band(c,[neck[0]-.3,neck[1]],[5.9,-10.4],.5,C.light);
     bolt(c,3.4,-12.2);bolt(c,neck[0]-.3,neck[1]+1);
     const bit=view==='E'?[14.9,-17.4]:view==='SE'?[10,-17.1]:[9.7,-19.3];
     const brow=view==='E'?[11.1,-21.8]:view==='SE'?[7.3,-22]:[7.5,-21.2];
     band(c,brow,[bit[0]-1,bit[1]],.8,C.woodDark);band(c,[bit[0]-1.2,bit[1]+.2],[bit[0]+.5,bit[1]-.1],.7,C.brass);
     dot(c,bit[0],bit[1],C.metalHi);
   }
   withers(c,view,harness);
   c.restore();
 }

 function wheel(c,x,y,r,rotation=0,aspect=1,dark=false){
   for(let yy=-r-.5;yy<r+.5;yy+=.5)for(let xx=-r*aspect-.5;xx<r*aspect+.5;xx+=.5){
     const d=Math.hypot((xx+.25)/aspect,yy+.25);
     if(d>r||d<r-1.35)continue;
     const col=d>r-.5?C.iron:d>r-.85?(xx+yy<0?C.metalHi:C.steel):dark?C.wood:C.woodMid;
     rect(c,x+xx,y+yy,.5,.5,col);
   }
   for(let i=0;i<8;i++){
     const a=rotation+i*Math.PI/4,end=[x+Math.cos(a)*(r-1)*aspect,y+Math.sin(a)*(r-1)];
     band(c,[x,y],end,.95,C.woodDark);
     band(c,[x-.15,y-.15],[end[0]-.15,end[1]-.15],.45,dark?C.woodMid:C.woodHi);
   }
   // The iron tyre has two opposite brass staples. After one gait cycle
   // the wheel has rolled half a turn. Eight identical spokes alone alias.
   for(const a of [rotation+.32,rotation+Math.PI+.32]){
     const px=x+Math.cos(a)*(r-.66)*aspect,py=y+Math.sin(a)*(r-.66);
     rect(c,px-.45,py-.4,1,1,C.woodDark);dot(c,px-.4,py-.4,'#ffe29a');
   }
   poly(c,[[x-1.2,y-.7],[x-.5,y-1.2],[x+.7,y-1],[x+1.1,y],[x+.5,y+1],[x-.8,y+.8]],C.iron);
   rect(c,x-.6,y-.7,1.1,1.2,C.brass);dot(c,x-.4,y-.5,C.metalHi);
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
 function profileWagon(c,f,load,n){
   const turn=f===null?0:f/crFrames('cart')*Math.PI;
   wheel(c,-16,-7,4.7,turn,.85,true);
   band(c,[-23,-6.3],[-5,-6.3],2,C.iron);
   band(c,[-2,-12],[8,-10.8],1.5,C.woodDark);band(c,[-2,-12.5],[8,-11.3],.55,C.woodHi);
   poly(c,[[-26,-17],[-4,-17],[-2,-14],[-2,-7],[-24.5,-6.5],[-27,-9]],C.ink);
   poly(c,[[-25.8,-16.5],[-4.4,-16.5],[-3,-14],[-24,-13.3]],C.woodHi);
   poly(c,[[-25.7,-13.3],[-3,-14],[-3,-7.7],[-24,-7.3],[-26,-9.4]],C.wood);
   poly(c,[[-25,-12.7],[-3.5,-13.4],[-3.5,-11.4],[-25,-10.8]],C.woodMid);
   poly(c,[[-24.5,-10.1],[-3.5,-10.7],[-3.5,-8],[-24,-7.9]],'#9c713f');
   band(c,[-25.5,-16.7],[-4.5,-16.7],.6,C.woodEdge);
   band(c,[-24.8,-13],[-3.3,-13.7],.65,C.woodEdge);
   band(c,[-24.5,-10.5],[-3.5,-11.1],.5,C.woodDark);
   for(const x of [-25,-15,-4]){
     band(c,[x,-14],[x,-7.5],1.3,C.woodDark);band(c,[x-.3,-13.7],[x-.3,-8],.5,C.woodHi);
     rect(c,x-.8,-13,1.5,1.3,C.iron);bolt(c,x-.2,-12.4);dot(c,x-.3,-8.4,C.metalHi);
   }
   grain(c,-22.8,-12.1,4.5);grain(c,-11.9,-12.3,4.2);grain(c,-21,-9.3,4);grain(c,-10.5,-9,3.3);
   leafCarving(c,-19,-10.3);leafCarving(c,-9,-10.5,-1);
   band(c,[-25.3,-7.1],[-3,-7.5],1,C.iron);band(c,[-25,-7.5],[-3.2,-7.9],.5,C.steel);
   cargo(c,load,n,'E');
   // The same native seat supports the approved dwarf driver.
   band(c,[-6,-15.5],[-2.5,-15.5],2,C.woodDark);band(c,[-5.8,-16],[-2.7,-16],.5,C.woodHi);
   if(typeof fpaDrawCartDriver==='function')fpaDrawCartDriver(c,-4,-16,'E',true);
   wheel(c,-14,-5.2,5.3,turn,1,false);
 }
 function frontWagon(c,f,load,n,view){
   const back=view==='N',turn=f===null?0:f/crFrames('cart')*Math.PI,top=back?-11:-21,bottom=top+10;
   for(const x of [-10,10])wheel(c,x,-5.3,5.3,turn,.31,true);
   band(c,[-10,-5.3],[10,-5.3],1.5,C.iron);
   poly(c,[[-9.5,top-1],[8.5,top-1],[10,top+1],[9,bottom],[-9,bottom],[-10,top+1]],C.ink);
   poly(c,[[-8.7,top],[8,top],[8.9,top+1.3],[8.1,bottom-.7],[-8.3,bottom-.7],[-9.1,top+1]],C.wood);
   for(let i=0;i<3;i++){
     const y=top+.7+i*2.8;rect(c,-8.5,y,17,2.2,i%2?C.wood:C.woodMid);
     band(c,[-8.5,y],[8.2,y],.5,C.woodHi);grain(c,-6,y+1.2,4);grain(c,1,y+1.1,4.5);
   }
   for(const x of [-8.5,8]){rect(c,x-.6,top,1.3,9,C.woodDark);for(const y of [top+1.5,bottom-1.5])bolt(c,x,y);}
   band(c,[-9,top-.5],[8.6,top-.5],1.1,C.woodEdge);band(c,[-8.5,bottom-.5],[8.4,bottom-.5],1.1,C.iron);
   leafCarving(c,-3,top+5);leafCarving(c,3,top+5,-1);cargo(c,load,n,view);
   if(typeof fpaDrawCartDriver==='function')fpaDrawCartDriver(c,back?-3.5:0,back?-10:-21,view,true);
 }
 function quarterWagon(c,f,load,n,view){
   const back=view==='NE',turn=f===null?0:f/crFrames('cart')*Math.PI;
   const a=back?[[-25,-15],[-10,-19],[0,-13],[-15,-7]]:[[-25,-20],[-10,-23],[-3,-17],[-18,-13]];
   const drop=back?7:7.5;
   wheel(c,-22,back?-8:-10,4.3,turn,.55,true);
   band(c,[-24,-6],[-4,-8],1.4,C.iron);
   poly(c,[a[0],a[1],a[2],a[3],[a[3][0],a[3][1]+drop],[a[0][0],a[0][1]+drop]],C.ink);
   poly(c,[[a[0][0]+.7,a[0][1]+.5],[a[1][0],a[1][1]+.7],[a[2][0]-.7,a[2][1]+.6],
     [a[3][0],a[3][1]-.1]],C.woodHi);
   const p=a[3],q=a[2];
   poly(c,[[p[0],p[1]],[q[0],q[1]],[q[0],q[1]+drop],[p[0],p[1]+drop]],C.wood);
   poly(c,[[a[0][0]+.5,a[0][1]+1],[p[0]-.5,p[1]+.5],[p[0]-.5,p[1]+drop-.4],[a[0][0]+.5,a[0][1]+drop-.4]],C.woodDark);
   for(const f of [0,.33,.66]){
     band(c,[p[0]+.3,p[1]+1+drop*f],[q[0]-.4,q[1]+1+drop*f],1.5,f===.33?C.wood:C.woodMid);
     band(c,[p[0]+.3,p[1]+.4+drop*f],[q[0]-.4,q[1]+.4+drop*f],.5,C.woodEdge);
   }
   for(const u of [.04,.5,.95]){
     const x=p[0]+(q[0]-p[0])*u,y=p[1]+(q[1]-p[1])*u;
     band(c,[x,y],[x,y+drop],1.1,C.woodDark);bolt(c,x,y+1.5);dot(c,x,y+drop-1,C.steel);
   }
   leafCarving(c,(p[0]+q[0])/2,(p[1]+q[1])/2+4.4);
   cargo(c,load,n,view);
   if(typeof fpaDrawCartDriver==='function')fpaDrawCartDriver(c,back?-2:-5,back?-13.5:-16,back?'N':'E',true);
   wheel(c,back?-12:-13.5,-5.2,5.2,turn,.8,false);
 }
 function cart(c,view,f,load,n){
   const bob=gaitBob(f===null?null:(f%crFrames('horse'))/crFrames('horse')*Math.PI*2);
   if(view==='N'){
     hitch(c,'N',f,1.5,-10.5,.82);
     frontWagon(c,f,load,n,'N');
     band(c,[-5.18,-10.91],[-1.5,-21.5+bob*.82],.5,C.rope);
     band(c,[-1.82,-10.91],[4.5,-21.5+bob*.82],.5,C.rope);return;
   }
   if(view==='S'){
     frontWagon(c,f,load,n,'S');
     for(const x of [-5.5,5.5])band(c,[x,-18],[x*.75,-10],1.2,C.woodDark);
     hitch(c,'S',f,0,1,.86);
     band(c,[-1.68,-21.91],[-2.15,-15.1+bob*.86],.5,C.rope);
     band(c,[1.68,-21.91],[2.15,-15.1+bob*.86],.5,C.rope);return;
   }
   if(view==='E'){
     profileWagon(c,f,load,n);
     band(c,[-2.5,-11],[7,-9.8],1.6,C.woodDark);band(c,[-2.5,-11.5],[7,-10.3],.5,C.woodHi);
     hitch(c,'E',f,11.5,0,.9);
     band(c,[-3.4,-9.3],[16.8,-11.3+bob],1.75,'#342328');
     band(c,[-3.4,-9.7],[16.8,-11.7+bob],.8,'#c88245');
     band(c,[-2,-12.8],[16.6,-12.1+bob],.9,'#442e25');
     bolt(c,16.7,-11.7+bob);bolt(c,-2.5,-9.6);
     band(c,[-2.908,-17.036],[24.91,-15.66+bob*.9],.5,C.rope);
     return;
   }
   quarterWagon(c,f,load,n,view);
   const back=view==='NE';
   band(c,[-1,-11],[8,-10],1.4,C.woodDark);band(c,[-1,-11.5],[8,-10.5],.5,C.woodHi);
   hitch(c,view,f,10,back?-3:0,.9);
   const collar=[back?13:14,back?-13.6+bob:-10.5+bob];
   band(c,[-4,-11.5],collar,1.7,'#302126');
   band(c,[-4,-12],[collar[0],collar[1]-.5],.75,'#dca456');
   bolt(c,...collar);
   band(c,back?[-3.68,-14.41]:[-3.908,-17.036],back?[18.73,-20.37+bob*.9]:[19,-15.39+bob*.9],.5,C.rope);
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
   if(kind==='horse')horse(c,v,f);else cart(c,v,f,load,n);
   cv.fine=K;
   return cv;
 }
 return {sprite,heading};
})();

function creatureKey(kind, f, load, n = 1, view = 'E') {
  return kind + '|' + f + '|' + (load || '') + '|' + n + '|' + view;
}
function creatureSprite(kind, f, load, n = 1, view = 'E') {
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
function drawCreatureAt(c, kind, px, py, face, moving, phase, load, n, view = 'E') {
  if (kind === 'chicken' && load && load[0] === 'B') { kind = 'henbuff'; load = load.slice(1); moving = false; }   // месть кур: на накачанных ногах
  const f = moving ? Math.floor(phase * crFrames(kind) / 4) % crFrames(kind) : null;   // период шага прежний (4), кадров больше
  const key = creatureKey(kind, f, load, n, view);
  let spr = CR_CACHE.get(key);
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
