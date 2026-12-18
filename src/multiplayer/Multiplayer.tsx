import { effectiveMultiple } from '../../shared/economy.mjs';
import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Crown, Globe2, Loader2, LogOut, Timer, Trophy, Users, WifiOff } from 'lucide-react';
import { pitches } from '../data';
import { money } from '../Home';
import { pitchArtUrl } from '../PitchArt';
import { startupById } from '../founding/startups.ts';
import { researchById } from '../founding/research.ts';
import { PitchPopup } from '../founding/PitchPopup.tsx';
import { Timeline } from '../founding/Timeline.tsx';
import { mp, useCountdown, useRoom, type RoomPlayer, type RoomView, type Seat } from './api';
import { Leaderboard } from '../leaderboard/Leaderboard';
import { submitScore } from '../leaderboard/scores';
import { sfx } from '../sfx';
import { ResultBurst } from '../ResultBurst';
import { AvatarFace } from '../avatar/AvatarFace.tsx';
import { AvatarEditor } from '../avatar/AvatarEditor.tsx';
import { loadLook, randomLook, saveLook, type AvatarLook } from '../avatar/avatar.ts';
import '../avatar/avatar.css';
import '../founding/founding.css';
import './multiplayer.css';

const nameKey = 'founding-sharks-name';
const MIN_STAKE = 100, STEP = 50;
const pitchFor = (startupId: string) => pitches.find(p => p.startupId === startupId)!;

function Avatar({ player, size = 40 }: { player: Pick<RoomPlayer, 'name' | 'avatar'>; size?: number }) {
  return <AvatarFace look={player.avatar} size={size} title={player.name} />;
}

/** Play with 2 to 6 people: everyone hears the same pitch, decides in secret before the timer runs out, then sees the results together. */
export function Multiplayer() {
  const [seat, setSeat] = useState<Seat | null>(() => {
    const fromLink = new URLSearchParams(location.search).get('room');
    const saved = mp.savedSeat();
    return saved && (!fromLink || fromLink.toUpperCase() === saved.code) ? saved : null;
  });
  const { room, online, lost, receivedAt } = useRoom(seat);
  const seconds = useCountdown(room, receivedAt);
  const leave = () => { if (seat) mp.act(seat, 'leave').catch(() => {}); mp.saveSeat(null); setSeat(null); };
  const sit = (s: Seat) => { mp.saveSeat(s); setSeat(s); };

  if (!seat) return <MultiplayerLobby onSeat={sit} />;
  if (lost) return <div className="mp-panel"><WifiOff /> <p>Lost the connection to this room.</p><button className="button" onClick={leave}>Back to the lobby</button></div>;
  if (!room) return <div className="mp-panel mp-center"><Loader2 className="mp-spin" /> Joining room {seat.code}…</div>;
  const me = room.players.find(p => p.id === room.you);
  if (!me) return <div className="mp-panel"><p>You are no longer in this room.</p><button className="button" onClick={leave}>Back to the lobby</button></div>;

  return <section className="mp" aria-label="Multiplayer room">
    <header className="mp-bar">
      <div><span className="eyebrow">{room.isPublic ? 'Public room' : 'Private room'} · {room.code}</span>
        <h2>{room.phase === 'lobby' ? 'Waiting for investors' : room.phase === 'final' ? 'Final standings' : `Startup ${room.round + 1} of ${room.rounds}`}</h2></div>
      <div className="mp-bar-right">
        {!online && <span className="mp-warn"><WifiOff size={15} /> Reconnecting…</span>}
        {seconds !== null && room.phase !== 'lobby' && room.phase !== 'final' && <span className="mp-timer" data-low={seconds <= 5 || undefined}><Timer size={15} /> {seconds}s</span>}
        <span className="mp-coins">{money(me.coins)}</span>
        <button className="button" onClick={leave}><LogOut size={15} /> Leave</button>
      </div>
    </header>
    <PlayerStrip room={room} />
    {room.phase === 'lobby' && <RoomLobby room={room} seat={seat} />}
    {room.phase === 'pitch' && <PitchPhase key={room.round} room={room} seat={seat} me={me} />}
    {room.phase === 'decide' && <DecidePhase key={room.round} room={room} seat={seat} me={me} seconds={seconds} />}
    {room.phase === 'reveal' && <RevealPhase key={room.round} room={room} seat={seat} />}
    {room.phase === 'final' && <FinalPhase room={room} onLeave={leave} />}
  </section>;
}

