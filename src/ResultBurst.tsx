import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { sfx } from './sfx';
import './result-burst.css';

const reduced = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const colours = ['#f5c542', '#ffdf7e', '#e08a1e', '#3fbf8f', '#ffffff'];

/**
 * A short win or loss moment when results land: a big "+1,200 coins" with confetti for a win,
 * a red shake for a loss. It plays once, then gets out of the way. Reduced motion shows the text only.
 */
export function ResultBurst({ net, label, sound = true }: { net: number; label?: string; sound?: boolean }) {
  const [show, setShow] = useState(true);
  const mood = net > 0 ? 'win' : net < 0 ? 'loss' : 'even';
  useEffect(() => {
    if (sound) (mood === 'win' ? sfx.win : mood === 'loss' ? sfx.loss : sfx.even)();
    const t = window.setTimeout(() => setShow(false), reduced() ? 1400 : 2200);
    return () => window.clearTimeout(t);
  }, [mood, sound]);
  if (!show) return null;
  const pieces = mood === 'win' && !reduced() ? Array.from({ length: 16 }, (_, i) => i) : [];
  return createPortal(<div className="rb-layer" data-mood={mood} aria-hidden="true">
    {pieces.map(i => <i key={i} className="rb-confetti" style={{
      left: `${(i * 37) % 100}%`, background: colours[i % colours.length],
      animationDelay: `${(i % 9) * 0.04}s`, '--drift': `${((i * 53) % 120) - 60}px`, '--spin': `${(i * 97) % 720}deg`,
    } as React.CSSProperties} />)}
    <div className="rb-card">
      <strong>{net > 0 ? '+' : ''}{net.toLocaleString('en-IN')} coins</strong>
      <span>{label ?? (mood === 'win' ? 'Good call!' : mood === 'loss' ? 'Tough break' : 'Broke even')}</span>
    </div>
  </div>, document.body);
}
