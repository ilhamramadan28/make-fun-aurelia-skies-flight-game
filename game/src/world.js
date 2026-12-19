// Aurelia Skies — the Dawn Archipelago: seeded islands, a ring course and
// one lit runway. Pure data + maths; rendering lives in render.js.

export function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Island peaks: {x, z, r, h, hue} — gaussian bumps over an ocean plane.
export const ISLANDS = (() => {
  const rnd = mulberry(20261219);
  const list = [];
  // Hand-placed hero islands so the course always reads beautifully.
  const hero = [
    [-900, 2600, 1500, 420], [1400, 4200, 1800, 560], [-2400, 6400, 2000, 640],
    [900, 8800, 1700, 500], [-700, 11200, 2100, 700], [2600, 13200, 1900, 580],
    [-3200, 15200, 2200, 760], [400, 17600, 2400, 520], [0, 21000, 2600, 300],
  ];
  for (const [x, z, r, h] of hero) list.push({ x, z, r, h, seed: rnd() });
  for (let i = 0; i < 46; i++) {
    list.push({
      x: (rnd() - 0.5) * 22000,
      z: rnd() * 26000 - 2000,
      r: 500 + rnd() * 1500,
      h: 120 + rnd() * 520,
      seed: rnd(),
    });
  }
  return list;
})();

export function terrainHeight(x, z) {
  let h = 0;
  for (const isl of ISLANDS) {
    const dx = x - isl.x, dz = z - isl.z;
    const d2 = (dx * dx + dz * dz) / (isl.r * isl.r);
    if (d2 < 4) h = Math.max(h, isl.h * Math.exp(-d2 * 1.6));
  }
  // Gentle swell so coasts are never perfect circles.
  h += Math.sin(x * 0.0011 + z * 0.0007) * 14 + Math.cos(z * 0.0013) * 10;
  // Flatten a plateau for the home strip so the runway sits on its island.
  const rd = Math.hypot(x - 0, (z - 20500) * 0.55);
  if (rd < 2600) {
    const k = Math.max(0, Math.min(1, (rd - 1100) / 1500));
    h = 318 * (1 - k) + h * k;
  }
  return h;
}

// The course: eight golden rings weaving over the islands, then home.
export const RINGS = [
  { x: 0,     y: 620,  z: 2400,  r: 150 },
  { x: -850,  y: 780,  z: 4300,  r: 145 },
  { x: 950,   y: 980,  z: 6300,  r: 140 },
  { x: -1500, y: 860,  z: 8400,  r: 135 },
  { x: 250,   y: 1150, z: 10500, r: 130 },
  { x: 1750,  y: 940,  z: 12600, r: 125 },
  { x: -450,  y: 760,  z: 14800, r: 120 },
  { x: 350,   y: 640,  z: 17000, r: 115 },
];

// Home strip on the last island: threshold, heading (radians, 0 = +Z north).
export const RUNWAY = { x: 0, z: 20500, len: 2400, wid: 190, heading: 0, elev: 318 };

export const CLOUDS = (() => {
  const rnd = mulberry(777);
  return Array.from({ length: 90 }, () => ({
    x: (rnd() - 0.5) * 24000,
    y: 1250 + rnd() * 900,
    z: rnd() * 26000 - 1500,
    s: 260 + rnd() * 620,
    a: 0.16 + rnd() * 0.3,
  }));
})();

export const TREES = (() => {
  const rnd = mulberry(4242);
  const list = [];
  for (const isl of ISLANDS.slice(0, 22)) {
    for (let i = 0; i < 26; i++) {
      const ang = rnd() * Math.PI * 2, rad = isl.r * (0.25 + rnd() * 0.55);
      const x = isl.x + Math.cos(ang) * rad, z = isl.z + Math.sin(ang) * rad;
      const y = terrainHeight(x, z);
      if (y > 60 && y < isl.h * 0.82) list.push({ x, y, z, s: 26 + rnd() * 30 });
    }
  }
  return list;
})();

export function headingName(rad) {
  const deg = ((rad * 180 / Math.PI) % 360 + 360) % 360;
  const names = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return names[Math.round(deg / 45) % 8];
}

export function headingDeg(rad) {
  return Math.round(((rad * 180 / Math.PI) % 360 + 360) % 360);
}

export function dist2d(ax, az, bx, bz) {
  return Math.hypot(ax - bx, az - bz);
}
