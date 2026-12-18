import { realRows } from './founding/realDeck.ts';
export const glossary = {
  'Valuation': 'The agreed estimate of what a company is worth for a financing.',
  'Dilution': 'The decrease in an existing holder’s ownership percentage when new shares are issued.',
  'Runway': 'The number of months the company can operate before it runs out of cash at its current burn.',
  'Burn rate': 'The amount of cash a company spends each month, often measured net of cash it brings in.',
  'TAM': 'Total addressable market, the annual revenue opportunity if a company serves the whole target market.',
  'Traction': 'Evidence that customers want the product, such as repeat use, paid contracts, or growing sales.',
  'Cap table': 'A record of who owns the company and how many shares or rights to shares each holder has.',
  'Convertible note': 'A loan that can turn into equity, typically during a later financing.',
  'SAFE': 'A Simple Agreement for Future Equity that usually converts into shares during a future financing.',
  'Term sheet': 'An outline of the main investment terms that guides preparation of the final agreements.',
  'Liquidation preference': 'A contract term that can give preferred investors priority on proceeds from a sale or liquidation.',
  'Pro-rata': 'A right to buy enough shares in a later round to preserve an ownership percentage.',
  'MRR': 'Monthly recurring revenue from subscriptions or other recurring contracts.',
  'ARR': 'Annual recurring revenue from active recurring contracts, measured on an annual basis.',
  'Churn': 'The percentage of customers or recurring revenue lost over a period.',
  'CAC': 'Customer acquisition cost, the sales and marketing cost to add a customer.',
  'LTV': 'Lifetime value, an estimate of the value a customer generates over the relationship.',
  'Unit economics': 'The revenue and costs associated with one unit, such as an order or a customer.',
  'Moat': 'A lasting advantage that makes the business harder for competitors to copy or displace.',
  'Pivot': 'A major change in a company’s product, market, or business model.',
  'Exit': 'An event, such as an acquisition or public listing, that can let investors sell their stake.',
  'Due diligence': 'The research an investor does to check a company’s claims, finances, and risks.',
  'Pre-money': 'The company’s agreed valuation immediately before a new investment.',
  'Post-money': 'The company’s valuation immediately after the new investment is included.',
  'Lead investor': 'An investor who helps set the terms and coordinates a financing round.',
  'Syndicate': 'A group of investors who pool capital or coordinate to participate in a deal.',
  'Vesting': 'The schedule or conditions under which someone earns ownership of granted equity.',
  'Gross margin': 'The percentage of revenue left after subtracting the direct cost of delivering it.',
} as const;
export type Term = keyof typeof glossary;

interface PitchInput {
  name: string; sector: string; stage: string; hook: string; problem: string; traction: string; team: string;
  ask: number; valuation: number; risk: string; multiple: number; downside: number; probability: number;
  terms: readonly Term[];
}
export type Pitch = PitchInput & { id: number; startupId?: string; plateSector?: string; askLabel?: string; equityLabel?: string };

// Pitch Roulette now deals real Indian startups. Their facts and sources live in src/founding.
// Asks are in rupees; askLabel and equityLabel hold the figures exactly as reported.
export const pitches: Pitch[] = realRows.map(row => ({
  id: row.id, name: row.name, sector: row.sector, stage: row.stage, hook: row.hook, problem: row.problem,
  traction: row.traction, team: row.team, ask: row.ask, valuation: row.valuation, risk: row.risk,
  multiple: row.multiple, downside: row.downside, probability: row.probability, terms: row.terms as Term[],
  startupId: row.startupId, plateSector: row.plateSector, askLabel: row.askLabel, equityLabel: row.equityLabel,
}));
