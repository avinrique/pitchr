import { startups } from './startups.ts';
import { researchById } from './research.ts';
import { deck, deckById } from './deck.ts';
import { fictionalize } from './fictionalize.ts';
import { effectiveMultiple } from '../../shared/economy.mjs';

/**
 * Pitch Roulette's table content, under each startup's fictional identity (see data/startups/*.json).
 * Pre-decision text describes only what an investor could know at the time of the pitch.
 * Every statement comes from the sourced research in research.json.
 */

export interface RealCase {
  /** Short, at-pitch-time facts shown on the table. */
  problem: string;
  traction: string;
  risk: string;
  /** Three glossary terms the pitch teaches. */
  terms: [string, string, string];
  /** The evidence an investor could check before deciding, and three claims, one of which it supports. */
  evidence: string;
  reasons: [string, string, string];
  supported: 0 | 1 | 2;
  feedback: string;
  /** Founder's own words for the opening and the business case (used in answers). */
  business: string;
}

export const realCases: Record<string, RealCase> = Object.fromEntries(deck.map(d => [d.id, d.table]));

export interface RealPitchRow {
  id: number; startupId: string; name: string; sector: string; plateSector: string; stage: string; hook: string;
  problem: string; traction: string; team: string; ask: number; valuation: number; risk: string;
  multiple: number; downside: number; probability: number; terms: string[]; askLabel: string; equityLabel: string;
}

// [ask in rupees, pre-money in rupees] where reported; 0 when not reported.
export const askNumber: Record<string, [number, number]> = Object.fromEntries(deck.map(d => [d.id, d.ask]));

export const realRows: RealPitchRow[] = startups.map((s, id) => {
  const r = researchById(s.id)!;
  const c = realCases[s.id]!;
  const [ask, valuation] = askNumber[s.id]!;
  const m = r.goldStandard.multiplier;
  return {
    id, startupId: s.id, name: s.pitchName, sector: s.sector, plateSector: deckById(s.id)!.plateSector,
    stage: s.roundLabel, hook: s.teaser, problem: c.problem, traction: c.traction,
    team: 'Founders: ' + deckById(s.id)!.fictionalFounders.map(f => f.name).join(', ') + '.', ask, valuation, risk: c.risk,
    // Coins back per coin after later-round dilution (see shared/economy.mjs), not the headline rating.
    multiple: effectiveMultiple(m), downside: m === 0 ? 1 : 0, probability: m >= 1 ? 1 : 0, terms: [...c.terms],
    askLabel: s.askLabel, equityLabel: s.equityLabel,
  };
});

/** The real outcome, shown only after the hand settles, told under the fictional name. */
export function realStory(startupId: string) {
  const r = researchById(startupId)!;
  return fictionalize(startupId, `${r.whyGrewOrFailed} Status as of ${r.currentStatusAsOf}: ${r.currentStatus}`);
}
