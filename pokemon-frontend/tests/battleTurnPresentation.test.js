import assert from 'node:assert/strict';
import test from 'node:test';
import {
  beginBattleAction,
  createBattleMessages,
  FINAL_ATTACK_RESULT_DISPLAY_MS,
  getVictoryOutcome,
  markTerminalBattleHandled,
  scheduleVictoryTransition,
} from '../utils/battleTurnPresentation.js';

function createFakeTimers() {
  let nextId = 0;
  const timers = new Map();

  return {
    timers,
    setTimer(callback, delay) {
      const id = nextId++;
      timers.set(id, { callback, delay });
      return id;
    },
    clearTimer(id) {
      timers.delete(id);
    },
    run(id) {
      const timer = timers.get(id);
      if (!timer) return;
      timers.delete(id);
      timer.callback();
    },
  };
}

test('preserves terminal attack messages with their matching damage results', () => {
  const damageResult = { damage: 42, effectiveness: 2, critical: true };
  const messages = createBattleMessages(
    ['¡Surf debilitó al rival!'],
    [damageResult],
  );

  assert.deepEqual(messages, [{
    text: '¡Surf debilitó al rival!',
    damageResult,
  }]);
});

test('maps each victory flow without changing wild, boss, or final-boss outcomes', () => {
  assert.equal(getVictoryOutcome({ estado: 'won' }, false), 'wildWon');
  assert.equal(getVictoryOutcome({ estado: 'won' }, true), 'levelWon');
  assert.equal(getVictoryOutcome({ estado: 'won', gameCompleted: true }, true), 'gameCompleted');
  assert.equal(getVictoryOutcome({ estado: 'lost' }, false), null);
  assert.equal(getVictoryOutcome({ estado: 'ongoing' }, false), null);
});

test('processes a terminal response once per battle', () => {
  const handledBattleIdRef = { current: null };

  assert.equal(markTerminalBattleHandled(handledBattleIdRef, 'battle-1'), true);
  assert.equal(markTerminalBattleHandled(handledBattleIdRef, 'battle-1'), false);
  assert.equal(markTerminalBattleHandled(handledBattleIdRef, 'battle-2'), true);
});

test('allows only one action and rejects actions while victory is transitioning', () => {
  const isBattleEndingRef = { current: false };
  const battleActionInFlightRef = { current: false };
  const actionState = {
    pendingVictory: null,
    isBattleEndingRef,
    battleActionInFlightRef,
  };

  assert.equal(beginBattleAction(actionState), true);
  assert.equal(beginBattleAction(actionState), false);
  battleActionInFlightRef.current = false;
  isBattleEndingRef.current = true;
  assert.equal(beginBattleAction(actionState), false);
});

test('waits for the result interval and runs the victory transition only once', () => {
  const fakeTimers = createFakeTimers();
  let transitions = 0;
  const cleanup = scheduleVictoryTransition({
    battleId: 'battle-1',
    getCurrentBattleId: () => 'battle-1',
    isMounted: () => true,
    onTransition: () => { transitions += 1; },
    setTimer: fakeTimers.setTimer,
    clearTimer: fakeTimers.clearTimer,
  });
  const [timerId, timer] = [...fakeTimers.timers.entries()][0];

  assert.equal(timer.delay, FINAL_ATTACK_RESULT_DISPLAY_MS);
  assert.equal(transitions, 0);
  timer.callback();
  timer.callback();
  fakeTimers.timers.delete(timerId);
  cleanup();

  assert.equal(transitions, 1);
});

test('cancels the victory transition when the battle screen is unavailable', () => {
  const fakeTimers = createFakeTimers();
  let transitions = 0;
  const cleanup = scheduleVictoryTransition({
    battleId: 'battle-1',
    getCurrentBattleId: () => 'battle-1',
    isMounted: () => true,
    onTransition: () => { transitions += 1; },
    setTimer: fakeTimers.setTimer,
    clearTimer: fakeTimers.clearTimer,
  });
  const timerId = [...fakeTimers.timers.keys()][0];

  cleanup();
  fakeTimers.run(timerId);

  assert.equal(transitions, 0);
  assert.equal(fakeTimers.timers.size, 0);
});

test('does not transition if the component or its battle is no longer current', () => {
  const fakeTimers = createFakeTimers();
  let mounted = true;
  let currentBattleId = 'battle-1';
  let transitions = 0;

  scheduleVictoryTransition({
    battleId: 'battle-1',
    getCurrentBattleId: () => currentBattleId,
    isMounted: () => mounted,
    onTransition: () => { transitions += 1; },
    setTimer: fakeTimers.setTimer,
    clearTimer: fakeTimers.clearTimer,
  });
  const timerId = [...fakeTimers.timers.keys()][0];
  mounted = false;
  fakeTimers.run(timerId);

  assert.equal(transitions, 0);

  mounted = true;
  scheduleVictoryTransition({
    battleId: 'battle-2',
    getCurrentBattleId: () => currentBattleId,
    isMounted: () => true,
    onTransition: () => { transitions += 1; },
    setTimer: fakeTimers.setTimer,
    clearTimer: fakeTimers.clearTimer,
  });
  const staleTimerId = [...fakeTimers.timers.keys()][0];
  currentBattleId = 'battle-3';
  fakeTimers.run(staleTimerId);

  assert.equal(transitions, 0);
});
