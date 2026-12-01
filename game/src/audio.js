// ASHFALL — all sound is synthesized with WebAudio: short oscillator blips
// and filtered noise, so the game ships no audio files at all. Nothing plays
// until the player first interacts (browsers block audio before a gesture),
// and M toggles mute.

let ctx = null;
let muted = false;

export function isMuted() {
  return muted;
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

// Create the audio context on the first user gesture; safe to call any time.
export function ensureAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return;
  }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  } catch {
    ctx = null;
  }
}

// One short tone: an oscillator that slides from `fromHz` to `toHz` while
// its gain fades out over `seconds`.
function tone(fromHz, toHz, seconds, type, volume) {
  if (!ctx || muted) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(fromHz, now);
  osc.frequency.exponentialRampToValueAtTime(Math.max(1, toHz), now + seconds);
  gain.gain.setValueAtTime(volume, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
  osc.connect(gain).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + seconds + 0.02);
}

// A burst of filtered noise, for chops, thuds and the fire's crackle.
function noise(seconds, filterHz, volume) {
  if (!ctx || muted) return;
  const now = ctx.currentTime;
  const len = Math.max(1, Math.floor(ctx.sampleRate * seconds));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = filterHz;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(volume, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start(now);
}

// The named sounds the game plays. Each is one or two tiny blips.
export const sfx = {
  chop() { noise(0.08, 900, 0.25); tone(180, 90, 0.08, 'triangle', 0.12); },
  gather() { tone(520, 780, 0.12, 'sine', 0.16); tone(780, 1040, 0.1, 'sine', 0.1); },
  pickup() { tone(660, 990, 0.09, 'sine', 0.14); },
  build() { noise(0.12, 500, 0.3); tone(140, 70, 0.14, 'square', 0.08); },
  eat() { tone(300, 420, 0.1, 'sine', 0.14); tone(420, 560, 0.1, 'sine', 0.1); },
  hurt() { tone(220, 70, 0.25, 'sawtooth', 0.16); },
  swing() { noise(0.07, 2400, 0.12); },
  wolfDie() { tone(300, 60, 0.3, 'sawtooth', 0.12); },
  howl() { tone(620, 940, 0.7, 'sine', 0.07); tone(940, 700, 0.5, 'sine', 0.05); },
  cook() { noise(0.2, 3000, 0.1); tone(440, 660, 0.12, 'sine', 0.1); },
  error() { tone(160, 110, 0.15, 'square', 0.08); },
  win() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, f, 0.35, 'sine', 0.14), i * 140)); },
  dawn() { tone(392, 523, 0.4, 'sine', 0.08); tone(523, 659, 0.4, 'sine', 0.06); },
};
