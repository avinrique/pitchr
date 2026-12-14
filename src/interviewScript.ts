import type { Pitch } from './data.ts';
import { realCases } from './founding/realDeck.ts';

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

const notReported = (what: string) => `Not publicly reported for this pitch: ${what.charAt(0).toLowerCase() + what.slice(1)}. Treat it as unknown, and price that risk in.`;

const answers: Record<string, Record<Question, Answer>> = {
  ola: {
    market: { say: 'Radio-taxi companies like Meru already prove city riders will pay for a reliable cab. We go after the same riders and the much bigger pool of private taxis with no way to find them.', note: notReported('A market-size figure') },
    revenue: { say: 'We do not own cars. Private taxi owners join our platform, and we earn on the trips we send them. Six months in, we have about a hundred cars.', note: notReported('Revenue') },
    customers: { say: 'People book online or through our call centre, and three or four companies already use us regularly.', note: 'Source: SiliconIndia, 2011. Repeat-rate and acquisition cost were not reported.' },
    moat: { say: 'Meru runs its own fleet. We add cars without buying them, so we need far less capital to grow.', note: 'Nothing stops a rival from copying an aggregator model. TaxiForSure was founded the same year.' },
    team: { say: 'We are Bhavish Aggarwal and Ankit Bhati. We started with a trip-planning business and saw that booking cabs was the bigger problem.', note: 'Prior track record beyond this was not in the sources checked.' },
    runway: { say: 'This round funds growth from about a hundred cars toward a thousand in two years.', note: notReported('Burn rate and runway') },
    valuation: { say: 'We are raising about one crore rupees from angels.', note: 'One angel reportedly paid ₹50–60 lakh for about 2%, which implies roughly ₹25–30 crore. A 10× return needs the company to be worth about ₹300 crore, before any dilution.' },
    exit: { say: 'The risk is that radio-taxi fleets own the brand, and we have to keep enough private owners on board to stay reliable.', note: 'No exit route was promised. Angels get paid in a later funding round, a sale or an IPO.' },
  },
  'urban-company': {
    market: { say: 'Every household needs plumbers, electricians and beauticians, and today they find them by word of mouth or a directory listing.', note: notReported('A market-size figure') },
    revenue: { say: 'Customers browse for free. We charge the professionals for the work we bring them. We have connected over five crore rupees of business so far.', note: 'Company claim (YourStory, April 2015). The company said it was not yet focused on revenue.' },
    customers: { say: 'More than ten thousand customers a month use us, six months after launch, all in Delhi NCR.', note: 'Company-reported. Acquisition cost and repeat rate were not reported.' },
    moat: { say: 'JustDial gives you a phone number. We vet every professional, so customers trust who walks through the door.', note: 'Direct rivals at the time included Doormint, TimeSaverz, Taskbob and Zepper.' },
    team: { say: 'We are three co-founders: Abhiraj Bhal, Varun Khaitan and Raghav Chandra.', note: 'Prior track record was not in the sources checked.' },
    runway: { say: 'We haven’t published our burn rate or runway.', note: notReported('Burn rate and runway') },
    valuation: { say: 'The seed round is ten crore rupees, from SAIF Partners and Accel, with Snapdeal’s founders putting in about fifty-seven lakh.', note: notReported('Valuation and equity sold') },
    exit: { say: 'The risk is that listings sites already reach these customers, and we are in one region and not yet earning much.', note: 'No exit route was promised. Exits come from a later round, a sale or an IPO.' },
  },
  dazo: {
    market: { say: 'Bengaluru’s office workers order lunch every day, and they are tired of scrolling through endless menus.', note: notReported('A market-size figure') },
    revenue: { say: 'Restaurants get a share of each order, and we keep the rest for curation and delivery. Most meals cost about a hundred to a hundred and twenty rupees.', note: 'About $1.50–1.90 a meal (TechCrunch). Revenue and margin per order were not reported.' },
    customers: { say: 'We serve about two hundred and fifty meals a day to over two thousand customers, and three in four orders come from people who come back.', note: 'TechCrunch, May 2015.' },
    moat: { say: 'Big apps sell choice. We sell a quick, curated pick, two dishes per restaurant.', note: 'Rivals included FoodPanda, Just Eat and Zomato, all with far more funding.' },
    team: { say: 'We are Shashaank Shekhar Singhal and Monica Rastogi. We started as an online kitchen and moved to curating restaurants.', note: 'Prior track record was not in the sources checked.' },
    runway: { say: 'We run our own last-mile delivery and want to launch in seven more cities.', note: notReported('Burn rate and runway') + ' Running delivery in eight cities is costly.' },
    valuation: { say: 'We raised an angel round from tech leaders including Rajan Anandan of Google India.', note: notReported('Round size and valuation') },
    exit: { say: 'The risk is that food delivery is crowded with rivals who have deeper pockets, and our own delivery uses a lot of cash.', note: 'No exit route was promised.' },
  },
  biteclub: {
    market: { say: 'Gurgaon’s office crowd wants wholesome home-style food every day, and restaurants and tiffins both miss that.', note: notReported('A market-size figure') },
    revenue: { say: 'Chefs cook, we deliver, and meals cost one to three hundred rupees a person.', note: 'Revenue and margins were not reported.' },
    customers: { say: 'We served over six thousand meals to more than twelve hundred customers in under three months, about two hundred and fifty to three hundred a day.', note: 'Repeat rate and acquisition cost were not reported.' },
    moat: { say: 'Our menu changes daily and comes from a curated community of home and professional chefs.', note: 'At least ten food startups chased the same customers, including Swiggy, TinyOwl and Zomato.' },
    team: { say: 'We are Prateek Agarwal, Aushim Krishan and Sidhharth Sharma.', note: 'Prior track record was not in the sources checked.' },
    runway: { say: 'We haven’t published our burn rate or runway.', note: notReported('Burn rate and runway') },
    valuation: { say: 'We are raising three crore rupees, led by Powai Lake Ventures with angels from Capillary, ibibo and Canaan.', note: notReported('Valuation and equity sold') },
    exit: { say: 'The risk is that a daily-menu chef marketplace is hard to run, and many food startups want the same customers.', note: 'No exit route was promised.' },
  },
  'skippi-ice-pops': {
    market: { say: 'Every Indian kid grew up on ice pops, and there is no big brand. It is mostly unbranded local sellers.', note: notReported('A market-size figure') },
    revenue: { say: 'We sell about five lakh rupees a month, in shops and online. A box of twelve pops costs two hundred and forty rupees.', note: 'Sources: The Better India, Business Insider. Margins were not found.' },
    customers: { say: 'We are in hundreds of shops in Hyderabad and on Amazon and Flipkart, and our family business already sells food and drinks.', note: 'Repeat rate and acquisition cost were not reported.' },
    moat: { say: 'Our pops need no cold chain until you freeze them, and our manufacturing process is patented. We have no direct competitor.', note: 'The “no competitor” claim is the founders’ own.' },
    team: { say: 'We are Ravi and Anuja Kabra. Our family business, Prabhat Udyog, has made food and drinks for over forty years. We lost eleven lakh in the lockdown and kept going.', note: 'Family-business background is reported by the company.' },
    runway: { say: 'We haven’t published our burn rate or runway.', note: notReported('Burn rate and runway') },
    valuation: { say: 'We are asking forty-five lakh rupees for five percent, so nine crore for the company.', note: 'At about ₹60 lakh a year in sales, that is roughly 15× revenue. A 10× return needs a ₹90 crore company, before dilution.' },
    exit: { say: 'The risk is that our sales are still small, and the no-competitor claim is ours.', note: 'No exit route was promised.' },
  },
  'tagz-foods': {
    market: { say: 'Indians love chips, but there are few good brands at fair prices between the big incumbents and costly imports.', note: notReported('A market-size figure') },
    revenue: { say: 'About sixty percent of our sales are online, through our site and Amazon, and we are in about two thousand stores.', note: '2020 revenue of about ₹1.25 crore comes from a secondary source (Startup Hyderabad). A claim of ₹7 crore conflicts and is unverified.' },
    customers: { say: 'We have sold around thirty-five to forty lakh packets so far.', note: 'Repeat rate and acquisition cost were not reported.' },
    moat: { say: 'We believe we are India’s first popped-chips brand.', note: 'This is the company’s own claim, against very large incumbents.' },
    team: { say: 'We are Anish Basu Roy and Sagar Bhalotia.', note: 'Prior track record was not in the sources checked.' },
    runway: { say: 'We haven’t published our burn rate or runway.', note: notReported('Burn rate and runway') },
    valuation: { say: 'We are asking seventy lakh rupees for one percent, so seventy crore for the company.', note: 'On about ₹1.25 crore of 2020 sales, that is roughly 56× revenue. A 10× return needs a ₹700 crore company.' },
    exit: { say: 'The risk is our valuation. It is high for a young snack brand against giants.', note: 'No exit route was promised.' },
  },
  'hammer-lifestyle': {
    market: { say: 'Budget audio is a big, busy market led by brands like boAt.', note: notReported('A market-size figure') },
    revenue: { say: 'We sell on our own site, on Flipkart and in Reliance stores, and part of our range is made in our own units in India.', note: 'Reported sales conflict: YourStory says about ₹12 crore in FY21, while an episode summary gives much lower numbers.' },
    customers: { say: 'About one and a half lakh customers in around two years.', note: 'Company-reported. Repeat rate was not reported.' },
    moat: { say: 'Our edge is comfort, and making it here in India.', note: 'boAt, owned by one of the sharks, leads the market.' },
    team: { say: 'I am Rohit Nandwani, and I built Hammer from Panipat.', note: 'Prior track record was not in the sources checked.' },
    runway: { say: 'We haven’t published our burn rate or runway.', note: notReported('Burn rate and runway') },
    valuation: { say: 'We are asking thirty lakh rupees for three percent, so ten crore for the company.', note: 'If FY21 sales were about ₹12 crore, that is under 1× revenue, cheap if the figures hold. A 10× return needs a ₹100 crore company.' },
    exit: { say: 'The risk is that budget audio is crowded with bigger brands, and our reported sales figures do not match.', note: 'No exit route was promised.' },
  },
  'get-a-whey': {
    market: { say: 'Health-aware buyers still want dessert, and most ice cream is full of sugar.', note: notReported('A market-size figure') },
    revenue: { say: 'We sell about twenty lakh rupees a month through supermarkets, our website and cloud kitchens in seven cities.', note: 'Sources: The Better India, ScoopWhoop. Margins were not found.' },
    customers: { say: 'Fitness fans and keto eaters buy us across seven cities.', note: 'Repeat rate and acquisition cost were not reported.' },
    moat: { say: 'Ten grams of protein and just four grams of fat a scoop, with no added sugar.', note: 'Ice cream is very competitive, and other low-calorie brands exist.' },
    team: { say: 'We are Jash Shah, Pashmi Shah Agarwal and Jimmy Shah.', note: 'Prior track record was not in the sources checked.' },
    runway: { say: 'We haven’t published our burn rate or runway.', note: notReported('Burn rate and runway') },
    valuation: { say: 'We are asking one crore rupees for eight percent, so twelve and a half crore for the company.', note: 'On about ₹2.4 crore a year in sales, that is roughly 5× revenue. A 10× return needs a ₹125 crore company. The ask comes from one secondary source.' },
    exit: { say: 'The risk is that ice cream is a very competitive market.', note: 'No exit route was promised.' },
  },
};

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
