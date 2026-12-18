import test from 'node:test';
import assert from 'node:assert/strict';
import { glossary, pitches } from '../src/data.ts';
import * as casebook from '../src/investorCases.ts';

test('every company resolves to its own fixed outcome and has a scorable thesis before closing', () => {
  assert.equal(typeof casebook.caseFor, 'function');
  const stories = new Set();
  const positions = new Set();
  const multiples = [];
  for (const pitch of pitches) {
    const entry = casebook.caseFor(pitch.id);
    assert.deepEqual(casebook.caseFor(pitch.id), entry, pitch.name);
    assert.ok(entry.story && !stories.has(entry.story), pitch.name);
    stories.add(entry.story);
    assert.ok(entry.evidence && entry.feedback, pitch.name);
    assert.equal(entry.reasons.length, 3, pitch.name);
    assert.equal(new Set(entry.reasons).size, 3, pitch.name);
    assert.ok(Number.isInteger(entry.supported) && entry.reasons[entry.supported], pitch.name);
    positions.add(entry.supported);
    assert.ok(Number.isFinite(entry.multiple) && entry.multiple >= 0, pitch.name);
    multiples.push(entry.multiple);
  }
  assert.equal(positions.size, 3);
  // Gold Standard 0x/1x/2x/3x, paid after 35% dilution: 0, 0.65, 1.3 or 1.95.
  assert.ok(multiples.every(m => [0, 0.65, 1.3, 1.95].includes(m)));
  // The deck must hold both losers and winners. Ratings come from the evidence, never from balance:
  // 1x and 2x outcomes return as the research batches add them (see PHASE2_PROGRESS.md).
  assert.ok(multiples.some(m => m === 0) && multiples.some(m => m > 1));
  // The house edge: an even spread across the deck loses coins on average.
  assert.ok(multiples.reduce((a, b) => a + b, 0) / multiples.length < 1);
});

test('deal checks rotate through every startup in the hand, with a stable question and grade on reload', () => {
  const ids = [0, 1, 2, 3, 4];
  const names = new Set(ids.map(id => pitches[id].name));
  const seen = new Set();
  for (let round = 1; round <= 10; round++) {
    const quiz = casebook.quizFor(ids, round);
    assert.ok(names.has(quiz.company));
    assert.deepEqual(quiz, casebook.quizFor([...ids], round));
    seen.add(quiz.prompt);
  }
  assert.equal(seen.size, 10);
  assert.deepEqual(new Set([...Array(10)].map((_, i) => casebook.quizFor(ids, i + 1).company)), names);
});

test('every startup has three angel-investor deal checks with three distinct choices and an answer key', () => {
  const positions = new Set();
  for (const pitch of pitches) {
    for (let round = 1; round <= 3; round++) {
      const quiz = casebook.quizFor([pitch.id], round);
      assert.equal(quiz.company, pitch.name);
      assert.match(quiz.prompt, /\?$/, quiz.prompt);
      assert.ok(quiz.explanation, quiz.prompt);
      assert.equal(new Set(quiz.options).size, 3, quiz.prompt);
      assert.ok(Number.isInteger(quiz.answer) && quiz.options[quiz.answer], quiz.prompt);
      assert.ok(Object.hasOwn(glossary, quiz.term), quiz.term);
      positions.add(quiz.answer);
      // A made-up number is always flagged as practice.
      if (/^Suppose/.test(quiz.prompt)) assert.match(quiz.explanation, /made up/);
    }
    assert.notEqual(casebook.quizFor([pitch.id], 1).prompt, casebook.quizFor([pitch.id], 2).prompt);
  }
  assert.equal(positions.size, 3);
});
