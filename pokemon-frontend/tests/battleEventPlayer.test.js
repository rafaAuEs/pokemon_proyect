import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyBattleEvent,
  createDisplayFromBattle,
  EVENT_DURATIONS_MS,
  getEventCaption,
  getPlaybackDuration,
  playBattleEvents,
} from '../utils/battleEventPlayer.js';

function createFakeTimers() {
  let nextId = 0;
  const timers = new Map();

  return {
    setTimer(callback, delay) {
      nextId += 1;
      timers.set(nextId, { callback, delay });
      return nextId;
    },
    clearTimer(id) {
      timers.delete(id);
    },
    runNext() {
      const [id, timer] = timers.entries().next().value;
      timers.delete(id);
      timer.callback();
      return timer.delay;
    },
    get size() {
      return timers.size;
    },
  };
}

const turnEvents = [
  { type: 'move', side: 'player', pokemon: 'pikachu', move: 'thunderbolt', moveName: 'Thunderbolt', moveType: 'electric', category: 'Special' },
  { type: 'damage', target: 'enemy', pokemon: 'onix', amount: 40, hpBefore: 110, hpAfter: 70, maxHp: 110, effectiveness: 1, isCritical: false, isImmune: false },
  { type: 'move', side: 'enemy', pokemon: 'onix', move: 'earthquake', moveName: 'Earthquake', moveType: 'ground', category: 'Physical' },
  { type: 'damage', target: 'player', pokemon: 'pikachu', amount: 110, hpBefore: 110, hpAfter: 0, maxHp: 110, effectiveness: 2, isCritical: false, isImmune: false },
  { type: 'faint', side: 'player', pokemon: 'pikachu' },
];

const battleBeforeTurn = {
  currentPokemonName: 'pikachu',
  playerHp: 110,
  playerMaxHp: 110,
  enemyPokemonName: 'onix',
  enemyHp: 110,
  enemyMaxHp: 110,
};

test('the display starts from the battle state shown before the turn', () => {
  assert.deepEqual(createDisplayFromBattle(battleBeforeTurn), {
    player: { name: 'pikachu', hp: 110, maxHp: 110, fainted: false },
    enemy: { name: 'onix', hp: 110, maxHp: 110, fainted: false },
  });
});

test('damage, faint and switch events update only the affected side', () => {
  let display = createDisplayFromBattle(battleBeforeTurn);
  display = applyBattleEvent(display, turnEvents[1]);
  assert.equal(display.enemy.hp, 70);
  assert.equal(display.player.hp, 110);

  display = applyBattleEvent(display, turnEvents[4]);
  assert.deepEqual(display.player, { name: 'pikachu', hp: 0, maxHp: 110, fainted: true });

  display = applyBattleEvent(display, { type: 'switch', side: 'player', pokemon: 'charmander', hp: 99, maxHp: 99 });
  assert.deepEqual(display.player, { name: 'charmander', hp: 99, maxHp: 99, fainted: false });
  assert.equal(display.enemy.hp, 70);
});

test('a switch event fills in a side that was not on the field yet', () => {
  const display = applyBattleEvent(
    { player: null, enemy: null },
    { type: 'switch', side: 'enemy', pokemon: 'rattata', hp: 90, maxHp: 90 },
  );
  assert.equal(display.player, null);
  assert.equal(display.enemy.name, 'rattata');
});

test('applying an event does not mutate the previous display', () => {
  const display = createDisplayFromBattle(battleBeforeTurn);
  applyBattleEvent(display, turnEvents[1]);
  assert.equal(display.enemy.hp, 110);
});

test('captions describe each event in Spanish', () => {
  assert.equal(getEventCaption(turnEvents[0]), '¡PIKACHU usa THUNDERBOLT!');
  assert.equal(getEventCaption(turnEvents[2]), '¡El ONIX enemigo usa EARTHQUAKE!');
  assert.equal(getEventCaption(turnEvents[1]), 'ONIX pierde 40 PS.');
  assert.equal(getEventCaption(turnEvents[3]), '¡Es muy eficaz! PIKACHU pierde 110 PS.');
  assert.equal(getEventCaption(turnEvents[4]), '¡PIKACHU se ha debilitado!');
  assert.equal(
    getEventCaption({ type: 'damage', target: 'enemy', pokemon: 'onix', amount: 0, effectiveness: 0, isImmune: true }),
    'No afecta a ONIX...',
  );
  assert.equal(
    getEventCaption({ type: 'damage', target: 'enemy', pokemon: 'onix', amount: 30, effectiveness: 0.5, isCritical: true }),
    '¡Golpe crítico! ONIX pierde 30 PS.',
  );
  assert.equal(getEventCaption({ type: 'switch', side: 'player', pokemon: 'mr-mime' }), '¡Adelante, MR MIME!');
  assert.equal(
    getEventCaption({ type: 'catch', pokemon: 'rattata', caught: false }),
    '¡Oh, no! RATTATA se ha escapado de la Pokéball.',
  );
});

test('playback emits one step per event in order and then completes', () => {
  const timers = createFakeTimers();
  const steps = [];
  let completed = false;

  playBattleEvents({
    events: turnEvents,
    initialDisplay: createDisplayFromBattle(battleBeforeTurn),
    playId: 7,
    onStep: (step) => steps.push(step),
    onComplete: () => { completed = true; },
    setTimer: timers.setTimer,
    clearTimer: timers.clearTimer,
  });

  assert.equal(steps.length, 1);
  assert.equal(steps[0].stepKey, '7:0');

  const delays = [];
  while (timers.size > 0) delays.push(timers.runNext());

  assert.equal(completed, true);
  assert.deepEqual(steps.map((step) => step.event.type), ['move', 'damage', 'move', 'damage', 'faint']);
  assert.deepEqual(delays, turnEvents.map((event) => EVENT_DURATIONS_MS[event.type]));
  assert.equal(steps[1].display.enemy.hp, 70);
  assert.equal(steps[4].display.player.fainted, true);
  assert.equal(steps[4].caption, '¡PIKACHU se ha debilitado!');
});

test('the total playback duration is the sum of the event durations', () => {
  assert.equal(
    getPlaybackDuration(turnEvents),
    800 + 800 + 800 + 800 + 900,
  );
  assert.equal(getPlaybackDuration([]), 0);
});

test('cancelling playback stops further steps and never completes', () => {
  const timers = createFakeTimers();
  const steps = [];
  let completed = false;

  const cancel = playBattleEvents({
    events: turnEvents,
    initialDisplay: createDisplayFromBattle(battleBeforeTurn),
    onStep: (step) => steps.push(step),
    onComplete: () => { completed = true; },
    setTimer: timers.setTimer,
    clearTimer: timers.clearTimer,
  });

  cancel();

  assert.equal(timers.size, 0);
  assert.equal(steps.length, 1);
  assert.equal(completed, false);
});

test('an empty event list completes immediately', () => {
  let completed = false;
  playBattleEvents({ events: [], onComplete: () => { completed = true; } });
  assert.equal(completed, true);
});
