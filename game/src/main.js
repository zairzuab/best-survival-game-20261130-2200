// ASHFALL — the game itself: the loop, the day/night clock, input, and the
// state machine (title -> playing -> won / over). Everything else is a
// module this file wires together: world, player, wolves, render, audio.

import {
  VIEW_W, VIEW_H, DAY_SECONDS, AXE_COOLDOWN, WIN_DAY,
  SIGNAL_RESCUE_SECONDS, GATHER_RANGE, FOOD,
} from './config.js';
import { clamp } from './random.js';
import { createWorld, nearestResource, nearestCampfire } from './world.js';
import {
  createPlayer, updatePlayerMovement, updatePlayerNeeds, updateGathering,
  tryBuild, tryCook, tryEat, addItems,
} from './player.js';
import { spawnWolves, wolvesForNight, updateWolf, axeHit } from './wolves.js';
import { render, isNight } from './render.js';
import { sfx, ensureAudio, toggleMute } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

// One game: the world, the survivor, the night's wolves, and the transient
// bits (particles, floating text, toasts) that make hits and harvests read.
function createGame(seed) {
  return {
    seed,
    world: createWorld(seed),
    player: createPlayer(),
    wolves: [],
    particles: [],
    floats: [],
    toasts: [],
    day: 1,
    timeOfDay: 0.08, // just after dawn
    state: 'title', // title | playing | paused | over | won
    score: 0,
    bestScore: Number(localStorage.getItem('ashfall-best') || 0),
    nightSpawned: false,
    signalLitAt: null,
    starving: false,
    prompt: '',
    elapsed: 0,
  };
}

let game = createGame(1);
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 1);
if (seed !== 1) game = createGame(seed);
// A staged screenshot starts straight in play (stageShot set the state);
// everyone else gets the title screen.
stageShot(game, params);
requestAnimationFrame(frame);

// --- toasts, particles, floating text ----------------------------------------

function toast(text, color = '#fff', seconds = 2.6) {
  game.toasts.push({ text, color, life: seconds, maxLife: seconds });
  if (game.toasts.length > 3) game.toasts.shift();
}

function burst(x, y, color, n, speed = 90) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.4 + Math.random() * 0.8);
    game.particles.push({
      x, y,
      vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30,
      life: 0.5 + Math.random() * 0.4, maxLife: 0.9,
      size: 2 + Math.random() * 2.5, color,
    });
  }
}

function floatText(x, y, text, color = '#ffd166') {
  game.floats.push({ x, y, text, color, life: 1.1, maxLife: 1.1 });
}

// --- events: one place turns game events into sound, toast and particles -----

function handleEvent(ev) {
  if (!ev) return;
  const [kind, detail] = ev.split(':');
  const p = game.player;
  if (kind === 'hit') {
    sfx.chop();
    const t = p.gatherTarget;
    if (t) burst(t.x, t.y - 10, '#c9a86a', 4, 60);
  } else if (kind === 'gathered') {
    sfx.gather();
    const t = p.gatherTarget;
    if (t) burst(t.x, t.y - 10, '#8be28b', 8, 80);
    floatText(p.x, p.y - 34, detail, '#8be28b');
    toast(detail, '#8be28b', 1.8);
  } else if (kind === 'build' && detail === 'poor') {
    sfx.error();
    toast('Not enough resources', '#ff9a9a');
  } else if (kind === 'build' && detail === 'crowded') {
    sfx.error();
    toast('No room to build here', '#ff9a9a');
  } else if (kind === 'build' && detail === 'has-signal') {
    toast('The signal fire is already lit', '#ffd166');
  } else if (kind === 'build') {
    sfx.build();
    burst(p.x + Math.cos(p.facing) * 52, p.y + Math.sin(p.facing) * 52, '#c9a86a', 10, 70);
    toast(detail === 'signal' ? 'Signal fire built — rescue is coming!' : `Built a ${detail}`, '#8be28b');
    if (detail === 'signal') game.signalLitAt = game.elapsed;
  } else if (kind === 'cook' && detail === 'done') {
    sfx.cook();
    toast('Cooked a berry (+42 hunger, +8 health)', '#ffb347');
  } else if (kind === 'cook') {
    sfx.error();
    toast(detail === 'nofire' ? 'Cook at a campfire' : 'No berries to cook', '#ff9a9a');
  } else if (kind === 'eat' && detail !== 'none') {
    sfx.eat();
    const food = FOOD[detail];
    toast(`Ate ${detail} (+${food.hunger} hunger)`, '#8be28b', 1.6);
  } else if (kind === 'eat') {
    toast('Nothing to eat — gather berries', '#ff9a9a');
  } else if (kind === 'bite') {
    sfx.hurt();
    toast('A wolf bit you!', '#ff6b6b', 1.4);
  } else if (kind === 'wall-broken') {
    sfx.chop();
    toast('A wolf broke through your wall!', '#ff6b6b');
  }
}

