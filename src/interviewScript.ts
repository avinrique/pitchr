import type { Pitch } from './data.ts';
import { realCases } from './founding/realDeck.ts';

export const interviewLimit = 3;
export const questions = {
  returns: 'How could I make money on this deal?',
  demand: 'What proof do you have that customers want this?',
  evidence: 'What would I find if I checked your numbers?',
  risk: 'What could put my investment at risk?',
  terms: 'What ownership would this round buy?',
} as const;
export type Question = keyof typeof questions;
export const isQuestion = (value: unknown): value is Question => typeof value === 'string' && Object.hasOwn(questions, value);


function realTerms(pitch: Pitch) {
  return pitch.equityLabel && !/not/i.test(pitch.equityLabel)
    ? `We’re asking for ${pitch.askLabel} for ${pitch.equityLabel} equity. A smaller check buys a proportional share.`
    : `We’re raising ${pitch.askLabel === 'Undisclosed' ? 'an amount that has not been disclosed' : pitch.askLabel}. The equity in this round has not been publicly reported.`;
}
export function openingPitch(pitch: Pitch) {
  return 'We are the team behind ' + pitch.name + '. ' + pitch.problem + ' ' + pitch.traction + ' ' + realTerms(pitch);
}
export function founderReply(pitch: Pitch, question: Question) {
  const real = pitch.startupId ? realCases[pitch.startupId] : undefined;
  if (real) switch (question) {
    case 'returns': return real.business + ' As a shareholder, you could profit if you sell your stake for more than you paid. You could also lose your investment.';
    case 'demand': return pitch.traction;
    case 'evidence': return real.evidence;
    case 'risk': return 'Here’s the risk I’d want you to weigh. ' + pitch.risk;
    case 'terms': return realTerms(pitch);
  }
  return pitch.traction;
}
