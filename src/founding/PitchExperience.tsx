import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Captions, CaptionsOff, FastForward, Pause, Play, RotateCcw, SkipForward, Sparkles, Volume2, VolumeX, X } from 'lucide-react';
import type { StartupGame } from './types.ts';
import { segmentTitle } from './startups.ts';
import { researchById } from './research.ts';
import { usePitchPlayer } from './usePitchPlayer.ts';
import { splitWords } from './voice.ts';
import { useSettings, webglAvailable } from './settings.ts';
import { panel, reactionEmoji, reactionsFor } from './scene/reactions.ts';
import { Timeline, type Decision } from './Timeline.tsx';
import { FlatStage } from './FlatStage.tsx';
import './founding.css';

const PitchRoomScene = lazy(() => import('./scene/PitchRoomScene.tsx').then(m => ({ default: m.PitchRoomScene })));

export interface PitchEndApi {
  /** Have the founder say a line aloud, with lip sync and subtitles. */
  say: (text: string) => void;
  replay: () => void;
}

interface Props {
  startup: StartupGame;
  onExit: () => void;
  /** Called after the reveal with the player's decision. */
  onDecided?: (decision: Decision) => void;
  /** Replaces the Invest / Pass step, for example with Pitch Roulette's questions and reserve button. */
  renderEnd?: (api: PitchEndApi) => ReactNode;
  /** Label for the close button. */
  exitLabel?: string;
  /** Open with the pitch already finished, for founders the player has already heard. */
  startFinished?: boolean;
}

