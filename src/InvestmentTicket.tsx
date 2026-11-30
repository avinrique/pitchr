import { useId, useState, type CSSProperties, type Ref } from 'react';
import type { Pitch } from './data';
import { hitNet, maxStake, missNet } from './game';
import { money } from './Home';
import './investment-ticket.css';

export interface InvestmentTicketProps {
  pitch: Pitch;
  bankroll: number;
  amount: number;
  onAmount: (wholeDollars: number) => void;
  amountHeadingRef?: Ref<HTMLHeadingElement>;
}

const percentages = [5, 10, 25] as const;

function netDollars(value: number) {
  if (value > 0) return '+' + money(value);
  return money(value === 0 ? 0 : value);
}

export function InvestmentTicket({ pitch, bankroll, amount, onAmount, amountHeadingRef }: InvestmentTicketProps) {
  const labels = useId();
  const cap = maxStake(bankroll);
  const min = cap ? 1 : 0;
  const stake = Math.max(min, Math.min(cap, Math.floor(amount)));
  const moneyAt = (percent: number) => Math.min(cap, Math.max(min, Math.floor(bankroll / (100 / percent))));
  // Small bankrolls can round several percentage choices to the same dollar.
  const [lastChoice, setLastChoice] = useState<number>(5);
  const pressed = moneyAt(lastChoice) === stake ? lastChoice : percentages.find(p => moneyAt(p) === stake);
  const travel = cap > min ? 100 * ((stake - min) / (cap - min)) : 0;
  const success = Math.round(100 * pitch.probability);
  const outcomes = [
    { name: 'Success', odds: success, net: hitNet(pitch, stake), className: 'it-success' },
    { name: 'Failure', odds: 100 - success, net: missNet(pitch, stake), className: 'it-failure' },
  ];
  const amountText = money(stake);

  return <aside className="investment-ticket" aria-labelledby="deal-choice">
    <h3 id="deal-choice" ref={amountHeadingRef} tabIndex={-1}>Investment amount</h3>
    <div id="deal-amount" className="it-amount" data-long={amountText.length > 14}>{amountText}</div>
    <input id="stake" type="range" className="it-range" min={min} max={cap} step={1}
      aria-labelledby="deal-choice" aria-describedby={labels + '-limits'} aria-valuetext={amountText}
      disabled={cap <= 1} value={stake} style={{ '--stake-fill': travel + '%' } as CSSProperties}
      onChange={e => onAmount(e.currentTarget.valueAsNumber)} />
    <div className="it-limits" id={labels + '-limits'}>
      {cap ? <><span>{money(min)} min</span><span>{money(cap)} max</span></> : <span>Bankroll is too low to invest.</span>}
    </div>
    <div className="it-presets" role="group" aria-labelledby={labels + '-presets'}>
      <span id={labels + '-presets'}>Share of bankroll</span>
      <div className="it-preset-buttons">
        {percentages.map(percent => <button key={percent} type="button" disabled={!cap}
          aria-pressed={!!cap && pressed === percent}
          onClick={() => { setLastChoice(percent); onAmount(moneyAt(percent)); }}>{percent}%</button>)}
      </div>
    </div>
    <div className="it-payouts">
      <h4>Potential outcomes</h4>
      <p>Net change to your bankroll</p>
      <div className="it-odds-bar" aria-hidden="true" style={{ '--success-odds': success + '%' } as CSSProperties}>
        <i/><i/>
      </div>
      <dl className="it-outcomes">{outcomes.map(outcome => {
        const payout = netDollars(outcome.net);
        return <div key={outcome.name} className={outcome.className}>
          <dt>{outcome.name} <b>{outcome.odds}%</b></dt>
          <dd data-long={payout.length > 10} data-neutral={outcome.net === 0}>{payout}</dd>
        </div>;
      })}</dl>
    </div>
  </aside>;
}
