"use strict";

const Battle = require('../models/Battle');
const User = require('../models/User');
const levelsConfig = require('../config/levels');
const { getCheckpointLevel, getMovePowerCap, pickWeightedIndex } = require('../services/levelGenerator');
const { BASE_TEAM } = require('../config/baseTeam');
const { chooseEnemyMove, playerMovesFirst } = require('../services/turnService');
const { selectMoveset } = require('../services/movesetService');
const { calculateDamage } = require('../services/damageService');
const { calculateCombatStats } = require('../services/combatStatsService');
const { getMovesetInfo } = require('../services/moveInfoService');
const {
    applyMoveResult,
    catchEvent,
    switchEvent
} = require('../services/battleEventService');

// Movimientos de un Pokémon del jugador (spec RF2.13): los guardados al capturarlo, salvo que
// el progreso del jugador ya esté por encima de ese nivel; entonces usa los del nivel actual,
// así los ataques del equipo mejoran al subir de nivel o cambiar de zona.
function getPlayerMoveset(user, name, pokemonData) {
    const saved = user.pokemonMovesets?.[name];
    const savedLevel = Number(saved?.level) || 1;
    const progress = Number(user.levelProgress) || 1;
    if (Array.isArray(saved?.moves) && saved.moves.length > 0 && savedLevel >= progress) {
        return saved.moves;
    }
    return selectMoveset(pokemonData, { maxPower: getMovePowerCap(Math.max(savedLevel, progress)) });
}

exports.getPlayerMoveset = getPlayerMoveset;

function createBattlePokemon(name, moves, baseStats, apiTypes = []) {
    const combatStats = calculateCombatStats(name, baseStats);
    return {
        name,
        ...combatStats,
        currentHp: combatStats.maxHp,
        moves,
        types: apiTypes.map(({ type }) => type.name)
    };
}

function normalizeBattlePokemon(pokemon) {
    const combatStats = calculateCombatStats(pokemon.name, pokemon.baseStats);
    const currentHp = Number.isFinite(pokemon.currentHp)
        ? Math.min(combatStats.maxHp, Math.max(0, pokemon.currentHp))
        : combatStats.maxHp;
    Object.assign(pokemon, combatStats, { currentHp });
}

function normalizeBattleState(battle) {
    normalizeBattlePokemon(battle.playerPokemon);
    normalizeBattlePokemon(battle.enemyPokemon);
    (battle.teamState || []).forEach(normalizeBattlePokemon);
    (battle.enemyTeamState || []).forEach(normalizeBattlePokemon);
}

async function loadMovesetIfMissing(pokemon) {
    if (pokemon.moves?.length) return true;

    const response = await fetch(`https://pokeapi.co/api/v2/pokemon/${pokemon.name}`);
    if (!response.ok) return false;
    pokemon.moves = selectMoveset(await response.json());
    return true;
}

function damageResponse(attacker, defender, move, result) {
    return {
        attacker,
        defender,
        move,
        damage: result.totalDamage || 0,
        range: result.range || [0, 0],
        effectiveness: result.effectiveness ?? null,
        effectivenessMessage: result.effectivenessMessage || null,
        stab: result.stab === true,
        isCritical: result.isCritical === true,
        isImmune: result.isImmune === true,
        criticalChance: result.criticalChance || 0,
        error: result.error || null
    };
}

// Derrota: el progreso vuelve al punto de control de la zona (niveles 1, 11, 21…).
async function returnToCheckpoint(userId) {
    const user = await User.findById(userId);
    if (!user) return null;
    const from = user.levelProgress || 1;
    const to = getCheckpointLevel(from);
    if (to !== from) {
        await User.findByIdAndUpdate(userId, { levelProgress: to });
    }
    return { from, to };
}

function formatDamage(result) {
    if (result.error) return 'el movimiento no está disponible en el calculador';
    if (result.totalDamage > 0) {
        return `hace ${result.totalDamage} de daño${result.isCritical ? ' (¡Golpe crítico!)' : ''}`;
    }
    if (result.isImmune) return 'no afecta por inmunidad';
    return 'no causa daño';
}

