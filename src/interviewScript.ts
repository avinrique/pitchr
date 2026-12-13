import type { Pitch } from './data.ts';
import { caseFor } from './investorCases.ts';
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

// Each founder opens with the customer's problem and explains the business case in their own words.
const scripts: Record<string, [string, string]> = {
  Docklight: ['Stand on a busy dock and you’ll hear three radios giving three different arrival times. We put every berth change on one live board.', 'Ports pay us for the board. Each renewal gives us a base to build on while we sign the next port.'],
  'Moss Relay': ['By the time a farmer sees a dry patch, the crop has already paid the price. We put sensors underground so a crew can find a leak earlier.', 'Our route to sales is through equipment distributors. We need those pilots to turn into paid installations.'],
  'Pixel Orchard': ['We built a game you can play while the kettle boils. Check in, grow a tree, and come back tomorrow to see your orchard.', 'Players can buy collectible trees. Downloads only help us if people return and buy them.'],
  'Quiet Ledger': ['Ever tried to match a weekend of hotel bookings to a bank deposit? We do that reconciliation for the hotel before the manager opens the ledger.', 'Hotels pay us monthly. A group adding another property can grow our subscription revenue without a whole new sales process.'],
  'Fable Kiln': ['When a kiln cools, a studio loses heat it just paid for. Our retrofit catches some of that heat and puts it back to work.', 'Our opportunity is selling modules to studios where the energy savings justify the installation.'],
  'Basin Bloom': ['One greenhouse composts seedlings while a farm down the road orders fresh ones. We bring those growers together before the planting window closes.', 'Repeat seedling orders could support a fee on each sale. We need enough orders outside the spring rush.'],
  Counterfoil: ['One missed filing date can change a client’s life. We turn immigration notices into deadlines a small law practice can actually track.', 'Firms subscribe to our tracker. Keeping their trust as we add forms is what makes renewals possible.'],
  'Afterglow Parcel': ['Buy a gift from a local shop at lunch and we can get it across the neighborhood that evening. We give independent shops that delivery option.', 'We need enough paid deliveries on each route to cover the courier. Today each delivery still costs more than it earns.'],
  'Mariner Grid': ['Plug a whole dock of boats in at once and the marina pays for the spike. We schedule the chargers around what the dock can handle.', 'Marinas sign annual contracts. Adding more docks could grow recurring sales if local approvals come through.'],
  'Copper Loom': ['A mill can lose a whole roll of fabric before anyone spots a flaw. We fit an optical inspector onto the line it already owns.', 'Paid retrofits drive our sales. We need the margin on each installation to cover future service visits.'],
  'Birdhouse Brief': ['I want a substitute walking into a new classroom to have a lesson they can teach that morning. We make those lesson packs for schools.', 'The business depends on districts buying access after the free trial. Budget approval is the hurdle.'],
  'Switchyard Lens': ['A railcar changes depots, but its repair history often stays behind. Our inspection record goes with the equipment.', 'A contract can cover several depots. We need to repeat our first rollout with independent customers.'],
  'Saltbox Studio': ['Creators shouldn’t have to reconcile three storefronts after teaching a course. We give them one checkout for courses and memberships.', 'More course sales through checkout can grow our revenue. Right now one creator accounts for most of that volume.'],
  'Patchbay Care': ['A therapist can have a free hour and still miss a patient across town. We help clinics schedule home visits around skills and travel time.', 'We can sell scheduling to clinics if the visits they recover are worth more than our service costs them.'],
  'Cobalt Pantry': ['At closing time a baker can count every loaf that didn’t sell. We use those counts to help plan tomorrow’s bake.', 'Bakeries pay for forecasts. The better we fit their daily routine, the stronger our chance of keeping those accounts.'],
  'Verge Courier': ['When a lab sample arrives warm, nobody knows which handoff went wrong. We record its temperature and who held it along the way.', 'Paid lab pilots can expand into chain-wide contracts. Hardware reliability matters to the margin we keep.'],
  'Silver Arcade': ['We turn empty retail space into a playable arcade. We’ve seen the crowd a free opening weekend can draw. Now we need to sell tickets.', 'Ticket revenue has to cover the machines, space and staff. Paid repeat visits would make the model work.'],
  'Fern Protocol': ['A contractor finishes a repair on Friday. Their network access can linger for months. We give plants a way to make that access expire.', 'Plants pay monthly for access management. Keeping existing sites and expanding to more plants could grow our value.'],
  'Silt Signal': ['A town shouldn’t need a separate lab trip for every water reading. Our monitors stay in the field and local technicians look after them.', 'We need water authorities to move from trials to paid monitoring contracts that cover field service.'],
  'Dovetail Lane': ['A builder can lose an evening typing prices from supplier PDFs. We put competing quotes side by side while the job is still up for bid.', 'Builders pay for our workspace. Regular use across new jobs gives them a reason to renew.'],
  'Paper Comet': ['We send kids a printed magazine shaped around what they love. The real test comes after the first issue arrives in the mail.', 'Subscriptions can bring repeat sales if families renew at full price and printing and postage leave a margin.'],
  'Kilowatt Kitchen': ['A struggling fridge can quietly run up a restaurant’s electricity bill. We show managers which unit needs attention.', 'A restaurant group can buy installations across its kitchens. Expansion has to cover equipment and support costs.'],
  'Halo Hatch': ['Small cages need a different kind of enrichment toy. We put together boxes that fit apartment birds and send them to their owners.', 'Repeat boxes can earn revenue beyond the first promotion if customers stay and fulfillment costs stay manageable.'],
  Meterfield: ['Solar installers enter the same information into town after town’s permit portal. We take that paperwork off their hands.', 'We earn money on each submission. Repeat permit filings can grow sales within our existing installer base.'],
  'Somersault Labs': ['A coach can’t watch every landing on a crowded gym floor. We built a sensor that gives them a second look.', 'Gyms would need to buy the hardware after a trial. We need evidence that the coaching benefit justifies the price.'],
  'Glass Finch': ['A reusable bottle is only reusable if someone gets it back. We route empties from retailers to the brands that need them.', 'Brands pay for returns routing. Regular volume can support profitable routes if collection costs stay under control.'],
  'Stairwell Press': ['Audio publishers track rights in one spreadsheet and royalties in another. We give them a single record for both.', 'Publishers already pay for our limited product. Renewals and wider use would give us room to grow.'],
  Oysterline: ['An oyster farmer has to promise inventory months before harvest. We help them forecast what they can deliver.', 'Farms pay for forecasts. If more of the farms already tracking harvests buy forecasts, sales can grow.'],
  'Bright Hull': ['A boater looking for an overnight slip still calls marinas one by one. We let them book an available slip from their phone.', 'Bookings through the app can earn a fee. A listing earns us little if the boater still books by phone.'],
  'Lattice Bench': ['Move a sample to a different lab and its experiment history can disappear. We keep the record with the sample.', 'Labs renew access and can add sister sites. That expansion can grow recurring sales from relationships we already have.'],
};

