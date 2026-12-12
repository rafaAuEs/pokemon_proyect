"use strict";

const { calculate, Generations, Move, toID } = require('@smogon/calc');
const {
    CombatStatsError,
    getCombatPokemon
} = require('./combatStatsService');
const {
    getEffectivenessMessage,
    getMoveTypeEffectiveness
} = require('./typeEffectivenessService');

const GENERATION = Generations.get(9);
const CRITICAL_CHANCES = Object.freeze([1 / 24, 1 / 8, 1 / 2, 1]);
// @smogon/calc exposes guaranteed `willCrit` moves but omits `critRatio`.
// These IDs mirror Showdown move data: ratio 2 is stage 1, ratio 3 is stage 2.
const MOVE_CRITICAL_STAGES = Object.freeze({
    '10000000voltthunderbolt': 2,
    aeroblast: 1,
    aircutter: 1,
    aquacutter: 1,
    attackorder: 1,
    blazekick: 1,
    crabhammer: 1,
    crosschop: 1,
    crosspoison: 1,
    drillrun: 1,
    esperwing: 1,
    ivycudgel: 1,
    karatechop: 1,
    leafblade: 1,
    nightslash: 1,
    poisontail: 1,
    psychocut: 1,
    razorleaf: 1,
    razorwind: 1,
    shadowclaw: 1,
    skyattack: 1,
    slash: 1,
    snipeshot: 1,
    spacialrend: 1,
    stoneedge: 1,
    triplearrows: 1
});

function randomValue(random) {
    const value = random();
    if (!Number.isFinite(value) || value < 0 || value >= 1) {
        throw new RangeError('La fuente aleatoria debe devolver un valor entre 0 (incluido) y 1 (excluido).');
    }
    return value;
}

function calculateDamage(attacker, defender, moveIdentifier, random = Math.random) {
    const moveId = toID(moveIdentifier || '');
    const moveData = GENERATION.moves.get(moveId);

    if (!moveData) {
        return {
            error: 'unknown_move',
            moveId,
            message: `El movimiento "${moveIdentifier}" no está disponible en @smogon/calc.`,
            totalDamage: 0,
            damageRolls: [0],
            range: [0, 0],
            effectiveness: null,
            effectivenessMessage: null,
            stab: false,
            isCritical: false,
            isImmune: false
        };
    }

    const attackingPokemon = getCombatPokemon(attacker, attacker.baseStats);
    const defendingPokemon = getCombatPokemon(defender, defender.baseStats);
    const standardMove = new Move(GENERATION, moveData.name);
    const isDamagingMove = standardMove.category !== 'Status';

    if (!isDamagingMove) {
        const effectiveness = getMoveTypeEffectiveness(standardMove, defendingPokemon.types);
        return {
            moveId,
            moveName: standardMove.name,
            moveCategory: standardMove.category,
            effectiveness,
            effectivenessMessage: getEffectivenessMessage(effectiveness),
            stab: false,
            criticalChance: 0,
            totalDamage: 0,
            damageRolls: [0],
            range: [0, 0],
            isCritical: false,
            isImmune: false
        };
    }

    const criticalStage = standardMove.isCrit
        ? 3
        : Math.min(3, MOVE_CRITICAL_STAGES[moveId] || 0);
    const criticalChance = CRITICAL_CHANCES[criticalStage];
    const isCritical = criticalChance === 1 || randomValue(random) < criticalChance;
    const move = new Move(GENERATION, moveData.name, { isCrit: isCritical });
    const result = calculate(GENERATION, attackingPokemon, defendingPokemon, move);
    const range = result.range();
    const effectiveness = getMoveTypeEffectiveness(move, defendingPokemon.types);
    const stab = attackingPokemon.types.some(type => toID(type) === toID(move.type));
    const baseResult = {
        moveId,
        moveName: standardMove.name,
        moveCategory: standardMove.category,
        effectiveness,
        effectivenessMessage: getEffectivenessMessage(effectiveness),
        stab,
        criticalChance
    };

    if (range[1] === 0) {
        return {
            ...baseResult,
            criticalChance: 0,
            totalDamage: 0,
            damageRolls: [0],
            range: [0, 0],
            isCritical: false,
            isImmune: effectiveness === 0
        };
    }

    const rawRolls = Array.isArray(result.damage) ? result.damage : [result.damage];
    // Movimientos de varios golpes: @smogon/calc devuelve una lista de tiradas por golpe.
    // Se suma una tirada de cada golpe y las tiradas expuestas son la suma por posición.
    const hitRolls = Array.isArray(rawRolls[0]) ? rawRolls : [rawRolls];
    const damageRolls = hitRolls[0].map((_, index) =>
        hitRolls.reduce((sum, rolls) => sum + rolls[index], 0)
    );
    const totalDamage = hitRolls.reduce(
        (sum, rolls) => sum + rolls[Math.floor(randomValue(random) * rolls.length)],
        0
    );
    return {
        ...baseResult,
        totalDamage,
        hits: hitRolls.length,
        damageRolls,
        range: [damageRolls[0], damageRolls[damageRolls.length - 1]],
        description: result.desc(),
        isCritical,
        isImmune: false
    };
}

module.exports = {
    calculateDamage,
    getCombatPokemon,
    CombatStatsError,
    DamageCalculationError: CombatStatsError
};