exports.startBattle = async (req, res) => {
    try {
        const { userId, playerName, enemyName, isBossBattle } = req.body;
        const playerPokeName = playerName.toLowerCase();

        // 1. VERIFICACIÓN DE EQUIPO
        // Buscamos al usuario en la base de datos
        const user = await User.findById(userId);
        if (!user) {
            return res.status(404).json({ message: "Entrenador no encontrado." });
        }

        // Si el equipo está vacío, recibe el equipo base (operación nativa MongoDB)
        let freshUser = user;
        if (!user.pokemonTeam || user.pokemonTeam.length === 0) {
            freshUser = await User.findByIdAndUpdate(
                userId,
                { $addToSet: { pokemonTeam: { $each: [...BASE_TEAM] } } },
                { new: true }
            );
        }
        const levelData = levelsConfig[user.levelProgress] || levelsConfig[1];

        // Comprobamos si el Pokémon está en su array pokemonTeam
        if (!(freshUser.pokemonTeam || []).includes(playerPokeName)) {
            return res.status(400).json({ 
                message: `¡No puedes luchar con ${playerPokeName} porque no está en tu equipo! Captúralo primero.` 
            });
        }

        // 2. Buscamos la vida del equipo del jugador
        const teamResponses = await Promise.all(
            freshUser.pokemonTeam.map(name => fetch(`https://pokeapi.co/api/v2/pokemon/${name}`))
        );
        const teamJsons = await Promise.all(teamResponses.map(r => r.json()));
        const teamState = teamJsons.map((pokemon, index) => {
            const name = freshUser.pokemonTeam[index];
            return createBattlePokemon(name, getPlayerMoveset(freshUser, name, pokemon), pokemon.stats, pokemon.types);
        });

            const starterEntry = teamState.find(p => p.name === playerPokeName);

            // 3. Preparar datos del enemigo (boss o salvaje)
            let enemyPokemonData, enemyTeamState = [];
            if (isBossBattle) {
            if (!levelsConfig[user.levelProgress] || !levelData.bossTeam) {
                return res.status(400).json({ message: "No hay datos del equipo del jefe para este nivel." });
            }
            const bossResponses = await Promise.all(
                levelData.bossTeam.map(name => fetch(`https://pokeapi.co/api/v2/pokemon/${name}`))
            );
            const bossJsons = await Promise.all(bossResponses.map(r => r.json()));
            enemyTeamState = bossJsons.map((pokemon, index) =>
                createBattlePokemon(
                    levelData.bossTeam[index],
                    selectMoveset(pokemon, { maxPower: levelData.bossMovePowerCap }),
                    pokemon.stats,
                    pokemon.types
                )
            );
            enemyPokemonData = { ...enemyTeamState[0] };
        } else {
            const enemyRes = await fetch(`https://pokeapi.co/api/v2/pokemon/${enemyName.toLowerCase()}`);
            if (!enemyRes.ok) {
                return res.status(404).json({ message: "El Pokémon enemigo no existe." });
            }
            const enemy = await enemyRes.json();
            enemyPokemonData = createBattlePokemon(
                enemyName.toLowerCase(),
                selectMoveset(enemy, { maxPower: levelData.movePowerCap }),
                enemy.stats,
                enemy.types
            );
        }

        // 4. Creamos el registro del combate
        const newBattle = new Battle({
            userId,
            isBossBattle: isBossBattle || false,
            level: user.levelProgress || 1,
            enemySmartChance: isBossBattle ? levelData.bossSmartChance || 0 : 0,
            playerPokemon: { ...starterEntry },
            enemyPokemon: enemyPokemonData,
            teamState,
            enemyTeamState
        });

        await newBattle.save();

        res.status(201).json({
            message: `¡${playerName.toUpperCase()} sal a luchar contra el ${enemyName.toUpperCase()} salvaje!`,
            battleId: newBattle._id,
            estado: newBattle,
            moveDetails: getMovesetInfo(newBattle.playerPokemon.moves),
            events: [
                switchEvent('enemy', newBattle.enemyPokemon),
                switchEvent('player', newBattle.playerPokemon)
            ]
        });

    } catch (error) {
        res.status(500).json({ message: "Error al iniciar el combate", error: error.message });
    }
};

