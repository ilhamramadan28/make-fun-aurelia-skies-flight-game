// Aurelia Skies — renderer: a hand-rolled perspective projector over a
// dawn archipelago. Chase view, lit instruments, golden rings, one runway.
import { terrainHeight, RINGS, RUNWAY, CLOUDS, TREES, headingDeg, headingName } from './world.js';
import { targetBearing } from './flight.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, t) => a + (b - a) * t;

function mix(c1, c2, t) {
  return `rgb(${Math.round(lerp(c1[0], c2[0], t))},${Math.round(lerp(c1[1], c2[1], t))},${Math.round(lerp(c1[2], c2[2], t))})`;
}

// Camera basis from the aeroplane's heading/pitch/roll (roll mostly visual).
export function makeCamera(f, w, h) {
  const cp = Math.cos(f.pitch * 0.55), sp = Math.sin(f.pitch * 0.55);
  const fwd = { x: Math.sin(f.heading) * cp, y: sp, z: Math.cos(f.heading) * cp };
  const right = { x: Math.cos(f.heading), y: 0, z: -Math.sin(f.heading) };
  const up = {
    x: -Math.sin(f.heading) * sp, y: cp, z: -Math.cos(f.heading) * sp,
  };
  const cam = {
    x: f.x - fwd.x * 300, y: f.y - fwd.y * 300 + 96, z: f.z - fwd.z * 300,
  };
  const focal = h * 1.05;
  return {
    cam, fwd, right, up,
    project(p) {
      const dx = p.x - cam.x, dy = p.y - cam.y, dz = p.z - cam.z;
      const cz = dx * fwd.x + dy * fwd.y + dz * fwd.z;
      if (cz < 8) return null;
      const cx = dx * right.x + dy * right.y + dz * right.z;
      const cy = dx * up.x + dy * up.y + dz * up.z;
      return { x: w / 2 + (cx / cz) * focal, y: h * 0.52 - (cy / cz) * focal, z: cz, s: focal / cz };
    },
  };
}

