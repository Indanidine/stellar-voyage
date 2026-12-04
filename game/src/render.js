// Astral Surveyor — everything the player sees.
// One clear job: draw the world, the ship, the HUD, the discovery log,
// the minimap and the title / pause / end screens on one canvas.

import {
  VIEW_W, VIEW_H, WORLD_W, WORLD_H, BEACON_TARGET, MISSION_SECONDS,
  SHIP, SCAN, SYSTEM_NAME, STAR_NAME, PALETTE, CONTROLS_TEXT,
} from './config.js';
import { clamp, dist, formatClock, formatCredits } from './random.js';

let planetSprites = null;

function planetSprite(planet) {
  const s = planet.size;
  const pad = Math.ceil(s * 0.55) + 8;
  const c = document.createElement('canvas');
  c.width = c.height = (s + pad) * 2;
  const g = c.getContext('2d');
  const cx = c.width / 2;
  const cy = c.height / 2;
  // Atmosphere glow.
  const glow = g.createRadialGradient(cx, cy, s * 0.7, cx, cy, s + pad);
  glow.addColorStop(0, planet.glow + '55');
  glow.addColorStop(1, planet.glow + '00');
  g.fillStyle = glow;
  g.fillRect(0, 0, c.width, c.height);
  // Sphere.
  const grad = g.createRadialGradient(cx - s * 0.35, cy - s * 0.4, s * 0.1, cx, cy, s);
  grad.addColorStop(0, planet.light);
  grad.addColorStop(0.55, planet.base);
  grad.addColorStop(1, planet.dark);
  g.fillStyle = grad;
  g.beginPath();
  g.arc(cx, cy, s, 0, Math.PI * 2);
  g.fill();
  // Surface bands.
  g.save();
  g.beginPath();
  g.arc(cx, cy, s, 0, Math.PI * 2);
  g.clip();
  for (const b of planet.bands) {
    g.fillStyle = b.shade > 1 ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.16)';
    g.fillRect(cx - s, cy + b.y * s - b.w * s, s * 2, b.w * s * 2);
  }
  for (const cr of planet.craters) {
    g.fillStyle = 'rgba(0,0,0,0.22)';
    g.beginPath();
    g.arc(cx + Math.cos(cr.a) * cr.d, cy + Math.sin(cr.a) * cr.d, cr.r, 0, Math.PI * 2);
    g.fill();
  }
  // Terminator shadow on the night side.
  const night = g.createLinearGradient(cx - s, cy - s, cx + s, cy + s);
  night.addColorStop(0, 'rgba(0,0,0,0)');
  night.addColorStop(1, 'rgba(0,0,0,0.45)');
  g.fillStyle = night;
  g.fillRect(cx - s, cy - s, s * 2, s * 2);
  g.restore();
  // Rings for the gas giant.
  if (planet.rings) {
    g.save();
    g.translate(cx, cy);
    g.rotate(-0.35);
    g.strokeStyle = 'rgba(236, 217, 168, 0.55)';
    g.lineWidth = s * 0.16;
    g.beginPath();
    g.ellipse(0, 0, s * 1.9, s * 0.5, 0, 0, Math.PI * 2);
    g.stroke();
    g.strokeStyle = 'rgba(236, 217, 168, 0.28)';
    g.lineWidth = s * 0.1;
    g.beginPath();
    g.ellipse(0, 0, s * 2.25, s * 0.62, 0, 0, Math.PI * 2);
    g.stroke();
    g.restore();
  }
  return { canvas: c, pad };
}

function getSprites(world) {
  if (planetSprites) return planetSprites;
  planetSprites = new Map();
  for (const p of world.planets) planetSprites.set(p.id, planetSprite(p));
  return planetSprites;
}

