import { pitches, type Term } from './data.ts';
import { scenarios } from './scenarios.ts';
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

interface CaseFile extends Omit<InvestorCase, 'story' | 'reasons' | 'supported'> {
  future: 'hit' | 'miss';
  closing?: string;
  reasons: [string, string, string];
  supported: 0 | 1 | 2;
}

const files: Record<string, CaseFile> = {
  Docklight: {
    future: 'hit', multiple: 3.4,
    evidence: 'Four of five ports renewed for a second year at full price. The two largest still supply 72% of subscription revenue.',
    reasons: ['Renewals show that ports will keep paying.', 'Five ports each supply a similar share of sales.', 'Higher prices drove the increase in renewals.'],
    supported: 0,
    feedback: 'Four full-price renewals support repeat demand. Losing either large port would still hurt annual recurring revenue.',
  },
  'Moss Relay': {
    future: 'miss', multiple: 0.2,
    closing: 'A repair shop bought the remaining sensors and parts when Moss Relay closed.',
    evidence: 'All 11 pilot installations went through one distributor. Its contract promises no minimum orders and allows cancellation on 30 days’ notice.',
    reasons: ['The contract secures a year of installation orders.', 'A second installer has already served the pilots.', 'Access to farms depends on a cancellable contract.'],
    supported: 2,
    feedback: 'Checking the distributor agreement exposed a risk the working sensors could never settle. One company controlled access to all 11 farms.',
  },
  'Pixel Orchard': {
    future: 'miss', multiple: 0,
    closing: 'The studio shut down with no cash left for shareholders.',
    evidence: 'Of 1,000 players who installed during the giveaway, 60 played a week later and 12 bought a tree in the first month.',
    reasons: ['The giveaway proved demand at full price.', 'A big download count hid weak repeat use.', 'Most returning players bought a tree.'],
    supported: 1,
    feedback: 'Only 6% came back a week later. The install count alone gave little reason to expect lasting sales.',
  },
  'Quiet Ledger': {
    future: 'hit', multiple: 3.1,
    evidence: 'Last month’s invoices show $13,000 in monthly subscriptions across 26 hotels, plus $4,000 in one-time setup fees.',
    reasons: ['Subscriptions provide a $13,000 monthly base.', 'Monthly recurring revenue has reached $17,000.', 'Each new hotel brings $4,000 a month in fees.'],
    supported: 0,
    feedback: 'The hotels had committed to $13,000 a month. The setup fees increased that month’s receipts only. An interruption to booking data could still put renewals at risk.',
  },
  'Fable Kiln': {
    future: 'miss', multiple: 0.4,
    closing: 'A manufacturer bought the design at a discount when the studio orders fell through.',
    evidence: 'Each module costs a studio $6,000. In the first cold-weather trial it saved $600 a year, and the studio requires payback within four years.',
    reasons: ['The trial meets the buyer’s four-year payback limit.', 'Energy savings cover the price in the first winter.', 'The cold-site payback period exceeds the buyer’s limit.'],
    supported: 2,
    feedback: 'At $600 in annual savings a $6,000 module takes ten years to pay back. A working prototype still has to make economic sense for the buyer.',
  },
  'Basin Bloom': {
    future: 'miss', multiple: 0,
    closing: 'The exchange spent its remaining cash winding down.',
    evidence: 'The exchange earned $8 per order after direct costs. At the 270-order spring volume, that covered less than one month of its $3,000 fixed costs.',
    reasons: ['Spring orders cover the full year’s overhead.', 'Profitable orders still leave an annual funding gap.', 'Each extra order loses $8 before overhead.'],
    supported: 1,
    feedback: 'The whole spring pilot contributed $2,160 toward overhead. Covering twelve months of fixed costs needs substantially more orders or higher earnings per order.',
  },
  Counterfoil: {
    future: 'hit', multiple: 3.3,
    evidence: 'Thirty-eight of the first 40 firms renewed at $2,400 per year. In interviews, 31 renewing firms named deadline accuracy as their reason.',
    reasons: ['Forty firms are committed for the next renewal term.', 'Retention establishes accuracy on every new form.', 'Renewals tie most early customers to another year of revenue.'],
    supported: 2,
    feedback: 'The 38 renewals secured $91,200 of annual recurring revenue. Accuracy mattered to those buyers, which makes testing revised forms a sensible condition for expansion.',
  },
  'Afterglow Parcel': {
    future: 'miss', multiple: 0,
    evidence: 'At the regular $9 delivery fee, a courier run costs $11 per parcel before central overhead. Only 2 of 40 recent runs carried a second parcel.',
    reasons: ['More one-parcel runs deepen the loss.', 'Removing the promotion makes a single parcel profitable.', 'Most runs already share the courier cost across parcels.'],
    supported: 0,
    feedback: 'A regular-price parcel loses $2 on delivery alone. Shared runs could change the calculation, but the team had shown only two such runs.',
  },
  'Mariner Grid': {
    future: 'hit', multiple: 2.7,
    evidence: 'The nine operating marinas each pay $18,000 a year. Six proposed marina sites are waiting on permits and have signed no contracts.',
    reasons: ['The six proposed sites already count toward ARR.', 'The operating sites support $162,000 in ARR.', 'All fifteen sites have secured electrical approval.'],
    supported: 1,
    feedback: 'Nine signed annual contracts at $18,000 make $162,000 in ARR. The six sites in the pipeline could add revenue after approval and a sale.',
  },
  'Copper Loom': {
    future: 'miss', multiple: 0.55,
    closing: 'A local inspection business bought the two service contracts after expansion stopped.',
    evidence: 'One camera sells for $20,000 and costs $15,000 to build and install. A warranty visit abroad costs $6,000, all paid by Copper Loom.',
    reasons: ['Each overseas visit costs the mill $6,000.', 'The quoted installation price covers two overseas visits.', 'One overseas visit can erase an installation’s gross profit.'],
    supported: 2,
    feedback: 'A sale leaves $5,000 before a warranty visit. One $6,000 trip can wipe that out. The missing figure was how often the cameras would need service.',
  },
  'Birdhouse Brief': {
    future: 'miss', multiple: 0.25,
    closing: 'The founders sold the lesson library to a publisher as they wound down.',
    evidence: 'Three district buyers confirmed that their next budget vote is 11 months away. The team has seven months of cash and zero signed orders.',
    reasons: ['Expected purchasing dates fall beyond current runway.', 'Three budgets already include an order for the packs.', 'Districts made binding orders when they joined the pilot.'],
    supported: 0,
    feedback: 'Calling the buyers revealed a four-month gap between cash running out and the earliest expected vote in those districts. A well-liked trial still needed a paying buyer.',
  },
  'Switchyard Lens': {
    future: 'hit', multiple: 4.1,
    evidence: 'One operator owns all three paying depots. This quarter its head office paid a separate fee to bring 15 years of inspection records into the system.',
    reasons: ['Three separate rail customers now pay for the system.', 'The records migration gives the operator a reason to stay.', 'The migration fee guarantees contracts at new depots.'],
    supported: 1,
    feedback: 'The operator spent money to make old records usable across depots. That investment makes switching harder, while the single buyer still controls every renewal.',
  },
  'Saltbox Studio': {
    future: 'miss', multiple: 0.1,
    closing: 'The checkout technology was sold for a fraction of the money raised.',
    evidence: 'Last quarter one instructor generated $74,000 of the platform’s $100,000 in fees. Their next course is listed on a rival checkout.',
    reasons: ['A single creator puts most of the fee revenue at risk.', 'The other creators already cover the missing $74,000.', 'Last quarter’s fee total is contracted subscription revenue.'],
    supported: 0,
    feedback: 'One creator supplied 74% of fees, and their next launch was elsewhere. Overall growth concealed how quickly losing one customer could shrink sales.',
  },
  'Patchbay Care': {
    future: 'hit', multiple: 3.2,
    evidence: 'Each urban visit brings the clinic $90 after therapist pay. Scheduling and travel now cost $55, down from $80. The rural pilot still costs $98 per visit on the same basis.',
    reasons: ['Rural visits produce the same savings as urban visits.', 'Urban clinics now keep $90 per visit after travel.', 'Urban routes leave a surplus while rural routes lose money.'],
    supported: 2,
    feedback: 'Urban visits leave $35 after those costs. Rural visits lose $8. The evidence supported selling to clinics with dense routes, with rural expansion still unproven.',
  },
  'Cobalt Pantry': {
    future: 'hit', multiple: 3.1,
    evidence: 'Of 20 bakeries eligible to renew, 18 paid for a second year at $1,200 each. Those renewals required no sales commission.',
    reasons: ['Every pilot bakery has renewed for a second year.', 'Repeat purchases add value beyond the first sale.', 'The renewals guarantee revenue for three years.'],
    supported: 1,
    feedback: 'Those 18 bakeries committed another $21,600. The extra year gives a firmer basis for estimating customer lifetime value, though future support costs still matter.',
  },
  'Verge Courier': {
    future: 'miss', multiple: 0.45,
    closing: 'A hardware supplier bought the service accounts in a sale that only partly repaid the investors.',
    evidence: 'The company has $900,000 in cash and burns $100,000 a month. Replacing one deployed sensor batch would cost $600,000 after insurance.',
    reasons: ['The modeled recall cuts runway from nine months to three.', 'Insurance covers the full sensor replacement cost.', 'The lab expansions leave nine months of cash after a recall.'],
    supported: 0,
    feedback: 'At the current burn, a $600,000 recall would use six months of cash. Before the round closed, that was a measurable exposure even though nobody knew whether a recall would occur.',
  },
  'Silver Arcade': {
    future: 'miss', multiple: 0,
    closing: 'Lease payments used the remaining cash and the arcades closed.',
    evidence: 'The signed leases require $20,000 in rent per month. At the planned $10 ticket price, 180 customers have prepaid for opening month.',
    reasons: ['The ticket presale covers one month’s fixed rent.', 'Free opening-weekend visits can be booked as ticket revenue.', 'The presale covers less than a tenth of monthly rent.'],
    supported: 2,
    feedback: 'The presale brought in $1,800 against $20,000 of rent. Paying demand would have to grow sharply just to cover the leases.',
  },
  'Fern Protocol': {
    future: 'hit', multiple: 3.7,
    evidence: 'Six of eight plants paid for integrations with older machinery. Their maintenance leads estimate a switch would require six weeks of retesting per plant.',
    reasons: ['Retesting gives six plants a reason to keep the product.', 'Eight plants have exclusive contracts with Fern.', 'The incumbent cannot offer equivalent access controls.'],
    supported: 0,
    feedback: 'Six customers described a concrete switching cost. An incumbent could still compete, but a similar feature would have to justify six weeks of retesting.',
  },
  'Silt Signal': {
    future: 'miss', multiple: 0.3,
    closing: 'Another monitoring company bought the field equipment as the pilots ended.',
    evidence: 'Four authorities signed trial reports. Only one has a budget to buy monitors this year, and that purchase still requires a competitive tender.',
    reasons: ['All four reports commit the authorities to paid orders.', 'The trials show field interest with limited evidence of sales.', 'One funded authority has already awarded its contract.'],
    supported: 1,
    feedback: 'The trial reports showed the equipment worked in the field. Three buyers lacked this year’s budget, and the fourth could still choose a competitor.',
  },
  'Dovetail Lane': {
    future: 'hit', multiple: 3,
    evidence: 'The team spent $3,000 in total sales and marketing costs to add 20 paying builders in its home region. Each contributes $50 a month after direct service costs.',
    reasons: ['Acquiring a builder costs $50 on average.', 'Each acquired builder pays back in one month.', 'Three paid months recover the average acquisition cost.'],
    supported: 2,
    feedback: 'Acquiring a home-region builder cost $150. Three months at $50 in contribution covers that amount. Buyers in a region with fewer supplier feeds may behave differently.',
  },
  'Paper Comet': {
    future: 'miss', multiple: 0,
    closing: 'The magazine stopped mailing and shareholders received nothing.',
    evidence: 'A full-price issue sells for $8. Printing and postage for an individual copy cost $8.60 at the campaign’s volume.',
    reasons: ['An individual issue loses money even at full price.', 'Moving from trial to full price covers printing and postage.', 'Each full-price issue contributes 60 cents to overhead.'],
    supported: 0,
    feedback: 'An $8 sale has a direct cost of $8.60. Repeat orders at those prices would increase the loss unless the team found a cheaper way to print or deliver.',
  },
  'Kilowatt Kitchen': {
    future: 'hit', multiple: 3.5,
    evidence: 'The diner group pays $200 per site per month for all 47 live installations. Its $23,500 setup payment covers one-time electrical work.',
    reasons: ['The setup payment recurs every year.', 'The live installations support $112,800 in ARR.', 'The whole group generates $9,400 a year in subscriptions.'],
    supported: 1,
    feedback: 'The 47 sites generate $9,400 a month, or $112,800 annualized. Setup work stays outside ARR, and the whole subscription stream still depends on one diner group.',
  },
  'Halo Hatch': {
    future: 'miss', multiple: 0.15,
    closing: 'A pet wholesaler purchased the leftover inventory when subscriptions ended.',
    evidence: 'The promotion cost $36 per new subscriber. Each box contributes $9 after direct costs. Of the first 100 subscribers, only 22 bought a fourth box.',
    reasons: ['Four boxes recover acquisition cost for most of the cohort.', 'The first box covers the cost of acquiring a subscriber.', 'Most of the cohort left before acquisition cost was recovered.'],
    supported: 2,
    feedback: 'The fourth paid box is the payback point. Only 22 of 100 subscribers reached it. The promotion brought sign-ups, but retention limited their value.',
  },
  Meterfield: {
    future: 'miss', multiple: 0.6,
    closing: 'A contractor acquired the remaining town integrations at a reduced price.',
    evidence: 'The state’s published pilot covers the towns behind 68% of paid filings. Installers can carry their saved permit data into the pilot at no charge.',
    reasons: ['Moving the busiest filings to the pilot has little data-transfer cost.', 'The state pilot covers every town Meterfield serves.', 'Most paid filings come from outside the state pilot.'],
    supported: 0,
    feedback: 'The state had outlined a low-cost switch for towns generating over two thirds of filings. The paying user count alone overstated the protection those relationships offered.',
  },
  'Somersault Labs': {
    future: 'miss', multiple: 0.2,
    closing: 'A distributor bought the prototypes and patents when the founders stopped production.',
    evidence: 'Of 20 gyms interviewed, four have equipment budgets above the $8,000 asking price. All three pilot gyms belong to that group of four.',
    reasons: ['Most interviewed gyms can afford the product at its current price.', 'The pilots overrepresent gyms that can afford the hardware.', 'The four eligible gyms have signed equipment orders.'],
    supported: 1,
    feedback: 'Every pilot came from the four better-funded gyms. Counting every gym in the addressable market at the pilot price assumes purchasing power the interviews did not show.',
  },
  'Glass Finch': {
    future: 'hit', multiple: 3,
    evidence: 'A retailer tested pickups on its existing trucks in six stores. All six kept the routine for 12 weeks, and the two beverage brands renewed their paid routes.',
    reasons: ['The retailer has ordered a rollout across its entire chain.', 'Six retailers now pay Glass Finch directly.', 'The pickup routine has worked long enough for both brands to renew.'],
    supported: 2,
    feedback: 'Twelve weeks of repeat collections and two paid renewals made the route network a plausible acquisition target. Scaling still required more stores to adopt the routine.',
  },
  'Stairwell Press': {
    future: 'miss', multiple: 1,
    closing: 'Profits from the backlist eventually funded a buyback at the angels’ original price.',
    evidence: 'The team identified 90 independent publishers large enough to use the ledger. At the six customers’ current $200 monthly price, all 90 would generate $216,000 a year.',
    reasons: ['The current segment and price put a ceiling on annual sales.', 'The six customers already pay $216,000 a year.', 'All 90 publishers have committed to using the ledger.'],
    supported: 0,
    feedback: 'Even selling to all 90 prospective buyers at today’s price would yield $216,000 annually. Renewals supported a specialist business while the size of an eventual exit remained uncertain.',
  },
  Oysterline: {
    future: 'hit', multiple: 3.5,
    evidence: 'Ten farms pay for forecasts. Eight shared dated orders showing they had changed a harvest commitment after a forecast. All those records come from the same mild winter.',
    reasons: ['The forecasts have held through several severe winters.', 'The records show farmers used forecasts to make real decisions.', 'Every farm that tracks a harvest pays for its forecasts.'],
    supported: 1,
    feedback: 'Dated orders showed growers acted on the forecasts. That is stronger evidence of use than logins alone. Performance in a harsh winter was still an open question.',
  },
  'Bright Hull': {
    future: 'miss', multiple: 0,
    closing: 'The marketplace closed before it could pay anything back to investors.',
    evidence: 'Marinas confirmed 80 bookings from last month’s 100 app inquiries. Only eight bookings went through the app’s $10 checkout. Phone bookings pay the platform no fee.',
    reasons: ['All 80 confirmed bookings paid a platform fee.', 'Most inquiries converted at the platform checkout.', 'The platform earned fees on only a tenth of confirmed bookings.'],
    supported: 2,
    feedback: 'Eight of 80 confirmed bookings paid the fee, earning the app $80. The other 72 bookings benefited the marinas but contributed nothing to platform revenue.',
  },
  'Lattice Bench': {
    future: 'hit', multiple: 2.9,
    evidence: 'Twelve labs renewed for a year at $24,000 each. Three also signed separately for sister sites. The company still quotes large archive migrations as one-time projects.',
    reasons: ['The twelve base renewals secure $288,000 of annual recurring revenue.', 'One-time archive projects belong in annual recurring revenue.', 'All twelve labs have committed to a sister site.'],
    supported: 0,
    feedback: 'Twelve renewals at $24,000 give the business a $288,000 annual base before the extra sites. Unpredictable migration work still takes time and sits outside ARR.',
  },
};

export function caseFor(id: number): InvestorCase {
  const pitch = pitches[id];
  const real = pitch?.startupId ? realCases[pitch.startupId] : undefined;
  if (pitch?.startupId && real) {
    return { story: realStory(pitch.startupId), multiple: pitch.multiple, evidence: real.evidence, reasons: [...real.reasons], supported: real.supported, feedback: real.feedback };
  }
  const file = pitch && files[pitch.name];
  if (!file) throw new RangeError(`Unknown pitch ${id}`);
  const { future, closing, multiple, evidence, reasons, supported, feedback } = file;
  const story = scenarios[pitch.name][future === 'hit' ? 0 : 1];
  return { story: closing ? story + ' ' + closing : story, multiple, evidence, reasons: [...reasons], supported, feedback };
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