function poly(ctx, pts, fill) {
  if (pts.some((p) => !p)) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function drawSky(ctx, w, h, f, t) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#1d3a6e');
  g.addColorStop(0.34, '#4a6fa5');
  g.addColorStop(0.52, '#e8906f');
  g.addColorStop(0.60, '#f7c873');
  g.addColorStop(0.63, '#2e6f8e');
  g.addColorStop(1, '#123a5c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  // Sun low over the course, with a warm halo.
  const sunX = w * (0.5 - Math.sin(f.heading) * 0.35), sunY = h * 0.55 - f.pitch * h * 0.5;
  const halo = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, h * 0.42);
  halo.addColorStop(0, 'rgba(255,236,180,0.95)');
  halo.addColorStop(0.12, 'rgba(255,190,110,0.55)');
  halo.addColorStop(1, 'rgba(255,160,90,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, w, h);
  ctx.beginPath(); ctx.arc(sunX, sunY, h * 0.045, 0, Math.PI * 2);
  ctx.fillStyle = '#fff3cf'; ctx.fill();
  // Stars fading in the upper sky.
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  for (let i = 0; i < 70; i++) {
    const sx = ((i * 137.5) % w), sy = ((i * 89.3) % (h * 0.3));
    ctx.globalAlpha = 0.25 + 0.55 * Math.abs(Math.sin(t * 0.7 + i));
    ctx.fillRect(sx, sy, 1.6, 1.6);
  }
  ctx.globalAlpha = 1;
}

function terrainColour(hgt, slope, dist) {
  const fog = clamp(dist / 15000, 0, 0.72);
  let c;
  if (hgt < 6) c = [46, 116, 140];                    // shallows
  else if (hgt < 42) c = [232, 205, 150];            // sand
  else if (hgt < 240) c = [74, 148, 84];             // meadow
  else if (hgt < 460) c = [52, 112, 72];             // forest
  else if (hgt < 640) c = [116, 104, 92];            // rock
  else c = [238, 240, 244];                          // snowcap
  const shade = clamp(1 - slope * 0.55, 0.55, 1.08);
  c = c.map((v) => clamp(v * shade, 0, 255));
  return mix(c, [247, 178, 120], fog * 0.75);
}

function drawTerrain(ctx, cam, f) {
  const step = 420, range = 9200;
  const gx = Math.round(f.x / step) * step, gz = Math.round(f.z / step) * step;
  const quads = [];
  for (let x = gx - range; x < gx + range; x += step) {
    for (let z = gz - range; z < gz + range; z += step) {
      const corners = [
        [x, z], [x + step, z], [x + step, z + step], [x, z + step],
      ].map(([px, pz]) => ({ x: px, y: Math.max(0, terrainHeight(px, pz)), z: pz }));
      const midH = corners.reduce((s, c) => s + c.y, 0) / 4;
      const dist = Math.hypot(x + step / 2 - f.x, z + step / 2 - f.z);
      if (dist > range) continue;
      const slope = Math.abs(corners[0].y - corners[2].y) / step;
      quads.push({ corners, midH, slope, dist });
    }
  }
  quads.sort((a, b) => b.dist - a.dist);
  for (const q of quads) {
    const pts = q.corners.map((c) => cam.project(c));
    if (pts.some((p) => !p)) continue;
    poly(ctx, pts, terrainColour(q.midH, q.slope, q.dist));
  }
}

function drawRunway(ctx, cam, t) {
  const { x, z, len, wid, elev } = RUNWAY;
  const c = [
    { x: x - wid / 2, y: elev, z: z - len / 2 }, { x: x + wid / 2, y: elev, z: z - len / 2 },
    { x: x + wid / 2, y: elev, z: z + len / 2 }, { x: x - wid / 2, y: elev, z: z + len / 2 },
  ].map((p) => cam.project(p));
  poly(ctx, c, '#33383f');
  // Centreline dashes + threshold bars.
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  for (let i = 0; i < 12; i++) {
    const z0 = z - len / 2 + 140 + i * 185;
    const a = cam.project({ x, y: elev + 2, z: z0 });
    const b = cam.project({ x, y: elev + 2, z: z0 + 95 });
    if (a && b) {
      ctx.lineWidth = Math.max(1, a.s * 7);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
  }
  // Edge lights, pulsing amber; green threshold, red far end.
  for (let i = 0; i <= 14; i++) {
    const lz = z - len / 2 + (len / 14) * i;
    for (const side of [-1, 1]) {
      const p = cam.project({ x: x + side * (wid / 2 + 26), y: elev + 10, z: lz });
      if (!p) continue;
      const r = clamp(p.s * 9, 1.2, 7);
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fillStyle = i === 0 ? '#3dff7a' : i === 14 ? '#ff5040'
        : (Math.sin(t * 4 - i) > 0 ? '#ffd24a' : '#a87c1e');
      ctx.fill();
    }
  }
  // PAPI glide lights beside the threshold.
  for (let i = 0; i < 4; i++) {
    const p = cam.project({ x: x - wid / 2 - 90, y: elev + 12, z: z - len / 2 + 260 + i * 46 });
    if (!p) continue;
    ctx.beginPath(); ctx.arc(p.x, p.y, clamp(p.s * 10, 1.5, 8), 0, Math.PI * 2);
    ctx.fillStyle = i < 2 ? '#ffffff' : '#ff4030'; ctx.fill();
  }
}

function drawRings(ctx, cam, f, t) {
  RINGS.forEach((ring, i) => {
    if (i < f.ring) return;
    const active = i === f.ring;
    const pts = [];
    for (let a = 0; a <= 40; a++) {
      const th = (a / 40) * Math.PI * 2;
      pts.push(cam.project({
        x: ring.x + Math.cos(th) * ring.r,
        y: ring.y + Math.sin(th) * ring.r,
        z: ring.z,
      }));
    }
    if (pts.some((p) => !p)) return;
    const pulse = active ? 1 + Math.sin(t * 4) * 0.06 : 1;
    ctx.beginPath();
    pts.forEach((p, j) => (j ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.closePath();
    ctx.strokeStyle = active ? 'rgba(255,205,60,0.35)' : 'rgba(255,205,60,0.12)';
    ctx.lineWidth = clamp(pts[0].s * 46 * pulse, 2, 30);
    ctx.stroke();
    ctx.strokeStyle = active ? '#ffd23e' : 'rgba(255,210,62,0.45)';
    ctx.lineWidth = clamp(pts[0].s * 15 * pulse, 1.5, 11);
    ctx.stroke();
    // Orbiting sparkles on the active ring.
    if (active) {
      for (let s = 0; s < 10; s++) {
        const th = t * 1.7 + (s / 10) * Math.PI * 2;
        const p = cam.project({
          x: ring.x + Math.cos(th) * ring.r * 1.07,
          y: ring.y + Math.sin(th) * ring.r * 1.07, z: ring.z,
        });
        if (!p) continue;
        ctx.beginPath(); ctx.arc(p.x, p.y, clamp(p.s * 8, 1, 5), 0, Math.PI * 2);
        ctx.fillStyle = '#fff2b0'; ctx.fill();
      }
      const label = cam.project({ x: ring.x, y: ring.y + ring.r + 90, z: ring.z });
      if (label) {
        ctx.font = `700 ${clamp(label.s * 64, 11, 30)}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillStyle = '#ffe98a';
        ctx.fillText(`RING ${i + 1}`, label.x, label.y);
      }
    }
  });
}

function drawTreesClouds(ctx, cam, f, t) {
  for (const tree of TREES) {
    const d = Math.hypot(tree.x - f.x, tree.z - f.z);
    if (d > 5200) continue;
    const base = cam.project(tree);
    const top = cam.project({ x: tree.x, y: tree.y + tree.s * 2.1, z: tree.z });
    if (!base || !top) continue;
    const wdt = clamp(base.s * tree.s * 0.9, 1, 26);
    ctx.beginPath();
    ctx.moveTo(base.x - wdt, base.y); ctx.lineTo(top.x, top.y); ctx.lineTo(base.x + wdt, base.y);
    ctx.closePath();
    ctx.fillStyle = 'rgba(28,84,48,0.92)'; ctx.fill();
  }
  const sorted = [...CLOUDS].sort((a, b) =>
    Math.hypot(b.x - f.x, b.z - f.z) - Math.hypot(a.x - f.x, a.z - f.z));
  for (const cloud of sorted) {
    const p = cam.project(cloud);
    if (!p || p.z > 22000) continue;
    const rx = clamp(p.s * cloud.s, 6, 240), ry = rx * 0.24;
    ctx.fillStyle = `rgba(255,224,196,${cloud.a})`;
    for (const [ox, oy, k] of [[0, 0, 1], [-0.55, 0.12, 0.66], [0.55, 0.1, 0.72], [0.1, -0.22, 0.6]]) {
      ctx.beginPath();
      ctx.ellipse(p.x + ox * rx, p.y + oy * ry * 2, rx * k, ry * k, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawTrail(ctx, cam, f) {
  if (f.trail.length < 3) return;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    let started = false;
    f.trail.forEach((p, i) => {
      const q = cam.project({
        x: p.x + Math.cos(f.heading) * side * 46,
        y: p.y - 4, z: p.z - Math.sin(f.heading) * side * 46,
      });
      if (!q) return;
      if (!started) { ctx.moveTo(q.x, q.y); started = true; } else ctx.lineTo(q.x, q.y);
      void i;
    });
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
}

// The hero aeroplane, drawn as a detailed vector chase sprite.
export function drawPlane(ctx, cx, cy, scale, roll, pitch, t, throttle) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(roll * 0.82);
  ctx.scale(scale, scale * (1 - Math.abs(pitch) * 0.18));
  // Wings (swept, dawn-orange tips).
  const wing = (side) => {
    ctx.beginPath();
    ctx.moveTo(side * 14, -6);
    ctx.lineTo(side * 168, 26);
    ctx.lineTo(side * 176, 44);
    ctx.lineTo(side * 20, 30);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, 0, side * 176, 0);
    g.addColorStop(0, '#e8eef4'); g.addColorStop(0.72, '#c3d2de'); g.addColorStop(1, '#ff7a3c');
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = 'rgba(30,50,70,0.45)'; ctx.lineWidth = 2; ctx.stroke();
  };
  wing(-1); wing(1);
  // Tailplane + fin.
  ctx.beginPath();
  ctx.moveTo(-58, 74); ctx.lineTo(58, 74); ctx.lineTo(44, 92); ctx.lineTo(-44, 92);
  ctx.closePath(); ctx.fillStyle = '#d7e2ec'; ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-7, 58); ctx.lineTo(0, 8); ctx.lineTo(9, 58); ctx.lineTo(9, 92); ctx.lineTo(-7, 92);
  ctx.closePath(); ctx.fillStyle = '#ff7a3c'; ctx.fill();
  ctx.beginPath(); ctx.arc(1, 34, 7, 0, Math.PI * 2);
  ctx.fillStyle = '#fff3cf'; ctx.fill();
  // Fuselage.
  const body = ctx.createLinearGradient(-26, 0, 26, 0);
  body.addColorStop(0, '#9fb4c6'); body.addColorStop(0.5, '#f4f8fb'); body.addColorStop(1, '#8ba3b8');
  ctx.beginPath();
  ctx.moveTo(0, -96);
  ctx.bezierCurveTo(24, -70, 27, -18, 20, 44);
  ctx.bezierCurveTo(16, 78, 8, 96, 0, 98);
  ctx.bezierCurveTo(-8, 96, -16, 78, -20, 44);
  ctx.bezierCurveTo(-27, -18, -24, -70, 0, -96);
  ctx.closePath(); ctx.fillStyle = body; ctx.fill();
  ctx.strokeStyle = 'rgba(30,50,70,0.4)'; ctx.lineWidth = 2; ctx.stroke();
  // Racing stripe.
  ctx.beginPath();
  ctx.moveTo(-19, 6); ctx.quadraticCurveTo(0, 20, 19, 6);
  ctx.lineTo(18, 26); ctx.quadraticCurveTo(0, 40, -18, 26);
  ctx.closePath(); ctx.fillStyle = '#ff7a3c'; ctx.fill();
  // Canopy glass with dawn reflection.
  const glass = ctx.createLinearGradient(0, -78, 0, -18);
  glass.addColorStop(0, '#bfe6ff'); glass.addColorStop(0.55, '#2e6f9e'); glass.addColorStop(1, '#173d5c');
  ctx.beginPath();
  ctx.moveTo(0, -80);
  ctx.bezierCurveTo(15, -64, 16, -34, 9, -16);
  ctx.quadraticCurveTo(0, -9, -9, -16);
  ctx.bezierCurveTo(-16, -34, -15, -64, 0, -80);
  ctx.closePath(); ctx.fillStyle = glass; ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-7, -68); ctx.quadraticCurveTo(-2, -50, -5, -28);
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 3.4; ctx.stroke();
  // Propeller disc + spinner (blur grows with throttle).
  ctx.beginPath();
  ctx.ellipse(0, -98, 46, 9, 0, 0, Math.PI * 2);
  ctx.fillStyle = `rgba(40,48,58,${0.1 + throttle * 0.14})`; ctx.fill();
  ctx.save();
  ctx.translate(0, -98); ctx.scale(1, 0.22); ctx.rotate(t * (14 + throttle * 30));
  ctx.fillStyle = 'rgba(30,38,48,0.5)';
  ctx.fillRect(-46, -3, 92, 6);
  ctx.restore();
  ctx.beginPath(); ctx.arc(0, -98, 8, 0, Math.PI * 2);
  ctx.fillStyle = '#ff7a3c'; ctx.fill();
  // Nav lights: red port, green starboard, white tail strobe.
  const blink = Math.sin(t * 6) > 0.55;
  ctx.beginPath(); ctx.arc(-174, 38, 6, 0, Math.PI * 2); ctx.fillStyle = '#ff3b30'; ctx.fill();
  ctx.beginPath(); ctx.arc(174, 38, 6, 0, Math.PI * 2); ctx.fillStyle = '#2ee66b'; ctx.fill();
  if (blink) { ctx.beginPath(); ctx.arc(0, 96, 6, 0, Math.PI * 2); ctx.fillStyle = '#ffffff'; ctx.fill(); }
  ctx.restore();
}

function gauge(ctx, x, y, r, label, value, frac, colour) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(10,22,38,0.82)'; ctx.fill();
  ctx.strokeStyle = 'rgba(160,210,255,0.5)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, r - 7, Math.PI * 0.75, Math.PI * (0.75 + 1.5 * clamp(frac, 0, 1)));
  ctx.strokeStyle = colour; ctx.lineWidth = 5; ctx.stroke();
  ctx.fillStyle = '#eaf6ff'; ctx.textAlign = 'center';
  ctx.font = `800 ${r * 0.52}px system-ui, sans-serif`;
  ctx.fillText(value, x, y + r * 0.12);
  ctx.font = `700 ${r * 0.3}px system-ui, sans-serif`;
  ctx.fillStyle = '#9fd0ff';
  ctx.fillText(label, x, y + r * 0.52);
}

function drawHud(ctx, w, h, f, t) {
  const u = Math.min(w, h) / 900;
  // Compass tape across the top.
  ctx.fillStyle = 'rgba(8,20,36,0.55)';
  ctx.fillRect(w / 2 - 260 * u, 14 * u, 520 * u, 44 * u);
  ctx.textAlign = 'center';
  const deg = headingDeg(f.heading);
  for (let d = -60; d <= 60; d += 15) {
    const val = ((deg + d) % 360 + 360) % 360;
    const x = w / 2 + d * 4.2 * u;
    ctx.fillStyle = val % 90 === 0 ? '#ffd23e' : '#cfe8ff';
    ctx.font = `700 ${17 * u}px system-ui, sans-serif`;
    ctx.fillText(val % 45 === 0 ? headingName(val * Math.PI / 180) : String(val), x, 42 * u);
  }
  ctx.fillStyle = '#ff7a3c';
  ctx.beginPath();
  ctx.moveTo(w / 2 - 8 * u, 60 * u); ctx.lineTo(w / 2 + 8 * u, 60 * u); ctx.lineTo(w / 2, 72 * u);
  ctx.closePath(); ctx.fill();

  // Score block, top-left.
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(8,20,36,0.55)';
  ctx.fillRect(16 * u, 14 * u, 250 * u, 96 * u);
  ctx.fillStyle = '#ffe98a';
  ctx.font = `800 ${26 * u}px system-ui, sans-serif`;
  ctx.fillText(`SCORE ${f.score.toLocaleString('en-US')}`, 30 * u, 50 * u);
  ctx.fillStyle = '#eaf6ff';
  ctx.font = `700 ${19 * u}px system-ui, sans-serif`;
  const mm = String(Math.floor(f.time / 60)), ss = String(Math.floor(f.time % 60)).padStart(2, '0');
  ctx.fillText(`Rings ${f.ringsHit}/${RINGS.length}   ·   ${mm}:${ss}`, 30 * u, 82 * u);

  // Minimap, top-right: islands, rings, runway, you.
  const mw = 210 * u, mx = w - mw - 16 * u, my = 14 * u;
  ctx.fillStyle = 'rgba(10,42,66,0.72)';
  ctx.fillRect(mx, my, mw, mw * 1.25);
  ctx.strokeStyle = 'rgba(160,210,255,0.5)'; ctx.strokeRect(mx, my, mw, mw * 1.25);
  const mapX = (x) => mx + ((x + 5200) / 10400) * mw;
  const mapY = (z) => my + mw * 1.25 - ((z + 1400) / 23800) * mw * 1.25;
  ctx.fillStyle = 'rgba(96,180,110,0.8)';
  for (const ring of RINGS) void ring;
  RINGS.forEach((ring, i) => {
    ctx.beginPath(); ctx.arc(mapX(ring.x), mapY(ring.z), i === f.ring ? 7 * u : 4.5 * u, 0, Math.PI * 2);
    ctx.strokeStyle = i < f.ring ? 'rgba(120,255,160,0.7)' : '#ffd23e';
    ctx.lineWidth = 2.4 * u; ctx.stroke();
  });
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(mapX(RUNWAY.x) - 3 * u, mapY(RUNWAY.z) - 12 * u, 6 * u, 24 * u);
  ctx.save();
  ctx.translate(mapX(f.x), mapY(f.z));
  ctx.rotate(f.heading);
  ctx.beginPath();
  ctx.moveTo(0, -11 * u); ctx.lineTo(7 * u, 8 * u); ctx.lineTo(-7 * u, 8 * u);
  ctx.closePath(); ctx.fillStyle = '#ff7a3c'; ctx.fill();
  ctx.restore();

  // Target guidance arrow + range, under the compass.
  const guide = targetBearing(f);
  ctx.save();
  ctx.translate(w / 2, 112 * u);
  ctx.rotate(guide.diff);
  ctx.beginPath();
  ctx.moveTo(0, -17 * u); ctx.lineTo(11 * u, 12 * u); ctx.lineTo(-11 * u, 12 * u);
  ctx.closePath(); ctx.fillStyle = '#ffd23e'; ctx.fill();
  ctx.restore();
  ctx.textAlign = 'center';
  ctx.font = `800 ${19 * u}px system-ui, sans-serif`;
  ctx.fillStyle = '#ffe98a';
  ctx.fillText(`${guide.label} · ${(guide.dist / 1000).toFixed(1)} km${guide.dy > 60 ? ' · climb' : guide.dy < -60 ? ' · descend' : ''}`, w / 2, 152 * u);

  // Lit instrument cluster, bottom centre.
  const gy = h - 84 * u, gr = 62 * u;
  gauge(ctx, w / 2 - 150 * u, gy, gr, 'KNOTS', String(Math.round(f.speed)), f.speed / 215, '#57c8ff');
  gauge(ctx, w / 2 + 150 * u, gy, gr, 'ALT FT', String(Math.round(f.y * 3.28)), f.y / 3200, '#ffd23e');
  // Artificial horizon.
  ctx.save();
  ctx.beginPath(); ctx.arc(w / 2, gy, gr, 0, Math.PI * 2); ctx.clip();
  ctx.translate(w / 2, gy); ctx.rotate(-f.roll);
  ctx.fillStyle = '#3f7fbf'; ctx.fillRect(-gr, -gr + f.pitch * gr * 1.4, gr * 2, gr * 2);
  ctx.fillStyle = '#8a5a34'; ctx.fillRect(-gr, f.pitch * gr * 1.4, gr * 2, gr * 2);
  ctx.fillStyle = '#ffffff'; ctx.fillRect(-gr, f.pitch * gr * 1.4 - 1.5, gr * 2, 3);
  ctx.restore();
  ctx.beginPath(); ctx.arc(w / 2, gy, gr, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(160,210,255,0.6)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 4 * u;
  ctx.beginPath();
  ctx.moveTo(w / 2 - 34 * u, gy); ctx.lineTo(w / 2 - 10 * u, gy);
  ctx.lineTo(w / 2, gy + 8 * u); ctx.lineTo(w / 2 + 10 * u, gy); ctx.lineTo(w / 2 + 34 * u, gy);
  ctx.stroke();
  // Throttle bar.
  ctx.fillStyle = 'rgba(8,20,36,0.65)';
  ctx.fillRect(w / 2 - 240 * u, h - 26 * u, 480 * u, 12 * u);
  ctx.fillStyle = f.throttle > 0.85 ? '#ff7a3c' : '#57c8ff';
  ctx.fillRect(w / 2 - 240 * u, h - 26 * u, 480 * u * f.throttle, 12 * u);
  ctx.fillStyle = '#cfe8ff'; ctx.font = `700 ${14 * u}px system-ui, sans-serif`;
  ctx.fillText('THROTTLE  W / S', w / 2, h - 32 * u);

  // Warnings + centre message.
  if (f.stall && f.state === 'flying' && Math.sin(t * 8) > -0.2) {
    ctx.font = `900 ${40 * u}px system-ui, sans-serif`;
    ctx.fillStyle = '#ff5040';
    ctx.fillText('⚠ STALL — nose down, add power', w / 2, h * 0.3);
  } else if (f.gearWarn && f.state === 'flying') {
    ctx.font = `900 ${32 * u}px system-ui, sans-serif`;
    ctx.fillStyle = '#ffd23e';
    ctx.fillText('SINK RATE', w / 2, h * 0.3);
  }
  if (f.messageT > 0) {
    ctx.globalAlpha = clamp(f.messageT, 0, 1);
    ctx.font = `800 ${30 * u}px system-ui, sans-serif`;
    ctx.fillStyle = '#fff3cf';
    ctx.fillText(f.message, w / 2, h * 0.22);
    ctx.globalAlpha = 1;
  }
  if (f.ringFlash > 0) {
    ctx.fillStyle = `rgba(255,210,62,${f.ringFlash * 0.16})`;
    ctx.fillRect(0, 0, w, h);
  }
}

export function render(ctx, w, h, f, t) {
  drawSky(ctx, w, h, f, t);
  const cam = makeCamera(f, w, h);
  drawTerrain(ctx, cam, f);
  drawRunway(ctx, cam, t);
  drawTreesClouds(ctx, cam, f, t);
  drawRings(ctx, cam, f, t);
  drawTrail(ctx, cam, f);
  const planeScale = Math.min(w, h) / 980;
  drawPlane(ctx, w / 2, h * 0.72, planeScale, f.roll, f.pitch, t, f.throttle);
  // Soft vignette for a cockpit feel.
  const v = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.42, w / 2, h / 2, Math.max(w, h) * 0.78);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(4,10,24,0.42)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, w, h);
  if (f.state !== 'title') drawHud(ctx, w, h, f, t);
}
