import { startups } from './startups.ts';
import { researchById } from './research.ts';
import { effectiveMultiple } from '../../shared/economy.mjs';

/**
 * Pitch Roulette's table content for the real Indian startups.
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

export const realCases: Record<string, RealCase> = {
  ola: {
    problem: 'Booking a reliable cab or rental car in Indian cities is hard, and organised supply is thin.',
    traction: 'About 100 cars on the platform and 3–4 regular corporate clients, six months after launch.',
    risk: 'Radio-taxi fleets such as Meru already have the brand. Ola must keep enough private car owners on board to stay reliable.',
    terms: ['Traction', 'Unit economics', 'Moat'],
    evidence: 'Six months after launch, about 100 privately owned cars were on the platform and 3–4 companies booked regularly (SiliconIndia, 2011). Ola did not own the cars.',
    reasons: ['Corporate clients and car owners were joining without Ola buying a fleet.', 'Ola owned a large fleet, which kept quality under its control.', 'Ola was already the largest cab company in India.'],
    supported: 0,
    feedback: 'Repeat corporate bookings and an asset-light car supply were early signs the model could scale. Ola owned no fleet and was not yet the market leader in 2011.',
    business: 'We do not own the cars. We bring private taxi owners onto one online platform and send them customers.',
  },
  'urban-company': {
    problem: 'Finding trusted plumbers, electricians, beauticians or tutors is informal; listings give phone numbers, not quality.',
    traction: '1,000+ engaged providers and 10,000+ customers a month in Delhi NCR, about six months after launch (company figures).',
    risk: 'Listings sites such as JustDial and Sulekha already reach customers, and UrbanClap is in one region and not yet focused on revenue.',
    terms: ['Traction', 'CAC', 'Lead investor'],
    evidence: 'In about six months: 1,000+ engaged service providers, 10,000+ customers a month and Rs 5 crore+ of business connected. These are company-reported figures (YourStory, April 2015).',
    reasons: ['Audited accounts show a profit in its first year.', 'It already operated in ten Indian cities.', 'Both customers and professionals were using it quickly, by the company’s own figures.'],
    supported: 2,
    feedback: 'Fast use on both sides of the marketplace was the key signal, though the figures were self-reported and the company was not yet focused on revenue.',
    business: 'Customers browse for free. We charge the professionals for the business we bring them.',
  },
  dazo: {
    problem: 'Office workers face too many food choices and unreliable delivery times.',
    traction: 'About 250 meals a day and 2,000+ customers in Bengaluru; 75% of orders from repeat users (May 2015).',
    risk: 'Food delivery is crowded with better-funded rivals, and running last-mile delivery uses a lot of cash.',
    terms: ['Burn rate', 'Unit economics', 'Runway'],
    evidence: 'About 250 meals a day, 2,000+ customers and 75% of orders from repeat users (TechCrunch, May 2015). Dazo handled its own last-mile delivery. FoodPanda and Zomato were competing for the same customers.',
    reasons: ['Restaurants handled delivery, so Dazo had almost no delivery costs.', 'Repeat users showed demand, but volume was small against well-funded rivals.', 'It listed more restaurants than any competitor.'],
    supported: 1,
    feedback: 'Repeat use was real, but 250 meals a day is small next to rivals with far more capital, and Dazo paid for its own delivery.',
    business: 'The restaurant gets a share of every order. We keep the rest for curation and delivery.',
  },
  biteclub: {
    problem: 'Office-goers want wholesome, home-style meals; restaurant food is heavy and tiffins are repetitive.',
    traction: '6,000+ meals in under three months, 1,200+ unique customers, 250–300 meals a day (March 2015).',
    risk: 'A chef marketplace with daily menus is operationally heavy, and many food startups compete for the same customers.',
    terms: ['Burn rate', 'Churn', 'Gross margin'],
    evidence: 'More than 6,000 meals served in under three months, over 1,200 unique customers and 250–300 meals a day (March 2015). Rivals included Swiggy, Zomato, TinyOwl and Yumist.',
    reasons: ['It had no competitors in its city.', 'Chefs paid Bite Club a fixed monthly fee, so revenue was guaranteed.', 'Early demand was growing, but scaling a daily-menu operation would need more funding.'],
    supported: 2,
    feedback: 'Early orders were growing, but a crowded market and a heavy daily operation meant Bite Club would need to keep raising money.',
    business: 'We are a managed marketplace between chefs and customers, at about one hundred to three hundred rupees per person.',
  },
  'skippi-ice-pops': {
    problem: 'Most ice pops are unbranded and artificial, and they need a freezer from factory to shop.',
    traction: 'About ₹5 lakh of sales a month; 660+ outlets in Hyderabad and about 2,200 across India.',
    risk: 'Sales are still small, and the founders’ claim of no direct competitor is their own.',
    terms: ['Traction', 'Valuation', 'Gross margin'],
    evidence: 'About ₹5 lakh of sales a month across roughly 2,200 outlets, after losing ₹11 lakh in the lockdown. The ask values the company at ₹9 crore.',
    reasons: ['Distribution was wide, but sales per outlet were still small.', 'It already sold crores of rupees every month.', 'It owned a freezer network across India.'],
    supported: 0,
    feedback: 'Wide distribution with small sales meant growth was possible but not yet proven.',
    business: 'We sell packed boxes in shops and online. A box of twelve pops costs two hundred and forty rupees.',
  },
  'tagz-foods': {
    problem: 'Indian snacking offers few options beyond fried, high-fat chips at premium prices.',
    traction: 'Around 40 lakh units sold; about 60% of sales online and roughly 2,000 stores, mostly in Bengaluru.',
    risk: 'The ask implies a ₹70 crore valuation, high for a young snack brand up against large incumbents.',
    terms: ['Valuation', 'Pre-money', 'Dilution'],
    evidence: 'Around 40 lakh units sold (Business Today, Jan 2022), with about 60% of sales online. The ask of ₹70 lakh for 1% values the company at ₹70 crore.',
    reasons: ['It was already the market leader in chips.', 'The ₹70 crore valuation asked for was ahead of what sales had shown.', 'It had no online sales yet.'],
    supported: 1,
    feedback: 'Units sold showed interest, but the valuation in the ask was far ahead of the evidence, which is why the final deal priced it much lower.',
    business: 'About sixty percent of our sales are online, through our website and Amazon, and we are in about two thousand stores.',
  },
  'hammer-lifestyle': {
    problem: 'People want affordable, comfortable earbuds and wearables, and the market relies on imports.',
    traction: 'Turnover about ₹12 crore in FY21, double FY20 (sources disagree on sales at the time of the pitch).',
    risk: 'Budget audio is crowded with bigger brands, and reported sales figures conflict.',
    terms: ['Moat', 'Gross margin', 'Valuation'],
    evidence: 'Turnover of about ₹12 crore in FY21, double the year before (Inc42, YourStory). About 20% of production was in its own Indian units. Larger brands such as boAt compete for the same buyers.',
    reasons: ['It had not made any sales yet.', 'It owned most of India’s audio market.', 'Sales were growing, but in a market dominated by bigger brands.'],
    supported: 2,
    feedback: 'Doubling sales was a good sign, but a crowded market and conflicting figures made the outcome hard to call.',
    business: 'We sell direct, on our own website and on Flipkart, and part of our range is made in our own units in India.',
  },
  'get-a-whey': {
    problem: 'Ice cream is loaded with sugar and little nutrition.',
    traction: 'About ₹20 lakh of sales a month across about seven cities.',
    risk: 'Ice cream is very competitive, and the ask terms come from a single secondary source.',
    terms: ['Traction', 'Unit economics', 'Valuation'],
    evidence: 'About ₹20 lakh of sales a month through supermarkets, online platforms and cloud kitchens in about seven cities, with a clear high-protein, no-added-sugar position.',
    reasons: ['It sold in only one shop.', 'Its health position was clear and it already sold in several cities.', 'It was profitable with audited accounts.'],
    supported: 1,
    feedback: 'A clear product position and multi-city sales gave the brand room to grow in a crowded category.',
    business: 'We sell through supermarkets, our website, online platforms and cloud kitchens, in about seven cities.',
  },
};

const sectorPlate: Record<string, string> = {
  Mobility: 'Logistics', 'Home services': 'Commerce', 'Food delivery': 'Commerce', 'Food tech': 'Commerce',
  'Packaged food': 'Food', Snacks: 'Food', 'Audio and wearables': 'Hardware', 'Healthy desserts': 'Food',
};

export interface RealPitchRow {
  id: number; startupId: string; name: string; sector: string; plateSector: string; stage: string; hook: string;
  problem: string; traction: string; team: string; ask: number; valuation: number; risk: string;
  multiple: number; downside: number; probability: number; terms: string[]; askLabel: string; equityLabel: string;
}

export const askNumber: Record<string, [number, number]> = {
  // [ask in rupees, pre-money in rupees] where reported; 0 when not reported.
  ola: [10_000_000, 0], 'urban-company': [100_000_000, 0], dazo: [0, 0], biteclub: [30_000_000, 0],
  'skippi-ice-pops': [4_500_000, 85_500_000], 'tagz-foods': [7_000_000, 693_000_000],
  'hammer-lifestyle': [3_000_000, 97_000_000], 'get-a-whey': [10_000_000, 115_000_000],
};

export const realRows: RealPitchRow[] = startups.map((s, id) => {
  const r = researchById(s.id)!;
  const c = realCases[s.id]!;
  const [ask, valuation] = askNumber[s.id]!;
  const m = r.goldStandard.multiplier;
  return {
    id, startupId: s.id, name: s.pitchName, sector: s.sector, plateSector: sectorPlate[s.sector] ?? 'Commerce',
    stage: s.roundLabel, hook: s.teaser, problem: c.problem, traction: c.traction,
    team: 'Founders: ' + r.founders.join(', ') + '.', ask, valuation, risk: c.risk,
    // Coins back per coin after later-round dilution (see shared/economy.mjs), not the headline rating.
    multiple: effectiveMultiple(m), downside: m === 0 ? 1 : 0, probability: m >= 1 ? 1 : 0, terms: [...c.terms],
    askLabel: s.askLabel, equityLabel: s.equityLabel,
  };
});

/** The real outcome, shown only after the hand settles. */
export function realStory(startupId: string) {
  const r = researchById(startupId)!;
  return `${r.whyGrewOrFailed} Status as of ${r.currentStatusAsOf}: ${r.currentStatus}`;
}
