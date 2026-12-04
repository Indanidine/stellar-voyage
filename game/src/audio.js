// Astral Surveyor — sound, synthesized live.
// One clear job: every beep, ping and chime the game makes, built with the
// Web Audio API. No audio files, nothing fetched.

export function createSound() {
  const sound = {
    ctx: null,
    muted: false,
    hum: null,
    humGain: null,
  };
  return sound;
}

export function ensureAudio(sound) {
  if (sound.ctx) {
    if (sound.ctx.state === 'suspended') sound.ctx.resume();
    return;
  }
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return;
  sound.ctx = new Ctx();
  // Low engine hum, gain follows thrust.
  sound.hum = sound.ctx.createOscillator();
  sound.humGain = sound.ctx.createGain();
  sound.hum.type = 'sawtooth';
  sound.hum.frequency.value = 52;
  sound.humGain.gain.value = 0;
  const filter = sound.ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 220;
  sound.hum.connect(filter);
  filter.connect(sound.humGain);
  sound.humGain.connect(sound.ctx.destination);
  sound.hum.start();
}

export function setThrustHum(sound, on) {
  if (!sound.ctx || !sound.humGain) return;
  const target = sound.muted ? 0 : on ? 0.05 : 0;
  sound.humGain.gain.setTargetAtTime(target, sound.ctx.currentTime, 0.08);
}

function tone(sound, freq, dur, type, vol, slideTo) {
  if (!sound.ctx || sound.muted) return;
  const t = sound.ctx.currentTime;
  const osc = sound.ctx.createOscillator();
  const gain = sound.ctx.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  gain.gain.setValueAtTime(vol || 0.12, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain);
  gain.connect(sound.ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

export function playScan(sound) {
  tone(sound, 880, 0.5, 'sine', 0.1, 1760);
}

export function playDiscover(sound) {
  tone(sound, 523, 0.18, 'triangle', 0.14);
  setTimeout(() => tone(sound, 659, 0.18, 'triangle', 0.14), 110);
  setTimeout(() => tone(sound, 784, 0.32, 'triangle', 0.16), 220);
}

export function playBeacon(sound) {
  tone(sound, 392, 0.25, 'triangle', 0.16);
  setTimeout(() => tone(sound, 523, 0.25, 'triangle', 0.16), 140);
  setTimeout(() => tone(sound, 659, 0.25, 'triangle', 0.16), 280);
  setTimeout(() => tone(sound, 1046, 0.5, 'triangle', 0.18), 420);
}

export function playMine(sound) {
  tone(sound, 1200, 0.08, 'square', 0.05, 700);
}

export function playDock(sound) {
  tone(sound, 440, 0.15, 'sine', 0.12);
  setTimeout(() => tone(sound, 660, 0.3, 'sine', 0.12), 130);
}

export function playDamage(sound) {
  tone(sound, 140, 0.25, 'sawtooth', 0.16, 60);
}

export function playWin(sound) {
  const notes = [523, 659, 784, 1046, 1318];
  notes.forEach((n, i) => setTimeout(() => tone(sound, n, 0.4, 'triangle', 0.15), i * 150));
}

export function playLose(sound) {
  const notes = [392, 330, 262, 196];
  notes.forEach((n, i) => setTimeout(() => tone(sound, n, 0.5, 'sine', 0.14), i * 200));
}

export function toggleMute(sound) {
  sound.muted = !sound.muted;
  if (sound.humGain) sound.humGain.gain.value = 0;
  return sound.muted;
}
