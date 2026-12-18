import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { StartupGame } from './types.ts';
import { Narrator, loadVoices, splitWords, wordDuration } from './voice.ts';

export type PlayerStatus = 'waiting' | 'playing' | 'paused' | 'done';

export interface PlayerPosition { seg: number; line: number; word: number }

/** Shared with the 3D scene every frame, without React re-renders. */
export interface LiveSpeech {
  speaking: boolean;
  word: string;
  wordStartedAt: number;
  rate: number;
  seg: number;
}

const lineGap = 380;
const segmentGap = 700;

export function usePitchPlayer(startup: StartupGame, initiallyMuted: boolean) {
  const narrator = useMemo(() => new Narrator(), []);
  const [status, setStatus] = useState<PlayerStatus>('waiting');
  const [pos, setPos] = useState<PlayerPosition>({ seg: 0, line: 0, word: -1 });
  const [muted, setMuted] = useState(initiallyMuted);
  const [voiceName, setVoiceName] = useState<string | null>(null);
  const [voicesReady, setVoicesReady] = useState(false);
  /** A one-off line spoken after the pitch, such as an answer to an investor's question. */
  const [aside, setAside] = useState<{ text: string; word: number } | null>(null);
  const live = useRef<LiveSpeech>({ speaking: false, word: '', wordStartedAt: 0, rate: startup.voice.rate, seg: 0 });
  const gapTimer = useRef<number | undefined>(undefined);
  const statusRef = useRef(status);
  statusRef.current = status;

  useEffect(() => { if (!initiallyMuted) startup.segments.slice(0, 3).forEach(seg => narrator.prefetch(seg.lines[0] ?? '', startup.voice)); loadVoices().then(() => setVoicesReady(true)); return () => { narrator.stop(); clearTimeout(gapTimer.current); }; }, [narrator]);

  const segments = startup.segments;
  const lineText = (p: PlayerPosition) => segments[p.seg]?.lines[p.line] ?? '';

  const advance = useCallback((p: PlayerPosition) => {
    const seg = segments[p.seg]!;
    if (p.line + 1 < seg.lines.length) return { next: { seg: p.seg, line: p.line + 1, word: -1 }, gap: lineGap };
    if (p.seg + 1 < segments.length) return { next: { seg: p.seg + 1, line: 0, word: -1 }, gap: segmentGap };
    return null;
  }, [segments]);

  const speakFrom = useCallback((p: PlayerPosition, mute: boolean) => {
    clearTimeout(gapTimer.current);
    const text = lineText(p);
    const from = Math.max(0, p.word);
    live.current.seg = p.seg;
    narrator.speak(text, startup.voice, startup.id, mute, from, {
      onWord: (index, at) => {
        const w = splitWords(text)[index];
        live.current.speaking = true;
        live.current.word = w?.word ?? '';
        live.current.wordStartedAt = at;
        setPos(cur => (cur.seg === p.seg && cur.line === p.line ? { ...cur, word: index } : cur));
      },
      onEnd: () => {
        // Let the mouth finish the last word before closing it.
        const last = splitWords(text).at(-1)?.word ?? '';
        window.setTimeout(() => { live.current.speaking = false; }, mute ? 0 : Math.min(250, wordDuration(last, startup.voice.rate)));
        const step = advance(p);
        if (!step) { setStatus('done'); return; }
        gapTimer.current = window.setTimeout(() => {
          if (statusRef.current !== 'playing') return;
          setPos(step.next);
          speakFrom(step.next, mute);
        }, step.gap);
      },
    });
    setVoiceName(narrator.voiceName);
    // Fetch the next line's audio while this one plays.
    const next = advance(p);
    if (next && !mute) narrator.prefetch(lineText(next.next), startup.voice);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [narrator, startup, advance]);

  const posRef = useRef(pos);
  posRef.current = pos;
  const mutedRef = useRef(muted);
  mutedRef.current = muted;

  const play = useCallback(() => {
    if (statusRef.current === 'playing') return;
    const p = statusRef.current === 'done' ? { seg: 0, line: 0, word: -1 } : posRef.current;
    setPos(p);
    setStatus('playing');
    statusRef.current = 'playing';
    speakFrom(p, mutedRef.current);
  }, [speakFrom]);

  const pause = useCallback(() => {
    if (statusRef.current !== 'playing') return;
    narrator.stop();
    clearTimeout(gapTimer.current);
    live.current.speaking = false;
    setStatus('paused');
  }, [narrator]);

  const jump = useCallback((seg: number) => {
    setAside(null);
    narrator.stop();
    clearTimeout(gapTimer.current);
    live.current.speaking = false;
    const p = { seg: Math.max(0, Math.min(segments.length - 1, seg)), line: 0, word: -1 };
    setPos(p);
    setStatus('playing');
    statusRef.current = 'playing';
    speakFrom(p, mutedRef.current);
  }, [narrator, segments.length, speakFrom]);

  const replay = useCallback(() => jump(0), [jump]);
  const skip = useCallback(() => {
    if (posRef.current.seg + 1 >= segments.length) { narrator.stop(); live.current.speaking = false; setStatus('done'); return; }
    jump(posRef.current.seg + 1);
  }, [jump, narrator, segments.length]);
  const finish = useCallback(() => {
    narrator.stop(); clearTimeout(gapTimer.current); live.current.speaking = false;
    setPos({ seg: segments.length - 1, line: segments[segments.length - 1]!.lines.length - 1, word: 9999 });
    setStatus('done');
  }, [narrator, segments]);

  const toggleMute = useCallback(() => {
    const next = !mutedRef.current;
    setMuted(next);
    mutedRef.current = next;
    if (statusRef.current === 'playing') speakFrom(posRef.current, next);
  }, [speakFrom]);

  const say = useCallback((text: string) => {
    narrator.stop();
    clearTimeout(gapTimer.current);
    setAside({ text, word: -1 });
    narrator.speak(text, startup.voice, startup.id, mutedRef.current, 0, {
      onWord: (index, at) => {
        const w = splitWords(text)[index];
        live.current.speaking = true;
        live.current.word = w?.word ?? '';
        live.current.wordStartedAt = at;
        setAside(a => (a && a.text === text ? { text, word: index } : a));
      },
      onEnd: () => { window.setTimeout(() => { live.current.speaking = false; }, 200); },
    });
    setVoiceName(narrator.voiceName);
  }, [narrator, startup]);

  return {
    status, pos, muted, voiceName, voicesReady, live, aside, say,
    segment: segments[pos.seg]!, lineText: lineText(pos),
    play, pause, replay, skip, finish, jump, toggleMute,
  };
}

export type PitchPlayer = ReturnType<typeof usePitchPlayer>;
