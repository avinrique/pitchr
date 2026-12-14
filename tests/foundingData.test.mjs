import test from 'node:test';
import assert from 'node:assert/strict';
import { shortPitches } from '../src/founding/shortPitches.ts';
import { startups } from '../src/founding/startups.ts';
import { research, researchById, ratingMultiplier, verifiedOn, formatDate, judge } from '../src/founding/research.ts';


test('every startup on the table has verified research with sources', () => {
  assert.equal(startups.length, 8);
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
    'skippi-ice-pops': /₹45 lakh for 5%/, 'tagz-foods': /₹70 lakh for 1%/, 'hammer-lifestyle': /₹30 lakh for 3%/, 'get-a-whey': /₹1 crore for 8%/,
  };
  for (const s of startups) {
    const ask = shortPitches[s.id].cards.find(c => c.key === 'ask');
    assert.match(ask.value, expected[s.id], s.id);
  }
  assert.match(researchById('hammer-lifestyle').dealText, /40%/);
  assert.match(researchById('get-a-whey').dealText, /15%/);
  assert.match(researchById('skippi-ice-pops').dealText, /15%/);
  assert.match(researchById('tagz-foods').dealText, /2\.75%/);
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
