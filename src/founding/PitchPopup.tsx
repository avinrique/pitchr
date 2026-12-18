import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { LayoutGroup, motion } from 'framer-motion';
import { ArrowLeft, Captions, Pause, Play, RotateCcw, SkipForward, Square, Volume2, VolumeX } from 'lucide-react';
import type { StartupGame } from './types.ts';
import { usePitchPlayer } from './usePitchPlayer.ts';
import { splitWords } from './voice.ts';
import { useSettings } from './settings.ts';
import { AvatarFace } from '../avatar/AvatarFace.tsx';
import { cardMeta, shortPitches, type InfoCard } from './shortPitches.ts';
import { investQuestion } from './askLine.ts';
import { dealSheet } from './dealSheet.ts';
import { deckById, keyNumberLabels, type KeyNumber } from './deck.ts';
import './pitchPopup.css';

/** Stylised fictional presenters (see data/startups/*.json, game.character). They are not likenesses of the real founders. */

export interface PitchEndApi {
  /** Have the founder answer aloud, with subtitles. Stops the pitch first if it is still playing. */
  say: (text: string, note?: string) => void;
  /** True once the founder has finished (or the player stopped the voiceover). */
  done: boolean;
}

const asset = (path: string) => import.meta.env.BASE_URL + 'assets/' + path;
/** Where a presenter's mouth is, as a share of the founder box's width (height is about 10%). The cast art is centred, faces forward and is centred in the box. */
const MOUTH_X = 0.5;
const SETTLE_MS = 1800;

interface Props {
  startup: StartupGame;
  /** The table card that opens into the pitch. */
  originSelector?: string;
  /** The art printed on the card. */
  art: string;
  sector: string;
  onClose: () => void;
  /** What the investor can do: shown from the moment the card opens, never only after the voiceover. */
  questions?: (api: PitchEndApi) => ReactNode;
  actions: (api: PitchEndApi) => ReactNode;
  /** Investors watching the pitch, shown on the stage. */
  audience?: { id: string; name: string; look: unknown }[];
}

/** How far the room has to travel so it appears to grow out of the table card that was opened. */
interface Origin { x: number; y: number; scale: number }

function originOf(selector: string | undefined): Origin {
  const vw = window.innerWidth, vh = window.innerHeight;
  const r = selector ? document.querySelector(selector)?.getBoundingClientRect() : undefined;
  if (!r) return { x: 0, y: 0, scale: 0.92 };
  return { x: r.left + r.width / 2 - vw / 2, y: r.top + r.height / 2 - vh / 2, scale: Math.max(0.12, r.width / vw) };
}

/**
 * The opened table card becomes the TV pitch room: the founder walks onto the lit circle and pitches
 * with subtitles, while each key fact pops out and lands in the investor's notepad on the right.
 */
