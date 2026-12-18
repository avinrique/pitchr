import assert from 'node:assert/strict';
import test from 'node:test';

const values = new Map();
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
  },
});
let visit = 0;
async function reload() {
  const api = await import(`../src/investorGame.ts?visit=${++visit}`);
  return { ...api, read: api.useInvestor.getState };
}
async function start(entries = []) {
  values.clear();
  for (const [key, value] of entries) values.set(key, value);
  return reload();
}
function reachAllocation(api) {
  const [first] = api.read().ids;
  api.investor.reserve(first);
  api.investor.call(36);
  api.investor.spin(0, 0);
  api.investor.land();
  return [first, api.read().second];
}
function passHand(api) {
  const pair = reachAllocation(api);
  for (const id of pair) api.investor.reason(id, 0);
  api.investor.lock();
}
function checkReload(expected) {
  return reload().then(next => {
    assert.deepEqual(next.read(), expected);
    return next;
  });
}

test('the five distinct offers persist before the first interaction; a reservation fixes their wheel mapping', async () => {
  let api = await start();
  const initial = api.read();
  assert.equal(initial.phase, 'scout');
  assert.equal(initial.bankroll, 10_000);
  assert.equal(new Set(initial.ids).size, 5);
  api = await checkReload(initial);
  const [reserved] = initial.ids;
  api.investor.reserve(-1);
  assert.equal(api.read().reserved, null);
  api.investor.reserve(reserved);
  assert.equal(api.read().phase, 'wheel');
  const slots = api.pocketsFor(initial.ids, reserved);
  assert.deepEqual(slots.map(slot => slot.id), initial.ids.slice(1));
  assert.deepEqual(slots.flatMap(slot => slot.numbers), Array.from({ length: 37 }, (_, i) => i));
  for (const a of slots) {
    assert.ok(a.numbers.length > 0);
    for (const b of slots) {
      if (api.roomFor(a.id).weight > api.roomFor(b.id).weight) assert.ok(a.numbers.length >= b.numbers.length);
    }
  }
  api.investor.reserve(initial.ids[1]);
  api.investor.spin(7);
  assert.equal(api.read().reserved, reserved);
  assert.equal(api.read().phase, 'wheel');
  api.investor.call(37);
  assert.equal(api.read().pick, null);
  api.investor.call(7);
  api = await checkReload(api.read());
  api.investor.spin(6, 0);
  api = await checkReload(api.read());
  assert.equal(api.read().phase, 'spinning');
  api.investor.spin(7);
  api.investor.call(6);
  api.investor.land();
  assert.equal(api.read().second, slots.find(slot => slot.numbers.includes(6)).id);
  assert.equal(api.read().phase, 'allocate');
});

test('an exact call grants the choice of any other founder and reload preserves the unclaimed choice', async () => {
  let api = await start();
  const [a, b, c] = api.read().ids;
  api.investor.reserve(a);
  api.investor.call(0);
  api.investor.spin(0, 0);
  api.investor.land();
  api = await checkReload(api.read());
  assert.equal(api.read().phase, 'wild');
  api.investor.choose(a);
  api.investor.choose(40);
  assert.equal(api.read().second, null);
  api.investor.choose(c);
  api.investor.choose(b);
  assert.equal(api.read().phase, 'allocate');
  assert.deepEqual([api.read().reserved, api.read().second], [a, c]);
});

