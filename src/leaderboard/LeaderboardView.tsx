import { useEffect, useRef, useState } from 'react';
import { Pencil } from 'lucide-react';
import { AvatarEditor } from '../avatar/AvatarEditor.tsx';
import { AvatarFace } from '../avatar/AvatarFace.tsx';
import { loadLook, randomLook, saveLook, type AvatarLook } from '../avatar/avatar.ts';
import '../avatar/avatar.css';
import { Leaderboard } from './Leaderboard';
import { playerName, refreshIdentity, setPlayerName } from './scores';
import './leaderboard.css';

/** The leaderboard page: who you are on the board, then the rankings. */
export function LeaderboardView() {
  const [name, setName] = useState(playerName);
  const [look, setLook] = useState<AvatarLook>(() => {
    const saved = loadLook();
    if (saved) return saved;
    const fresh = randomLook(); saveLook(fresh); return fresh;
  });
  const [editing, setEditing] = useState(!playerName());
  const timer = useRef<number>(0);
  const changed = (n: string, l: AvatarLook) => {
    setPlayerName(n); saveLook(l);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void refreshIdentity(), 600);
  };
  useEffect(() => () => clearTimeout(timer.current), []);
  return <section className="mp lb-view" aria-labelledby="lb-title">
    <div className="mp-panel lb-me">
      <span className="eyebrow">Your investor</span>
      <h2 id="lb-title">Leaderboard</h2>
      {editing
        ? <><AvatarEditor look={look} name={name} onName={n => { setName(n); changed(n, look); }} onChange={l => { setLook(l); changed(name, l); }} />
            <button className="button button-primary" onClick={() => setEditing(false)}>Done</button></>
        : <div className="lb-me-row"><AvatarFace look={look} size={56} title="Your avatar" />
            <div><strong>{name || 'No name yet'}</strong><p className="mp-muted">Your solo campaign is scored after every hand. Net worth decides the rank.</p></div>
            <button className="button" onClick={() => setEditing(true)}><Pencil size={15} /> Edit name and avatar</button></div>}
    </div>
    <Leaderboard />
  </section>;
}
