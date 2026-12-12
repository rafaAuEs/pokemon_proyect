"use strict";

const assert = require('node:assert/strict');
const test = require('node:test');
const { chooseEnemyMove, playerMovesFirst } = require('../src/services/turnService');
const { calculateCombatStats } = require('../src/services/combatStatsService');

const pokemon = (name, moves) => ({ name, ...calculateCombatStats(name), moves });

test('the faster Pokémon moves first when priorities are equal', () => {
    const jolteon = pokemon('jolteon', ['thunderbolt']);
    const snorlax = pokemon('snorlax', ['body-slam']);
    assert.equal(playerMovesFirst(jolteon, 'thunderbolt', snorlax, 'body-slam'), true);
    assert.equal(playerMovesFirst(snorlax, 'body-slam', jolteon, 'thunderbolt'), false);
});

test('move priority beats Speed', () => {
    const jolteon = pokemon('jolteon', ['thunderbolt']);
    const snorlax = pokemon('snorlax', ['quick-attack']);
    assert.equal(playerMovesFirst(snorlax, 'quick-attack', jolteon, 'thunderbolt'), true);
});

test('a Speed tie is decided by the random source', () => {
    const a = pokemon('pikachu', ['thunderbolt']);
    const b = pokemon('pikachu', ['thunderbolt']);
    assert.equal(playerMovesFirst(a, 'thunderbolt', b, 'thunderbolt', () => 0.1), true);
    assert.equal(playerMovesFirst(a, 'thunderbolt', b, 'thunderbolt', () => 0.9), false);
});

test('a smart enemy picks its most damaging move', () => {
    const golem = pokemon('golem', ['tackle', 'earthquake', 'rock-slide']);
    const pikachu = pokemon('pikachu', ['thunderbolt']);
    assert.equal(chooseEnemyMove(golem, pikachu, 1, () => 0), 'earthquake');
});

test('a wild enemy picks its move at random', () => {
    const golem = pokemon('golem', ['tackle', 'earthquake', 'rock-slide']);
    const pikachu = pokemon('pikachu', ['thunderbolt']);
    assert.equal(chooseEnemyMove(golem, pikachu, 0, () => 0), 'tackle');
    assert.equal(chooseEnemyMove(golem, pikachu, 0, () => 0.99), 'rock-slide');
});
