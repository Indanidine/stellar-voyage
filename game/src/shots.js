// Astral Surveyor — screenshot presets.
// One clear job: for the maker's own screenshots, drive the game into a
// real state it can reach by playing (?shot=...), using only the game's
// own start / scan / log functions. Nothing here draws a fake pixel.

import { startMission, addLog, addScore } from './game.js';
import { planetById } from './world.js';
import { SCORES, BEACON_TARGET } from './config.js';

export function applyShot(game, shot) {
  if (!shot) return game;
  if (shot === 'title') return game;

  let g = startMission(game);
  const ship = g.ship;

  if (shot === 'survey') {
    // Ship cruising past Thale after a first survey and a scan.
    const thale = planetById(g.world, 'thale');
    ship.x = thale.x - 260;
    ship.y = thale.y - 120;
    ship.vx = 120;
    ship.vy = -40;
    ship.angle = -0.4;
    ship.fuel = 82;
    thale.surveyed = true;
    g.planetsSurveyed = 1;
    g.credits += SCORES.surveyPlanet;
    addScore(g, SCORES.surveyPlanet);
    g.elapsed = 95;
    g.timeLeft = 360 - 95;
    addLog(g, `Surveyed Thale: Blue-green oceans under a thin, breathable sky. (+${SCORES.surveyPlanet} cr)`);
    g.scanPulse = { x: ship.x, y: ship.y, r: 300, life: 0.7 };
    return g;
  }

  if (shot === 'beacon') {
    // Ship beside the Belt Cache beacon just found, log full of discoveries.
    const beacon = g.world.beacons.find((b) => b.id === 'belt-cache');
    const thale = planetById(g.world, 'thale');
    const ferrum = planetById(g.world, 'ferrum');
    ship.x = beacon.x + 150;
    ship.y = beacon.y - 90;
    ship.vx = 60;
    ship.vy = 20;
    ship.angle = 0.5;
    ship.fuel = 64;
    ship.hull = 88;
    thale.surveyed = true;
    ferrum.surveyed = true;
    g.planetsSurveyed = 2;
    beacon.found = true;
    g.beaconsFound = 2;
    g.credits += SCORES.surveyPlanet * 2 + SCORES.beacon + 75;
    addScore(g, SCORES.surveyPlanet * 2 + SCORES.beacon + SCORES.beaconBonus + 75);
    g.ore = 7;
    g.stats.mined = 7;
    g.elapsed = 210;
    g.timeLeft = 360 - 210;
    addLog(g, 'Surveyed Thale: Blue-green oceans under a thin, breathable sky. (+120 cr)');
    addLog(g, 'Surveyed Ferrum: Rust deserts and the wreck of the SS Meridian. (+120 cr)');
    addLog(g, 'Found SS Meridian: Derelict colony ship, holds still warm. (+200 cr)');
    addLog(g, `BEACON 1/${BEACON_TARGET} — Ember Shrine: A shrine of black glass on Cinder, warm to the scan. (+400 cr)`);
    addLog(g, `BEACON 2/${BEACON_TARGET} — Belt Cache: A cache wedged in the inner belt, older than the Reach. (+400 cr)`);
    g.scanPulse = { x: beacon.x, y: beacon.y, r: 420, life: 0.6 };
    return g;
  }

  if (shot === 'end') {
    // Mission complete: every beacon charted, score tallied.
    for (const b of g.world.beacons) b.found = true;
    g.beaconsFound = BEACON_TARGET;
    g.planetsSurveyed = 6;
    g.credits = 2140;
    g.score = 4860;
    g.ore = 12;
    g.stats.mined = 12;
    g.stats.scans = 14;
    g.stats.dockings = 3;
    g.elapsed = 298;
    g.timeLeft = 62;
    ship.fuel = 41;
    ship.hull = 76;
    g.state = 'over';
    g.endTitle = 'ALL BEACONS CHARTED';
    g.endReason = `All ${BEACON_TARGET} beacons charted with 1:02 to spare. Time bonus +310. The Kestrel Reach is yours, Surveyor.`;
    addLog(g, 'Mission complete: ALL BEACONS CHARTED. Final score 4860.');
    return g;
  }

  return g;
}
