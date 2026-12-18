import { Bookmark, LockKeyhole, Target } from 'lucide-react';
import { pitches } from './data';
import { money, roundLabel } from './Home';
import { caseFor } from './investorCases';
import { canLock, investor, perFounderCap, useInvestor } from './investorGame';
import { PitchArt } from './PitchArt';
import { startupById } from './founding/startups';
import { investQuestion } from './founding/askLine';
import './investor-slip.css';

function Offer({ id, reserved, start, amount, reason }: {
  id: number; reserved: boolean; start: number; amount: number; reason?: number;
}) {
  const pitch = pitches[id];
  const { evidence, reasons } = caseFor(id);
  const cap = perFounderCap(start);
  const nameId = 'ticket-company-' + id;
  const amountId = 'ticket-amount-' + id;
  const startup = pitch.startupId ? startupById(pitch.startupId) : undefined;
  const ask = startup ? investQuestion(startup) : null;
  const limitsId = 'ticket-limits-' + id;

  return <article className="slip-offer" aria-labelledby={nameId}>
    {ask && <div className="slip-question"><strong>{ask.title}</strong><span>{ask.terms} · {ask.value}</span></div>}
    <header className="slip-company">
      <div className="slip-print"><PitchArt pitch={pitch}/></div>
      <div>
        <span className="slip-caption">{reserved ? <Bookmark size={13} aria-hidden="true"/> : <Target size={13} aria-hidden="true"/>}
          {reserved ? 'Reserved offer' : 'Second offer'}</span>
        <h3 id={nameId}>{pitch.name}</h3>
        <p>{pitch.sector}</p>
      </div>
    </header>
    <div className="slip-offer-body">
      <div className="slip-evidence"><h4>Evidence before close</h4><p>{evidence}</p></div>
      <fieldset className="slip-stake">
        <legend>Investment amount</legend>
        <div className="slip-amount-row">
          <label htmlFor={amountId} className="slip-dollar-input">
            <span aria-hidden="true">🪙</span><span className="sr-only">Gold Coins invested in {pitch.name}</span>
            <input id={amountId} type="number" inputMode="numeric" min={0} max={cap} step={1}
              placeholder="0" value={amount || ''} aria-describedby={limitsId}
              onChange={event => investor.stake(id, event.currentTarget.valueAsNumber || 0)}/>
          </label>
          <span id={limitsId}>Max {money(cap)}<small>25% of opening cash</small></span>
        </div>
        <div className="slip-chips" role="group" aria-label={'Set investment in ' + pitch.name}>
          <button className="slip-pass" type="button" aria-pressed={amount === 0}
            onClick={() => investor.stake(id, 0)}>Pass</button>
          {[5, 10, 25].map(percent => {
            const dollars = Math.min(cap, Math.floor(start * percent / 100));
            return <button key={percent} type="button" className="slip-chip" disabled={dollars === 0}
              aria-pressed={dollars > 0 && amount === dollars}
              aria-label={percent + '% of opening cash, ' + money(dollars)} title={money(dollars)}
              onClick={() => investor.stake(id, dollars)}>{percent}%</button>;
          })}
        </div>
      </fieldset>
      <fieldset className="slip-reasons">
        <legend>Which claim does the evidence support?</legend>
        {reasons.map((claim, index) => <label key={claim}>
          <input type="radio" name={'thesis-' + id} checked={reason === index}
            onChange={() => investor.reason(id, index)}/><span>{claim}</span>
        </label>)}
      </fieldset>
    </div>
  </article>;
}

export function InvestorTicket() {
  const state = useInvestor();
  const { reserved, second, start, stakes, reasons, round } = state;
  if (state.phase !== 'allocate' || reserved === null || second === null) return null;
  const eligible = [reserved, second];
  const committed = eligible.reduce((sum, id) => sum + (stakes[id] ?? 0), 0);
  const remaining = eligible.filter(id => reasons[id] === undefined).length;
  return <section className="investor-slip" aria-labelledby="ticket-title">
    <header className="slip-heading">
      <div><span className="slip-caption">Hand {roundLabel(round)}</span>
        <h2 id="ticket-title" tabIndex={-1}>Investment ticket</h2>
        <p>Back either founder, both, or pass. Most deals lose money after dilution, so only back a founder the evidence supports.</p></div>
    </header>
    <div className="slip-offers">
      {eligible.map(id => <Offer key={id} id={id} reserved={id === reserved} start={start}
        amount={stakes[id] ?? 0} reason={reasons[id]}/>)}
    </div>
    <footer className="slip-close">
      <dl className="slip-totals" aria-live="polite" aria-atomic="true">
        <div><dt>Total committed</dt><dd>{money(committed)}</dd></div>
        <div><dt>Cash held</dt><dd>{money(start - committed)}</dd></div>
      </dl>
      <div className="slip-lock">
        <button type="button" className="slip-primary" disabled={!canLock(state)} aria-describedby="ticket-lock-hint"
          onClick={() => investor.lock()}><LockKeyhole size={16} aria-hidden="true"/>Lock investments</button>
        <p id="ticket-lock-hint">{remaining > 0
          ? `Choose ${remaining === 1 ? 'one more reason' : 'a reason for each founder'} to lock.`
          : 'Locking is final and reveals all five outcomes.'}</p>
      </div>
    </footer>
  </section>;
}
