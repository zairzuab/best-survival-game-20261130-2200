// ASHFALL — everything the player sees: the island, the survivor, the wolves,
// the firelight, and the HUD. The camera follows the player; the day/night
// overlay and the campfire glow are drawn after the world, the HUD last so
// it is never dimmed by the night.

import {
  VIEW_W, VIEW_H, TILE, WORLD_W, WORLD_H, PLAYER_MAX_HEALTH,
  PLAYER_MAX_HUNGER, CAMPFIRE_LIGHT, WALL_RADIUS, BUILD_COSTS,
} from './config.js';
import { clamp } from './random.js';

// How dark the night overlay gets (0 = noon, 1 = pitch black) for a time of
// day in [0, 1): dawn 0, noon 0.25, dusk 0.6, deep night 0.8.
export function darknessAt(timeOfDay) {
  if (timeOfDay < 0.5) return 0.06 + 0.1 * Math.sin((timeOfDay / 0.5) * Math.PI) * 0.4;
  if (timeOfDay < 0.62) return 0.1 + ((timeOfDay - 0.5) / 0.12) * 0.35;
  if (timeOfDay < 0.96) return 0.45 + 0.17 * Math.sin(((timeOfDay - 0.62) / 0.34) * Math.PI);
  return 0.45 - ((timeOfDay - 0.96) / 0.04) * 0.35;
}

export function isNight(timeOfDay) {
  return timeOfDay >= 0.62 && timeOfDay < 0.96;
}

// The camera's top-left corner, following the player and clamped to the island.
function cameraFor(player) {
  return {
    x: clamp(player.x - VIEW_W / 2, 0, WORLD_W - VIEW_W),
    y: clamp(player.y - VIEW_H / 2, 0, WORLD_H - VIEW_H),
  };
}

// --- terrain ----------------------------------------------------------------

