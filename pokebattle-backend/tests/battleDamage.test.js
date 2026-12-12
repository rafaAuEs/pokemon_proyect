"use strict";

const assert = require('node:assert/strict');
const test = require('node:test');
const Battle = require('../src/models/Battle');
const User = require('../src/models/User');
const { simulateAttack } = require('../src/controllers/battleController');

async function getAttackDamageResponse(t, playerName, enemyName, moveName, randomValue = 0.99) {
    const battle = {
        status: 'ongoing',
        isBossBattle: false,
        turn: 1,
        playerPokemon: {
            name: playerName,
            maxHp: 1000,
            currentHp: 1000,
            moves: [moveName]
        },
        enemyPokemon: {
            name: enemyName,
            maxHp: 1000,
            currentHp: 1000,
            moves: ['growl']
        },
        teamState: [{ name: playerName, maxHp: 1000, currentHp: 1000 }],
        enemyTeamState: [],
        markModified() {},
        async save() {}
    };
    t.mock.method(Battle, 'findById', async () => battle);
    t.mock.method(Math, 'random', () => randomValue);

    let responseStatus;
    let responseBody;
    const response = {
        status(status) {
            responseStatus = status;
            return this;
        },
        json(body) {
            responseBody = body;
            return this;
        }
    };

    await simulateAttack({ body: { battleId: 'battle-id', moveName } }, response);
    assert.equal(responseStatus, 200);

    // El orden del turno depende de la Velocidad: el resultado del jugador puede no ser el primero.
    const playerResult = responseBody.damageResults.find((entry) => entry.attacker === playerName);
    return { battle, responseBody, playerResult };
}

test('an immune attack returns zero damage without reducing defender HP', async (t) => {
    const battle = {
        status: 'ongoing',
        isBossBattle: false,
        turn: 1,
        playerPokemon: {
            name: 'raichu',
            maxHp: 135,
            currentHp: 135,
            moves: ['thunderbolt']
        },
        enemyPokemon: {
            name: 'onix',
            maxHp: 110,
            currentHp: 110,
            moves: ['growl']
        },
        teamState: [{ name: 'raichu', maxHp: 135, currentHp: 135 }],
        enemyTeamState: [],
        markModified() {},
        async save() {}
    };
    t.mock.method(Battle, 'findById', async () => battle);

    let responseStatus;
    let responseBody;
    const response = {
        status(status) {
            responseStatus = status;
            return this;
        },
        json(body) {
            responseBody = body;
            return this;
        }
    };

    await simulateAttack({ body: { battleId: 'battle-id', moveName: 'thunderbolt' } }, response);

    assert.equal(responseStatus, 200);
    assert.equal(battle.enemyPokemon.currentHp, 110);
    assert.equal(responseBody.damageResults[0].damage, 0);
    assert.equal(responseBody.damageResults[0].effectiveness, 0);
    assert.equal(responseBody.damageResults[0].effectivenessMessage, 'immune');
    assert.equal(responseBody.damageResults[0].isImmune, true);
    assert.ok(responseBody.log[0].includes('inmunidad'));
    assert.equal(battle.turn, 2);
});

test('a selected move missing from the calc data returns a client error without ending the turn', async (t) => {
    const battle = {
        status: 'ongoing',
        playerPokemon: {
            name: 'pikachu',
            maxHp: 110,
            currentHp: 110,
            moves: ['unknown-move']
        },
        enemyPokemon: {
            name: 'onix',
            maxHp: 110,
            currentHp: 110,
            moves: ['growl']
        },
        turn: 1,
        async save() {
            assert.fail('An unavailable move must not save or advance the battle.');
        }
    };
    t.mock.method(Battle, 'findById', async () => battle);

    let responseStatus;
    let responseBody;
    const response = {
        status(status) {
            responseStatus = status;
            return this;
        },
        json(body) {
            responseBody = body;
            return this;
        }
    };

    await simulateAttack({ body: { battleId: 'battle-id', moveName: 'unknown-move' } }, response);

    assert.equal(responseStatus, 400);
    assert.match(responseBody.message, /no está disponible en @smogon\/calc/);
    assert.equal(battle.turn, 1);
    assert.equal(battle.enemyPokemon.currentHp, 110);
});

