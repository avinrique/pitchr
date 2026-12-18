import type { Gesture, Segment } from './types.ts';
import { deck } from './deck.ts';

/**
 * Short, hook-first pitches. The founder opens with a hook, then says one short line per
 * info card. Each card pops out as it is said and settles into the card grid.
 *
 * Every fact is taken from research.json. The scripts live in data/startups/*.json. "Market" lines are
 * qualitative unless a market-size figure was verified.
 */

export type CardKey = 'name' | 'problem' | 'solution' | 'audience' | 'model' | 'market' | 'usp' | 'ask';

export interface InfoCard {
  key: CardKey;
  /** What the card shows: a few words. */
  value: string;
  /** What the founder says as the card pops out: one short line. */
  say: string;
  /** Shown as a small note on the card when the fact is a claim or weakly sourced. */
  note?: string;
}

export interface ShortPitch {
  hook: string;
  cards: InfoCard[];
  close: string;
}

export const cardMeta: Record<CardKey, { label: string; icon: string; gesture: Gesture }> = {
  name: { label: 'Startup', icon: '🏷️', gesture: 'namaste' },
  problem: { label: 'Problem', icon: '😩', gesture: 'open' },
  solution: { label: 'Solution', icon: '💡', gesture: 'present' },
  audience: { label: 'Who it’s for', icon: '🎯', gesture: 'point' },
  model: { label: 'Business model', icon: '💰', gesture: 'count' },
  market: { label: 'Market', icon: '🌏', gesture: 'open' },
  usp: { label: 'Why us', icon: '⭐', gesture: 'chest' },
  ask: { label: 'The ask', icon: '🤝', gesture: 'present' },
};

export const shortPitches: Record<string, ShortPitch> = Object.fromEntries(deck.map(d => [d.id, d.pitch]));

/** The spoken pitch: the hook, one short line per card, then a closing line. */
export function segmentsFor(id: string): Segment[] {
  const p = shortPitches[id];
  if (!p) throw new RangeError(`No pitch for ${id}`);
  const hook: Segment = { kind: 'greeting', lines: [p.hook], gesture: 'wave', expression: 'happy', reaction: 'smile', slide: { icon: '✨', headline: 'Hook', bullets: [] } };
  const cards: Segment[] = p.cards.map((c, i) => ({
    kind: 'product', card: i, lines: [c.say], gesture: cardMeta[c.key].gesture, expression: 'confident', reaction: 'nod',
    slide: { icon: cardMeta[c.key].icon, headline: cardMeta[c.key].label, bullets: [c.value], caveat: c.note },
  }));
  const close: Segment = { kind: 'close', lines: [p.close], gesture: 'namaste', expression: 'happy', reaction: 'clap', slide: { icon: '🙏', headline: 'Thank you', bullets: [] } };
  return [hook, ...cards, close];
}
