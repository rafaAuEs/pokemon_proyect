"use strict";

const assert = require('node:assert/strict');
const test = require('node:test');
const levels = require('../src/config/levels');
const {
    TOTAL_LEVELS,
    generateLevel,
    getCandidateSpecies,
    getCheckpointLevel,
    getBossTeamSize,
    getMovePowerCap,
    pickWeightedIndex,
    LEGEND_LEVEL,
    LEGEND_TEAM,
    WILD_LEGENDARIES,
    statTotalOf
} = require('../src/services/levelGenerator');

const average = (values) => values.reduce((sum, value) => sum + value, 0) / values.length;

test('there are 100 generated levels', () => {
    assert.equal(TOTAL_LEVELS, 100);
    assert.equal(Object.keys(levels).length, 100);
    assert.ok(levels[1] && levels[100]);
});

test('levels are deterministic', () => {
    assert.deepEqual(generateLevel(37), generateLevel(37));
    assert.deepEqual(levels[37], generateLevel(37));
});

test('every level has 5 distinct wild Pokémon and a valid boss team', () => {
    for (const level of Object.values(levels)) {
        assert.equal(level.wildPokemon.length, 5, `nivel ${level.level}`);
        assert.equal(new Set(level.wildPokemon).size, 5, `nivel ${level.level}`);
        assert.equal(level.bossTeam.length, getBossTeamSize(level.level), `nivel ${level.level}`);
        assert.equal(new Set(level.bossTeam).size, level.bossTeam.length, `nivel ${level.level}`);
        assert.equal(level.boss, level.bossTeam[0]);
        assert.ok(level.bossName);
    }
});

test('only plain PokéAPI slugs from gens 1-4, without legendaries or CAP species', () => {
    const slugs = new Set(getCandidateSpecies().map((species) => species.slug));
    for (const banned of ['mewtwo', 'lugia', 'arceus', 'syclant', 'voodoom', 'ditto', 'wormadam']) {
        assert.ok(!slugs.has(banned), banned);
    }
    for (const level of Object.values(levels)) {
        const exceptions = level.level === LEGEND_LEVEL ? LEGEND_TEAM : [];
        const wildExceptions = level.level >= 41 && level.level <= LEGEND_LEVEL ? WILD_LEGENDARIES : [];
        for (const name of [...level.wildPokemon, ...level.bossTeam]) {
            if (exceptions.includes(name) || wildExceptions.includes(name)) continue;
            assert.match(name, /^[a-z0-9]+$/);
            assert.ok(slugs.has(name), name);
        }
    }
});

test('difficulty grows with the level', () => {
    const zoneAverage = (zoneIndex) => average(
        Object.values(levels)
            .filter((level) => level.zoneIndex === zoneIndex)
            .flatMap((level) => level.bossTeam.map(statTotalOf))
    );
    for (let zone = 1; zone < 10; zone += 1) {
        assert.ok(zoneAverage(zone) > zoneAverage(zone - 1), `zona ${zone}`);
    }
    assert.ok(average(levels[1].wildPokemon.map(statTotalOf)) < 300);
    assert.ok(average(levels[100].bossTeam.map(statTotalOf)) > 560);
});

test('leaders guard every tenth level with bigger teams', () => {
    for (let level = 1; level <= 100; level += 1) {
        assert.equal(levels[level].isLeader, level % 10 === 0, `nivel ${level}`);
    }
    assert.equal(levels[1].bossTeam.length, 2);
    // Los líderes siempre llevan el equipo completo (RF2.15).
    for (let level = 10; level <= 100; level += 10) {
        assert.equal(levels[level].bossTeam.length, 6, `nivel ${level}`);
    }
    assert.ok(levels[100].bossTeam.length > levels[99].bossTeam.length);
});

test('leader teams get stronger with every zone', () => {
    let previous = 0;
    for (let level = 10; level <= 100; level += 10) {
        if (level === LEGEND_LEVEL) continue;
        const strength = average(levels[level].bossTeam.map(statTotalOf));
        assert.ok(strength > previous, `nivel ${level}`);
        previous = strength;
    }
});

