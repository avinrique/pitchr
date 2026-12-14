// Founding Sharks multiplayer rooms: a pure state machine. The HTTP layer (index.mjs) feeds it
// actions and the current time, and broadcasts each room's public view. All scoring happens here.
import { netReturn } from '../shared/economy.mjs';
import research from '../src/founding/research.json' with { type: 'json' };

export const START_COINS = 10_000;
export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 6;
export const ROUNDS = 5;
export const PITCH_MAX_MS = 150_000;   // the pitch phase ends early once everyone has watched
export const DECIDE_MS = 30_000;
export const REVEAL_MS = 15_000;
export const MIN_STAKE = 100;
export const STAKE_STEP = 50;

const ratings = Object.fromEntries(research.companies.map(c => [c.id, c.goldStandard]));
export const startupIds = Object.keys(ratings);

const codeChars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function makeCode(random = Math.random) {
  let code = '';
  for (let i = 0; i < 6; i++) code += codeChars[Math.floor(random() * codeChars.length)];
  return code;
}
export function makeToken(random = Math.random) {
  let t = '';
  for (let i = 0; i < 32; i++) t += Math.floor(random() * 16).toString(16);
  return t;
}
function shuffle(list, random) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
const cleanName = name => String(name ?? '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 20) || 'Investor';

export class GameError extends Error {
  constructor(code, message) { super(message); this.code = code; }
}

export function createRoom({ name, avatar, isPublic = false, now, random = Math.random }) {
  const host = newPlayer(name, avatar, now, random);
  return {
    code: makeCode(random), isPublic: !!isPublic, createdAt: now, updatedAt: now,
    phase: 'lobby', round: 0, deck: shuffle(startupIds, random).slice(0, ROUNDS),
    deadline: null, hostId: host.id, players: [host], history: [],
  };
}

const LOOK_LIMITS = { skin: 6, hair: 7, hairColor: 4, outfit: 5, outfitColor: 6, accessory: 6, expression: 4 };
/** Keeps only known avatar fields with in-range whole numbers, so players can't push anything else to others. */
export function cleanAvatar(value) {
  if (!value || typeof value !== 'object') return null;
  const out = {};
  for (const [key, limit] of Object.entries(LOOK_LIMITS)) {
    const n = Number(value[key]);
    out[key] = Number.isInteger(n) && n >= 0 && n < limit ? n : 0;
  }
  return out;
}

function newPlayer(name, avatar, now, random) {
  return { id: makeToken(random).slice(0, 8), token: makeToken(random), name: cleanName(name), avatar: cleanAvatar(avatar),
    coins: START_COINS, connected: true, lastSeen: now, watched: false, decision: null, correct: 0, joinedAt: now };
}

export function joinRoom(room, { name, avatar, now, random = Math.random }) {
  if (room.phase !== 'lobby') throw new GameError('started', 'This game has already started.');
  if (room.players.length >= MAX_PLAYERS) throw new GameError('full', 'This room is full (6 players).');
  const player = newPlayer(name, avatar, now, random);
  room.players.push(player);
  room.updatedAt = now;
  return player;
}

export const playerByToken = (room, token) => room.players.find(p => p.token === token);

export function start(room, player, now) {
  if (player.id !== room.hostId) throw new GameError('host', 'Only the host can start the game.');
  if (room.phase !== 'lobby') throw new GameError('started', 'The game has already started.');
  if (room.players.length < MIN_PLAYERS) throw new GameError('players', 'You need at least 2 players.');
  beginPitch(room, now);
}

function beginPitch(room, now) {
  room.phase = 'pitch';
  room.deadline = now + PITCH_MAX_MS;
  for (const p of room.players) { p.watched = false; p.decision = null; }
  room.updatedAt = now;
}

export function watched(room, player, now) {
  if (room.phase !== 'pitch') return;
  player.watched = true;
  if (room.players.every(p => p.watched || !p.connected)) beginDecide(room, now);
  room.updatedAt = now;
}

function beginDecide(room, now) {
  room.phase = 'decide';
  room.deadline = now + DECIDE_MS;
  room.updatedAt = now;
}

export function decide(room, player, { invest, amount }, now) {
  if (room.phase !== 'decide') throw new GameError('phase', 'Decisions are closed.');
  if (invest) {
    const stake = Math.floor(Number(amount) / STAKE_STEP) * STAKE_STEP;
    if (!Number.isFinite(stake) || stake < MIN_STAKE) throw new GameError('amount', `Invest at least ${MIN_STAKE} coins.`);
    if (stake > player.coins) throw new GameError('amount', 'You do not have that many coins.');
    player.decision = { invest: true, amount: stake };
  } else player.decision = { invest: false, amount: 0 };
  if (room.players.every(p => p.decision || !p.connected)) reveal(room, now);
  room.updatedAt = now;
}

function reveal(room, now) {
  const startupId = room.deck[room.round];
  const gold = ratings[startupId];
  const results = room.players.map(p => {
    const d = p.decision ?? { invest: false, amount: 0, timedOut: true };
    const net = d.invest ? netReturn(d.amount, gold.multiplier) : 0;
    const before = p.coins;
    p.coins += net;
    // A good call: investing in a 2x or 3x startup, or passing on a 0x one. 1x is neutral.
    const good = d.invest ? gold.multiplier >= 2 : gold.multiplier === 0;
    if (good) p.correct += 1;
    return { playerId: p.id, invest: d.invest, amount: d.amount, timedOut: !!d.timedOut, net, before, after: p.coins, good };
  });
  room.history.push({ round: room.round, startupId, rating: gold.rating, multiplier: gold.multiplier, results });
  room.phase = 'reveal';
  room.deadline = now + REVEAL_MS;
  room.updatedAt = now;
}

export function next(room, player, now) {
  if (room.phase !== 'reveal') return;
  if (player && player.id !== room.hostId) throw new GameError('host', 'Only the host can move on.');
  advance(room, now);
}

function advance(room, now) {
  if (room.round + 1 >= room.deck.length) { room.phase = 'final'; room.deadline = null; room.updatedAt = now; return; }
  room.round += 1;
  beginPitch(room, now);
}

/** Called on a timer: closes phases whose deadline has passed and hands the host role on if the host left. */
export function tick(room, now) {
  let changed = false;
  if (room.deadline !== null && now >= room.deadline) {
    if (room.phase === 'pitch') beginDecide(room, now);
    else if (room.phase === 'decide') reveal(room, now);
    else if (room.phase === 'reveal') advance(room, now);
    changed = true;
  }
  const host = room.players.find(p => p.id === room.hostId);
  if (host && !host.connected) {
    const heir = room.players.find(p => p.connected);
    if (heir) { room.hostId = heir.id; changed = true; }
  }
  return changed;
}

export function setConnected(room, player, connected, now) {
  if (player.connected === connected) return;
  player.connected = connected;
  player.lastSeen = now;
  if (room.phase === 'lobby' && !connected && player.id !== room.hostId) {
    // Leaving the lobby frees the seat.
    room.players = room.players.filter(p => p !== player);
  }
  if (room.phase === 'pitch' && room.players.every(p => p.watched || !p.connected)) beginDecide(room, now);
  if (room.phase === 'decide' && room.players.every(p => p.decision || !p.connected)) reveal(room, now);
  room.updatedAt = now;
}

/** What every player may see. Other players' decisions stay secret until the reveal. */
export function publicView(room, viewer, now) {
  return {
    code: room.code, isPublic: room.isPublic, phase: room.phase, round: room.round, rounds: room.deck.length,
    startupId: room.phase === 'lobby' ? null : room.deck[room.round],
    msLeft: room.deadline === null ? null : Math.max(0, room.deadline - now),
    hostId: room.hostId, you: viewer?.id ?? null,
    players: room.players.map(p => ({
      id: p.id, name: p.name, avatar: p.avatar, coins: p.coins, connected: p.connected, correct: p.correct,
      watched: p.watched, decided: !!p.decision,
      decision: p.id === viewer?.id ? p.decision : null,
    })),
    history: room.history,
  };
}

/** Final standings, for the room leaderboard and for saving to weekly and all-time boards. */
export function standings(room) {
  return [...room.players]
    .sort((a, b) => b.coins - a.coins || b.correct - a.correct)
    .map((p, i) => ({ rank: i + 1, id: p.id, name: p.name, avatar: p.avatar, coins: p.coins,
      returnPct: Math.round(((p.coins - START_COINS) / START_COINS) * 1000) / 10, correct: p.correct, rounds: room.history.length }));
}

/** Weekly and all-time boards, ranked by best net worth, with return %, correct calls and rank change.
 *  Weekly change compares with last week's board; all-time change compares with the board a day ago. */
export function leaderboard(period, list, now) {
  const day = 24 * 60 * 60_000;
  const board = (from, to) => {
    const best = new Map();
    for (const g of list) {
      if (g.finishedAt < from || g.finishedAt >= to) continue;
      for (const s of g.standings) {
        const key = s.name.toLowerCase();
        const prev = best.get(key);
        if (!prev || s.coins > prev.coins) best.set(key, { name: s.name, avatar: s.avatar, coins: s.coins, returnPct: s.returnPct, correct: s.correct, rounds: s.rounds, games: (prev?.games ?? 0) + 1 });
        else prev.games += 1;
      }
    }
    return [...best.values()].sort((a, b) => b.coins - a.coins || b.correct - a.correct);
  };
  const current = period === 'week' ? board(now - 7 * day, Infinity) : board(0, Infinity);
  const before = period === 'week' ? board(now - 14 * day, now - 7 * day) : board(0, now - day);
  const oldRank = new Map(before.map((e, i) => [e.name.toLowerCase(), i + 1]));
  return current.slice(0, 50).map((e, i) => {
    const was = oldRank.get(e.name.toLowerCase());
    return { rank: i + 1, change: was === undefined ? null : was - (i + 1), ...e };
  });
}
