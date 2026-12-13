// Bannerfall — all sound is synthesised with WebAudio; no audio files.
// A soft lute-like arpeggio loop under short combat effects.

let ctx = null;
let master = null;
let muted = false;
let musicTimer = null;
let step = 0;

// A minor pentatonic wander, two bars, played as plucked triangles.
const MELODY = [220, 0, 261.63, 329.63, 0, 392, 329.63, 0, 196, 0, 246.94, 293.66, 0, 329.63, 0, 0,
  174.61, 0, 220, 261.63, 0, 329.63, 261.63, 0, 164.81, 0, 196, 246.94, 220, 0, 0, 0];
const BASS = [110, 0, 0, 0, 0, 0, 0, 0, 98, 0, 0, 0, 0, 0, 0, 0,
  87.31, 0, 0, 0, 0, 0, 0, 0, 82.41, 0, 0, 0, 0, 0, 0, 0];

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
  } catch { ctx = null; }
}

export function setMuted(value) {
  muted = value;
  if (master) master.gain.value = muted ? 0 : 0.5;
}
export function isMuted() { return muted; }

function tone(freq, dur, type = 'triangle', vol = 0.2, slideTo = null, delay = 0) {
  if (!ctx || muted || !freq) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(master);
  osc.start(t0); osc.stop(t0 + dur + 0.02);
}

function noise(dur, vol = 0.15, freq = 1200, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buffer;
  const filter = ctx.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = freq;
  const gain = ctx.createGain(); gain.gain.value = vol;
  src.connect(filter).connect(gain).connect(master);
  src.start(t0);
}

export function startMusic() {
  ensureAudio();
  if (!ctx || musicTimer) return;
  const tick = () => {
    if (!muted) {
      tone(MELODY[step % MELODY.length], 0.5, 'triangle', 0.07);
      tone(BASS[step % BASS.length], 1.4, 'sine', 0.10);
    }
    step++;
  };
  tick();
  musicTimer = setInterval(tick, 340);
}

export const sfx = {
  select: () => tone(660, 0.08, 'sine', 0.08),
  move: () => { noise(0.12, 0.05, 500); tone(180, 0.12, 'sine', 0.05, 140); },
  sword: () => { noise(0.16, 0.22, 2600); tone(880, 0.14, 'sawtooth', 0.05, 220); },
  bow: () => { noise(0.1, 0.12, 3400); tone(1200, 0.18, 'sine', 0.06, 500); },
  magic: () => { tone(520, 0.35, 'sawtooth', 0.07, 1240); noise(0.3, 0.1, 900); },
  heal: () => { tone(523.25, 0.4, 'sine', 0.1); tone(659.25, 0.4, 'sine', 0.1, null, 0.12); tone(783.99, 0.55, 'sine', 0.1, null, 0.24); },
  hurt: () => tone(160, 0.18, 'square', 0.09, 90),
  crit: () => { noise(0.22, 0.28, 1800); tone(1046, 0.25, 'square', 0.08, 392); },
  miss: () => noise(0.14, 0.08, 3000),
  death: () => tone(330, 0.7, 'triangle', 0.14, 55),
  turn: () => tone(440, 0.12, 'sine', 0.07),
  victory: () => [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.6, 'triangle', 0.14, null, i * 0.16)),
  defeat: () => [392, 329.63, 261.63, 196].forEach((f, i) => tone(f, 0.7, 'triangle', 0.14, null, i * 0.2)),
};
