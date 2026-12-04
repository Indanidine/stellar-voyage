// Astral Surveyor — tuning, names and palette.
// One clear job: every number and name the rest of the game reads.

export const VIEW_W = 1280;
export const VIEW_H = 800;

export const WORLD_W = 5200;
export const WORLD_H = 5200;
export const WORLD_CX = WORLD_W / 2;
export const WORLD_CY = WORLD_H / 2;

export const SEED = 20261204;

// Mission clock: six minutes on the clock, five beacons to find.
export const MISSION_SECONDS = 360;
export const BEACON_TARGET = 5;

export const SHIP = {
  accel: 300,
  maxSpeed: 360,
  drag: 0.35,
  radius: 16,
  fuelMax: 100,
  thrustDrain: 2.4,
  scanCost: 2,
  hullMax: 100,
};

export const SCAN = {
  radius: 520,
  cooldown: 3,
};

export const MINE = {
  range: 78,
  rate: 0.55,
  oreValue: 25,
};

export const DOCK = {
  range: 110,
  fuelPrice: 0.5, // credits per unit of fuel
  repairPrice: 0.4, // credits per unit of hull
};

export const SCORES = {
  surveyPlanet: 120,
  beacon: 400,
  derelict: 200,
  comet: 150,
  beaconBonus: 500,
  timeBonusPerSecond: 5,
};

export const SYSTEM_NAME = 'Kestrel Reach';
export const STAR_NAME = 'Ember';

// Planet table: orbit radius, size, palette, survey text.
export const PLANETS = [
  {
    id: 'cinder', name: 'Cinder', orbit: 280, size: 46,
    base: '#b3402a', dark: '#5e1f14', light: '#e8704f', glow: '#ff7a4d',
    blurb: 'A scorched rock world, its canyons glowing with old lava.',
  },
  {
    id: 'thale', name: 'Thale', orbit: 560, size: 66,
    base: '#2a7d8c', dark: '#123f4d', light: '#6fd3c9', glow: '#4fc3d9',
    blurb: 'Blue-green oceans under a thin, breathable sky.',
  },
  {
    id: 'ferrum', name: 'Ferrum', orbit: 860, size: 56,
    base: '#c47a2e', dark: '#6e3d12', light: '#f0a95c', glow: '#e8963f',
    blurb: 'Rust deserts and the wreck of the SS Meridian.',
  },
  {
    id: 'brumal', name: 'Brumal', orbit: 1200, size: 112,
    base: '#c9a86a', dark: '#7a5c2e', light: '#ecd9a8', glow: '#d9b878',
    blurb: 'A banded gas giant, its rings humming with ice.',
    rings: true,
  },
  {
    id: 'glace', name: 'Glace', orbit: 1560, size: 58,
    base: '#a8c8de', dark: '#54708a', light: '#eaf6ff', glow: '#9fd0e8',
    blurb: 'An ice world, cracked seas frozen mid-wave.',
  },
  {
    id: 'hollow', name: 'Hollow', orbit: 1900, size: 48,
    base: '#8a8a92', dark: '#44444c', light: '#c9c9d4', glow: '#b9b9c9',
    blurb: 'A dead grey world. Something old sleeps here.',
  },
];

export const STATIONS = [
  { id: 'wayfarer', name: 'Wayfarer Station', orbit: 560, angle: 2.4, blurb: 'Fuel, repairs and a hot meal. Ore bought here.' },
  { id: 'relay', name: 'Relay Post K-7', orbit: 1560, angle: 5.1, blurb: 'A lonely relay post at the edge of the ice.' },
];

// Five ancient beacons. Two rest on planets, the rest hide in open space.
export const BEACONS = [
  { id: 'ember-shrine', name: 'Ember Shrine', kind: 'planet', planet: 'cinder', blurb: 'A shrine of black glass on Cinder, warm to the scan.' },
  { id: 'tide-vault', name: 'Tide Vault', kind: 'planet', planet: 'thale', blurb: 'A vault under Thale\u2019s sea, singing in low frequencies.' },
  { id: 'belt-cache', name: 'Belt Cache', kind: 'point', x: 3350, y: 1650, blurb: 'A cache wedged in the inner belt, older than the Reach.' },
  { id: 'brumal-choir', name: 'Brumal Choir', kind: 'point', x: 1450, y: 1520, blurb: 'A choir of frozen tones orbiting Brumal\u2019s moon.' },
  { id: 'far-lantern', name: 'Far Lantern', kind: 'point', x: 620, y: 640, blurb: 'A lone lantern burning in the dark corner of the map.' },
];

export const ANOMALIES = [
  { id: 'meridian', name: 'SS Meridian', kind: 'derelict', orbit: 860, angle: 4.2, blurb: 'Derelict colony ship, holds still warm.' },
  { id: 'longtail', name: 'Comet Longtail', kind: 'comet', orbit: 2100, angle: 0.6, blurb: 'A comet with a tail of blue fire.' },
];

export const BELTS = [
  { inner: 980, outer: 1120, count: 90 },
  { inner: 1700, outer: 1840, count: 110 },
];

export const PALETTE = {
  spaceTop: '#04060f',
  spaceBottom: '#0a1030',
  hudPanel: 'rgba(6, 12, 28, 0.72)',
  hudBorder: 'rgba(120, 180, 255, 0.35)',
  text: '#e8f1ff',
  dim: '#9db4d6',
  accent: '#ffd166',
  fuel: '#57d977',
  hull: '#ff6b6b',
  scan: '#6fd3ff',
  beacon: '#ffd166',
  waypoint: '#ff9f43',
};

export const CONTROLS_TEXT = [
  'WASD / Arrows — thrust',
  'SPACE — scan (reveals nearby worlds & beacons)',
  'E — mine asteroids / dock at stations',
  'Click — set a waypoint, ship flies there',
  'P — pause    R — restart',
];