exports.simulateAttack = async (req, res) => {
    try {
        const { battleId, moveName } = req.body;

        const battle = await Battle.findById(battleId);
        if (!battle) return res.status(404).json({ message: "Combate no encontrado" });
        if (battle.status !== 'ongoing') return res.status(400).json({ message: `Combate terminado. Resultado: ${battle.status}` });
        normalizeBattleState(battle);
        if (battle.playerPokemon.currentHp <= 0) return res.status(400).json({ message: "Tu Pokémon está debilitado. ¡Cambia antes de atacar!" });
        if (typeof moveName !== 'string' || !moveName.trim()) {
            return res.status(400).json({ message: "Debes seleccionar un movimiento." });
        }

        const movesetsLoaded = await Promise.all([
            loadMovesetIfMissing(battle.playerPokemon),
            loadMovesetIfMissing(battle.enemyPokemon)
        ]);
        if (movesetsLoaded.some(loaded => !loaded)) {
            return res.status(502).json({ message: "No se pudieron obtener los datos de movimientos desde PokéAPI." });
        }

        const selectedMove = moveName.trim().toLowerCase();
        if (!battle.playerPokemon.moves.includes(selectedMove)) {
            return res.status(400).json({ message: "Ese movimiento no está disponible para tu Pokémon." });
        }

        const playerDamageResult = calculateDamage(
            battle.playerPokemon,
            battle.enemyPokemon,
            selectedMove
        );
        if (playerDamageResult.error) {
            return res.status(400).json({ message: playerDamageResult.message });
        }
        const events = [];
        const damageResults = [];
        const battleLog = [];

        const playerAttacks = (damageResult) => {
            applyMoveResult({
                events,
                attackerSide: 'player',
                attacker: battle.playerPokemon,
                defender: battle.enemyPokemon,
                moveSlug: selectedMove,
                damageResult
            });
            damageResults.push(damageResponse(
                battle.playerPokemon.name,
                battle.enemyPokemon.name,
                selectedMove,
                damageResult
            ));
            battleLog.push(
                `¡Tu ${battle.playerPokemon.name.toUpperCase()} usa ${selectedMove.toUpperCase()} y ${formatDamage(damageResult)}!`
            );
        };
        const enemyAttacks = (enemyMoveName) => {
            const enemyDamageResult = calculateDamage(
                battle.enemyPokemon,
                battle.playerPokemon,
                enemyMoveName
            );
            applyMoveResult({
                events,
                attackerSide: 'enemy',
                attacker: battle.enemyPokemon,
                defender: battle.playerPokemon,
                moveSlug: enemyMoveName,
                damageResult: enemyDamageResult
            });
            damageResults.push(damageResponse(
                battle.enemyPokemon.name,
                battle.playerPokemon.name,
                enemyMoveName,
                enemyDamageResult
            ));
            battleLog.push(
                `¡El ${battle.enemyPokemon.name.toUpperCase()} enemigo usa ${enemyMoveName.toUpperCase()} y ${formatDamage(enemyDamageResult)}!`
            );
        };

        // Orden del turno: prioridad del movimiento y después Velocidad (spec RF6.9).
        const enemyMoveName = chooseEnemyMove(
            battle.enemyPokemon,
            battle.playerPokemon,
            battle.enemySmartChance || 0
        );
        if (playerMovesFirst(battle.playerPokemon, selectedMove, battle.enemyPokemon, enemyMoveName)) {
            playerAttacks(playerDamageResult);
            if (battle.enemyPokemon.currentHp > 0) enemyAttacks(enemyMoveName);
        } else {
            enemyAttacks(enemyMoveName);
            if (battle.playerPokemon.currentHp > 0) playerAttacks(playerDamageResult);
        }

        // --- COMPROBAR RESULTADO ---
        let needsSwitch = false;
        let gameJustCompleted = false;

        // Sincronizar HP del enemigo en enemyTeamState (combate de jefe)
        if (battle.isBossBattle) {
            const enemyTeamEntry = battle.enemyTeamState.find(p => p.name === battle.enemyPokemon.name);
            if (enemyTeamEntry) enemyTeamEntry.currentHp = battle.enemyPokemon.currentHp;
        }

        if (battle.enemyPokemon.currentHp === 0) {
            if (battle.isBossBattle) {
                const nextEnemy = battle.enemyTeamState.find(p => p.currentHp > 0);
                if (nextEnemy) {
                    battleLog.push(`¡${battle.enemyPokemon.name.toUpperCase()} se ha debilitado! ${battle.isBossBattle ? 'El rival' : 'El enemigo'} saca a ${nextEnemy.name.toUpperCase()}.`);
                    battle.enemyPokemon = {
                        name: nextEnemy.name,
                        maxHp: nextEnemy.maxHp,
                        currentHp: nextEnemy.currentHp,
                        level: nextEnemy.level,
                        baseStats: nextEnemy.baseStats,
                        stats: nextEnemy.stats,
                        moves: nextEnemy.moves,
                        types: nextEnemy.types
                    };
                    events.push(switchEvent('enemy', battle.enemyPokemon));
                } else {
                    battle.status = 'won';
                    const maxLevel = Object.keys(levelsConfig).length;
                    const user = await User.findById(battle.userId);
                    if (user.levelProgress < maxLevel) {
                        await User.findByIdAndUpdate(battle.userId, { $inc: { levelProgress: 1 } });
                        const beatenLevel = levelsConfig[user.levelProgress];
                        battleLog.push(beatenLevel?.isLeader
                            ? `¡Has derrotado al ${beatenLevel.bossName}! ¡Punto de control alcanzado: nivel ${user.levelProgress + 1}!`
                            : "¡Has derrotado a todos los Pokémon del jefe! ¡Nivel desbloqueado!");
                        gameJustCompleted = false;
                    } else {
                        battleLog.push("¡Has completado el juego! ¡Eres el mejor Entrenador Pokémon!");
                        gameJustCompleted = true;
                    }
                }
            } else {
                battle.status = 'won';
            }
        }

        // Sincronizar HP del jugador en teamState
        const teamEntry = battle.teamState.find(p => p.name === battle.playerPokemon.name);
        if (teamEntry) teamEntry.currentHp = battle.playerPokemon.currentHp;

        let checkpoint = null;
        if (battle.playerPokemon.currentHp === 0 && battle.status === 'ongoing') {
            const hasSurvivor = battle.teamState.some(p => p.currentHp > 0);
            if (hasSurvivor) {
                needsSwitch = true;
            } else {
                battle.status = 'lost';
                checkpoint = await returnToCheckpoint(battle.userId);
            }
        }

        battle.markModified('teamState');
        if (battle.isBossBattle) battle.markModified('enemyTeamState');

        battle.turn += 1;
        await battle.save();

        // Devolvemos el registro de todo lo que ha pasado en este turno
        const gameCompleted = gameJustCompleted;

        res.status(200).json({
            log: battleLog,
            damageResults,
            events,
            estadoCombate: {
                turnoActual: battle.turn,
                estado: battle.status,
                needsSwitch,
                gameCompleted,
                checkpoint,
                pokemonActual: battle.playerPokemon.name,
                moves: battle.playerPokemon.moves,
                moveDetails: getMovesetInfo(battle.playerPokemon.moves),
                enemyPokemonActual: battle.enemyPokemon.name,
                vidaJugador: `${battle.playerPokemon.currentHp} / ${battle.playerPokemon.maxHp}`,
                vidaEnemigo: `${battle.enemyPokemon.currentHp} / ${battle.enemyPokemon.maxHp}`,
                teamState: battle.teamState,
                enemyTeamState: battle.isBossBattle ? battle.enemyTeamState : undefined
            }
        });

    } catch (error) {
        res.status(500).json({ message: "Error crítico en el turno", error: error.message });
    }
};

