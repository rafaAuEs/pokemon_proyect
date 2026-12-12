"use strict";

const assert = require('node:assert/strict');
const test = require('node:test');
const {
    calculateCombatStats,
    getCombatPokemon
} = require('../src/services/combatStatsService');

const pikachuApiStats = [
    { stat: { name: 'hp' }, base_stat: 35 },
    { stat: { name: 'attack' }, base_stat: 55 },
    { stat: { name: 'defense' }, base_stat: 40 },
    { stat: { name: 'special-attack' }, base_stat: 50 },
    { stat: { name: 'special-defense' }, base_stat: 50 },
    { stat: { name: 'speed' }, base_stat: 90 }
];

test('Gen 9 final stats and maximum HP use PokéAPI base stats at fixed level 50', () => {
    const result = calculateCombatStats('pikachu', pikachuApiStats);

    assert.equal(result.level, 50);
    assert.equal(result.maxHp, 110);
    assert.deepEqual(result.baseStats, {
        hp: 35,
        attack: 55,
        defense: 40,
        spAttack: 50,
        spDefense: 50,
        speed: 90
    });
    assert.deepEqual(result.stats, {
        hp: 110,
        attack: 75,
        defense: 60,
        spAttack: 70,
        spDefense: 70,
        speed: 110
    });
});

test('player and enemy species use the same fixed IV, EV, and neutral-nature configuration', () => {
    const player = getCombatPokemon('pikachu', pikachuApiStats);
    const enemy = getCombatPokemon('squirtle', {
        hp: 44,
        attack: 48,
        defense: 65,
        spAttack: 50,
        spDefense: 64,
        speed: 43
    });

    for (const pokemon of [player, enemy]) {
        assert.equal(pokemon.level, 50);
        assert.equal(pokemon.nature, 'Serious');
        assert.deepEqual(pokemon.ivs, { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 });
        assert.deepEqual(pokemon.evs, { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 });
        assert.equal(pokemon.ability, '');
    }
});

test('PokéAPI base-stat arrays and stored base-stat objects normalize identically', () => {
    const fromApi = calculateCombatStats('pikachu', pikachuApiStats);
    const fromStoredData = calculateCombatStats('pikachu', {
        hp: 35,
        attack: 55,
        defense: 40,
        spAttack: 50,
        spDefense: 50,
        speed: 90
    });

    assert.deepEqual(fromStoredData, fromApi);
});
