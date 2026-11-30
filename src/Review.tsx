import { useEffect, useRef, useState } from 'react';
import { animate, useReducedMotion } from 'framer-motion';
import { Trophy } from 'lucide-react';
import { pitches } from './data';
import { game, getRank, type Decision } from './game';
import { money, roundLabel } from './Home';
import { netClass, signed } from './Play';

interface Forecast { low: number; high: number; expected: number }

function Count({ amount }: { amount: number }) {
  const reduced = useReducedMotion();
  const [value, setValue] = useState(reduced ? amount : 0);
  useEffect(() => {
    if (reduced) return;
    const controls = animate(0, amount, { duration: .85, onUpdate: setValue });
    return () => controls.stop();
  }, [amount, reduced]);
  return <><span className="forecast-count" aria-hidden="true">
    <span className="forecast-count-size">{signed(amount)}</span><span>{signed(reduced ? amount : value)}</span>
  </span><span className="sr-only">{signed(amount)}</span></>;
}

export function Brief({ pocket, pick, count, forecast, freeChoice, onOpen }: { onOpen: () => void; freeChoice: boolean; pocket: number; pick?: number; count: number; forecast: Forecast }) {
  const open = useRef<HTMLButtonElement>(null);
  const rail = useRef<HTMLElement>(null);
  useEffect(() => {
    open.current?.focus({ preventScroll: true });
    if (window.matchMedia('(pointer: coarse), (max-width: 650px)').matches) {
      rail.current?.scrollIntoView({ block:'nearest', behavior:'instant' });
    }
  }, []);
  return <section ref={rail} className="forecast-rail" role="dialog" aria-modal="true" aria-labelledby="brief-title"
    aria-describedby="brief-spin-result brief-description" onKeyDown={event => {
      if (event.key === 'Tab') { event.preventDefault(); open.current?.focus(); }
    }}>
    <div className="forecast-heading"><p id="brief-spin-result">
      {pick !== undefined && <>Your pick <strong>{pick}</strong> · </>}Landed <strong>{pocket}</strong>{pick === pocket && ' · Exact call'}
    </p><h2 id="brief-title">{count} pitch cards</h2></div>
    <div className="forecast-numbers"><dl>
      <div><dt>Max gain</dt><dd className="gain"><Count amount={forecast.high}/></dd></div>
      <div><dt>Max loss</dt><dd className="loss"><Count amount={forecast.low}/></dd></div>
      <div><dt>Expected net</dt><dd className={netClass(forecast.expected)}><Count amount={forecast.expected}/></dd></div>
    </dl>
    <p id="brief-description">At 25% of your bankroll per pitch. Expected net weights the outcomes by their odds{freeChoice ? ' across all card orders' : ''}.</p></div>
    <button ref={open} className="desk-spin" onClick={onOpen}>Open the deck</button>
  </section>;
}

export function Review({ round, start, end, forecast, decisions, xp, startXP, learned, startLearned, onDecisions }: {
  round: number; start: number; end: number; forecast: Forecast; decisions: Decision[];
  xp: number; startXP: number; learned: number; startLearned: number; onDecisions: () => void;
}) {
  const net = end - start;
  const range = forecast.high - forecast.low;
  const position = range ? Math.max(0, Math.min(100, (net - forecast.low) / range * 100)) : 50;
  const invested = decisions.filter(decision => decision.stake > 0);
  const sorted = [...decisions].sort((a, b) => b.net - a.net);
  const hits = invested.filter(decision => decision.result === 'hit').length;
  const rank = getRank(xp);
  const describe = (decision?: Decision) => {
    if (!decision) return 'No decisions';
    const result = decision.result === 'pass' ? 'passed' : signed(decision.net);
    return pitches[decision.pitchId].name + ' (' + result + ')';
  };
  return <section className="card casefile portfolio-review" aria-labelledby="review-title">
    <div className="section-heading"><span className="eyebrow">Round {roundLabel(round)} · Performance review</span>
      <h2 id="review-title" tabIndex={-1}>The round is in</h2>
    </div>
    <dl className="review-metrics">
      <div><dt>Starting bankroll</dt><dd>{money(start)}</dd></div>
      <div><dt>Ending bankroll</dt><dd>{money(end)}</dd></div>
      <div><dt>Net result</dt><dd className={netClass(net)}>{signed(net)}</dd></div>
      <div><dt>Return</dt><dd className={netClass(net)}>{start ? `${(net / start * 100).toFixed(1)}%` : '—'}</dd></div>
    </dl>
    <div className="range">
      <div className="split"><strong>Deck range</strong><span>Realized {signed(net)}</span></div>
      <div className="range-track" role="meter" aria-label="Realized result within deck range" aria-valuemin={0} aria-valuemax={100}
        aria-valuenow={Math.round(position)} aria-valuetext={`${signed(net)} between ${signed(forecast.low)} and ${signed(forecast.high)}`}>
        <i style={{ left: `${position}%` }} />
      </div>
      <div className="split fine"><span>Worst {signed(forecast.low)}</span><span>Best {signed(forecast.high)}</span></div>
    </div>
    <dl className="review-metrics secondary-metrics">
      <div><dt>Invested / Passed</dt><dd>{invested.length} / {decisions.length - invested.length}</dd></div>
      <div><dt>Hit rate</dt><dd>{invested.length ? `${Math.round(hits / invested.length * 100)}% (${hits}/${invested.length})` : '—'}</dd></div>
      <div><dt>Best decision by net result</dt><dd>{describe(sorted[0])}</dd></div>
      <div><dt>Worst decision by net result</dt><dd>{describe(sorted.at(-1))}</dd></div>
    </dl>
    <div className="lesson"><Trophy size={20} /><div><span className="eyebrow">Where you stand</span>
      <strong>{rank.title}</strong><p>{rank.verdict}</p>
      <p>+{xp - startXP} XP this round · {learned - startLearned} new terms · {learned}/28 learned overall</p>
    </div></div>
    <div className="actions"><button className="button" onClick={onDecisions}>Review decisions</button>
      <button className="button primary" onClick={game.next}>Next round</button></div>
  </section>;
}