exports.generateEncounter = async (req, res) => {
    try {
        const { userId, wantBoss } = req.body; // wantBoss será true si el jugador pulsa "Luchar contra el Jefe"

        const user = await User.findById(userId);
        if (!user) return res.status(404).json({ message: "Entrenador no encontrado" });

        const currentLevel = user.levelProgress;
        const levelData = levelsConfig[currentLevel];

        // Si el usuario ya se ha pasado el juego (ej: nivel 3 pero solo hay 2)
        if (!levelData) {
            return res.status(200).json({ message: "¡Has completado todos los niveles del juego!" });
        }

        let enemyName = "";
        let isBossBattle = false;
        let wildRarity = null;

        if (wantBoss) {
            // El jugador ha decidido enfrentarse al jefe del nivel
            enemyName = levelData.boss;
            isBossBattle = true;
        } else {
            // El jugador está explorando: Pokémon de la hierba según su rareza (común, poco común, rara)
            const index = pickWeightedIndex(levelData.wildWeights || levelData.wildPokemon.map(() => 1));
            enemyName = levelData.wildPokemon[index];
            wildRarity = levelData.wildRarities?.[index] || null;
        }

        let message = wildRarity === 'legendario'
            ? `¡Un ${enemyName.toUpperCase()} LEGENDARIO salvaje ha aparecido en ${levelData.name}!`
            : wildRarity === 'rara'
            ? `¡Un ${enemyName.toUpperCase()} salvaje muy poco habitual ha aparecido en ${levelData.name}!`
            : `¡Un ${enemyName.toUpperCase()} salvaje ha aparecido en ${levelData.name}!`;
        if (isBossBattle) {
            message = levelData.isLeader
                ? `¡El ${levelData.bossName} de ${levelData.zone} te desafía! Si le ganas, alcanzarás un punto de control.`
                : `¡${levelData.bossName} te desafía a un combate!`;
        }

        res.status(200).json({
            message,
            enemyName: enemyName,
            isBossBattle: isBossBattle,
            bossName: isBossBattle ? levelData.bossName : undefined,
            wildRarity,
            level: currentLevel,
            levelName: levelData.name,
            isLeader: levelData.isLeader,
            checkpointLevel: levelData.checkpointLevel
        });

    } catch (error) {
        res.status(500).json({ message: "Error al generar el encuentro", error: error.message });
    }
};

