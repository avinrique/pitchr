import { useEffect, useState } from 'react';
import { AvatarFace } from '../avatar/AvatarFace.tsx';
import { ArrowDown, ArrowUp, Minus, Trophy } from 'lucide-react';
import { money } from '../Home';
import { mp, type BoardEntry } from './api';

/** Weekly and all-time rankings by net worth, with return %, right calls and rank changes. */
export function Leaderboard() {
  const [period, setPeriod] = useState<'week' | 'all'>('week');
  const [rows, setRows] = useState<(BoardEntry & { change?: number | null })[] | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let live = true;
    setRows(null); setError('');
    mp.leaderboard(period).then(r => { if (live) setRows(r); }).catch(() => { if (live) setError('The leaderboard is not reachable right now.'); });
    return () => { live = false; };
  }, [period]);
  return <div className="mp-panel mp-board">
    <div className="mp-board-head"><h3><Trophy size={18} /> Leaderboard</h3>
      <div role="tablist" aria-label="Leaderboard period">
        {(['week', 'all'] as const).map(p => <button key={p} role="tab" aria-selected={period === p} className="mp-tab" onClick={() => setPeriod(p)}>{p === 'week' ? 'This week' : 'All time'}</button>)}
      </div></div>
    {error && <p className="mp-muted">{error}</p>}
    {!error && !rows && <p className="mp-muted">Loading…</p>}
    {rows && !rows.length && <p className="mp-muted">No finished games yet. Be the first on the board.</p>}
    {rows && rows.length > 0 && <table className="mp-results">
      <thead><tr><th>#</th><th>Investor</th><th>Net worth</th><th>Return</th><th>Right calls</th></tr></thead>
      <tbody>{rows.map(r => <tr key={r.name}>
        <td>{r.rank} <Change value={r.change ?? null} /></td><td><span className="lb-who"><AvatarFace look={r.avatar} size={30} title={r.name} />{r.name}</span></td><td>{money(r.coins)}</td>
        <td className={r.returnPct >= 0 ? 'mp-up' : 'mp-down'}>{r.returnPct >= 0 ? '+' : ''}{r.returnPct}%</td><td>{r.correct}/{r.rounds}</td>
      </tr>)}</tbody>
    </table>}
  </div>;
}

function Change({ value }: { value: number | null }) {
  if (value === null) return <span className="mp-new" title="New on the board">new</span>;
  if (value === 0) return <Minus size={12} aria-label="no change" className="mp-same" />;
  return value > 0 ? <span className="mp-up" title={`Up ${value}`}><ArrowUp size={12} />{value}</span> : <span className="mp-down" title={`Down ${-value}`}><ArrowDown size={12} />{-value}</span>;
}
