"use strict";

const { calculateDamage } = require('./damageService');
const { getMoveInfo } = require('./moveInfoService');

function averageDamage(attacker, defender, moveSlug) {
    // Sin crítico (0.999 falla la tirada salvo críticos garantizados): solo para comparar ataques.
    const result = calculateDamage(attacker, defender, moveSlug, () => 0.999);
    if (result.error || !result.damageRolls?.length) return 0;
    return result.damageRolls.reduce((sum, roll) => sum + roll, 0) / result.damageRolls.length;
}

/**
 * Movimiento del rival: con probabilidad `smartChance` el que más daño medio hace al Pokémon
 * del jugador; si no, uno al azar (como un Pokémon salvaje).
 */
function chooseEnemyMove(enemy, target, smartChance = 0, random = Math.random) {
    if (!enemy.moves || enemy.moves.length === 0) {
        throw new Error(`No hay movimientos asignados para ${enemy.name}.`);
    }
    if (smartChance > 0 && random() < smartChance) {
        let best = enemy.moves[0];
        let bestDamage = -1;
        for (const move of enemy.moves) {
            const damage = averageDamage(enemy, target, move);
            if (damage > bestDamage) {
                best = move;
                bestDamage = damage;
            }
        }
        return best;
    }
    return enemy.moves[Math.floor(random() * enemy.moves.length)];
}

/**
 * ¿Ataca primero el jugador? Primero la prioridad del movimiento, después la Velocidad;
 * en empate, a suertes.
 */
function playerMovesFirst(player, playerMove, enemy, enemyMove, random = Math.random) {
    const playerPriority = getMoveInfo(playerMove).priority || 0;
    const enemyPriority = getMoveInfo(enemyMove).priority || 0;
    if (playerPriority !== enemyPriority) return playerPriority > enemyPriority;
    const playerSpeed = player.stats?.speed ?? 0;
    const enemySpeed = enemy.stats?.speed ?? 0;
    if (playerSpeed !== enemySpeed) return playerSpeed > enemySpeed;
    return random() < 0.5;
}

module.exports = { chooseEnemyMove, playerMovesFirst };
