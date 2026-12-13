import { useEffect, useRef, useState } from 'react';

/** The multiplayer server's public view of a room (see server/game.mjs publicView). */
export interface RoomPlayer { id: string; name: string; avatar: unknown; coins: number; connected: boolean; correct: number; watched: boolean; decided: boolean; decision: { invest: boolean; amount: number } | null }
export interface RoundResult { playerId: string; invest: boolean; amount: number; timedOut: boolean; net: number; before: number; after: number; good: boolean }
export interface RoundRecord { round: number; startupId: string; rating: string; multiplier: number; results: RoundResult[] }
export interface RoomView {
  code: string; isPublic: boolean; phase: 'lobby' | 'pitch' | 'decide' | 'reveal' | 'final'; round: number; rounds: number;
  startupId: string | null; msLeft: number | null; hostId: string; you: string | null; players: RoomPlayer[]; history: RoundRecord[];
}
export interface Seat { code: string; token: string; playerId: string }
export interface BoardEntry { rank: number; name: string; avatar: unknown; coins: number; returnPct: number; correct: number; rounds: number; games: number }

const base = (import.meta.env.VITE_MP_SERVER as string | undefined)?.replace(/\/$/, '') ?? '';
const seatKey = 'founding-sharks-seat';

async function post<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(base + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({ error: 'The multiplayer server did not answer.' }));
  if (!res.ok) throw new Error(data.error ?? 'Something went wrong.');
  return data as T;
}

export const mp = {
  create: (name: string, avatar: unknown, isPublic: boolean) => post<Seat>('/api/rooms', { name, avatar, isPublic }),
  quick: (name: string, avatar: unknown) => post<Seat>('/api/quick', { name, avatar }),
  join: (code: string, name: string, avatar: unknown) => post<Seat>(`/api/rooms/${encodeURIComponent(code.trim().toUpperCase())}/join`, { name, avatar }),
  act: (seat: Seat, action: 'start' | 'watched' | 'next' | 'leave', extra: object = {}) => post<RoomView>(`/api/rooms/${seat.code}/${action}`, { token: seat.token, ...extra }),
  decide: (seat: Seat, invest: boolean, amount: number) => post<RoomView>(`/api/rooms/${seat.code}/decide`, { token: seat.token, invest, amount }),
  leaderboard: async (period: 'week' | 'all'): Promise<BoardEntry[]> => {
    const res = await fetch(`${base}/api/leaderboard?period=${period}`);
    if (!res.ok) throw new Error('Leaderboard unavailable.');
    return res.json();
  },
  saveSeat(seat: Seat | null) { try { seat ? localStorage.setItem(seatKey, JSON.stringify(seat)) : localStorage.removeItem(seatKey); } catch { /* storage is optional */ } },
  savedSeat(): Seat | null { try { return JSON.parse(localStorage.getItem(seatKey) ?? 'null'); } catch { return null; } },
};

/** Live room updates over Server-Sent Events. EventSource reconnects by itself after a drop. */
export function useRoom(seat: Seat | null) {
  const [room, setRoom] = useState<RoomView | null>(null);
  const [online, setOnline] = useState(true);
  const [lost, setLost] = useState(false);
  const receivedAt = useRef(0);
  useEffect(() => {
    if (!seat) { setRoom(null); return; }
    const source = new EventSource(`${base}/api/rooms/${seat.code}/events?token=${seat.token}`);
    let failures = 0;
    source.addEventListener('room', e => { receivedAt.current = performance.now(); failures = 0; setOnline(true); setRoom(JSON.parse((e as MessageEvent).data)); });
    source.onerror = () => { setOnline(false); failures += 1; if (failures > 20) { source.close(); setLost(true); } };
    return () => source.close();
  }, [seat]);
  return { room, online, lost, receivedAt };
}

/** Seconds left on the room's timer, counting down locally between server updates. */
export function useCountdown(room: RoomView | null, receivedAt: React.MutableRefObject<number>) {
  const [, force] = useState(0);
  useEffect(() => { const t = window.setInterval(() => force(n => n + 1), 250); return () => window.clearInterval(t); }, []);
  if (!room || room.msLeft === null) return null;
  return Math.max(0, Math.ceil((room.msLeft - (performance.now() - receivedAt.current)) / 1000));
}
