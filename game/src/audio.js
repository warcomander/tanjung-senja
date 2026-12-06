// game/src/audio.js — WebAudio synth only, no audio files, no network.
// Every sound is built from oscillators and a seeded noise buffer. All calls
// are guarded: with no AudioContext (or while muted) they do nothing.

import { mulberry32 } from "./logic.js";

let actx = null;
let muted = false;
let ambient = null;

export function isMuted() {
  return muted;
}

export function setMuted(m) {
  muted = !!m;
  if (ambient && ambient.gain) ambient.gain.gain.value = muted ? 0 : 0.045;
  return muted;
}

export function ensureAudio() {
  if (typeof window === "undefined") return null;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  if (!actx) {
    try {
      actx = new AC();
    } catch (e) {
      return null;
    }
  }
  if (actx.state === "suspended") actx.resume();
  return actx;
}

function tone(freq, dur, type, vol, delay, slideTo) {
  if (muted) return;
  const ac = ensureAudio();
  if (!ac) return;
  const t0 = ac.currentTime + (delay || 0);
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type || "sine";
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(vol || 0.12, t0 + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain);
  gain.connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noiseBurst(dur, vol, filterFreq) {
  if (muted) return;
  const ac = ensureAudio();
  if (!ac) return;
  const rand = mulberry32(20261206);
  const len = Math.floor(ac.sampleRate * dur);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = rand() * 2 - 1;
  const src = ac.createBufferSource();
  src.buffer = buf;
  const filter = ac.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = filterFreq || 1200;
  const gain = ac.createGain();
  gain.gain.setValueAtTime(vol || 0.2, ac.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(ac.destination);
  src.start();
}

export function playClick() {
  tone(660, 0.06, "sine", 0.1);
}

export function playPickup() {
  tone(880, 0.09, "sine", 0.12);
  tone(1318, 0.14, "sine", 0.12, 0.08);
}

export function playUnlock() {
  tone(520, 0.1, "triangle", 0.14);
  tone(780, 0.16, "triangle", 0.14, 0.09);
}

export function playCaw() {
  tone(900, 0.09, "square", 0.07);
  tone(700, 0.12, "square", 0.07, 0.1);
}

export function playMeow() {
  tone(700, 0.28, "sine", 0.12, 0, 980);
  tone(980, 0.2, "sine", 0.09, 0.24, 620);
}

export function playIgnite() {
  noiseBurst(0.35, 0.22, 900);
  tone(180, 0.3, "sawtooth", 0.08, 0, 90);
}

export function playFanfare() {
  const notes = [523, 659, 784, 1047];
  for (let i = 0; i < notes.length; i++) {
    tone(notes[i], 0.22, "triangle", 0.14, i * 0.13);
  }
  tone(1319, 0.5, "triangle", 0.12, 0.55);
}

// Looped waves: seeded noise through a low filter, very quiet.
export function startAmbient() {
  if (muted) return;
  const ac = ensureAudio();
  if (!ac || ambient) return;
  const rand = mulberry32(777);
  const len = ac.sampleRate * 2;
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = rand() * 2 - 1;
  const src = ac.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  const filter = ac.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 420;
  const gain = ac.createGain();
  gain.gain.value = 0.045;
  const lfo = ac.createOscillator();
  lfo.frequency.value = 0.11;
  const lfoGain = ac.createGain();
  lfoGain.gain.value = 0.02;
  lfo.connect(lfoGain);
  lfoGain.connect(gain.gain);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(ac.destination);
  src.start();
  lfo.start();
  ambient = { src: src, gain: gain, lfo: lfo };
}
