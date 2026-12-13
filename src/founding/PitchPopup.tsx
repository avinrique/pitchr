import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import type { Gesture, StartupGame } from './types.ts';
import { segmentTitle } from './startups.ts';
import { usePitchPlayer } from './usePitchPlayer.ts';
import { splitWords } from './voice.ts';
import { useSettings } from './settings.ts';
import { panel, reactionEmoji, reactionsFor } from './scene/reactions.ts';
import './pitchPopup.css';

/** Stylised presenters adapted from the Cashflow game's characters. They are not likenesses of the real founders. */
const gestureIcon: Partial<Record<Gesture, string>> = { wave: '👋', namaste: '🙏', point: '👉', count: '☝️', shrug: '🤷', chest: '✋', present: '🫴' };

export interface PitchEndApi {
  /** Have the founder say a line aloud, with subtitles. */
  say: (text: string) => void;
  replay: () => void;
}

const asset = (path: string) => import.meta.env.BASE_URL + 'assets/' + path;

interface Props {
  startup: StartupGame;
  /** The table card the pop-up grows out of. */
  originSelector?: string;
  onClose: () => void;
  renderEnd: (api: PitchEndApi) => ReactNode;
  startFinished?: boolean;
}

/** The founder's pitch as a pop-up over the table card: they walk onto the stage and pitch aloud, section after section. */
export function PitchPopup({ startup, originSelector, onClose, renderEnd, startFinished = false }: Props) {
  const [settings, update] = useSettings();
  const reduced = settings.reducedMotion;
  const player = usePitchPlayer(startup, false);
  const [walk, setWalk] = useState<'out' | 'in' | 'here'>(startFinished || reduced ? 'here' : 'out');
  const [origin, setOrigin] = useState<{ x: number; y: number; scale: number } | null>(null);
  const [closing, setClosing] = useState(false);
  const started = useRef(false);

  useLayoutEffect(() => {
    const card = originSelector ? document.querySelector(originSelector) : null;
    if (!card) return;
    const r = card.getBoundingClientRect();
    const w = Math.min(940, window.innerWidth * 0.94);
    setOrigin({ x: r.left + r.width / 2 - window.innerWidth / 2, y: r.top + r.height / 2 - window.innerHeight / 2, scale: Math.max(0.12, r.width / w) });
  }, [originSelector]);

  const begin = () => {
    if (started.current) return;
    started.current = true;
    setWalk('here');
    window.setTimeout(() => player.play(), reduced ? 100 : 250);
  };

  useEffect(() => {
    if (startFinished) { started.current = true; player.finish(); return; }
    if (reduced) { begin(); return; }
    const t = window.setTimeout(() => setWalk('in'), 450);
    return () => window.clearTimeout(t);
    /* eslint-disable-next-line react-hooks/exhaustive-deps */
  }, []);

  const close = () => { player.pause(); if (reduced) onClose(); else setClosing(true); };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest('button, a, input')) return;
      if (e.key === 'Escape') close();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const done = player.status === 'done';
  const segment = player.segment;
  const seg = player.pos.seg;
  const talking = player.status === 'playing' || (done && !!player.aside && player.aside.word < splitWords(player.aside.text).length - 1);
  const reactions = player.status === 'playing' || player.status === 'paused'
    ? reactionsFor(startup.id, seg, segment.kind, segment.reaction).slice(0, 2) : [];
  const text = done ? player.aside?.text ?? '' : walk === 'here' ? player.lineText : '';
  const word = done ? player.aside?.word ?? -1 : player.pos.word;
  const words = splitWords(text);
  const icon = gestureIcon[segment.gesture];
  const hidden = { opacity: 0, scale: origin?.scale ?? 0.85, x: origin?.x ?? 0, y: origin?.y ?? 30 };

  return (
    <div className="pp-backdrop" data-reduced={reduced || undefined} onClick={e => { if (e.target === e.currentTarget) close(); }}>
      <motion.div className="pp-card" role="dialog" aria-modal="true" aria-label={`${startup.pitchName} pitch`}
        initial={reduced ? { opacity: 0 } : hidden} animate={closing ? hidden : { opacity: 1, scale: 1, x: 0, y: 0 }}
        transition={{ type: 'spring', stiffness: 260, damping: 26 }}
        onAnimationComplete={() => { if (closing) onClose(); }}>

        <div className="pp-stage" style={{ backgroundImage: `url(${asset('founding/stage.webp')})` }}>
          <div className="pp-spot" aria-hidden="true" />
          <header className="pp-top">
            <div className="pp-plate">
              <strong>{startup.pitchName}</strong>
              <span>{startup.roundLabel}</span>
            </div>
            <span className="pp-badge" title="Stylised character and original script based on public sources">Dramatisation</span>
            <button className="pp-icon" onClick={close} aria-label="Close and return to the table"><X size={19} /></button>
          </header>

          <div className="pp-progress" aria-hidden="true">
            {startup.segments.map((s, i) => <i key={s.kind} data-state={done || i < seg ? 'done' : i === seg && walk === 'here' ? 'now' : 'next'} />)}
          </div>

          <AnimatePresence mode="wait">
            {walk === 'here' && !done && (
              <motion.aside key={seg} className="pp-screen" aria-hidden="true"
                initial={reduced ? false : { opacity: 0, y: 14, scale: 0.94 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.35 }}>
                <span className="pp-screen-kind">{segmentTitle[segment.kind]}</span>
                <div className="pp-screen-head"><span className="pp-screen-icon">{segment.slide.icon}</span><b>{segment.slide.headline}</b></div>
                {segment.slide.stat && <p className="pp-stat">{segment.slide.stat}</p>}
                <ul>{segment.slide.bullets.slice(0, 3).map(b => <li key={b}>{b}</li>)}</ul>
                {segment.slide.caveat && <small>{segment.slide.caveat}</small>}
              </motion.aside>
            )}
          </AnimatePresence>

          <div className={`pp-founder pp-walk-${walk}`} onAnimationEnd={e => { if (e.target === e.currentTarget && walk === 'in') begin(); }}>
            <div key={walk === 'here' ? `g${seg}` : 'walk'} className={`pp-gesture pp-g-${walk === 'here' && !done ? segment.gesture : 'idle'}`}>
              <img className={walk === 'in' ? 'pp-bob' : talking ? 'pp-talk' : 'pp-idle'}
                src={asset(`founding/founders/${startup.id}.webp`)} alt="" draggable={false} />
            </div>
            {walk === 'here' && !done && icon && <span key={`i${seg}`} className="pp-hand" aria-hidden="true">{icon}</span>}
          </div>

          <div className="pp-reactions" aria-hidden="true">
            <AnimatePresence>
              {reactions.map((r, i) => (
                <motion.div key={`${seg}-${r.investor}`} className={`pp-react pp-react-${i}`}
                  initial={{ opacity: 0, y: 16, scale: 0.6 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, scale: 0.7 }}
                  transition={{ delay: reduced ? 0 : r.delay + 0.6, type: 'spring', stiffness: 360, damping: 20 }}>
                  <span>{reactionEmoji[r.reaction]}</span><small>{panel[r.investor]!.name}</small>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </div>

        <div className="pp-bottom">
          {walk !== 'here' && <p className="pp-walking">The doors open… a founder walks in.</p>}
          {text && settings.captions && (
            <div className="pp-dialogue" aria-live="polite">
              <span className="pp-speaker">The {startup.pitchName} team</span>
              <p>{words.map((w, i) => <span key={i} className={i <= word ? undefined : 'pp-unsaid'}>{w.word} </span>)}</p>
            </div>
          )}
          {done && renderEnd({ say: player.say, replay: () => { player.replay(); } })}
          {!done && (
            <div className="pp-controls">
              <label className="pp-toggle"><input type="checkbox" checked={settings.captions} onChange={e => update({ captions: e.target.checked })} /> Subtitles</label>
              <label className="pp-toggle"><input type="checkbox" checked={reduced} onChange={e => update({ reducedMotion: e.target.checked })} /> Reduce motion</label>
            </div>
          )}
          {walk === 'here' && player.voicesReady && !player.muted && player.status === 'playing' && !player.voiceName && (
            <p className="pp-hint">No voice is installed on this device, so the pitch plays with subtitles only.</p>
          )}
        </div>
      </motion.div>
    </div>
  );
}