function drawGround(ctx, world, cam, time) {
  const c0 = Math.max(0, Math.floor(cam.x / TILE));
  const r0 = Math.max(0, Math.floor(cam.y / TILE));
  const c1 = Math.min(world.cols - 1, Math.ceil((cam.x + VIEW_W) / TILE));
  const r1 = Math.min(world.rows - 1, Math.ceil((cam.y + VIEW_H) / TILE));
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      const v = world.tiles[r][c];
      const g = 122 + Math.floor(v * 26);
      ctx.fillStyle = `rgb(${74 + Math.floor(v * 14)}, ${g}, ${52 + Math.floor(v * 10)})`;
      ctx.fillRect(c * TILE - cam.x, r * TILE - cam.y, TILE + 1, TILE + 1);
      // A few grass blades per tile, swaying gently.
      if (v > 0.72) {
        ctx.strokeStyle = 'rgba(46, 92, 40, 0.7)';
        ctx.lineWidth = 1.5;
        const bx = c * TILE + 12 + v * 16 - cam.x;
        const by = r * TILE + 14 + v * 12 - cam.y;
        const sway = Math.sin(time * 1.4 + c * 1.7 + r * 2.3) * 2;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + sway, by - 7);
        ctx.moveTo(bx + 6, by + 2);
        ctx.lineTo(bx + 6 + sway, by - 5);
        ctx.stroke();
      }
    }
  }
  // The pond: layered blue ellipses with a pale shore ring.
  const px = world.pond.x - cam.x;
  const py = world.pond.y - cam.y;
  ctx.fillStyle = '#c9b078';
  ctx.beginPath();
  ctx.ellipse(px, py, world.pond.rx + 10, world.pond.ry + 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3f7fae';
  ctx.beginPath();
  ctx.ellipse(px, py, world.pond.rx, world.pond.ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath();
  ctx.ellipse(px - world.pond.rx * 0.25, py - world.pond.ry * 0.3, world.pond.rx * 0.45, world.pond.ry * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();
}

// --- resources and buildings ------------------------------------------------

function drawTree(ctx, r, cam, time) {
  const x = r.x - cam.x;
  const y = r.y - cam.y;
  const sway = Math.sin(time * 1.2 + r.sway) * 2;
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(x, y + 10, 20, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#6b4a2b';
  ctx.fillRect(x - 4, y - 6, 8, 18);
  const greens = ['#2e6b2f', '#357a33', '#2a5e2b'];
  ctx.fillStyle = greens[r.variant];
  ctx.beginPath();
  ctx.arc(x + sway, y - 22, 20, 0, Math.PI * 2);
  ctx.arc(x - 12 + sway, y - 10, 13, 0, Math.PI * 2);
  ctx.arc(x + 12 + sway, y - 10, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.beginPath();
  ctx.arc(x - 6 + sway, y - 28, 9, 0, Math.PI * 2);
  ctx.fill();
  if (r.hitsLeft < r.maxHits) {
    // A hit tree shows its remaining health as a small ring.
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y - 22, 26, -Math.PI / 2, -Math.PI / 2 + (r.hitsLeft / r.maxHits) * Math.PI * 2);
    ctx.stroke();
  }
}

function drawRock(ctx, r, cam) {
  const x = r.x - cam.x;
  const y = r.y - cam.y;
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(x, y + 8, 20, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8d8d94';
  ctx.beginPath();
  ctx.moveTo(x - 18, y + 8);
  ctx.lineTo(x - 12, y - 12);
  ctx.lineTo(x + 4, y - 18);
  ctx.lineTo(x + 18, y - 4);
  ctx.lineTo(x + 14, y + 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#a9a9b0';
  ctx.beginPath();
  ctx.moveTo(x - 12, y - 12);
  ctx.lineTo(x + 4, y - 18);
  ctx.lineTo(x + 10, y - 6);
  ctx.lineTo(x - 4, y - 2);
  ctx.closePath();
  ctx.fill();
  if (r.hitsLeft < r.maxHits) {
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y - 6, 26, -Math.PI / 2, -Math.PI / 2 + (r.hitsLeft / r.maxHits) * Math.PI * 2);
    ctx.stroke();
  }
}

function drawBush(ctx, r, cam, time) {
  const x = r.x - cam.x;
  const y = r.y - cam.y;
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(x, y + 7, 18, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3d7a35';
  ctx.beginPath();
  ctx.arc(x, y - 2, 15, 0, Math.PI * 2);
  ctx.arc(x - 11, y + 2, 10, 0, Math.PI * 2);
  ctx.arc(x + 11, y + 2, 10, 0, Math.PI * 2);
  ctx.fill();
  // Berries: red dots that disappear as the bush is picked.
  const berries = Math.ceil((r.hitsLeft / r.maxHits) * 6);
  ctx.fillStyle = '#e5484d';
  for (let i = 0; i < berries; i++) {
    const a = (i / 6) * Math.PI * 2 + r.sway;
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * 9, y - 2 + Math.sin(a) * 6, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  void time;
}

function drawTuft(ctx, r, cam, time) {
  const x = r.x - cam.x;
  const y = r.y - cam.y;
  ctx.strokeStyle = '#c9a86a';
  ctx.lineWidth = 2;
  const sway = Math.sin(time * 1.6 + r.sway) * 3;
  ctx.beginPath();
  for (let i = -2; i <= 2; i++) {
    ctx.moveTo(x + i * 4, y + 4);
    ctx.lineTo(x + i * 4 + sway * (i + 3) * 0.3, y - 8 - Math.abs(i));
  }
  ctx.stroke();
}

function drawCampfire(ctx, f, cam, time, night) {
  const x = f.x - cam.x;
  const y = f.y - cam.y;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(x, y + 8, 24, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7d7d84';
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * 16, y + Math.sin(a) * 9, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#5a3a22';
  ctx.save();
  ctx.translate(x, y + 2);
  ctx.rotate(0.5);
  ctx.fillRect(-14, -3, 28, 6);
  ctx.rotate(-1.0);
  ctx.fillRect(-14, -3, 28, 6);
  ctx.restore();
  // The flame: three flickering tongues, bigger after dark.
  const flick = Math.sin(time * 9 + f.x) * 2 + Math.sin(time * 13) * 1.5;
  const h = (night ? 26 : 20) + flick;
  ctx.fillStyle = '#ff9f1c';
  ctx.beginPath();
  ctx.moveTo(x - 9, y + 2);
  ctx.quadraticCurveTo(x - 4, y - h * 0.6, x, y - h);
  ctx.quadraticCurveTo(x + 4, y - h * 0.6, x + 9, y + 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffe066';
  ctx.beginPath();
  ctx.moveTo(x - 5, y + 2);
  ctx.quadraticCurveTo(x - 2, y - h * 0.4, x, y - h * 0.6);
  ctx.quadraticCurveTo(x + 2, y - h * 0.4, x + 5, y + 2);
  ctx.closePath();
  ctx.fill();
}

function drawWall(ctx, w, cam) {
  const x = w.x - cam.x;
  const y = w.y - cam.y;
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(x, y + 8, WALL_RADIUS + 4, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8a5a33';
  ctx.fillRect(x - WALL_RADIUS, y - 16, WALL_RADIUS * 2, 26);
  ctx.fillStyle = '#a9743f';
  for (let i = -1; i <= 1; i++) ctx.fillRect(x + i * 13 - 5, y - 16, 10, 26);
  ctx.fillStyle = '#6b4423';
  ctx.fillRect(x - WALL_RADIUS, y - 4, WALL_RADIUS * 2, 4);
  if (w.hp < 60) {
    ctx.fillStyle = '#e5484d';
    ctx.fillRect(x - WALL_RADIUS, y - 24, WALL_RADIUS * 2 * (w.hp / 60), 4);
  }
}

function drawSignalFire(ctx, s, cam, time) {
  const x = s.x - cam.x;
  const y = s.y - cam.y;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(x, y + 10, 30, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  // A log teepee with a tall flame and a smoke column the rescue can see.
  ctx.strokeStyle = '#5a3a22';
  ctx.lineWidth = 6;
  for (const [dx, dy] of [[-16, 6], [16, 6], [0, -2]]) {
    ctx.beginPath();
    ctx.moveTo(x + dx, y + 8);
    ctx.lineTo(x, y - 26 + dy);
    ctx.stroke();
  }
  const flick = Math.sin(time * 8) * 3;
  ctx.fillStyle = '#ff7b00';
  ctx.beginPath();
  ctx.moveTo(x - 12, y + 4);
  ctx.quadraticCurveTo(x - 5, y - 34, x, y - 44 + flick);
  ctx.quadraticCurveTo(x + 5, y - 34, x + 12, y + 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(200,200,210,0.5)';
  for (let i = 0; i < 4; i++) {
    const sy = y - 50 - i * 22 - ((time * 12 + i * 30) % 30);
    ctx.beginPath();
    ctx.arc(x + Math.sin(time + i * 2) * 8 + i * 3, sy, 10 + i * 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

// --- creatures ----------------------------------------------------------------

function drawPlayer(ctx, p, cam, time) {
  const x = p.x - cam.x;
  const y = p.y - cam.y;
  const bob = p.moving ? Math.sin(time * 11) * 2 : 0;
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(x, y + 13, 15, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Hooded survivor: cloak, hood, face, and the axe over one shoulder.
  ctx.fillStyle = p.hurtFlash > 0 && Math.floor(time * 14) % 2 === 0 ? '#e5484d' : '#3f6b4f';
  ctx.beginPath();
  ctx.arc(x, y + 2 + bob * 0.3, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2c4f38';
  ctx.beginPath();
  ctx.arc(x, y - 8 + bob * 0.3, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2c89b';
  ctx.beginPath();
  ctx.arc(x + Math.cos(p.facing) * 4, y - 8 + Math.sin(p.facing) * 4 + bob * 0.3, 6, 0, Math.PI * 2);
  ctx.fill();
  // Axe, raised while swinging.
  const swingA = p.swing > 0 ? -1.2 + (0.35 - p.swing) * 6 : -0.5;
  ctx.save();
  ctx.translate(x, y + bob * 0.3);
  ctx.rotate(p.facing + swingA);
  ctx.strokeStyle = '#7a5230';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(8, 0);
  ctx.lineTo(24, 0);
  ctx.stroke();
  ctx.fillStyle = '#c8ccd4';
  ctx.beginPath();
  ctx.moveTo(24, -6);
  ctx.lineTo(31, 0);
  ctx.lineTo(24, 6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // Gathering progress ring above the head.
  if (p.gatherTarget && p.gatherProgress > 0) {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x, y - 28, 11, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(x, y - 28, 11, -Math.PI / 2, -Math.PI / 2 + p.gatherProgress * Math.PI * 2);
    ctx.stroke();
  }
}

function drawWolf(ctx, w, cam, time) {
  const x = w.x - cam.x;
  const y = w.y - cam.y;
  const run = Math.sin(time * 10 + w.phase) * 2;
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(x, y + 11, 16, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5d6068';
  ctx.beginPath();
  ctx.ellipse(x, y + run * 0.3, 17, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  // Head, ears, snout, and the tail that gives the chase away.
  ctx.beginPath();
  ctx.arc(x + 16, y - 4 + run * 0.3, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x + 11, y - 10);
  ctx.lineTo(x + 14, y - 18);
  ctx.lineTo(x + 18, y - 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#3c3e44';
  ctx.beginPath();
  ctx.ellipse(x - 18, y - 2, 9, 4, 0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ff3b30';
  ctx.beginPath();
  ctx.arc(x + 18, y - 6 + run * 0.3, 2, 0, Math.PI * 2);
  ctx.fill();
  if (w.hp < 30) {
    ctx.fillStyle = '#e5484d';
    ctx.fillRect(x - 15, y - 24, 30 * (w.hp / 30), 3);
  }
}

// --- particles and floating text ----------------------------------------------

function drawParticles(ctx, game, cam) {
  for (const pt of game.particles) {
    const x = pt.x - cam.x;
    const y = pt.y - cam.y;
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(x, y, pt.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const f of game.floats) {
    ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x - cam.x, f.y - cam.y);
  }
  ctx.globalAlpha = 1;
}

// --- lighting -----------------------------------------------------------------

function drawLighting(ctx, game, cam, darkness) {
  if (darkness <= 0.02) return;
  ctx.fillStyle = `rgba(7, 9, 34, ${darkness})`;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Warm light pools, drawn additively so the night is lit, not erased.
  ctx.globalCompositeOperation = 'lighter';
  const glow = (x, y, radius, color) => {
    const g = ctx.createRadialGradient(x, y, 8, x, y, radius);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  };
  for (const f of game.world.campfires) {
    glow(f.x - cam.x, f.y - cam.y, CAMPFIRE_LIGHT, 'rgba(255, 150, 40, 0.34)');
  }
  if (game.world.signal) {
    glow(game.world.signal.x - cam.x, game.world.signal.y - cam.y, 300, 'rgba(255, 120, 30, 0.4)');
  }
  // The survivor's lantern: a small pool of light that follows them at night.
  glow(game.player.x - cam.x, game.player.y - cam.y, 130, 'rgba(255, 200, 110, 0.20)');
  ctx.globalCompositeOperation = 'source-over';
}

// --- HUD ----------------------------------------------------------------------

function bar(ctx, x, y, w, h, frac, fill, label, icon) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  ctx.fillStyle = '#222';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w * clamp(frac, 0, 1), h);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`${icon} ${label}`, x + 6, y + h - 4);
}

const ITEM_ICONS = { wood: '🪵', stone: '🪨', berry: '🫐', fiber: '🌾', cooked: '🍖', meat: '🥩' };

function drawHud(ctx, game) {
  const p = game.player;
  ctx.textBaseline = 'alphabetic';
  // Health and hunger, top left.
  bar(ctx, 16, 16, 220, 20, p.health / PLAYER_MAX_HEALTH, p.health < 30 ? '#e5484d' : '#57b25e', `${Math.ceil(p.health)}`, '♥');
  bar(ctx, 16, 42, 220, 20, p.hunger / PLAYER_MAX_HUNGER, game.starving ? '#e5484d' : '#e8a33d', `${Math.ceil(p.hunger)}`, '🍗');
  // Day and clock, top centre: a sun/moon arc over the day number.
  const cx = VIEW_W / 2;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.beginPath();
  ctx.arc(cx, 52, 34, Math.PI, 0);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, 52, 34, Math.PI, 0);
  ctx.stroke();
  const a = Math.PI + game.timeOfDay * Math.PI;
  const ox = cx + Math.cos(a) * 34;
  const oy = 52 + Math.sin(a) * 34;
  ctx.fillStyle = isNight(game.timeOfDay) ? '#e8e6d0' : '#ffd166';
  ctx.beginPath();
  ctx.arc(ox, oy, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`DAY ${game.day}`, cx, 84);
  // Score, top right.
  ctx.textAlign = 'right';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(VIEW_W - 176, 14, 160, 44);
  ctx.fillStyle = '#ffd166';
  ctx.fillText(`SCORE ${game.score}`, VIEW_W - 26, 34);
  ctx.fillStyle = '#fff';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText(`🐺 ${p.wolvesSlain}   🔨 ${p.built}   🌲 ${p.gathered}`, VIEW_W - 26, 52);
  // Inventory hotbar, bottom centre.
  const items = ['wood', 'stone', 'berry', 'fiber', 'cooked', 'meat'];
  const slot = 52;
  const startX = VIEW_W / 2 - (items.length * slot) / 2;
  const y = VIEW_H - 62;
  ctx.font = '20px system-ui, sans-serif';
  items.forEach((kind, i) => {
    const sx = startX + i * slot;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(sx, y, 46, 46);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    ctx.strokeRect(sx, y, 46, 46);
    ctx.textAlign = 'center';
    ctx.fillText(ITEM_ICONS[kind], sx + 23, y + 26);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText(String(p.inventory[kind] || 0), sx + 23, y + 42);
    ctx.font = '20px system-ui, sans-serif';
  });
  // Build menu, bottom right: what each key builds and what it costs. Names
  // are left-aligned and costs right-aligned so the longest line never meets.
  ctx.textAlign = 'right';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(VIEW_W - 288, VIEW_H - 118, 272, 100);
  ctx.fillStyle = '#fff';
  const afford = (cost) => Object.entries(cost).every(([k, n]) => (p.inventory[k] || 0) >= n);
  const lines = [
    ['1', 'Campfire', BUILD_COSTS.campfire],
    ['2', 'Wall', BUILD_COSTS.wall],
    ['3', 'Signal fire', BUILD_COSTS.signal],
  ];
  lines.forEach(([key, name, cost], i) => {
    const ly = VIEW_H - 100 + i * 22;
    const ok = afford(cost);
    ctx.textAlign = 'left';
    ctx.fillStyle = ok ? '#8be28b' : '#ff9a9a';
    ctx.fillText(`[${key}] ${name}`, VIEW_W - 276, ly);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ddd';
    ctx.fillText(Object.entries(cost).map(([k, n]) => `${n} ${k}`).join(' + '), VIEW_W - 26, ly);
  });
  ctx.fillStyle = '#ccc';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText('E gather · Q eat · C cook · M mute · P pause', VIEW_W - 26, VIEW_H - 14);
  // Context prompt, bottom centre above the hotbar.
  if (game.prompt) {
    ctx.textAlign = 'center';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    const w = ctx.measureText(game.prompt).width + 24;
    ctx.fillRect(VIEW_W / 2 - w / 2, VIEW_H - 96, w, 26);
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(game.prompt, VIEW_W / 2, VIEW_H - 77);
  }
  // Toasts, stacked under the clock.
  ctx.textAlign = 'center';
  ctx.font = 'bold 16px system-ui, sans-serif';
  game.toasts.forEach((t, i) => {
    ctx.globalAlpha = Math.max(0, Math.min(1, t.life));
    ctx.fillStyle = t.color;
    ctx.fillText(t.text, VIEW_W / 2, 116 + i * 22);
  });
  ctx.globalAlpha = 1;
}

// --- overlays -----------------------------------------------------------------

function overlay(ctx, title, lines, accent) {
  ctx.fillStyle = 'rgba(4, 6, 18, 0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = accent;
  ctx.font = 'bold 56px system-ui, sans-serif';
  ctx.fillText(title, VIEW_W / 2, VIEW_H / 2 - 90);
  ctx.fillStyle = '#fff';
  ctx.font = '19px system-ui, sans-serif';
  lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, VIEW_H / 2 - 40 + i * 30));
}

function drawTitle(ctx, game) {
  overlay(ctx, 'ASHFALL', [
    'Stranded on an ember island. Gather by day, build by dusk,',
    'and survive the wolves that hunt after dark.',
    '',
    'WASD / arrows — move      E — gather      Space — swing axe',
    '1 campfire · 2 wall · 3 signal fire      Q eat · C cook at a fire',
    'Build the signal fire and survive to Day 5 to be rescued.',
    '',
    'Click or press Enter to begin',
  ], '#ffb347');
  ctx.fillStyle = '#ffd166';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText(`Best score this session: ${game.bestScore}`, VIEW_W / 2, VIEW_H / 2 + 190);
}

function drawGameOver(ctx, game) {
  overlay(ctx, 'THE ISLAND KEEPS YOU', [
    `You survived ${game.day - 1} day${game.day - 1 === 1 ? '' : 's'} and gathered ${game.player.gathered} resources.`,
    `Score: ${game.score}`,
    '',
    'Press R to try again',
  ], '#e5484d');
}

function drawWin(ctx, game) {
  overlay(ctx, 'RESCUED AT DAWN', [
    `The signal fire brought a boat on Day ${game.day}.`,
    `You survived ${game.day} day${game.day === 1 ? '' : 's'} and gathered ${game.player.gathered} resources.`,
    `Score: ${game.score}`,
    '',
    'Press R to play again',
  ], '#8be28b');
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(4, 6, 18, 0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.fillText('PAUSED', VIEW_W / 2, VIEW_H / 2);
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText('Press P to resume', VIEW_W / 2, VIEW_H / 2 + 36);
}

// --- the frame ------------------------------------------------------------------

// Draw one whole frame: world, creatures, light, then HUD and overlays.
export function render(ctx, game, time) {
  const cam = cameraFor(game.player);
  const dark = darknessAt(game.timeOfDay);
  const night = isNight(game.timeOfDay);
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#233d1e';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawGround(ctx, game.world, cam, time);

  // Everything that stands on the ground, drawn back to front by its y.
  const drawables = [];
  for (const r of game.world.resources) drawables.push({ y: r.y, draw: () => {
    if (r.kind === 'tree') drawTree(ctx, r, cam, time);
    else if (r.kind === 'rock') drawRock(ctx, r, cam);
    else if (r.kind === 'bush') drawBush(ctx, r, cam, time);
    else drawTuft(ctx, r, cam, time);
  } });
  for (const f of game.world.campfires) drawables.push({ y: f.y, draw: () => drawCampfire(ctx, f, cam, time, night) });
  for (const w of game.world.walls) drawables.push({ y: w.y, draw: () => drawWall(ctx, w, cam) });
  if (game.world.signal) drawables.push({ y: game.world.signal.y, draw: () => drawSignalFire(ctx, game.world.signal, cam, time) });
  for (const w of game.wolves) drawables.push({ y: w.y, draw: () => drawWolf(ctx, w, cam, time) });
  drawables.push({ y: game.player.y, draw: () => drawPlayer(ctx, game.player, cam, time) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.draw();

  drawParticles(ctx, game, cam);
  drawLighting(ctx, game, cam, dark);

  if (game.state === 'playing' || game.state === 'paused') drawHud(ctx, game);
  if (game.state === 'title') drawTitle(ctx, game);
  if (game.state === 'over') drawGameOver(ctx, game);
  if (game.state === 'won') drawWin(ctx, game);
  if (game.state === 'paused') drawPaused(ctx);
}
