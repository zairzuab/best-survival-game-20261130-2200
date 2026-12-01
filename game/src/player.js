// ASHFALL — the survivor: movement, gathering, building, eating, and the
// inventory. The player is a plain object; every system reads it, nothing
// else owns the numbers the HUD shows.

import {
  WORLD_W, WORLD_H, PLAYER_SPEED, PLAYER_RADIUS, PLAYER_MAX_HEALTH,
  PLAYER_MAX_HUNGER, HUNGER_DRAIN_SECONDS, STARVE_DPS, GATHER_RANGE,
  HARVEST, BUILD_COSTS, FOOD,
} from './config.js';
import { clamp } from './random.js';
import { nearestResource, nearestCampfire, moveCircle } from './world.js';

// A fresh survivor in the middle of the island, pockets empty.
export function createPlayer() {
  return {
    x: WORLD_W / 2,
    y: WORLD_H / 2,
    facing: -Math.PI / 2, // looking up at the start
    health: PLAYER_MAX_HEALTH,
    hunger: PLAYER_MAX_HUNGER,
    inventory: { wood: 0, stone: 0, berry: 0, fiber: 0, cooked: 0, meat: 0 },
    gathered: 0, // total items gathered, for the score
    built: 0, // things built, for the score
    wolvesSlain: 0,
    moving: false,
    // Gathering progress on the resource currently being worked (0..1).
    gatherTarget: null,
    gatherProgress: 0,
    axeCooldown: 0,
    swing: 0, // axe swing animation timer, 0 when idle
    hurtFlash: 0,
  };
}

// Add `items` (an object like {wood: 3}) to the inventory and count them.
export function addItems(player, items) {
  for (const [kind, n] of Object.entries(items)) {
    player.inventory[kind] = (player.inventory[kind] || 0) + n;
    player.gathered += n;
  }
}

// True when the inventory holds at least every item in `cost`.
export function canAfford(player, cost) {
  return Object.entries(cost).every(([kind, n]) => (player.inventory[kind] || 0) >= n);
}

// Take `cost` out of the inventory. Call only after canAfford said yes.
export function payCost(player, cost) {
  for (const [kind, n] of Object.entries(cost)) player.inventory[kind] -= n;
}

// Walk with WASD/arrows. The facing follows the last movement direction.
export function updatePlayerMovement(player, world, keys, dt) {
  let dx = 0;
  let dy = 0;
  if (keys['arrowleft'] || keys['a']) dx -= 1;
  if (keys['arrowright'] || keys['d']) dx += 1;
  if (keys['arrowup'] || keys['w']) dy -= 1;
  if (keys['arrowdown'] || keys['s']) dy += 1;
  player.moving = dx !== 0 || dy !== 0;
  if (!player.moving) return;
  const len = Math.hypot(dx, dy);
  dx /= len;
  dy /= len;
  player.facing = Math.atan2(dy, dx);
  const step = PLAYER_SPEED * dt;
  [player.x, player.y] = moveCircle(world, player.x, player.y, dx * step, dy * step, PLAYER_RADIUS);
}

// Hunger always drains; an empty stomach eats health instead. Returns true
// while the player is starving, so the HUD can flash the hunger bar.
export function updatePlayerNeeds(player, dt) {
  player.hunger = clamp(player.hunger - (PLAYER_MAX_HUNGER / HUNGER_DRAIN_SECONDS) * dt, 0, PLAYER_MAX_HUNGER);
  if (player.hunger <= 0) {
    player.health = clamp(player.health - STARVE_DPS * dt, 0, PLAYER_MAX_HEALTH);
    return true;
  }
  return false;
}

// Work the nearest resource while the gather key (or mouse) is held: each
// full progress bar is one hit, and the last hit harvests it into inventory.
// Returns a short event string for the toast/sound layer, or null.
export function updateGathering(player, world, gathering, dt) {
  const target = nearestResource(world, player.x, player.y, GATHER_RANGE);
  if (!gathering || !target) {
    player.gatherTarget = null;
    player.gatherProgress = 0;
    return null;
  }
  player.gatherTarget = target;
  player.facing = Math.atan2(target.y - player.y, target.x - player.x);
  player.gatherProgress += dt / 0.55; // one hit per 0.55 s of holding
  if (player.gatherProgress < 1) return null;
  player.gatherProgress = 0;
  target.hitsLeft -= 1;
  if (target.hitsLeft > 0) return `hit:${target.kind}`;
  // Harvested: the node is gone and its yield lands in the inventory.
  world.resources = world.resources.filter((r) => r !== target);
  const spec = HARVEST[target.kind];
  addItems(player, spec.yield);
  const gained = Object.entries(spec.yield).map(([k, n]) => `+${n} ${k}`).join(', ');
  return `gathered:${gained}`;
}

// Build `kind` ('campfire' | 'wall' | 'signal') in front of the player.
// Returns an event string for the toast/sound layer.
export function tryBuild(player, world, kind) {
  const cost = BUILD_COSTS[kind];
  if (!canAfford(player, cost)) return 'build:poor';
  const bx = player.x + Math.cos(player.facing) * 52;
  const by = player.y + Math.sin(player.facing) * 52;
  if (kind === 'signal' && world.signal) return 'build:has-signal';
  if (kind === 'campfire' && nearestCampfire(world, bx, by, 90)) return 'build:crowded';
  if (kind === 'wall' && world.walls.some((w) => Math.hypot(w.x - bx, w.y - by) < 46)) return 'build:crowded';
  payCost(player, cost);
  player.built += 1;
  if (kind === 'campfire') world.campfires.push({ x: bx, y: by, lit: true });
  if (kind === 'wall') world.walls.push({ x: bx, y: by, hp: 60 });
  if (kind === 'signal') world.signal = { x: bx, y: by, litAt: null };
  return `build:${kind}`;
}

// Cook one berry at a nearby campfire into a cooked berry. Returns an event.
export function tryCook(player, world) {
  const fire = nearestCampfire(world, player.x, player.y, 110);
  if (!fire) return 'cook:nofire';
  if ((player.inventory.berry || 0) < 1) return 'cook:noberry';
  player.inventory.berry -= 1;
  player.inventory.cooked = (player.inventory.cooked || 0) + 1;
  return 'cook:done';
}

// Eat the best food on hand (cooked first, then berry, then meat). Returns
// an event string, or 'eat:none' with empty pockets.
export function tryEat(player) {
  for (const kind of ['cooked', 'berry', 'meat']) {
    if ((player.inventory[kind] || 0) > 0) {
      player.inventory[kind] -= 1;
      const food = FOOD[kind];
      player.hunger = clamp(player.hunger + food.hunger, 0, PLAYER_MAX_HUNGER);
      player.health = clamp(player.health + food.health, 0, PLAYER_MAX_HEALTH);
      return `eat:${kind}`;
    }
  }
  return 'eat:none';
}
