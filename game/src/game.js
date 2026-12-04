// Astral Surveyor — the game itself.
// One clear job: own the state machine (title / flying / paused / over),
// run one tick of play, and turn scans, mining and docking into score,
// credits and log entries.

import {
  VIEW_W, VIEW_H, WORLD_W, WORLD_H, MISSION_SECONDS, BEACON_TARGET,
  SHIP, SCAN, MINE, DOCK, SCORES, SYSTEM_NAME, STAR_NAME,
} from './config.js';
import { buildWorld, nearestStation, nearestAsteroid, bodiesInScan, planetById } from './world.js';
import { createShip, steerShip, setWaypoint, collideBodies, collideAsteroids, mineTick } from './ship.js';
import { clamp, dist, formatClock } from './random.js';
import {
  ensureAudio, setThrustHum, playScan, playDiscover, playBeacon,
  playMine, playDock, playDamage, playWin, playLose, toggleMute,
} from './audio.js';

export function createGame() {
  const world = buildWorld();
  return {
    state: 'title', // title | flying | paused | over
    world,
    ship: createShip(world),
    timeLeft: MISSION_SECONDS,
    elapsed: 0,
    credits: 60,
    ore: 0,
    score: 0,
    beaconsFound: 0,
    planetsSurveyed: 0,
    scanCooldown: 0,
    scanPulse: null,
    log: [],
    particles: [],
    camera: { x: 0, y: 0 },
    endReason: '',
    endTitle: '',
    flash: 0,
    toast: '',
    toastT: 0,
    muted: false,
    docked: null,
    stats: { mined: 0, scans: 0, dockings: 0, damageTaken: 0 },
  };
}

export function startMission(game) {
  const fresh = createGame();
  fresh.state = 'flying';
  fresh.log.push(entry(fresh, `Launched from Wayfarer Station. Find ${BEACON_TARGET} ancient beacons.`));
  fresh.log.push(entry(fresh, 'Scan with SPACE. Mine rock with E. Dock at stations to refuel.'));
  return fresh;
}

function entry(game, text) {
  return { t: formatClock(MISSION_SECONDS - game.elapsed), text };
}

export function addLog(game, text) {
  game.log.push(entry(game, text));
  if (game.log.length > 9) game.log.shift();
}

export function addScore(game, n) {
  game.score += n;
}

function burst(game, x, y, color, n, speed) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = (0.3 + Math.random() * 0.7) * speed;
    game.particles.push({
      x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
      life: 0.5 + Math.random() * 0.5, max: 1, color, size: 1 + Math.random() * 2.5,
    });
  }
}

function onDamage(game, amount) {
  game.flash = Math.min(1, game.flash + 0.5);
  game.stats.damageTaken += amount;
  playDamage(game.sound);
  burst(game, game.ship.x, game.ship.y, '#ff8a5c', 10, 160);
}

