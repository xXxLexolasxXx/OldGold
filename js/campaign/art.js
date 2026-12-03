'use strict';
// Графика только для кампании (КАМПАНИЯ.md §7, свой процедурный пиксель-арт):
//  • shnyrKing — Шнырь Пороховой, король гоблинов-подрывников: нарядней лесного короля (goblinart.js) —
//    корона с самоцветами поверх латунных очков подрывника, бархатный плащ с горностаевой оторочкой,
//    золотая цепь с медальоном-бомбой, пояс с пороховницами и скипетр с бомбой на конце (фитиль искрит);
//  • Тан Борода Старший — старейшина Подгорья: борода до колен, золотой обруч, синяя мантия, посох с фонарём;
//  • Пим Чернилкин — летописец: зелёные пальцы от чернил, книга под мышкой, перо за ухом;
//  • бойцы Шныря в волнах: гоблины, гоблины с копьецом и чемпион гоблинов (goblinart.js).

function drawShnyrKing(c, P) {
  const k = col => naK(P, col);
  naShadow(c, 8);
  c.save();
  c.translate(P.x, P.y); c.rotate(P.rot); c.scale(1, P.sq);
  // плащ: бархат, горностаевая оторочка с чёрными хвостиками
  const sway = Math.sin((P.leg || 0) * 2) * 0.8;
  poly(c, [[-4.4, -18], [3.6, -18], [5.4, -1], [-8 - sway, -0.6], [-7, -10]], k('#8a1a2a'));
  poly(c, [[-4.4, -18], [-1.4, -18], [-3.4, -0.8], [-8 - sway, -0.6], [-7, -10]], k('#5e0e1c'));
  poly(c, [[-8.4 - sway, -2.2], [5.6, -2.6], [5.4, -0.4], [-8.2 - sway, 0]], k('#f2eee4'));
  c.fillStyle = k('#1a1414'); for (const x of [-6, -2.6, 0.8, 3.8]) c.fillRect(x - sway * 0.5, -1.8, 0.8, 1.2);
  naArm(c, -3, -14.4, 3.6, 3.2, P.up > 0.5 ? -2.7 : 0.4, 0.4, 1.3, k('#4e7a2c'));
  const { SK, SK2 } = gobBody(c, P, { k, big: 1.12, skin: '#82b44c', skin2: '#5a8634', cloth: '#5a2a7a', cloth2: '#3e1a58' });
  // золотое шитьё на кафтане, пояс с пороховницами
  c.strokeStyle = k('#e8c050'); c.lineWidth = 0.5; c.beginPath(); c.moveTo(-3, -15.6); c.lineTo(0.6, -12.4); c.lineTo(4, -15.4); c.stroke();
  c.fillStyle = k('#3a2414'); c.fillRect(-5, -10.6, 10.4, 1.2);
  c.fillStyle = k('#f0c848'); c.fillRect(0, -10.8, 1.6, 1.6);
  ellipse(c, -3.4, -8.8, 1.2, 1.5, k('#6a4424')); ellipse(c, 3.6, -8.8, 1.2, 1.5, k('#6a4424'));
  // цепь с медальоном-бомбой
  c.strokeStyle = k('#f0c848'); c.lineWidth = 0.6; c.beginPath(); c.arc(0.8, -16.4, 3.4, 0.3, Math.PI - 0.3); c.stroke();
  ellipse(c, 0.8, -12.6, 1.5, 1.5, k('#f0c848')); ellipse(c, 0.8, -12.6, 0.9, 0.9, k('#2a2a30'));
  // голова, серьги-кольца, латунные очки на лбу и корона
  const hx = 1.8 + (P.a > 0.5 ? 1 : 0), hy = -20 + (P.hurt > 0.5 ? 0.6 : 0);
  gobHead(c, P, k, hx, hy, SK, SK2, 1.08);
  c.strokeStyle = k('#f0c848'); c.lineWidth = 0.55; c.beginPath(); c.arc(hx - 7, hy - 1.6, 1, 0, 7); c.stroke();
  ellipse(c, hx - 0.8, hy - 2.6, 1.4, 1.1, k('#b08040')); ellipse(c, hx + 2.2, hy - 2.6, 1.4, 1.1, k('#b08040'));
  ellipse(c, hx - 0.8, hy - 2.6, 0.8, 0.6, k('#9ad8e8')); ellipse(c, hx + 2.2, hy - 2.6, 0.8, 0.6, k('#9ad8e8'));
  poly(c, [[hx - 3.6, hy - 3.4], [hx - 4.4, hy - 8], [hx - 2.2, hy - 5.4], [hx - 0.8, hy - 8.8], [hx + 0.8, hy - 5.4], [hx + 2.6, hy - 8.6], [hx + 3.4, hy - 5.2], [hx + 4.8, hy - 7.6], [hx + 4, hy - 3.4]], k('#f0c848'));
  c.fillStyle = k('#c89a28'); c.fillRect(hx - 3.8, hy - 4.2, 8, 1);
  ellipse(c, hx - 0.8, hy - 6, 0.8, 0.8, k('#e03a4a')); ellipse(c, hx + 2.6, hy - 5.8, 0.7, 0.7, k('#3ac87a')); ellipse(c, hx - 4.2, hy - 7.4, 0.6, 0.6, k('#fff6c8'));
  // скипетр: золотой жезл, на конце бомба с фитилём
  const th = naTheta(P);
  const [ax, ay, ang] = naArm(c, 2.2, -14.6, 3.8, 3.6, th, -0.4, 1.4, SK);
  const [dx, dy] = naDir(ang + 0.15);
  naLimb(c, ax - dx * 3, ay - dy * 3, ax + dx * 9, ay + dy * 9, 1.1, k('#e0b840'));
  ellipse(c, ax + dx * 11, ay + dy * 11, 2.8, 2.8, k('#2a2a32'));
  ellipse(c, ax + dx * 11 - 0.8, ay + dy * 11 - 0.9, 0.9, 0.8, k('#6a6a78'));
  naLimb(c, ax + dx * 12.6, ay + dy * 12.6, ax + dx * 14.2 + 1, ay + dy * 14.2 - 1, 0.5, k('#8a6a40'));
  c.fillStyle = '#fff2a0'; c.fillRect(ax + dx * 14.4 + 1, ay + dy * 14.4 - 1.6, 1, 1);
  if (P.a > 0.6) { c.strokeStyle = 'rgba(255,240,200,0.7)'; c.lineWidth = 0.5; c.beginPath(); c.arc(ax, ay, 12, ang - 1.2, ang - 0.2); c.stroke(); }
  c.restore();
}
if (typeof NA_SPEC !== 'undefined') {
  NA_SPEC.shnyrKing = { name: 'Шнырь Пороховой, король гоблинов', w: 96, h: 96, ax: 46, ay: 80, sc: 1.85 };
  NA_DRAW.shnyrKing = drawShnyrKing;
}

