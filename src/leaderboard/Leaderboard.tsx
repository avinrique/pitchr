import { useCallback, useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Minus, RefreshCw, Trophy } from 'lucide-react';
import { AvatarFace } from '../avatar/AvatarFace.tsx';
import { money } from '../Home';
import { loadBoard, onScoresChanged, playerId, type Period, type Source } from './scores';
import type { BoardRow } from '../../shared/leaderboard.mjs';

const sourceNote: Record<Source, string> = {
  shared: 'Shared board: everyone who opens this game sees the same rankings.',
  server: 'Live board from the game server.',
  device: 'Saved on this device only. Run the game with its server to rank against other players.',
};

/** Weekly and all-time rankings by net worth, with return %, right calls and rank change since yesterday. */
export function Leaderboard() {
  const [period, setPeriod] = useState<Period>('week');
  const [board, setBoard] = useState<{ rows: BoardRow[]; source: Source } | null>(null);
  const [busy, setBusy] = useState(false);
  const me = playerId();
  const refresh = useCallback(() => {
    let live = true;
    setBusy(true);
    loadBoard(period).then(b => { if (live) setBoard(b); }).finally(() => { if (live) setBusy(false); });
    return () => { live = false; };
  }, [period]);
  useEffect(() => {
    const stop = refresh();
    const off = onScoresChanged(refresh);
    const timer = setInterval(refresh, 20_000);
    const focus = () => refresh();
    window.addEventListener('focus', focus);
    return () => { stop(); off(); clearInterval(timer); window.removeEventListener('focus', focus); };
  }, [refresh]);
  const rows = board?.rows;
  return <div className="mp-panel mp-board">
    <div className="mp-board-head"><h3><Trophy size={18} /> Leaderboard</h3>
      <div role="tablist" aria-label="Leaderboard period">
        {(['week', 'all'] as const).map(p => <button key={p} role="tab" aria-selected={period === p} className="mp-tab" onClick={() => setPeriod(p)}>{p === 'week' ? 'This week' : 'All time'}</button>)}
        <button className="mp-tab" onClick={() => refresh()} aria-label="Refresh leaderboard" disabled={busy}><RefreshCw size={14} className={busy ? 'lb-spin' : undefined} /></button>
      </div></div>
    {!rows && <p className="mp-muted">Loading…</p>}
    {rows && !rows.length && <p className="mp-muted">No scores yet. Finish a hand to get on the board.</p>}
    {rows && rows.length > 0 && <table className="mp-results lb-table">
      <thead><tr><th>#</th><th>Investor</th><th>Net worth</th><th>Return</th><th>Right calls</th></tr></thead>
      <tbody>{rows.map(r => <tr key={r.playerId} data-you={r.playerId === me || undefined}>
        <td>{r.rank} <Change value={r.change} /></td>
        <td><span className="lb-who"><AvatarFace look={r.avatar} size={30} title={r.name} />{r.name}{r.playerId === me && <em className="lb-you"> (you)</em>}</span>
          <small className="lb-meta">{r.mode === 'room' ? 'Multiplayer' : `Solo · hand ${r.hands}${r.finished ? ', finished' : ''}`}</small></td>
        <td>{money(r.coins)}</td>
        <td><span className={r.returnPct >= 0 ? 'mp-up' : 'mp-down'}>{r.returnPct >= 0 ? '+' : ''}{r.returnPct}%</span></td>
        <td>{r.correct}/{r.decisions}</td>
      </tr>)}</tbody>
    </table>}
    {board && <p className="mp-muted lb-source">{sourceNote[board.source]}</p>}
  </div>;
}

function Change({ value }: { value: number | null }) {
  if (value === null) return <span className="mp-new" title="New on the board since yesterday">new</span>;
  if (value === 0) return <Minus size={12} aria-label="no change" className="mp-same" />;
  return value > 0 ? <span className="mp-up" title={`Up ${value}`}><ArrowUp size={12} />{value}</span> : <span className="mp-down" title={`Down ${-value}`}><ArrowDown size={12} />{-value}</span>;
}
