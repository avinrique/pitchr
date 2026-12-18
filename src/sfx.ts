/**
 * Small sound effects made in the browser with the Web Audio API, so no audio files are needed.
 * Off by default for reduced motion is not implied: sound has its own switch, saved on this device.
 */
import { useSyncExternalStore } from 'react';

const key = 'founding-sharks-sfx';
let enabled = (() => { try { return localStorage.getItem(key) !== 'off'; } catch { return true; } })();
const listeners = new Set<() => void>();
let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  if (!enabled || typeof window === 'undefined') return null;
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx ??= new AC();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch { return null; }
}

function tone(freq: number, at: number, length: number, type: OscillatorType = 'sine', volume = 0.12, slideTo?: number) {
  const a = audio(); if (!a) return;
  const t = a.currentTime + at;
  const osc = a.createOscillator(), gain = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + length);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(volume, t + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
  osc.connect(gain).connect(a.destination);
  osc.start(t); osc.stop(t + length + 0.02);
}

function noise(at: number, length: number, volume = 0.08, highpass = 1800) {
  const a = audio(); if (!a) return;
  const t = a.currentTime + at;
  const buffer = a.createBuffer(1, Math.ceil(a.sampleRate * length), a.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = a.createBufferSource(), filter = a.createBiquadFilter(), gain = a.createGain();
  src.buffer = buffer; filter.type = 'highpass'; filter.frequency.value = highpass; gain.gain.value = volume;
  src.connect(filter).connect(gain).connect(a.destination);
  src.start(t);
}

export const sfx = {
  /** A card turning over. */
  flip: () => { noise(0, 0.09, 0.1, 2500); tone(520, 0.02, 0.08, 'triangle', 0.05, 760); },
  /** A chip landing on the felt. */
  chip: () => { tone(1800, 0, 0.05, 'square', 0.03); tone(2600, 0.03, 0.06, 'triangle', 0.04); },
  /** One timer tick in the last seconds. */
  tick: () => tone(1100, 0, 0.05, 'square', 0.03),
  /** A secret decision locked in. */
  lock: () => { tone(660, 0, 0.08, 'triangle', 0.08); tone(990, 0.07, 0.12, 'triangle', 0.08); },
  /** Coins coming back: a bright rising arpeggio with a shimmer. */
  win: () => { [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.08, 0.25, 'triangle', 0.1)); noise(0.3, 0.4, 0.04, 6000); },
  /** Coins lost: a short falling phrase. */
  loss: () => { tone(392, 0, 0.22, 'sawtooth', 0.05, 330); tone(311, 0.2, 0.4, 'sawtooth', 0.05, 220); },
  /** Broke even. */
  even: () => { tone(587, 0, 0.15, 'triangle', 0.07); tone(587, 0.16, 0.15, 'triangle', 0.07); },
  /** Final standings fanfare. */
  fanfare: () => { [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.11, i === 4 ? 0.6 : 0.2, 'triangle', 0.1)); },
};

export function setSfxEnabled(on: boolean) {
  enabled = on;
  try { localStorage.setItem(key, on ? 'on' : 'off'); } catch { /* optional */ }
  if (on) sfx.chip();
  listeners.forEach(l => l());
}

export function useSfxEnabled() {
  return useSyncExternalStore(l => { listeners.add(l); return () => listeners.delete(l); }, () => enabled, () => enabled);
}
