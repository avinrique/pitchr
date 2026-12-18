import { Component, lazy, Suspense, useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { animate, useReducedMotion } from 'framer-motion';
import { SkipForward, Spade } from 'lucide-react';
import './intro.css';

const CasinoScene = lazy(() => import('./CasinoScene'));
const REVEAL_AT = 9.45;
const REVEAL_DURATION = .75;

class SceneBoundary extends Component<{ children: ReactNode; onFallback: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onFallback(); }
  render() {
    return this.state.failed ? <div className="intro-fallback" aria-hidden="true"><i /><i /><i /></div> : this.props.children;
  }
}

export function Intro({ onDone, shell }: { onDone: () => void; shell: RefObject<HTMLDivElement | null> }) {
  const reduce = useReducedMotion();
  const [scene, setScene] = useState<'loading' | 'ready' | 'fallback'>('loading');
  const visual = useRef<HTMLDivElement>(null);
  const sceneReady = useCallback((ready: boolean) => { if (ready) setScene('ready'); }, []);
  const sceneFailed = useCallback(() => setScene('fallback'), []);

  useEffect(() => {
    function skip(event: KeyboardEvent) {
      if (!event.metaKey && !event.ctrlKey && !event.altKey) event.preventDefault();
      onDone();
    }
    window.addEventListener('keydown', skip);
    return () => window.removeEventListener('keydown', skip);
  }, [onDone]);

  useEffect(() => {
    const screen = visual.current;
    const page = shell.current;
    if (!screen || !page) return;
    let stop: (() => void) | undefined;
    function reveal() {
      if (!screen || !page) return;
      const wheel = page.querySelector('.wheel-center')?.getBoundingClientRect();
      const { width, height } = screen.getBoundingClientRect();
      const x = wheel ? wheel.left + wheel.width / 2 : 0;
      const y = wheel ? wheel.top + wheel.height / 2 : 0;
      const wheelInView = wheel && x > 24 && x < width - 24 && y > 24 && y < height - 24;
      if (reduce || scene !== 'ready' || !wheelInView) {
        const fade = animate(screen, { opacity: [1, 0] }, { duration: reduce ? .25 : .45, onComplete: onDone });
        stop = () => fade.stop();
        return;
      }

      // Align the playable wheel's hub with the center of the macro card shot,
      // then move the opening and the real page to the wheel's settled position.
      const dx = width / 2 - x;
      const dy = height / 2 - y;
      const radius = Math.hypot(Math.max(x, width - x), Math.max(y, height - y)) + 36;
      const paint = (progress: number) => {
        const remaining = 1 - progress;
        page.style.transform = `translate3d(${dx * remaining}px, ${dy * remaining}px, 0)`;
        screen.style.setProperty('--iris-x', `${x + dx * remaining}px`);
        screen.style.setProperty('--iris-y', `${y + dy * remaining}px`);
        screen.style.setProperty('--iris-radius', `${radius * progress}px`);
      };
      paint(0);
      screen.classList.add('is-revealing');
      const iris = animate(0, 1, { duration: REVEAL_DURATION, ease: [.32, .03, .35, 1],
        onUpdate: paint, onComplete: () => { page.style.removeProperty('transform'); onDone(); } });
      stop = () => { iris.stop(); page.style.removeProperty('transform'); };
    }
    const delay = reduce ? 480 : scene === 'ready' ? REVEAL_AT * 1000 : scene === 'fallback' ? 2500 : 7500;
    const timer = window.setTimeout(reveal, delay);
    return () => { window.clearTimeout(timer); stop?.(); };
  }, [onDone, reduce, scene, shell]);

  return <section className="intro" aria-label="Pitch Roulette introduction" onClick={onDone}>
    <div ref={visual} className={`intro-screen intro-screen--${reduce ? 'short' : scene}`}>
      {!reduce && <SceneBoundary onFallback={sceneFailed}>
        <Suspense fallback={null}><CasinoScene onReady={sceneReady} /></Suspense>
      </SceneBoundary>}
      <div className="intro-curtain" aria-hidden="true" />
      <div className="intro-lockup">
        <span className="intro-emblem" aria-hidden="true"><Spade size={35} strokeWidth={1.1} /></span>
        <span className="intro-kicker">Angel Investor Academy</span>
        <h2>Pitch Roulette</h2>
        {!reduce && scene === 'loading' && <span className="intro-status" role="status">Loading the table…</span>}
      </div>
    </div>
    <button autoFocus className="intro-skip" onClick={event => {
      event.stopPropagation();
      onDone();
    }}>Skip intro <SkipForward size={15} aria-hidden="true" /></button>
  </section>;
}