test('cash and XP settle exactly once, with the cap based on opening cash and reasons required even for a pass', async () => {
  let api = await start();
  const { caseFor } = await import('../src/investorCases.ts');
  const [a, b] = reachAllocation(api);
  const unavailable = api.read().ids.find(id => id !== a && id !== b);
  api.investor.stake(unavailable, 20);
  api.investor.reason(unavailable, 0);
  api.investor.stake(a, NaN);
  api.investor.reason(b, 5);
  assert.deepEqual(api.read().reasons, {});
  api.investor.stake(a, 4_500);
  api.investor.stake(b, 1_000);
  assert.deepEqual(api.read().stakes, { [a]: 2_500, [b]: 1_000 });
  api.investor.stake(b, -2);
  api.investor.reason(a, caseFor(a).supported);
  api.investor.lock();
  assert.equal(api.read().phase, 'allocate');
  assert.equal(api.read().bankroll, 10_000);
  api.investor.reason(b, (caseFor(b).supported + 1) % 3);
  api = await checkReload(api.read());
  assert.equal(api.canLock(api.read()), true);
  api.investor.lock();
  const settled = api.read();
  const net = Math.round(2_500 * caseFor(a).multiple) - 2_500;
  assert.equal(settled.phase, 'review');
  assert.equal(settled.bankroll, 10_000 + net);
  assert.equal(settled.xp, 8);
  assert.deepEqual(settled.journal[0].positions, [
    { id: a, stake: 2_500, reason: caseFor(a).supported, net, supported: true },
    { id: b, stake: 0, reason: (caseFor(b).supported + 1) % 3, net: 0, supported: false },
  ]);
  assert.equal(settled.journal[0].quizAnswer, null);
  api = await checkReload(settled);
  api.investor.lock();
  api.investor.stake(a, 0);
  assert.deepEqual(api.read(), settled);
});

test('a scout quiz and a glossary term each award credit only once across reloads', async () => {
  let api = await start();
  const { quizFor } = await import('../src/investorCases.ts');
  const quiz = quizFor(api.read().ids, api.read().round);
  api.investor.answer(-1);
  api.investor.answer(quiz.answer);
  api = await checkReload(api.read());
  assert.equal(api.read().xp, 8);
  // A right deal check earns 250 coins at once, and the hand starts from the new balance.
  assert.equal(api.read().bankroll, api.read().campaignStart + 250);
  assert.equal(api.read().start, api.read().bankroll);
  assert.equal(api.read().quizCoins, 250);
  api.investor.answer((quiz.answer + 1) % 3);
  assert.equal(api.read().quizAnswer, quiz.answer);
  api.investor.learn('Dilution');
  api.investor.learn('Dilution');
  assert.equal(api.read().xp, 11);
  const before = api.read().xp;
  const pair = reachAllocation(api);
  const { caseFor } = await import('../src/investorCases.ts');
  for (const id of pair) api.investor.reason(id, caseFor(id).supported);
  api.investor.lock();
  assert.equal(api.read().xp, before + 16);
  assert.equal(api.read().journal[0].xp, 24);
  assert.equal(api.read().journal[0].quizCorrect, true);
});

test('legacy cash, XP, and learned terms carry into a ten-hand campaign with a final journal and replay', async () => {
  let api = await start([['pitch-roulette-v1', JSON.stringify({
    phase: 'outcome', round: 17, bankroll: 410_000, xp: 64, learned: ['Moat', 'Moat', 'Exit'],
    active: { decisions: [{ pitchId: 4, net: 20_000 }] },
  })]]);
  assert.equal(api.read().start, 410_000);
  assert.equal(api.read().campaignStart, 410_000);
  assert.equal(api.campaignTarget(api.read().campaignStart), 512_500);
  assert.equal(api.read().xp, 64);
  assert.deepEqual(api.read().learned, ['Moat', 'Exit']);
  for (let hand = 1; hand <= 10; hand++) {
    assert.equal(api.read().round, hand);
    const ids = api.read().ids;
    passHand(api);
    assert.equal(api.read().bankroll, 410_000);
    assert.equal(api.read().journal.length, hand);
    if (hand < 10) {
      api.investor.next();
      const next = api.read().ids;
      assert.equal(new Set(next).size, 5);
      // With eight real startups, the next hand brings in every founder the last hand left out.
      const left = [0, 1, 2, 3, 4, 5, 6, 7].filter(id => !ids.includes(id));
      assert.ok(left.every(id => next.includes(id)));
    }
  }
  api = await checkReload(api.read());
  const report = api.read();
  api.investor.next();
  assert.deepEqual(api.read(), report);
  api.investor.restart();
  assert.deepEqual(api.read().journal, []);
  assert.equal(api.read().round, 1);
  assert.equal(api.read().bankroll, 10_000);
  assert.equal(api.read().xp, report.xp);
  assert.deepEqual(api.read().learned, ['Moat', 'Exit']);
});

