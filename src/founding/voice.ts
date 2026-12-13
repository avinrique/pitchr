import type { VoiceProfile } from './types.ts';

/**
 * Speaks one subtitle line at a time and reports word boundaries so the
 * founder's mouth and the subtitle highlight stay in sync.
 *
 * Uses the browser's speechSynthesis when available and unmuted. When muted,
 * or when the device has no voices, a timer emits the same word boundaries
 * at a natural speaking pace, so subtitles and lip movement still play.
 *
 * Pause is implemented as "stop and remember the word", because
 * speechSynthesis.pause() is unreliable on Android and Chrome.
 */

export interface WordSpan { start: number; end: number; word: string }

export function splitWords(text: string): WordSpan[] {
  const out: WordSpan[] = [];
  const re = /\S+/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) out.push({ start: m.index, end: m.index + m[0].length, word: m[0] });
  return out;
}

/** Milliseconds a word takes at a given rate, used for the silent timer and for lip-sync estimates. */
export function wordDuration(word: string, rate = 1): number {
  const letters = word.replace(/[^\p{L}\p{N}]/gu, '').length;
  const pause = /[.!?]$/.test(word) ? 260 : /[,;:]$/.test(word) ? 140 : 0;
  return (110 + letters * 52 + pause) / Math.max(0.5, rate);
}

/** How open the mouth should be for a letter: vowels open, lip consonants closed. */
export function visemeOpen(ch: string | undefined): number {
  if (!ch) return 0;
  const c = ch.toLowerCase();
  if ('aá'.includes(c)) return 1;
  if ('oö'.includes(c)) return 0.85;
  if ('eéi'.includes(c)) return 0.6;
  if ('uw'.includes(c)) return 0.45;
  if ('mbp'.includes(c)) return 0.02;
  if ('fv'.includes(c)) return 0.15;
  if (/[\p{L}\p{N}]/u.test(c)) return 0.3;
  return 0.05;
}

const femaleHints = /(female|woman|heera|veena|neerja|isha|kajal|swara|lekha|aditi|raveena|priya|kalpana|zira|susan|samantha|karen|moira|tessa|fiona|victoria|serena|kate|libby|sonia|emma|aria|jenny|michelle|google uk english female|google us english)/i;
const maleHints = /(male|man\b|ravi|rishi|prabhat|hemant|kumar|aarav|madhur|david|mark|daniel|alex|fred|george|guy|ryan|thomas|oliver|arthur|google uk english male)/i;

function isFemale(v: SpeechSynthesisVoice) { return femaleHints.test(v.name) && !/\bmale\b/i.test(v.name.replace(/female/i, '')); }
function isMale(v: SpeechSynthesisVoice) { return maleHints.test(v.name) && !/female/i.test(v.name); }

function hash(s: string) { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h); }

/** Scores voices so Indian English and natural or neural voices win. */
function score(v: SpeechSynthesisVoice) {
  let s = 0;
  const lang = v.lang.toLowerCase();
  if (lang === 'en-in') s += 60;
  else if (lang.startsWith('en-gb')) s += 25;
  else if (lang.startsWith('en')) s += 20;
  else if (lang.startsWith('hi')) s += 5;
  else s -= 100;
  if (/natural|neural|online|premium|enhanced/i.test(v.name)) s += 30;
  if (/google/i.test(v.name)) s += 8;
  return s;
}

export function pickVoice(voices: SpeechSynthesisVoice[], profile: VoiceProfile, key: string): SpeechSynthesisVoice | null {
  const english = voices.filter(v => score(v) > 0).sort((a, b) => score(b) - score(a));
  if (!english.length) return null;
  const gendered = english.filter(profile.gender === 'female' ? isFemale : isMale);
  const pool = (gendered.length ? gendered : english);
  const top = score(pool[0]!);
  const best = pool.filter(v => score(v) >= top - 10);
  return best[hash(key) % best.length] ?? pool[0]!;
}

let cachedVoices: SpeechSynthesisVoice[] = [];
/** iOS only allows speech that starts inside a tap. Call this from the tap that opens a pitch. */
export function unlockSpeech() {
  try {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const u = new SpeechSynthesisUtterance(' ');
    u.volume = 0;
    window.speechSynthesis.speak(u);
  } catch { /* Speech is optional. */ }
}

