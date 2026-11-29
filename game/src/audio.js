// Tumbleworks sound: every sound is synthesised with WebAudio, so the game
// ships no audio files and plays fully offline.
export function makeAudio() {
  return { ctx: null, enabled: true };
}

function ensureContext(audio) {
  if (audio.ctx) return audio.ctx;
  const Ctor = window.AudioContext ?? window.webkitAudioContext;
  if (!Ctor) return null;
  audio.ctx = new Ctor();
  return audio.ctx;
}

function blip(audio, frequency, duration, type, volume, slideTo = null) {
  if (!audio.enabled) return;
  const ctx = ensureContext(audio);
  if (!ctx) return;
  if (ctx.state === 'suspended') void ctx.resume();
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(frequency, ctx.currentTime);
  if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + duration);
  gain.gain.setValueAtTime(volume, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + duration);
}

export function playThud(audio, strength) {
  blip(audio, 90 + strength * 2, 0.12, 'sine', Math.min(0.25, 0.05 + strength / 120), 50);
}

export function playPop(audio) {
  blip(audio, 520, 0.08, 'triangle', 0.12, 880);
}

export function playSnap(audio) {
  blip(audio, 240, 0.16, 'sawtooth', 0.14, 70);
}

export function playChime(audio) {
  blip(audio, 660, 0.5, 'sine', 0.18, 990);
  setTimeout(() => blip(audio, 880, 0.5, 'sine', 0.15, 1320), 120);
  setTimeout(() => blip(audio, 1320, 0.6, 'sine', 0.12, 1760), 260);
}

export function playBoom(audio) {
  blip(audio, 140, 0.5, 'sine', 0.3, 35);
  blip(audio, 60, 0.4, 'sawtooth', 0.12, 30);
}
