"use strict";

const { Generations, toID } = require('@smogon/calc');
// The package's public API exposes the generic chart, not its move-specific resolver.
const {
    getMoveEffectiveness: getCalcMoveEffectiveness
} = require('@smogon/calc/dist/mechanics/util');

const GENERATION = Generations.get(9);

function getTypeEffectiveness(moveType, defenderTypes) {
    const attackingType = GENERATION.types.get(toID(moveType || ''));
    if (!attackingType) {
        throw new RangeError(`El tipo de movimiento "${moveType}" no existe en la generación 9.`);
    }
    if (!Array.isArray(defenderTypes) || defenderTypes.length === 0) {
        throw new RangeError('El Pokémon defensor debe tener al menos un tipo válido.');
    }

    return defenderTypes.reduce((effectiveness, defenderType) => {
        const defendingType = GENERATION.types.get(toID(defenderType || ''));
        if (!defendingType || defendingType.name === 'Stellar' || defendingType.name === '???') {
            throw new RangeError(`El tipo defensor "${defenderType}" no existe en la tabla de generación 9.`);
        }
        const typeMultiplier = attackingType.effectiveness[defendingType.name];
        if (!Number.isFinite(typeMultiplier)) {
            throw new RangeError(`Falta la efectividad de ${attackingType.name} contra ${defendingType.name}.`);
        }
        return effectiveness * typeMultiplier;
    }, 1);
}

function getMoveTypeEffectiveness(move, defenderTypes) {
    if (!move || typeof move.type !== 'string') {
        throw new TypeError('Se requiere un movimiento válido para calcular la efectividad.');
    }
    if (!Array.isArray(defenderTypes) || defenderTypes.length === 0) {
        throw new RangeError('El Pokémon defensor debe tener al menos un tipo válido.');
    }

    const effectiveness = defenderTypes.reduce((combinedEffectiveness, defenderType) => {
        const defendingType = GENERATION.types.get(toID(defenderType || ''));
        if (!defendingType || defendingType.name === 'Stellar' || defendingType.name === '???') {
            throw new RangeError(`El tipo defensor "${defenderType}" no existe en la tabla de generación 9.`);
        }

        return combinedEffectiveness * getCalcMoveEffectiveness(
            GENERATION,
            move,
            defendingType.name,
            false,
            false,
            false
        );
    }, 1);

    // Gen 9's damage engine makes Thousand Arrows neutral when its type chart would be immune.
    return effectiveness === 0 && move.named('Thousand Arrows')
        ? 1
        : effectiveness;
}

function getEffectivenessMessage(effectiveness) {
    if (effectiveness === 0) return 'immune';
    if (effectiveness > 1) return 'superEffective';
    if (effectiveness < 1) return 'notVeryEffective';
    return 'normal';
}

module.exports = {
    getTypeEffectiveness,
    getMoveTypeEffectiveness,
    getEffectivenessMessage
};
