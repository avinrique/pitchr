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
  assert.ok(multiples.some(m => m === 0) && multiples.some(m => m > 0 && m < 1) && multiples.some(m => m > 1));
  // The house edge: an even spread across the deck loses coins on average.
  assert.ok(multiples.reduce((a, b) => a + b, 0) / multiples.length < 1);
});

test('rounds rotate through the distinct terms in a hand, with a stable question and grade on reload', () => {
  assert.equal(typeof casebook.quizFor, 'function');
  const ids = [0, 1, 2, 3, 4];
  const terms = new Set(ids.flatMap(id => pitches[id].terms));
  const asked = new Set();
  for (let round = 1; round <= terms.size; round++) {
    const quiz = casebook.quizFor(ids, round);
    assert.ok(terms.has(quiz.term));
    assert.deepEqual(quiz, casebook.quizFor([...ids], round));
    asked.add(quiz.term);
  }
  assert.deepEqual(asked, terms);
});

test('each glossary term can be practiced and has three distinct choices and an answer key', () => {
  assert.equal(typeof casebook.quizFor, 'function');
  const terms = new Set();
  const positions = new Set();
  for (const pitch of pitches) {
    for (let round = 1; round <= pitch.terms.length; round++) {
      const quiz = casebook.quizFor([pitch.id], round);
      assert.ok(pitch.terms.includes(quiz.term), pitch.name);
      assert.ok(quiz.prompt && quiz.explanation, quiz.term);
      assert.equal(new Set(quiz.options).size, 3, quiz.term);
      assert.ok(Number.isInteger(quiz.answer) && quiz.options[quiz.answer], quiz.term);
      terms.add(quiz.term);
      positions.add(quiz.answer);
    }
  }
  for (const term of terms) assert.ok(Object.hasOwn(glossary, term), term);
  assert.ok(terms.size >= 10);
  assert.equal(positions.size, 3);
});