// --- input --------------------------------------------------------------------

const keys = {};
let mouse = { x: 0, y: 0, down: false };
let gatherHeld = false;

function canvasPos(e) {
  const rect = canvas.getBoundingClientRect();
  return { x: (e.clientX - rect.left) * (VIEW_W / rect.width), y: (e.clientY - rect.top) * (VIEW_H / rect.height) };
}

window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  ensureAudio();
  if (e.repeat) return;
  keys[k] = true;
  if (game.state === 'title' && (k === 'enter' || k === ' ')) startGame();
  else if ((game.state === 'over' || game.state === 'won') && k === 'r') restart();
  else if (game.state === 'playing' && k === 'p') game.state = 'paused';
  else if (game.state === 'paused' && k === 'p') game.state = 'playing';
  else if (game.state === 'playing' && k === 'm') toast(toggleMute() ? 'Muted' : 'Sound on', '#ccc', 1.2);
  else if (game.state === 'playing' && k === 'e') gatherHeld = true;
  else if (game.state === 'playing' && k === ' ') swingAxe();
  else if (game.state === 'playing' && k === 'q') handleEvent(tryEat(game.player));
  else if (game.state === 'playing' && k === 'c') handleEvent(tryCook(game.player, game.world));
  else if (game.state === 'playing' && k === '1') handleEvent(tryBuild(game.player, game.world, 'campfire'));
  else if (game.state === 'playing' && k === '2') handleEvent(tryBuild(game.player, game.world, 'wall'));
  else if (game.state === 'playing' && k === '3') handleEvent(tryBuild(game.player, game.world, 'signal'));
});
window.addEventListener('keyup', (e) => {
  const k = e.key.toLowerCase();
  keys[k] = false;
  if (k === 'e') gatherHeld = false;
});
canvas.addEventListener('mousedown', (e) => {
  ensureAudio();
  if (game.state === 'title') { startGame(); return; }
  if (game.state === 'over' || game.state === 'won') return;
  mouse = { ...canvasPos(e), down: true };
  // Clicking near a resource gathers it; clicking a wolf swings at it.
  const p = game.player;
  const target = nearestResource(game.world, p.x, p.y, GATHER_RANGE);
  const wolfNear = game.wolves.some((w) => Math.hypot(w.x - p.x, w.y - p.y) < 90);
  if (wolfNear) swingAxe();
  else if (target) gatherHeld = true;
  else {
    // Clicking empty ground walks the survivor toward it (a nudge, not a path).
    p.facing = Math.atan2(mouse.y - (VIEW_H / 2), mouse.x - (VIEW_W / 2));
  }
});
window.addEventListener('mouseup', () => {
  mouse.down = false;
  gatherHeld = keys['e'] === true;
});
canvas.addEventListener('mousemove', (e) => {
  mouse = { ...canvasPos(e), down: mouse.down };
});

// The axe swing: a short animation, a cooldown, and damage to wolves in arc.
function swingAxe() {
  const p = game.player;
  if (p.axeCooldown > 0 || game.state !== 'playing') return;
  p.axeCooldown = AXE_COOLDOWN;
  p.swing = 0.35;
  sfx.swing();
  const slain = axeHit(game.wolves, p);
  for (const wolf of slain) {
    game.wolves = game.wolves.filter((w) => w !== wolf);
    p.wolvesSlain += 1;
    addItems(p, { meat: 2 });
    burst(wolf.x, wolf.y, '#c8ccd4', 10, 100);
    floatText(wolf.x, wolf.y - 20, '+2 meat', '#ffb347');
    sfx.wolfDie();
  }
  if (slain.length > 0) toast(`Wolf down! +2 meat`, '#ffb347', 1.6);
}