test('a winning attack ends the battle without an enemy counterattack', async (t) => {
    const battle = {
        status: 'ongoing',
        isBossBattle: false,
        turn: 1,
        playerPokemon: {
            name: 'blastoise',
            maxHp: 155,
            currentHp: 155,
            moves: ['surf']
        },
        enemyPokemon: {
            name: 'onix',
            maxHp: 110,
            currentHp: 110,
            moves: ['earthquake']
        },
        teamState: [{ name: 'blastoise', maxHp: 155, currentHp: 155 }],
        enemyTeamState: [],
        markModified() {},
        async save() {}
    };
    t.mock.method(Battle, 'findById', async () => battle);

    let responseStatus;
    let responseBody;
    const response = {
        status(status) {
            responseStatus = status;
            return this;
        },
        json(body) {
            responseBody = body;
            return this;
        }
    };

    await simulateAttack({ body: { battleId: 'battle-id', moveName: 'surf' } }, response);

    assert.equal(responseStatus, 200);
    assert.equal(battle.status, 'won');
    assert.equal(battle.enemyPokemon.currentHp, 0);
    assert.equal(battle.turn, 2);
    assert.equal(responseBody.damageResults.length, 1);
    assert.equal(responseBody.damageResults[0].effectiveness, 4);
    assert.equal(responseBody.damageResults[0].effectivenessMessage, 'superEffective');
    assert.equal(responseBody.damageResults[0].stab, true);
});

test('a counterattack that faints the last player Pokémon ends in defeat and returns to the checkpoint', async (t) => {
    const battle = {
        userId: 'user-id',
        status: 'ongoing',
        isBossBattle: false,
        turn: 1,
        playerPokemon: {
            name: 'raichu',
            maxHp: 135,
            currentHp: 1,
            moves: ['growl']
        },
        enemyPokemon: {
            name: 'onix',
            maxHp: 110,
            currentHp: 110,
            moves: ['earthquake']
        },
        teamState: [{ name: 'raichu', maxHp: 135, currentHp: 1 }],
        enemyTeamState: [],
        markModified() {},
        async save() {}
    };
    t.mock.method(Battle, 'findById', async () => battle);
    t.mock.method(User, 'findById', async () => ({ levelProgress: 15 }));
    const progressUpdates = [];
    t.mock.method(User, 'findByIdAndUpdate', async (id, update) => {
        progressUpdates.push({ id, update });
    });

    let responseStatus;
    let responseBody;
    const response = {
        status(status) {
            responseStatus = status;
            return this;
        },
        json(body) {
            responseBody = body;
            return this;
        }
    };

    await simulateAttack({ body: { battleId: 'battle-id', moveName: 'growl' } }, response);

    assert.equal(responseStatus, 200);
    assert.equal(battle.playerPokemon.currentHp, 0);
    assert.equal(battle.status, 'lost');
    assert.equal(battle.turn, 2);
    assert.equal(responseBody.estadoCombate.estado, 'lost');
    assert.deepEqual(responseBody.estadoCombate.checkpoint, { from: 15, to: 11 });
    assert.deepEqual(progressUpdates, [{ id: 'user-id', update: { levelProgress: 11 } }]);
});

test('battle responses expose critical-hit data for a guaranteed critical move', async (t) => {
    const battle = {
        status: 'ongoing',
        isBossBattle: false,
        turn: 1,
        playerPokemon: {
            name: 'mew',
            maxHp: 1000,
            currentHp: 1000,
            moves: ['frost-breath']
        },
        enemyPokemon: {
            name: 'dragonite',
            maxHp: 1000,
            currentHp: 1000,
            moves: ['growl']
        },
        teamState: [{ name: 'mew', maxHp: 1000, currentHp: 1000 }],
        enemyTeamState: [],
        markModified() {},
        async save() {}
    };
    t.mock.method(Battle, 'findById', async () => battle);

    let responseBody;
    const response = {
        status() {
            return this;
        },
        json(body) {
            responseBody = body;
            return this;
        }
    };

    await simulateAttack({ body: { battleId: 'battle-id', moveName: 'frost-breath' } }, response);

    assert.equal(responseBody.damageResults[0].isCritical, true);
    assert.equal(responseBody.damageResults[0].criticalChance, 1);
    assert.equal(responseBody.damageResults[0].stab, false);
    assert.ok(responseBody.log[0].includes('Golpe crítico'));
});