exports.switchPokemon = async (req, res) => {
    try {
        const { battleId, newPokemonName, forced = false } = req.body;
        const newName = newPokemonName.toLowerCase();
        const isForced = forced === true || forced === 'true';

        const battle = await Battle.findById(battleId);
        if (!battle) return res.status(404).json({ message: "Combate no encontrado" });
        if (battle.status !== 'ongoing') return res.status(400).json({ message: "El combate ya ha terminado" });
        normalizeBattleState(battle);
        if (battle.playerPokemon.name === newName) return res.status(400).json({ message: "Ese Pokémon ya está en combate" });

        const newEntry = battle.teamState.find(p => p.name === newName);
        if (!newEntry) return res.status(400).json({ message: "Ese Pokémon no está en tu equipo" });
        if (newEntry.currentHp <= 0) return res.status(400).json({ message: `${newName.toUpperCase()} está debilitado y no puede combatir` });

        // Guardar HP del Pokémon saliente en teamState
        const currentEntry = battle.teamState.find(p => p.name === battle.playerPokemon.name);
        if (currentEntry) currentEntry.currentHp = battle.playerPokemon.currentHp;

        // Cambiar al nuevo Pokémon
        battle.playerPokemon = {
            name: newEntry.name,
            maxHp: newEntry.maxHp,
            currentHp: newEntry.currentHp,
            level: newEntry.level,
            baseStats: newEntry.baseStats,
            stats: newEntry.stats,
            moves: newEntry.moves,
            types: newEntry.types
        };

        let switchLog = [`¡${newName.toUpperCase()} sal a combatir!`];
        const damageResults = [];
        const events = [switchEvent('player', battle.playerPokemon)];
        let needsSwitch = false;
        let checkpoint = null;

        if (!isForced) {
            // Cambio voluntario: el enemigo ataca al Pokémon entrante
            if (!await loadMovesetIfMissing(battle.enemyPokemon)) {
                return res.status(502).json({ message: "No se pudieron obtener los movimientos del enemigo desde PokéAPI." });
            }
            const enemyMoveName = chooseEnemyMove(
                battle.enemyPokemon,
                battle.playerPokemon,
                battle.enemySmartChance || 0
            );
            const enemyDamageResult = calculateDamage(
                battle.enemyPokemon,
                battle.playerPokemon,
                enemyMoveName
            );
            applyMoveResult({
                events,
                attackerSide: 'enemy',
                attacker: battle.enemyPokemon,
                defender: battle.playerPokemon,
                moveSlug: enemyMoveName,
                damageResult: enemyDamageResult
            });
            damageResults.push(
                damageResponse(
                    battle.enemyPokemon.name,
                    battle.playerPokemon.name,
                    enemyMoveName,
                    enemyDamageResult
                )
            );
            switchLog = [
                `¡${newName.toUpperCase()} sal a combatir! El enemigo usa ${enemyMoveName.toUpperCase()} y ${formatDamage(enemyDamageResult)}.`
            ];

            if (battle.playerPokemon.currentHp === 0) {
                const anyAlive = battle.teamState.some(p => p.name !== newName && p.currentHp > 0);
                if (!anyAlive) {
                    battle.status = 'lost';
                    checkpoint = await returnToCheckpoint(battle.userId);
                } else {
                    needsSwitch = true;
                }
            }
            battle.turn += 1;
        }

        // Sincronizar HP en teamState
        const updatedEntry = battle.teamState.find(p => p.name === newEntry.name);
        if (updatedEntry) updatedEntry.currentHp = battle.playerPokemon.currentHp;

        battle.markModified('teamState');
        await battle.save();

        res.status(200).json({
            log: switchLog,
            damageResults,
            events,
            estadoCombate: {
                turnoActual: battle.turn,
                estado: battle.status,
                needsSwitch,
                checkpoint,
                pokemonActual: battle.playerPokemon.name,
                moves: battle.playerPokemon.moves,
                moveDetails: getMovesetInfo(battle.playerPokemon.moves),
                enemyPokemonActual: battle.enemyPokemon.name,
                vidaJugador: `${battle.playerPokemon.currentHp} / ${battle.playerPokemon.maxHp}`,
                vidaEnemigo: `${battle.enemyPokemon.currentHp} / ${battle.enemyPokemon.maxHp}`,
                teamState: battle.teamState,
                enemyTeamState: battle.isBossBattle ? battle.enemyTeamState : undefined
            }
        });
    } catch (error) {
        res.status(500).json({ message: "Error al cambiar de Pokémon", error: error.message });
    }
};

