// ASHFALL — the night's threat: wolves. They spawn at the island's edge after
// dark, lope toward the survivor, and bite when they get close. A campfire's
// glow keeps them at bay, and a wall is something they must chew through.

import {
  WORLD_W, WORLD_H, WOLF_SPEED, WOLF_RADIUS, WOLF_HP, WOLF_BITE,
  WOLF_BITE_COOLDOWN, WOLF_MAX_PER_NIGHT, WALL_RADIUS, WALL_HP,
  CAMPFIRE_WOLF_KEEPOUT,
} from './config.js';
import { clamp } from './random.js';

// One wolf: position, health, and its bite cooldown.
export function createWolf(x, y) {
  return {
    x, y,
    hp: WOLF_HP,
    biteCooldown: 0,
    // A little per-wolf pace and wander so the pack does not move as one.
    speed: WOLF_SPEED * (0.9 + Math.random() * 0.25),
    phase: Math.random() * Math.PI * 2,
    targetWall: null,
  };
}

// How many wolves this night brings: one more every two days, up to the cap.
export function wolvesForNight(day) {
  return Math.min(1 + Math.floor(day / 2), WOLF_MAX_PER_NIGHT);
}

// Spawn `count` wolves just inside the island's edge, on the side farthest
// from the player so they arrive as a threat, not on top of the survivor.
export function spawnWolves(wolves, world, player, count) {
  for (let i = 0; i < count; i++) {
    const side = Math.floor(Math.random() * 4);
    let x;
    let y;
    if (side === 0) { x = 60 + Math.random() * (WORLD_W - 120); y = 60; }
    else if (side === 1) { x = 60 + Math.random() * (WORLD_W - 120); y = WORLD_H - 60; }
    else if (side === 2) { x = 60; y = 60 + Math.random() * (WORLD_H - 120); }
    else { x = WORLD_W - 60; y = 60 + Math.random() * (WORLD_H - 120); }
    // Nudge the spawn to the far side of the player when it landed too close.
    if (Math.hypot(x - player.x, y - player.y) < 500) {
      x = clamp(WORLD_W - x, 60, WORLD_W - 60);
      y = clamp(WORLD_H - y, 60, WORLD_H - 60);
    }
    wolves.push(createWolf(x, y));
  }
}

// Steer one wolf for a frame: chase the player, keep out of campfire glow,
// and chew through a wall that stands between it and the survivor.
// Returns an event string ('bite', 'wall-broken', or null).
export function updateWolf(wolf, world, player, dt, time) {
  wolf.biteCooldown = Math.max(0, wolf.biteCooldown - dt);

  const dx = player.x - wolf.x;
  const dy = player.y - wolf.y;
  const d = Math.hypot(dx, dy) || 1;
  const nx = dx / d;
  const ny = dy / d;

  // Campfire glow is a wall wolves will not cross: slide around its edge.
  for (const fire of world.campfires) {
    const fd = Math.hypot(wolf.x - fire.x, wolf.y - fire.y);
    if (fd < CAMPFIRE_WOLF_KEEPOUT && d > 60) {
      const fx = (wolf.x - fire.x) / (fd || 1);
      const fy = (wolf.y - fire.y) / (fd || 1);
      wolf.x += fx * wolf.speed * dt * 0.6;
      wolf.y += fy * wolf.speed * dt * 0.6;
      return null;
    }
  }

  // A wall in the way gets chewed, not walked through.
  const wall = world.walls.find((w) => Math.hypot(w.x - wolf.x, w.y - wolf.y) < WALL_RADIUS + WOLF_RADIUS + 4);
  if (wall && d > WOLF_RADIUS + 16) {
    wolf.targetWall = wall;
    wall.hp -= 14 * dt;
    if (wall.hp <= 0) {
      world.walls = world.walls.filter((w) => w !== wall);
      wolf.targetWall = null;
      return 'wall-broken';
    }
    return null;
  }
  wolf.targetWall = null;

  // A little weave so the pack does not march in a straight line.
  const weave = Math.sin(time * 2 + wolf.phase) * 0.25;
  const mx = nx - ny * weave;
  const my = ny + nx * weave;
  const ml = Math.hypot(mx, my) || 1;
  wolf.x += (mx / ml) * wolf.speed * dt;
  wolf.y += (my / ml) * wolf.speed * dt;

  // Close enough to bite: damage, a shove, and a short cooldown.
  if (d < WOLF_RADIUS + 16 && wolf.biteCooldown <= 0) {
    wolf.biteCooldown = WOLF_BITE_COOLDOWN;
    player.health = clamp(player.health - WOLF_BITE, 0, 100);
    player.hurtFlash = 0.5;
    const push = 26;
    player.x = clamp(player.x + nx * push, 20, WORLD_W - 20);
    player.y = clamp(player.y + ny * push, 20, WORLD_H - 20);
    return 'bite';
  }
  return null;
}

// The player's axe swing: every wolf inside range and inside the swing arc
// takes damage. Returns the wolves that died, so the caller can drop meat.
export function axeHit(wolves, player) {
  const slain = [];
  for (const wolf of wolves) {
    const d = Math.hypot(wolf.x - player.x, wolf.y - player.y);
    if (d > 64 + WOLF_RADIUS) continue;
    const ang = Math.atan2(wolf.y - player.y, wolf.x - player.x);
    let diff = ang - player.facing;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    if (Math.abs(diff) > 1.1) continue;
    wolf.hp -= 16;
    // A solid hit knocks the wolf back a step.
    wolf.x += Math.cos(ang) * 22;
    wolf.y += Math.sin(ang) * 22;
    if (wolf.hp <= 0) slain.push(wolf);
  }
  return slain;
}
