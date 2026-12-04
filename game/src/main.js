// Astral Surveyor — entry point.
// One clear job: boot the canvas, run the frame loop, and turn clicks and
// keys into game actions (launch, waypoint, scan button, pause, restart).

import { VIEW_W, VIEW_H } from './config.js';
import { createInput, consumePress, consumeClick, clearTransient } from './input.js';
import { createGame, startMission, updateGame, togglePause, setWaypointFromClick } from './game.js';
import { drawGame } from './render.js';
import { createSound, ensureAudio, toggleMute } from './audio.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

let game = createGame();
const input = createInput(canvas);
const sound = createSound();

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
  canvas.style.width = `${Math.floor(VIEW_W * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW_H * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

let last = performance.now();

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  // Global keys.
  if (consumePress(input, 'mute')) {
    game.muted = toggleMute(sound);
  }
  if (consumePress(input, 'restart') && game.state !== 'title') {
    game = startMission(game);
  }
  if (consumePress(input, 'pause')) {
    togglePause(game);
  }

  // Clicks.
  const click = consumeClick(input);
  if (click) {
    ensureAudio(sound);
    if (game.state === 'title') {
      game = startMission(game);
    } else if (game.state === 'over') {
      game = startMission(game);
    } else if (game.state === 'flying') {
      const r = game.scanButtonRect;
      if (r && click.x >= r.x && click.x <= r.x + r.w && click.y >= r.y && click.y <= r.y + r.h) {
        input.scanButton = true;
      } else {
        setWaypointFromClick(game, click.x, click.y);
      }
    }
  }
  if (consumePress(input, 'confirm') && game.state === 'title') {
    ensureAudio(sound);
    game = startMission(game);
  }

  updateGame(game, input, dt, sound);
  drawGame(ctx, game, input, now);
  clearTransient(input);
  requestAnimationFrame(frame);
}

// Screenshot presets (?shot=title|survey|beacon|end) drive the game into a
// real, reachable state through its own functions, for the maker's shots.
game = applyShot(game, new URLSearchParams(window.location.search).get('shot'));

requestAnimationFrame(frame);
