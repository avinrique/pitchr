import assert from 'node:assert/strict';
import test from 'node:test';
import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { cleanScore, rankBoard } from '../shared/leaderboard.mjs';

const day = 24 * 60 * 60_000, now = 30 * day;
const run = (playerId, coins, at, extra = {}) => ({ runId: `${playerId}-${at}`, playerId, name: playerId, coins, correct: 2, decisions: 4, hands: 2, updatedAt: at, ...extra });

test('each player shows once, with their best run, and weekly only counts the last 7 days', () => {
  const list = [run('asha', 15_000, now - 20 * day), run('asha', 12_000, now - day), run('bharat', 11_000, now - 2 * day)];
  const all = rankBoard(list, 'all', now);
  assert.deepEqual(all.map(r => [r.name, r.coins, r.runs]), [['asha', 15_000, 2], ['bharat', 11_000, 1]]);
  assert.equal(all[0].returnPct, 50);
  const week = rankBoard(list, 'week', now);
  assert.deepEqual(week.map(r => [r.name, r.coins]), [['asha', 12_000], ['bharat', 11_000]]);
});

test('ties go to more right calls, and rank change compares with a day ago', () => {
  const list = [
    run('asha', 14_000, now - 3 * day), run('bharat', 12_000, now - 3 * day),
    run('bharat', 16_000, now - 1000), run('chitra', 14_000, now - 500, { correct: 4 }),
  ];
  const all = rankBoard(list, 'all', now);
  assert.deepEqual(all.map(r => [r.name, r.rank, r.change]), [['bharat', 1, 1], ['chitra', 2, null], ['asha', 3, -2]]);
});

test('scores are cleaned: unknown fields dropped, names trimmed, impossible numbers rejected', () => {
  const s = cleanScore({ ...run('asha', 12_345.6, now), name: '  <b>Asha</b>\u0007 that is far too long a name ', evil: 1, correct: 99 });
  assert.equal(s.coins, 12_346); assert.equal(s.correct, 4); assert.equal(s.evil, undefined); assert.equal(s.name.length, 24);
  assert.equal(cleanScore({ ...run('x', 1, now), runId: '' }), null);
  assert.equal(cleanScore({ ...run('x', NaN, now) }), null);
  assert.equal(cleanScore('nope'), null);
});

test('the server keeps scores from several players across restarts and ranks them', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'fs-scores-'));
  const port = 18_000 + Math.floor(Math.random() * 1000);
  const env = { ...process.env, PORT: String(port), SCORES_FILE: join(dir, 'scores.json'), RESULTS_FILE: join(dir, 'results.json') };
  const boot = async () => {
    const child = spawn(process.execPath, ['server/index.mjs'], { env, stdio: 'ignore' });
    for (let i = 0; i < 50; i++) {
      try { await fetch(`http://127.0.0.1:${port}/api/leaderboard`); return child; } catch { await new Promise(r => setTimeout(r, 100)); }
    }
    child.kill(); throw new Error('server did not start');
  };
  const post = body => fetch(`http://127.0.0.1:${port}/api/scores`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  let server = await boot();
  try {
    assert.equal((await post({ runId: 'solo-a1', playerId: 'player-asha', name: 'Asha', coins: 9_200, correct: 1, decisions: 4, hands: 2 })).status, 200);
    assert.equal((await post({ runId: 'solo-b1', playerId: 'player-bharat', name: 'Bharat', coins: 10_400, correct: 3, decisions: 4, hands: 2 })).status, 200);
    // Asha's run moves on a hand: same run, new standing.
    assert.equal((await post({ runId: 'solo-a1', playerId: 'player-asha', name: 'Asha', coins: 11_000, correct: 3, decisions: 6, hands: 3 })).status, 200);
    // Nobody can overwrite someone else's run, or post a multiplayer result.
    assert.equal((await post({ runId: 'solo-a1', playerId: 'player-mallory', name: 'M', coins: 99_999 })).status, 409);
    assert.equal((await post({ runId: 'room-X-1', playerId: 'player-mallory', name: 'M', coins: 99_999 })).status, 400);
    server.kill(); await new Promise(r => server.once('exit', r));
    server = await boot();
    const board = await (await fetch(`http://127.0.0.1:${port}/api/leaderboard?period=week`)).json();
    assert.deepEqual(board.map(r => [r.rank, r.name, r.coins, r.correct, r.decisions]), [[1, 'Asha', 11_000, 3, 6], [2, 'Bharat', 10_400, 3, 4]]);
  } finally { server.kill(); }
});

test('a finished multiplayer room scores each player under their own device id', async () => {
  const g = await import('../server/game.mjs');
  const room = g.createRoom({ name: 'Asha', pid: 'player-asha', now: 0, random: () => 0.3 });
  g.joinRoom(room, { name: 'Bob', pid: 'bad id!', now: 0, random: () => 0.6 });
  room.players[0].coins = 12_000; room.players[0].correct = 3;
  const scores = g.roomScores(room, now).map(cleanScore);
  assert.deepEqual(scores.map(s => [s.playerId, s.coins, s.mode]), [['player-asha', 12_000, 'room'], ['name-bob', 10_000, 'room']]);
});
