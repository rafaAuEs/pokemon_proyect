"use strict";

const { getMoveInfo } = require('./moveInfoService');

// Constructores de los eventos de combate (spec RF6.2). El cliente los reproduce en orden.

function switchEvent(side, pokemon) {
    return {
        type: 'switch',
        side,
        pokemon: pokemon.name,
        hp: pokemon.currentHp,
        maxHp: pokemon.maxHp
    };
}

function moveEvent(side, pokemon, moveSlug) {
    const info = getMoveInfo(moveSlug);
    return {
        type: 'move',
        side,
        pokemon: pokemon.name,
        move: moveSlug,
        moveName: info.name,
        moveType: info.type,
        category: info.category
    };
}

function damageEvent(target, pokemon, hpBefore, damageResult) {
    return {
        type: 'damage',
        target,
        pokemon: pokemon.name,
        amount: hpBefore - pokemon.currentHp,
        hpBefore,
        hpAfter: pokemon.currentHp,
        maxHp: pokemon.maxHp,
        effectiveness: damageResult.effectiveness ?? null,
        effectivenessMessage: damageResult.effectivenessMessage || null,
        isCritical: damageResult.isCritical === true,
        isImmune: damageResult.isImmune === true
    };
}

function faintEvent(side, pokemon) {
    return { type: 'faint', side, pokemon: pokemon.name };
}

function catchEvent(pokemon, caught) {
    return { type: 'catch', pokemon: pokemon.name, caught };
}

function opposingSide(side) {
    return side === 'player' ? 'enemy' : 'player';
}

/**
 * Aplica el resultado de un movimiento ya calculado: resta PS (nunca por debajo de 0)
 * y añade a `events` los eventos move, damage y faint que correspondan.
 */
function applyMoveResult({ events, attackerSide, attacker, defender, moveSlug, damageResult }) {
    const defenderSide = opposingSide(attackerSide);
    const hpBefore = defender.currentHp;
    defender.currentHp = Math.max(0, hpBefore - (damageResult.totalDamage || 0));

    events.push(moveEvent(attackerSide, attacker, moveSlug));
    if (!damageResult.error && damageResult.moveCategory !== 'Status') {
        events.push(damageEvent(defenderSide, defender, hpBefore, damageResult));
    }
    if (hpBefore > 0 && defender.currentHp === 0) {
        events.push(faintEvent(defenderSide, defender));
    }
}

module.exports = {
    applyMoveResult,
    catchEvent,
    damageEvent,
    faintEvent,
    moveEvent,
    switchEvent
};
