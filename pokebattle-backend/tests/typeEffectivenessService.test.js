"use strict";

const assert = require('node:assert/strict');
const test = require('node:test');
const { Generations, Move } = require('@smogon/calc');
const {
    getEffectivenessMessage,
    getMoveTypeEffectiveness,
    getTypeEffectiveness
} = require('../src/services/typeEffectivenessService');

const GENERATION = Generations.get(9);
const GEN_9_TYPES = [
    'Normal', 'Fire', 'Water', 'Electric', 'Grass', 'Ice', 'Fighting', 'Poison',
    'Ground', 'Flying', 'Psychic', 'Bug', 'Rock', 'Ghost', 'Dragon', 'Dark',
    'Steel', 'Fairy'
];

test('the Generation 9 chart recognizes all 18 standard Pokémon types', () => {
    for (const type of GEN_9_TYPES) {
        assert.ok(Number.isFinite(getTypeEffectiveness(type, ['Normal'])), type);
    }
});

test('type effectiveness covers immunities, resistances, weaknesses, and dual types', () => {
    assert.equal(getTypeEffectiveness('Electric', ['Ground']), 0);
    assert.equal(getTypeEffectiveness('Fire', ['Grass']), 2);
    assert.equal(getTypeEffectiveness('Water', ['Grass']), 0.5);
    assert.equal(getTypeEffectiveness('Water', ['Rock', 'Ground']), 4);
    assert.equal(getTypeEffectiveness('Normal', ['Ghost']), 0);
    assert.equal(getTypeEffectiveness('Ground', ['Flying']), 0);
});

test('move-specific effectiveness uses the Generation 9 calculator rules', () => {
    assert.equal(
        getMoveTypeEffectiveness(new Move(GENERATION, 'Freeze-Dry'), ['Water']),
        2
    );
    assert.equal(
        getMoveTypeEffectiveness(new Move(GENERATION, 'Thousand Arrows'), ['Flying']),
        1
    );
    assert.equal(
        getMoveTypeEffectiveness(new Move(GENERATION, 'Flying Press'), ['Rock', 'Grass']),
        2
    );
    assert.equal(
        getMoveTypeEffectiveness(new Move(GENERATION, 'Thunderbolt'), ['Ground']),
        0
    );
});

test('effectiveness maps to messages that the battle response can expose', () => {
    assert.equal(getEffectivenessMessage(0), 'immune');
    assert.equal(getEffectivenessMessage(0.5), 'notVeryEffective');
    assert.equal(getEffectivenessMessage(2), 'superEffective');
    assert.equal(getEffectivenessMessage(1), 'normal');
});
