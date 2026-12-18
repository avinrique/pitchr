import test from 'node:test';
import assert from 'node:assert/strict';
import { splitWords, wordDuration, visemeOpen, pickVoice } from '../src/founding/voice.ts';

const v = (name, lang) => ({ name, lang, default: false, localService: true, voiceURI: name });

test('words keep their positions for subtitle highlighting', () => {
  const words = splitWords('Namaste,  investors. Thank you.');
  assert.deepEqual(words.map(w => w.word), ['Namaste,', 'investors.', 'Thank', 'you.']);
  assert.equal(words[1].start, 10);
});

test('longer words and sentence ends take longer to say; faster voices are quicker', () => {
  assert.ok(wordDuration('entrepreneurship') > wordDuration('cab'));
  assert.ok(wordDuration('cab.') > wordDuration('cab'));
  assert.ok(wordDuration('cab', 1.2) < wordDuration('cab', 1));
});

test('mouth opens on vowels and closes on lip consonants', () => {
  assert.ok(visemeOpen('a') > visemeOpen('e'));
  assert.ok(visemeOpen('m') < 0.1 && visemeOpen('b') < 0.1);
  assert.equal(visemeOpen(undefined), 0);
});

test('voices prefer Indian English and natural voices, and match gender', () => {
  const voices = [v('Google US English', 'en-US'), v('Microsoft Ravi - English (India)', 'en-IN'), v('Microsoft Heera - English (India)', 'en-IN'),
    v('Microsoft Neerja Online (Natural) - English (India)', 'en-IN'), v('Microsoft Prabhat Online (Natural) - English (India)', 'en-IN'), v('Thomas', 'fr-FR')];
  assert.match(pickVoice(voices, { gender: 'female', pitch: 1, rate: 1 }, 'x').name, /Neerja/);
  assert.match(pickVoice(voices, { gender: 'male', pitch: 1, rate: 1 }, 'x').name, /Prabhat/);
  assert.equal(pickVoice([v('Thomas', 'fr-FR')], { gender: 'male', pitch: 1, rate: 1 }, 'x'), null);
});
