// Aurelia Skies — input, game loop and deterministic screenshot scenes.
import { newFlight, stepFlight } from './flight.js';
import { render } from './render.js';
import { drawTitle, drawPause, drawDebrief } from './screens.js';
import { startAudio, updateAudio, ringChime, landingFanfare, stallBeep } from './sound.js';
import { RINGS, RUNWAY } from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
let W = 0, H = 0, dpr = 1;

function resize() {
  dpr = Math.min(2, window.devicePixelRatio || 1);
  W = window.innerWidth; H = window.innerHeight;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
}
window.addEventListener('resize', resize);
resize();

let flight = newFlight();
let paused = false;
const keys = new Set();
let mouse = null; // {x,y} in -1..1 when steering by mouse
let lastRing = 0, lastState = 'title', stallClock = 0;

function announce(text) { status.textContent = text; }

function startFlight() {
  flight = newFlight();
  flight.state = 'flying';
  paused = false;
  lastRing = 0; lastState = 'flying';
  startAudio();
  announce('Airborne over the Dawn Archipelago. Fly through ring 1.');
}

window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  keys.add(k);
  if (flight.state === 'title' && (k === 'enter' || k === ' ')) startFlight();
  else if ((flight.state === 'landed' || flight.state === 'crashed') && k === 'r') startFlight();
  else if (k === 'r' && flight.state === 'flying') startFlight();
  else if (k === 'p' && flight.state === 'flying') paused = !paused;
});
window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
canvas.addEventListener('pointermove', (e) => {
  mouse = { x: (e.clientX / W) * 2 - 1, y: (e.clientY / H) * 2 - 1 };
});
canvas.addEventListener('pointerdown', () => {
  startAudio();
  if (flight.state === 'title' || flight.state === 'landed' || flight.state === 'crashed') startFlight();
});

function readInput() {
  const input = { pitch: 0, roll: 0, throttle: 0 };
  if (keys.has('arrowleft') || keys.has('a')) input.roll -= 1;
  if (keys.has('arrowright') || keys.has('d')) input.roll += 1;
  if (keys.has('arrowup')) input.pitch += 1;
  if (keys.has('arrowdown')) input.pitch -= 1;
  if (keys.has('w')) input.throttle += 1;
  if (keys.has('s')) input.throttle -= 1;
  if (keys.has('shift')) input.throttle += 1.6;
  if (mouse && input.roll === 0 && input.pitch === 0) {
    input.roll = Math.max(-1, Math.min(1, mouse.x * 1.15));
    input.pitch = Math.max(-1, Math.min(1, -mouse.y * 0.95));
  }
  return input;
}

// Deterministic scenes for screenshots: ?shot=title|ring|bank|runway
function applyShot(name) {
  flight = newFlight();
  if (name === 'title') {
    flight.state = 'title';
    flight.x = -300; flight.y = 760; flight.z = 900; flight.roll = 0.18;
  } else if (name === 'ring') {
    flight.state = 'flying';
    flight.x = -420; flight.y = 730; flight.z = 150;
    flight.heading = 0.12; flight.roll = -0.22; flight.pitch = 0.06;
    flight.speed = 142; flight.throttle = 0.78; flight.score = 0; flight.time = 18;
    flight.message = 'Ring 1 ahead — thread the gold.';
    flight.messageT = 3;
  } else if (name === 'bank') {
    flight.state = 'flying';
    flight.x = 1500; flight.y = 1040; flight.z = 5200;
    flight.heading = -0.5; flight.roll = 0.62; flight.pitch = 0.1;
    flight.speed = 168; flight.throttle = 0.92;
    flight.ring = 3; flight.ringsHit = 3; flight.score = 3910; flight.time = 74;
    flight.message = 'Ring 3 of 8 · +1336';
    flight.messageT = 3; flight.ringFlash = 0.55;
  } else if (name === 'runway') {
    flight.state = 'flying';
    flight.x = 140; flight.y = RUNWAY.elev + 560; flight.z = RUNWAY.z - RUNWAY.len / 2 - 3600;
    flight.heading = -0.02; flight.roll = 0.05; flight.pitch = -0.07;
    flight.speed = 104; flight.throttle = 0.34;
    flight.ring = RINGS.length; flight.ringsHit = RINGS.length;
    flight.score = 10480; flight.time = 168;
    flight.message = 'All rings! Bring her home — land on the lit runway.';
    flight.messageT = 3;
  }
  lastRing = flight.ringsHit; lastState = flight.state;
}

const shot = new URLSearchParams(location.search).get('shot');
if (shot) applyShot(shot);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const t = now / 1000;
  if (!shot) {
    if (flight.state === 'title') {
      // Slow cinematic orbit behind the title.
      flight.heading = Math.sin(t * 0.07) * 0.4;
      flight.x = Math.sin(t * 0.05) * 700;
      flight.z = 900 + Math.cos(t * 0.04) * 500;
      flight.y = 780 + Math.sin(t * 0.3) * 40;
      flight.roll = Math.sin(t * 0.07 + 1) * 0.24;
    } else if (!paused) {
      stepFlight(flight, readInput(), dt);
      if (flight.ringsHit > lastRing) {
        lastRing = flight.ringsHit;
        ringChime(lastRing);
        announce(flight.message);
      }
      if (flight.state !== lastState && (flight.state === 'landed' || flight.state === 'crashed')) {
        landingFanfare(flight.state === 'landed');
        announce(flight.landedGrade);
      }
      lastState = flight.state;
      if (flight.stall && flight.state === 'flying') {
        stallClock -= dt;
        if (stallClock <= 0) { stallBeep(); stallClock = 0.55; }
      }
    }
    updateAudio(flight);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  render(ctx, W, H, flight, shot ? 12.5 : t);
  if (flight.state === 'title') drawTitle(ctx, W, H, shot ? 12.5 : t);
  if (paused && flight.state === 'flying') drawPause(ctx, W, H);
  if (flight.state === 'landed' || flight.state === 'crashed') drawDebrief(ctx, W, H, flight);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