export function updateGame(game, input, dt, sound) {
  game.sound = sound;
  if (game.state === 'title') {
    driftCamera(game, dt);
    return;
  }
  if (game.state === 'paused') return;
  if (game.state === 'over') {
    for (const p of game.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
    game.particles = game.particles.filter((p) => p.life > 0);
    return;
  }

  // --- flying ---
  game.elapsed += dt;
  game.timeLeft = Math.max(0, MISSION_SECONDS - game.elapsed);
  if (game.scanCooldown > 0) game.scanCooldown -= dt;
  if (game.flash > 0) game.flash -= dt * 2;
  if (game.toastT > 0) game.toastT -= dt;

  steerShip(game.ship, input, dt);
  setThrustHum(sound, game.ship.thrusting);
  collideBodies(game.ship, game.world, (amt) => onDamage(game, amt));
  collideAsteroids(game.ship, game.world, (amt) => onDamage(game, amt));

  if (game.scanPulse) {
    game.scanPulse.r += 900 * dt;
    game.scanPulse.life -= dt;
    if (game.scanPulse.life <= 0) game.scanPulse = null;
  }
  for (const p of game.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
  game.particles = game.particles.filter((p) => p.life > 0);

  // Scan: SPACE or the on-screen SCAN button.
  if (consumeScan(input, game)) doScan(game);

  // Mining: hold E near a rock.
  const rock = nearestAsteroid(game.world, game.ship.x, game.ship.y, MINE.range);
  if (input.keys.has('action') && rock) {
    if (mineTick(game.ship, rock, dt) === 1) {
      game.ore += 1;
      game.stats.mined += 1;
      addScore(game, 10);
      playMine(sound);
      burst(game, rock.x, rock.y, '#ffd166', 6, 120);
    }
  } else {
    game.ship.mineTarget = null;
    game.ship.mineProgress = 0;
  }

  // Docking: E near a station, or drift in slow and close.
  const station = nearestStation(game.world, game.ship.x, game.ship.y, DOCK.range);
  game.docked = null;
  if (station) {
    const speed = Math.hypot(game.ship.vx, game.ship.vy);
    if (input.keys.has('action') || speed < 30) {
      dockAt(game, station);
    } else {
      game.docked = station;
    }
  }

  // Comet drifts slowly around the star.
  const comet = game.world.anomalies.find((a) => a.id === 'longtail');
  if (comet) {
    comet.angle = (comet.angle + dt * 0.02) % (Math.PI * 2);
    comet.x = WORLD_W / 2 + Math.cos(comet.angle) * 2100;
    comet.y = WORLD_H / 2 + Math.sin(comet.angle) * 2100;
  }

  // Camera follows the ship, clamped to the world.
  const cam = game.camera;
  cam.x = clamp(game.ship.x - VIEW_W / 2, 0, WORLD_W - VIEW_W);
  cam.y = clamp(game.ship.y - VIEW_H / 2, 0, WORLD_H - VIEW_H);

  // --- endings ---
  if (game.beaconsFound >= BEACON_TARGET) {
    endMission(game, true, 'ALL BEACONS CHARTED');
  } else if (game.ship.hull <= 0) {
    endMission(game, false, 'HULL BREACH');
  } else if (game.ship.fuel <= 0 && Math.hypot(game.ship.vx, game.ship.vy) < 6) {
    endMission(game, false, 'OUT OF FUEL');
  } else if (game.timeLeft <= 0) {
    endMission(game, false, 'TIME UP');
  }
}

function driftCamera(game, dt) {
  const t = performance.now() / 1000;
  game.camera.x = WORLD_W / 2 - VIEW_W / 2 + Math.cos(t * 0.05) * 500;
  game.camera.y = WORLD_H / 2 - VIEW_H / 2 + Math.sin(t * 0.04) * 400;
}

function consumeScan(input, game) {
  if (input.pressed.has('scan')) {
    input.pressed.delete('scan');
    return true;
  }
  if (input.scanButton) {
    input.scanButton = false;
    return true;
  }
  return false;
}

function doScan(game) {
  if (game.scanCooldown > 0) {
    game.toast = 'Scanner recharging…';
    game.toastT = 1.2;
    return;
  }
  if (game.ship.fuel < SHIP.scanCost) {
    game.toast = 'Not enough fuel to scan!';
    game.toastT = 1.5;
    return;
  }
  game.ship.fuel -= SHIP.scanCost;
  game.scanCooldown = SCAN.cooldown;
  game.stats.scans += 1;
  game.scanPulse = { x: game.ship.x, y: game.ship.y, r: 30, life: 0.9 };
  playScan(game.sound);

  const hits = bodiesInScan(game.world, game.ship.x, game.ship.y, SCAN.radius);
  let any = false;
  for (const p of hits.planets) {
    p.surveyed = true;
    game.planetsSurveyed += 1;
    game.credits += SCORES.surveyPlanet;
    addScore(game, SCORES.surveyPlanet);
    addLog(game, `Surveyed ${p.name}: ${p.blurb} (+${SCORES.surveyPlanet} cr)`);
    playDiscover(game.sound);
    burst(game, p.x, p.y, p.glow, 16, 200);
    any = true;
  }
  for (const a of hits.anomalies) {
    a.found = true;
    const value = a.kind === 'derelict' ? SCORES.derelict : SCORES.comet;
    game.credits += value;
    addScore(game, value);
    addLog(game, `Found ${a.name}: ${a.blurb} (+${value} cr)`);
    playDiscover(game.sound);
    burst(game, a.x, a.y, '#6fd3ff', 16, 200);
    any = true;
  }
  for (const b of hits.beacons) {
    b.found = true;
    game.beaconsFound += 1;
    game.credits += SCORES.beacon;
    addScore(game, SCORES.beacon + SCORES.beaconBonus);
    addLog(game, `BEACON ${game.beaconsFound}/${BEACON_TARGET} — ${b.name}: ${b.blurb} (+${SCORES.beacon} cr)`);
    playBeacon(game.sound);
    burst(game, b.x, b.y, '#ffd166', 30, 260);
    any = true;
  }
  if (!any) {
    addLog(game, 'Scan complete — nothing new in range. Push further out.');
  }
}

function dockAt(game, station) {
  const ship = game.ship;
  const fuelNeed = SHIP.fuelMax - ship.fuel;
  const fuelCost = Math.ceil(fuelNeed * DOCK.fuelPrice);
  const hullNeed = SHIP.hullMax - ship.hull;
  const hullCost = Math.ceil(hullNeed * DOCK.repairPrice);
  const oreValue = game.ore * MINE.oreValue;

  let lines = [];
  if (oreValue > 0) {
    game.credits += oreValue;
    addScore(game, oreValue);
    lines.push(`sold ${game.ore} ore for ${oreValue} cr`);
    game.ore = 0;
  }
  if (fuelNeed > 1 && game.credits >= fuelCost) {
    game.credits -= fuelCost;
    ship.fuel = SHIP.fuelMax;
    lines.push(`refuelled (${fuelCost} cr)`);
  } else if (fuelNeed > 1) {
    ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + Math.floor(game.credits / DOCK.fuelPrice));
    game.credits = 0;
    lines.push('refuelled what credits allowed');
  }
  if (hullNeed > 1 && game.credits >= hullCost) {
    game.credits -= hullCost;
    ship.hull = SHIP.hullMax;
    lines.push(`hull patched (${hullCost} cr)`);
  }
  ship.vx *= 0.2;
  ship.vy *= 0.2;
  ship.waypoint = null;
  game.stats.dockings += 1;
  playDock(game.sound);
  addLog(game, `Docked at ${station.name} — ${lines.length ? lines.join(', ') : 'topped up'}.`);
  game.toast = `Docked — ${station.name}`;
  game.toastT = 2;
}

function endMission(game, won, title) {
  game.state = 'over';
  game.endTitle = title;
  if (won) {
    const bonus = Math.floor(game.timeLeft) * SCORES.timeBonusPerSecond;
    addScore(game, bonus);
    game.endReason = `All ${BEACON_TARGET} beacons charted with ${formatClock(game.timeLeft)} to spare. Time bonus +${bonus}. The ${SYSTEM_NAME} is yours, Surveyor.`;
    playWin(game.sound);
    burst(game, game.ship.x, game.ship.y, '#ffd166', 60, 320);
  } else if (title === 'TIME UP') {
    game.endReason = `The clock ran out with ${game.beaconsFound}/${BEACON_TARGET} beacons found. ${STAR_NAME} keeps its secrets — for now.`;
    playLose(game.sound);
  } else if (title === 'OUT OF FUEL') {
    game.endReason = 'Fuel dry, drifting cold. A rescue tug is on its way — the beacons will wait.';
    playLose(game.sound);
  } else {
    game.endReason = 'The hull gave out under the impacts. The survey pod made it home; the ship did not.';
    playLose(game.sound);
    burst(game, game.ship.x, game.ship.y, '#ff6b6b', 50, 300);
  }
  setThrustHum(game.sound, false);
  addLog(game, `Mission ${won ? 'complete' : 'failed'}: ${title}. Final score ${game.score}.`);
}

export function togglePause(game) {
  if (game.state === 'flying') game.state = 'paused';
  else if (game.state === 'paused') game.state = 'flying';
}

export function toggleMuteGame(game) {
  game.muted = toggleMute(game.sound || {});
  return game.muted;
}

export function clickToWorld(game, sx, sy) {
  return { x: game.camera.x + sx, y: game.camera.y + sy };
}

export function setWaypointFromClick(game, sx, sy) {
  const w = clickToWorld(game, sx, sy);
  setWaypoint(game.ship, w.x, w.y);
}

export function ensureAudioFor(game, sound) {
  ensureAudio(sound);
}
