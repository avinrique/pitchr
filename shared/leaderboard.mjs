/**
 * One leaderboard rule for every place scores are kept: the artifact's shared db, the Node server
 * and this device's localStorage. A score is one run (a solo campaign or a multiplayer game).
 * Each player is ranked by their best run in the period, by net worth, then right calls.
 */
export const START_COINS = 10_000;
const DAY = 24 * 60 * 60_000;
const WEEK = 7 * DAY;

const text = (v, max) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, max) : '');
const whole = (v, min, max) => (Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : null);

/** Keeps only known fields with sane values, so nobody can push anything else onto the board. */
export function cleanScore(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const runId = text(raw.runId, 80), playerId = text(raw.playerId, 80);
  const coins = whole(raw.coins, 0, 10_000_000), updatedAt = whole(raw.updatedAt, 0, 8.64e15);
  if (!runId || !playerId || coins === null || updatedAt === null) return null;
  const decisions = whole(raw.decisions, 0, 1000) ?? 0;
  return {
    runId, playerId, name: text(raw.name, 24) || 'Investor', avatar: raw.avatar && typeof raw.avatar === 'object' ? raw.avatar : null,
    coins, start: START_COINS, correct: Math.min(decisions, whole(raw.correct, 0, 1000) ?? 0), decisions,
    hands: whole(raw.hands, 0, 1000) ?? 0, mode: raw.mode === 'room' ? 'room' : 'solo', finished: !!raw.finished, updatedAt,
  };
}

export const returnPct = coins => Math.round(((coins - START_COINS) / START_COINS) * 1000) / 10;

function board(scores, from, to) {
  const best = new Map();
  for (const s of scores) {
    if (s.updatedAt < from || s.updatedAt >= to) continue;
    const prev = best.get(s.playerId);
    const runs = (prev?.runs ?? 0) + 1;
    if (!prev || s.coins > prev.coins || (s.coins === prev.coins && s.correct > prev.correct)) best.set(s.playerId, { ...s, runs });
    else prev.runs = runs;
  }
  return [...best.values()].sort((a, b) => b.coins - a.coins || b.correct - a.correct || a.updatedAt - b.updatedAt);
}

/** Ranked rows for 'week' (the last 7 days) or 'all'. change compares with the same board a day ago:
 *  positive = moved up, null = new on the board since then. */
export function rankBoard(list, period, now, limit = 50) {
  const scores = list.map(cleanScore).filter(Boolean);
  const from = period === 'week' ? now - WEEK : 0;
  const current = board(scores, from, Infinity);
  const before = board(scores, period === 'week' ? now - WEEK - DAY : 0, now - DAY);
  const was = new Map(before.map((e, i) => [e.playerId, i + 1]));
  return current.slice(0, limit).map((e, i) => {
    const old = was.get(e.playerId);
    return { rank: i + 1, change: old === undefined ? null : old - (i + 1), playerId: e.playerId, name: e.name, avatar: e.avatar,
      coins: e.coins, returnPct: returnPct(e.coins), correct: e.correct, decisions: e.decisions, hands: e.hands, runs: e.runs,
      mode: e.mode, finished: e.finished, updatedAt: e.updatedAt };
  });
}