function PlayerStrip({ room }: { room: RoomView }) {
  return <ul className="mp-players" aria-label="Players">
    {room.players.map(p => <li key={p.id} data-off={!p.connected || undefined}>
      <Avatar player={p} />
      <div><strong>{p.name}{p.id === room.you && ' (you)'}{p.id === room.hostId && <Crown size={13} aria-label="host" />}</strong>
        <small>{money(p.coins)}</small></div>
      {room.phase === 'pitch' && p.watched && <Check size={15} aria-label="has heard the pitch" />}
      {room.phase === 'decide' && (p.decided ? <span className="mp-chip">Decided</span> : <span className="mp-chip mp-chip-wait">Thinking</span>)}
      {!p.connected && <span className="mp-chip mp-chip-wait">Away</span>}
    </li>)}
  </ul>;
}

function MultiplayerLobby({ onSeat }: { onSeat: (s: Seat) => void }) {
  const [name, setName] = useState(() => { try { return localStorage.getItem(nameKey) ?? ''; } catch { return ''; } });
  const [code, setCode] = useState(() => new URLSearchParams(location.search).get('room') ?? '');
  const [look, setLook] = useState<AvatarLook>(() => loadLook() ?? randomLook());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const changeLook = (l: AvatarLook) => { setLook(l); saveLook(l); };
  const run = async (fn: () => Promise<Seat>) => {
    if (!name.trim()) { setError('Enter your investor name first.'); return; }
    try { localStorage.setItem(nameKey, name.trim()); } catch { /* optional */ }
    setBusy(true); setError('');
    try { onSeat(await fn()); } catch (e) { setError((e as Error).message === 'Failed to fetch' ? 'The multiplayer server is not reachable.' : (e as Error).message); } finally { setBusy(false); }
  };
  return <section className="mp mp-lobby">
    <div className="mp-panel">
      <span className="eyebrow">Multiplayer · 2 to 6 investors</span>
      <h2>Play with friends</h2>
      <p className="mp-muted">Everyone hears the same founder, decides in secret within 30 seconds, then sees who called it right. Gold Coins have no cash value.</p>
      <AvatarEditor look={look} name={name} onChange={changeLook} onName={setName} />
      <div className="mp-actions">
        <button className="button button-primary" disabled={busy} onClick={() => run(() => mp.create(name, look, false))}><Users size={16} /> Create private room</button>
        <button className="button" disabled={busy} onClick={() => run(() => mp.quick(name, look))}><Globe2 size={16} /> Quick match (public)</button>
      </div>
      <div className="mp-join">
        <label className="mp-field">Room code<input value={code} maxLength={6} onChange={e => setCode(e.target.value.toUpperCase())} placeholder="ABC123" /></label>
        <button className="button" disabled={busy || code.length < 6} onClick={() => run(() => mp.join(code, name, look))}>Join</button>
      </div>
      {error && <p className="mp-error" role="alert">{error}</p>}
    </div>
    <Leaderboard />
  </section>;
}

function RoomLobby({ room, seat }: { room: RoomView; seat: Seat }) {
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const link = `${location.origin}${location.pathname}?room=${room.code}`;
  const isHost = room.hostId === room.you;
  return <div className="mp-panel">
    <p>Share this code or link. The host starts when 2 to 6 investors are in.</p>
    <div className="mp-code"><strong>{room.code}</strong>
      <button className="button" onClick={() => navigator.clipboard?.writeText(link).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }).catch(() => {})}>
        <Copy size={15} /> {copied ? 'Copied' : 'Copy invite link'}</button></div>
    {isHost
      ? <button className="button button-primary" disabled={room.players.length < 2} onClick={() => mp.act(seat, 'start').catch(e => setError(e.message))}>
          {room.players.length < 2 ? 'Waiting for at least 1 more investor' : `Start the game with ${room.players.length} investors`}</button>
      : <p className="mp-muted">Waiting for the host to start…</p>}
    {error && <p className="mp-error" role="alert">{error}</p>}
  </div>;
}

