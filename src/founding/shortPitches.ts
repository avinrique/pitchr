import type { Gesture, Segment } from './types.ts';

/**
 * Short, hook-first pitches. The founder opens with a hook, then says one short line per
 * info card. Each card pops out as it is said and settles into the card grid.
 *
 * Every fact is taken from research.json (sourced, verified 13 Dec 2026). "Market" lines are
 * qualitative on purpose: no market-size figure was verified, so none is shown.
 */

export type CardKey = 'name' | 'problem' | 'solution' | 'audience' | 'model' | 'market' | 'usp' | 'ask';

export interface InfoCard {
  key: CardKey;
  /** What the card shows: a few words. */
  value: string;
  /** What the founder says as the card pops out: one short line. */
  say: string;
  /** Shown as a small note on the card when the fact is a claim or weakly sourced. */
  note?: string;
}

export interface ShortPitch {
  hook: string;
  cards: InfoCard[];
  close: string;
}

export const cardMeta: Record<CardKey, { label: string; icon: string; gesture: Gesture }> = {
  name: { label: 'Startup', icon: '🏷️', gesture: 'namaste' },
  problem: { label: 'Problem', icon: '😩', gesture: 'open' },
  solution: { label: 'Solution', icon: '💡', gesture: 'present' },
  audience: { label: 'Who it’s for', icon: '🎯', gesture: 'point' },
  model: { label: 'Business model', icon: '💰', gesture: 'count' },
  market: { label: 'Market', icon: '🌏', gesture: 'open' },
  usp: { label: 'Why us', icon: '⭐', gesture: 'chest' },
  ask: { label: 'The ask', icon: '🤝', gesture: 'present' },
};