export function loadVoices(): Promise<SpeechSynthesisVoice[]> {
  const synth = typeof window !== 'undefined' ? window.speechSynthesis : undefined;
  if (!synth) return Promise.resolve([]);
  const now = synth.getVoices();
  if (now.length) { cachedVoices = now; return Promise.resolve(now); }
  return new Promise(resolve => {
    const done = () => { cachedVoices = synth.getVoices(); resolve(cachedVoices); };
    synth.addEventListener('voiceschanged', done, { once: true });
    setTimeout(done, 1500);
  });
}

export interface SpeakHandlers {
  /** Called when a word starts, with the word's index in splitWords(text). */
  onWord: (index: number, at: number) => void;
  onEnd: () => void;
}

export class Narrator {
  private timer: number | undefined;
  private utterance: SpeechSynthesisUtterance | null = null;
  private token = 0;
  voiceName: string | null = null;

  get speechAvailable() {
    return typeof window !== 'undefined' && 'speechSynthesis' in window && cachedVoices.some(v => score(v) > 0);
  }

  /** Speak text from word `fromWord`. Returns immediately. */
  speak(text: string, profile: VoiceProfile, key: string, muted: boolean, fromWord: number, h: SpeakHandlers) {
    this.stop();
    const token = ++this.token;
    const words = splitWords(text);
    if (fromWord >= words.length) { h.onEnd(); return; }
    const voice = !muted && this.speechAvailable ? pickVoice(cachedVoices, profile, key) : null;
    if (!voice) { this.voiceName = null; this.simulate(words, fromWord, profile.rate, token, h); return; }

    this.voiceName = voice.name;
    const offset = words[fromWord]!.start;
    const u = new SpeechSynthesisUtterance(text.slice(offset));
    u.voice = voice; u.lang = voice.lang; u.pitch = profile.pitch; u.rate = profile.rate;
    let lastWord = fromWord - 1;
    let gotBoundary = false;
    u.onboundary = e => {
      if (token !== this.token || (e.name && e.name !== 'word')) return;
      if (!gotBoundary) this.clearTimer();
      gotBoundary = true;
      const char = e.charIndex + offset;
      const idx = words.findIndex(w => w.end > char);
      if (idx >= 0 && idx !== lastWord) { lastWord = idx; h.onWord(idx, performance.now()); }
    };
    u.onstart = () => {
      if (token !== this.token) return;
      h.onWord(fromWord, performance.now()); lastWord = fromWord;
      // Some voices (often network voices) never fire boundary events. Drive words by timer instead.
      window.setTimeout(() => { if (token === this.token && !gotBoundary) this.simulate(words, fromWord + 1, profile.rate, token, { onWord: h.onWord, onEnd: () => {} }, wordDuration(words[fromWord]!.word, profile.rate)); }, 450);
    };
    u.onend = () => { if (token === this.token) { this.clearTimer(); h.onEnd(); } };
    u.onerror = e => {
      if (token !== this.token) return;
      if (e.error === 'interrupted' || e.error === 'canceled') return;
      this.simulate(words, Math.max(fromWord, lastWord), profile.rate, token, h);
    };
    this.utterance = u;
    const synth = window.speechSynthesis;
    synth.cancel();
    synth.speak(u);
  }

  private simulate(words: WordSpan[], from: number, rate: number, token: number, h: SpeakHandlers, delay = 0) {
    this.clearTimer();
    let i = from;
    const step = () => {
      if (token !== this.token) return;
      if (i >= words.length) { h.onEnd(); return; }
      h.onWord(i, performance.now());
      const d = wordDuration(words[i]!.word, rate);
      i += 1;
      this.timer = window.setTimeout(step, d);
    };
    this.timer = window.setTimeout(step, delay);
  }

  private clearTimer() { if (this.timer !== undefined) { clearTimeout(this.timer); this.timer = undefined; } }

  stop() {
    this.token++;
    this.clearTimer();
    if (this.utterance) { this.utterance.onend = null; this.utterance.onboundary = null; this.utterance.onerror = null; this.utterance = null; }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel();
  }
}
