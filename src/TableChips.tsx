import { sfx } from './sfx';
import type { CSSProperties } from 'react';
import { money } from './Home';
import './table-chips.css';

const standardChips = [100, 250, 500];
const maxLayers = 6;
type ChipTone = 'jade' | 'claret' | 'sapphire';
export type ChipFlight = 'place' | 'return' | 'loss' | 'win';

function toneFor(value: number): ChipTone {
  const leading = value / 10 ** Math.floor(Math.log10(value));
  return leading < 2 ? 'jade' : leading < 5 ? 'claret' : 'sapphire';
}

function chipValue(value: number) {
  if (value >= 1000 && value % 1000 === 0) return value / 1000 + 'k';
  return String(value);
}

// Try the larger chips first, exchanging one for smaller chips when needed
// (e.g. $40k is four $10k chips). Limit work and height for large saved stakes.
function visibleChips(amount: number, denominations: readonly number[]) {
  const values = [...new Set(denominations.filter(v => Number.isSafeInteger(v) && v > 0))].sort((a, b) => b - a);
  const layers: number[] = [];
  function makeChange(left: number, index: number): boolean {
    if (left === 0) return true;
    if (index === values.length || layers.length === maxLayers) return false;
    const value = values[index];
    const count = Math.min(Math.floor(left / value), maxLayers - layers.length);
    for (let n = count; n >= 0; n--) {
      const previousLength = layers.length;
      for (let i = 0; i < n; i++) layers.push(value);
      if (makeChange(left - n * value, index + 1)) return true;
      layers.length = previousLength;
    }
    return false;
  }
  if (makeChange(amount, 0)) return layers;
  // A manually entered or restored amount can include change outside the tray.
  let remaining = amount;
  for (const value of values) {
    while (remaining >= value && layers.length < maxLayers) {
      layers.push(value);
      remaining -= value;
    }
  }
  if (remaining > 0 && layers.length < maxLayers) layers.push(remaining);
  return layers;
}

export function DenominationChip({ amount }: { amount: number }) {
  return <span aria-hidden="true" className="table-chip-disc table-chip-denomination" data-tone={toneFor(amount)}>
    <span className="table-chip-face">{chipValue(amount)}</span>
  </span>;
}

export function ChipStack({ amount, denominations = standardChips }: { amount: number; denominations?: readonly number[] }) {
  if (!Number.isFinite(amount) || amount <= 0) return null;
  const layers = visibleChips(amount, denominations);
  return <span className="table-chip-stack" role="img" aria-label={money(amount) + ' in chips'}>
    <span className="table-chip-pile" aria-hidden="true" style={{ '--layers': layers.length } as CSSProperties}>
      {layers.map((value, level) => <span key={level} className="table-chip-disc" data-tone={toneFor(value)}
        style={{ '--level': level } as CSSProperties}><span className="table-chip-face"/></span>)}
    </span>
    <span className="table-chip-total" aria-hidden="true">{chipValue(amount)}</span>
  </span>;
}

export function flyChips(board: HTMLElement, from: HTMLElement, to: HTMLElement, amount: number,
  kind: ChipFlight, options: { delay?: number } = {}): () => void {
  const noop = () => {};
  const view = board.ownerDocument.defaultView;
  if (!view || typeof board.animate !== 'function' || view.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    || !Number.isFinite(amount) || amount <= 0) return noop;
  window.setTimeout(sfx.chip, options.delay ?? 0);

  const room = board.getBoundingClientRect();
  if (!room.width || !room.height || !board.offsetWidth || !board.offsetHeight) return noop;
  const scaleX = board.offsetWidth / room.width;
  const scaleY = board.offsetHeight / room.height;
  function center(element: HTMLElement) {
    const rect = element.getBoundingClientRect();
    return {
      x: (rect.left + rect.width / 2 - room.left) * scaleX - board.clientLeft + board.scrollLeft,
      y: (rect.top + rect.height / 2 - room.top) * scaleY - board.clientTop + board.scrollTop,
    };
  }
  const start = center(from);
  const end = center(to);
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const distance = Math.hypot(dx, dy);
  if (distance < 1) return noop;
  const lift = Math.min(39, distance * .18);
  const duration = Math.round(Math.min(720, Math.max(410, distance * .54 + 340)));
  const chips = kind === 'place' ? [amount] : visibleChips(amount, standardChips);
  const animations = new Map<Animation, HTMLElement>();
  for (const [index, value] of chips.entries()) {
    const token = board.ownerDocument.createElement('span');
    token.className = 'table-chip-disc table-chip-flight';
    token.dataset.tone = toneFor(value);
    token.dataset.flight = kind;
    token.setAttribute('aria-hidden', 'true');
    token.style.left = start.x + 'px';
    token.style.top = start.y + 'px';
    const face = board.ownerDocument.createElement('span');
    face.className = 'table-chip-face';
    token.append(face);
    board.append(token);
    const spread = (index % 3 - 1) * 6;
    const animation = token.animate([
      { transform: 'translate(0, 0) scale(.86)', opacity: 0 },
      { offset: .08, opacity: 1 },
      { offset: .53, transform: `translate(${dx * .53 + spread}px, ${dy * .53 - lift}px) rotate(${10 + index * 6}deg) scale(1.13)`, opacity: 1 },
      { transform: `translate(${dx}px, ${dy}px) rotate(${24 + index * 8}deg) scale(.88)`, opacity: 1 },
    ], { duration, delay: Math.max(0, options.delay ?? 0) + index * 62, easing: 'cubic-bezier(.28,.1,.32,1)', fill: 'backwards' });
    animations.set(animation, token);
    animation.onfinish = animation.oncancel = () => {
      token.remove();
      animations.delete(animation);
    };
  }
  return () => {
    for (const [animation, token] of animations) {
      token.remove();
      animation.cancel();
    }
    animations.clear();
  };
}