const dollars = new Intl.NumberFormat('en-US', {style:'currency',currency:'USD',maximumFractionDigits:0});
function realTerms(pitch: Pitch) {
  return pitch.equityLabel && !/not/i.test(pitch.equityLabel)
    ? `We’re asking for ${pitch.askLabel} for ${pitch.equityLabel} equity. A smaller check buys a proportional share.`
    : `We’re raising ${pitch.askLabel === 'Undisclosed' ? 'an amount that has not been disclosed' : pitch.askLabel}. The equity in this round has not been publicly reported.`;
}
export function openingPitch(pitch: Pitch) {
  if (pitch.startupId) return 'We are the team behind ' + pitch.name + '. ' + pitch.problem + ' ' + pitch.traction + ' ' + realTerms(pitch);
  const equity = (100 * pitch.ask / (pitch.ask + pitch.valuation)).toFixed(1);
  return 'I’m the founder of ' + pitch.name + '. ' + scripts[pitch.name][0] + ' ' + pitch.traction
    + ' We’re raising ' + dollars.format(pitch.ask) + ' for ' + equity + '% of the company.';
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
  switch (question) {
    case 'returns': return scripts[pitch.name][1] + ' As a shareholder, you could profit if you sell your stake for more than you paid. You could also lose your investment.';
    case 'demand': return pitch.traction;
    case 'evidence': return caseFor(pitch.id).evidence;
    case 'risk': return 'Here’s the risk I’d want you to weigh. ' + pitch.risk;
    case 'terms': {
      const equity = (100 * pitch.ask / (pitch.ask + pitch.valuation)).toFixed(1);
      return 'We’re asking for ' + dollars.format(pitch.ask) + ' at a ' + dollars.format(pitch.valuation) + ' pre-money valuation. At that price, the full round would buy about ' + equity + '% of the company. A smaller check buys a proportional share.';
    }
  }
}
