import test from 'node:test';
import assert from 'node:assert/strict';
import { createVoice } from '../public/speech.mjs';

function fixture() {
  let active;
  let spoken;
  class Recognition {
    constructor() { active = this; }
    start() { this.onstart(); }
    stop() { this.onend(); }
    abort() { this.onend(); }
  }
  return {
    get active() { return active; },
    get spoken() { return spoken; },
    voice: createVoice({
      isSecureContext: true, SpeechRecognition: Recognition,
      SpeechSynthesisUtterance: class {},
      speechSynthesis: { getVoices: () => [], speak: utterance => { spoken = utterance; }, cancel() {} },
    }),
  };
}

test('unsupported contexts disable voice input', () => {
  assert.equal(createVoice({ isSecureContext: false }).canListen, false);
});

test('browser errors are understandable and listening can be retried', () => {
  const f = fixture();
  const errors = [];
  const callbacks = { start() {}, error: message => errors.push(message) };
  assert.equal(f.voice.listen('en', callbacks), true);
  f.active.onerror({ error: 'not-allowed' });
  f.active.onend();
  assert.match(errors.at(-1), /access was blocked/);
  assert.equal(f.voice.listen('hi', callbacks), true);
  assert.equal(f.active.lang, 'hi-IN');
  f.active.onerror({ error: 'network' });
  f.active.onend();
  assert.match(errors.at(-1), /internet/);
  assert.equal(f.voice.listen('mixed', callbacks), true);
  f.active.onend();
  assert.match(errors.at(-1), /didn’t catch/);
});

test('recognition and playback are mutually exclusive', () => {
  const f = fixture();
  const callbacks = { start() {}, error() {} };
  assert.equal(f.voice.listen('en', callbacks), true);
  assert.equal(f.voice.speak('test', 'en', () => {}), false);
  f.voice.reset();
  assert.equal(f.voice.speak('test', 'hi', () => {}), true);
  assert.equal(f.spoken.lang, 'hi-IN');
  assert.equal(f.voice.listen('en', callbacks), false);
  f.voice.stopSpeaking();
  assert.equal(f.voice.listen('en', callbacks), true);
  f.voice.reset();
});
