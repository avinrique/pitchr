// Founding Sharks multiplayer rooms: a pure state machine. The HTTP layer (index.mjs) feeds it
// actions and the current time, and broadcasts each room's public view. All scoring happens here.
import { effectiveMultiple, netReturn } from '../shared/economy.mjs';
import research from '../src/founding/research.json' with { type: 'json' };
import { isBadMultiple, stackHand } from '../shared/deal.mjs';
import gameDeck from '../src/founding/gameDeck.json' with { type: 'json' };
const lookOf = Object.fromEntries(gameDeck.map(d => [d.id, d.character.image]));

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

export function createRoom({ name, avatar, pid, isPublic = false, now, random = Math.random }) {
  const host = newPlayer(name, avatar, now, random, pid);
  return {
    code: makeCode(random), isPublic: !!isPublic, createdAt: now, updatedAt: now,
    phase: 'lobby', round: 0, deck: stackHand(shuffle(startupIds, random), id => isBadMultiple(ratings[id].multiplier), { size: ROUNDS, random, look: id => lookOf[id] }),
    deadline: null, hostId: host.id, players: [host], history: [],
  };
}

// The number of options for each avatar field. Must match lookLimits in src/avatar/avatar.ts (a test checks).
export const LOOK_LIMITS = {
  skin: 8, hair: 11, hairColor: 7, outfit: 8, outfitColor: 10, accessory: 6, expression: 4,
  faceShape: 4, eyeColor: 6, brows: 4, facialHair: 5, lipstick: 6, blush: 3, backdrop: 6,
};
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

// pid is the player's own device id, so their multiplayer games join their solo runs on the leaderboard.
const cleanPid = v => (typeof v === 'string' && /^[A-Za-z0-9_-]{6,64}$/.test(v) ? v : null);
function newPlayer(name, avatar, now, random, pid) {
  return { id: makeToken(random).slice(0, 8), token: makeToken(random), pid: cleanPid(pid), name: cleanName(name), avatar: cleanAvatar(avatar),
    coins: START_COINS, connected: true, lastSeen: now, watched: false, decision: null, correct: 0, joinedAt: now };
}

export function joinRoom(room, { name, avatar, pid, now, random = Math.random }) {
  if (room.phase !== 'lobby') throw new GameError('started', 'This game has already started.');
  if (room.players.length >= MAX_PLAYERS) throw new GameError('full', 'This room is full (6 players).');
  const player = newPlayer(name, avatar, now, random, pid);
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

/** Decisions open as soon as the pitch starts: nobody has to wait for the voiceover to finish.
 *  Deciding during the pitch also counts as having heard it. */
export function decide(room, player, { invest, amount }, now) {
  if (room.phase !== 'decide' && room.phase !== 'pitch') throw new GameError('phase', 'Decisions are closed.');
  if (invest) {
    const stake = Math.floor(Number(amount) / STAKE_STEP) * STAKE_STEP;
    if (!Number.isFinite(stake) || stake < MIN_STAKE) throw new GameError('amount', `Invest at least ${MIN_STAKE} coins.`);
    if (stake > player.coins) throw new GameError('amount', 'You do not have that many coins.');
    player.decision = { invest: true, amount: stake };
  } else player.decision = { invest: false, amount: 0 };
  if (room.phase === 'pitch') player.watched = true;
  if (room.players.every(p => p.decision || !p.connected)) reveal(room, now);
  else if (room.phase === 'pitch' && room.players.every(p => p.watched || !p.connected)) beginDecide(room, now);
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
    // A good call: backing a startup that pays back more than it cost after dilution (2x or 3x),
    // or passing on one that loses money (1x or 0x).
    const good = d.invest ? effectiveMultiple(gold.multiplier) > 1 : effectiveMultiple(gold.multiplier) < 1;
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
    .map((p, i) => ({ rank: i + 1, id: p.id, pid: p.pid ?? null, name: p.name, avatar: p.avatar, coins: p.coins,
      returnPct: Math.round(((p.coins - START_COINS) / START_COINS) * 1000) / 10, correct: p.correct, rounds: room.history.length }));
}

/** A finished room as leaderboard scores, one per player (see shared/leaderboard.mjs). */
export function roomScores(room, now) {
  return standings(room).map(s => ({
    runId: `room-${room.code}-${s.id}`, playerId: s.pid ?? `name-${s.name.toLowerCase()}`, name: s.name, avatar: s.avatar,
    coins: s.coins, correct: s.correct, decisions: s.rounds, hands: s.rounds, mode: 'room', finished: true, updatedAt: now,
  }));
}
