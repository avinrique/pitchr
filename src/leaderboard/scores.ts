/**
 * Where leaderboard scores live, tried in order:
 *  1. the preview artifact's shared db (every signed-in visitor sees the same board),
 *  2. the Founding Sharks server (/api/scores and /api/leaderboard, see server/index.mjs),
 *  3. this device only (localStorage), so the board still works offline.
 * Every score is also kept on this device, so your own runs never vanish.
 */
import { cleanScore, rankBoard, type BoardRow, type Score } from '../../shared/leaderboard.mjs';
import { loadLook, randomLook, saveLook } from '../avatar/avatar.ts';

export type Period = 'week' | 'all';
export type Source = 'shared' | 'server' | 'device';
const localKey = 'founding-sharks-scores-v1';
const idKey = 'founding-sharks-player-id';
export const nameKey = 'founding-sharks-name';
const base = (import.meta.env?.VITE_MP_SERVER as string | undefined)?.replace(/\/$/, '') ?? '';
const changedEvent = 'founding-sharks-scores';

const read = (key: string) => { try { return localStorage.getItem(key); } catch { return null; } };
const write = (key: string, value: string) => { try { localStorage.setItem(key, value); } catch { /* storage is optional */ } };

/** A stable, anonymous id for this device's player. */
export function playerId() {
  let id = read(idKey);
  if (!id || !/^[A-Za-z0-9_-]{6,64}$/.test(id)) {
    id = 'p' + Array.from(crypto.getRandomValues(new Uint8Array(9)), b => b.toString(36).padStart(2, '0')).join('').slice(0, 15);
    write(idKey, id);
  }
  return id;
}
export const playerName = () => (read(nameKey) ?? '').trim();
export function setPlayerName(name: string) { write(nameKey, name.trim().slice(0, 24)); }
/** Who you are on the board. A first-time player gets a random avatar, saved so it stays the same. */
export function identity() {
  let avatar = loadLook();
  if (!avatar) { avatar = randomLook(); saveLook(avatar); }
  return { playerId: playerId(), name: playerName() || 'Investor ' + playerId().slice(-4).toUpperCase(), avatar };
}

function localScores(): Score[] {
  try { return (JSON.parse(read(localKey) ?? '[]') as unknown[]).map(cleanScore).filter((s): s is Score => !!s); } catch { return []; }
}
function saveLocal(score: Score) {
  const list = localScores().filter(s => s.runId !== score.runId);
  list.push(score);
  write(localKey, JSON.stringify(list.slice(-500)));
}
const notify = () => { try { window.dispatchEvent(new Event(changedEvent)); } catch { /* not in a browser */ } };
export function onScoresChanged(fn: () => void) {
  window.addEventListener(changedEvent, fn);
  return () => window.removeEventListener(changedEvent, fn);
}

// --- The artifact's shared db: one document per player, holding their recent runs. ---
type Db = { doc(path: string): { get(): Promise<{ exists: boolean; data(): unknown }>; set(v: unknown): Promise<void> }; collection(path: string): { get(): Promise<{ docs: { data(): unknown }[] }> } };
type Claude = { use(name: string): Promise<unknown> };
let dbPromise: Promise<{ db: Db; me: string } | null> | null = null;
function sharedDb() {
  const claude = (globalThis as { claude?: Claude }).claude;
  if (!claude?.use) return Promise.resolve(null);
  dbPromise ??= (async () => {
    const timeout = new Promise<null>(r => setTimeout(() => r(null), 8000));
    const db = await Promise.race([claude.use('db'), timeout]) as Db | null;
    const user = await Promise.race([claude.use('user'), timeout]) as { id(): Promise<string> } | null;
    const me = db && user ? await user.id().catch(() => null) : null;
    return db && me ? { db, me } : null;
  })().catch(() => null);
  return dbPromise;
}
const withTimeout = <T,>(p: Promise<T>, ms = 10_000) => Promise.race([p, new Promise<never>((_, no) => setTimeout(() => no(new Error('timeout')), ms))]);