export function PitchPopup({ startup, originSelector, sector, onClose, questions, actions, audience = [] }: Props) {
  const [settings, update] = useSettings();
  const reduced = settings.reducedMotion;
  const player = usePitchPlayer(startup, settings.muted);
  const [note, setNote] = useState<string | undefined>();
  const ask = investQuestion(startup);
  const deal = dealSheet(startup.id);
  const numbers = deckById(startup.id)?.keyNumbers;
  const pitch = shortPitches[startup.id]!;
  const [walk, setWalk] = useState<'out' | 'in' | 'here'>(reduced ? 'here' : 'out');
  const [origin, setOrigin] = useState<Origin | null>(null);
  const [closing, setClosing] = useState(false);
  const [settled, setSettled] = useState(0);
  const started = useRef(false);
  const answerRef = useRef<HTMLDivElement>(null);
  const notesRef = useRef<HTMLOListElement>(null);

  useLayoutEffect(() => { setOrigin(originOf(originSelector)); }, [originSelector]);

  const begin = () => {
    if (started.current) return;
    started.current = true;
    setWalk('here');
    window.setTimeout(() => player.play(), reduced ? 100 : 250);
  };

  useEffect(() => {
    if (reduced) { begin(); return; }
    const t = window.setTimeout(() => setWalk('in'), 500);
    return () => window.clearTimeout(t);
    /* eslint-disable-next-line react-hooks/exhaustive-deps */
  }, []);

  const done = player.status === 'done';
  const segment = player.segment;
  const flying = walk === 'here' && !done && segment.card !== undefined && segment.card >= settled ? segment.card : null;

  // A card pops out of the founder's mouth, hangs for a moment, then floats across into the notepad.
  useEffect(() => {
    if (flying === null) return;
    const k = flying;
    const t = window.setTimeout(() => setSettled(s => Math.max(s, k + 1)), reduced ? 0 : SETTLE_MS);
    return () => { window.clearTimeout(t); setSettled(s => Math.max(s, k + 1)); };
  }, [flying, reduced]);
  useEffect(() => { if (done) setSettled(pitch.cards.length); }, [done, pitch.cards.length]);
  // Keep the newest note in view as the notepad fills.
  useEffect(() => {
    if (settled > 0 && !done) notesRef.current?.lastElementChild?.scrollIntoView({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' });
  }, [settled, done, reduced]);

  const close = () => { player.finish(); if (reduced) onClose(); else setClosing(true); };
  // Stop: the voice stops at once and every fact lands in the notepad, so readers can read and decide.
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

  if (!origin) return null;
  const seg = player.pos.seg;
  const speaking = walk === 'here' && (player.status === 'playing' || (done && !!player.aside && player.aside.word < splitWords(player.aside.text).length - 1));
  const text = done ? player.aside?.text ?? '' : walk === 'here' ? player.lineText : '';
  const word = done ? player.aside?.word ?? -1 : player.pos.word;
  const words = splitWords(text);
  const folded = { opacity: 0, scale: origin.scale, x: origin.x, y: origin.y };
  const mouth = MOUTH_X;
  const glide = reduced ? { duration: 0 } : { type: 'spring' as const, stiffness: 150, damping: 24 };
  const toGo = pitch.cards.length - settled;
  const bars = startup.segments.length;

  return (
    <motion.div className={`cp-tv${done ? ' cp-tv-done' : ''}`} data-reduced={reduced || undefined}
      role="dialog" aria-modal="true" aria-label={`${startup.pitchName} pitch`}
      style={{ '--brand': startup.color } as React.CSSProperties}
      initial={reduced ? { opacity: 0 } : folded} animate={closing ? folded : { opacity: 1, scale: 1, x: 0, y: 0 }}
      transition={{ duration: reduced ? 0.15 : 0.38, ease: [0.2, 0.8, 0.3, 1] }}
      onAnimationComplete={() => { if (closing) onClose(); }}>
      <LayoutGroup id={`pitch-${startup.id}`}>

      {/* The stage: the founder walks onto the lit circle in front of the sharks' chairs. */}
      <section className={`cp-stage${reduced || done ? '' : ' cp-enter'}`} aria-label="Pitch stage"
        style={{ '--stage': `url(${asset('founding/stage.webp')})` } as React.CSSProperties}>
        <div className="cp-room" aria-hidden="true" />
        <span className="cp-spot" aria-hidden="true" />

        <div className={`cp-founder cp-walk-${walk}`} onAnimationEnd={e => { if (e.target === e.currentTarget && walk === 'in') begin(); }}>
          <span className="cp-floor" aria-hidden="true" />
          <img key={speaking ? `w${seg}-${word}` : 'still'} className={speaking ? 'cp-word' : undefined}
            src={asset(startup.portrait)} alt={`Presenter for ${startup.pitchName}`} draggable={false} />
          {flying !== null && <div className="cp-mouth" style={{ left: `${mouth * 100}%` }}>
            <motion.div layoutId={`ic-${flying}`} className="cp-info cp-info-flying" transition={glide}
              initial={reduced ? false : { opacity: 0, scale: 0.2, y: 6 }} animate={{ opacity: 1, scale: 1, y: 0 }}>
              <Info card={pitch.cards[flying]!} />
            </motion.div>
          </div>}
        </div>
        <img className="cp-chairs" src={asset('founding/chairs.webp')} alt="" aria-hidden="true" draggable={false} />

        <div className="cp-top">
          <button type="button" className="cp-back" onClick={close} aria-label="Close and return to the table"><ArrowLeft size={16} /><span>Back to table</span></button>
          <span className="cp-onair"><span className="cp-live" aria-hidden="true" />{sector} · {startup.roundLabel}</span>
        </div>
        {audience.length > 0 && <ul className="cp-audience" aria-label="Investors watching">
          {audience.map(a => <li key={a.id}><AvatarFace look={a.look} size={34} title={a.name} /><span>{a.name}</span></li>)}
        </ul>}

        {text && settings.captions && walk === 'here' && (
          <p className="cp-subtitle" aria-live="polite">{words.map((w, i) => <span key={i} className={i <= word ? undefined : 'cp-unsaid'}>{w.word} </span>)}</p>
        )}

        <motion.div className="cp-lower" initial={reduced ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}
          transition={{ delay: reduced ? 0 : 0.9, duration: 0.5, ease: [0.2, 0.8, 0.2, 1] }}>
          <span className="cp-lower-bar" aria-hidden="true" />
          <div className="cp-lower-name">
            <strong>{startup.pitchName}</strong>
            <span>{sector} · {startup.city} · {startup.pitchYear}</span>
          </div>
          <div className="cp-lower-ask"><span>{startup.roundLabel}</span><strong>{deal.rows[1]?.value === 'Not disclosed' ? 'Amount not disclosed' : `Raising ${deal.rows[1]?.value}`}</strong></div>
        </motion.div>
        {numbers && Object.values(numbers).some(n => n.status !== 'not-disclosed') && <motion.dl className="cp-numbers" aria-label="Investor numbers at the time of the pitch"
          initial={reduced ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: reduced ? 0 : 1.1, duration: 0.5 }}>
          <div className="cp-numbers-head">What an angel checks <small>hover for source</small></div>
          {(Object.keys(keyNumberLabels) as KeyNumber[]).filter(k => numbers[k].status !== 'not-disclosed').map(k => { const n = numbers[k];
            return <div key={k} className={`cp-num cp-num-${n.status}`} title={n.source}>
              <dt>{keyNumberLabels[k]}{n.status === 'estimate' ? ' (estimate)' : ''}</dt><dd>{n.value}</dd></div>; })}
        </motion.dl>}

        <div className="cp-controls" role="toolbar" aria-label="Voiceover controls">
          {player.status === 'playing'
            ? <button type="button" onClick={player.pause} aria-label="Pause the voiceover"><Pause size={15} /> Pause</button>
            : <button type="button" onClick={() => { if (!started.current) begin(); else player.play(); }}
                aria-label={done ? 'Play the pitch again' : 'Play the voiceover'}>{done ? <RotateCcw size={15} /> : <Play size={15} />} {done ? 'Replay' : 'Play'}</button>}
          <button type="button" onClick={player.skip} disabled={done} aria-label="Skip to the next point"><SkipForward size={15} /><span className="cp-wide">Skip</span></button>
          <button type="button" onClick={stop} disabled={done} aria-label="Stop the voiceover and show everything"><Square size={13} /><span className="cp-wide">Show all</span></button>
          <div className="cp-bars" aria-hidden="true">
            {Array.from({ length: bars }, (_, i) => <span key={i} className={done || i < seg ? 'cp-bar-done' : i === seg && walk === 'here' ? 'cp-bar-now' : undefined} />)}
          </div>
          <button type="button" onClick={toggleMute} aria-pressed={player.muted} aria-label={player.muted ? 'Unmute the voice' : 'Mute the voice'} title={player.muted ? 'Unmute' : 'Mute'}>
            {player.muted ? <VolumeX size={15} /> : <Volume2 size={15} />}</button>
          <button type="button" onClick={() => update({ captions: !settings.captions })} aria-pressed={settings.captions} aria-label="Subtitles" title="Subtitles"><Captions size={15} /></button>
          <span className="cp-badge" title="Stylised character and original script based on public sources">Dramatisation from public sources</span>
        </div>
      </section>

      {/* The investor's notepad: the decision on top, the facts as they are said, then questions and the call. */}
      <aside className="cp-pad" aria-label="Your notepad">
        <header className="cp-question">
          <strong>Would you invest?</strong>
          <span>{ask.terms}</span>
          <small>{ask.value.replace(/^v/, 'V')}</small>
        </header>
        <div className="cp-body">
          <details className="cp-deal" open>
            <summary>Deal sheet · what an angel checks</summary>
            <dl>{deal.rows.slice(2).map(r => <div key={r.label}><dt>{r.label}</dt><dd>{r.value}</dd></div>)}</dl>
            {deal.undisclosed.length > 0 && <p className="cp-deal-gaps"><b>Not disclosed:</b> {deal.undisclosed.join(', ')}. Price these unknowns in.</p>}
          </details>
          <span className="cp-pad-label">Your notepad · what they’ve said</span>
          <ol className="cp-notes" ref={notesRef} aria-label="Pitch summary">
            {pitch.cards.slice(0, settled).map((c, i) => <li key={c.key}>
              <motion.div layoutId={`ic-${i}`} className="cp-note" transition={glide}><Info card={c} /></motion.div>
            </li>)}
          </ol>
          {!done && toGo > 0 && <p className="cp-listening"><span className="cp-live cp-live-gold" aria-hidden="true" />
            {walk === 'here' ? `Listening… ${toGo} ${toGo === 1 ? 'part' : 'parts'} to go` : 'The founder is walking on…'}</p>}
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
      </aside>
      </LayoutGroup>
    </motion.div>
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
