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
  prompt: string;
  options: string[];
  answer: number;
  explanation: string;
}

interface Question {
  prompt: string;
  options: [string, string, string];
  answer: 0 | 1 | 2;
  explanation: string;
}

// Independent practice examples. Each question supplies its own deal terms.
const questions: Record<Term, Question> = {
  Valuation: {
    prompt: 'A startup sells 20% of its shares after the round for $1 million in new cash. What value does the deal imply for the whole company after closing?',
    options: ['$4 million', '$5 million', '$1.2 million'], answer: 1,
    explanation: 'If one fifth of the company costs $1 million, all five fifths are valued at $5 million.',
  },
  Dilution: {
    prompt: 'An angel owns 10 shares out of 100. The company issues another 25 shares, all to someone else. What does the angel own now?',
    options: ['8% of the company', '10% of the company', '7.5% of the company'], answer: 0,
    explanation: 'The angel still owns 10 shares. The total has grown to 125, so the stake is 10 ÷ 125, or 8%.',
  },
  Runway: {
    prompt: 'A team has $360,000 in cash and uses $45,000 of it each month after receipts. How much time does it have at that pace?',
    options: ['Six months', 'Twelve months', 'Eight months'], answer: 2,
    explanation: 'Divide the cash balance by monthly net burn. $360,000 divided by $45,000 gives eight months.',
  },
  'Burn rate': {
    prompt: 'A startup pays out $70,000 and collects $25,000 this month. How much cash did it burn on a net basis?',
    options: ['$70,000', '$45,000', '$95,000'], answer: 1,
    explanation: 'Monthly cash payments minus collections give net burn. $70,000 less $25,000 is $45,000.',
  },
  TAM: {
    prompt: 'Exactly 2,000 clinics fit a product’s target market. Each could spend $3,000 a year. How large is the annual market at that price?',
    options: ['$6 million', '$60,000', '$6 billion'], answer: 0,
    explanation: 'Serving every eligible clinic would produce 2,000 × $3,000, or $6 million a year. Actual sales depend on what share the team can win.',
  },
  Traction: {
    prompt: 'Which finding gives an investor the strongest evidence that customers will keep paying?',
    options: ['A packed launch event', 'A waitlist for free trials', 'Eight customers renewed at full price'], answer: 2,
    explanation: 'A paid renewal shows that a customer used the product and decided it was worth buying again.',
  },
  'Cap table': {
    prompt: 'Four founders disagree about how much of the company remains after employee options. What record should an angel request first?',
    options: ['The monthly cash forecast', 'A fully diluted capitalization table', 'The annual sales forecast'], answer: 1,
    explanation: 'A fully diluted cap table shows how shares, options and other rights contribute to ownership.',
  },
  'Convertible note': {
    prompt: 'A company raises $100,000 on a note that accrues interest and converts in its next qualifying equity round. What does the angel hold before conversion?',
    options: ['A debt claim under the note', 'A fixed percentage of voting shares', 'The right to a share of each customer payment'], answer: 0,
    explanation: 'The note starts as debt. Its terms set when and how the amount owed turns into shares.',
  },
  SAFE: {
    prompt: 'A startup issues a SAFE that converts in its next qualifying equity round. What did the investor buy today?',
    options: ['Shares issued at today’s closing', 'A loan with monthly interest payments', 'A contractual right to future shares on the agreed terms'], answer: 2,
    explanation: 'The SAFE specifies how the investor receives shares at conversion. The team can receive the cash before that priced round.',
  },
  'Term sheet': {
    prompt: 'A founder and a lead investor have agreed on a price and board seat. The lawyers still need to draft the financing documents. Where do the agreed headlines go?',
    options: ['The company’s sales ledger', 'The term sheet', 'The employee option register'], answer: 1,
    explanation: 'A term sheet records the main deal terms that the lawyers use when preparing the final agreements.',
  },
  'Liquidation preference': {
    prompt: 'An angel invested $1 million for 10% with a 1× non-participating preference. A sale leaves $5 million for shareholders. With no other preferred claims, what can the angel take?',
    options: ['$1 million', '$500,000', '$1.5 million'], answer: 0,
    explanation: 'The angel can take the $1 million preference or convert for 10% of $5 million. The preference pays more, and the non-participating terms allow only one payout.',
  },
  'Pro-rata': {
    prompt: 'An angel owns 10% and has pro-rata rights. The startup issues $2 million of new shares at one price. How much must the angel invest in this round to keep 10%?',
    options: ['$20,000', '$2 million', '$200,000'], answer: 2,
    explanation: 'Buying 10% of the newly issued shares costs 10% of $2 million, or $200,000. Exercising the right requires new cash.',
  },
  MRR: {
    prompt: 'Twenty customers each pay $100 a month. This month the company also collected a $500 setup fee. What is its monthly recurring revenue?',
    options: ['$2,500', '$2,000', '$1,500'], answer: 1,
    explanation: 'Twenty active subscriptions at $100 generate $2,000 per month. A one-time setup fee counts only when calculating total receipts for this month.',
  },
  ARR: {
    prompt: 'A startup has $15,000 in active monthly subscription revenue. What is that amount on an annual recurring basis?',
    options: ['$180,000', '$15,000', '$1.8 million'], answer: 0,
    explanation: 'Annualizing the current recurring revenue gives $15,000 × 12, or $180,000. Future cancellations or new customers can change it.',
  },
  Churn: {
    prompt: 'A startup began the month with 80 customers. Eight canceled and 12 new customers joined. What share of the starting customers churned?',
    options: ['5%', '15%', '10%'], answer: 2,
    explanation: 'Eight of the original 80 customers left, so customer churn was 10%. New sign-ups affect growth separately.',
  },
  CAC: {
    prompt: 'A company spent $12,000 on sales and marketing to sign 60 new paying customers. What was its average customer acquisition cost?',
    options: ['$20', '$200', '$720'], answer: 1,
    explanation: 'Divide acquisition spending by the number of new customers. $12,000 divided by 60 is $200 per customer.',
  },
  LTV: {
    prompt: 'A customer contributes $40 a month after direct service costs and stays for an average of 18 months. What is simple lifetime contribution before acquisition cost?',
    options: ['$720', '$58', '$2,160'], answer: 0,
    explanation: 'Multiplying the $40 monthly contribution by 18 months gives $720 in estimated lifetime contribution.',
  },
  'Unit economics': {
    prompt: 'A courier collects $12 for a delivery and spends $14 on the rider and packaging. What does one more identical delivery contribute before fixed costs?',
    options: ['$12', '$2', 'A $2 loss'], answer: 2,
    explanation: 'Each delivery uses $2 more than it brings in. Adding volume on the same terms increases that loss.',
  },
  Moat: {
    prompt: 'A competitor copies a startup’s dashboard. Which finding best explains why buyers might still stay?',
    options: ['The startup announced its dashboard first', 'Switching requires months of rebuilding approved workflows', 'The startup spent more on launch advertising'], answer: 1,
    explanation: 'The work and disruption of switching can protect a customer relationship even after a competitor copies the features.',
  },
  Pivot: {
    prompt: 'A startup struggles to sell its own sensors. Which move changes its underlying business model?',
    options: ['Licensing its software to other sensor manufacturers', 'Offering the same sensor in a new color', 'Giving buyers a launch discount'], answer: 0,
    explanation: 'Licensing software changes what the company sells, who pays, and how it earns revenue. That is a pivot.',
  },
  Exit: {
    prompt: 'Which event lets an early shareholder realize a cash return on the shares she already owns?',
    options: ['A customer pays an annual subscription', 'The startup announces a higher valuation', 'A buyer acquires her shares for cash'], answer: 2,
    explanation: 'A cash acquisition turns the stake into proceeds. An announced valuation still leaves the shareholder holding shares.',
  },
  'Due diligence': {
    prompt: 'A founder reports 90% renewal. Which check would best verify the claim before an angel invests?',
    options: ['Compare the founder’s slide with last month’s slide', 'Match expiring contracts to signed renewals and payments', 'Count the product’s social media followers'], answer: 1,
    explanation: 'Start with every contract eligible to renew, then check which customers actually renewed and paid. This tests the claim against underlying records.',
  },
  'Pre-money': {
    prompt: 'A priced round adds $2 million of new cash and values the company at $10 million just after closing. What valuation was agreed before the cash arrived?',
    options: ['$8 million', '$10 million', '$12 million'], answer: 0,
    explanation: 'Subtract the $2 million in new investment from the $10 million post-money valuation to get $8 million pre-money.',
  },
  'Post-money': {
    prompt: 'Investors and founders agree on a $6 million pre-money valuation. The priced round adds $1.5 million in new cash. What is the post-money valuation?',
    options: ['$4.5 million', '$6 million', '$7.5 million'], answer: 2,
    explanation: 'The pre-money value plus the new investment gives $6 million + $1.5 million, or $7.5 million post-money.',
  },
  'Lead investor': {
    prompt: 'An angel agrees the price with the founders, organizes diligence and invites others into the round. Which role is the angel taking?',
    options: ['Board observer', 'Lead investor', 'Fund administrator'], answer: 1,
    explanation: 'The lead investor helps negotiate terms and coordinate the financing. Other investors can then decide whether to join on those terms.',
  },
  Syndicate: {
    prompt: 'Ten angels pool $25,000 each into one vehicle, and one angel coordinates the deal. What have they formed?',
    options: ['A syndicate', 'An employee option pool', 'A revolving credit line'], answer: 0,
    explanation: 'A syndicate lets investors participate together. Here their pooled checks make one $250,000 investment.',
  },
  Vesting: {
    prompt: 'A founder earns 48,000 shares evenly over 48 months, with no cliff or acceleration. How many has the founder earned after 18 complete months?',
    options: ['48,000', '30,000', '18,000'], answer: 2,
    explanation: 'The schedule vests 1,000 shares per month. Eighteen complete months earn 18,000 shares.',
  },
  'Gross margin': {
    prompt: 'A company sells a kit for $80. The direct cost of making and delivering it is $60. What is the gross margin as a share of sales?',
    options: ['33%', '25%', '75%'], answer: 1,
    explanation: 'The kit leaves $20 of gross profit. Dividing $20 by its $80 selling price gives a 25% gross margin.',
  },
};

export function quizFor(ids: number[], round: number): InvestorQuiz {
  const terms = [...new Set(ids.flatMap(id => pitches[id].terms))];
  if (terms.length === 0) throw new RangeError('A quiz needs a pitch in the hand.');
  const term = terms[(Math.max(1, Math.trunc(round)) - 1) % terms.length];
  const question = questions[term];
  return { term, ...question, options: [...question.options] };
}
