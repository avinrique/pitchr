import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { LayoutGroup, motion } from 'framer-motion';
import { Captions, Pause, Play, RotateCcw, SkipForward, Square, Volume2, VolumeX, X } from 'lucide-react';
import type { StartupGame } from './types.ts';
import { usePitchPlayer } from './usePitchPlayer.ts';
import { splitWords } from './voice.ts';
import { useSettings } from './settings.ts';
import { AvatarFace } from '../avatar/AvatarFace.tsx';
import { cardMeta, shortPitches, type InfoCard } from './shortPitches.ts';
import { investQuestion } from './askLine.ts';
import './pitchPopup.css';

/** Stylised presenters adapted from the Cashflow game's characters. They are not likenesses of the real founders. */

export interface PitchEndApi {
  /** Have the founder answer aloud, with subtitles. Stops the pitch first if it is still playing. */
  say: (text: string, note?: string) => void;
  /** True once the founder has finished (or the player stopped the voiceover). */
  done: boolean;
}

const asset = (path: string) => import.meta.env.BASE_URL + 'assets/' + path;
const CARD_W = 520;
const CARD_H = 860;
/** Where each presenter's mouth is, as a share of the picture's width (height is about 10%). */
const mouthX: Record<string, number> = { 'urban-company': 0.42, dazo: 0.47, 'get-a-whey': 0.47, 'skippi-ice-pops': 0.47, 'tagz-foods': 0.48, 'hammer-lifestyle': 0.48 };
const SETTLE_MS = 1800;

interface Props {
  startup: StartupGame;
  /** The table card that opens into the pitch. */
  originSelector?: string;
  /** The art printed on the card, shown behind the founder. */
  art: string;
  sector: string;
  onClose: () => void;
  /** What the investor can do: shown from the moment the card opens, never only after the voiceover. */
  questions?: (api: PitchEndApi) => ReactNode;
  actions: (api: PitchEndApi) => ReactNode;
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

/** The opened table card becomes the pitch: the founder opens with a hook, then each key fact pops out as it is said and settles into a card grid. */
export function PitchPopup({ startup, originSelector, art, sector, onClose, questions, actions, audience = [] }: Props) {
  const [settings, update] = useSettings();
  const reduced = settings.reducedMotion;
  const player = usePitchPlayer(startup, settings.muted);
  const [note, setNote] = useState<string | undefined>();
  const ask = investQuestion(startup);
  const pitch = shortPitches[startup.id]!;
  const [walk, setWalk] = useState<'out' | 'in' | 'here'>(reduced ? 'here' : 'out');
  const [place, setPlace] = useState<Place | null>(null);
  const [closing, setClosing] = useState(false);
  const [settled, setSettled] = useState(0);
  const started = useRef(false);
  const answerRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => { setPlace(placeOver(originSelector)); }, [originSelector]);

  const begin = () => {
    if (started.current) return;
    started.current = true;
    setWalk('here');
    window.setTimeout(() => player.play(), reduced ? 100 : 250);
  };

  useEffect(() => {
    if (reduced) { begin(); return; }
    const t = window.setTimeout(() => setWalk('in'), 700);
    return () => window.clearTimeout(t);
    /* eslint-disable-next-line react-hooks/exhaustive-deps */
  }, []);

  const done = player.status === 'done';
  const segment = player.segment;
  const flying = walk === 'here' && !done && segment.card !== undefined && segment.card >= settled ? segment.card : null;

  // A card pops out of the founder's mouth, hangs for a moment, then floats down into its slot.
  useEffect(() => {
    if (flying === null) return;
    const k = flying;
    const t = window.setTimeout(() => setSettled(s => Math.max(s, k + 1)), reduced ? 0 : SETTLE_MS);
    return () => { window.clearTimeout(t); setSettled(s => Math.max(s, k + 1)); };
  }, [flying, reduced]);
  useEffect(() => { if (done) setSettled(pitch.cards.length); }, [done, pitch.cards.length]);