async function sharedRuns(): Promise<Score[] | null> {
  const s = await sharedDb();
  if (!s) return null;
  const snap = await withTimeout(s.db.collection('scores').get());
  return snap.docs.flatMap(d => {
    const runs = (d.data() as { runs?: unknown[] })?.runs;
    return Array.isArray(runs) ? runs.map(cleanScore).filter((x): x is Score => !!x) : [];
  });
}
async function sharedSave(score: Score) {
  const s = await sharedDb();
  if (!s) return false;
  const ref = s.db.doc('scores/' + s.me);
  const snap = await withTimeout(ref.get());
  const prev = snap.exists ? ((snap.data() as { runs?: unknown[] })?.runs ?? []) : [];
  const runs = prev.map(cleanScore).filter((x): x is Score => !!x && x.runId !== score.runId);
  runs.push(score);
  // Keep the best runs and the most recent ones, so weekly and all-time both stay right.
  const keep = new Set([...runs].sort((a, b) => b.coins - a.coins).slice(0, 10).concat(runs.slice(-20)));
  await withTimeout(ref.set({ runs: runs.filter(r => keep.has(r)) }));
  return true;
}

// --- The Founding Sharks server ---
async function serverBoard(period: Period): Promise<BoardRow[]> {
  const res = await withTimeout(fetch(`${base}/api/leaderboard?period=${period}`), 6000);
  if (!res.ok || !(res.headers.get('content-type') ?? '').includes('json')) throw new Error('no server');
  return res.json();
}
async function serverSave(score: Score) {
  const res = await withTimeout(fetch(`${base}/api/scores`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(score) }), 6000);
  return res.ok;
}

/** Records the latest standing of a run everywhere it can. Safe to call after every hand. */
export async function submitScore(run: Omit<Score, 'playerId' | 'name' | 'avatar' | 'start' | 'updatedAt'>) {
  const me = identity();
  const score = cleanScore({ ...run, ...me, updatedAt: Date.now() });
  if (!score) return;
  saveLocal(score);
  notify();
  if (score.mode === 'solo') {
    const shared = await sharedSave(score).catch(() => false);
    if (!shared) await serverSave(score).catch(() => false);
  }
  notify();
}

/** The ranked board and where it came from. Your own device's runs are merged into a shared board,
 *  so a score that has not reached the server yet still shows for you. */
export async function loadBoard(period: Period): Promise<{ rows: BoardRow[]; source: Source }> {
  const now = Date.now();
  const mine = localScores();
  const shared = await sharedRuns().catch(() => null);
  if (shared) return { rows: rankBoard(merge(shared, mine), period, now), source: 'shared' };
  try {
    const rows = await serverBoard(period);
    const mineRows = rankBoard(mine, period, now);
    const merged = new Map(rows.map(r => [r.playerId, r]));
    for (const r of mineRows) { const s = merged.get(r.playerId); if (!s || r.coins > s.coins) merged.set(r.playerId, { ...r, change: s?.change ?? null }); }
    const list = [...merged.values()].sort((a, b) => b.coins - a.coins || b.correct - a.correct).map((r, i) => ({ ...r, rank: i + 1 }));
    return { rows: list, source: 'server' };
  } catch {
    return { rows: rankBoard(mine, period, now), source: 'device' };
  }
}
function merge(a: Score[], b: Score[]) {
  const byRun = new Map(a.map(s => [s.runId, s]));
  for (const s of b) { const o = byRun.get(s.runId); if (!o || s.updatedAt > o.updatedAt) byRun.set(s.runId, s); }
  return [...byRun.values()];
}

/** After a name or avatar change, show it on your existing runs too. */
export async function refreshIdentity() {
  const me = identity();
  const mine = localScores().filter(s => s.playerId === me.playerId);
  for (const s of mine) saveLocal({ ...s, name: me.name, avatar: me.avatar });
  notify();
  const latest = mine.filter(s => s.mode === 'solo').sort((a, b) => b.updatedAt - a.updatedAt)[0];
  if (latest) {
    const score = cleanScore({ ...latest, ...me, updatedAt: latest.updatedAt });
    if (score && !(await sharedSave(score).catch(() => false))) await serverSave(score).catch(() => false);
    notify();
  }
}