test('invalid saved hands recover safely using older earned balances and a new valid hand', async () => {
  const api = await start([['bank', '50000'], ['xp', '34'], ['terms', '["TAM","fake","TAM"]']]);
  assert.equal(api.read().bankroll, 50_000);
  assert.equal(api.read().xp, 34);
  assert.deepEqual(api.read().learned, ['TAM']);
  const key = [...values.keys()].find(k => !['bank','xp','terms'].includes(k));
  values.set(key, JSON.stringify({ ...api.read(), phase: 'allocate', reserved: -9, ids: [1,1,2,3,4] }));
  const recovered = (await reload()).read();
  assert.equal(recovered.phase, 'scout');
  assert.equal(recovered.bankroll, 50_000);
  assert.equal(new Set(recovered.ids).size, 5);
});

test('two funded offers close at the fixed returns even with a wrong scout quiz', async () => {
  const first = await start();
  const ids = [0, 2, 3, 4, 5];
  const [key] = values.keys();
  values.set(key, JSON.stringify({ ...first.read(), ids }));
  const api = await reload();
  const { quizFor } = await import('../src/investorCases.ts');
  const quiz = quizFor(ids, 1);
  api.investor.answer((quiz.answer + 1) % 3);
  api.investor.answer(quiz.answer);
  assert.equal(api.read().xp, 0);
  assert.deepEqual(reachAllocation(api), [0, 2]);
  api.investor.stake(0, 1000); // Ola (Success, 2x) pays 1.3x after dilution: 1,300.
  api.investor.stake(2, 100);  // Dazo (Failure, 0x) returns $0.
  api.investor.reason(0, 0);
  api.investor.reason(2, 1);
  api.investor.lock();
  const result = api.read();
  // The wrong deal check cost 250 coins before the hand was staked.
  assert.equal(result.bankroll, 9_950);
  assert.deepEqual(result.journal[0].positions.map(p => p.net), [300, -100]);
  assert.equal(result.journal[0].quizCorrect, false);
  assert.equal(result.xp, 16);
});

test('a tab that still shows the scout keeps the settled hand when the player opens a glossary term', async () => {
  const active = await start();
  const stale = await reload();
  passHand(active);
  const receipt = active.read().journal[0];
  stale.investor.learn('Runway');
  const reopened = (await reload()).read();
  assert.equal(reopened.phase, 'review');
  assert.deepEqual(reopened.journal, [receipt]);
  assert.equal(reopened.xp, active.read().xp + 3);
  assert.deepEqual(reopened.learned, ['Runway']);
});

test('an invalid company in persisted reasoning is safely discarded before lookup', async () => {
  const api = await start();
  reachAllocation(api);
  const [key] = values.keys();
  values.set(key, JSON.stringify({ ...api.read(), reserved: 999, reasons: { 999: 0 } }));
  assert.equal((await reload()).read().phase, 'scout');
});

test('the stored deadline protects an active spin from an early landing in another tab or after reload', async t => {
  let now = 1_000_000;
  t.mock.method(Date, 'now', () => now);
  const active = await start();
  const spectator = await reload();
  const [founder] = active.read().ids;
  active.investor.reserve(founder);
  active.investor.call(7);
  active.investor.spin(7);
  assert.equal(active.read().spinEndAt, 1_005_150);
  now += 4_400; // The animation is complete. The landed result is still on screen.
  spectator.investor.land();
  assert.equal(spectator.read().phase, 'spinning');
  const refreshed = await reload();
  assert.equal(refreshed.read().spinEndAt, 1_005_150);
  now += 749;
  refreshed.investor.land();
  assert.equal(refreshed.read().phase, 'spinning');
  now++;
  refreshed.investor.land();
  active.investor.land();
  assert.deepEqual(active.read(), refreshed.read());
  assert.equal(active.read().phase, 'wild');
  assert.equal(active.read().spinEndAt, 0);
});

test('reduced-motion presentation uses its own total deadline and older spins keep their selected pocket', async t => {
  let now = 800_000;
  t.mock.method(Date, 'now', () => now);
  const api = await start();
  api.investor.reserve(api.read().ids[0]);
  api.investor.call(3);
  api.investor.spin(2, 120);
  assert.equal(api.read().spinEndAt, 800_120);
  now += 119;
  api.investor.land();
  assert.equal(api.read().phase, 'spinning');
  const older = { ...api.read() };
  delete older.spinEndAt;
  const [key] = values.keys();
  values.set(key, JSON.stringify(older));
  const restored = await reload();
  assert.equal(restored.read().phase, 'spinning');
  restored.investor.land();
  assert.equal(restored.read().phase, 'allocate');
  assert.equal(restored.read().pocket, 2);
});

