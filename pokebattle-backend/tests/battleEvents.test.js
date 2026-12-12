"use strict";

const assert = require('node:assert/strict');
const test = require('node:test');
const Battle = require('../src/models/Battle');
const User = require('../src/models/User');
const {
    simulateAttack,
    switchPokemon,
    catchPokemon,
    fleeFromBattle
} = require('../src/controllers/battleController');
const { getMoveInfo } = require('../src/services/moveInfoService');

function createBattle({ player, enemy, team = [player], enemyTeam = [], isBossBattle = false }) {
    return {
        status: 'ongoing',
        isBossBattle,
        turn: 1,
        playerPokemon: { ...player },
        enemyPokemon: { ...enemy },
        teamState: team.map(pokemon => ({ ...pokemon })),
        enemyTeamState: enemyTeam.map(pokemon => ({ ...pokemon })),
        markModified() {},
        async save() {}
    };
}

async function callController(t, controller, battle, body, randomValue = 0.99) {
    t.mock.method(Battle, 'findById', async () => battle);
    // Una derrota devuelve al jugador a su punto de control.
    t.mock.method(User, 'findById', async () => ({ levelProgress: 1 }));
    t.mock.method(User, 'findByIdAndUpdate', async () => null);
    t.mock.method(Math, 'random', () => randomValue);

    let responseStatus;
    let responseBody;
    const response = {
        status(status) {
            responseStatus = status;
            return this;
        },
        json(json) {
            responseBody = json;
            return this;
        }
    };

    await controller({ body: { battleId: 'battle-id', ...body } }, response);
    assert.equal(responseStatus, 200, JSON.stringify(responseBody));
    return responseBody;
}

function hpFrom(vida) {
    return Number(vida.split(' / ')[0]);
}

test('a full attack turn returns ordered move and damage events for both sides', async (t) => {
    const battle = createBattle({
        player: { name: 'pikachu', maxHp: 1000, currentHp: 1000, moves: ['thunderbolt'] },
        enemy: { name: 'rattata', maxHp: 1000, currentHp: 1000, moves: ['tackle'] }
    });

    const body = await callController(t, simulateAttack, battle, { moveName: 'thunderbolt' });

    assert.deepEqual(body.events.map(event => event.type), ['move', 'damage', 'move', 'damage']);
    const [playerMove, enemyDamage, enemyMove, playerDamage] = body.events;

    assert.deepEqual(playerMove, {
        type: 'move',
        side: 'player',
        pokemon: 'pikachu',
        move: 'thunderbolt',
        moveName: 'Thunderbolt',
        moveType: 'electric',
        category: 'Special'
    });
    assert.equal(enemyDamage.target, 'enemy');
    assert.equal(enemyDamage.amount, body.damageResults[0].damage);
    assert.equal(enemyDamage.hpBefore - enemyDamage.amount, enemyDamage.hpAfter);
    assert.equal(enemyDamage.hpAfter, hpFrom(body.estadoCombate.vidaEnemigo));

    assert.equal(enemyMove.side, 'enemy');
    assert.equal(enemyMove.move, 'tackle');
    assert.equal(enemyMove.category, 'Physical');
    assert.equal(playerDamage.target, 'player');
    assert.equal(playerDamage.amount, body.damageResults[1].damage);
    assert.equal(playerDamage.hpAfter, hpFrom(body.estadoCombate.vidaJugador));
});

test('a status move emits a move event without a damage event', async (t) => {
    const battle = createBattle({
        player: { name: 'pikachu', maxHp: 1000, currentHp: 1000, moves: ['growl'] },
        enemy: { name: 'rattata', maxHp: 1000, currentHp: 1000, moves: ['growl'] }
    });

    const body = await callController(t, simulateAttack, battle, { moveName: 'growl' });

    assert.deepEqual(body.events.map(event => event.type), ['move', 'move']);
    assert.equal(body.events[0].category, 'Status');
});

test('an immune hit still emits a zero-damage event flagged as immune', async (t) => {
    const battle = createBattle({
        player: { name: 'raichu', maxHp: 135, currentHp: 135, moves: ['thunderbolt'] },
        enemy: { name: 'onix', maxHp: 110, currentHp: 110, moves: ['growl'] }
    });

    const body = await callController(t, simulateAttack, battle, { moveName: 'thunderbolt' });
    const damage = body.events.find(event => event.type === 'damage');

    assert.equal(damage.amount, 0);
    assert.equal(damage.isImmune, true);
    assert.equal(damage.effectiveness, 0);
    assert.equal(damage.hpAfter, damage.hpBefore);
});

