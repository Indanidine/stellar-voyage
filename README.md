# Astral Surveyor — Chart the Kestrel Reach

[![make.fun](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/Indanidine/stellar-voyage/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/Indanidine/stellar-voyage/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

An original space exploration game built for the [make.fun best space exploration game bounty](https://make.fun/bounty/best-space-exploration-game-20261204-1200). Pilot a survey ship through the Kestrel Reach, a six-world star system, and chart all five ancient beacons before the mission clock runs out.

## Play

Serve `game/` with any static server and open `index.html` in a desktop browser — no network, no build step, no accounts:

```sh
node serve.ts
# open http://localhost:8080
```

## How it plays

- **Fly** — WASD / arrow keys thrust with real inertia and drift; click anywhere to set an autopilot waypoint.
- **Scan** — SPACE (or the on-screen SCAN button) pings the area: surveying planets, finding the derelict SS Meridian and Comet Longtail, and revealing the ancient beacons.
- **Mine** — hold E beside an asteroid to crack ore out of it.
- **Dock** — press E at Wayfarer Station or Relay Post K-7 to refuel, patch the hull and sell ore.
- **Win / lose** — chart all 5 beacons before the 6-minute clock ends. Run out of fuel, lose the hull, or let the clock run out and the Reach keeps its secrets.

The HUD shows score, credits, ore, fuel, hull, the mission clock, beacon pips and a live discovery log; a minimap tracks the whole system. Sounds are synthesized live with Web Audio — no audio files.

## Layout

- `game/index.html` — page shell, one canvas
- `game/src/config.js` — tuning, names, palette
- `game/src/random.js` — seeded random numbers
- `game/src/world.js` — builds the star system from the seed
- `game/src/input.js` — keyboard and mouse
- `game/src/ship.js` — flight physics, mining, collisions
- `game/src/audio.js` — synthesized sound effects
- `game/src/game.js` — state machine, scanning, docking, scoring, log
- `game/src/render.js` — all drawing: world, ship, HUD, minimap, screens
- `game/src/shots.js` — screenshot presets (real reachable states)
- `game/src/main.js` — boot and frame loop
- `main.ts` — hands `game/` and `screenshots/` to make.fun with a dossier
- `screenshots/` — real renders of the game running in a browser

## License

MIT — see [LICENSE](LICENSE).
