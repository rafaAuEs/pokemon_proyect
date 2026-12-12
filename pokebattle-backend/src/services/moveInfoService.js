"use strict";

const { Generations, toID } = require('@smogon/calc');

const GENERATION = Generations.get(9);

/**
 * Datos de un movimiento para el cliente, leídos del Dex de @smogon/calc (sin PokéAPI).
 * @param {string} moveSlug - Slug de PokéAPI (ej. "quick-attack").
 * @returns {{ id: string, name: string, type: string|null, category: string|null,
 *   power: number|null, accuracy: null, priority: number }}
 */
function getMoveInfo(moveSlug) {
    const moveData = GENERATION.moves.get(toID(moveSlug || ''));

    if (!moveData) {
        return {
            id: moveSlug,
            name: moveSlug,
            type: null,
            category: null,
            power: null,
            accuracy: null,
            priority: 0
        };
    }

    return {
        id: moveSlug,
        name: moveData.name,
        type: moveData.type ? moveData.type.toLowerCase() : null,
        category: moveData.category || null,
        power: moveData.basePower > 0 ? moveData.basePower : null,
        // @smogon/calc no incluye la precisión de los movimientos.
        accuracy: null,
        priority: moveData.priority || 0
    };
}

function getMovesetInfo(moveSlugs = []) {
    return moveSlugs.map(getMoveInfo);
}

module.exports = { getMoveInfo, getMovesetInfo };
