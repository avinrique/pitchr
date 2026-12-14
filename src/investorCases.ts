import { pitches, type Term } from './data.ts';
import { realCases, realStory } from './founding/realDeck.ts';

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
 * Deal checks: the sums an angel does before investing, using each startup's own reported numbers.
 * Where a number was never reported, the question says "suppose" and the explanation says so.
 */
const dealChecks: Record<string, Question[]> = {
  ola: [
    { term: 'Valuation', prompt: 'One early angel reportedly paid about ₹55 lakh for about 2% of Ola. Roughly what was the whole company worth at that price?',
      options: ['About ₹1.1 crore', 'About ₹27 crore', 'About ₹270 crore'], answer: 1,
      explanation: '₹55 lakh ÷ 2% ≈ ₹27.5 crore. Business Standard reported ₹50–60 lakh for about 2%.' },
    { term: 'Dilution', prompt: 'You own 2% of Ola. A year later a fund buys new shares worth 25% of the enlarged company. What do you own afterwards?',
      options: ['1.5%', '2%', '1.75%'], answer: 0,
      explanation: 'Your shares stay the same, but they are now 75% of a bigger total: 2% × 0.75 = 1.5%. Every later round shrinks an angel’s slice.' },
  ],
  'urban-company': [
    { term: 'Lead investor', prompt: 'UrbanClap’s ₹10 crore seed included ₹57 lakh from Snapdeal’s two founders. What share of the round did they put in?',
      options: ['About 57%', 'About 5.7%', 'About 0.57%'], answer: 1,
      explanation: '₹57 lakh ÷ ₹10 crore = 5.7%. The funds, SAIF Partners and Accel, put in most of the money.' },
    { term: 'Traction', prompt: 'UrbanClap says it connected over ₹5 crore of jobs in six months and earns a commission on them. Suppose that commission is 15%. What revenue is that?',
      options: ['About ₹75 lakh', 'About ₹7.5 lakh', 'About ₹5 crore'], answer: 0,
      explanation: '15% of ₹5 crore is ₹75 lakh. The real commission rate was not reported, so the jobs value is not revenue.' },
  ],
  dazo: [
    { term: 'Burn rate', prompt: 'Dazo serves about 250 meals a day at roughly ₹110 each. What order value is that in a 30-day month?',
      options: ['About ₹8 lakh', 'About ₹80 lakh', 'About ₹80,000'], answer: 0,
      explanation: '250 × ₹110 × 30 ≈ ₹8.25 lakh of orders, and Dazo keeps only part of it after paying restaurants.' },
    { term: 'Unit economics', prompt: 'Suppose Dazo keeps ₹30 of each order and spends ₹40 delivering it. What happens on every order?',
      options: ['It makes ₹70', 'It loses ₹10', 'It makes ₹10'], answer: 1,
      explanation: '₹30 − ₹40 = −₹10. These numbers are made up for practice; Dazo’s real margins were not reported. Selling more of a loss-making order burns cash faster.' },
  ],
  biteclub: [
    { term: 'Traction', prompt: 'BiteClub served about 6,000 meals in its first three months. About how many is that a day, on average?',
      options: ['About 67', 'About 670', 'About 7'], answer: 0,
      explanation: '6,000 ÷ 90 days ≈ 67 a day on average. It reported 250–300 a day by the seed, so it was ramping up quickly.' },
    { term: 'Gross margin', prompt: 'Suppose a ₹200 BiteClub meal pays the chef ₹120 and costs ₹50 to deliver. What gross margin is left?',
      options: ['40%', '25%', '15%'], answer: 2,
      explanation: '₹200 − ₹120 − ₹50 = ₹30, and ₹30 ÷ ₹200 = 15%. These numbers are made up for practice; BiteClub’s real margins were not reported.' },
  ],
  'skippi-ice-pops': [
    { term: 'Valuation', prompt: 'Skippi asks ₹45 lakh for 5% of the company. What is the whole company worth at that price?',
      options: ['₹9 crore', '₹2.25 crore', '₹90 crore'], answer: 0,
      explanation: '₹45 lakh ÷ 5% = ₹9 crore.' },
    { term: 'Traction', prompt: 'Skippi sells about ₹5 lakh a month. At a ₹9 crore valuation, how many times its yearly sales are you paying?',
      options: ['About 1.5×', 'About 15×', 'About 150×'], answer: 1,
      explanation: '₹5 lakh × 12 = ₹60 lakh a year. ₹9 crore ÷ ₹60 lakh = 15×, a rich price for a small food brand.' },
  ],
  'tagz-foods': [
    { term: 'Valuation', prompt: 'TagZ asks ₹70 lakh for 1% of the company. What is the whole company worth at that price?',
      options: ['₹7 crore', '₹70 crore', '₹700 crore'], answer: 1,
      explanation: '₹70 lakh ÷ 1% = ₹70 crore. On about ₹1.25 crore of 2020 sales, that is about 56× revenue.' },
    { term: 'Pre-money', prompt: 'TagZ’s ₹70 crore is the value after your ₹70 lakh goes in. What was it worth before the money?',
      options: ['₹70.7 crore', '₹63 crore', '₹69.3 crore'], answer: 2,
      explanation: 'Pre-money = post-money − new cash: ₹70 crore − ₹0.7 crore = ₹69.3 crore.' },
  ],
  'hammer-lifestyle': [
    { term: 'Valuation', prompt: 'Hammer asks ₹30 lakh for 3% of the company. What is the whole company worth at that price?',
      options: ['₹1 crore', '₹10 crore', '₹90 lakh'], answer: 1,
      explanation: '₹30 lakh ÷ 3% = ₹10 crore.' },
    { term: 'Valuation', prompt: 'YourStory put Hammer’s FY21 sales at about ₹12 crore. If that is right, how does a ₹10 crore valuation compare?',
      options: ['Under 1× sales', 'About 8× sales', 'About 12× sales'], answer: 0,
      explanation: '₹10 crore ÷ ₹12 crore ≈ 0.8×, cheap. But other sources report much lower sales, so check the numbers before you trust the bargain.' },
  ],
  'get-a-whey': [
    { term: 'Valuation', prompt: 'Get-A-Whey asks ₹1 crore for 8% of the company. What is the whole company worth at that price?',
      options: ['₹8 crore', '₹12.5 crore', '₹125 crore'], answer: 1,
      explanation: '₹1 crore ÷ 8% = ₹12.5 crore.' },
    { term: 'Traction', prompt: 'Get-A-Whey sells about ₹20 lakh a month. At a ₹12.5 crore valuation, how many times its yearly sales are you paying?',
      options: ['About 5×', 'About 50×', 'About 0.5×'], answer: 0,
      explanation: '₹20 lakh × 12 = ₹2.4 crore a year. ₹12.5 crore ÷ ₹2.4 crore ≈ 5×.' },
  ],
};

/** The deal check for this round: it rotates through every check for the startups in your hand. */
export function quizFor(ids: number[], round: number): InvestorQuiz {
  const bank = ids.flatMap(id => {
    const pitch = pitches[id];
    return (pitch?.startupId ? dealChecks[pitch.startupId] ?? [] : []).map(q => ({ ...q, company: pitch!.name }));
  });
  if (bank.length === 0) throw new RangeError('A quiz needs a pitch in the hand.');
  const q = bank[(Math.max(1, Math.trunc(round)) - 1) % bank.length]!;
  return { term: q.term, company: q.company, prompt: q.prompt, options: [...q.options], answer: q.answer, explanation: q.explanation };
}
