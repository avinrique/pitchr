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
export type Pitch = PitchInput & { id: number };
type PitchRow = [string, string, string, string, string, string, string, number, number, string, number, number, number, ...Term[]];

// Financing figures are in millions. Downside is the fraction of the stake lost on failure.
const rows: PitchRow[] = [
  ['Docklight', 'Logistics', 'Seed', 'A live arrival board for small ports.', 'Dispatchers coordinate arrivals by radio and miss berth changes.', 'Five ports pay for the product and use it daily.', 'A former harbormaster and a fleet software engineer.', 1.8, 8, 'Two ports account for most of the revenue.', 3.4, .75, .62, 'Traction', 'ARR', 'Valuation'],
  ['Moss Relay', 'Climate', 'Pre-seed', 'Sensors that find water leaks under farms.', 'Irrigation losses often become visible only after a failed harvest.', 'A dry-season pilot flagged leaks on 11 farms.', 'An irrigation technician and an embedded systems engineer.', .85, 4, 'Installation depends on a single equipment distributor.', 4, .9, .39, 'TAM', 'SAFE', 'Due diligence'],
  ['Pixel Orchard', 'Consumer', 'Seed', 'An app where collectible trees grow with daily check-ins.', 'Virtual collectors say existing games demand too much time.', 'Downloads spiked after a giveaway. Few users return after a week.', 'Two mobile game artists and a freelance developer.', 2.4, 15, 'Paid installs mask weak retention.', 5, 1, .12, 'Churn', 'CAC', 'Runway'],
  ['Quiet Ledger', 'Fintech', 'Seed', 'Reconciliation tools for independent hotel groups.', 'Hotel managers spend hours matching bookings with card settlements.', 'Twenty-six locations pay monthly and two groups expanded.', 'A hotel controller and an engineer who built payment systems.', 1.6, 9, 'A large booking platform could limit data access.', 3.1, .7, .64, 'MRR', 'Churn', 'Moat'],
  ['Fable Kiln', 'Manufacturing', 'Pre-seed', 'Heat recovery modules for community ceramics studios.', 'Small studios can’t justify industrial heat recovery equipment.', 'A prototype cut energy use at three studios.', 'A mechanical engineer and a studio owner.', 1, 5, 'Reported savings may not hold in colder buildings.', 3.2, .8, .38, 'Unit economics', 'Pre-money', 'Gross margin'],
  ['Basin Bloom', 'Agriculture', 'Seed', 'A marketplace for surplus greenhouse seedlings.', 'Growers compost healthy seedlings while nearby farms order new stock.', 'A regional pilot booked 270 orders during spring.', 'Two growers and an engineer who built a produce exchange.', 1.2, 7, 'Year-round demand remains unproven.', 2.6, .8, .41, 'TAM', 'Gross margin', 'Churn'],
  ['Counterfoil', 'Legal tech', 'Seed', 'A deadline tracker for small immigration practices.', 'Case deadlines are copied by hand from notices into shared calendars.', 'Forty firms subscribe and renewals are strong.', 'An immigration lawyer and a document processing engineer.', 1.9, 10, 'Accuracy needs to hold as the product handles new form types.', 3.3, .7, .65, 'ARR', 'LTV', 'Lead investor'],
  ['Afterglow Parcel', 'Commerce', 'Pre-seed', 'Same-evening delivery for boutique shop orders.', 'Local shops lose sales when online orders arrive too late.', 'Two neighborhoods tried the service at promotional prices.', 'A bike courier manager and an online store operator.', 2, 12, 'Delivery costs already exceed order revenue before discounts.', 4.2, 1, .16, 'Unit economics', 'Burn rate', 'Pivot'],
  ['Mariner Grid', 'Energy', 'Series A', 'Load scheduling for marinas with electric docks.', 'Simultaneous boat charging causes expensive demand spikes.', 'Nine marinas have signed annual contracts.', 'A power engineer and the former operator of a marina group.', 6, 26, 'Expansion depends on local electrical approvals.', 2.7, .6, .59, 'Term sheet', 'ARR', 'Pro-rata'],
  ['Copper Loom', 'Hardware', 'Seed', 'An optical retrofit for aging textile inspection lines.', 'Fabric defects often go undetected until a full roll is finished.', 'Two mills moved from trial to paid installation.', 'A textile engineer and a machine vision researcher.', 2.2, 11, 'The current design is expensive to service overseas.', 3.6, .85, .49, 'Gross margin', 'Runway', 'Vesting'],
  ['Birdhouse Brief', 'Education', 'Pre-seed', 'Lesson packs written for substitute teachers.', 'Substitutes often arrive without practical classroom plans.', 'Four school districts tried a free pilot.', 'A former teacher and a curriculum editor.', .7, 3.8, 'Budget approval takes nearly a year in target districts.', 2.8, .75, .32, 'TAM', 'Convertible note', 'Due diligence'],
  ['Switchyard Lens', 'Infrastructure', 'Seed', 'Inspection records that follow railway equipment.', 'Maintenance notes get lost between depots and contractors.', 'A paid contract now covers three regional depots.', 'A rail inspector and a security engineer.', 2.7, 12, 'A single customer controls the early rollout.', 4.1, .85, .52, 'Moat', 'Traction', 'Cap table'],
  ['Saltbox Studio', 'Creator tools', 'Seed', 'A single checkout for independent course makers.', 'Creators juggle separate storefronts, memberships, and refunds.', 'Revenue doubled after one creator launched a course.', 'A video producer and a payments designer.', 2.6, 17, 'One creator drives most sales and intends to leave.', 3.7, .95, .17, 'Churn', 'CAC', 'Liquidation preference'],
  ['Patchbay Care', 'Health', 'Seed', 'Scheduling for home rehabilitation visits.', 'Care coordinators can’t easily match patients with licensed therapists.', 'Two clinics have fewer missed visits after switching.', 'A physical therapist and a workforce scheduling engineer.', 2.3, 9, 'Rural routes may still be too expensive to serve.', 3.2, .85, .55, 'Unit economics', 'MRR', 'Syndicate'],
  ['Cobalt Pantry', 'Food', 'Seed', 'Inventory forecasts for independent bakeries.', 'Bakeries throw away unsold goods because forecasting is manual.', 'Thirty bakeries pay and regularly enter waste data.', 'A commercial baker and an inventory analyst.', 1.4, 6.5, 'Point-of-sale integrations need ongoing support.', 3.1, .65, .6, 'LTV', 'Gross margin', 'Traction'],
  ['Verge Courier', 'Health logistics', 'Series A', 'Cold-chain handoffs that record temperature and custody.', 'Couriers and labs can’t always see where sample shipments warmed up.', 'Two lab chains expanded after successful paid pilots.', 'A laboratory manager and an industrial sensing engineer.', 5.8, 29, 'A hardware recall could consume much of the cash reserve.', 2.8, .7, .57, 'Runway', 'Burn rate', 'Post-money'],
  ['Silver Arcade', 'Entertainment', 'Pre-seed', 'Pop-up arcades installed inside vacant retail units.', 'Shopping centers need reasons for visitors to stay longer.', 'One packed launch weekend was held with free admission.', 'An events promoter and a set designer.', 2.1, 13, 'The leases require rent long before ticket sales are proven.', 5.3, 1, .11, 'Burn rate', 'Runway', 'Due diligence'],
  ['Fern Protocol', 'Cybersecurity', 'Seed', 'Short-lived vendor access for industrial networks.', 'Contractor credentials remain active long after maintenance ends.', 'Eight plants pay monthly and track fewer orphaned accounts.', 'A plant network engineer and a former incident response lead.', 2.9, 14, 'An incumbent could bundle similar access controls.', 3.7, .75, .61, 'Moat', 'ARR', 'Exit'],
  ['Silt Signal', 'Environment', 'Seed', 'Water-quality monitors maintained by local technicians.', 'Municipalities collect samples infrequently because lab trips are costly.', 'Four water authorities completed field trials.', 'A lab chemist and an engineer who built weather stations.', 2.1, 8, 'Procurement schedules are uneven across cities.', 3.2, .8, .43, 'Traction', 'TAM', 'Pro-rata'],
  ['Dovetail Lane', 'Construction', 'Seed', 'A quote comparison workspace for small builders.', 'Builders retype supplier prices from PDF catalogues and emails.', 'Seventy builders pay and share comparisons weekly.', 'A quantity surveyor and a former spreadsheet developer.', 1.5, 7.8, 'Supplier price feeds are only available in one region.', 3, .65, .63, 'CAC', 'LTV', 'Lead investor'],
  ['Paper Comet', 'Media', 'Pre-seed', 'A personalized magazine mailed to kids each month.', 'Parents want more offline activities tailored to their child’s interests.', 'A pre-order campaign sold 440 discounted trial issues.', 'A children’s editor and a print sourcing manager.', 1.1, 5, 'Postage could erase the margin at regular prices.', 3, .9, .28, 'Gross margin', 'Churn', 'SAFE'],
  ['Kilowatt Kitchen', 'Energy', 'Seed', 'An energy dashboard for restaurant refrigeration.', 'Restaurant groups can’t see which units waste electricity or need service.', 'A diner group pays for 47 installations.', 'A refrigeration technician and an energy analyst.', 1.9, 9.8, 'Installation requires access during short maintenance windows.', 3.5, .75, .54, 'ARR', 'Moat', 'Term sheet'],
  ['Halo Hatch', 'Pets', 'Seed', 'Subscription boxes for apartment bird owners.', 'Owners struggle to find enrichment toys that fit small cages.', 'Online sign-ups rose during an influencer promotion.', 'A pet product designer and a marketing consultant.', 1.7, 11, 'Customers cancel once they build up enough toys.', 3.4, .95, .19, 'CAC', 'Churn', 'LTV'],
  ['Meterfield', 'Civic tech', 'Seed', 'Permit applications for small solar installers.', 'Installers file nearly identical paperwork in different town portals.', 'One hundred installers pay per submission.', 'A permit coordinator and a forms automation engineer.', 1.55, 7.7, 'A state portal could replace the busiest integrations.', 3, .7, .56, 'Moat', 'Unit economics', 'Valuation'],
  ['Somersault Labs', 'Fitness', 'Pre-seed', 'A sensor that helps gymnastics coaches track landings.', 'Coaches spot issues by eye across crowded practice floors.', 'Three gyms tested the hardware with advanced athletes.', 'A gymnastics coach and a motion sensing researcher.', .9, 5.8, 'Recreational gyms report little budget for equipment upgrades.', 3.9, .95, .27, 'TAM', 'Convertible note', 'Pre-money'],
  ['Glass Finch', 'Supply chain', 'Series A', 'Returns routing for reusable glass packaging.', 'Beverage brands lose reusable bottles between retailers and depots.', 'Two brands maintained paid contracts through a seasonal slowdown.', 'A beverage distributor and a reverse logistics engineer.', 5.1, 24, 'Growth requires retailers to change collection routines.', 3, .65, .54, 'Pro-rata', 'Exit', 'Cap table'],
  ['Stairwell Press', 'Publishing', 'Pre-seed', 'Rights tracking for independent audio publishers.', 'Small publishers reconcile rights and royalties from separate spreadsheets.', 'Six publishers pay for a limited version.', 'An audio rights agent and a data engineer.', .95, 4.6, 'The market may be too small for venture-scale returns.', 2.2, .65, .48, 'TAM', 'MRR', 'Exit'],
  ['Oysterline', 'Marine tech', 'Seed', 'Harvest forecasts for oyster farms.', 'Growers promise inventory months before crop yields are clear.', 'Seventeen farms track harvests and ten pay for forecasts.', 'An oyster farmer and a coastal data scientist.', 1.35, 6.8, 'Models have only seen one unusually mild winter.', 3.5, .8, .45, 'Traction', 'Vesting', 'Post-money'],
  ['Bright Hull', 'Travel', 'Seed', 'Vacant boat slips booked instantly from a phone.', 'Visiting boaters call several marinas to find an overnight slip.', 'Marinas list inventory, but most bookings still happen by phone.', 'A yacht broker and a travel marketplace developer.', 2.5, 16, 'Marinas often bypass the platform to avoid booking fees.', 4.1, 1, .14, 'Moat', 'Unit economics', 'Pivot'],
  ['Lattice Bench', 'Research tools', 'Series A', 'Sample tracking for small materials labs.', 'Technicians lose experiment history as samples move between labs.', 'Twelve labs renewed and three added sister sites.', 'A materials scientist and a lab software architect.', 5.7, 28, 'Data migrations are slow and costly in larger labs.', 2.9, .65, .67, 'ARR', 'Dilution', 'Liquidation preference'],
];

export const pitches: Pitch[] = rows.map((row, id) => {
  const [name, sector, stage, hook, problem, traction, team, ask, valuation, risk, multiple, downside, probability, ...terms] = row;
  return { id, name, sector, stage, hook, problem, traction, team, ask: ask * 1e6, valuation: valuation * 1e6, risk, multiple, downside, probability, terms };
});
