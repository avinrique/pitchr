import test from 'node:test';
import assert from 'node:assert/strict';
import { shortPitches } from '../src/founding/shortPitches.ts';
import { startups } from '../src/founding/startups.ts';
import { research, researchById, ratingMultiplier, verifiedOn, formatDate, judge } from '../src/founding/research.ts';


test('every startup on the table has verified research with sources', () => {
  assert.ok(startups.length >= 8);
  assert.match(verifiedOn, /^\d{4}-\d{2}-\d{2}$/);
  for (const s of startups) {
    const r = researchById(s.id);
    assert.ok(r, s.id + ' has research');
    assert.ok(r.sources.length >= 3, s.id + ' has at least three sources');
    for (const src of r.sources) assert.match(src.url, /^https:\/\//, s.id + ' source URL');
    for (const m of r.milestones) assert.match(m.sourceUrl, /^https:\/\//, s.id + ' milestone source');
    assert.ok(r.currentStatus && r.currentStatusAsOf, s.id + ' has a dated current status');
    assert.ok(r.whyGrewOrFailed.length > 40, s.id + ' explains its outcome');
    assert.equal(r.goldStandard.multiplier, ratingMultiplier[r.goldStandard.rating], s.id + ' multiplier matches rating');
    assert.ok(Array.isArray(r.unverified), s.id + ' lists unverified items');
  }
  assert.equal(new Set(research.map(r => r.id)).size, research.length);
});

test('each pitch is a hook, eight info cards in order, and a close, with original, labelled scripts', () => {
  const order = ['name', 'problem', 'solution', 'audience', 'model', 'market', 'usp', 'ask'];
  for (const s of startups) {
    const p = shortPitches[s.id];
    assert.deepEqual(p.cards.map(c => c.key), order, s.id);
    assert.equal(s.segments.length, 10, s.id);
    assert.deepEqual(s.segments.slice(1, 9).map(x => x.card), [0, 1, 2, 3, 4, 5, 6, 7], s.id);
    for (const c of p.cards) {
      assert.ok(c.value.length <= 48, `${s.id} ${c.key} card is short: ${c.value}`);
      assert.ok(c.say.split(/\s+/).length <= 16, `${s.id} ${c.key} line is short: ${c.say}`);
    }
    assert.ok(p.hook.split(/\s+/).length <= 14, s.id + ' hook is short');
    // Characters speak as the team, never as a named real founder.
    const words = s.segments.flatMap(x => x.lines).join(' ');
    for (const founder of researchById(s.id).founders) {
      const first = founder.split(' ')[0];
      assert.ok(!words.includes(first), `${s.id} script must not name founder ${founder}`);
    }
    assert.match(p.cards[0].say, /team behind/, s.id + ' introduces the team');
  }
});

test('cards and teasers never reveal the outcome before the decision', () => {
  const spoilers = /fail|shut|ipo|acquir|unicorn|success|closed|bankrupt|listed/i;
  for (const s of startups) {
    assert.ok(!spoilers.test(s.teaser), s.id + ' teaser');
    assert.ok(!spoilers.test(s.segments.flatMap(x => [...x.lines, x.slide.headline, ...x.slide.bullets]).join(' ')), s.id + ' script');
  }
});

test('the asks in the pitches match the verified figures', () => {
  const expected = {
    ola: /≈ ₹1 crore/, 'urban-company': /₹10 crore/, dazo: /not made public/, biteclub: /₹3 crore/,
    dunzo: /\$12 million/, quibi: /\$1 billion/, razorpay: /\$9 million/, canva: /\$3 million/,
  };
  for (const s of startups) {
    const ask = shortPitches[s.id].cards.find(c => c.key === 'ask');
    assert.match(ask.value, expected[s.id], s.id);
  }
});

test('decisions are judged against the Gold Standard', () => {
  assert.equal(judge('invest', 'Strong Success'), 'right');
  assert.equal(judge('pass', 'Strong Success'), 'wrong');
  assert.equal(judge('pass', 'Failure'), 'right');
  assert.equal(judge('invest', 'Failure'), 'wrong');
  assert.equal(judge('invest', 'Uncertain'), 'neutral');
});

test('dates display without inventing precision', () => {
  assert.equal(formatDate('2015-04-16'), '16 Apr 2015');
  assert.equal(formatDate('2015-04'), 'Apr 2015');
  assert.equal(formatDate('FY23'), 'FY23');
  assert.equal(formatDate(null), 'Date not reported');
});

test('the deck builds from data/startups, and play never shows a real company or founder name', async () => {
  const { loadRecords, validate, gameStrings, aliasPattern } = await import('../scripts/build-startups.mjs');
  const { fictionalize } = await import('../src/founding/fictionalize.ts');
  const records = loadRecords();
  assert.deepEqual(validate(records), []);
  // Catalogued-only records (inPlay false) are never shown; validate() above already checks their game text.
  for (const r of records.filter(x => x.game.inPlay)) {
    const hidden = [...r.game.aliases, ...r.real.founders];
    const shown = [...gameStrings(r.game), fictionalize(r.id, r.real.whyGrewOrFailed), fictionalize(r.id, r.real.currentStatus),
      fictionalize(r.id, r.real.product), fictionalize(r.id, r.real.goldStandard.reason),
      ...r.real.milestones.map(m => fictionalize(r.id, m.event)), ...r.real.unverified.map(u => fictionalize(r.id, u))];
    for (const text of shown) for (const name of hidden) assert.ok(!aliasPattern(name).test(text), `${r.id} shows "${name}" in: ${text}`);
  }
});

test('no company in the deck appeared on Shark Tank, and every check is recorded', async () => {
  const { loadRecords } = await import('../scripts/build-startups.mjs');
  for (const r of loadRecords()) {
    assert.equal(r.real.sharkTankCheck.appeared, 'no', r.id);
    assert.ok(r.real.sharkTankCheck.queries.length > 0, r.id);
  }
});

test('every hand deals more bad investments than good ones, without changing any rating', async () => {
  const { stackHand, isBadMultiple } = await import('../shared/deal.mjs');
  const { createRoom } = await import('../server/game.mjs');
  const research = (await import('../src/founding/research.json', { with: { type: 'json' } })).default;
  const mult = Object.fromEntries(research.companies.map(c => [c.id, c.goldStandard.multiplier]));
  for (let i = 0; i < 200; i++) {
    const room = createRoom({ name: 'T', now: 0 });
    const bad = room.deck.filter(id => isBadMultiple(mult[id])).length;
    assert.equal(room.deck.length, 5);
    assert.ok(bad > room.deck.length - bad, `hand ${room.deck} has ${bad} bad`);
  }
  // Short on bad items: the hand is still full.
  assert.equal(stackHand([1, 2, 3, 4, 5, 6], x => x === 1).length, 5);
});

test('a hand never shows the same founder character twice', async () => {
  const { stackHand } = await import('../shared/deal.mjs');
  const items = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
  const look = { a: 'x', b: 'x', c: 'y', d: 'z', e: 'y', f: 'w', g: 'v', h: 'u' };
  for (let i = 0; i < 200; i++) {
    const hand = stackHand([...items].sort(() => Math.random() - 0.5), x => 'abcd'.includes(x), { look: x => look[x] });
    assert.equal(new Set(hand.map(x => look[x])).size, hand.length);
  }
});
