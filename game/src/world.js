// Astral Surveyor — the star system itself.
// One clear job: build the Reach from the seed — star, planets, stations,
// asteroid belts, beacons, anomalies, stars and nebulae — and answer
// "what is near this point?" queries for the game.

import {
  WORLD_CX, WORLD_CY, WORLD_W, WORLD_H, SEED,
  PLANETS, STATIONS, BEACONS, ANOMALIES, BELTS,
} from './config.js';
import { mulberry32, range, dist } from './random.js';

export function buildWorld() {
  const rng = mulberry32(SEED);

  const planets = PLANETS.map((p, i) => {
    const angle = (i / PLANETS.length) * Math.PI * 2 + 0.7;
    return {
      ...p,
      angle,
      x: WORLD_CX + Math.cos(angle) * p.orbit,
      y: WORLD_CY + Math.sin(angle) * p.orbit,
      surveyed: false,
      craters: makeCraters(rng, p.size),
      bands: makeBands(rng),
    };
  });

  const stations = STATIONS.map((s) => ({
    ...s,
    x: WORLD_CX + Math.cos(s.angle) * s.orbit,
    y: WORLD_CY + Math.sin(s.angle) * s.orbit,
  }));

  const asteroids = [];
  for (const belt of BELTS) {
    for (let i = 0; i < belt.count; i++) {
      const a = rng() * Math.PI * 2;
      const r = range(rng, belt.inner, belt.outer);
      asteroids.push({
        x: WORLD_CX + Math.cos(a) * r,
        y: WORLD_CY + Math.sin(a) * r,
        radius: range(rng, 7, 18),
        ore: Math.floor(range(rng, 2, 6)),
        spin: range(rng, -0.4, 0.4),
        rot: rng() * Math.PI * 2,
        shade: range(rng, 0.5, 1),
      });
    }
  }

  const beacons = BEACONS.map((b) => {
    if (b.kind === 'planet') {
      const planet = planets.find((p) => p.id === b.planet);
      return { ...b, x: planet.x, y: planet.y, found: false, planetId: planet.id };
    }
    return { ...b, found: false, planetId: null };
  });

  const anomalies = ANOMALIES.map((a) => ({
    ...a,
    x: WORLD_CX + Math.cos(a.angle) * a.orbit,
    y: WORLD_CY + Math.sin(a.angle) * a.orbit,
    found: false,
  }));

  const starfield = [];
  for (let layer = 0; layer < 3; layer++) {
    const stars = [];
    const count = [260, 170, 90][layer];
    for (let i = 0; i < count; i++) {
      stars.push({
        x: rng() * WORLD_W,
        y: rng() * WORLD_H,
        r: range(rng, 0.5, 1.1 + layer * 0.6),
        tw: rng() * Math.PI * 2,
        warm: rng() < 0.25,
      });
    }
    starfield.push({ depth: [0.15, 0.35, 0.6][layer], stars });
  }

  const nebulae = [];
  const nebulaColors = ['#1d3a6e', '#4a2a6e', '#0e4a4a', '#6e2a3a', '#2a4a0e'];
  for (let i = 0; i < 7; i++) {
    nebulae.push({
      x: range(rng, 300, WORLD_W - 300),
      y: range(rng, 300, WORLD_H - 300),
      r: range(rng, 420, 900),
      color: nebulaColors[i % nebulaColors.length],
      alpha: range(rng, 0.05, 0.11),
    });
  }

  return {
    star: { x: WORLD_CX, y: WORLD_CY, radius: 150 },
    planets,
    stations,
    asteroids,
    beacons,
    anomalies,
    starfield,
    nebulae,
  };
}

function makeCraters(rng, size) {
  const out = [];
  const n = Math.floor(size / 9);
  for (let i = 0; i < n; i++) {
    out.push({
      a: rng() * Math.PI * 2,
      d: rng() * size * 0.62,
      r: range(rng, size * 0.06, size * 0.16),
    });
  }
  return out;
}

function makeBands(rng) {
  const out = [];
  for (let i = 0; i < 5; i++) {
    out.push({ y: range(rng, -0.8, 0.8), w: range(rng, 0.05, 0.16), shade: range(rng, 0.7, 1.15) });
  }
  return out;
}

export function planetById(world, id) {
  return world.planets.find((p) => p.id === id);
}

export function nearestStation(world, x, y, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const s of world.stations) {
    const d = dist(x, y, s.x, s.y);
    if (d < bestD) { best = s; bestD = d; }
  }
  return best;
}

export function nearestAsteroid(world, x, y, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const a of world.asteroids) {
    if (a.ore <= 0) continue;
    const d = dist(x, y, a.x, a.y) - a.radius;
    if (d < bestD) { best = a; bestD = d; }
  }
  return best;
}

export function bodiesInScan(world, x, y, radius) {
  const found = { planets: [], beacons: [], anomalies: [] };
  for (const p of world.planets) {
    if (!p.surveyed && dist(x, y, p.x, p.y) <= radius + p.size) found.planets.push(p);
  }
  for (const b of world.beacons) {
    if (b.found) continue;
    const reach = b.planetId ? radius + 60 : radius;
    if (dist(x, y, b.x, b.y) <= reach) found.beacons.push(b);
  }
  for (const a of world.anomalies) {
    if (!a.found && dist(x, y, a.x, a.y) <= radius) found.anomalies.push(a);
  }
  return found;
}