test('a knockout ends the event list with a faint and no counterattack', async (t) => {
    const battle = createBattle({
        player: { name: 'blastoise', maxHp: 155, currentHp: 155, moves: ['surf'] },
        enemy: { name: 'onix', maxHp: 110, currentHp: 110, moves: ['earthquake'] }
    });

    const body = await callController(t, simulateAttack, battle, { moveName: 'surf' });

    assert.deepEqual(body.events.map(event => event.type), ['move', 'damage', 'faint']);
    assert.equal(body.events[1].hpAfter, 0);
    assert.deepEqual(body.events[2], { type: 'faint', side: 'enemy', pokemon: 'onix' });
});

test('a boss knockout is followed by a switch event for the next enemy', async (t) => {
    const onix = { name: 'onix', maxHp: 110, currentHp: 110, moves: ['earthquake'] };
    const golem = { name: 'golem', maxHp: 155, currentHp: 155, moves: ['earthquake'] };
    const battle = createBattle({
        player: { name: 'blastoise', maxHp: 155, currentHp: 155, moves: ['surf'] },
        enemy: onix,
        enemyTeam: [onix, golem],
        isBossBattle: true
    });

    const body = await callController(t, simulateAttack, battle, { moveName: 'surf' });

    assert.deepEqual(body.events.map(event => event.type), ['move', 'damage', 'faint', 'switch']);
    const switchIn = body.events[3];
    assert.equal(switchIn.side, 'enemy');
    assert.equal(switchIn.pokemon, 'golem');
    assert.equal(switchIn.hp, switchIn.maxHp);
});

test('the player fainting from a counterattack emits a player faint event', async (t) => {
    const battle = createBattle({
        player: { name: 'raichu', maxHp: 135, currentHp: 1, moves: ['growl'] },
        enemy: { name: 'onix', maxHp: 110, currentHp: 110, moves: ['earthquake'] }
    });

    const body = await callController(t, simulateAttack, battle, { moveName: 'growl' });

    assert.deepEqual(body.events.map(event => event.type), ['move', 'move', 'damage', 'faint']);
    assert.equal(body.events[2].hpAfter, 0);
    assert.equal(body.events[3].side, 'player');
});

test('a voluntary switch emits the switch-in before the enemy attack', async (t) => {
    const pikachu = { name: 'pikachu', maxHp: 1000, currentHp: 1000, moves: ['thunderbolt'] };
    const charmander = { name: 'charmander', maxHp: 1000, currentHp: 1000, moves: ['flamethrower'] };
    const battle = createBattle({
        player: pikachu,
        enemy: { name: 'rattata', maxHp: 50, currentHp: 50, moves: ['hyper-fang'] },
        team: [pikachu, charmander]
    });

    const body = await callController(t, switchPokemon, battle, {
        newPokemonName: 'charmander',
        forced: false
    });

    assert.deepEqual(body.events.map(event => event.type), ['switch', 'move', 'damage']);
    assert.equal(body.events[0].side, 'player');
    assert.equal(body.events[0].pokemon, 'charmander');
    assert.equal(body.events[2].hpAfter, hpFrom(body.estadoCombate.vidaJugador));
    assert.equal(body.estadoCombate.moveDetails[0].id, 'flamethrower');
    assert.equal(body.estadoCombate.moveDetails[0].type, 'fire');
});

test('a forced switch only emits the switch-in', async (t) => {
    const pikachu = { name: 'pikachu', maxHp: 1000, currentHp: 0, moves: ['thunderbolt'] };
    const charmander = { name: 'charmander', maxHp: 1000, currentHp: 1000, moves: ['flamethrower'] };
    const battle = createBattle({
        player: pikachu,
        enemy: { name: 'rattata', maxHp: 50, currentHp: 50, moves: ['hyper-fang'] },
        team: [pikachu, charmander]
    });

    const body = await callController(t, switchPokemon, battle, {
        newPokemonName: 'charmander',
        forced: true
    });

    assert.deepEqual(body.events.map(event => event.type), ['switch']);
});

test('a failed catch emits the catch attempt before the enemy attack', async (t) => {
    const battle = createBattle({
        player: { name: 'pikachu', maxHp: 1000, currentHp: 1000, moves: ['thunderbolt'] },
        enemy: { name: 'rattata', maxHp: 1000, currentHp: 1000, moves: ['tackle'] }
    });

    const body = await callController(t, catchPokemon, battle, {});

    assert.equal(body.caught, false);
    assert.deepEqual(body.events.map(event => event.type), ['catch', 'move', 'damage']);
    assert.deepEqual(body.events[0], { type: 'catch', pokemon: 'rattata', caught: false });
    assert.equal(body.events[2].hpAfter, hpFrom(body.estadoCombate.vidaJugador));
});

