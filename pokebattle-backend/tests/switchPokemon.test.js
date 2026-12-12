"use strict";

const assert = require('node:assert/strict');
const test = require('node:test');
const Battle = require('../src/models/Battle');
const { switchPokemon } = require('../src/controllers/battleController');

test('a wild Pokémon attacks the newly switched-in Pokémon on a voluntary switch', async (t) => {
    const battle = {
        status: 'ongoing',
        isBossBattle: false,
        turn: 1,
        playerPokemon: { name: 'pikachu', maxHp: 100, currentHp: 100, moves: ['thunderbolt'] },
        enemyPokemon: { name: 'rattata', maxHp: 50, currentHp: 50, moves: ['hyper-fang'] },
        teamState: [
            { name: 'pikachu', maxHp: 100, currentHp: 100, moves: ['thunderbolt'] },
            { name: 'charmander', maxHp: 100, currentHp: 100, moves: ['flamethrower'] }
        ],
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

    await switchPokemon({
        body: { battleId: 'battle-id', newPokemonName: 'charmander', forced: 'false' }
    }, response);

    assert.equal(responseStatus, 200);
    assert.ok(battle.playerPokemon.currentHp < battle.playerPokemon.maxHp);
    assert.ok(responseBody.log[0].includes('HYPER-FANG'));
    assert.equal(responseBody.damageResults[0].move, 'hyper-fang');
    assert.ok(responseBody.damageResults[0].damage > 0);
    assert.equal(responseBody.estadoCombate.moves[0], 'flamethrower');
});
