"use strict";

// Comprobaciones de equilibrio entre hierba, equipo base y jefes (spec RF2.11-RF2.14).
// Los porcentajes de victoria se midieron con un simulador de combates; aquí se fijan las
// relaciones de fuerza que los sostienen para que un cambio de constantes no las rompa.
const assert = require('node:assert/strict');
const test = require('node:test');
const levels = require('../src/config/levels');
const { BASE_TEAM } = require('../src/config/baseTeam');
const { statTotalOf } = require('../src/services/levelGenerator');

const average = (values) => values.reduce((sum, value) => sum + value, 0) / values.length;
const baseStrength = average(BASE_TEAM.map(statTotalOf));

test('the base team is weaker than every leader', () => {
    // Los líderes llevan 6 Pokémon contra los 3 del equipo base: pesa el total, no la media.
    const baseTotal = BASE_TEAM.map(statTotalOf).reduce((sum, value) => sum + value, 0);
    for (let level = 10; level <= 100; level += 10) {
        const total = levels[level].bossTeam.map(statTotalOf).reduce((sum, value) => sum + value, 0);
        assert.ok(total > baseTotal * 1.5, `nivel ${level}`);
    }
});

test('from zone 3 on, even trainers outclass the base team', () => {
    for (let level = 21; level <= 100; level += 1) {
        if (levels[level].isLeader) continue;
        assert.ok(average(levels[level].bossTeam.map(statTotalOf)) > baseStrength + 25, `nivel ${level}`);
    }
});

test('each zone grass offers Pokémon close to its leader strength', () => {
    for (let leaderLevel = 10; leaderLevel <= 100; leaderLevel += 10) {
        // El nivel 50 es el equipo legendario: la hierba solo se acerca a él (RF2.16).
        if (leaderLevel === 50) continue;
        const leader = average(levels[leaderLevel].bossTeam.map(statTotalOf));
        const zoneRares = [];
        for (let level = leaderLevel - 9; level <= leaderLevel; level += 1) {
            zoneRares.push(...levels[level].wildPokemon.slice(3).map(statTotalOf));
        }
        const bestCatches = zoneRares.sort((a, b) => b - a).slice(0, 6);
        // Lo mejor de la hierba de la zona no queda a más de 40 puntos del líder.
        assert.ok(average(bestCatches) >= leader - 40, `zona del nivel ${leaderLevel}: ${average(bestCatches)} vs ${leader}`);
    }
});

test('common grass Pokémon stay below the trainer of the same level', () => {
    for (let level = 1; level <= 100; level += 1) {
        if (levels[level].isLeader) continue;
        const commons = average(levels[level].wildPokemon.slice(0, 3).map(statTotalOf));
        const trainer = average(levels[level].bossTeam.map(statTotalOf));
        // En el tramo legendario (41-50) la hierba sube a propósito para preparar el nivel 50.
        if (level >= 41 && level <= 50) continue;
        assert.ok(commons < trainer, `nivel ${level}`);
    }
});

test('before the legendary fight the grass offers Pokémon that can face it', () => {
    const catches = [];
    for (let level = 41; level <= 50; level += 1) catches.push(...levels[level].wildPokemon.map(statTotalOf));
    const best = catches.sort((a, b) => b - a).slice(0, 6);
    const legends = average(levels[50].bossTeam.map(statTotalOf));
    // Lo mejor de la hierba queda a menos de 100 puntos del equipo legendario.
    assert.ok(average(best) >= legends - 100, `${average(best)} vs ${legends}`);
});
