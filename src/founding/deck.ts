import deckData from './gameDeck.json' with { type: 'json' };
import type { Look, VoiceProfile } from './types.ts';
import type { ShortPitch } from './shortPitches.ts';
import type { RealCase } from './realDeck.ts';

/**
 * The fictional layer the game shows. Generated from data/startups/*.json by scripts/build-startups.mjs:
 * edit those files, then run `npm run build:data`. Real names live only in research.json and the PDF.
 */
export type KeyNumber = 'valuation' | 'marketSize' | 'revenue' | 'burnRate' | 'runway' | 'traction' | 'unitEconomics';
export const keyNumberLabels: Record<KeyNumber, string> = {
  valuation: 'Valuation', marketSize: 'Market size', revenue: 'Revenue', burnRate: 'Burn rate', runway: 'Runway',
  traction: 'Traction', unitEconomics: 'Unit economics',
};
export interface FictionalFounder { name: string; role: string; background: string }
export interface DeckEntry {
  id: string;
  order: number;
  fictionalName: string;
  fictionalFounders: FictionalFounder[];
  /** Real names the game must never show (checked by the build script and tests). */
  aliases: string[];
  era: 'past' | 'current';
  pitchYear: number;
  city: string;
  sector: string;
  plateSector: string;
  teaser: string;
  roundLabel: string;
  askLabel: string;
  equityLabel: string;
  color: string;
  emoji: string;
  voice: VoiceProfile;
  /** [ask, pre-money] in rupees; 0 when not reported. */
  ask: [number, number];
  pitch: ShortPitch;
  table: RealCase;
  /** The founder's sourced answers to the investor questions in interviewScript.ts. */
  answers: Record<string, { say: string; note?: string }>;
  /** Three angel-investor deal checks (see investorCases.ts). */
  dealChecks: { term: string; prompt: string; options: [string, string, string]; answer: 0 | 1 | 2; explanation: string }[];
  character: { id: string; image: string; look: Look; artStatus?: string };
  /** Pitch-time investor numbers, each sourced; "Not publicly disclosed" when no source reports it. */
  keyNumbers: Record<KeyNumber, { value: string; status: 'reported' | 'estimate' | 'not-disclosed'; source: string }>;
}

export const deck = deckData as unknown as DeckEntry[];
export const deckById = (id: string) => deck.find(d => d.id === id);
