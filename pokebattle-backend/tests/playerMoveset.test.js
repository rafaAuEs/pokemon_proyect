"use strict";

// Movimientos del equipo del jugador que mejoran con su progreso (spec RF2.13).
const assert = require('node:assert/strict');
const test = require('node:test');
const { Generations, toID } = require('@smogon/calc');
const { getPlayerMoveset } = require('../src/controllers/battleController');
const { selectMoveset } = require('../src/services/movesetService');
const { getMovePowerCap } = require('../src/services/levelGenerator');

const learnedMove = (name) => ({
    move: { name },
    version_group_details: [{ version_group: { name: 'scarlet-violet' } }]
});

const charmander = {
    name: 'charmander',
    types: [{ type: { name: 'fire' } }],
    moves: ['scratch', 'ember', 'growl', 'fire-fang', 'flamethrower', 'fire-blast', 'slash', 'dragon-claw']
        .map(learnedMove)
};

const maxPower = (moves) => Math.max(...moves.map((slug) => (
    Generations.get(9).moves.get(toID(slug))?.basePower || 0
)));

test('the base team uses the move cap of the current level, so its moves improve', () => {
    const early = getPlayerMoveset({ levelProgress: 1 }, 'charmander', charmander);
    const later = getPlayerMoveset({ levelProgress: 45 }, 'charmander', charmander);
    assert.deepEqual(early, selectMoveset(charmander, { maxPower: getMovePowerCap(1) }));
    assert.deepEqual(later, selectMoveset(charmander, { maxPower: getMovePowerCap(45) }));
    assert.ok(maxPower(later) > maxPower(early), `${later} vs ${early}`);
});

test('saved moves are kept while the player has not passed their level', () => {
    const user = {
        levelProgress: 12,
        pokemonMovesets: { charmander: { moves: ['ember', 'growl'], level: 15 } }
    };
    assert.deepEqual(getPlayerMoveset(user, 'charmander', charmander), ['ember', 'growl']);
});

test('saved moves are replaced by the ones of the current level once the player passes it', () => {
    const user = {
        levelProgress: 40,
        pokemonMovesets: { charmander: { moves: ['scratch', 'growl'], level: 3 } }
    };
    assert.deepEqual(
        getPlayerMoveset(user, 'charmander', charmander),
        selectMoveset(charmander, { maxPower: getMovePowerCap(40) })
    );
});
