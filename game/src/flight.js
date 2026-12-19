// Aurelia Skies — flight model: a forgiving arcade aeroplane with real
// stall, energy and landing behaviour, so skill still shows.
import { terrainHeight, RINGS, RUNWAY, dist2d } from './world.js';

export function newFlight() {
  return {
    x: 0, y: 640, z: -600,
    heading: 0,          // radians, 0 = north (+Z)
    pitch: 0,            // radians, + = nose up
    roll: 0,             // radians, + = bank right
    speed: 118,          // knots-ish (world units/s scaled for display)
    throttle: 0.62,
    vy: 0,
    ring: 0,             // next ring index
    ringsHit: 0,
    score: 0,
    time: 0,
    state: 'title',      // title | flying | landed | crashed
    message: '',
    messageT: 0,
    stall: false,
    gearWarn: false,
    landedGrade: '',
    trail: [],
  };
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function stepFlight(f, input, dt) {
  if (f.state !== 'flying') return;
  f.time += dt;

  // Controls: pitch/roll ease toward the pilot's demand.
  const pitchDemand = clamp(input.pitch, -1, 1) * 0.52;
  const rollDemand = clamp(input.roll, -1, 1) * 1.05;
  f.pitch += (pitchDemand - f.pitch) * Math.min(1, dt * 3.2);
  f.roll += (rollDemand - f.roll) * Math.min(1, dt * 4.2);
  f.throttle = clamp(f.throttle + input.throttle * dt * 0.55, 0, 1);

  // Turn rate grows with bank, shrinks with speed.
  f.heading += Math.sin(f.roll) * dt * (150 / Math.max(60, f.speed)) * 0.9;

  // Energy: throttle pushes, drag + gravity along the flight path pull.
  const thrust = f.throttle * 46;
  const drag = 0.0016 * f.speed * f.speed + 4;
  f.speed += (thrust - drag - Math.sin(f.pitch) * 38) * dt;
  f.speed = clamp(f.speed, 28, 215);

  f.stall = f.speed < 62;
  const lift = f.stall ? 0.35 : 1;
  f.vy = Math.sin(f.pitch) * f.speed * 0.86 * lift - (f.stall ? 26 : 0);

  const horiz = Math.cos(f.pitch) * f.speed;
  f.x += Math.sin(f.heading) * horiz * dt;
  f.z += Math.cos(f.heading) * horiz * dt;
  f.y += f.vy * dt;
  f.y = Math.min(f.y, 3200);

  // Contrail trail for the renderer's ribbon.
  f.trail.push({ x: f.x, y: f.y, z: f.z });
  if (f.trail.length > 90) f.trail.shift();

  // Rings: crossing the ring plane within its radius scores.
  const ring = RINGS[f.ring];
  if (ring) {
    const d = Math.hypot(f.x - ring.x, f.y - ring.y, f.z - ring.z);
    if (d < ring.r) {
      f.ringsHit++; f.ring++;
      const bonus = 1000 + Math.round(f.speed * 2);
      f.score += bonus;
      f.message = f.ring >= RINGS.length
        ? 'All rings! Bring her home — land on the lit runway.'
        : `Ring ${f.ringsHit} of ${RINGS.length}  ·  +${bonus}`;
      f.messageT = 3.2;
      f.ringFlash = 1;
    }
  }

  // Ground contact: runway landing, water/terrain crash.
  const ground = Math.max(0, terrainHeight(f.x, f.z));
  const onStrip =
    Math.abs(f.x - RUNWAY.x) < RUNWAY.wid / 2 &&
    f.z > RUNWAY.z - RUNWAY.len / 2 && f.z < RUNWAY.z + RUNWAY.len / 2;
  const floorY = onStrip ? RUNWAY.elev : ground;
  f.gearWarn = f.y - floorY < 220 && f.vy < -18;

  if (f.y <= floorY + 6) {
    if (onStrip && f.ring >= RINGS.length) {
      const sink = -f.vy, bank = Math.abs(f.roll);
      const centre = 1 - Math.abs(f.x - RUNWAY.x) / (RUNWAY.wid / 2);
      if (sink < 26 && bank < 0.45 && f.speed < 165) {
        f.state = 'landed';
        const quality = clamp(1 - sink / 30, 0, 1) * 0.55 + centre * 0.3 +
          clamp(1 - Math.abs(f.speed - 95) / 90, 0, 1) * 0.15;
        f.score += Math.round(1500 + quality * 2500);
        f.landedGrade = quality > 0.82 ? 'Silk landing — the tower applauds.'
          : quality > 0.55 ? 'Firm and fair. The passengers exhale.'
          : 'You arrived. The undercarriage has opinions.';
      } else {
        f.state = 'crashed';
        f.landedGrade = sink >= 26 ? 'Too steep a descent for the strip.'
          : bank >= 0.45 ? 'Wingtip first — level her before touchdown.'
          : 'Too fast to stop on the island strip.';
      }
    } else if (onStrip) {
      f.state = 'crashed';
      f.landedGrade = 'A tidy strip, but the rings still wait. Fly the course first.';
    } else {
      f.state = 'crashed';
      f.landedGrade = ground <= 4
        ? 'Ditched in the dawn sea. The lighthouse saw everything.'
        : 'The island rose to meet you.';
    }
    f.y = floorY + 6;
  }

  if (f.messageT > 0) f.messageT -= dt;
  if (f.ringFlash > 0) f.ringFlash = Math.max(0, f.ringFlash - dt * 1.6);
}

// Guidance to the active target (ring or runway threshold).
export function targetOf(f) {
  if (f.ring < RINGS.length) return { ...RINGS[f.ring], label: `RING ${f.ring + 1}` };
  return { x: RUNWAY.x, y: RUNWAY.elev + 40, z: RUNWAY.z - RUNWAY.len / 2, label: 'RUNWAY' };
}

export function targetBearing(f) {
  const t = targetOf(f);
  const want = Math.atan2(t.x - f.x, t.z - f.z);
  let diff = want - f.heading;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return { diff, dist: dist2d(f.x, f.z, t.x, t.z), label: t.label, dy: t.y - f.y };
}
