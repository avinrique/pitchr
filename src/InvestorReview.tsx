import { effectiveMultiple } from '../shared/economy.mjs';
import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { pitches } from './data';
import { money, roundLabel } from './Home';
import { caseFor } from './investorCases';
import { campaignLength, campaignTarget, investor, perFounderCap, positionNet, useInvestor, type HandRecord } from './investorGame';
import { PitchArt } from './PitchArt';
import { Timeline } from './founding/Timeline';
import { researchById } from './founding/research';
import { startupById } from './founding/startups';
import './founding/founding.css';
import './investor-slip.css';
import { ResultBurst } from './ResultBurst';

const signedMoney = (amount: number) => (amount > 0 ? '+' : '') + money(amount);
const direction = (amount: number) => amount > 0 ? 'gain' : amount < 0 ? 'loss' : undefined;

function CompanyOutcome({ id, hand }: { id: number; hand: HandRecord }) {
  const pitch = pitches[id];
  const result = caseFor(id);
  const position = hand.positions.find(item => item.id === id);
  const cap = perFounderCap(hand.start);
  const alternativeStake = position?.stake === cap ? Math.floor(cap / 2) : cap;
  const [timeline, setTimeline] = useState(false);
  const research = pitch.startupId ? researchById(pitch.startupId) : undefined;
  const startup = pitch.startupId ? startupById(pitch.startupId) : undefined;
  return <article className="slip-outcome" aria-labelledby={'outcome-company-' + id}>
    <div className="slip-outcome-top">
      <div className="slip-print"><PitchArt pitch={pitch}/></div>
      <div className="slip-outcome-name"><span className="slip-caption">{!position ? 'Unavailable this round'
        : (id === hand.reserved ? 'Reserved offer' : 'Second offer') + ' · ' + (position.stake ? 'Backed' : 'Passed')}</span>
        <h4 id={'outcome-company-' + id}>{pitch.name}</h4></div>
      <div className="slip-multiple"><strong>{Number(result.multiple.toFixed(2))}×</strong><small>Coins returned</small></div>
    </div>
    {research && <div className="slip-score">
      <p><strong>Gold Standard: {research.goldStandard.rating} ({research.goldStandard.multiplier}×), paid at {effectiveMultiple(research.goldStandard.multiplier)}× after dilution{position && position.stake > 0 && !position.supported ? ' and 20% less because your thesis was off' : ''}</strong></p>
      {position && <p className="slip-score-math">{position.stake
        ? <>You invested {money(position.stake)} → {money(position.stake + position.net)} back ({position.net >= 0 ? '+' : ''}{money(position.net)}).</>
        : <>You passed, so you kept your coins.</>}</p>}
      <p className="slip-score-why">{research.goldStandard.reason}</p>
    </div>}
    <p className="slip-story">{result.story}</p>
    {research && startup && <button type="button" className="text-button" onClick={() => setTimeline(true)}>See the full timeline and sources</button>}
    {timeline && research && startup && <div className="fs-sheet fs-sheet-fixed" role="dialog" aria-modal="true" aria-label={'What really happened to ' + pitch.name}>
      <Timeline startup={startup} research={research} decision={position?.stake ? 'invest' : 'pass'} onDone={() => setTimeline(false)} doneLabel="Back to the review"
        decided={!!position} />
    </div>}
    {position && <div className="slip-call-review">
      {alternativeStake !== position.stake && <p className="slip-sizing">A {money(alternativeStake)} position would have returned {signedMoney(positionNet(id, alternativeStake, !position.supported))} net.</p>}
      <details className="slip-feedback" open>
        <summary>Decision review <span>{position.supported ? 'Evidence supported' : 'Evidence missed'}</span></summary>
        <p><strong>Your reasoning</strong> {result.reasons[position.reason]}</p>
        {!position.supported && <p><strong>Supported claim</strong> {result.reasons[result.supported]}</p>}
        <p>{result.feedback}</p>
      </details>
    </div>}
  </article>;
}

