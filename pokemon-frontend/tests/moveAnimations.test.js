import assert from 'node:assert/strict';
import test from 'node:test';
import {
  EFFECT_KINDS,
  getMoveAnimation,
  TYPE_EFFECT_COLORS,
} from '../utils/moveAnimations.js';

test('a move without an override gets an effect from its category', () => {
  assert.equal(getMoveAnimation({ move: 'tackle', moveType: 'normal', category: 'Physical' }).kind, 'impact');
  assert.equal(getMoveAnimation({ move: 'psychic', moveType: 'psychic', category: 'Special' }).kind, 'projectile');
  assert.equal(getMoveAnimation({ move: 'growl', moveType: 'normal', category: 'Status' }).kind, 'status');
});

test('the effect color comes from the move type', () => {
  assert.equal(getMoveAnimation({ move: 'ember', moveType: 'fire', category: 'Special' }).color, TYPE_EFFECT_COLORS.fire);
  assert.equal(getMoveAnimation({ move: 'x', moveType: 'unknown', category: 'Special' }).color, '#FFFFFF');
});

test('signature moves use their own effect', () => {
  assert.equal(getMoveAnimation({ move: 'thunderbolt', moveType: 'electric', category: 'Special' }).kind, 'beam');
  assert.equal(getMoveAnimation({ move: 'earthquake', moveType: 'ground', category: 'Physical' }).kind, 'quake');
  assert.equal(getMoveAnimation({ move: 'giga-drain', moveType: 'grass', category: 'Special' }).kind, 'drain');
  assert.equal(getMoveAnimation({ move: 'slash', moveType: 'normal', category: 'Physical' }).kind, 'slash');
  assert.equal(getMoveAnimation({ move: 'thunder', moveType: 'electric', category: 'Special' }).kind, 'rain');

  const stream = getMoveAnimation({ move: 'flamethrower', moveType: 'fire', category: 'Special' });
  assert.equal(stream.kind, 'projectile');
  assert.ok(stream.count > 1);

  assert.equal(getMoveAnimation({ move: 'rock-blast', moveType: 'rock', category: 'Physical' }).count, 3);
});

test('every move used by the game maps to a known effect kind', () => {
  const sampleMoves = [
    'thunderbolt', 'surf', 'quick-attack', 'volt-tackle', 'psychic', 'ice-beam', 'body-slam',
    'earthquake', 'flamethrower', 'solar-beam', 'stone-edge', 'hyper-fang', 'u-turn', 'string-shot',
    'close-combat', 'knock-off', 'hydro-pump', 'aqua-jet', 'liquidation', 'brave-bird', 'bonemerang',
  ];
  for (const move of sampleMoves) {
    for (const category of ['Physical', 'Special', 'Status']) {
      const animation = getMoveAnimation({ move, moveType: 'normal', category });
      assert.ok(EFFECT_KINDS.includes(animation.kind), `${move} → ${animation.kind}`);
    }
  }
});

test('a missing event still returns a drawable effect', () => {
  const animation = getMoveAnimation(undefined);
  assert.equal(animation.kind, 'impact');
  assert.equal(animation.color, '#FFFFFF');
});