test('legacy battle HP and new damage applications stay within calculated maximum HP', async (t) => {
    const battle = {
        status: 'ongoing',
        isBossBattle: false,
        turn: 1,
        playerPokemon: {
            name: 'pikachu',
            maxHp: 999,
            currentHp: 999,
            moves: ['thunderbolt']
        },
        enemyPokemon: {
            name: 'squirtle',
            maxHp: 999,
            currentHp: 999,
            moves: ['growl']
        },
        teamState: [{ name: 'pikachu', maxHp: 999, currentHp: 999 }],
        enemyTeamState: [],
        markModified() {},
        async save() {}
    };
    t.mock.method(Battle, 'findById', async () => battle);

    const response = {
        status() {
            return this;
        },
        json() {
            return this;
        }
    };

    await simulateAttack({ body: { battleId: 'battle-id', moveName: 'thunderbolt' } }, response);

    assert.equal(battle.playerPokemon.maxHp, 110);
    assert.equal(battle.playerPokemon.currentHp, 110);
    assert.ok(battle.enemyPokemon.currentHp <= battle.enemyPokemon.maxHp);
    assert.equal(battle.enemyPokemon.maxHp, battle.enemyPokemon.stats.hp);
});

test('Thousand Arrows hits Tornadus and reports normal effectiveness in the battle response', async (t) => {
    const { battle, playerResult } = await getAttackDamageResponse(
        t,
        'zygarde',
        'tornadus',
        'thousand-arrows'
    );
    const result = playerResult;

    assert.ok(result.damage > 0);
    assert.equal(result.effectiveness, 1);
    assert.equal(result.effectivenessMessage, 'normal');
    assert.equal(result.isImmune, false);
    assert.ok(battle.enemyPokemon.currentHp < battle.enemyPokemon.maxHp);
});

test('Freeze-Dry reports its special super effectiveness in the battle response', async (t) => {
    const { battle, playerResult } = await getAttackDamageResponse(
        t,
        'kyurem',
        'squirtle',
        'freeze-dry'
    );
    const result = playerResult;

    assert.ok(result.damage > 0);
    assert.equal(result.effectiveness, 2);
    assert.equal(result.effectivenessMessage, 'superEffective');
    assert.equal(result.isImmune, false);
    assert.ok(battle.enemyPokemon.currentHp < battle.enemyPokemon.maxHp);
});

test('a normal move is reported immune against a Ghost-type target', async (t) => {
    const { battle, playerResult } = await getAttackDamageResponse(
        t,
        'pikachu',
        'gengar',
        'quick-attack'
    );
    const result = playerResult;

    assert.equal(result.damage, 0);
    assert.equal(result.effectiveness, 0);
    assert.equal(result.effectivenessMessage, 'immune');
    assert.equal(result.isImmune, true);
    assert.equal(battle.enemyPokemon.currentHp, battle.enemyPokemon.maxHp);
});

test('a resisted move reports its effectiveness in the battle response', async (t) => {
    const { battle, playerResult } = await getAttackDamageResponse(
        t,
        'blastoise',
        'venusaur',
        'surf'
    );
    const result = playerResult;

    assert.ok(result.damage > 0);
    assert.equal(result.effectiveness, 0.5);
    assert.equal(result.effectivenessMessage, 'notVeryEffective');
    assert.ok(battle.enemyPokemon.currentHp < battle.enemyPokemon.maxHp);
});

test('an increased-critical move exposes its chance and result in the battle response', async (t) => {
    const { playerResult } = await getAttackDamageResponse(
        t,
        'golem',
        'charizard',
        'stone-edge',
        0.1
    );
    const result = playerResult;

    assert.equal(result.criticalChance, 1 / 8);
    assert.equal(result.isCritical, true);
});
