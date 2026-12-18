import type { StartupGame } from './types.ts';
import { segmentsFor } from './shortPitches.ts';
import { deck } from './deck.ts';

/**
 * Dramatised pitches under fictional identities. Every figure a founder says is taken from the sourced research
 * in research.json, as reported at or near the time of the pitch. The real company and founders are never named
 * in play; the deck itself lives in data/startups/*.json (see deck.ts).
 */
export const startups: StartupGame[] = deck.map(d => ({
  id: d.id,
  pitchName: d.fictionalName,
  era: d.era,
  pitchYear: d.pitchYear,
  city: d.city,
  sector: d.sector,
  teaser: d.teaser,
  roundLabel: d.roundLabel,
  askLabel: d.askLabel,
  equityLabel: d.equityLabel,
  color: d.color,
  emoji: d.emoji,
  character: d.character.look,
  portrait: d.character.image,
  voice: d.voice,
  segments: segmentsFor(d.id),
}));

export const startupById = (id: string) => startups.find(s => s.id === id);

export const segmentTitle: Record<string, string> = {
  greeting: 'Hello', problem: 'Problem', product: 'Product', model: 'Model',
  traction: 'Traction', competition: 'Competition', ask: 'Ask', close: 'Close',
};