exports.fleeFromBattle = async (req, res) => {
    try {
        const { battleId } = req.body;
        const battle = await Battle.findById(battleId);
        if (!battle) return res.status(404).json({ message: "Combate no encontrado" });
        if (battle.status !== 'ongoing') return res.status(400).json({ message: "El combate ya ha terminado" });
        if (battle.isBossBattle) {
            return res.status(400).json({ message: "No puedes huir de un combate contra un jefe." });
        }

        battle.status = 'fled';
        await battle.save();

        res.status(200).json({ message: "Has huido del combate." });
    } catch (error) {
        res.status(500).json({ message: "Error al huir del combate", error: error.message });
    }
};

exports.catchPokemon = async (req, res) => {
    try {
        const { battleId } = req.body;

        const battle = await Battle.findById(battleId);
        if (!battle) return res.status(404).json({ message: "Combate no encontrado" });
        if (battle.status !== 'ongoing') return res.status(400).json({ message: "El combate ya ha terminado" });
        normalizeBattleState(battle);
        if (battle.isBossBattle) return res.status(400).json({ message: "¡No puedes capturar al Pokémon de un líder de gimnasio!" });

        // Cuanto menos HP tiene el enemigo, más probabilidad de captura (10% mín - 90% máx)
        const hpRatio = battle.enemyPokemon.currentHp / battle.enemyPokemon.maxHp;
        const catchChance = (1 - hpRatio) * 0.8 + 0.1;
        const caught = Math.random() < catchChance;

        if (caught) {
            const user = await User.findById(battle.userId);
            if (!user) return res.status(404).json({ message: "Entrenador no encontrado" });

            const pokemonName = battle.enemyPokemon.name;
            const events = [catchEvent(battle.enemyPokemon, true)];
            battle.status = 'won';
            await battle.save();

            // Guarda los movimientos con los que apareció (spec RF2.13). Si ya tenía la especie,
            // solo los sustituye cuando la captura es de un nivel igual o mayor.
            const alreadyOwned = (user.pokemonTeam || []).includes(pokemonName)
                || (user.pokemonBox || []).includes(pokemonName);
            const savedLevel = user.pokemonMovesets?.[pokemonName]?.level || 0;
            const catchLevel = battle.level || 1;
            const learnedMoves = catchLevel >= savedLevel && battle.enemyPokemon.moves?.length > 0;
            if (learnedMoves) {
                await User.findByIdAndUpdate(battle.userId, {
                    $set: {
                        [`pokemonMovesets.${pokemonName}`]: {
                            moves: [...battle.enemyPokemon.moves],
                            level: catchLevel
                        }
                    }
                });
            }
            if (alreadyOwned) {
                return res.status(200).json({
                    caught: true,
                    sentToBox: false,
                    alreadyOwned: true,
                    learnedMoves,
                    pokemon: pokemonName,
                    events,
                    pokemonTeam: user.pokemonTeam || [],
                    pokemonBox: user.pokemonBox || [],
                    message: learnedMoves
                        ? `¡${pokemonName.toUpperCase()} capturado! Ya tenías uno, así que el tuyo aprende sus movimientos.`
                        : `¡${pokemonName.toUpperCase()} capturado! Ya tenías uno con mejores movimientos; lo dejas libre.`
                });
            }

            // Si el equipo está lleno, el Pokémon va al PC de Bill
            if ((user.pokemonTeam || []).length >= 6) {
                if (!(user.pokemonBox || []).includes(pokemonName)) {
                    await User.findByIdAndUpdate(
                        battle.userId,
                        { $addToSet: { pokemonBox: pokemonName } }
                    );
                }
                const refreshed = await User.findById(battle.userId);
                return res.status(200).json({
                    caught: true,
                    sentToBox: true,
                    pokemon: pokemonName,
                    events,
                    pokemonBox: refreshed.pokemonBox || [],
                    message: `¡${pokemonName.toUpperCase()} capturado! Tu equipo está lleno, así que ha sido enviado al PC de Bill.`
                });
            }

            // Equipo con hueco: va al equipo directamente
            await User.findByIdAndUpdate(
                battle.userId,
                { $addToSet: { pokemonTeam: pokemonName } }
            );
            const refreshedUser = await User.findById(battle.userId);

            return res.status(200).json({
                caught: true,
                sentToBox: false,
                pokemon: pokemonName,
                events,
                pokemonTeam: refreshedUser.pokemonTeam || [],
                message: `¡${pokemonName.toUpperCase()} ha sido capturado y se ha unido a tu equipo!`
            });
        }

        // Fallo: el enemigo ataca como penalización por el turno perdido
        const movesetsLoaded = await Promise.all([
            loadMovesetIfMissing(battle.playerPokemon),
            loadMovesetIfMissing(battle.enemyPokemon)
        ]);
        if (movesetsLoaded.some(loaded => !loaded)) {
            return res.status(502).json({ message: "No se pudieron obtener los movimientos desde PokéAPI." });
        }
        const enemyMoveName = chooseEnemyMove(
                battle.enemyPokemon,
                battle.playerPokemon,
                battle.enemySmartChance || 0
            );
        const enemyDamageResult = calculateDamage(
            battle.enemyPokemon,
            battle.playerPokemon,
            enemyMoveName
        );
        const events = [catchEvent(battle.enemyPokemon, false)];
        applyMoveResult({
            events,
            attackerSide: 'enemy',
            attacker: battle.enemyPokemon,
            defender: battle.playerPokemon,
            moveSlug: enemyMoveName,
            damageResult: enemyDamageResult
        });
        const enemyMoveLog = `contraataca con ${enemyMoveName.toUpperCase()} y ${formatDamage(enemyDamageResult)}.`;

        const teamEntry = battle.teamState.find(p => p.name === battle.playerPokemon.name);
        if (teamEntry) teamEntry.currentHp = battle.playerPokemon.currentHp;
        battle.markModified('teamState');

        let needsSwitch = false;
        let checkpoint = null;
        if (battle.playerPokemon.currentHp === 0) {
            const hasSurvivor = battle.teamState.some(p => p.currentHp > 0);
            if (hasSurvivor) needsSwitch = true;
            else {
                battle.status = 'lost';
                checkpoint = await returnToCheckpoint(battle.userId);
            }
        }

        battle.turn += 1;
        await battle.save();

        return res.status(200).json({
            caught: false,
            message: `¡${battle.enemyPokemon.name.toUpperCase()} rompió la Pokéball! El enemigo ${enemyMoveLog}`,
            damageResults: [
                damageResponse(
                    battle.enemyPokemon.name,
                    battle.playerPokemon.name,
                    enemyMoveName,
                    enemyDamageResult
                )
            ],
            events,
            estadoCombate: {
                estado: battle.status,
                needsSwitch,
                checkpoint,
                vidaJugador: `${battle.playerPokemon.currentHp} / ${battle.playerPokemon.maxHp}`,
                vidaEnemigo: `${battle.enemyPokemon.currentHp} / ${battle.enemyPokemon.maxHp}`,
                pokemonActual: battle.playerPokemon.name,
                moves: battle.playerPokemon.moves,
                moveDetails: getMovesetInfo(battle.playerPokemon.moves),
                teamState: battle.teamState
            }
        });

    } catch (error) {
        res.status(500).json({ message: "Error al intentar capturar", error: error.message });
    }
};