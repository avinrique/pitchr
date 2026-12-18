import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { money } from './Home';
import './coin-balance.css';

interface Coin { id: number; x: number; y: number; dx: number; dy: number; delay: number }
let nextId = 0;

/** The header balance: counts up or down when a hand settles, and sends a shower of Gold Coins into the wallet on a win. */
export function CoinBalance({ value, anchor }: { value: number; anchor: React.RefObject<HTMLElement | null> }) {
  const [shown, setShown] = useState(value);
  const [mood, setMood] = useState<'' | 'up' | 'down'>('');
  const [coins, setCoins] = useState<Coin[]>([]);
  const previous = useRef(value);
  const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  useEffect(() => {
    const from = previous.current;
    previous.current = value;
    if (from === value) return;
    if (reduced || Math.abs(value - from) > 1_000_000) { setShown(value); return; }
    setMood(value > from ? 'up' : 'down');
    if (value > from && anchor.current) {
      const r = anchor.current.getBoundingClientRect();
      const tx = r.left + r.width / 2, ty = r.top + r.height / 2;
      const count = Math.min(10, 4 + Math.round((value - from) / 500));
      const sx = window.innerWidth / 2, sy = window.innerHeight * 0.55;
      setCoins(Array.from({ length: count }, (_, i) => {
        const x = sx + (Math.random() - 0.5) * 220, y = sy + (Math.random() - 0.5) * 120;
        return { id: nextId++, x, y, dx: tx - x, dy: ty - y, delay: i * 0.05 };
      }));
    }
    const start = performance.now(), duration = 1200;
    let frame = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - (1 - t) ** 3;
      setShown(Math.round(from + (value - from) * eased));
      if (t < 1) frame = requestAnimationFrame(tick);
      else window.setTimeout(() => { setMood(''); setCoins([]); }, 500);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, anchor, reduced]);

  return <>
    <span className="coin-balance" data-mood={mood || undefined}>{money(shown)}</span>
    {coins.length > 0 && createPortal(<div className="coin-shower" aria-hidden="true">
      {coins.map(c => <span key={c.id} className="coin-fly" style={{ left: c.x, top: c.y, '--dx': c.dx + 'px', '--dy': c.dy + 'px', animationDelay: c.delay + 's' } as React.CSSProperties}>🪙</span>)}
    </div>, document.body)}
  </>;
}
