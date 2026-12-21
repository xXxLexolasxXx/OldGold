'use strict';
// node tests/visual/carry-turn-qa.cjs
// Measure the belt sent to the dwarf renderer, including when a second hand
// takes over. A sequence of valid but disconnected poses is still a failure.
const inForestBrowser = require('./forest-resources-qa.cjs');

async function carryTurns() {
  const check = (v, msg) => { if (!v) throw Error(msg); };
  check(await LandElementalArt.prepare(), 'Missing tree arms');
  await Promise.all([FantasyPublishedArt.ready, FantasyForestRosterV4.readyPromise]);
  const x = 20.5, y = 20.5, dt = .05;
  const canvas = mkCanvas(336, 336), c = canvas.getContext('2d');
  const native = drawGrabbed;
  let belt, draws = 0, cycles = 0;
  const peak = {tree: 0, water: 0};
  drawGrabbed = function (ctx, victim, bx, by, angle, held) {
    if (ctx === c) {
      check(!belt, 'Two victims for one carrier');
      belt = {x: bx, y: by, held, opacity: ctx.globalAlpha};
    }
    return native.apply(this, arguments);
  };
  try {
    for (const kind of ['oak', 'birch', 'pine', 'fir', 'water']) {
      const water = kind === 'water', group = water ? 'water' : 'tree';
      let i = 0;
      while (!water && i < 256 && entBase({i, x, y}).kind !== kind) i++;
      check(i < 256, 'No sprite for ' + kind);
      for (const [dx, dy] of [[1,0], [1,1], [0,1], [-1,1], [-1,0], [-1,-1], [0,-1], [1,-1]]) {
        const name = kind + ' ' + dx + ',' + dy;
        const e = newEnt({x, y, i, hx:x-.5, hy:y-.5, wx:x-.5, wy:y-.5, water, k:1, phase:0, alpha:1});
        Game.ents = [e];
        Game.time = 306;
        Game.floaters = [];
        const dwarf = spawnUnit('serf', x - .5 + dx, y - .5 + dy);
        dwarf.look = 919;
        entTakes(e, dwarf);
        // Exercise the saved victim portrait, independent of the live unit.
        e.victim = null;
        let last, fading = false, crossing = 0;
        for (let n = 0; n <= 139; n++) {
          if (n) { Game.time += dt; updateEnts(dt); }
          if (e.state === 'drag' && (n < 30 || n > 46) && n % 5) continue;
          belt = null;
          c.setTransform(2, 0, 0, 2, 168 - 2*e.x*TILE, 236 - 2*e.y*TILE);
          drawEnt(c, e);
          draws++;
          if (e.state !== 'drag') {
            check(n >= 136 && !belt && fading && crossing >= 12, name + ' incomplete transfer');
            cycles++;
            break;
          }
          check(belt && belt.held === (grabIdx(e.t) >= 4), name + ' bad grip at ' + n);
          check(Math.abs(belt.opacity - e.alpha) < .001, name + ' detached victim during fade');
          if (e.alpha < .8 && e.alpha > .1) fading = true;
          if (!belt.held) continue;
          const wrist = entHandWorld(e);
          check(Math.hypot(wrist.x - belt.x, wrist.y - belt.y) <= 2.25, name + ' missed belt');
          if (last && n >= 31 && n <= 46) {
            const jump = Math.hypot(belt.x - last.x, belt.y - last.y);
            check(jump < 12, name + ' jumps ' + jump + ' px at ' + n);
            peak[group] = Math.max(peak[group], jump);
            crossing++;
          }
          last = belt;
        }
      }
    }
    check(cycles === 40, 'Carrier never returned');
    return {cycles, draws, peak};
  } finally { drawGrabbed = native; }
}
inForestBrowser(carryTurns).catch(e => { console.error(e); process.exitCode = 1; });