export function PitchExperience({ startup, onExit, onDecided, renderEnd, exitLabel = 'Leave the pitch room', startFinished = false }: Props) {
  const [settings, update] = useSettings();
  const player = usePitchPlayer(startup, settings.muted);
  const [stage, setStage] = useState<'enter' | 'pitch' | 'after'>(settings.reducedMotion ? 'pitch' : 'enter');
  const [decision, setDecision] = useState<Decision | null>(null);
  const [showTimeline, setShowTimeline] = useState(false);
  const has3d = useMemo(webglAvailable, []);
  const motionLevel = settings.reducedMotion ? 0 : 1;
  const started = useRef(false);
  const timelineRef = useRef<HTMLDivElement>(null);
  const research = researchById(startup.id);

  const begin = () => {
    if (started.current) return;
    started.current = true;
    setStage('pitch');
    window.setTimeout(() => player.play(), settings.reducedMotion ? 150 : 350);
  };

  useEffect(() => {
    if (startFinished) { started.current = true; setStage('pitch'); player.finish(); return; }
    if (!has3d || settings.reducedMotion) begin();
    /* eslint-disable-next-line react-hooks/exhaustive-deps */
  }, []);
  useEffect(() => { update({ muted: player.muted }); }, [player.muted, update]);
  useEffect(() => { if (showTimeline) timelineRef.current?.querySelector<HTMLElement>('h2')?.focus(); }, [showTimeline]);

  // Keyboard: space play/pause, arrow right skip, m mute.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest('button, a, input, summary')) return;
      if (e.key === ' ') { e.preventDefault(); player.status === 'playing' ? player.pause() : player.play(); }
      if (e.key === 'ArrowRight') player.skip();
      if (e.key.toLowerCase() === 'm') player.toggleMute();
      if (e.key === 'Escape') onExit();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [player, onExit]);

  const decide = (d: Decision) => {
    setDecision(d);
    setStage('after');
    window.setTimeout(() => setShowTimeline(true), settings.reducedMotion ? 0 : 900);
  };

  const words = splitWords(player.lineText);
  const segment = player.segment;
  const reactions = player.status === 'playing' || player.status === 'paused'
    ? reactionsFor(startup.id, player.pos.seg, segment.kind, segment.reaction) : [];

  return (
    <div className="fs-room" data-reduced={settings.reducedMotion || undefined}>
      <div className="fs-stage" aria-hidden="true">
        {has3d ? (
          <Suspense fallback={<div className="fs-loading">Setting up the pitch room…</div>}>
            <PitchRoomScene startup={startup} seg={player.pos.seg} status={player.status} live={player.live}
              motion={motionLevel} stage={stage} mood={decision === 'invest' ? 'happy' : 'earnest'} onArrived={begin} />
          </Suspense>
        ) : <FlatStage startup={startup} seg={player.pos.seg} live={player.live} />}
      </div>

      <header className="fs-room-top">
        <div className="fs-room-title">
          <span className="fs-fin" aria-hidden="true" />
          <div><span className="fs-eyebrow">{startup.roundLabel}</span><h2>{startup.pitchName}</h2></div>
        </div>
        <span className="fs-badge" title="Stylised character and original script based on public sources">Dramatisation</span>
        <button className="fs-icon-btn" onClick={onExit} aria-label={exitLabel}><X size={20} /></button>
      </header>

      {stage !== 'after' && (
        <nav className="fs-chips" aria-label="Pitch sections">
          {startup.segments.map((s, i) => (
            <button key={s.kind} className="fs-chip" data-state={i < player.pos.seg || player.status === 'done' ? 'done' : i === player.pos.seg && stage === 'pitch' ? 'now' : 'next'}
              onClick={() => { started.current = true; setStage('pitch'); player.jump(i); }} aria-current={i === player.pos.seg ? 'step' : undefined}>
              {segmentTitle[s.kind]}
            </button>
          ))}
        </nav>
      )}

      <div className="fs-reactions" aria-hidden="true">
        <AnimatePresence>
          {reactions.map(r => (
            <motion.div key={`${player.pos.seg}-${r.investor}`} className={`fs-react fs-react-${r.investor}`}
              initial={{ scale: 0.4, opacity: 0, y: 10 }} animate={{ scale: 1, opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.6 }}
              transition={{ delay: settings.reducedMotion ? 0 : r.delay, type: 'spring', stiffness: 380, damping: 20 }}>
              <span>{reactionEmoji[r.reaction]}</span><small>{panel[r.investor]!.name}</small>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      <div className="fs-bottom">
        {stage === 'enter' && (
          <div className="fs-subtitle fs-narrator">
            <p>The doors open. A founder walks into the pitch room…</p>
            <button className="fs-text-btn" onClick={begin}>Skip intro</button>
          </div>
        )}

        {stage === 'pitch' && player.status !== 'done' && settings.captions && (
          <div className="fs-subtitle" aria-live="polite">
            <span className="fs-speaker">The {startup.pitchName} team <em>· dramatised</em></span>
            <p>{words.length ? words.map((w, i) => (
              <span key={i} className={i < player.pos.word ? 'fs-said' : i === player.pos.word ? 'fs-saying' : undefined}>{w.word} </span>
            )) : ' '}</p>
          </div>
        )}

        {stage === 'pitch' && player.status === 'done' && player.aside && settings.captions && (
          <div className="fs-subtitle" aria-live="polite">
            <span className="fs-speaker">The {startup.pitchName} team <em>· dramatised</em></span>
            <p>{splitWords(player.aside.text).map((w, i) => (
              <span key={i} className={i < player.aside!.word ? 'fs-said' : i === player.aside!.word ? 'fs-saying' : undefined}>{w.word} </span>
            ))}</p>
          </div>
        )}

        {stage === 'pitch' && player.status === 'done' && renderEnd && renderEnd({ say: player.say, replay: player.replay })}

        {stage === 'pitch' && player.status === 'done' && !decision && !renderEnd && (
          <motion.div className="fs-decide" initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }}>
            <p className="fs-eyebrow">Your call, investor</p>
            <h3>Would you back {startup.pitchName}?</h3>
            <p className="fs-muted">Ask: {startup.askLabel} · Equity: {startup.equityLabel}. The outcome is revealed only after you decide.</p>
            <div className="fs-decide-row">
              <button className="fs-btn fs-btn-pass" onClick={() => decide('pass')}>I’m out</button>
              <button className="fs-btn fs-btn-invest" onClick={() => decide('invest')}><Sparkles size={18} /> Invest</button>
            </div>
            <button className="fs-text-btn" onClick={player.replay}>Watch the pitch again</button>
          </motion.div>
        )}

        {stage !== 'after' && (
          <div className="fs-controls" role="toolbar" aria-label="Pitch playback">
            <button className="fs-icon-btn" onClick={() => { started.current = true; setStage('pitch'); player.replay(); }} aria-label="Replay pitch"><RotateCcw size={18} /></button>
            {player.status === 'playing'
              ? <button className="fs-icon-btn fs-primary" onClick={player.pause} aria-label="Pause"><Pause size={20} /></button>
              : <button className="fs-icon-btn fs-primary" onClick={() => { if (stage === 'enter') begin(); else player.play(); }} aria-label={player.status === 'done' ? 'Play again' : 'Play'}><Play size={20} /></button>}
            <button className="fs-icon-btn" onClick={() => { if (stage === 'enter') begin(); else player.skip(); }} aria-label="Skip to next section"><SkipForward size={18} /></button>
            <button className="fs-icon-btn" onClick={() => { started.current = true; setStage('pitch'); player.finish(); }} aria-label="Skip to decision"><FastForward size={18} /></button>
            <button className="fs-icon-btn" onClick={player.toggleMute} aria-pressed={player.muted} aria-label={player.muted ? 'Unmute voice' : 'Mute voice'}>
              {player.muted ? <VolumeX size={18} /> : <Volume2 size={18} />}</button>
            <button className="fs-icon-btn" onClick={() => update({ captions: !settings.captions })} aria-pressed={settings.captions} aria-label="Subtitles">
              {settings.captions ? <Captions size={18} /> : <CaptionsOff size={18} />}</button>
            <label className="fs-toggle"><input type="checkbox" checked={settings.reducedMotion} onChange={e => update({ reducedMotion: e.target.checked })} /> Reduce motion</label>
          </div>
        )}
        {stage === 'pitch' && player.voicesReady && !player.muted && player.status === 'playing' && !player.voiceName && (
          <p className="fs-hint">No voice is installed on this device, so the pitch plays with subtitles only.</p>
        )}
      </div>

      {showTimeline && decision && research && (
        <div className="fs-sheet" ref={timelineRef} role="dialog" aria-modal="true" aria-label="What really happened">
          <Timeline startup={startup} research={research} decision={decision} onDone={() => { onDecided?.(decision); onExit(); }} />
        </div>
      )}
    </div>
  );
}