  const close = () => { player.finish(); if (reduced) onClose(); else setClosing(true); };
  // Stop: the voice stops at once and every fact card settles, so readers can read and decide.
  const stop = () => { if (!started.current) { started.current = true; setWalk('here'); } player.finish(); setSettled(pitch.cards.length); };
  const say = (text: string, n?: string) => { if (player.status !== 'done') stop(); setNote(n); player.say(text); };
  const api: PitchEndApi = { say, done: player.status === 'done' };
  const toggleMute = () => { player.toggleMute(); update({ muted: !player.muted }); };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const answerText = player.status === 'done' ? player.aside?.text : undefined;
  useEffect(() => { if (answerText) answerRef.current?.scrollIntoView({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' }); }, [answerText, reduced]);

  if (!place) return null;
  const seg = player.pos.seg;
  const speaking = walk === 'here' && (player.status === 'playing' || (done && !!player.aside && player.aside.word < splitWords(player.aside.text).length - 1));
  const text = done ? player.aside?.text ?? '' : walk === 'here' ? player.lineText : '';
  const word = done ? player.aside?.word ?? -1 : player.pos.word;
  const words = splitWords(text);
  const hookOn = walk === 'here' && !done && seg === 0;
  const folded = { opacity: 0, scale: Math.max(0.5, place.fromScale), x: place.fromX, y: place.fromY };
  const mouth = mouthX[startup.id] ?? 0.5;
  const glide = reduced ? { duration: 0 } : { type: 'spring' as const, stiffness: 170, damping: 24 };

  return (
    <div className="cp-layer" data-reduced={reduced || undefined} onClick={e => { if (e.target === e.currentTarget) close(); }}>
      <motion.div className={`cp-card${done ? ' cp-card-done' : ''}`} role="dialog" aria-modal="true" aria-label={`${startup.pitchName} pitch`}
        style={{ left: place.left, top: place.top, width: place.width, height: place.height, '--brand': startup.color } as React.CSSProperties}
        initial={reduced ? { opacity: 0 } : folded} animate={closing ? folded : { opacity: 1, scale: 1, x: 0, y: 0 }}
        transition={{ duration: reduced ? 0.15 : 0.32, ease: [0.2, 0.8, 0.3, 1] }}
        onAnimationComplete={() => { if (closing) onClose(); }}>
        <LayoutGroup id={`pitch-${startup.id}`}>
        <header className="cp-head">
          <div>
            <span className="cp-sector">{sector} · {startup.roundLabel}</span>
            <h2>{startup.pitchName}</h2>
            {!hookOn && seg > 0 && <motion.p layoutId="hook" className="cp-tagline" transition={glide}>“{pitch.hook}”</motion.p>}
          </div>
          <button className="cp-close" onClick={close} aria-label="Close and return to the table"><X size={18} /></button>
        </header>
        <div className="cp-question" role="note" aria-label="The investment decision">
          <strong>{ask.title}</strong>
          <span>{ask.terms} · {ask.value}</span>
        </div>

        {/* Once the founder has finished, the card goes back to its own printed art, still, with no animation. */}
        <div className={`cp-scene${reduced || done ? '' : ' cp-enter'}`}
          style={{ '--stage': `url(${done ? art : asset('founding/stage.webp')})` } as React.CSSProperties}>
          <div className="cp-room" aria-hidden="true" />
          <span className="cp-spot" aria-hidden="true" />
          <span className="cp-badge" title="Stylised character and original script based on public sources">Dramatisation</span>
          {hookOn && <motion.p layoutId="hook" className="cp-hook" transition={glide}
            initial={reduced ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>“{pitch.hook}”</motion.p>}
          <div className={`cp-founder cp-walk-${walk}`} onAnimationEnd={e => { if (e.target === e.currentTarget && walk === 'in') begin(); }}>
            <span className="cp-floor" aria-hidden="true" />
            <img key={speaking ? `w${seg}-${word}` : 'still'} className={speaking ? 'cp-word' : undefined}
              src={asset(`founding/founders/${startup.id}.webp`)} alt="" draggable={false} />
            {flying !== null && <div className="cp-mouth" style={{ left: `${mouth * 100}%` }}>
              <motion.div layoutId={`ic-${flying}`} className="cp-info cp-info-flying" transition={glide}
                initial={reduced ? false : { opacity: 0, scale: 0.2, y: 6 }} animate={{ opacity: 1, scale: 1, y: 0 }}>
                <Info card={pitch.cards[flying]!} />
              </motion.div>
            </div>}
          </div>
          {audience.length > 0 && <ul className="cp-audience" aria-label="Investors watching">
            {audience.map(a => <li key={a.id}><AvatarFace look={a.look} size={34} title={a.name} /><span>{a.name}</span></li>)}
          </ul>}
          {text && !done && settings.captions && walk === 'here' && !hookOn && (
            <p className="cp-caption" aria-live="polite">{words.map((w, i) => <span key={i} className={i <= word ? undefined : 'cp-unsaid'}>{w.word} </span>)}</p>
          )}
          {hookOn && <span className="sr-only" aria-live="polite">{pitch.hook}</span>}
        </div>

        <div className="cp-controls" role="toolbar" aria-label="Voiceover controls">
          {player.status === 'playing'
            ? <button type="button" onClick={player.pause} aria-label="Pause the voiceover"><Pause size={16} /> Pause</button>
            : <button type="button" onClick={() => { if (!started.current) begin(); else player.play(); }}
                aria-label={done ? 'Play the pitch again' : 'Play the voiceover'}>{done ? <RotateCcw size={16} /> : <Play size={16} />} {done ? 'Replay' : 'Play'}</button>}
          <button type="button" onClick={player.skip} disabled={done} aria-label="Skip to the next point"><SkipForward size={16} /> Skip</button>
          <button type="button" onClick={stop} disabled={done} aria-label="Stop the voiceover and show everything"><Square size={14} /> Stop</button>
          <span className="cp-controls-gap" />
          <button type="button" onClick={toggleMute} aria-pressed={player.muted} aria-label={player.muted ? 'Unmute the voice' : 'Mute the voice'} title={player.muted ? 'Unmute' : 'Mute'}>
            {player.muted ? <VolumeX size={16} /> : <Volume2 size={16} />}</button>
          <button type="button" onClick={() => update({ captions: !settings.captions })} aria-pressed={settings.captions} aria-label="Subtitles" title="Subtitles"><Captions size={16} /></button>
        </div>

        <div className="cp-body">
          {!done && <ol className="cp-grid" aria-label="Pitch summary">
            {pitch.cards.map((c, i) => <li key={c.key} className="cp-slot">
              {i < settled
                ? <motion.div layoutId={`ic-${i}`} className="cp-info" transition={glide}><Info card={c} /></motion.div>
                : <span className="cp-slot-empty">{cardMeta[c.key].icon} {cardMeta[c.key].label}</span>}
            </li>)}
          </ol>}
          {done && player.aside && <div ref={answerRef} className="cp-answer" aria-live="polite">
            <p>{player.aside.text}</p>
            {note && <small>{note}</small>}
          </div>}
          {questions?.(api)}
          {walk === 'here' && player.voicesReady && player.status === 'playing' && !player.voiceName && (
            <p className="cp-hint">No voice is available on this device, so the pitch plays with subtitles only.</p>
          )}
          <label className="cp-options"><input type="checkbox" checked={reduced} onChange={e => update({ reducedMotion: e.target.checked })} /> Reduce motion</label>
        </div>
        <footer className="cp-actions">{actions(api)}</footer>
        </LayoutGroup>
      </motion.div>
    </div>
  );
}

function Info({ card }: { card: InfoCard }) {
  const meta = cardMeta[card.key];
  return <>
    <span className="cp-info-label"><span aria-hidden="true">{meta.icon}</span> {meta.label}</span>
    <strong>{card.value}</strong>
    {card.note && <small title={card.note}>* {card.note}</small>}
  </>;
}
