import assert from 'node:assert/strict';
import test from 'node:test';
import { getMoveHint, getTypeMultiplier } from '../utils/typeEffectiveness.js';

test('multiplies the effectiveness against both defender types', () => {
  assert.equal(getTypeMultiplier('electric', ['normal', 'flying']), 2);
  assert.equal(getTypeMultiplier('ice', ['dragon', 'flying']), 4);
  assert.equal(getTypeMultiplier('fire', ['water', 'rock']), 0.25);
  assert.equal(getTypeMultiplier('normal', ['ghost']), 0);
  assert.equal(getTypeMultiplier('Water', ['Fire']), 2);
  assert.equal(getTypeMultiplier('fire', []), null);
  assert.equal(getTypeMultiplier(undefined, ['fire']), null);
});

test('move hint shows effectiveness, then priority, and nothing for neutral moves', () => {
  const pidgey = ['normal', 'flying'];
  assert.deepEqual(getMoveHint({ type: 'electric', power: 65, category: 'Special' }, pidgey), { text: '×2 Muy eficaz', tone: 'strong' });
  assert.deepEqual(getMoveHint({ type: 'grass', power: 40, category: 'Special' }, pidgey), { text: '×½ Poco eficaz', tone: 'weak' });
  assert.deepEqual(getMoveHint({ type: 'ground', power: 90, category: 'Physical' }, pidgey), { text: '×0 No afecta', tone: 'none' });
  assert.deepEqual(getMoveHint({ type: 'normal', power: 40, priority: 1, category: 'Physical' }, pidgey), { text: 'Prioridad +1', tone: 'priority' });
  assert.equal(getMoveHint({ type: 'normal', power: 40, category: 'Physical' }, pidgey), null);
  // Los movimientos de estado no muestran eficacia.
  assert.equal(getMoveHint({ type: 'electric', power: 0, category: 'Status' }, pidgey), null);
});
