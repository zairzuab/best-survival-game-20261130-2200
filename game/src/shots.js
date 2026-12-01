// ASHFALL — screenshot staging. Loading the game with ?shot=day (or night,
// build, dawn) plus ?seed= puts the island into one composed, deterministic
// state so the screenshots are real renders of the game's own code, taken in
// a browser, with the same island every time.

import { WORLD_W, WORLD_H } from './config.js';

// Find the first resource of `kind` near (x, y), for staging the player
// beside something worth gathering.
function resourceNear(world, kind, x, y) {
  let best = null;
  let bestD = 1e9;
  for (const r of world.resources) {
    if (r.kind !== kind) continue;
    const d = Math.hypot(r.x - x, r.y - y);
    if (d < bestD) {
      best = r;
      bestD = d;
    }
  }
  return best;
}

// Stage the game into the named shot. Returns the shot name, or null when
// the URL names no shot (normal play).
export function stageShot(game, params) {
  const shot = params.get('shot');
  if (!shot) return null;
  const p = game.player;
  const w = game.world;

  if (shot === 'day') {
    // Mid-morning on Day 1: the survivor beside a pine, pockets half full.
    game.day = 1;
    game.timeOfDay = 0.28;
    p.inventory = { wood: 6, stone: 3, berry: 2, fiber: 2, cooked: 0, meat: 0 };
    const tree = resourceNear(w, 'tree', WORLD_W / 2 + 160, WORLD_H / 2 - 60);
    if (tree) {
      p.x = tree.x - 48;
      p.y = tree.y + 12;
      p.facing = Math.atan2(tree.y - p.y, tree.x - p.x);
      tree.hitsLeft = 1;
      p.gatherTarget = tree;
      p.gatherProgress = 0.55;
      // Clear anything else crowding the survivor so the tree is the nearest
      // resource and the prompt names what the ring is on.
      w.resources = w.resources.filter((r) => r === tree || Math.hypot(r.x - p.x, r.y - p.y) > 80);
    }
    game.prompt = 'Hold E — Chop tree';
  } else if (shot === 'night') {
    // Deep night on Day 2: a campfire lit, three wolves closing in.
    game.day = 2;
    game.timeOfDay = 0.78;
    p.inventory = { wood: 9, stone: 5, berry: 3, fiber: 4, cooked: 1, meat: 0 };
    p.health = 82;
    p.hunger = 64;
    p.x = WORLD_W / 2;
    p.y = WORLD_H / 2;
    w.campfires.push({ x: p.x + 70, y: p.y - 40, lit: true });
    w.campfires.push({ x: p.x - 120, y: p.y + 80, lit: true });
    const spots = [[-260, -140], [240, -180], [280, 160]];
    for (const [dx, dy] of spots) {
      game.wolves.push({ x: p.x + dx, y: p.y + dy, hp: 30, biteCooldown: 0, speed: 128, phase: dx, targetWall: null });
    }
    game.nightSpawned = true;
    game.prompt = 'Wolves! Stay near the fire — Space to swing';
  } else if (shot === 'build') {
    // Late afternoon on Day 2: a wall going up beside a campfire, the signal
    // fire's cost almost met.
    game.day = 2;
    game.timeOfDay = 0.38;
    p.inventory = { wood: 11, stone: 6, berry: 4, fiber: 3, cooked: 2, meat: 1 };
    p.x = WORLD_W / 2;
    p.y = WORLD_H / 2;
    p.facing = Math.PI / 4;
    w.campfires.push({ x: p.x - 90, y: p.y - 70, lit: true });
    w.walls.push({ x: p.x + 40, y: p.y + 90, hp: 60 });
    w.walls.push({ x: p.x + 84, y: p.y + 90, hp: 60 });
    w.walls.push({ x: p.x + 128, y: p.y + 90, hp: 45 });
    game.prompt = '[2] Wall — 3 wood';
  } else if (shot === 'dawn') {
    // Dawn on Day 5: the signal fire is lit, its smoke rising, rescue coming.
    game.day = 5;
    game.timeOfDay = 0.97;
    p.inventory = { wood: 2, stone: 1, berry: 5, fiber: 0, cooked: 3, meat: 2 };
    p.health = 91;
    p.hunger = 78;
    p.x = WORLD_W / 2;
    p.y = WORLD_H / 2 + 40;
    p.facing = -Math.PI / 2;
    w.campfires.push({ x: p.x - 110, y: p.y + 60, lit: true });
    w.walls.push({ x: p.x - 60, y: p.y + 120, hp: 60 });
    w.walls.push({ x: p.x - 16, y: p.y + 120, hp: 60 });
    w.signal = { x: p.x + 90, y: p.y - 60, litAt: 0 };
    // Leave game.signalLitAt null: the rescue timer only starts when the
    // player builds the signal fire in real play, never in a staged shot.
    game.prompt = 'Signal fire lit — rescue is coming!';
  }
  game.state = 'playing';
  return shot;
}
