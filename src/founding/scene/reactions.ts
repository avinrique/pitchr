import type { Reaction, SegmentKind } from '../types.ts';

export interface PanelInvestor {
  id: string;
  name: string;
  title: string;
}

/** Fictional AI investors on the panel. Original characters, not based on real people. */
export const panel: PanelInvestor[] = [
  { id: 'strategist', name: 'The Strategist', title: 'Thinks in markets' },
  { id: 'brand', name: 'The Brand Builder', title: 'Loves a good story' },
  { id: 'hawk', name: 'The Numbers Hawk', title: 'Wants the maths' },
  { id: 'optimist', name: 'The Tech Optimist', title: 'Backs bold ideas' },
];

export const reactionEmoji: Record<Reaction, string> = {
  nod: '👍', lean: '👀', tilt: '🤔', note: '📝', smile: '😊', brow: '😮', clap: '👏',
};

const alternatives: Record<SegmentKind, Reaction[]> = {
  greeting: ['smile', 'nod', 'smile', 'lean'],
  problem: ['nod', 'tilt', 'note', 'nod'],
  product: ['lean', 'brow', 'smile', 'tilt'],
  model: ['note', 'tilt', 'nod', 'note'],
  traction: ['brow', 'note', 'tilt', 'nod'],
  competition: ['tilt', 'note', 'nod', 'tilt'],
  ask: ['note', 'tilt', 'lean', 'note'],
  close: ['clap', 'nod', 'clap', 'smile'],
};

function hash(s: string) { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }

export interface PanelReaction { investor: number; reaction: Reaction; delay: number }

/**
 * Investor reactions for one segment. They depend only on the segment's content type
 * and a fixed seed, never on how the startup turned out, so they can't give the outcome away.
 */
export function reactionsFor(startupId: string, seg: number, kind: SegmentKind, lead: Reaction): PanelReaction[] {
  const h = hash(startupId + ':' + seg);
  const leader = h % panel.length;
  return panel.map((_, i) => {
    const pool = alternatives[kind];
    const reaction = i === leader ? lead : pool[(h >>> (i * 3)) % pool.length]!;
    const delay = 0.4 + ((h >>> (i * 5)) % 9) / 10;
    return { investor: i, reaction, delay };
  });
}