function RoundReceipt({ hand }: { hand: HandRecord }) {
  const committed = hand.positions.reduce((sum, position) => sum + position.stake, 0);
  // The deal check's coins are already in hand.start, so add them back to show the whole round.
  const net = hand.end - hand.start + hand.quizCoins;
  const supported = hand.positions.filter(item => item.supported).length;
  const orderedIds = [hand.reserved, hand.second, ...hand.ids.filter(id => id !== hand.reserved && id !== hand.second)];
  return <>
    <div className="slip-balance">
      <div><span className="slip-caption">Closing balance</span><strong>{money(hand.end)}</strong></div>
      <div><span className="slip-caption">Round net</span><strong data-direction={direction(net)}>{signedMoney(net)}</strong></div>
    </div>
    <div className="slip-review-intro">
      <div><h3>Company outcomes</h3><p>The return multiple includes the original stake and later-round dilution (35%). 1× means you broke even. A wrong thesis costs a further 20%.</p></div>
      <div className="slip-learning">
        <strong>{supported}/{hand.positions.length} theses right</strong>
        <span>Deal check {hand.quizAnswer === null ? 'skipped' : `${hand.quizCorrect ? 'correct' : 'missed'} (${signedMoney(hand.quizCoins)})`} · {money(committed)} invested</span>
      </div>
    </div>
    <div className="slip-outcomes">{orderedIds.map(id => <CompanyOutcome key={id} id={id} hand={hand}/>)}</div>
  </>;
}

function CampaignReport({ journal, start }: { journal: HandRecord[]; start: number }) {
  const end = journal[journal.length - 1].end;
  const net = end - start;
  const target = campaignTarget(start);
  const positions = journal.flatMap(hand => hand.positions);
  const supported = positions.filter(item => item.supported).length;
  const quizzes = journal.filter(hand => hand.quizCorrect).length;
  return <section className="slip-campaign" aria-labelledby="campaign-title">
    <div><span className="slip-caption">Ten-round campaign report</span>
      <h3 id="campaign-title">{end >= target ? 'You reached the fund target.' : 'Your fund closed below target.'}</h3>
      <p>You opened with {money(start)} and finished with <strong>{money(end)}</strong>. Your target was {money(target)}.</p></div>
    <dl className="slip-receipt">
      <div><dt>Campaign net</dt><dd data-direction={direction(net)}>{signedMoney(net)}</dd></div>
      <div><dt>Reasons supported</dt><dd>{supported} / {positions.length}</dd></div>
      <div><dt>Deal checks right</dt><dd>{quizzes} / {journal.length}</dd></div>
    </dl>
  </section>;
}

export function InvestorReview() {
  const { round, journal, phase, campaignStart } = useInvestor();
  const [selectedRound, setSelectedRound] = useState<number | null>(null);
  const latest = journal.at(-1);
  if (phase !== 'review' || !latest) return null;
  const selected = journal.find(hand => hand.round === selectedRound) ?? latest;
  const finished = round === campaignLength;
  return <section className="investor-slip investor-review" aria-labelledby="review-title">
    <header className="slip-heading">
      <div><span className="slip-caption">Hand {roundLabel(selected.round)}</span>
        <h2 id="review-title" tabIndex={-1}>Investor journal</h2></div>
      {journal.length > 1 && <label className="slip-journal-select">Review a round
        <select value={selected.round} onChange={event => setSelectedRound(Number(event.target.value))}>
          {journal.map(hand => <option key={hand.round} value={hand.round}>Round {roundLabel(hand.round)}</option>)}
        </select></label>}
    </header>
    <ResultBurst key={'burst-' + latest.round} net={latest.end - latest.start}
      label={finished ? (latest.end >= campaignTarget(campaignStart) ? 'Fund target reached!' : 'Campaign over') : undefined}/>
    {finished && <CampaignReport start={campaignStart} journal={journal}/>}
    <RoundReceipt key={selected.round} hand={selected}/>
    <footer className="slip-review-close">
      <button type="button" className="slip-primary" onClick={() => finished ? investor.restart() : investor.next()}>
        {finished ? 'Start a new campaign' : 'Deal round ' + roundLabel(round + 1)}<ArrowRight size={17} aria-hidden="true"/>
      </button>
    </footer>
  </section>;
}
