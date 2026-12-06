// THE LAST LIGHT OF TANJUNG SENJA — synthesized sound only.
// WebAudio oscillators and filtered noise; no audio files, no network.
// The wave-noise buffer comes from the seeded generator, so the sound is
// the same on every run. Everything is guarded: with no audio device the
// game simply plays silent.
import { mulberry32 } from './logic.js';

export function createAudio(seed = 1) {
  return { ctx: null, muted: false, seed, noise: null, waves: null, started: false };
}

function buildNoise(audio) {
  const len = audio.ctx.sampleRate * 2;
  const buf = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
  const data = buf.getChannelData(0);
  const rand = mulberry32(audio.seed);
  for (let i = 0; i < len; i++) data[i] = rand() * 2 - 1;
  audio.noise = buf;
}

// Lazily create the context (only after a user gesture) and the noise buffer.
export function ensureAudio(audio) {
  if (audio.ctx) {
    if (audio.ctx.state === 'suspended') audio.ctx.resume();
    return true;
  }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    audio.ctx = new AC();
    buildNoise(audio);
    return true;
  } catch (err) {
    return false;
  }
}

function tone(audio, freq, dur, type, vol, when, slideTo) {
  if (!audio.ctx || audio.muted) return;
  try {
    const t0 = audio.ctx.currentTime + (when || 0);
    const osc = audio.ctx.createOscillator();
    const gain = audio.ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol || 0.12, t0 + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(audio.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  } catch (err) {
    // Sound is garnish: never let it break the game.
  }
}

function noiseBurst(audio, dur, vol, filterFreq) {
  if (!audio.ctx || audio.muted || !audio.noise) return;
  try {
    const t0 = audio.ctx.currentTime;
    const src = audio.ctx.createBufferSource();
    src.buffer = audio.noise;
    const filter = audio.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq || 1200;
    const gain = audio.ctx.createGain();
    gain.gain.setValueAtTime(vol || 0.15, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(audio.ctx.destination);
    src.start(t0);
    src.stop(t0 + dur + 0.05);
  } catch (err) {
    // Sound is garnish: never let it break the game.
  }
}

// Looped waves for the cliff: filtered noise, swelled slowly.
export function startWaves(audio) {
  if (!audio.ctx || audio.muted || audio.waves) return;
  try {
    const src = audio.ctx.createBufferSource();
    src.buffer = audio.noise;
    src.loop = true;
    const filter = audio.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    const gain = audio.ctx.createGain();
    gain.gain.value = 0.035;
    const lfo = audio.ctx.createOscillator();
    lfo.frequency.value = 0.12;
    const lfoGain = audio.ctx.createGain();
    lfoGain.gain.value = 0.02;
    lfo.connect(lfoGain);
    lfoGain.connect(gain.gain);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(audio.ctx.destination);
    src.start();
    lfo.start();
    audio.waves = { src, lfo };
  } catch (err) {
    // Sound is garnish: never let it break the game.
  }
}

export function stopWaves(audio) {
  if (!audio.waves) return;
  try {
    audio.waves.src.stop();
    audio.waves.lfo.stop();
  } catch (err) {
    // Already stopped.
  }
  audio.waves = null;
}

export function setMuted(audio, muted) {
  audio.muted = !!muted;
  if (audio.muted) stopWaves(audio);
}

// One named sound per game event.
export function playSound(audio, name) {
  if (!audio.ctx || audio.muted) return;
  switch (name) {
    case 'click':
      tone(audio, 660, 0.06, 'square', 0.05);
      break;
    case 'pickup':
      tone(audio, 523, 0.1, 'sine', 0.12);
      tone(audio, 784, 0.14, 'sine', 0.12, 0.08);
      break;
    case 'unlock':
      tone(audio, 392, 0.08, 'triangle', 0.12);
      tone(audio, 587, 0.12, 'triangle', 0.12, 0.07);
      break;
    case 'caw':
      tone(audio, 880, 0.12, 'sawtooth', 0.07, 0, 520);
      tone(audio, 880, 0.1, 'sawtooth', 0.06, 0.14, 560);
      break;
    case 'meow':
      tone(audio, 620, 0.22, 'sine', 0.1, 0, 880);
      break;
    case 'ignite':
      noiseBurst(audio, 0.35, 0.2, 2400);
      tone(audio, 220, 0.3, 'sine', 0.06, 0.05, 110);
      break;
    case 'win':
      tone(audio, 523, 0.16, 'triangle', 0.14);
      tone(audio, 659, 0.16, 'triangle', 0.14, 0.14);
      tone(audio, 784, 0.16, 'triangle', 0.14, 0.28);
      tone(audio, 1047, 0.4, 'triangle', 0.16, 0.42);
      break;
    default:
      break;
  }
}