// --- flow ---------------------------------------------------------------------

function startGame() {
  if (game.state !== 'title') return;
  game.state = 'playing';
  sfx.dawn();
  toast('Day 1 — gather wood, stone and berries before dark', '#ffe9a8', 3.5);
}

function restart() {
  const best = Math.max(game.bestScore, game.score);
  localStorage.setItem('ashfall-best', String(best));
  game = createGame(game.seed);
  game.bestScore = best;
  game.state = 'playing';
}

// --- the loop -----------------------------------------------------------------

let last = performance.now();

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const time = now / 1000;
  const p = game.player;

  if (game.state === 'playing') {
    game.elapsed += dt;
    p.axeCooldown = Math.max(0, p.axeCooldown - dt);
    p.swing = Math.max(0, p.swing - dt);
    p.hurtFlash = Math.max(0, p.hurtFlash - dt);

    // The clock: one day per DAY_SECONDS, rolling into the next at dawn.
    const prev = game.timeOfDay;
    game.timeOfDay += dt / DAY_SECONDS;
    if (game.timeOfDay >= 1) {
      game.timeOfDay -= 1;
      game.day += 1;
      game.nightSpawned = false;
      toast(`Day ${game.day} — ${game.day >= WIN_DAY ? 'light the signal fire!' : 'the island wakes'}`, '#ffe9a8', 3);
      sfx.dawn();
    }
    // Night falls: the wolves come out once per night, with a howl.
    if (!game.nightSpawned && isNight(game.timeOfDay) && game.timeOfDay - prev > 0) {
      game.nightSpawned = true;
      const n = wolvesForNight(game.day);
      spawnWolves(game.wolves, game.world, p, n);
      toast(`Night ${game.day} — ${n} ${n === 1 ? 'wolf' : 'wolves'} hunt!`, '#ff9a9a', 3);
      sfx.howl();
    }

    updatePlayerMovement(p, game.world, keys, dt);
    game.starving = updatePlayerNeeds(p, dt);
    handleEvent(updateGathering(p, game.world, gatherHeld, dt));

    // Wolves: each one chases, bites, or chews a wall.
    for (const wolf of [...game.wolves]) {
      handleEvent(updateWolf(wolf, game.world, p, dt, time));
    }
    // The signal fire, once lit, brings the rescue boat after a short wait.
    if (game.signalLitAt !== null && game.elapsed - game.signalLitAt > SIGNAL_RESCUE_SECONDS && game.day >= 1) {
      game.state = 'won';
      sfx.win();
    }

    // Score: days survived most, then everything gathered and built.
    game.score = (game.day - 1) * 100 + Math.floor(game.elapsed / 10) + p.gathered * 2 + p.built * 15 + p.wolvesSlain * 25;
    if (game.score > game.bestScore) game.bestScore = game.score;

    // The prompt line: what the nearest thing offers, or nothing.
    const near = nearestResource(game.world, p.x, p.y, GATHER_RANGE);
    const nearFire = nearestCampfire(game.world, p.x, p.y, 110);
    if (near) game.prompt = `Hold E — ${{ tree: 'Chop tree', rock: 'Mine rock', bush: 'Pick berries', tuft: 'Gather fiber' }[near.kind]}`;
    else if (nearFire && (p.inventory.berry || 0) > 0) game.prompt = 'Press C — Cook a berry';
    else if (game.wolves.length > 0 && isNight(game.timeOfDay)) game.prompt = 'Wolves! Stay near the fire — Space to swing';
    else game.prompt = '';

    // Particles drift and fade; floating text rises and fades.
    for (const pt of game.particles) {
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy -= 20 * dt;
      pt.life -= dt;
    }
    game.particles = game.particles.filter((pt) => pt.life > 0);
    for (const f of game.floats) {
      f.y -= 26 * dt;
      f.life -= dt;
    }
    game.floats = game.floats.filter((f) => f.life > 0);
    for (const t of game.toasts) t.life -= dt;
    game.toasts = game.toasts.filter((t) => t.life > 0);

    if (p.health <= 0) {
      game.state = 'over';
      const best = Math.max(game.bestScore, game.score);
      localStorage.setItem('ashfall-best', String(best));
    }
  }

  render(ctx, game, time);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