// ---------- Жители Подгорья (статичные фигуры у мест сцен; дышат и моргают) ----------

const CAMP_NPC_SPR = {};
function campNpcSprite(kind, f) {
  const key = kind + f;
  if (CAMP_NPC_SPR[key]) return CAMP_NPC_SPR[key];
  const [cv, c] = mkSprite(40, 48, 3);
  c.translate(20, 44);
  c.scale(1, 1 - f * 0.02);
  const D = { tan: campDrawTan, vaska: campDrawVaska, zhmykha: campDrawZhmykha, kremen: campDrawKremen, pim: campDrawPim };
  (D[kind] || campDrawPim)(c, f);
  return (CAMP_NPC_SPR[key] = toPixelArt(cv, 3, { outline: true, outlineDark: 0.3, alphaCut: 100 }));
}
function campDrawTan(c, f) {
  c.fillStyle = 'rgba(10,8,4,0.32)'; c.beginPath(); c.ellipse(0, 0, 9, 2.5, 0, 0, 7); c.fill();
  naLimb(c, 10, -32, 10, 0, 1.4, '#6a4a2a');                                       // посох
  c.fillStyle = '#3a2a1a'; c.fillRect(8, -36, 5, 4); c.fillStyle = '#ffd870'; c.fillRect(9, -35, 3, 2);
  poly(c, [[-8, -24], [8, -24], [10, 0], [-10, 0]], '#2a4a8a');                     // мантия
  poly(c, [[-8, -24], [-2, -24], [-4, 0], [-10, 0]], '#1c3466');
  c.fillStyle = '#e8c050'; c.fillRect(-10, -2, 20, 1.2);
  ellipse(c, 0, -28, 6, 5.6, '#e8b890');                                            // лицо
  poly(c, [[-6, -27], [6, -27], [5, -14], [2, -4], [0, -2], [-2, -4], [-5, -14]], '#f2eee4');   // борода до колен
  poly(c, [[-2, -18], [2, -18], [1, -6], [0, -4], [-1, -6]], '#d8d2c4');
  ellipse(c, -2.2, -29, 0.9, f === 1 ? 0.2 : 0.8, '#1a0f0a'); ellipse(c, 2.2, -29, 0.9, f === 1 ? 0.2 : 0.8, '#1a0f0a');
  ellipse(c, 0, -27.2, 1.4, 1, '#d89a70');                                            // нос
  c.fillStyle = '#f0c848'; c.fillRect(-6, -33.4, 12, 1.6);                           // обруч
  ellipse(c, 0, -33, 1, 1, '#e03a4a');
  naLimb(c, 6, -20, 10, -16, 2.4, '#2a4a8a');                                         // рука к посоху
}
function campDrawPim(c, f) {
  c.fillStyle = 'rgba(10,8,4,0.32)'; c.beginPath(); c.ellipse(0, 0, 8, 2.2, 0, 0, 7); c.fill();
  naLimb(c, -2, -8, -3, 0, 2, '#3a3a40'); naLimb(c, 2, -8, 3, 0, 2, '#3a3a40');
  poly(c, [[-6, -22], [6, -22], [7, -7], [-7, -7]], '#3a5a4a');                     // камзол
  c.fillStyle = '#2a4034'; c.fillRect(-7, -9, 14, 1.4);
  poly(c, [[6, -18], [12, -16], [11, -10], [5, -12]], '#6a2a1a');                    // книга
  c.fillStyle = '#f2e8d0'; c.fillRect(6, -15.6, 5, 0.8);
  ellipse(c, 0, -26, 5.4, 5, '#e8c0a0');
  poly(c, [[-5.4, -27], [-4, -31], [3, -31.6], [5.6, -27.6], [3, -29.4], [-3, -29]], '#5a3a24');   // волосы
  poly(c, [[-4, -22.6], [4, -22.6], [2.6, -18], [0, -17], [-2.6, -18]], '#7a5a3a');   // бородка
  ellipse(c, -1.8, -26.6, 0.8, f === 1 ? 0.2 : 0.75, '#1a0f0a'); ellipse(c, 2, -26.6, 0.8, f === 1 ? 0.2 : 0.75, '#1a0f0a');
  naLimb(c, 4.6, -30, 8, -36, 0.7, '#f2eee4');                                         // перо за ухом
  c.fillStyle = '#3ac87a'; c.fillRect(-7.4, -12, 2, 2); c.fillRect(6.8, -12.6, 1.6, 1.6);   // зелёные пальцы
}
// кузнец Васька под завалом: кожаный фартук, молот, борода в саже; машет рукой «я тут!»
function campDrawVaska(c, f) {
  c.fillStyle = 'rgba(10,8,4,0.32)'; c.beginPath(); c.ellipse(0, 0, 8, 2.2, 0, 0, 7); c.fill();
  naLimb(c, -2.4, -8, -3, 0, 2.4, '#3a3028'); naLimb(c, 2.4, -8, 3, 0, 2.4, '#3a3028');
  poly(c, [[-7, -22], [7, -22], [8, -7], [-8, -7]], '#a04a2a');                     // рубаха
  poly(c, [[-5, -18], [5, -18], [6, -5], [-6, -5]], '#6a4424');                     // фартук
  ellipse(c, 0, -26, 5.6, 5.2, '#d8a880');
  poly(c, [[-5.4, -24.4], [5.4, -24.4], [4, -15], [0, -13], [-4, -15]], '#3a2a20');   // борода в саже
  ellipse(c, -2, -27, 0.8, f === 1 ? 0.2 : 0.75, '#1a0f0a'); ellipse(c, 2, -27, 0.8, f === 1 ? 0.2 : 0.75, '#1a0f0a');
  poly(c, [[-5.4, -28.4], [-4, -32], [4, -32], [5.4, -28.4]], '#5a3a24');
  naLimb(c, 6, -20, 10, -30 - f * 2, 2.2, '#d8a880');                                // машет
  naLimb(c, -6, -18, -9, -10, 2.2, '#d8a880');
  c.fillStyle = '#5a5a62'; c.fillRect(-12, -12, 5, 4); naLimb(c, -9, -8, -9, -2, 1, '#6a4a2a');   // молот
}
// Жмыха Кремнёвая: старейшина Кремнёвки — коренастая, в серо-синей шали, с половником (им же и правит)
function campDrawZhmykha(c, f) {
  c.fillStyle = 'rgba(10,8,4,0.32)'; c.beginPath(); c.ellipse(0, 0, 9, 2.4, 0, 0, 7); c.fill();
  poly(c, [[-8, -20], [8, -20], [10, 0], [-10, 0]], '#5a6a86');                     // юбка
  poly(c, [[-9, -24], [9, -24], [8, -14], [-8, -14]], '#7a8aa6');                   // шаль
  c.fillStyle = '#4a5a76'; for (const x of [-7, -3, 1, 5]) c.fillRect(x, -15, 2, 2);  // бахрома
  ellipse(c, 0, -28, 5.6, 5.2, '#e0b498');
  poly(c, [[-6, -28], [-5, -33], [5, -33], [6, -28], [4, -31], [-4, -31]], '#c8ccd4');   // седые волосы
  ellipse(c, 0, -34, 3, 2, '#c8ccd4');                                                 // пучок
  ellipse(c, -2, -28.4, 0.8, f === 1 ? 0.2 : 0.7, '#1a0f0a'); ellipse(c, 2, -28.4, 0.8, f === 1 ? 0.2 : 0.7, '#1a0f0a');
  c.fillStyle = '#9a5a4a'; c.fillRect(-1.6, -25.4, 3.2, 0.8);                         // поджатые губы
  naLimb(c, 7, -20, 12, -24, 2.2, '#e0b498'); naLimb(c, 12, -24, 12, -36, 1, '#8a8a92');   // половник
  ellipse(c, 12, -37, 2.4, 1.6, '#a8a8b0');
}
// Кремень-младший: задира Кремнёвки — здоровяк в кремнёво-сером жилете, кулаки как булыжники
function campDrawKremen(c, f) {
  c.fillStyle = 'rgba(10,8,4,0.32)'; c.beginPath(); c.ellipse(0, 0, 10, 2.6, 0, 0, 7); c.fill();
  naLimb(c, -3, -9, -4, 0, 3, '#3a3a42'); naLimb(c, 3, -9, 4, 0, 3, '#3a3a42');
  poly(c, [[-9, -26], [9, -26], [8, -8], [-8, -8]], '#b07a5a');                     // рубаха
  poly(c, [[-8, -25], [-2, -25], [-3, -9], [-8, -9]], '#6a7078'); poly(c, [[2, -25], [8, -25], [8, -9], [3, -9]], '#6a7078');   // жилет
  ellipse(c, 0, -30, 6, 5.4, '#e8b890');
  poly(c, [[-6, -28], [6, -28], [4, -21], [0, -19], [-4, -21]], '#c86a2a');         // рыжая борода
  poly(c, [[-6, -31], [-5, -35.6], [5, -35.6], [6, -31]], '#c86a2a');
  ellipse(c, -2.2, -31, 0.9, f === 1 ? 0.2 : 0.8, '#1a0f0a'); ellipse(c, 2.2, -31, 0.9, f === 1 ? 0.2 : 0.8, '#1a0f0a');
  c.fillStyle = '#5a2a1a'; c.fillRect(-3.4, -33.4, 2.4, 0.7); c.fillRect(1, -33.4, 2.4, 0.7);    // нахмуренные брови
  ellipse(c, -11, -14, 3.2, 3, '#e8b890'); ellipse(c, 11, -14, 3.2, 3, '#e8b890');   // кулаки
  naLimb(c, -8, -24, -11, -15, 3, '#b07a5a'); naLimb(c, 8, -24, 11, -15, 3, '#b07a5a');
}
// Campaign-only equipment uses the same shoulder, hand and pixel grid as the
// scribe's book on the mountain. Feet stay on the original scene anchor.
function campStoryProp(c, item, hand) {
  c.save(); c.translate(...hand);
  const band = (a, b, w, color) => fpaSowBand(c, a, b, w, color);
  const shape = (points, color) => fpaSowPolygon(c, points, color);
  const rect = (x, y, w, h, color) => { c.fillStyle = color; c.fillRect(x, y, w, h); };
  if (item === 'tan' || item === 'stick') {
    band([0, item === 'tan' ? -19 : -4], [0, -hand[1]], 1.5, '#70503a');
    if (item === 'tan') { rect(-2,-22,4,4,'#593e29'); rect(-1,-21,2,2,'#ffd870'); }
  } else if (item === 'pim') {
    shape([[-6,-4],[0,-3],[3,-4],[3,1],[0,2],[-6,1]], '#543826');
    shape([[-5.5,-3.5],[0,-2.5],[2.5,-3.5],[2.5,.5],[0,1.5],[-5.5,.5]], '#dfcba2');
    band([0,-2.5],[0,1],.5,'#906f49');
  } else if (item === 'vaska' || item === 'pick') {
    band([-1,4],[1,-5],1.5,'#845a33');
    const head = item === 'pick' ? [[-5,-3],[-1,-6],[2,-6],[5,-4],[1,-4]] : [[-2,-7],[4,-6],[3.5,-3],[-2.5,-4]];
    shape(head,'#626978'); band(head[0],head[1],1,'#acb0b4');
  } else if (item === 'zhmykha') {
    band([-.5,2],[1,-9],1,'#858893');
    shape([[-1,-11],[2,-12],[4,-10.5],[3,-9],[.5,-8.5]],'#b2b5bc');
  } else if (item === 'basket' || item === 'bucket') {
    band([-2,2],[0,-1],.8,'#68553f'); band([0,-1],[2,2],.8,'#68553f');
    shape([[-3,1],[3,1],[2,5],[-2,5]], item === 'basket' ? '#9a7046' : '#838b98');
    rect(-2.5,1,5,1,item === 'basket' ? '#ce9e63' : '#8cc1ce');
  } else if (item === 'sack' || item === 'stone') {
    shape([[-2,-1],[1,-2],[3,0],[3,3],[1.5,5],[-2,4.5],[-3,2]],item === 'sack' ? '#ad9870' : '#8b8790');
    band([-2,0],[0,-1],.7,item === 'sack' ? '#c2b085' : '#b0aaa8');
  }
  c.restore();
}
const CAMP_STORY_FRAMES = new Map();
function campStoryFrame(u, item, view, moving, frame) {
  if (typeof fpaDrawStoryDwarf !== 'function' || !u) return null;
  const key = [u.type,item,view,moving,frame].join('|');
  if (CAMP_STORY_FRAMES.has(key)) return CAMP_STORY_FRAMES.get(key);
  const cv = mkCanvas(80, 96), c = cv.getContext('2d'); c.scale(2,2); c.translate(20,44);
  const actor = {...u, x:0, y:-6/TILE, face:1, vdir:view, action:moving ? {walk:true,path:true} : null};
  const ok = fpaDrawStoryDwarf(c,actor,({view,profile,skin,cloth,drawBody})=>{
    const bob = moving ? Math.sin(frame/WALK_FRAMES*2*Math.PI)*.8 : Math.cos(frame/IDLE_FRAMES*2*Math.PI)*.35;
    const far = [profile ? 1 : -6, -8-bob], grip = [profile ? 4 : 7, (item === 'pim' ? -13 : -11)+bob];
    fpaPoseArm(c,profile?[1.5,-15]:[-4.2,-15],far,cloth,true,1,1);
    fpaPoseHand(c,far,0,skin,true);
    const near=()=>{
      fpaPoseArm(c,profile?[-2.2,-15]:[4.2,-15],grip,cloth,false,1,profile?1:-1);
      fpaPoseShoulder(c,actor,(x,y)=>[profile?-3.2-x:3.7+x,-15+y]);
      campStoryProp(c,item,grip); fpaPoseHand(c,grip,0,skin);
    };
    if(view==='N')near();
    drawBody();
    if(view!=='N')near();
    if(item==='pim') { fpaSowBand(c,[-4,-23],[-5,-29],1,'#eee4c5'); fpaSowBand(c,[-5,-28],[-6,-26],1,'#a5b88e'); }
    if(item==='tan') { fpaSowBand(c,[-5,-25],[5,-25],1,'#d7ad52'); c.fillStyle='#be5c56'; c.fillRect(-.5,-25.5,1,1); }
  },{frame,fallback:true});
  if (!ok) return null;
  CAMP_STORY_FRAMES.set(key,cv);
  if (CAMP_STORY_FRAMES.size > 400) CAMP_STORY_FRAMES.delete(CAMP_STORY_FRAMES.keys().next().value);
  return cv;
}
function campDrawDuelist(c, N) {
  const u = globalThis.FantasyPublishedPortraits?.namedHolder('kremen');
  if (u) {
    let pose = 'fight', phase = 'ready';
    if (Game.time - (N.hurtT ?? -9) < .25) phase = 'hurt';
    else if (N.st === 'chase') {
      pose = 'walk'; phase = Math.floor((N.ph || 0) * WALK_FRAMES / 4) % WALK_FRAMES;
    } else if (N.st === 'atk') {
      const t = N.atkT || 0;
      if (t < .20) phase = 'windup';
      else if (t < .32) phase = 'strike';
      else if (t < .44) phase = 'follow';
    }
    const sp = personSprite(u,'E',pose,phase,{wpn:'fists||1'});
    if (sp?._fantasyAppearance && !sp._pendingSprite) { c.drawImage(sp,-PFX,-PFY,PW,PH); return; }
  }
  c.drawImage(campNpcSprite('kremen',0),-20,-44);
}
function campDrawNpc(c, kind, x, y) {
  const u = globalThis.FantasyPublishedPortraits?.namedHolder(kind);
  const frame = Math.floor(Game.time*4+x)%IDLE_FRAMES;
  if(u && kind==='kremen') {
    const sp=personSprite(u,'S','idle',frame);
    if(sp?._fantasyAppearance && !sp._pendingSprite) {
      c.drawImage(sp,Math.round(x*TILE+16)-PFX,Math.round(y*TILE+26)-PFY,PW,PH); return;
    }
  } else if(u) {
    const scene=campStoryFrame(u,kind,'S',false,frame);
    if(scene) { c.drawImage(scene,Math.round(x*TILE+16)-20,Math.round(y*TILE+26)-44,40,48); return; }
  }
  const t = Game.time, f = (t * 0.5 + x) % 6 < 0.15 ? 1 : 0;
  const s = campNpcSprite(kind, f), bob = Math.sin(t * 1.6 + x) > 0.6 ? -1 : 0;
  c.drawImage(s, Math.round(x * TILE + 16 - 20), Math.round(y * TILE + 26 - 44 + bob));
}