export const shortPitches: Record<string, ShortPitch> = {
  ola: {
    hook: 'What if booking a cab was as easy as one phone call?',
    cards: [
      { key: 'name', value: 'Olacabs · Mumbai, 2011', say: 'We’re the team behind Olacabs, six months old, from Mumbai.' },
      { key: 'problem', value: 'Reliable cabs are hard to book', say: 'Getting a good cab in an Indian city is a gamble.' },
      { key: 'solution', value: 'Book a car online or by phone', say: 'Book online, or call us. Local rentals or outstation.' },
      { key: 'audience', value: 'City travellers and companies', say: 'Busy travellers, and companies that move people every day.' },
      { key: 'model', value: 'Aggregator: we own no cars', say: 'We own no cars. Taxi owners join us, and we send them riders.' },
      { key: 'market', value: 'Radio taxis prove people pay for reliability', say: 'Radio taxis like Meru show people will pay for a reliable ride.' },
      { key: 'usp', value: 'Asset-light: ~100 cars in 6 months', say: 'No fleet to buy, and already about a hundred cars.' },
      { key: 'ask', value: '≈ ₹1 crore · angel round', say: 'We’re raising about one crore rupees.', note: 'Approximate. A 2011 report estimated ₹40 lakh to ₹1 crore.' },
    ],
    close: 'Help us put a good cab one call away. Thank you!',
  },
  'urban-company': {
    hook: 'Need a plumber you can actually trust? We’ve got one.',
    cards: [
      { key: 'name', value: 'UrbanClap · Gurgaon, 2015', say: 'We’re the team behind UrbanClap, from Gurgaon.' },
      { key: 'problem', value: 'Trusted local pros are hard to find', say: 'Finding a plumber or tutor you trust is pure guesswork.' },
      { key: 'solution', value: 'An app of vetted professionals', say: 'Our app connects you to vetted pros, from plumbing to photography.' },
      { key: 'audience', value: 'Busy households in Delhi NCR', say: 'We start with busy households in Delhi NCR.' },
      { key: 'model', value: 'Pros pay for the jobs we bring', say: 'Customers browse free. Pros pay for the work we bring them.' },
      { key: 'market', value: 'Directories list numbers, not quality', say: 'Directories give you a phone number. Nobody vouches for quality.' },
      { key: 'usp', value: '1,000+ pros, 10,000+ customers a month', say: 'In six months, over a thousand pros and ten thousand customers a month.', note: 'Company-reported figures (YourStory, April 2015).' },
      { key: 'ask', value: '₹10 crore · seed round', say: 'We’re raising a ten crore rupee seed round.' },
    ],
    close: 'Let’s make every home service one you can trust. Thank you!',
  },
  dazo: {
    hook: 'Lunch in two taps. Only the best two dishes, every time.',
    cards: [
      { key: 'name', value: 'Dazo · Bengaluru, 2015', say: 'Hi! We’re the team behind Dazo, from Bengaluru.' },
      { key: 'problem', value: 'Endless menus, late deliveries', say: 'Office lunch means endless menus and late deliveries.' },
      { key: 'solution', value: 'Curated: two dishes per restaurant', say: 'We pick top restaurants, just two dishes each, and deliver ourselves.' },
      { key: 'audience', value: 'Bengaluru office workers', say: 'Made for busy office workers in Bengaluru.' },
      { key: 'model', value: 'Share of every order', say: 'Restaurants get a share of each order. We keep the rest.' },
      { key: 'market', value: 'Big apps sell choice, we sell a quick pick', say: 'Big apps offer endless choice. We offer the best few.' },
      { key: 'usp', value: '75% of orders from repeat users', say: 'Three in four orders come from people who come back.', note: 'TechCrunch, May 2015: about 250 meals a day.' },
      { key: 'ask', value: 'Angel round · amount not made public', say: 'We’re raising an angel round to grow.', note: 'The amount was never made public. A $235,000 figure could not be confirmed.' },
    ],
    close: 'Lunch should be the easiest decision of your day. Thank you!',
  },
  biteclub: {
    hook: 'Real home-style food, cooked by home chefs, at your desk.',
    cards: [
      { key: 'name', value: 'Bite Club · Gurgaon, 2015', say: 'We’re the team behind Bite Club, from Gurgaon.' },
      { key: 'problem', value: 'Stuck between restaurants and tiffins', say: 'Office-goers are stuck between heavy restaurant food and dull tiffins.' },
      { key: 'solution', value: 'Daily menu from home chefs', say: 'A fresh menu every day, cooked by a community of home chefs.' },
      { key: 'audience', value: 'Office-goers in Gurgaon', say: 'Made for office-goers who miss home food.' },
      { key: 'model', value: 'Managed marketplace · ₹100–300 a meal', say: 'Chefs cook, we deliver, and meals cost one to three hundred rupees.' },
      { key: 'market', value: 'Wholesome everyday meals are a gap', say: 'Restaurants and tiffins both leave a gap for wholesome daily meals.' },
      { key: 'usp', value: '6,000+ meals in under 3 months', say: 'Over six thousand meals in under three months.' },
      { key: 'ask', value: '₹3 crore · seed round', say: 'We’re raising a three crore rupee seed round.' },
    ],
    close: 'Bring home cooking back to work. Thank you!',
  },
  'skippi-ice-pops': {
    hook: 'Ice pops that live in your cupboard. Just freeze and enjoy!',
    cards: [
      { key: 'name', value: 'Skippi Ice Pops · Hyderabad', say: 'Hello! We’re the team behind Skippi Ice Pops, from Hyderabad.' },
      { key: 'problem', value: 'Pops need freezers and are unbranded', say: 'Ice pops need freezers everywhere, and most are unbranded.' },
      { key: 'solution', value: 'Room-temperature pops, frozen at home', say: 'Ours travel at room temperature. You freeze them at home.' },
      { key: 'audience', value: 'Kids and parents who want a trusted treat', say: 'For kids, and parents who want a treat they can trust.' },
      { key: 'model', value: 'Shops plus Amazon and Flipkart', say: 'We sell in shops, and online on Amazon and Flipkart.' },
      { key: 'market', value: 'A loved treat with no big brand', say: 'Everyone loves ice pops, but no one owns the brand.' },
      { key: 'usp', value: 'Natural flavours, no cold chain', say: 'Natural colours and flavours, and no cold chain needed.', note: 'Founder’s claim of no direct competitor.' },
      { key: 'ask', value: '₹45 lakh for 5%', say: 'We’re asking forty-five lakh rupees for five percent.' },
    ],
    close: 'Let’s put a Skippi in every home freezer. Thank you!',
  },
  'tagz-foods': {
    hook: 'Chips that are popped, not fried. Same crunch, half the fat!',
    cards: [
      { key: 'name', value: 'TagZ Foods · Bengaluru', say: 'We’re the team behind TagZ Foods, from Bengaluru.' },
      { key: 'problem', value: 'Chips are fried and full of fat', say: 'Most chips are fried and full of fat.' },
      { key: 'solution', value: 'Popped potato chips', say: 'We pop our chips, with about half the fat.' },
      { key: 'audience', value: 'Health-aware snackers', say: 'For snackers who care what they eat.' },
      { key: 'model', value: 'Online plus ~2,000 stores', say: 'We sell online and in about two thousand stores.', note: 'From a secondary source (Startup Hyderabad).' },
      { key: 'market', value: 'Few good snack brands at fair prices', say: 'Snacking has few good brands at fair prices.' },
      { key: 'usp', value: 'India’s first popped chips', say: 'We believe we’re India’s first popped chips brand.', note: 'Company’s own claim.' },
      { key: 'ask', value: '₹70 lakh for 1%', say: 'We’re asking seventy lakh rupees for one percent.', note: 'Ask terms come from secondary sources only.' },
    ],
    close: 'Snack better, without giving up the crunch. Thank you!',
  },
  'hammer-lifestyle': {
    hook: 'Made-in-India earbuds. Comfort first, at prices you’ll love.',
    cards: [
      { key: 'name', value: 'Hammer · Panipat', say: 'We’re the team behind Hammer, from Panipat.' },
      { key: 'problem', value: 'Budget audio is mostly imported', say: 'Most budget audio in India is imported.' },
      { key: 'solution', value: 'Earbuds, neckbands, smartwatches', say: 'We make earbuds, neckbands and smartwatches, partly in our own factories.' },
      { key: 'audience', value: 'India’s value-seeking mass market', say: 'Built for everyday buyers who want value.' },
      { key: 'model', value: 'Own site, marketplaces and retail', say: 'We sell on our site, on Flipkart, and in Reliance stores.' },
      { key: 'market', value: 'A busy market led by brands like boAt', say: 'It’s a busy market, led by brands like boAt.' },
      { key: 'usp', value: 'Comfort-first, made in India', say: 'Our edge is comfort, and making it here.', note: 'Sales at pitch time are reported inconsistently, so none are shown.' },
      { key: 'ask', value: '₹30 lakh for 3%', say: 'We’re asking thirty lakh rupees for three percent.' },
    ],
    close: 'Comfort you can hear, made in India. Thank you!',
  },
  'get-a-whey': {
    hook: 'Ice cream without the guilt. Protein in every scoop!',
    cards: [
      { key: 'name', value: 'Get-A-Whey · Mumbai', say: 'Hi! We’re the team behind Get-A-Whey, from Mumbai.' },
      { key: 'problem', value: 'Ice cream is sugar-heavy', say: 'Ice cream is delicious, but full of sugar and guilt.' },
      { key: 'solution', value: 'Whey-protein ice cream, no added sugar', say: 'Ours is made with whey protein and no added sugar.' },
      { key: 'audience', value: 'Fitness fans and keto eaters', say: 'For fitness fans, and anyone eating keto.' },
      { key: 'model', value: 'Stores, online and cloud kitchens', say: 'We sell in stores, online, and through cloud kitchens.' },
      { key: 'market', value: 'Health-aware buyers want treats too', say: 'Health-aware buyers still want dessert.' },
      { key: 'usp', value: '10 g protein, 4 g fat a scoop', say: 'Ten grams of protein, and just four grams of fat a scoop.' },
      { key: 'ask', value: '₹1 crore for 8%', say: 'We’re asking one crore rupees for eight percent.', note: 'Weakly sourced. One source gives ₹1 crore for 15%.' },
    ],
    close: 'Treat yourself, guilt-free. Thank you!',
  },
};

/** The spoken pitch: the hook, one short line per card, then a closing line. */
export function segmentsFor(id: string): Segment[] {
  const p = shortPitches[id];
  if (!p) throw new RangeError(`No pitch for ${id}`);
  const hook: Segment = { kind: 'greeting', lines: [p.hook], gesture: 'wave', expression: 'happy', reaction: 'smile', slide: { icon: '✨', headline: 'Hook', bullets: [] } };
  const cards: Segment[] = p.cards.map((c, i) => ({
    kind: 'product', card: i, lines: [c.say], gesture: cardMeta[c.key].gesture, expression: 'confident', reaction: 'nod',
    slide: { icon: cardMeta[c.key].icon, headline: cardMeta[c.key].label, bullets: [c.value], caveat: c.note },
  }));
  const close: Segment = { kind: 'close', lines: [p.close], gesture: 'namaste', expression: 'happy', reaction: 'clap', slide: { icon: '🙏', headline: 'Thank you', bullets: [] } };
  return [hook, ...cards, close];
}