test('Layoutly (3x Gold Standard) pays a whole-coin 1.95x after dilution, and less on a misread', async () => {
  const api = await start();
  assert.equal(api.positionNet(7, 15), 14);
  assert.equal(api.positionNet(7, 1000), 950);
  assert.equal(api.positionNet(7, 1000, true), 560);
});

test('a 2x Gold Standard pays a whole-coin 1.3x after dilution, and less on a misread', async () => {
  const { netReturn } = await import('../shared/economy.mjs');
  assert.equal(netReturn(15, 2), 5);
  assert.equal(netReturn(1000, 2), 300);
  assert.equal(netReturn(1000, 2, true), 40);
});

test('flipping an offered founder reveals it once across visits and the next deal starts face down', async () => {
  let api = await start();
  const [one, two, three] = api.read().ids;
  assert.deepEqual(api.read().revealed, []);
  api.investor.reveal(999);
  api.investor.reveal(two);
  api.investor.reveal(two);
  api.investor.reveal(one);
  api = await reload();
  assert.deepEqual(api.read().revealed, [two, one]);
  assert.equal(api.read().xp, 0);
  assert.equal(api.read().reserved, null);
  passHand(api);
  api.investor.reveal(three);
  assert.deepEqual(api.read().revealed, [two, one]);
  api.investor.next();
  assert.deepEqual(api.read().revealed, []);
});

async function knownWheel() {
  const api = await start();
  api.useInvestor.setState({ ids: [0, 1, 2, 3, 4] });
  api.investor.reserve(1);
  return api;
}

test('changing a call keeps chips on the same founder and clears chips when the call moves to another founder', async () => {
  const api = await knownWheel();
  const { ids, reserved } = api.read();
  assert.equal(api.read().callStake, 0);
  assert.equal(api.calledFounder(ids, reserved, null), null);
  assert.equal(api.calledFounder(ids, null, 0), null);
  assert.equal(api.calledFounder(ids, reserved, 37), null);
  assert.equal(api.calledFounder(ids, reserved, 0), 0);
  assert.equal(api.calledFounder(ids, reserved, 36), 4);
  api.investor.setCallStake(100);
  assert.equal(api.read().callStake, 0);
  api.investor.call(0);
  api.investor.setCallStake(10_000);
  assert.equal(api.read().callStake, 2_500);
  api.investor.setCallStake(50.99);
  api.investor.setCallStake(NaN);
  api.investor.setCallStake(Infinity);
  api.investor.call(1);
  api.investor.call(-1);
  assert.equal(api.read().callStake, 50);
  api.investor.call(36);
  assert.equal(api.read().callStake, 0);
  api.investor.setCallStake(50);
  api.investor.setCallStake(-1);
  assert.equal(api.read().callStake, 0);
  api.investor.setCallStake(10);
  api.investor.setCallStake(0);
  assert.equal(api.read().callStake, 0);
  assert.deepEqual(api.read().stakes, {});
  assert.equal(api.read().bankroll, 10_000);
});

test('a different pocket for the called company pre-fills one editable position and settles it once', async () => {
  let api = await knownWheel();
  api.investor.call(0);
  api.investor.setCallStake(500);
  api.investor.spin(1, 0);
  api.investor.setCallStake(1);
  api = await checkReload(api.read());
  assert.equal(api.read().callStake, 500);
  assert.deepEqual(api.read().stakes, {});
  api.investor.land();
  assert.equal(api.read().second, 0);
  assert.deepEqual(api.read().stakes, { 0: 500 });
  api.investor.stake(0, 100);
  api.investor.setCallStake(25);
  api.investor.land();
  api = await checkReload(api.read());
  assert.equal(api.read().callStake, 500);
  assert.deepEqual(api.read().stakes, { 0: 100 });
  assert.equal(api.read().bankroll, 10_000);
  api.investor.reason(0, 0);
  api.investor.reason(1, 0);
  api.investor.lock();
  api = await checkReload(api.read());
  api.investor.lock();
  assert.equal(api.read().bankroll, 10_030); // 100 on Ola at 1.3x after dilution
  assert.equal(api.read().journal.length, 1);
  assert.equal(api.read().journal[0].callStake, 500);
  assert.equal(api.read().journal[0].positions[1].stake, 100);
  api.investor.next();
  assert.equal(api.read().callStake, 0);
});

