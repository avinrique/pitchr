import test from 'node:test';
import assert from 'node:assert/strict';
import { startups } from '../src/founding/startups.ts';
import { research, researchById, ratingMultiplier, verifiedOn, formatDate, judge } from '../src/founding/research.ts';
import { reactionsFor } from '../src/founding/scene/reactions.ts';

const kinds = ['greeting', 'problem', 'product', 'model', 'traction', 'competition', 'ask', 'close'];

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

test('each pitch covers every section in order, with original, labelled scripts', () => {
  for (const s of startups) {
    assert.deepEqual(s.segments.map(x => x.kind), kinds, s.id);
    for (const seg of s.segments) {
      assert.ok(seg.lines.length >= 1 && seg.lines.every(l => l.trim().length > 3), s.id + ' ' + seg.kind);
      assert.ok(seg.slide.headline && seg.slide.icon, s.id + ' slide');
    }
    // Characters speak as the team, never as a named real founder.
    const words = s.segments.flatMap(x => x.lines).join(' ');
    for (const founder of researchById(s.id).founders) {
      const first = founder.split(' ')[0];
      assert.ok(!words.includes(first), `${s.id} script must not name founder ${founder}`);
    }
    assert.ok(/team behind/.test(s.segments[0].lines.join(' ')), s.id + ' introduces the team');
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
    ola: /≈ ₹1 crore/, 'urban-company': /₹10 crore/, dazo: /Undisclosed/, biteclub: /₹3 crore/,
    'skippi-ice-pops': /₹45 lakh for 5%/, 'tagz-foods': /₹70 lakh for 1%/, 'hammer-lifestyle': /₹30 lakh for 3%/, 'get-a-whey': /₹1 crore for 8%/,
  };
  for (const s of startups) {
    const ask = s.segments.find(x => x.kind === 'ask');
    assert.match(ask.slide.stat, expected[s.id], s.id);
  }
  assert.match(researchById('hammer-lifestyle').dealText, /40%/);
  assert.match(researchById('get-a-whey').dealText, /15%/);
  assert.match(researchById('skippi-ice-pops').dealText, /15%/);
  assert.match(researchById('tagz-foods').dealText, /2\.75%/);
});

test('investor reactions are deterministic and ignore the outcome', () => {
  const a = reactionsFor('ola', 3, 'model', 'note');
  assert.deepEqual(a, reactionsFor('ola', 3, 'model', 'note'));
  assert.equal(a.length, 4);
  assert.ok(a.some(r => r.reaction === 'note'));
  assert.ok(a.every(r => r.delay >= 0.4 && r.delay < 1.4));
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
