"use strict";

const assert = require('node:assert/strict');
const test = require('node:test');
const { calculate, Generations, Move } = require('@smogon/calc');
const { calculateDamage } = require('../src/services/damageService');
const { getCombatPokemon } = require('../src/services/combatStatsService');

function randomSequence(...values) {
    return () => values.shift();
}

test('Raichu Thunderbolt is immune against Onix', () => {
    const result = calculateDamage(
        { name: 'raichu' },
        { name: 'onix' },
        'thunderbolt',
        randomSequence(0)
    );

    assert.equal(result.totalDamage, 0);
    assert.equal(result.isImmune, true);
    assert.equal(result.effectiveness, 0);
    assert.equal(result.effectivenessMessage, 'immune');
    assert.equal(result.isCritical, false);
    assert.equal(result.criticalChance, 0);
});

test('Pikachu Thunderbolt is super effective against Squirtle', () => {
    const result = calculateDamage(
        { name: 'pikachu' },
        { name: 'squirtle' },
        'thunderbolt',
        randomSequence(0.99, 0)
    );

    assert.equal(result.effectiveness, 2);
    assert.equal(result.effectivenessMessage, 'superEffective');
});

test('Charizard Flamethrower is super effective against Bulbasaur', () => {
    const result = calculateDamage(
        { name: 'charizard' },
        { name: 'bulbasaur' },
        'flamethrower',
        randomSequence(0.99, 0)
    );

    assert.equal(result.effectiveness, 2);
});

test('Blastoise Surf is four times effective against Onix', () => {
    const result = calculateDamage(
        { name: 'blastoise' },
        { name: 'onix' },
        'surf',
        randomSequence(0.99, 0)
    );

    assert.equal(result.effectiveness, 4);
    assert.equal(result.stab, true);
});

test('Pikachu Normal attack does zero damage to Gengar', () => {
    const result = calculateDamage({ name: 'pikachu' }, { name: 'gengar' }, 'quick-attack');

    assert.equal(result.totalDamage, 0);
    assert.equal(result.isImmune, true);
});

test('Water damage is resisted by a Grass-type Pokémon', () => {
    const result = calculateDamage(
        { name: 'blastoise' },
        { name: 'venusaur' },
        'surf',
        randomSequence(0.99, 0)
    );

    assert.equal(result.effectiveness, 0.5);
    assert.equal(result.effectivenessMessage, 'notVeryEffective');
});

test('physical moves use Attack against Defense', () => {
    const result = calculateDamage(
        { name: 'pikachu' },
        { name: 'bulbasaur' },
        'quick-attack',
        randomSequence(0.99, 0)
    );

    assert.equal(result.moveCategory, 'Physical');
    assert.match(result.description, /Atk Pikachu Quick Attack vs\. 0 HP \/ 0 Def Bulbasaur/);
});

test('special moves use Special Attack against Special Defense', () => {
    const result = calculateDamage(
        { name: 'pikachu' },
        { name: 'bulbasaur' },
        'thunderbolt',
        randomSequence(0.99, 0)
    );

    assert.equal(result.moveCategory, 'Special');
    assert.match(result.description, /SpA Pikachu Thunderbolt vs\. 0 HP \/ 0 SpD Bulbasaur/);
});

test('status moves deal no direct damage and do not receive STAB or critical hits', () => {
    let randomCalls = 0;
    const result = calculateDamage(
        { name: 'pikachu' },
        { name: 'squirtle' },
        'growl',
        () => {
            randomCalls += 1;
            return 0;
        }
    );

    assert.equal(result.totalDamage, 0);
    assert.equal(result.stab, false);
    assert.equal(result.isCritical, false);
    assert.equal(result.criticalChance, 0);
    assert.equal(randomCalls, 0);
});

test('same-type damaging moves receive STAB and different-type moves do not', () => {
    const stabResult = calculateDamage(
        { name: 'pikachu' },
        { name: 'squirtle' },
        'thunderbolt',
        randomSequence(0.99, 0)
    );
    const noStabResult = calculateDamage(
        { name: 'pikachu' },
        { name: 'squirtle' },
        'quick-attack',
        randomSequence(0.99, 0)
    );

    assert.equal(stabResult.stab, true);
    assert.equal(noStabResult.stab, false);
});

test('standard and guaranteed critical hits use calc Gen 9 critical damage mechanics', () => {
    const gen = Generations.get(9);
    const attacker = getCombatPokemon('pikachu');
    const defender = getCombatPokemon('squirtle');
    const criticalMove = new Move(gen, 'thunderbolt', { isCrit: true });
    const expected = calculate(gen, attacker, defender, criticalMove);
    const randomCritical = calculateDamage(
        { name: 'pikachu' },
        { name: 'squirtle' },
        'thunderbolt',
        randomSequence(0, 0)
    );
    const guaranteedCritical = calculateDamage(
        { name: 'mew' },
        { name: 'dragonite' },
        'frost-breath',
        randomSequence(0)
    );

    assert.equal(randomCritical.isCritical, true);
    assert.equal(randomCritical.criticalChance, 1 / 24);
    assert.deepEqual(randomCritical.damageRolls, expected.damage);
    assert.equal(guaranteedCritical.isCritical, true);
    assert.equal(guaranteedCritical.criticalChance, 1);
});

test('a standard move can fail its critical roll and keeps the normal chance', () => {
    const result = calculateDamage(
        { name: 'pikachu' },
        { name: 'squirtle' },
        'thunderbolt',
        randomSequence(0.05, 0.5)
    );

    assert.equal(result.criticalChance, 1 / 24);
    assert.equal(result.isCritical, false);
});