for (const { pocket, choice, expectedSecond, expectedStakes } of [
  { pocket: 36, expectedSecond: 4, expectedStakes: {} },
  { pocket: 0, choice: 0, expectedSecond: 0, expectedStakes: { 0: 30 } },
  { pocket: 0, choice: 2, expectedSecond: 2, expectedStakes: {} },
]) {
  test(`a call on Ola landing on ${pocket} with choice ${choice ?? 'automatic'} only funds the called founder`, async () => {
    let api = await knownWheel();
    api.investor.call(0);
    api.investor.setCallStake(30);
    api.investor.spin(pocket, 0);
    api.investor.land();
    if (choice !== undefined) {
      api = await checkReload(api.read());
      assert.equal(api.read().phase, 'wild');
      assert.deepEqual(api.read().stakes, {});
      api.investor.setCallStake(99);
      api.investor.choose(choice);
    }
    assert.equal(api.read().phase, 'allocate');
    assert.equal(api.read().callStake, 30);
    assert.equal(api.read().second, expectedSecond);
    assert.deepEqual(api.read().stakes, expectedStakes);
    assert.equal(api.read().bankroll, 10_000);
  });
}

test('an older settled hand restores the original receipt, cash, and XP without a pre-spin stake', async () => {
  let api = await knownWheel();
  api.investor.call(0);
  api.investor.spin(1, 0);
  api.investor.land();
  api.investor.stake(0, 100);
  api.investor.reason(0, 0);
  api.investor.reason(1, 0);
  api.investor.lock();
  const saved = structuredClone(api.read());
  delete saved.callStake;
  delete saved.revealed;
  delete saved.journal[0].callStake;
  values.set('founding-sharks-coins-v1', JSON.stringify(saved));
  api = await reload();
  api.investor.lock();
  assert.deepEqual(api.read(), {
    ...saved, revealed: [], callStake: 0, journal: [{ ...saved.journal[0], callStake: 0 }],
  });
});

test('saved reveals must be unique current offers and a saved chip amount must fit a valid call', async () => {
  const api = await knownWheel();
  const base = api.read();
  const key = 'founding-sharks-coins-v1';
  for (const fields of [
    { revealed: [0, 0] }, { revealed: [99] }, { revealed: null }, { callStake: 15 },
    { pick: 0, callStake: -3 }, { pick: 0, callStake: 0.5 }, { pick: 0, callStake: 250_001 },
  ]) {
    values.set(key, JSON.stringify({ ...base, ...fields }));
    assert.equal((await reload()).read().phase, 'scout', JSON.stringify(fields));
  }
});

test('each revealed founder takes three distinct questions per hand, including after a reload', async () => {
  let api = await start();
  const [first, second] = api.read().ids;
  api.investor.askFounder(first, 'exit');
  assert.deepEqual(api.read().interviews, {});
  api.investor.reveal(first);
  for (const q of ['valuation', 'valuation', 'invalid', 'runway']) api.investor.askFounder(first, q);
  api = await checkReload(api.read());
  api.investor.askFounder(first, 'exit');
  api.investor.askFounder(first, 'market');
  assert.deepEqual(api.read().interviews[first], ['valuation', 'runway', 'exit']);
  api.investor.reveal(second);
  api.investor.askFounder(second, 'exit');
  assert.deepEqual(api.read().interviews[second], ['exit']);
  passHand(api);
  api.investor.next();
  assert.deepEqual(api.read().interviews, {});
});

test('a deal check pays 250 coins when right, costs 250 when wrong, and never takes the balance below zero', async () => {
  const { quizCoins } = await import('../src/investorGame.ts');
  assert.equal(quizCoins(10_000, true), 250);
  assert.equal(quizCoins(10_000, false), -250);
  assert.equal(quizCoins(100, false), -100);
  assert.equal(quizCoins(0, false), 0);
});
