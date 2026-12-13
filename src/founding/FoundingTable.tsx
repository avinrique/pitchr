import { Component, lazy, Suspense, useCallback, useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import { startups } from './startups.ts';
import { startupFace } from './cardPrint.ts';
import type { Decision } from './Timeline.tsx';
import type { PitchCardSlot, PitchTableProps } from '../PitchCardScene';
import '../playable-wheel.css';
import '../roulette-desk.css';
import '../pitch-table.css';
import '../investor-desk.css';

const PlayableWheel = lazy(() => import('../PlayableWheel'));

class Boundary extends Component<{ children: ReactNode; failed: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.failed(); }
  render() { return this.state.failed ? null : this.props.children; }
}

const ids = startups.map((_, i) => i);

interface Props {
  suspended: boolean;
  progress: Record<string, Decision>;
  onOpen: (id: string) => void;
}

/** The Pitch Roulette table, with the dealer dealing eight real startup cards. */
export function FoundingTable({ suspended, progress, onOpen }: Props) {
  const [renderer, setRenderer] = useState<'loading' | 'live' | 'fallback'>('loading');
  const [slots, setSlots] = useState<PitchCardSlot[]>([]);
  const [highlighted, highlight] = useState<number | null>(null);
  const ready = useCallback(() => setRenderer(v => (v === 'fallback' ? v : 'live')), []);
  const unavailable = useCallback(() => setRenderer('fallback'), []);
  const [freshDeal] = useState(() => Object.keys(progress).length === 0);

  useEffect(() => {
    if (renderer !== 'loading' || suspended) return;
    const t = window.setTimeout(unavailable, 9000);
    return () => clearTimeout(t);
  }, [renderer, suspended, unavailable]);

  const printFace = useCallback((id: number, _i: number, status: '' | 'Invested' | 'Passed') => startupFace(startups[id]!, status), []);
  const stamps = useMemo(() => {
    const out: Record<number, 'Invested' | 'Passed'> = {};
    startups.forEach((s, i) => { if (progress[s.id]) out[i] = progress[s.id] === 'invest' ? 'Invested' : 'Passed'; });
    return out;
  }, [progress]);
  const open = useCallback((i: number) => { const s = startups[i]; if (s) onOpen(s.id); }, [onOpen]);
  const canPick = useCallback(() => !suspended, [suspended]);

  const cards: PitchTableProps = useMemo(() => ({
    ids, revealed: [], decisions: [], animateDeal: freshDeal, flipping: null, highlighted,
    onPick: open, canPick, onLayout: setSlots, onDealComplete: ready, printFace, stamps,
  }), [freshDeal, highlighted, open, canPick, ready, printFace, stamps]);

  const projected = renderer === 'live' && slots.length === ids.length;

  return (
    <div className="felt-board fs-felt">
      <div className="table-room deal-stage" data-renderer={renderer} data-projected={projected}>
        {!suspended && renderer !== 'fallback' && (
          <Boundary failed={unavailable}><Suspense fallback={null}>
            <PlayableWheel spin={null} selected={null} onSelect={() => {}} ready={renderer === 'live'} onReady={ready} unavailable={unavailable} cards={cards} />
          </Suspense></Boundary>
        )}
        {renderer !== 'live' && <div className="card-table-felt" aria-hidden="true" />}
        {projected && (
          <div className="deck-targets" role="group" aria-label="Startup pitch cards">
            {slots.map(slot => {
              const s = startups[slot.id]!;
              const style = { left: slot.x * 100 + '%', top: slot.y * 100 + '%', width: slot.width * 100 + '%', height: slot.height * 100 + '%' } as CSSProperties;
              return <button key={slot.id} type="button" className="dealt-target" style={style} disabled={suspended}
                aria-label={`Hear the ${s.pitchName} pitch${progress[s.id] ? `, ${progress[s.id] === 'invest' ? 'invested' : 'passed'}` : ''}`}
                onPointerEnter={() => highlight(slot.id)} onPointerLeave={() => highlight(null)} onFocus={() => highlight(slot.id)} onBlur={() => highlight(null)}
                onClick={() => open(slot.id)} />;
            })}
          </div>
        )}
        {renderer === 'fallback' && (
          <div className="fs-flat-deck" role="group" aria-label="Startup pitch cards">
            {startups.map((s, i) => (
              <button key={s.id} type="button" className="fs-flat-card" style={{ '--brand': s.color } as CSSProperties} onClick={() => open(i)}>
                <span aria-hidden="true">{s.emoji}</span><strong>{s.pitchName}</strong>
                <small>{progress[s.id] ? (progress[s.id] === 'invest' ? '✓ Invested' : '– Passed') : s.roundLabel}</small>
              </button>
            ))}
          </div>
        )}
        <div className="table-seat" aria-hidden="true"><b>D</b><span>Dealer</span></div>
      </div>
    </div>
  );
}