export function drawGame(ctx, game, input, now) {
  const { world, ship, camera } = game;
  const sprites = getSprites(world);

  // Space background.
  const bg = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  bg.addColorStop(0, PALETTE.spaceTop);
  bg.addColorStop(1, PALETTE.spaceBottom);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // Nebulae (world-locked, drawn faint).
  for (const n of world.nebulae) {
    const sx = n.x - camera.x;
    const sy = n.y - camera.y;
    if (sx < -n.r || sx > VIEW_W + n.r || sy < -n.r || sy > VIEW_H + n.r) continue;
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, n.r);
    g.addColorStop(0, hexA(n.color, n.alpha));
    g.addColorStop(1, hexA(n.color, 0));
    ctx.fillStyle = g;
    ctx.fillRect(sx - n.r, sy - n.r, n.r * 2, n.r * 2);
  }

  // Parallax starfield.
  for (const layer of world.starfield) {
    for (const st of layer.stars) {
      const sx = (st.x - camera.x * layer.depth) % VIEW_W;
      const sy = (st.y - camera.y * layer.depth) % VIEW_H;
      const x = sx < 0 ? sx + VIEW_W : sx;
      const y = sy < 0 ? sy + VIEW_H : sy;
      const tw = 0.55 + 0.45 * Math.sin(now / 700 + st.tw);
      ctx.globalAlpha = tw;
      ctx.fillStyle = st.warm ? '#ffe9c4' : '#dfeaff';
      ctx.fillRect(x, y, st.r, st.r);
    }
  }
  ctx.globalAlpha = 1;

  drawStar(ctx, world, camera, now);
  drawOrbitGuides(ctx, world, camera);
  drawPlanets(ctx, world, camera, sprites, game, now);
  drawStations(ctx, world, camera, game, now);
  drawAsteroids(ctx, world, camera);
  drawAnomalies(ctx, world, camera, game, now);
  drawBeacons(ctx, world, camera, game, ship, now);
  drawParticles(ctx, game, camera);
  drawShip(ctx, game, camera, now);
  drawScanPulse(ctx, game, camera);
  drawWaypoint(ctx, game, camera, now);
  drawObjectiveArrows(ctx, game, camera);

  if (game.state === 'title') drawTitle(ctx, game, now);
  else if (game.state === 'paused') drawPaused(ctx);
  else if (game.state === 'over') drawEnd(ctx, game);
  else drawHud(ctx, game, input, now);

  if (game.flash > 0) {
    ctx.fillStyle = `rgba(255, 60, 40, ${game.flash * 0.25})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}

function hexA(hex, a) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r},${g},${b},${a})`;
}

function drawStar(ctx, world, camera, now) {
  const sx = world.star.x - camera.x;
  const sy = world.star.y - camera.y;
  if (sx < -260 || sx > VIEW_W + 260 || sy < -260 || sy > VIEW_H + 260) return;
  const pulse = 1 + Math.sin(now / 900) * 0.02;
  const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, 260 * pulse);
  g.addColorStop(0, 'rgba(255, 214, 130, 0.9)');
  g.addColorStop(0.25, 'rgba(255, 150, 60, 0.45)');
  g.addColorStop(1, 'rgba(255, 120, 40, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(sx - 260, sy - 260, 520, 520);
  const core = ctx.createRadialGradient(sx - 30, sy - 30, 10, sx, sy, world.star.radius);
  core.addColorStop(0, '#fff3c4');
  core.addColorStop(0.6, '#ffb347');
  core.addColorStop(1, '#e86a1c');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(sx, sy, world.star.radius, 0, Math.PI * 2);
  ctx.fill();
  label(ctx, STAR_NAME + '  ★', sx, sy - world.star.radius - 14, '#ffd166', 15);
}

