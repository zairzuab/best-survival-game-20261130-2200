// ASHFALL — tuning constants. One place for every number the game balances on,
// so a play-test can retune the whole game by editing this file alone.

export const VIEW_W = 1280;
export const VIEW_H = 800;

// The island the player survives on, in world pixels. Tiles are 40 px.
export const WORLD_W = 2400;
export const WORLD_H = 1800;
export const TILE = 40;

// A full day (dawn to dawn) in seconds. 0.00 is dawn, 0.55 dusk, 0.65-0.95 night.
export const DAY_SECONDS = 90;
export const NIGHT_START = 0.62;
export const NIGHT_END = 0.96;

export const PLAYER_SPEED = 175;
export const PLAYER_RADIUS = 14;
export const PLAYER_MAX_HEALTH = 100;
export const PLAYER_MAX_HUNGER = 100;
// Hunger drains from full to empty in this many seconds of play.
export const HUNGER_DRAIN_SECONDS = 170;
// Starving drains health this fast (per second).
export const STARVE_DPS = 3;

export const GATHER_RANGE = 78;
export const AXE_RANGE = 64;
export const AXE_ARC = 1.1; // radians either side of the facing direction
export const AXE_COOLDOWN = 0.45;
export const AXE_DAMAGE = 16;

// Hits to harvest each resource, and what one harvest yields.
export const HARVEST = {
  tree: { hits: 3, yield: { wood: 3 } },
  rock: { hits: 3, yield: { stone: 2 } },
  bush: { hits: 2, yield: { berry: 2 } },
  tuft: { hits: 1, yield: { fiber: 1 } },
};

// What each build costs, in inventory items.
export const BUILD_COSTS = {
  campfire: { wood: 4, stone: 2 },
  wall: { wood: 3 },
  signal: { wood: 8, stone: 4, fiber: 2 },
};
export const CAMPFIRE_LIGHT = 230;
export const CAMPFIRE_WOLF_KEEPOUT = 150;
export const WALL_RADIUS = 20;
export const WALL_HP = 60;
export const SIGNAL_RESCUE_SECONDS = 8;

// Food values. Cooked food is worth the trip back to a campfire.
export const FOOD = {
  berry: { hunger: 22, health: 0 },
  cooked: { hunger: 42, health: 8 },
  meat: { hunger: 26, health: -4 },
};

export const WOLF_SPEED = 128;
export const WOLF_RADIUS = 15;
export const WOLF_HP = 30;
export const WOLF_BITE = 9;
export const WOLF_BITE_COOLDOWN = 0.9;
export const WOLF_MEAT_DROP = 2;
// Wolves per night: 1 + floor(day / 2), capped here.
export const WOLF_MAX_PER_NIGHT = 6;

// Survive this many days and light the signal fire to be rescued.
export const WIN_DAY = 5;
