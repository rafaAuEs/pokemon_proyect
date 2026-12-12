import assert from 'node:assert/strict';
import test from 'node:test';
import { getPokemonCryUri, getSoundCuesForEvent } from '../utils/battleSoundCues.js';

const damage = (overrides) => ({
  type: 'damage',
  target: 'enemy',
  pokemon: 'onix',
  amount: 30,
  effectiveness: 1,
  isCritical: false,
  isImmune: false,
  ...overrides,
});

test('move sounds depend on the move category', () => {
  assert.deepEqual(getSoundCuesForEvent({ type: 'move', category: 'Physical' }), [{ sound: 'attack-physical', delayMs: 0 }]);
  assert.deepEqual(getSoundCuesForEvent({ type: 'move', category: 'Special' }), [{ sound: 'attack-special', delayMs: 0 }]);
  assert.deepEqual(getSoundCuesForEvent({ type: 'move', category: 'Status' }), [{ sound: 'status', delayMs: 0 }]);
});

test('hit sounds reflect effectiveness and critical hits', () => {
  assert.equal(getSoundCuesForEvent(damage())[0].sound, 'hit');
  assert.equal(getSoundCuesForEvent(damage({ effectiveness: 2 }))[0].sound, 'hit-super');
  assert.equal(getSoundCuesForEvent(damage({ effectiveness: 0.5 }))[0].sound, 'hit-weak');
  assert.equal(getSoundCuesForEvent(damage({ effectiveness: 2, isCritical: true }))[0].sound, 'critical');
});

test('immune or zero-damage hits are silent', () => {
  assert.deepEqual(getSoundCuesForEvent(damage({ amount: 0, effectiveness: 0, isImmune: true })), []);
  assert.deepEqual(getSoundCuesForEvent(damage({ amount: 0 })), []);
});

test('switching in and fainting play the Pokémon cry', () => {
  const switchCues = getSoundCuesForEvent({ type: 'switch', side: 'player', pokemon: 'pikachu' });
  assert.deepEqual(switchCues.map((cue) => cue.sound || `cry:${cue.cry}`), ['switch', 'cry:pikachu']);

  const faintCues = getSoundCuesForEvent({ type: 'faint', side: 'enemy', pokemon: 'onix' });
  assert.deepEqual(faintCues.map((cue) => cue.sound || `cry:${cue.cry}`), ['cry:onix', 'faint']);
});

test('a catch attempt plays the throw and then the result', () => {
  const caught = getSoundCuesForEvent({ type: 'catch', pokemon: 'rattata', caught: true });
  assert.deepEqual(caught.map((cue) => cue.sound), ['throw', 'catch-success']);
  assert.ok(caught[1].delayMs > 0);

  const escaped = getSoundCuesForEvent({ type: 'catch', pokemon: 'rattata', caught: false });
  assert.equal(escaped[1].sound, 'catch-fail');
});

test('cry URLs use the Showdown id of the species', () => {
  assert.equal(getPokemonCryUri('pikachu'), 'https://play.pokemonshowdown.com/audio/cries/pikachu.mp3');
  assert.equal(getPokemonCryUri('mr-mime'), 'https://play.pokemonshowdown.com/audio/cries/mrmime.mp3');
  assert.equal(getPokemonCryUri(''), null);
  assert.equal(getPokemonCryUri(undefined), null);
});
