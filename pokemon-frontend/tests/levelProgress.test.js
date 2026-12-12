import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getCheckpointLevel,
  getDefeatMessage,
  getLevelInfo,
} from '../utils/levelProgress.js';

test('checkpoints are levels 1, 11, 21…', () => {
  assert.equal(getCheckpointLevel(1), 1);
  assert.equal(getCheckpointLevel(10), 1);
  assert.equal(getCheckpointLevel(11), 11);
  assert.equal(getCheckpointLevel(99), 91);
  assert.equal(getCheckpointLevel(undefined), 1);
  assert.equal(getCheckpointLevel(500), 91);
});

test('level info gives the zone, the step and the leader', () => {
  const info = getLevelInfo(14);
  assert.equal(info.zoneName, 'Cueva Roca');
  assert.equal(info.stepInZone, 4);
  assert.equal(info.checkpointLevel, 11);
  assert.equal(info.leaderLevel, 20);
  assert.equal(info.levelsToLeader, 6);
  assert.equal(info.isLeaderLevel, false);
  assert.equal(getLevelInfo(20).isLeaderLevel, true);
  assert.equal(getLevelInfo(100).leaderName, 'Líder Draco');
});

test('defeat message names the checkpoint', () => {
  assert.match(getDefeatMessage({ from: 15, to: 11 }), /Vuelves al punto de control: nivel 11/);
  assert.match(getDefeatMessage({ from: 11, to: 11 }), /Sigues en el punto de control: nivel 11/);
  assert.equal(getDefeatMessage(null), 'Todos tus Pokémon se han debilitado.');
});
