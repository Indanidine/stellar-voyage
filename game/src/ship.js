// Astral Surveyor — the survey ship.
// One clear job: fly the ship. Thrust with inertia and drift, an autopilot
// that steers to a clicked waypoint, fuel that burns, a hull that breaks,
// and the mining beam that cracks asteroids open.

import { SHIP, MINE, WORLD_W, WORLD_H } from './config.js';
import { clamp, dist } from './random.js';

export function createShip(world) {
  const start = world.stations[0];
  return {
    x: start.x + 140,
    y: start.y + 60,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    fuel: SHIP.fuelMax,
    hull: SHIP.hullMax,
    thrusting: false,
    waypoint: null,
    mineTarget: null,
    mineProgress: 0,
    trail: [],
  };
}

export function steerShip(ship, input, dt) {
  let ax = 0;
  let ay = 0;
  if (input.keys.has('up')) ay -= 1;
  if (input.keys.has('down')) ay += 1;
  if (input.keys.has('left')) ax -= 1;
  if (input.keys.has('right')) ax += 1;

  // Mouse waypoint autopilot: steer toward the clicked point, brake on arrival.
  if (ship.waypoint) {
    const d = dist(ship.x, ship.y, ship.waypoint.x, ship.waypoint.y);
    if (d < 26) {
      ship.waypoint = null;
    } else {
      const sp = Math.hypot(ship.vx, ship.vy);
      const want = Math.atan2(ship.waypoint.y - ship.y, ship.waypoint.x - ship.x);
      const arrive = clamp(d / 220, 0.25, 1);
      const tx = Math.cos(want) * SHIP.maxSpeed * arrive;
      const ty = Math.sin(want) * SHIP.maxSpeed * arrive;
      ax = clamp((tx - ship.vx) / 60, -1, 1);
      ay = clamp((ty - ship.vy) / 60, -1, 1);
      if (sp > 4) ship.angle = Math.atan2(ship.vy, ship.vx);
    }
  }

  const len = Math.hypot(ax, ay);
  ship.thrusting = len > 0 && ship.fuel > 0;
  if (ship.thrusting) {
    ax /= len;
    ay /= len;
    ship.vx += ax * SHIP.accel * dt;
    ship.vy += ay * SHIP.accel * dt;
    ship.angle = Math.atan2(ship.vy, ship.vx);
    ship.fuel = Math.max(0, ship.fuel - SHIP.thrustDrain * dt);
  }

  const damp = Math.exp(-SHIP.drag * dt);
  ship.vx *= damp;
  ship.vy *= damp;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }

  ship.x = clamp(ship.x + ship.vx * dt, 24, WORLD_W - 24);
  ship.y = clamp(ship.y + ship.vy * dt, 24, WORLD_H - 24);

  if (ship.thrusting) {
    ship.trail.push({ x: ship.x, y: ship.y, life: 0.5 });
    if (ship.trail.length > 40) ship.trail.shift();
  }
  for (const p of ship.trail) p.life -= dt;
  ship.trail = ship.trail.filter((p) => p.life > 0);
}

export function setWaypoint(ship, worldX, worldY) {
  ship.waypoint = { x: clamp(worldX, 30, WORLD_W - 30), y: clamp(worldY, 30, WORLD_H - 30) };
}

// Bounce off a planet or the star. Returns damage dealt, 0 when no hit.
export function collideBodies(ship, world, onHit) {
  const bodies = [{ x: world.star.x, y: world.star.y, radius: world.star.radius }];
  for (const p of world.planets) bodies.push({ x: p.x, y: p.y, radius: p.size });
  for (const b of bodies) {
    const d = dist(ship.x, ship.y, b.x, b.y);
    const min = b.radius + SHIP.radius;
    if (d < min && d > 0.01) {
      const nx = (ship.x - b.x) / d;
      const ny = (ship.y - b.y) / d;
      ship.x = b.x + nx * min;
      ship.y = b.y + ny * min;
      const dot = ship.vx * nx + ship.vy * ny;
      if (dot < 0) {
        ship.vx -= 2 * dot * nx;
        ship.vy -= 2 * dot * ny;
        const impact = Math.min(24, Math.abs(dot) / 14);
        if (impact > 3) {
          ship.hull = Math.max(0, ship.hull - impact);
          onHit(impact);
          return impact;
        }
      }
    }
  }
  return 0;
}

// Bump an asteroid: it spins away, the hull takes a scratch.
export function collideAsteroids(ship, world, onHit) {
  for (const a of world.asteroids) {
    const d = dist(ship.x, ship.y, a.x, a.y);
    const min = a.radius + SHIP.radius;
    if (d < min && d > 0.01) {
      const nx = (ship.x - a.x) / d;
      const ny = (ship.y - a.y) / d;
      ship.x = a.x + nx * min;
      ship.y = a.y + ny * min;
      const dot = ship.vx * nx + ship.vy * ny;
      if (dot < 0) {
        ship.vx -= 1.6 * dot * nx;
        ship.vy -= 1.6 * dot * ny;
        const impact = Math.min(16, Math.abs(dot) / 20);
        if (impact > 2) {
          ship.hull = Math.max(0, ship.hull - impact);
          onHit(impact);
          return impact;
        }
      }
    }
  }
  return 0;
}

// Hold the mining beam on one rock. Returns ore mined this tick (0 or 1).
export function mineTick(ship, asteroid, dt) {
  if (!asteroid || asteroid.ore <= 0) {
    ship.mineTarget = null;
    ship.mineProgress = 0;
    return 0;
  }
  if (ship.mineTarget !== asteroid) {
    ship.mineTarget = asteroid;
    ship.mineProgress = 0;
  }
  ship.mineProgress += dt;
  if (ship.mineProgress >= MINE.rate) {
    ship.mineProgress = 0;
    asteroid.ore -= 1;
    asteroid.radius = Math.max(5, asteroid.radius - 1.5);
    return 1;
  }
  return 0;
}
