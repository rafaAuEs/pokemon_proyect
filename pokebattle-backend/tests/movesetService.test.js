"use strict";

const assert = require('node:assert/strict');
const test = require('node:test');
const { selectMoveset } = require('../src/services/movesetService');

const learnedMove = (name, versionGroup) => ({
    move: { name },
    version_group_details: [{ version_group: { name: versionGroup } }]
});

test('prefers Gen 9 OU move rankings while filtering to the Scarlet/Violet learnset', () => {
    const pokemon = {
        name: 'pikachu',
        types: [{ type: { name: 'electric' } }],
        moves: [
            learnedMove('thunderbolt', 'scarlet-violet'),
            learnedMove('surf', 'scarlet-violet'),
            learnedMove('quick-attack', 'scarlet-violet'),
            learnedMove('volt-tackle', 'red-blue'),
            learnedMove('volt-switch', 'scarlet-violet')
        ]
    };

    assert.deepEqual(selectMoveset(pokemon), [
        'thunderbolt',
        'surf',
        'quick-attack',
        'volt-switch'
    ]);
});

test('uses the National Dex fallback ranking when the species has no Scarlet/Violet learnset', () => {
    const pokemon = {
        name: 'rattata',
        types: [{ type: { name: 'normal' } }],
        moves: [
            learnedMove('hyper-fang', 'red-blue'),
            learnedMove('crunch', 'gold-silver'),
            learnedMove('quick-attack', 'red-blue'),
            learnedMove('u-turn', 'diamond-pearl'),
            learnedMove('tackle', 'red-blue')
        ]
    };

    assert.deepEqual(selectMoveset(pokemon), [
        'hyper-fang',
        'crunch',
        'quick-attack',
        'u-turn'
    ]);
});

test('returns four learnable fallback moves for species without usage data', () => {
    const pokemon = {
        name: 'caterpie',
        types: [{ type: { name: 'bug' } }],
        moves: [
            learnedMove('bug-bite', 'red-blue'),
            learnedMove('tackle', 'red-blue'),
            learnedMove('electroweb', 'black-white'),
            learnedMove('string-shot', 'red-blue')
        ]
    };

    assert.deepEqual(selectMoveset(pokemon), [
        'bug-bite',
        'tackle',
        'electroweb',
        'string-shot'
    ]);
});

test('fails explicitly when PokéAPI cannot provide four legal moves', () => {
    const pokemon = {
        name: 'missingno',
        types: [],
        moves: [learnedMove('tackle', 'scarlet-violet')]
    };

    assert.throws(() => selectMoveset(pokemon), /No se encontraron cuatro movimientos legales/);
});

const svMove = (name) => learnedMove(name, 'scarlet-violet');
const charmander = {
    name: 'charmander',
    types: [{ type: { name: 'fire' } }],
    moves: ['ember', 'scratch', 'flamethrower', 'fire-blast', 'dragon-claw', 'growl', 'smokescreen', 'fire-fang', 'slash']
        .map(svMove)
};

test('a power cap keeps only attacks at or below the cap and prefers STAB', () => {
    const moveset = selectMoveset(charmander, { maxPower: 60 });
    assert.equal(moveset.length, 4);
    assert.equal(moveset[0], 'ember');
    // Con el tope 60 no entran Lanzallamas (90), Llamarada (110) ni Garra Dragón (80)
    // mientras haya ataques suficientes por debajo; el cuarto hueco toma el más flojo por encima.
    assert.ok(!moveset.includes('fire-blast'));
    assert.ok(!moveset.includes('growl'));
});

test('without a cap the strongest competitive attacks are chosen', () => {
    const moveset = selectMoveset(charmander, { maxPower: null });
    assert.ok(moveset.includes('flamethrower'));
    assert.ok(moveset.includes('fire-blast'));
    assert.ok(moveset.includes('dragon-claw'));
});

test('moves whose drawback is not simulated are never chosen', () => {
    const golem = {
        name: 'golem',
        types: [{ type: { name: 'rock' } }, { type: { name: 'ground' } }],
        moves: ['explosion', 'self-destruct', 'hyper-beam', 'earthquake', 'rock-slide', 'tackle', 'rock-throw']
            .map(svMove)
    };
    for (const options of [{}, { maxPower: null }, { maxPower: 60 }]) {
        const moveset = selectMoveset(golem, options);
        assert.ok(!moveset.some((move) => ['explosion', 'self-destruct', 'hyper-beam'].includes(move)), JSON.stringify(moveset));
    }
});