function drawOrbitGuides(ctx, world, camera) {
  ctx.save();
  ctx.strokeStyle = 'rgba(140, 180, 255, 0.10)';
  ctx.lineWidth = 1;
  for (const p of world.planets) {
    ctx.beginPath();
    ctx.arc(world.star.x - camera.x, world.star.y - camera.y, p.orbit, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawPlanets(ctx, world, camera, sprites, game, now) {
  for (const p of world.planets) {
    const sx = p.x - camera.x;
    const sy = p.y - camera.y;
    if (sx < -220 || sx > VIEW_W + 220 || sy < -220 || sy > VIEW_H + 220) continue;
    const spr = sprites.get(p.id);
    ctx.drawImage(spr.canvas, sx - spr.canvas.width / 2, sy - spr.canvas.height / 2);
    const d = dist(game.ship.x, game.ship.y, p.x, p.y);
    if (d < 700 || p.surveyed) {
      const tag = p.surveyed ? `${p.name} ✓` : p.name;
      label(ctx, tag, sx, sy - p.size - 18, p.surveyed ? '#8dff9e' : '#e8f1ff', 16);
    }
  }
}

function drawStations(ctx, world, camera, game, now) {
  for (const s of world.stations) {
    const sx = s.x - camera.x;
    const sy = s.y - camera.y;
    if (sx < -80 || sx > VIEW_W + 80 || sy < -80 || sy > VIEW_H + 80) continue;
    const blink = 0.6 + 0.4 * Math.sin(now / 400);
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(Math.sin(now / 2400) * 0.08);
    ctx.strokeStyle = '#9db4d6';
    ctx.lineWidth = 3;
    ctx.strokeRect(-26, -10, 52, 20);
    ctx.fillStyle = '#2a3d5e';
    ctx.fillRect(-26, -10, 52, 20);
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(-8, -4, 16, 8);
    ctx.strokeStyle = `rgba(255, 209, 102, ${blink})`;
    ctx.beginPath();
    ctx.arc(0, 0, 34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    label(ctx, s.name, sx, sy - 44, '#ffd166', 15);
    const d = dist(game.ship.x, game.ship.y, s.x, s.y);
    if (d < 260) label(ctx, 'Dock: press E — fuel, repairs, sell ore', sx, sy + 48, '#8dff9e', 14);
  }
}

function drawAsteroids(ctx, world, camera) {
  for (const a of world.asteroids) {
    const sx = a.x - camera.x;
    const sy = a.y - camera.y;
    if (sx < -30 || sx > VIEW_W + 30 || sy < -30 || sy > VIEW_H + 30) continue;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(a.rot);
    ctx.fillStyle = `rgb(${Math.floor(120 * a.shade)},${Math.floor(105 * a.shade)},${Math.floor(95 * a.shade)})`;
    ctx.beginPath();
    ctx.moveTo(-a.radius, -a.radius * 0.4);
    ctx.lineTo(-a.radius * 0.3, -a.radius);
    ctx.lineTo(a.radius * 0.8, -a.radius * 0.5);
    ctx.lineTo(a.radius, a.radius * 0.4);
    ctx.lineTo(a.radius * 0.2, a.radius);
    ctx.lineTo(-a.radius * 0.8, a.radius * 0.6);
    ctx.closePath();
    ctx.fill();
    if (a.ore > 0) {
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.arc(a.radius * 0.25, -a.radius * 0.2, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawAnomalies(ctx, world, camera, game, now) {
  for (const a of world.anomalies) {
    const sx = a.x - camera.x;
    const sy = a.y - camera.y;
    if (sx < -80 || sx > VIEW_W + 80 || sy < -80 || sy > VIEW_H + 80) continue;
    if (a.kind === 'derelict') {
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(0.5);
      ctx.strokeStyle = '#c9d4e8';
      ctx.lineWidth = 2;
      ctx.strokeRect(-30, -8, 60, 16);
      ctx.fillStyle = '#3a4a66';
      ctx.fillRect(-30, -8, 60, 16);
      ctx.fillStyle = '#ff6b6b';
      ctx.fillRect(18, -3, 8, 6);
      ctx.restore();
    } else {
      const tail = ctx.createLinearGradient(sx, sy, sx - 90, sy - 40);
      tail.addColorStop(0, 'rgba(111, 211, 255, 0.7)');
      tail.addColorStop(1, 'rgba(111, 211, 255, 0)');
      ctx.strokeStyle = tail;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx - 90, sy - 40);
      ctx.stroke();
      ctx.fillStyle = '#dfeaff';
      ctx.beginPath();
      ctx.arc(sx, sy, 7, 0, Math.PI * 2);
      ctx.fill();
    }
    if (a.found) label(ctx, `${a.name} ✓`, sx, sy - 30, '#8dff9e', 14);
    else if (dist(game.ship.x, game.ship.y, a.x, a.y) < 420) label(ctx, a.name + ' ?', sx, sy - 30, '#6fd3ff', 14);
  }
}

function drawBeacons(ctx, world, camera, game, ship, now) {
  for (const b of world.beacons) {
    // A beacon resting on a planet glints beside it, not on top of it.
    let bx = b.x;
    let by = b.y;
    if (b.planetId) {
      const planet = world.planets.find((p) => p.id === b.planetId);
      if (planet) { bx = planet.x + planet.size * 0.75; by = planet.y - planet.size * 0.55; }
    }
    const d = dist(ship.x, ship.y, bx, by);
    if (b.found) {
      const sx = bx - camera.x;
      const sy = by - camera.y;
      if (sx < -40 || sx > VIEW_W + 40 || sy < -40 || sy > VIEW_H + 40) continue;
      drawBeaconMark(ctx, sx, sy, now, '#ffd166', 1);
      label(ctx, `${b.name} ✓`, sx, sy - 26, '#ffd166', 14);
    } else if (d < 1000) {
      // A faint golden glint: something is out there, worth the trip.
      const sx = bx - camera.x;
      const sy = by - camera.y;
      const alpha = clamp(1 - d / 1000, 0.15, 0.8) * (0.6 + 0.4 * Math.sin(now / 300));
      drawBeaconMark(ctx, sx, sy, now, `rgba(255, 209, 102, ${alpha})`, 0.7);
      label(ctx, 'faint signal…', sx, sy - 24, `rgba(255, 209, 102, ${alpha})`, 13);
    }
  }
}

function drawBeaconMark(ctx, x, y, now, color, scale) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.PI / 4 + Math.sin(now / 1200) * 0.1);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.5;
  const s = 11 * scale;
  ctx.strokeRect(-s, -s, s * 2, s * 2);
  ctx.fillStyle = color;
  ctx.fillRect(-2.5, -2.5, 5, 5);
  ctx.restore();
}

function drawParticles(ctx, game, camera) {
  for (const p of game.particles) {
    ctx.globalAlpha = clamp(p.life / p.max, 0, 1);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - camera.x - p.size / 2, p.y - camera.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
}

function drawShip(ctx, game, camera, now) {
  const ship = game.ship;
  const sx = ship.x - camera.x;
  const sy = ship.y - camera.y;
  // Exhaust trail.
  for (const p of ship.trail) {
    ctx.globalAlpha = clamp(p.life * 1.6, 0, 0.8);
    ctx.fillStyle = '#ff9f43';
    ctx.fillRect(p.x - camera.x - 2, p.y - camera.y - 2, 4, 4);
  }
  ctx.globalAlpha = 1;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(ship.angle + Math.PI / 2);
  if (ship.thrusting) {
    const flick = 14 + Math.random() * 12;
    const flame = ctx.createLinearGradient(0, 12, 0, 12 + flick);
    flame.addColorStop(0, '#ffd166');
    flame.addColorStop(1, 'rgba(255, 90, 40, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-6, 12);
    ctx.lineTo(0, 12 + flick);
    ctx.lineTo(6, 12);
    ctx.closePath();
    ctx.fill();
  }
  // Hull: a sleek dart with a gold spine.
  ctx.fillStyle = '#dfeaff';
  ctx.beginPath();
  ctx.moveTo(0, -20);
  ctx.lineTo(12, 12);
  ctx.lineTo(4, 8);
  ctx.lineTo(0, 12);
  ctx.lineTo(-4, 8);
  ctx.lineTo(-12, 12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.moveTo(0, -20);
  ctx.lineTo(4, 8);
  ctx.lineTo(-4, 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#1d3a6e';
  ctx.beginPath();
  ctx.arc(0, -6, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawScanPulse(ctx, game, camera) {
  if (!game.scanPulse) return;
  const p = game.scanPulse;
  const sx = p.x - camera.x;
  const sy = p.y - camera.y;
  ctx.save();
  ctx.globalAlpha = clamp(p.life, 0, 0.8);
  ctx.strokeStyle = '#6fd3ff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(sx, sy, p.r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(111, 211, 255, 0.4)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(sx, sy, Math.max(0, p.r - 26), 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawWaypoint(ctx, game, camera, now) {
  const w = game.ship.waypoint;
  if (!w) return;
  const sx = w.x - camera.x;
  const sy = w.y - camera.y;
  if (sx < 0 || sx > VIEW_W || sy < 0 || sy > VIEW_H) return;
  const pulse = 6 + Math.sin(now / 200) * 2;
  ctx.save();
  ctx.strokeStyle = PALETTE.waypoint;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(sx, sy, pulse + 6, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(sx - pulse - 12, sy);
  ctx.lineTo(sx - pulse - 2, sy);
  ctx.moveTo(sx + pulse + 2, sy);
  ctx.lineTo(sx + pulse + 12, sy);
  ctx.moveTo(sx, sy - pulse - 12);
  ctx.lineTo(sx, sy - pulse - 2);
  ctx.moveTo(sx, sy + pulse + 2);
  ctx.lineTo(sx, sy + pulse + 12);
  ctx.stroke();
  ctx.restore();
}

function drawObjectiveArrows(ctx, game, camera) {
  if (game.state !== 'flying') return;
  const ship = game.ship;
  const targets = [];
  for (const b of game.world.beacons) if (!b.found) targets.push({ x: b.x, y: b.y, color: '#ffd166', label: 'BEACON' });
  if (ship.fuel < 25) {
    for (const s of game.world.stations) targets.push({ x: s.x, y: s.y, color: '#57d977', label: 'FUEL' });
  }
  for (const t of targets) {
    const sx = t.x - camera.x;
    const sy = t.y - camera.y;
    if (sx > 20 && sx < VIEW_W - 20 && sy > 20 && sy < VIEW_H - 20) continue;
    let cx = clamp(sx, 30, VIEW_W - 30);
    let cy = clamp(sy, 120, VIEW_H - 90);
    if (cx > 985 && cy > 100 && cy < 360) cy = 360; // keep clear of the log panel
    if (cx > 1050 && cy > 580) cx = 1050; // keep clear of the minimap
    const ang = Math.atan2(sy - cy, sx - cx);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang);
    ctx.fillStyle = t.color;
    ctx.beginPath();
    ctx.moveTo(12, 0);
    ctx.lineTo(-8, -8);
    ctx.lineTo(-8, 8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    label(ctx, t.label, cx, cy + 22, t.color, 11);
  }
}

function label(ctx, text, x, y, color, size) {
  // Keep world labels off the HUD: top bars, log panel, minimap, scan button.
  if (x < 70 || x > VIEW_W - 70) return;
  if (y < 112) return;
  if (x > 990 && y > 100 && y < 350) return;
  if (x > 1050 && y > 580) return;
  if (y > 720 && x > 520 && x < 760) return;
  ctx.save();
  ctx.font = `bold ${size}px "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(2, 6, 16, 0.65)';
  const w = ctx.measureText(text).width;
  ctx.fillRect(x - w / 2 - 5, y - size / 2 - 3, w + 10, size + 6);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.restore();
}

// ---------------------------------------------------------------- HUD ----

export function drawHud(ctx, game, input, now) {
  const ship = game.ship;
  // Top bar.
  panel(ctx, 12, 10, 460, 86);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = PALETTE.dim;
  ctx.font = 'bold 13px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('SCORE', 28, 34);
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 34px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(String(game.score), 28, 68);
  ctx.fillStyle = PALETTE.dim;
  ctx.font = 'bold 13px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('CREDITS', 210, 34);
  ctx.fillStyle = PALETTE.accent;
  ctx.font = 'bold 26px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(formatCredits(game.credits), 210, 66);
  ctx.fillStyle = PALETTE.dim;
  ctx.font = 'bold 13px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('ORE', 380, 34);
  ctx.fillStyle = '#c9a86a';
  ctx.font = 'bold 26px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(`${game.ore} ⬢`, 380, 66);

  // Mission clock + beacons, top centre.
  panel(ctx, VIEW_W / 2 - 150, 10, 300, 86);
  ctx.textAlign = 'center';
  ctx.fillStyle = game.timeLeft < 60 ? '#ff6b6b' : PALETTE.dim;
  ctx.font = 'bold 13px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('MISSION CLOCK', VIEW_W / 2, 34);
  ctx.fillStyle = game.timeLeft < 60 ? '#ff6b6b' : PALETTE.text;
  ctx.font = 'bold 34px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(formatClock(game.timeLeft), VIEW_W / 2, 68);
  // Beacon pips + count, bottom row of the clock panel.
  for (let i = 0; i < BEACON_TARGET; i++) {
    ctx.fillStyle = i < game.beaconsFound ? '#ffd166' : 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.arc(VIEW_W / 2 - 66 + i * 22, 86, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = PALETTE.beacon;
  ctx.font = 'bold 15px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(`${game.beaconsFound} / ${BEACON_TARGET}`, VIEW_W / 2 + 62, 86);

  // Fuel + hull, top right.
  panel(ctx, VIEW_W - 282, 10, 270, 86);
  bar(ctx, VIEW_W - 266, 30, 238, 18, ship.fuel / SHIP.fuelMax, PALETTE.fuel, `FUEL  ${Math.floor(ship.fuel)}%`);
  bar(ctx, VIEW_W - 266, 58, 238, 18, ship.hull / SHIP.hullMax, PALETTE.hull, `HULL  ${Math.floor(ship.hull)}%`);

  // Discovery log, right side.
  panel(ctx, VIEW_W - 282, 108, 270, 236);
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.accent;
  ctx.font = 'bold 14px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('▸ DISCOVERY LOG', VIEW_W - 266, 132);
  ctx.font = '13px "Segoe UI", system-ui, sans-serif';
  const lines = game.log.slice(-7);
  lines.forEach((e, i) => {
    const y = 156 + i * 24;
    ctx.fillStyle = PALETTE.dim;
    ctx.fillText(e.t, VIEW_W - 266, y);
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(fitLine(ctx, e.text, 218), VIEW_W - 224, y);
  });

  // Minimap, bottom right.
  drawMinimap(ctx, game);

  // Controls hint, bottom left.
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(157, 180, 214, 0.85)';
  ctx.font = '13px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('WASD thrust · SPACE scan · E mine / dock · Click waypoint · P pause', 16, VIEW_H - 16);

  // Scan button, bottom centre.
  const scanReady = game.scanCooldown <= 0 && ship.fuel >= SHIP.scanCost;
  const bx = VIEW_W / 2 - 90;
  const by = VIEW_H - 64;
  ctx.fillStyle = scanReady ? 'rgba(111, 211, 255, 0.25)' : 'rgba(120, 140, 170, 0.15)';
  ctx.strokeStyle = scanReady ? '#6fd3ff' : 'rgba(160,170,190,0.4)';
  ctx.lineWidth = 2;
  roundRect(ctx, bx, by, 180, 44, 8);
  ctx.fill();
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = scanReady ? '#cfeeff' : '#8a97a8';
  ctx.font = 'bold 18px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(scanReady ? '◉  SCAN  [SPACE]' : `SCAN ${Math.ceil(game.scanCooldown)}s`, VIEW_W / 2, by + 29);
  game.scanButtonRect = { x: bx, y: by, w: 180, h: 44 };

  // Contextual prompt.
  const station = game.docked;
  if (station) {
    prompt(ctx, `Docked — ${station.name} · fuel & repairs paid in credits`);
  } else if (game.ship.mineTarget) {
    prompt(ctx, 'Mining… hold E');
  } else if (game.toastT > 0) {
    prompt(ctx, game.toast);
  }

  // Low fuel warning.
  if (ship.fuel < 20 && game.state === 'flying') {
    ctx.textAlign = 'center';
    ctx.fillStyle = Math.sin(now / 200) > 0 ? '#ff6b6b' : '#ffb3b3';
    ctx.font = 'bold 20px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('⚠ LOW FUEL — dock at a station!', VIEW_W / 2, 122);
  }
}

function fitLine(ctx, text, maxW) {
  if (ctx.measureText(text).width <= maxW) return text;
  let cut = text.length;
  while (cut > 0 && ctx.measureText(text.slice(0, cut) + '…').width > maxW) cut--;
  return text.slice(0, cut) + '…';
}

function prompt(ctx, text) {
  ctx.save();
  ctx.font = 'bold 17px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  const w = ctx.measureText(text).width;
  ctx.fillStyle = PALETTE.hudPanel;
  ctx.strokeStyle = PALETTE.hudBorder;
  roundRect(ctx, VIEW_W / 2 - w / 2 - 14, VIEW_H - 116, w + 28, 34, 8);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#8dff9e';
  ctx.fillText(text, VIEW_W / 2, VIEW_H - 92);
  ctx.restore();
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.hudPanel;
  ctx.strokeStyle = PALETTE.hudBorder;
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();
}

function bar(ctx, x, y, w, h, frac, color, labelText) {
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  roundRect(ctx, x, y, w, h, 5);
  ctx.fill();
  ctx.fillStyle = color;
  if (frac > 0) {
    roundRect(ctx, x + 2, y + 2, Math.max(4, (w - 4) * clamp(frac, 0, 1)), h - 4, 4);
    ctx.fill();
  }
  ctx.fillStyle = '#06101f';
  ctx.font = 'bold 12px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(labelText, x + w / 2, y + h - 5);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawMinimap(ctx, game) {
  const size = 190;
  const mx = VIEW_W - size - 14;
  const my = VIEW_H - size - 14;
  const scale = size / WORLD_W;
  panel(ctx, mx - 8, my - 8, size + 16, size + 16);
  ctx.save();
  ctx.beginPath();
  ctx.rect(mx, my, size, size);
  ctx.clip();
  ctx.fillStyle = '#050914';
  ctx.fillRect(mx, my, size, size);
  // Star.
  ctx.fillStyle = '#ffb347';
  ctx.beginPath();
  ctx.arc(mx + WORLD_W / 2 * scale, my + WORLD_H / 2 * scale, 5, 0, Math.PI * 2);
  ctx.fill();
  for (const p of game.world.planets) {
    ctx.fillStyle = p.base;
    ctx.beginPath();
    ctx.arc(mx + p.x * scale, my + p.y * scale, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const s of game.world.stations) {
    ctx.fillStyle = '#9db4d6';
    ctx.fillRect(mx + s.x * scale - 3, my + s.y * scale - 3, 6, 6);
  }
  for (const b of game.world.beacons) {
    if (!b.found) continue;
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(mx + b.x * scale, my + b.y * scale, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Viewport.
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.strokeRect(mx + game.camera.x * scale, my + game.camera.y * scale, VIEW_W * scale, VIEW_H * scale);
  // Ship.
  const ship = game.ship;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(mx + ship.x * scale, my + ship.y * scale, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = PALETTE.dim;
  ctx.font = 'bold 12px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(SYSTEM_NAME + ' — MAP', mx, my - 12);
}

// ------------------------------------------------------------- screens ----

function drawTitle(ctx, game, now) {
  ctx.fillStyle = 'rgba(2, 5, 14, 0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 15px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('M A K E . F U N   ·   S P A C E   E X P L O R A T I O N', VIEW_W / 2, 150);
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 84px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('ASTRAL SURVEYOR', VIEW_W / 2, 240);
  ctx.fillStyle = PALETTE.accent;
  ctx.font = 'bold 26px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('Chart the Kestrel Reach', VIEW_W / 2, 282);
  ctx.fillStyle = PALETTE.dim;
  ctx.font = '18px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(`Five ancient beacons hide among the six worlds of ${SYSTEM_NAME}.`, VIEW_W / 2, 330);
  ctx.fillText(`Survey planets, mine the belts, dock to refuel — find them all before the clock runs out.`, VIEW_W / 2, 358);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '16px "Segoe UI", system-ui, sans-serif';
  CONTROLS_TEXT.forEach((line, i) => {
    ctx.fillText(line, VIEW_W / 2, 420 + i * 26);
  });
  const blink = 0.6 + 0.4 * Math.sin(now / 350);
  ctx.globalAlpha = blink;
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 24px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('— CLICK OR PRESS ENTER TO LAUNCH —', VIEW_W / 2, 620);
  ctx.globalAlpha = 1;
  ctx.fillStyle = PALETTE.dim;
  ctx.font = '14px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('An original game. No network, no accounts — just you, the ship, and the dark.', VIEW_W / 2, 660);
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(2, 5, 14, 0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 52px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('PAUSED', VIEW_W / 2, VIEW_H / 2 - 10);
  ctx.fillStyle = PALETTE.dim;
  ctx.font = '20px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('Press P to resume · R to restart', VIEW_W / 2, VIEW_H / 2 + 34);
}

function drawEnd(ctx, game) {
  ctx.fillStyle = 'rgba(2, 5, 14, 0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const won = game.beaconsFound >= BEACON_TARGET;
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#ffd166' : '#ff6b6b';
  ctx.font = 'bold 64px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(won ? 'MISSION COMPLETE' : game.endTitle, VIEW_W / 2, 190);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '19px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(game.endReason, VIEW_W / 2, 232);
  // Stats table.
  panel(ctx, VIEW_W / 2 - 260, 270, 520, 240);
  ctx.textAlign = 'left';
  ctx.font = 'bold 15px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = PALETTE.dim;
  const rows = [
    ['FINAL SCORE', String(game.score)],
    ['Credits earned', formatCredits(game.credits)],
    ['Beacons charted', `${game.beaconsFound} / ${BEACON_TARGET}`],
    ['Planets surveyed', `${game.planetsSurveyed} / 6`],
    ['Ore mined', `${game.stats.mined} units`],
    ['Scans fired', String(game.stats.scans)],
    ['Dockings', String(game.stats.dockings)],
    ['Time left', formatClock(game.timeLeft)],
  ];
  rows.forEach(([k, v], i) => {
    const y = 306 + i * 26;
    ctx.fillStyle = PALETTE.dim;
    ctx.fillText(k, VIEW_W / 2 - 230, y);
    ctx.fillStyle = i === 0 ? '#ffd166' : PALETTE.text;
    ctx.font = i === 0 ? 'bold 20px "Segoe UI", system-ui, sans-serif' : 'bold 16px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(v, VIEW_W / 2 + 230, y);
    ctx.textAlign = 'left';
    ctx.font = 'bold 15px "Segoe UI", system-ui, sans-serif';
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 22px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('Press R to fly again', VIEW_W / 2, 580);
}