function Heard({ onHeard }: { onHeard: () => void }) {
  useEffect(() => { onHeard(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);
  return null;
}

function PitchPhase({ room, seat, me }: { room: RoomView; seat: Seat; me: RoomPlayer }) {
  const startup = startupById(room.startupId!)!;
  const pitch = pitchFor(startup.id);
  const sent = useRef(false);
  const heard = () => { if (!sent.current) { sent.current = true; mp.act(seat, 'watched').catch(() => { sent.current = false; }); } };
  const [open, setOpen] = useState(!me.watched);
  return <div className="mp-panel mp-center">
    <p>{startup.pitchName} is pitching.</p>
    {!open && <p className="mp-muted">Waiting for the others to finish listening…</p>}
    {open && <PitchPopup startup={startup} art={pitchArtUrl(pitch)} sector={pitch.plateSector ?? pitch.sector}
      audience={room.players.map(p => ({ id: p.id, name: p.id === room.you ? 'You' : p.name, look: p.avatar }))}
      onClose={() => { heard(); setOpen(false); }}
      actions={api => <div className="mp-inline-decide">{api.done && <Heard onHeard={heard} />}<DecideForm seat={seat} me={me} /></div>} />}
  </div>;
}

/** Your secret call: open from the first second of the pitch, and until the decision timer ends. */
function DecideForm({ seat, me }: { seat: Seat; me: RoomPlayer }) {
  const max = Math.max(MIN_STAKE, Math.floor(me.coins / STEP) * STEP);
  const [amount, setAmount] = useState(Math.min(1000, max));
  const [error, setError] = useState('');
  const send = (invest: boolean) => { sfx.lock(); setError(''); return mp.decide(seat, invest, amount).catch(e => setError(e.message)); };
  return <div className="mp-decide-form">
    {me.decision
      ? <p className="mp-locked"><Check size={16} /> Locked in: {me.decision.invest ? `invest ${money(me.decision.amount)}` : 'pass'}. You can change it until the timer ends.</p>
      : null}
    {me.coins >= MIN_STAKE && <label className="mp-field">Amount: <strong>{money(amount)}</strong>
      <input type="range" min={MIN_STAKE} max={max} step={STEP} value={amount} onChange={e => setAmount(Number(e.target.value))} /></label>}
    <div className="mp-actions">
      <button className="button" onClick={() => send(false)}>I’m out</button>
      <button className="button button-primary" disabled={me.coins < MIN_STAKE} onClick={() => send(true)}>Invest {money(amount)}</button>
    </div>
    {error && <p className="mp-error" role="alert">{error}</p>}
  </div>;
}

function DecidePhase({ room, seat, me, seconds }: { room: RoomView; seat: Seat; me: RoomPlayer; seconds: number | null }) {
  const startup = startupById(room.startupId!)!;
  useEffect(() => { if (seconds !== null && seconds > 0 && seconds <= 5 && !me.decided) sfx.tick(); }, [seconds, me.decided]);
  return <div className="mp-panel mp-decide">
    <span className="eyebrow">Your secret call · {seconds ?? 0}s left</span>
    <h3>Would you back {startup.pitchName}?</h3>
    <p className="mp-muted">Ask: {startup.askLabel} · Equity: {startup.equityLabel}. Investing pays your coins × the Gold Standard rating after 35% dilution (0×, 0.65×, 1.3× or 1.95×), so most deals lose. Passing keeps them.</p>
    <DecideForm seat={seat} me={me} />
  </div>;
}

function RevealPhase({ room, seat }: { room: RoomView; seat: Seat }) {
  const last = room.history.at(-1)!;
  const startup = startupById(last.startupId)!;
  const research = researchById(last.startupId);
  const [timeline, setTimeline] = useState(false);
  const mine = last.results.find(r => r.playerId === room.you);
  const isHost = room.hostId === room.you;
  return <div className="mp-panel mp-reveal">
    {mine && <ResultBurst net={mine.net} label={mine.invest ? undefined : mine.good ? 'Smart pass!' : 'You sat this one out'} />}
    <span className="eyebrow">The Gold Standard</span>
    <h3>{startup.pitchName}: {last.rating} ({last.multiplier}×, paid {effectiveMultiple(last.multiplier)}× after dilution)</h3>
    {research && <p className="mp-muted">{research.goldStandard.reason}</p>}
    <table className="mp-results">
      <thead><tr><th>Investor</th><th>Call</th><th>Result</th><th>Coins</th></tr></thead>
      <tbody>{last.results.map(r => {
        const p = room.players.find(x => x.id === r.playerId);
        return <tr key={r.playerId} data-you={r.playerId === room.you || undefined}>
          <td>{p?.name ?? 'Investor'}</td>
          <td>{r.invest ? `Invested ${money(r.amount)}` : r.timedOut ? 'No call (pass)' : 'Passed'}{r.good && ' ✓'}</td>
          <td className={r.net > 0 ? 'mp-up' : r.net < 0 ? 'mp-down' : undefined}>{r.net > 0 ? '+' : ''}{money(r.net)}</td>
          <td>{money(r.after)}</td>
        </tr>;
      })}</tbody>
    </table>
    {mine && mine.net > 0 && <div className="mp-coinburst" aria-hidden="true">{Array.from({ length: 10 }, (_, i) => <span key={i} style={{ '--i': i } as React.CSSProperties}>🪙</span>)}</div>}
    <div className="mp-actions">
      {research && <button className="button" onClick={() => setTimeline(true)}>See the full timeline and sources</button>}
      {isHost && <button className="button button-primary" onClick={() => mp.act(seat, 'next').catch(() => {})}>{room.round + 1 >= room.rounds ? 'See final standings' : 'Next startup'}</button>}
    </div>
    {timeline && research && <div className="fs-sheet fs-sheet-fixed" role="dialog" aria-modal="true" aria-label={'What really happened to ' + startup.pitchName}>
      <Timeline startup={startup} research={research} decision={mine?.invest ? 'invest' : 'pass'} onDone={() => setTimeline(false)} doneLabel="Back to the results" />
    </div>}
  </div>;
}

function FinalPhase({ room, onLeave }: { room: RoomView; onLeave: () => void }) {
  const ranked = [...room.players].sort((a, b) => b.coins - a.coins || b.correct - a.correct);
  useEffect(() => { sfx.fanfare(); }, []);
  const mine = ranked.findIndex(p => p.id === room.you);
  // The server records this game for everyone; keep a copy on this device so it also shows offline.
  useEffect(() => {
    const me = room.players.find(p => p.id === room.you);
    if (me) void submitScore({ runId: `room-${room.code}-${me.id}`, coins: me.coins, mode: 'room', hands: room.history.length,
      decisions: room.history.length, correct: me.correct, finished: true });
  }, [room.code, room.you]); // eslint-disable-line react-hooks/exhaustive-deps
  return <div className="mp-panel">
    {mine >= 0 && <ResultBurst sound={false} net={ranked[mine].coins - 10_000} label={mine === 0 ? 'You topped the table!' : `You finished #${mine + 1}`} />}
    <ol className="mp-final">{ranked.map((p, i) => <li key={p.id} data-you={p.id === room.you || undefined}>
      <span className="mp-rank">{i === 0 ? <Trophy size={18} /> : i + 1}</span><Avatar player={p} />
      <strong>{p.name}</strong>
      <span>{money(p.coins)}</span>
      <span className={p.coins >= 10_000 ? 'mp-up' : 'mp-down'}>{p.coins >= 10_000 ? '+' : ''}{(((p.coins - 10_000) / 10_000) * 100).toFixed(1)}%</span>
      <span>{p.correct}/{room.history.length} right calls</span>
    </li>)}</ol>
    <p className="mp-muted">This game counts toward the weekly and all-time leaderboards.</p>
    <button className="button button-primary" onClick={onLeave}>Back to the lobby</button>
  </div>;
}
