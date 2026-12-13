import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import { X } from 'lucide-react';
import type { Gesture, StartupGame } from './types.ts';
import { usePitchPlayer } from './usePitchPlayer.ts';
import { splitWords } from './voice.ts';
import { useSettings } from './settings.ts';
import { AvatarFace } from '../avatar/AvatarFace.tsx';
import './pitchPopup.css';

/** Stylised presenters adapted from the Cashflow game's characters. They are not likenesses of the real founders. */
const gestureIcon: Partial<Record<Gesture, string>> = { wave: '👋', namaste: '🙏', point: '👉', count: '☝️', shrug: '🤷', present: '🫴' };

export interface PitchEndApi {
  /** Have the founder say a line aloud, with subtitles. */
  say: (text: string) => void;
}

const asset = (path: string) => import.meta.env.BASE_URL + 'assets/' + path;
const CARD_W = 400;
const CARD_H = 640;

interface Props {
  startup: StartupGame;
  /** The table card that opens into the pitch. */
  originSelector?: string;
  /** The art printed on the card, shown behind the founder. */
  art: string;
  sector: string;
  onClose: () => void;
  renderEnd: (api: PitchEndApi) => ReactNode;
  /** Investors watching the pitch, shown along the bottom of the card. */
  audience?: { id: string; name: string; look: unknown }[];
}

interface Place { left: number; top: number; width: number; height: number; fromX: number; fromY: number; fromScale: number }

function placeOver(selector: string | undefined): Place {
  const vw = window.innerWidth, vh = window.innerHeight;
  const width = Math.min(CARD_W, vw - 24), height = Math.min(CARD_H, vh - 24);
  const r = selector ? document.querySelector(selector)?.getBoundingClientRect() : undefined;
  const cx = r ? r.left + r.width / 2 : vw / 2, cy = r ? r.top + r.height / 2 : vh / 2;
  const left = Math.min(Math.max(12, cx - width / 2), vw - width - 12);
  const top = Math.min(Math.max(12, cy - height / 2), vh - height - 12);
  return { left, top, width, height, fromX: cx - (left + width / 2), fromY: cy - (top + height / 2), fromScale: r ? Math.max(0.15, r.width / width) : 0.6 };
}

/** The opened table card becomes the pitch: the founder walks into the card and pitches aloud in one go. */
export function PitchPopup({ startup, originSelector, art, sector, onClose, renderEnd, audience = [] }: Props) {
  const [settings, update] = useSettings();
  const reduced = settings.reducedMotion;
  const player = usePitchPlayer(startup, false);
  const [walk, setWalk] = useState<'out' | 'in' | 'here'>(reduced ? 'here' : 'out');
  const [place, setPlace] = useState<Place | null>(null);
  const [closing, setClosing] = useState(false);
  const started = useRef(false);

  useLayoutEffect(() => { setPlace(placeOver(originSelector)); }, [originSelector]);

  const begin = () => {
    if (started.current) return;
    started.current = true;
    setWalk('here');
    window.setTimeout(() => player.play(), reduced ? 100 : 200);
  };

  useEffect(() => {
    if (reduced) { begin(); return; }
    const t = window.setTimeout(() => setWalk('in'), 550);
    return () => window.clearTimeout(t);
    /* eslint-disable-next-line react-hooks/exhaustive-deps */
  }, []);

  const close = () => { player.pause(); if (reduced) onClose(); else setClosing(true); };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (!place) return null;
  const done = player.status === 'done';
  const segment = player.segment;
  const seg = player.pos.seg;
  const talking = player.status === 'playing' || (done && !!player.aside && player.aside.word < splitWords(player.aside.text).length - 1);
  const text = done ? player.aside?.text ?? '' : walk === 'here' ? player.lineText : '';
  const word = done ? player.aside?.word ?? -1 : player.pos.word;
  const words = splitWords(text);
  const icon = gestureIcon[segment.gesture];
  const folded = { opacity: 0.4, scale: place.fromScale, x: place.fromX, y: place.fromY, rotateY: 90 };

  return (
    <div className="cp-layer" data-reduced={reduced || undefined} onClick={e => { if (e.target === e.currentTarget) close(); }}>
      <motion.div className="cp-card" role="dialog" aria-modal="true" aria-label={`${startup.pitchName} pitch`}
        style={{ left: place.left, top: place.top, width: place.width, height: place.height }}
        initial={reduced ? { opacity: 0 } : folded} animate={closing ? folded : { opacity: 1, scale: 1, x: 0, y: 0, rotateY: 0 }}
        transition={{ type: 'spring', stiffness: 220, damping: 24 }}
        onAnimationComplete={() => { if (closing) onClose(); }}>

        <header className="cp-head">
          <div>
            <span className="cp-sector">{sector}</span>
            <h2>{startup.pitchName}</h2>
            <span className="cp-round">{startup.roundLabel}</span>
          </div>
          <button className="cp-close" onClick={close} aria-label="Close and return to the table"><X size={18} /></button>
        </header>

        <div className="cp-scene" style={{ backgroundImage: `url(${art})` }}>
          <span className="cp-badge" title="Stylised character and original script based on public sources">Dramatisation</span>
          <div className={`cp-founder cp-walk-${walk}`} onAnimationEnd={e => { if (e.target === e.currentTarget && walk === 'in') begin(); }}>
            <div key={walk === 'here' && !done ? `g${seg}` : 'still'} className={`cp-gesture cp-g-${walk === 'here' && !done ? segment.gesture : 'idle'}`}>
              <img className={walk === 'in' ? 'cp-bob' : talking ? 'cp-talk' : 'cp-idle'}
                src={asset(`founding/founders/${startup.id}.webp`)} alt="" draggable={false} />
            </div>
            {walk === 'here' && !done && icon && <span key={`i${seg}`} className="cp-hand" aria-hidden="true">{icon}</span>}
          </div>
          {walk !== 'here' && <p className="cp-walking">Here comes the founder…</p>}
          {audience.length > 0 && <ul className="cp-audience" aria-label="Investors watching">
            {audience.map((a, i) => <li key={a.id} className={walk === 'here' && !done ? 'cp-react' : undefined}
              style={{ animationDelay: `${(i * 0.37 + seg * 0.11) % 1.2}s` }}>
              <AvatarFace look={a.look} size={38} title={a.name} /><span>{a.name}</span>
            </li>)}
          </ul>}
        </div>

        <div className="cp-body">
          {text && settings.captions && (
            <div className="cp-dialogue" aria-live="polite">
              <span className="cp-speaker">The {startup.pitchName} team</span>
              <p>{words.map((w, i) => <span key={i} className={i <= word ? undefined : 'cp-unsaid'}>{w.word} </span>)}</p>
            </div>
          )}
          {done && renderEnd({ say: player.say })}
          {walk === 'here' && player.voicesReady && player.status === 'playing' && !player.voiceName && (
            <p className="cp-hint">No voice is installed on this device, so the pitch plays with subtitles only.</p>
          )}
          <div className="cp-options">
            <label><input type="checkbox" checked={settings.captions} onChange={e => update({ captions: e.target.checked })} /> Subtitles</label>
            <label><input type="checkbox" checked={reduced} onChange={e => update({ reducedMotion: e.target.checked })} /> Reduce motion</label>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