test('a standard move critical roll passes exactly one critical modifier to calc', () => {
    const gen = Generations.get(9);
    const attacker = getCombatPokemon('pikachu');
    const defender = getCombatPokemon('squirtle');
    const expected = calculate(
        gen,
        attacker,
        defender,
        new Move(gen, 'Thunderbolt', { isCrit: true })
    );
    const result = calculateDamage(
        { name: 'pikachu' },
        { name: 'squirtle' },
        'thunderbolt',
        randomSequence(0.04, 0.5)
    );

    assert.equal(result.criticalChance, 1 / 24);
    assert.equal(result.isCritical, true);
    assert.deepEqual(result.damageRolls, expected.damage);
});

for (const [moveId, attackerName, defenderName] of [
    ['stone-edge', 'golem', 'charizard'],
    ['leaf-blade', 'venusaur', 'squirtle'],
    ['shadow-claw', 'mew', 'gengar'],
    ['cross-poison', 'zubat', 'bulbasaur']
]) {
    test(`${moveId} uses the increased critical chance and one calc critical modifier`, () => {
        const gen = Generations.get(9);
        const attacker = getCombatPokemon(attackerName);
        const defender = getCombatPokemon(defenderName);
        const moveName = new Move(gen, moveId).name;
        const expected = calculate(
            gen,
            attacker,
            defender,
            new Move(gen, moveName, { isCrit: true })
        );
        const result = calculateDamage(
            { name: attackerName },
            { name: defenderName },
            moveId,
            randomSequence(0.1, 0.5)
        );

        assert.equal(result.criticalChance, 1 / 8);
        assert.equal(result.isCritical, true);
        assert.deepEqual(result.damageRolls, expected.damage);
    });
}

test('a move with the next critical stage uses a one-half chance', () => {
    const result = calculateDamage(
        { name: 'pikachu' },
        { name: 'squirtle' },
        '10000000-volt-thunderbolt',
        randomSequence(0.49, 0.5)
    );

    assert.equal(result.criticalChance, 1 / 2);
    assert.equal(result.isCritical, true);
});

test('an immune move remains immune even when its critical roll succeeds', () => {
    const result = calculateDamage(
        { name: 'pikachu' },
        { name: 'gengar' },
        'quick-attack',
        randomSequence(0)
    );

    assert.equal(result.totalDamage, 0);
    assert.equal(result.isImmune, true);
    assert.equal(result.isCritical, false);
    assert.equal(result.criticalChance, 0);
});

test('special move effectiveness and damage rolls match the Generation 9 calculator', () => {
    const gen = Generations.get(9);
    const scenarios = [
        {
            attackerName: 'zygarde',
            defenderName: 'tornadus',
            moveName: 'Thousand Arrows',
            moveId: 'thousand-arrows',
            effectiveness: 1
        },
        {
            attackerName: 'kyurem',
            defenderName: 'squirtle',
            moveName: 'Freeze-Dry',
            moveId: 'freeze-dry',
            effectiveness: 2
        }
    ];

    for (const scenario of scenarios) {
        const expected = calculate(
            gen,
            getCombatPokemon(scenario.attackerName),
            getCombatPokemon(scenario.defenderName),
            new Move(gen, scenario.moveName)
        );
        const result = calculateDamage(
            { name: scenario.attackerName },
            { name: scenario.defenderName },
            scenario.moveId,
            randomSequence(0.99, 0.5)
        );

        assert.deepEqual(result.damageRolls, expected.damage, scenario.moveName);
        assert.deepEqual(result.range, expected.range(), scenario.moveName);
        assert.equal(result.effectiveness, scenario.effectiveness, scenario.moveName);
        assert.equal(
            result.effectivenessMessage,
            scenario.effectiveness > 1 ? 'superEffective' : 'normal',
            scenario.moveName
        );
        assert.equal(result.isImmune, false, scenario.moveName);
    }
});

test('the selected damage belongs to the calculator rolls and is deterministic with an injected RNG', () => {
    const result = calculateDamage(
        { name: 'blastoise' },
        { name: 'onix' },
        'surf',
        randomSequence(0.99, 0.999)
    );

    assert.ok(result.damageRolls.includes(result.totalDamage));
    assert.equal(result.totalDamage, result.damageRolls[result.damageRolls.length - 1]);
});

test('an unknown move returns a controlled error result', () => {
    const result = calculateDamage({ name: 'pikachu' }, { name: 'onix' }, 'not-a-real-move');

    assert.equal(result.error, 'unknown_move');
    assert.equal(result.isCritical, false);
    assert.match(result.message, /no está disponible/);
});

test('PokéAPI species aliases resolve to the corresponding Showdown species', () => {
    assert.equal(getCombatPokemon('mr-mime').stats.hp, getCombatPokemon('Mr. Mime').stats.hp);
    assert.equal(getCombatPokemon('deoxys-normal').stats.hp, getCombatPokemon('Deoxys').stats.hp);
});

test('multi-hit moves return a numeric total that adds one roll per hit', () => {
    const result = calculateDamage(
        { name: 'cloyster' },
        { name: 'golem' },
        'rock-blast',
        randomSequence(0.99, 0, 0, 0)
    );

    assert.equal(typeof result.totalDamage, 'number');
    assert.equal(result.hits, 3);
    assert.ok(result.totalDamage > 0);
    assert.equal(result.totalDamage, result.damageRolls[0]);
    assert.ok(result.damageRolls.every((roll) => Number.isFinite(roll)));
    assert.ok(result.range[0] <= result.range[1]);
});
