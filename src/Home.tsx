import { BookOpen, Coins, Layers3, Spade, Trophy } from 'lucide-react';
import { startingBankroll } from './investorRanks';
import './table-shell.css';

const formatter = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
/** Gold Coins are virtual and have no cash value. */
export const money = (value: number) => (value < 0 ? '-' : '') + formatter.format(Math.abs(Math.round(value))) + ' coins';
export const roundLabel = (round: number) => String(round).padStart(2, '0');

export function BrandMark({ size = 26 }: { size?: number }) {
  return <span className="brand-mark" aria-hidden="true"><Spade size={size} strokeWidth={1.5} /></span>;
}

interface StatsProps {
  start?: number;
  portfolio?: { tier: string; openRanks: () => void };
  bankroll: number;
  round: number;
  learned: number;
  rank: string;
  xp: number;
  next: number | null;
}

const percentage = new Intl.NumberFormat('en-US', { style:'percent', maximumFractionDigits:1, signDisplay:'exceptZero' });

export function Stats({ start = startingBankroll, bankroll, round, learned, rank, xp, next, portfolio }: StatsProps) {
  const balance = money(bankroll);
  const change = bankroll - start;
  return <div className={portfolio ? 'portfolio-metrics' : 'stats'} role="group" aria-label="Your progress">
    <div className="stat balance"><Coins /><div><span>Bankroll</span><strong data-long={balance.length > 14}>{balance}</strong>
      {portfolio && <small className="portfolio-return" data-direction={change > 0 ? 'gain' : change < 0 ? 'loss' : 'flat'}>
        {change === 0 ? 'Even with your starting bankroll' : <><b>{change > 0 ? '+' : ''}{money(change)} ({start ? percentage.format(change / start) : '—'})</b> this campaign</>}
      </small>}
    </div></div>
    <div className="stat"><Layers3 /><div><span>Round</span><strong>{roundLabel(round)}</strong></div></div>
    <div className="stat"><BookOpen /><div><span>Terms learned</span><strong>{learned}<em> / 28</em></strong></div></div>
    <div className="stat rank">{portfolio ? <button type="button" className="rank-medal" onClick={portfolio.openRanks} aria-label="View ranks">
      <span className="medal-face" aria-hidden="true">{portfolio.tier}</span><span className="rank-link">View ranks</span>
    </button> : <Trophy />}<div><span>Rank</span><strong>{rank}</strong>
      <progress aria-label="Rank progress" value={xp} max={next ?? (xp || 1)} />
      <span className="xp">{next === null ? `${xp} XP · Top rank` : `${xp} / ${next} XP`}</span>
    </div></div>
  </div>;
}
