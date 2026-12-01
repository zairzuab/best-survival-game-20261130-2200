// ASHFALL — the island: terrain tiles, the pond, and every gatherable resource.
// The world is built once from a seed; resources remember their remaining hits
// so chopping the same tree twice keeps its damage.

import {
  WORLD_W, WORLD_H, TILE, HARVEST,
} from './config.js';
import { makeRng, randInt, randRange, pick } from './random.js';

// A resource node the player can gather from: tree, rock, bush or tuft.
export function createResource(kind, x, y, rng) {
  const spec = HARVEST[kind];
  return {
    kind, x, y,
    hitsLeft: spec.hits,
    maxHits: spec.hits,
    // A little visual variety so no two trees look identical.
    variant: randInt(rng, 0, 2),
    sway: randRange(rng, 0, Math.PI * 2),
  };
}

// Build the whole island from a seed: ground tiles, one pond, and the resources.
export function createWorld(seed) {
  const rng = makeRng(seed);
  const cols = Math.floor(WORLD_W / TILE);
  const rows = Math.floor(WORLD_H / TILE);

  // Ground shade per tile, 0..1, so the grass is not one flat colour.
  const tiles = [];
  for (let r = 0; r < rows; r++) {
    const row = [];
    for (let c = 0; c < cols; c++) {
      row.push(randRange(rng, 0, 1));
    }
    tiles.push(row);
  }

  // One pond, off-centre, where nothing grows.
  const pond = {
    x: randRange(rng, WORLD_W * 0.62, WORLD_W * 0.78),
    y: randRange(rng, WORLD_H * 0.55, WORLD_H * 0.72),
    rx: randRange(rng, 190, 250),
    ry: randRange(rng, 130, 170),
  };

  const resources = [];
  const isInPond = (x, y) => {
    const dx = (x - pond.x) / pond.rx;
    const dy = (y - pond.y) / pond.ry;
    return dx * dx + dy * dy < 1.05;
  };
  const farFromCenter = (x, y) => Math.hypot(x - WORLD_W / 2, y - WORLD_H / 2) > 130;

  // Scatter each kind in loose clusters, never in the pond or on the spawn clearing.
  const scatter = (kind, count, minGap) => {
    let placed = 0;
    let tries = 0;
    while (placed < count && tries < count * 30) {
      tries++;
      const x = randRange(rng, 70, WORLD_W - 70);
      const y = randRange(rng, 70, WORLD_H - 70);
      if (isInPond(x, y) || !farFromCenter(x, y)) continue;
      if (resources.some((r) => Math.hypot(r.x - x, r.y - y) < minGap)) continue;
      resources.push(createResource(kind, x, y, rng));
      placed++;
    }
  };
  scatter('tree', 52, 64);
  scatter('rock', 20, 90);
  scatter('bush', 18, 90);
  scatter('tuft', 26, 60);

  return {
    seed, cols, rows, tiles, pond, resources,
    campfires: [], // {x, y, lit}
    walls: [], // {x, y, hp}
    signal: null, // {x, y, litAt} once built
  };
}

// The resource closest to (x, y) inside `range`, or null when none is near.
export function nearestResource(world, x, y, range) {
  let best = null;
  let bestD = range;
  for (const r of world.resources) {
    const d = Math.hypot(r.x - x, r.y - y);
    if (d < bestD) {
      best = r;
      bestD = d;
    }
  }
  return best;
}

// True when (x, y) is open ground: inside the island, out of the pond, and
// not inside a tree trunk or a rock (bushes and tufts can be walked through).
export function isWalkable(world, x, y, radius) {
  if (x < radius + 8 || y < radius + 8 || x > WORLD_W - radius - 8 || y > WORLD_H - radius - 8) return false;
  const dx = (x - world.pond.x) / (world.pond.rx - 6);
  const dy = (y - world.pond.y) / (world.pond.ry - 6);
  if (dx * dx + dy * dy < 1) return false;
  for (const r of world.resources) {
    if (r.kind === 'tree' || r.kind === 'rock') {
      const rr = r.kind === 'tree' ? 13 : 17;
      if (Math.hypot(r.x - x, r.y - y) < rr + radius) return false;
    }
  }
  return true;
}

// Move a circle at (x, y) by (dx, dy), sliding along anything solid instead
// of stopping dead: try the full step, then each axis on its own.
export function moveCircle(world, x, y, dx, dy, radius) {
  if (isWalkable(world, x + dx, y + dy, radius)) return [x + dx, y + dy];
  if (isWalkable(world, x + dx, y, radius)) return [x + dx, y];
  if (isWalkable(world, x, y + dy, radius)) return [x, y + dy];
  return [x, y];
}

// The campfire closest to (x, y) inside `range`, or null.
export function nearestCampfire(world, x, y, range) {
  let best = null;
  let bestD = range;
  for (const f of world.campfires) {
    const d = Math.hypot(f.x - x, f.y - y);
    if (d < bestD) {
      best = f;
      bestD = d;
    }
  }
  return best;
}