test('fleeing from a boss battle is rejected without changing its status', async (t) => {
    let saveCalls = 0;
    const battle = {
        status: 'ongoing',
        isBossBattle: true,
        async save() { saveCalls += 1; }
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

    await fleeFromBattle({ body: { battleId: 'battle-id' } }, response);

    assert.equal(responseStatus, 400);
    assert.match(responseBody.message, /jefe/i);
    assert.equal(battle.status, 'ongoing');
    assert.equal(saveCalls, 0);
});

test('fleeing from a wild battle still marks it as fled', async (t) => {
    let saveCalls = 0;
    const battle = {
        status: 'ongoing',
        isBossBattle: false,
        async save() { saveCalls += 1; }
    };
    t.mock.method(Battle, 'findById', async () => battle);

    let responseStatus;
    const response = {
        status(status) {
            responseStatus = status;
            return this;
        },
        json() {
            return this;
        }
    };

    await fleeFromBattle({ body: { battleId: 'battle-id' } }, response);

    assert.equal(responseStatus, 200);
    assert.equal(battle.status, 'fled');
    assert.equal(saveCalls, 1);
});

test('attack responses include move details for the active Pokémon', async (t) => {
    const battle = createBattle({
        player: { name: 'pikachu', maxHp: 1000, currentHp: 1000, moves: ['thunderbolt', 'quick-attack'] },
        enemy: { name: 'rattata', maxHp: 1000, currentHp: 1000, moves: ['growl'] }
    });

    const body = await callController(t, simulateAttack, battle, { moveName: 'thunderbolt' });

    assert.deepEqual(body.estadoCombate.moveDetails, [
        { id: 'thunderbolt', name: 'Thunderbolt', type: 'electric', category: 'Special', power: 90, accuracy: null, priority: 0 },
        { id: 'quick-attack', name: 'Quick Attack', type: 'normal', category: 'Physical', power: 40, accuracy: null, priority: 1 }
    ]);
});

test('move info for an unknown move falls back to the slug without type data', () => {
    assert.deepEqual(getMoveInfo('not-a-move'), {
        id: 'not-a-move',
        name: 'not-a-move',
        type: null,
        category: null,
        power: null,
        accuracy: null,
        priority: 0
    });
    assert.equal(getMoveInfo('growl').power, null);
});

async function catchWithUser(t, battle, user) {
    const updates = [];
    t.mock.method(Battle, 'findById', async () => battle);
    t.mock.method(User, 'findById', async () => user);
    t.mock.method(User, 'findByIdAndUpdate', async (id, update) => {
        updates.push(update);
        return user;
    });
    t.mock.method(Math, 'random', () => 0);
    let body;
    await catchPokemon({ body: { battleId: 'battle-id' } }, {
        status() { return this; },
        json(json) { body = json; return this; }
    });
    return { body, updates };
}

test('a caught Pokémon keeps the moves it appeared with', async (t) => {
    const battle = createBattle({
        player: { name: 'charmander', maxHp: 100, currentHp: 100, moves: ['ember'] },
        enemy: { name: 'staravia', maxHp: 100, currentHp: 100, moves: ['wing-attack', 'quick-attack'] }
    });
    battle.level = 12;
    const user = { pokemonTeam: ['charmander'], pokemonBox: [], pokemonMovesets: {} };

    const { body, updates } = await catchWithUser(t, battle, user);

    assert.equal(body.caught, true);
    const saved = updates.find((update) => update.$set);
    assert.deepEqual(saved.$set['pokemonMovesets.staravia'], { moves: ['wing-attack', 'quick-attack'], level: 12 });
});

test('catching a species you already own upgrades its moves only from an equal or higher level', async (t) => {
    const battle = createBattle({
        player: { name: 'charmander', maxHp: 100, currentHp: 100, moves: ['ember'] },
        enemy: { name: 'staravia', maxHp: 100, currentHp: 100, moves: ['tackle'] }
    });
    battle.level = 5;
    const user = {
        pokemonTeam: ['charmander', 'staravia'],
        pokemonBox: [],
        pokemonMovesets: { staravia: { moves: ['brave-bird'], level: 30 } }
    };

    const { body, updates } = await catchWithUser(t, battle, user);

    assert.equal(body.alreadyOwned, true);
    assert.equal(body.learnedMoves, false);
    assert.equal(updates.length, 0);
});
