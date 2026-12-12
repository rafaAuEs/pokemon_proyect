"use strict";

const assert = require('node:assert/strict');
const test = require('node:test');
const mongoose = require('mongoose');
const Battle = require('../src/models/Battle');

test('Battle stores embedded Pokémon state used by the battle controller', () => {
    const battle = new Battle({
        userId: new mongoose.Types.ObjectId(),
        isBossBattle: true,
        playerPokemon: {
            name: 'pikachu',
            maxHp: 110,
            currentHp: 110,
            level: 50,
            baseStats: { hp: 35, attack: 55, defense: 40, spAttack: 50, spDefense: 50, speed: 90 },
            stats: { hp: 110, attack: 75, defense: 60, spAttack: 70, spDefense: 70, speed: 110 },
            moves: ['thunderbolt']
        },
        enemyPokemon: {
            name: 'onix',
            maxHp: 110,
            currentHp: 110,
            level: 50,
            baseStats: { hp: 35, attack: 45, defense: 160, spAttack: 30, spDefense: 45, speed: 70 },
            stats: { hp: 110, attack: 65, defense: 180, spAttack: 50, spDefense: 65, speed: 90 },
            moves: ['earthquake']
        },
        teamState: [{
            name: 'pikachu',
            maxHp: 110,
            currentHp: 110,
            level: 50,
            baseStats: { hp: 35, attack: 55, defense: 40, spAttack: 50, spDefense: 50, speed: 90 },
            stats: { hp: 110, attack: 75, defense: 60, spAttack: 70, spDefense: 70, speed: 110 },
            moves: ['thunderbolt']
        }],
        enemyTeamState: [{
            name: 'onix',
            maxHp: 110,
            currentHp: 110,
            level: 50,
            baseStats: { hp: 35, attack: 45, defense: 160, spAttack: 30, spDefense: 45, speed: 70 },
            stats: { hp: 110, attack: 65, defense: 180, spAttack: 50, spDefense: 65, speed: 90 },
            moves: ['earthquake']
        }]
    });

    assert.equal(battle.validateSync(), undefined);
    assert.equal(battle.playerPokemon.name, 'pikachu');
    assert.equal(battle.playerPokemon.maxHp, 110);
    assert.equal(battle.enemyPokemon.name, 'onix');
    assert.equal(battle.enemyPokemon.maxHp, 110);
    assert.equal(battle.teamState[0].currentHp, 110);
    assert.equal(battle.enemyTeamState[0].currentHp, 110);
    assert.equal(battle.playerPokemon.baseStats.hp, 35);
    assert.equal(battle.enemyTeamState[0].baseStats.defense, 160);
    assert.deepEqual(battle.playerPokemon.moves, ['thunderbolt']);
    assert.deepEqual(battle.enemyTeamState[0].moves, ['earthquake']);
});