test('level 50 is the fixed legendary team (RF2.16)', () => {
    const data = levels[LEGEND_LEVEL];
    assert.deepEqual(data.bossTeam, ['mewtwo', 'lugia', 'rayquaza', 'giratina-altered', 'zekrom', 'groudon']);
    assert.equal(data.isLeader, true);
    assert.ok(average(data.bossTeam.map(statTotalOf)) > 650);
    // Los legendarios del equipo final no salen en la hierba.
    for (const level of Object.values(levels)) {
        for (const name of level.wildPokemon) assert.ok(!LEGEND_TEAM.includes(name), `${name} en nivel ${level.level}`);
    }
});

test('grass of levels 41-50 can compete with the legendary team from the first level (RF2.16)', () => {
    const commons = (level) => average(levels[level].wildPokemon.slice(0, 3).map(statTotalOf));
    for (let level = 41; level <= 50; level += 1) {
        const data = levels[level];
        assert.equal(data.wildRarities[4], 'legendario');
        assert.ok(WILD_LEGENDARIES.includes(data.wildPokemon[4]), `nivel ${level}`);
        // Comunes ya evolucionados y la poco común cerca de un pseudolegendario.
        assert.ok(commons(level) >= 520, `nivel ${level}: comunes ${commons(level)}`);
        assert.ok(statTotalOf(data.wildPokemon[3]) >= 570, `nivel ${level}: ${data.wildPokemon[3]}`);
    }
    assert.ok(commons(41) > commons(40) + 100);
    assert.equal(levels[40].wildRarities[4], 'rara');
    assert.equal(levels[51].wildRarities[4], 'rara');
});

test('checkpoints are the first level of each zone', () => {
    assert.equal(getCheckpointLevel(1), 1);
    assert.equal(getCheckpointLevel(10), 1);
    assert.equal(getCheckpointLevel(11), 11);
    assert.equal(getCheckpointLevel(15), 11);
    assert.equal(getCheckpointLevel(20), 11);
    assert.equal(getCheckpointLevel(100), 91);
    assert.equal(levels[57].checkpointLevel, 51);
});

test('wild grass has commons, one uncommon and one rare, with weights adding to 100', () => {
    for (let level = 1; level <= 100; level += 1) {
        const data = levels[level];
        const rare = level >= 41 && level <= LEGEND_LEVEL ? 'legendario' : 'rara';
        assert.deepEqual(data.wildRarities, ['común', 'común', 'común', 'poco común', rare]);
        assert.equal(data.wildWeights.reduce((sum, weight) => sum + weight, 0), 100);
    }
    // De media, la rara es más fuerte que las comunes.
    const commons = [];
    const rares = [];
    for (let level = 1; level <= 100; level += 1) {
        commons.push(average(levels[level].wildPokemon.slice(0, 3).map(statTotalOf)));
        rares.push(statTotalOf(levels[level].wildPokemon[4]));
    }
    assert.ok(average(rares) > average(commons) + 30);
});

test('the move power cap rises with the level and disappears at level 80', () => {
    assert.equal(getMovePowerCap(1), 51);
    assert.equal(getMovePowerCap(50), 100);
    assert.equal(getMovePowerCap(79), 129);
    assert.equal(getMovePowerCap(80), null);
    assert.equal(levels[30].movePowerCap, 80);
    assert.equal(levels[90].movePowerCap, null);
});

test('leaders choose their best attack more often than trainers', () => {
    assert.ok(levels[10].bossSmartChance > levels[9].bossSmartChance);
    assert.ok(levels[9].bossSmartChance > 0);
});

test('weighted picks follow the weights', () => {
    const weights = [25, 25, 25, 15, 10];
    assert.equal(pickWeightedIndex(weights, () => 0), 0);
    assert.equal(pickWeightedIndex(weights, () => 0.76), 3);
    assert.equal(pickWeightedIndex(weights, () => 0.95), 4);
});
