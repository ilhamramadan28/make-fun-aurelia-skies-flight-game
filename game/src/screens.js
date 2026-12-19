// Aurelia Skies — title, help and debrief screens drawn over the live scene.
import { RINGS } from './world.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function panel(ctx, w, h, pw, ph) {
  const x = (w - pw) / 2, y = (h - ph) / 2;
  ctx.fillStyle = 'rgba(7,18,34,0.78)';
  ctx.beginPath(); ctx.roundRect(x, y, pw, ph, 22); ctx.fill();
  ctx.strokeStyle = 'rgba(255,210,62,0.65)'; ctx.lineWidth = 2.5; ctx.stroke();
  return { x, y };
}

export function drawTitle(ctx, w, h, t) {
  const u = Math.min(w, h) / 900;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(5,14,28,0.34)';
  ctx.fillRect(0, 0, w, h);
  ctx.font = `900 ${86 * u}px Georgia, 'Times New Roman', serif`;
  ctx.fillStyle = '#fff3cf';
  ctx.shadowColor = 'rgba(255,150,60,0.8)'; ctx.shadowBlur = 34 * u;
  ctx.fillText('AURELIA SKIES', w / 2, h * 0.24);
  ctx.shadowBlur = 0;
  ctx.font = `italic 600 ${30 * u}px Georgia, serif`;
  ctx.fillStyle = '#ffd9a0';
  ctx.fillText('Ring Runner of the Dawn Archipelago', w / 2, h * 0.24 + 52 * u);
  ctx.font = `600 ${22 * u}px system-ui, sans-serif`;
  ctx.fillStyle = '#eaf6ff';
  ctx.fillText('Thread eight golden rings over the islands, then land on the lit strip.', w / 2, h * 0.24 + 104 * u);
  const pulse = 0.72 + Math.sin(t * 3.2) * 0.28;
  ctx.globalAlpha = pulse;
  ctx.font = `900 ${34 * u}px system-ui, sans-serif`;
  ctx.fillStyle = '#ffd23e';
  ctx.fillText('▶  CLICK OR PRESS ENTER TO FLY', w / 2, h * 0.82);
  ctx.globalAlpha = 1;
  ctx.font = `600 ${20 * u}px system-ui, sans-serif`;
  ctx.fillStyle = 'rgba(234,246,255,0.92)';
  ctx.fillText('← → bank · ↑ ↓ pitch · W / S throttle · mouse steers · Shift boost · P pause · R restart', w / 2, h * 0.82 + 42 * u);
  ctx.fillText('Fast rings pay more. A silk landing pays most of all.', w / 2, h * 0.82 + 74 * u);
}

export function drawPause(ctx, w, h) {
  const u = Math.min(w, h) / 900;
  const { y } = panel(ctx, w, h, 620 * u, 430 * u);
  ctx.textAlign = 'center';
  ctx.font = `900 ${44 * u}px Georgia, serif`;
  ctx.fillStyle = '#fff3cf';
  ctx.fillText('Paused over Aurelia', w / 2, y + 78 * u);
  ctx.font = `600 ${22 * u}px system-ui, sans-serif`;
  ctx.fillStyle = '#eaf6ff';
  const lines = [
    '← → or A / D — bank the aeroplane',
    '↑ ↓ or mouse — pitch (watch the stall!)',
    'W / S — throttle · Shift — boost',
    'Follow the golden arrow to each ring.',
    'After ring 8, land gently on the runway:',
    'slow, level, centred — sink under 26.',
    '',
    'P resume · R restart',
  ];
  lines.forEach((line, i) => ctx.fillText(line, w / 2, y + 138 * u + i * 36 * u));
}

export function drawDebrief(ctx, w, h, f) {
  const u = Math.min(w, h) / 900;
  const landed = f.state === 'landed';
  const { y } = panel(ctx, w, h, 700 * u, 480 * u);
  ctx.textAlign = 'center';
  ctx.font = `900 ${52 * u}px Georgia, serif`;
  ctx.fillStyle = landed ? '#8dffb0' : '#ff9a8a';
  ctx.fillText(landed ? '✈  Home at dawn' : '✈  Flight ended', w / 2, y + 86 * u);
  ctx.font = `italic 600 ${24 * u}px Georgia, serif`;
  ctx.fillStyle = '#ffe9c4';
  ctx.fillText(f.landedGrade, w / 2, y + 134 * u);
  ctx.font = `700 ${25 * u}px system-ui, sans-serif`;
  ctx.fillStyle = '#eaf6ff';
  const mm = String(Math.floor(f.time / 60)), ss = String(Math.floor(f.time % 60)).padStart(2, '0');
  const rows = [
    `Rings threaded   ${f.ringsHit} / ${RINGS.length}`,
    `Flight time        ${mm}:${ss}`,
    `Final score        ${f.score.toLocaleString('en-US')}`,
  ];
  rows.forEach((row, i) => ctx.fillText(row, w / 2, y + 206 * u + i * 44 * u));
  // Star rating.
  const stars = landed ? clamp(Math.round(f.score / 4200), 1, 5) : clamp(f.ringsHit >> 2, 0, 2);
  ctx.font = `${46 * u}px system-ui, sans-serif`;
  ctx.fillStyle = '#ffd23e';
  ctx.fillText('★'.repeat(stars) + '☆'.repeat(5 - stars), w / 2, y + 382 * u);
  ctx.font = `800 ${24 * u}px system-ui, sans-serif`;
  ctx.fillStyle = '#ffd9a0';
  ctx.fillText('Press R or click to fly again', w / 2, y + 436 * u);
}
