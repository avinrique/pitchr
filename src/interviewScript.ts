import type { Pitch } from './data.ts';
import { realCases } from './founding/realDeck.ts';
import { deck } from './founding/deck.ts';

/**
 * What an angel investor asks before writing a cheque. You get three questions per founder, so choose
 * the ones that matter most for this deal.
 *
 * Every answer uses only what was public at the time of the pitch (see founding/research.json).
 * Where a number was never reported, the founder does not make one up: the note says it is unknown,
 * which is itself something an investor has to weigh.
 */
export const interviewLimit = 3;
export const questions = {
  market: 'How big is your market, and is it growing?',
  revenue: 'What do you earn today, and how do you make money?',
  customers: 'How do you win customers, and do they come back?',
  moat: 'Why can’t a bigger competitor just copy you?',
  team: 'Why is your team the one to pull this off?',
  runway: 'What is your burn, and how long will this money last?',
  valuation: 'What valuation are you asking, and how do I make 10×?',
  exit: 'What is the biggest risk, and how would I ever exit?',
} as const;
export type Question = keyof typeof questions;
export const isQuestion = (value: unknown): value is Question => typeof value === 'string' && Object.hasOwn(questions, value);

/** What each question tests, shown under it so players learn why it matters. */
export const questionTopic: Record<Question, string> = {
  market: 'Market size and growth',
  revenue: 'Revenue and business model',
  customers: 'Acquisition and retention',
  moat: 'Competitive advantage',
  team: 'Founder experience',
  runway: 'Burn and runway',
  valuation: 'Valuation and return',
  exit: 'Risk and exit',
};

export interface Answer {
  /** What the founder says aloud. */
  say: string;
  /** The investor's caveat: what is unverified or missing. Shown, not spoken. */
  note?: string;
}

/** Sourced answers per startup, under its fictional identity. They live in data/startups/*.json (game.answers). */
const answers: Record<string, Record<Question, Answer>> = Object.fromEntries(
  deck.map(d => [d.id, d.answers as Record<Question, Answer>]));

function realTerms(pitch: Pitch) {
  return pitch.equityLabel && !/not/i.test(pitch.equityLabel)
    ? `We’re asking for ${pitch.askLabel} for ${pitch.equityLabel} equity. A smaller check buys a proportional share.`
    : `We’re raising ${pitch.askLabel === 'Undisclosed' ? 'an amount that has not been disclosed' : pitch.askLabel}. The equity in this round has not been publicly reported.`;
}
export function openingPitch(pitch: Pitch) {
  return 'We are the team behind ' + pitch.name + '. ' + pitch.problem + ' ' + pitch.traction + ' ' + realTerms(pitch);
}
export function founderAnswer(pitch: Pitch, question: Question): Answer {
  const real = pitch.startupId ? answers[pitch.startupId]?.[question] : undefined;
  if (real) return real;
  const fallback = pitch.startupId ? realCases[pitch.startupId] : undefined;
  return { say: fallback?.business ?? pitch.traction, note: 'No sourced answer to this question.' };
}
export const founderReply = (pitch: Pitch, question: Question) => founderAnswer(pitch, question).say;
