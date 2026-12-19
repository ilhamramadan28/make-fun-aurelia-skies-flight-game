// Aurelia Skies — synthesised WebAudio: engine, wind, ring chime, landing.
// No audio files, no network. Starts on the first user gesture.
let ctx = null, engineOsc = null, engineGain = null, windGain = null, master = null;

export function startAudio() {
  if (ctx) { ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);

  // Engine: two detuned saws through a low-pass, pitch follows throttle.
  engineOsc = ctx.createOscillator();
  engineOsc.type = 'sawtooth';
  const sub = ctx.createOscillator();
  sub.type = 'square';
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 420;
  engineGain = ctx.createGain();
  engineGain.gain.value = 0.0;
  engineOsc.connect(filter); sub.connect(filter);
  filter.connect(engineGain); engineGain.connect(master);
  engineOsc.start(); sub.start();
  engineOsc._sub = sub; engineOsc._filter = filter;

  // Wind: filtered noise, gain follows airspeed.
  const len = ctx.sampleRate * 2;
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const noise = ctx.createBufferSource();
  noise.buffer = buffer; noise.loop = true;
  const band = ctx.createBiquadFilter();
  band.type = 'bandpass'; band.frequency.value = 700; band.Q.value = 0.6;
  windGain = ctx.createGain();
  windGain.gain.value = 0.0;
  noise.connect(band); band.connect(windGain); windGain.connect(master);
  noise.start();
}

export function updateAudio(f) {
  if (!ctx) return;
  const flying = f.state === 'flying';
  const rpm = 55 + f.throttle * 95 + f.speed * 0.12;
  engineOsc.frequency.setTargetAtTime(rpm, ctx.currentTime, 0.08);
  engineOsc._sub.frequency.setTargetAtTime(rpm / 2, ctx.currentTime, 0.08);
  engineOsc._filter.frequency.setTargetAtTime(320 + f.throttle * 700, ctx.currentTime, 0.1);
  engineGain.gain.setTargetAtTime(flying ? 0.05 + f.throttle * 0.075 : 0.0, ctx.currentTime, 0.12);
  windGain.gain.setTargetAtTime(flying ? Math.min(0.14, f.speed / 1600) : 0.0, ctx.currentTime, 0.15);
}

function tone(freq, at, dur, type = 'sine', gain = 0.16) {
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type; osc.frequency.value = freq;
  g.gain.setValueAtTime(0, ctx.currentTime + at);
  g.gain.linearRampToValueAtTime(gain, ctx.currentTime + at + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + at + dur);
  osc.connect(g); g.connect(master);
  osc.start(ctx.currentTime + at);
  osc.stop(ctx.currentTime + at + dur + 0.05);
}

export function ringChime(n) {
  const base = 523.25 * Math.pow(2, (n - 1) / 12);
  tone(base, 0, 0.5, 'sine', 0.2);
  tone(base * 1.5, 0.09, 0.55, 'sine', 0.16);
  tone(base * 2, 0.18, 0.7, 'triangle', 0.14);
}

export function landingFanfare(good) {
  if (good) [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.14, 0.8, 'triangle', 0.18));
  else [220, 196, 165].forEach((f, i) => tone(f, i * 0.2, 0.7, 'sawtooth', 0.08));
}

export function stallBeep() { tone(880, 0, 0.12, 'square', 0.05); }
