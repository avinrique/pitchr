import { pitches, type Term } from './data.ts';
import { realCases, realStory } from './founding/realDeck.ts';
import { deck } from './founding/deck.ts';

export interface InvestorCase {
  story: string;
  /** Gross proceeds per dollar invested, including any principal recovered. */
  multiple: number;
  evidence: string;
  reasons: string[];
  supported: number;
  feedback: string;
}


export function caseFor(id: number): InvestorCase {
  const pitch = pitches[id];
  const real = pitch?.startupId ? realCases[pitch.startupId] : undefined;
  if (!pitch?.startupId || !real) throw new RangeError(`Unknown pitch ${id}`);
  return { story: realStory(pitch.startupId), multiple: pitch.multiple, evidence: real.evidence, reasons: [...real.reasons], supported: real.supported, feedback: real.feedback };
}

export interface InvestorQuiz {
  term: Term;
  /** The startup in your hand this deal check is about. */
  company: string;
  prompt: string;
  options: string[];
  answer: number;
  explanation: string;
}

interface Question {
  term: Term;
  prompt: string;
  options: [string, string, string];
  answer: 0 | 1 | 2;
  explanation: string;
}

/**
 * Deal checks: what an angel needs to know before writing a cheque, asked about each startup's own
 * reported facts: the price, the 10× maths, what to verify, the moat, and the burn. A right answer
 * earns coins and a wrong one costs coins (shared/economy.mjs). Where a number was never reported,
 * the question says "suppose" and the explanation says the number is made up. The checks live in
 * data/startups/*.json (game.dealChecks), under each startup's fictional name.
 */
const dealChecks: Record<string, Question[]> = Object.fromEntries(deck.map(d => [d.id, d.dealChecks as Question[]]));

/** The deal check for this round: it rotates through every check for the startups in your hand. */
export function quizFor(ids: number[], round: number): InvestorQuiz {
  // Take each startup's first check, then each one's second, and so on, so every founder in the hand
  // comes up before any founder repeats.
  const perStartup = ids.map(id => {
    const pitch = pitches[id];
    return (pitch?.startupId ? dealChecks[pitch.startupId] ?? [] : []).map(q => ({ ...q, company: pitch!.name }));
  });
  const depth = Math.max(0, ...perStartup.map(list => list.length));
  const bank = Array.from({ length: depth }, (_, k) => perStartup.flatMap(list => list[k] ? [list[k]] : [])).flat();
  if (bank.length === 0) throw new RangeError('A quiz needs a pitch in the hand.');
  const q = bank[(Math.max(1, Math.trunc(round)) - 1) % bank.length]!;
  return { term: q.term, company: q.company, prompt: q.prompt, options: [...q.options], answer: q.answer, explanation: q.explanation };
}
