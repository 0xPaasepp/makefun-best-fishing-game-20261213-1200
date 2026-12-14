// All sound is synthesized in the browser: water, casts, splashes,
// the reel's ratchet and a soft pluck when a catch lands. No files.

let ctx = null;
let master = null;

export function unlockAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
  startWater();
}

function noiseBuffer(seconds) {
  const buf = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}

function startWater() {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(3);
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 420;
  const gain = ctx.createGain();
  gain.gain.value = 0.045;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.13;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 0.02;
  lfo.connect(lfoGain).connect(gain.gain);
  src.connect(filter).connect(gain).connect(master);
  src.start();
  lfo.start();
}

function blip(freq, dur, type, vol, slideTo) {
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const t = ctx.currentTime;
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(master);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function splash(vol, cutoff) {
  if (!ctx) return;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(0.5);
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = cutoff;
  filter.Q.value = 0.8;
  const gain = ctx.createGain();
  const t = ctx.currentTime;
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
  src.connect(filter).connect(gain).connect(master);
  src.start(t);
}

export const sfx = {
  cast() { splash(0.05, 2400); blip(700, 0.25, 'sine', 0.03, 1400); },
  plop() { splash(0.16, 700); blip(320, 0.18, 'sine', 0.08, 90); },
  nibble() { blip(980, 0.07, 'triangle', 0.05); },
  bite() { blip(1320, 0.12, 'triangle', 0.12); splash(0.1, 1200); },
  hook() { blip(520, 0.16, 'square', 0.05, 880); splash(0.2, 900); },
  reelTick() { blip(2100, 0.03, 'square', 0.02); },
  strain() { blip(140, 0.2, 'sawtooth', 0.04, 110); },
  snap() { splash(0.22, 1800); blip(900, 0.3, 'sawtooth', 0.07, 120); },
  land() {
    splash(0.25, 800);
    [523, 659, 784].forEach((f, i) =>
      setTimeout(() => blip(f, 0.35, 'triangle', 0.09), i * 90));
  },
  coin() { blip(1560, 0.12, 'triangle', 0.08); blip(2090, 0.2, 'triangle', 0.06); },
  deny() { blip(220, 0.18, 'square', 0.05, 180); },
};
