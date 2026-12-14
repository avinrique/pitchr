import test from 'node:test';
import { netReturn } from '../shared/economy.mjs';
import assert from 'node:assert/strict';
import * as g from '../server/game.mjs';
import research from '../src/founding/research.json' with { type: 'json' };

const rating = id => research.companies.find(c => c.id === id).goldStandard;
let seed = 1;
const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

function room2(now = 0) {
  const room = g.createRoom({ name: 'Asha', isPublic: false, now, random });
  const bob = g.joinRoom(room, { name: 'Bharat', now, random });
  return { room, asha: room.players[0], bob };
}

test('a room has a 6-letter code, 5 different startups and caps at 6 players', () => {
  const { room } = room2();
  assert.match(room.code, /^[A-Z2-9]{6}$/);
  assert.equal(new Set(room.deck).size, g.ROUNDS);
  for (let i = 0; i < 4; i++) g.joinRoom(room, { name: 'P' + i, now: 0, random });
  assert.throws(() => g.joinRoom(room, { name: 'Late', now: 0, random }), /full/);
});

test('only the host starts, and only with 2 or more players', () => {
  const solo = g.createRoom({ name: 'Solo', now: 0, random });
  assert.throws(() => g.start(solo, solo.players[0], 0), /at least 2/);
  const { room, asha, bob } = room2();
  assert.throws(() => g.start(room, bob, 0), /host/);
  g.start(room, asha, 0);
  assert.equal(room.phase, 'pitch');
  assert.throws(() => g.joinRoom(room, { name: 'Late', now: 0, random }), /started/);
});

test('decisions stay secret until everyone decides, then the server scores them with the Gold Standard', () => {
  const { room, asha, bob } = room2();
  g.start(room, asha, 0);
  g.watched(room, asha, 1); assert.equal(room.phase, 'pitch');
  g.watched(room, bob, 2); assert.equal(room.phase, 'decide');
  g.decide(room, asha, { invest: true, amount: 1000 }, 3);
  const bobView = g.publicView(room, bob, 3);
  assert.equal(bobView.players.find(p => p.id === asha.id).decision, null);
  assert.equal(bobView.players.find(p => p.id === asha.id).decided, true);
  g.decide(room, bob, { invest: false }, 4);
  assert.equal(room.phase, 'reveal');
  const m = rating(room.deck[0]).multiplier;
  assert.equal(asha.coins, 10_000 + netReturn(1000, m));
  assert.equal(bob.coins, 10_000);
  assert.equal(room.history[0].multiplier, m);
});

test('stakes must be at least 100, in steps of 50, and within your coins', () => {
  const { room, asha, bob } = room2();
  g.start(room, asha, 0); g.watched(room, asha, 0); g.watched(room, bob, 0);
  assert.throws(() => g.decide(room, asha, { invest: true, amount: 50 }, 0), /at least 100/);
  assert.throws(() => g.decide(room, asha, { invest: true, amount: 20_000 }, 0), /that many/);
  g.decide(room, asha, { invest: true, amount: 1234 }, 0);
  assert.equal(asha.decision.amount, 1200);
});

test('timers close each phase; a player who does not decide passes', () => {
  const { room, asha } = room2();
  g.start(room, asha, 0);
  g.tick(room, g.PITCH_MAX_MS); assert.equal(room.phase, 'decide');
  g.decide(room, asha, { invest: true, amount: 500 }, g.PITCH_MAX_MS + 1);
  g.tick(room, g.PITCH_MAX_MS + g.DECIDE_MS); assert.equal(room.phase, 'reveal');
  const bobResult = room.history[0].results[1];
  assert.equal(bobResult.invest, false); assert.equal(bobResult.timedOut, true); assert.equal(bobResult.net, 0);
  g.tick(room, g.PITCH_MAX_MS + g.DECIDE_MS + g.REVEAL_MS); assert.equal(room.phase, 'pitch'); assert.equal(room.round, 1);
});

test('a disconnected player does not hold up the room, and the host role passes on', () => {
  const { room, asha, bob } = room2();
  g.start(room, asha, 0);
  g.setConnected(room, asha, false, 1);
  g.tick(room, 1);
  assert.equal(room.hostId, bob.id);
  g.watched(room, bob, 2); assert.equal(room.phase, 'decide');
  g.setConnected(room, asha, true, 3);
  assert.equal(g.publicView(room, asha, 3).players.find(p => p.id === asha.id).connected, true);
});

test('after 5 rounds the game ends with standings by coins, return % and correct calls', () => {
  const { room, asha, bob } = room2();
  g.start(room, asha, 0);
  for (let r = 0; r < g.ROUNDS; r++) {
    g.watched(room, asha, 0); g.watched(room, bob, 0);
    g.decide(room, asha, { invest: true, amount: 100 }, 0); g.decide(room, bob, { invest: false }, 0);
    g.next(room, asha, 0);
  }
  assert.equal(room.phase, 'final');
  const s = g.standings(room);
  assert.equal(s.length, 2); assert.equal(s[0].rank, 1);
  assert.equal(s.find(x => x.name === 'Bharat').returnPct, 0);
  assert.ok(s[0].coins >= s[1].coins);
});

test('leaderboards keep each name once, with weekly limited to 7 days', () => {
  const day = 24 * 60 * 60_000, now = 30 * day;
  const list = [
    { finishedAt: now - 20 * day, standings: [{ name: 'Asha', coins: 15_000, returnPct: 50, correct: 4, rounds: 5 }] },
    { finishedAt: now - day, standings: [{ name: 'asha', coins: 12_000, returnPct: 20, correct: 3, rounds: 5 }, { name: 'Bharat', coins: 11_000, returnPct: 10, correct: 2, rounds: 5 }] },
  ];
  const all = g.leaderboard('all', list, now);
  assert.equal(all.length, 2); assert.equal(all[0].coins, 15_000); assert.equal(all[0].games, 2);
  const week = g.leaderboard('week', list, now);
  assert.equal(week[0].coins, 12_000);
});

test('rank change compares with last week (weekly) or with a day ago (all-time)', () => {
  const day = 24 * 60 * 60_000, now = 30 * day;
  const list = [
    { finishedAt: now - 10 * day, standings: [{ name: 'Asha', coins: 14_000 }, { name: 'Bharat', coins: 12_000 }] },
    { finishedAt: now - 2 * day, standings: [{ name: 'Bharat', coins: 16_000 }, { name: 'Asha', coins: 11_000 }] },
    { finishedAt: now - 1000, standings: [{ name: 'Chitra', coins: 20_000 }] },
  ];
  const week = g.leaderboard('week', list, now);
  assert.deepEqual(week.map(e => [e.name, e.change]), [['Chitra', null], ['Bharat', 0], ['Asha', -2]]);
  const all = g.leaderboard('all', list, now);
  assert.deepEqual(all.map(e => [e.name, e.change]), [['Chitra', null], ['Bharat', -1], ['Asha', -1]]);
});

test('avatars are cleaned before other players see them', async () => {
  const game = await import('../server/game.mjs');
  assert.deepEqual(game.cleanAvatar({ skin: 3, hair: 99, hairColor: '1', outfit: -1, outfitColor: 2.5, accessory: 5, expression: 3, evil: '<script>' }),
    { skin: 3, hair: 0, hairColor: 1, outfit: 0, outfitColor: 0, accessory: 5, expression: 3 });
  assert.equal(game.cleanAvatar('nope'), null);
  const room = game.createRoom({ name: 'Asha', avatar: { skin: 9 }, now: 0, random: () => 0.5 });
  assert.equal(room.players[0].avatar.skin, 0);
});
